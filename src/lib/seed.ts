import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { schemes, schemeSources, schemeEligibilityRules, schemeDocuments, users, userProfiles } from "@/db/schema";
import { SCHEMES } from "./seed-data";
import { hashPassword } from "./auth";

export const DEMO_EMAIL = "demo@nyaya-lens.local";
export const DEMO_PASSWORD = "demo-only-password";

let seeding: Promise<void> | null = null;

export function ensureSeed() {
  if (!seeding) seeding = doSeed().catch((e) => { seeding = null; throw e; });
  return seeding;
}

async function doSeed() {
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schemes);
  const [{ r }] = await db.select({ r: sql<number>`count(*)::int` }).from(schemeEligibilityRules);
  const expectedRules = SCHEMES.reduce((a, s) => a + s.rules.length, 0);
  if (n === SCHEMES.length && r === expectedRules) return;
  for (const s of SCHEMES) {
    const sourceId = `${s.id}-src`;
    await db.insert(schemes).values({
      id: s.id, name: s.name, nameTa: s.nameTa, level: s.level, state: s.state ?? null, category: s.category,
      department: s.department, summary: s.summary, benefitText: s.benefit, benefitAnnualValue: s.value,
      applyUrl: s.apply, deadlineNote: s.deadline, urgency: s.urgency, keywords: s.keywords,
      verificationStatus: "DEMO_UNVERIFIED", lastVerifiedAt: null,
    }).onConflictDoUpdate({ target: schemes.id, set: { name: s.name, summary: s.summary, benefitText: s.benefit, keywords: s.keywords, benefitAnnualValue: s.value, urgency: s.urgency } });
    await db.insert(schemeSources).values({ id: sourceId, schemeId: s.id, title: s.source.title, url: s.source.url, publisher: s.source.publisher, verificationStatus: "DEMO_UNVERIFIED" })
      .onConflictDoUpdate({ target: schemeSources.id, set: { title: s.source.title, url: s.source.url } });
    await db.delete(schemeEligibilityRules).where(eq(schemeEligibilityRules.schemeId, s.id));
    await db.insert(schemeEligibilityRules).values(s.rules.map((r) => ({
      schemeId: s.id, ruleId: r.id, field: r.field, operator: r.op, value: r.value ?? null, unit: r.unit ?? null, sourceId,
      requiredEvidence: r.evidence ?? [], appliesIf: r.appliesIf ?? null, verificationStatus: "DEMO_UNVERIFIED", description: r.text, descriptionTa: r.textTa ?? null,
    })));
    await db.delete(schemeDocuments).where(eq(schemeDocuments.schemeId, s.id));
    await db.insert(schemeDocuments).values(s.docs.map((d) => ({ schemeId: s.id, docType: d.type, label: d.label, required: true })));
  }
}

/** Real demo account in the real database. No fake success: failures propagate. */
export async function ensureDemoUser() {
  await ensureSeed();
  const [u] = await db.select().from(users).where(eq(users.email, DEMO_EMAIL)).limit(1);
  if (u) return u;
  const [created] = await db.insert(users).values({ email: DEMO_EMAIL, name: "Demo User", passwordHash: hashPassword(DEMO_PASSWORD), isDemo: true }).returning();
  await db.insert(userProfiles).values({ userId: created.id }).onConflictDoNothing();
  return created;
}
