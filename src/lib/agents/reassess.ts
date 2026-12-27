import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { cases, caseSchemes, schemeEligibilityRules, reassessmentEvents, userConsents, notifications, tasks } from "@/db/schema";
import { startRun } from "./engine";

export type Trigger = "PROFILE_CHANGED" | "DOCUMENT_CONFIRMED" | "DOCUMENT_REMOVED" | "TASK_COMPLETED" | "RULE_DATA_CHANGED" | "MANUAL";

export async function hasConsent(userId: string, purpose = "ai_processing") {
  const [c] = await db.select().from(userConsents).where(and(eq(userConsents.userId, userId), eq(userConsents.purpose, purpose))).orderBy(desc(userConsents.createdAt)).limit(1);
  return !!c?.granted;
}

/** Only schemes touched by the change are returned. */
export async function affectedSchemes(caseId: string, info: { changedFields?: string[]; docType?: string | null; schemeIds?: string[]; all?: boolean }) {
  const inCase = await db.select({ id: caseSchemes.schemeId }).from(caseSchemes).where(eq(caseSchemes.caseId, caseId));
  const ids = inCase.map((x) => x.id);
  if (info.all) return ids;
  if (info.schemeIds) return ids.filter((i) => info.schemeIds!.includes(i));
  if (!ids.length) return [];
  const rules = await db.select().from(schemeEligibilityRules).where(inArray(schemeEligibilityRules.schemeId, ids));
  const fields = new Set(info.changedFields ?? []);
  if (fields.has("land_wet_acres") || fields.has("land_dry_acres")) fields.add("land_total_acres");
  const hit = new Set<string>();
  for (const r of rules) {
    if (fields.has(r.field) || (r.appliesIf && fields.has(r.appliesIf.field))) hit.add(r.schemeId);
    if (info.docType && r.requiredEvidence.includes(info.docType)) hit.add(r.schemeId);
  }
  return [...hit];
}

export async function triggerReassessment(userId: string, trigger: Trigger, info: { changedFields?: string[]; docType?: string | null; schemeIds?: string[]; caseId?: string; all?: boolean } = {}) {
  const [c] = info.caseId
    ? await db.select().from(cases).where(and(eq(cases.id, info.caseId), eq(cases.userId, userId))).limit(1)
    : await db.select().from(cases).where(eq(cases.userId, userId)).orderBy(desc(cases.createdAt)).limit(1);
  if (!c) return { runId: null, affected: [] as string[], reason: "no_case" };
  if (!(await hasConsent(userId))) return { runId: null, affected: [], reason: "no_consent" };
  const affected = await affectedSchemes(c.id, info);
  if (!affected.length) {
    await db.insert(reassessmentEvents).values({ caseId: c.id, trigger, changed: { fields: info.changedFields ?? [], docType: info.docType ?? null }, affectedSchemeIds: [] });
    return { runId: null, affected, reason: "no_scheme_affected" };
  }
  const runId = await startRun({ caseId: c.id, userId, kind: "REASSESS", trigger, scopeSchemeIds: affected });
  await db.insert(reassessmentEvents).values({ caseId: c.id, trigger, changed: { fields: info.changedFields ?? [], docType: info.docType ?? null }, affectedSchemeIds: affected, runId });
  return { runId, affected, reason: "started" };
}

export async function onTaskCompleted(userId: string, taskId: string) {
  const [t] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!t) return null;
  const res = await triggerReassessment(userId, "TASK_COMPLETED", { caseId: t.caseId, schemeIds: t.schemeIds.length ? t.schemeIds : undefined, docType: t.docType });
  if (!res.runId && res.reason === "no_scheme_affected") {
    await db.insert(notifications).values({ userId, caseId: t.caseId, type: "REASSESSED", title: "Task completed", titleTa: "பணி முடிந்தது", body: "No scheme was affected by this change.", bodyTa: "இந்த மாற்றத்தால் எந்தத் திட்டமும் பாதிக்கப்படவில்லை." });
  }
  return res;
}
