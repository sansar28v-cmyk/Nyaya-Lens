import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { documents, extractedDocumentFields, documentSchemeMappings, cases, caseSchemes, schemes, schemeSources, eligibilityEvaluations, tasks, investigationEvidence, agentRuns, actionPlans, userProfiles, schemeEligibilityRules, schemeDocuments } from "@/db/schema";
import { HttpError } from "./http";
import type { RunState } from "./agents/types";

export async function getCaseDetail(userId: string, idOrLatest: string) {
  const [c] = idOrLatest === "latest"
    ? await db.select().from(cases).where(eq(cases.userId, userId)).orderBy(desc(cases.createdAt)).limit(1)
    : await db.select().from(cases).where(and(eq(cases.id, idOrLatest), eq(cases.userId, userId))).limit(1);
  if (!c) {
    if (idOrLatest === "latest") return null;
    throw new HttpError(404, "Case not found");
  }
  const cs = await db.select().from(caseSchemes).where(eq(caseSchemes.caseId, c.id));
  const ids = cs.map((x) => x.schemeId);
  const [sch, src, evals, taskRows, evidence, runs, plans, profile] = await Promise.all([
    ids.length ? db.select().from(schemes).where(inArray(schemes.id, ids)) : [],
    ids.length ? db.select().from(schemeSources).where(inArray(schemeSources.schemeId, ids)) : [],
    db.select().from(eligibilityEvaluations).where(eq(eligibilityEvaluations.caseId, c.id)),
    db.select().from(tasks).where(eq(tasks.caseId, c.id)).orderBy(desc(tasks.priority)),
    db.select().from(investigationEvidence).where(eq(investigationEvidence.caseId, c.id)).orderBy(desc(investigationEvidence.createdAt)),
    db.select().from(agentRuns).where(eq(agentRuns.caseId, c.id)).orderBy(desc(agentRuns.createdAt)).limit(20),
    db.select().from(actionPlans).where(and(eq(actionPlans.caseId, c.id), eq(actionPlans.isCurrent, true))).limit(1),
    db.select().from(userProfiles).where(eq(userProfiles.userId, userId)).limit(1),
  ]);
  const latest = runs[0];
  const st = latest?.state as unknown as RunState | undefined;
  return {
    case: c,
    schemes: cs.map((x) => ({ ...x, scheme: sch.find((s) => s.id === x.schemeId)!, sources: src.filter((s) => s.schemeId === x.schemeId) })).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)),
    evaluations: evals,
    tasks: taskRows,
    evidence,
    runs: runs.map((r) => ({ id: r.id, kind: r.kind, status: r.status, mode: r.mode, trigger: r.trigger, failedNode: r.failedNode, currentNode: r.currentNode, error: r.error, startedAt: r.startedAt, finishedAt: r.finishedAt, createdAt: r.createdAt, loopCount: r.loopCount })),
    plan: plans[0] ?? null,
    profile: profile[0] ? { data: profile[0].data, fieldSources: profile[0].fieldSources } : null,
    pendingQuestions: latest?.status === "AWAITING_USER" ? st?.pending_user_questions ?? [] : [],
    latestRun: latest ? { id: latest.id, status: latest.status, mode: latest.mode, failedNode: latest.failedNode, error: latest.error } : null,
  };
}

export async function getSchemeFull(id: string) {
  const [s] = await db.select().from(schemes).where(eq(schemes.id, id)).limit(1);
  if (!s) throw new HttpError(404, "Scheme not found");
  const [rules, docs, sources] = await Promise.all([
    db.select().from(schemeEligibilityRules).where(eq(schemeEligibilityRules.schemeId, id)),
    db.select().from(schemeDocuments).where(eq(schemeDocuments.schemeId, id)),
    db.select().from(schemeSources).where(eq(schemeSources.schemeId, id)),
  ]);
  return { scheme: s, rules, docs, sources };
}

export async function ownRun(userId: string, id: string) {
  const [r] = await db.select().from(agentRuns).where(and(eq(agentRuns.id, id), eq(agentRuns.userId, userId))).limit(1);
  if (!r) throw new HttpError(404, "Run not found");
  return r;
}

export async function docsWithFields(userId: string, onlyId?: string) {
  const docs = await db.select().from(documents).where(eq(documents.userId, userId)).orderBy(desc(documents.createdAt));
  const ids = docs.map((d) => d.id);
  const [fields, maps] = ids.length ? await Promise.all([
    db.select().from(extractedDocumentFields).where(inArray(extractedDocumentFields.documentId, ids)),
    db.select().from(documentSchemeMappings).where(inArray(documentSchemeMappings.documentId, ids)),
  ]) : [[], []];
  return docs.filter((d) => !onlyId || d.id === onlyId).map((d) => ({
    id: d.id, filename: d.filename, mime: d.mime, size: d.size, docType: d.docType, classificationConfidence: d.classificationConfidence,
    status: d.status, ocrMethod: d.ocrMethod, error: d.error, createdAt: d.createdAt, textPreview: d.extractedText?.slice(0, 600) ?? null,
    fields: fields.filter((f) => f.documentId === d.id), mappings: maps.filter((m) => m.documentId === d.id),
  }));
}

