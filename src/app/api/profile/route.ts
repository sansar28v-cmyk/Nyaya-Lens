import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { userProfiles, userConsents } from "@/db/schema";
import { route, audit } from "@/lib/http";
import { coerce, FIELD_MAP, DOC_TYPES } from "@/lib/profile-fields";
import { triggerReassessment } from "@/lib/agents/reassess";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

async function load(userId: string) {
  let [p] = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId)).limit(1);
  if (!p) [p] = await db.insert(userProfiles).values({ userId }).returning();
  const cons = await db.select().from(userConsents).where(eq(userConsents.userId, userId)).orderBy(desc(userConsents.createdAt));
  const consents: Record<string, boolean> = {};
  for (const c of cons) if (!(c.purpose in consents)) consents[c.purpose] = c.granted;
  return { profile: { data: p.data, fieldSources: p.fieldSources, onboardingStep: p.onboardingStep, onboardingComplete: p.onboardingComplete, personaLabel: p.personaLabel }, consents };
}

export const GET = route(async ({ user }) => load(user.id));

const Body = z.object({ data: z.record(z.string(), z.unknown()).default({}), step: z.number().int().min(1).max(5).optional(), complete: z.boolean().optional() });

export const PUT = route(async ({ req, user }) => {
  const b = Body.parse(await req.json());
  const { profile } = await load(user.id);
  const data = { ...profile.data } as Record<string, unknown>;
  const sources = { ...profile.fieldSources };
  const changed: string[] = [];
  for (const [k, raw] of Object.entries(b.data)) {
    if (k === "documents_held") {
      const arr = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string" && x in DOC_TYPES) : [];
      data[k] = arr; continue;
    }
    if (!FIELD_MAP[k]) continue;
    const v = coerce(k, raw);
    if (v === undefined) { if (k in data) { delete data[k]; delete sources[k]; changed.push(k); } continue; }
    if (data[k] !== v) { data[k] = v; sources[k] = "self_declared"; changed.push(k); }
  }
  await db.update(userProfiles).set({
    data, fieldSources: sources, updatedAt: new Date(),
    ...(b.step ? { onboardingStep: b.step } : {}), ...(b.complete !== undefined ? { onboardingComplete: b.complete } : {}),
  }).where(eq(userProfiles.userId, user.id));
  await audit(user.id, "profile_update", "profile", user.id, { fields: changed });
  let reassessment = null;
  if (profile.onboardingComplete && changed.length) reassessment = await triggerReassessment(user.id, "PROFILE_CHANGED", { changedFields: changed });
  return { ok: true, changed, reassessment };
});
