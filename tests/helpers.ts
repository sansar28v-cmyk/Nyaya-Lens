import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, userProfiles, cases, userConsents, agentRuns, agentEvents, documents, extractedDocumentFields } from "@/db/schema";
import { PERSONAS } from "@/lib/seed-data";
import { ensureSeed } from "@/lib/seed";

export async function makeUser(persona: keyof typeof PERSONAS | null = "student", overrides: Record<string, unknown> = {}) {
  await ensureSeed();
  const email = `t-${crypto.randomUUID()}@test.local`;
  const [u] = await db.insert(users).values({ email, name: "Test", passwordHash: "x" }).returning();
  const data = { ...(persona ? PERSONAS[persona].profile : {}), ...overrides } as Record<string, unknown>;
  for (const k of Object.keys(overrides)) if (overrides[k] === undefined) delete data[k];
  await db.insert(userProfiles).values({ userId: u.id, data, fieldSources: Object.fromEntries(Object.keys(data).map((k) => [k, "self_declared"])), onboardingComplete: true });
  await db.insert(userConsents).values({ userId: u.id, purpose: "ai_processing", granted: true });
  const [c] = await db.insert(cases).values({ userId: u.id, title: "t" }).returning();
  return { user: u, caseId: c.id };
}
export async function cleanup(userId: string) { await db.delete(users).where(eq(users.id, userId)); }
export async function events(runId: string) { return db.select().from(agentEvents).where(eq(agentEvents.runId, runId)).orderBy(agentEvents.seq); }
export async function getRun(runId: string) { return (await db.select().from(agentRuns).where(eq(agentRuns.id, runId)))[0]; }
export async function addConfirmedDoc(userId: string, type: string, fields: Record<string, string>) {
  const [d] = await db.insert(documents).values({ userId, filename: `${type}.pdf`, mime: "application/pdf", size: 1, storagePath: "/dev/null", docType: type, status: "CONFIRMED" }).returning();
  for (const [k, v] of Object.entries(fields)) await db.insert(extractedDocumentFields).values({ documentId: d.id, field: k, label: k, value: v, confirmed: true, confirmedValue: v, confidence: 1 });
  return d;
}
