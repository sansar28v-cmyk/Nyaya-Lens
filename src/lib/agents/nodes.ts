import "server-only";
import { and, eq, inArray, desc } from "drizzle-orm";
import { db } from "@/db";
import {
  schemes, schemeSources, schemeEligibilityRules, schemeDocuments, userProfiles, documents, extractedDocumentFields,
  eligibilityEvaluations, investigationEvidence, caseSchemes, actionPlans, tasks, notifications, cases,
} from "@/db/schema";
import { derive, evaluate, summarizeScheme, type DocInput, type Rule, type Operator } from "../rules";
import { coerce, ESSENTIAL_FIELDS, FIELD_MAP } from "../profile-fields";
import { getProvider } from "../llm";
import { buildPlan } from "./plan";
import type { EvalRow, NodeName, PendingQuestion, RunFaults, RunState, SchemeMeta, SchemeReport, DocInv, GapReport, VerificationReport } from "./types";
import { z } from "zod";

export interface Ctx {
  runId: string; caseId: string; userId: string; state: RunState; faults: RunFaults;
  emit: (type: string, agent: string | null, message: string, payload?: Record<string, unknown>) => Promise<void>;
  tool: (name: string, message: string, payload?: Record<string, unknown>) => Promise<void>;
  loopCount: number;
}
type Patch = Partial<RunState>;

const MAX_LLM_CALLS = 4;

export async function loadDocs(userId: string) {
  const docs = await db.select().from(documents).where(eq(documents.userId, userId));
  const ids = docs.map((d) => d.id);
  const fields = ids.length ? await db.select().from(extractedDocumentFields).where(inArray(extractedDocumentFields.documentId, ids)) : [];
  const inventory: DocInv[] = docs.map((d) => ({
    id: d.id, type: d.docType, status: d.status, filename: d.filename,
    fields: Object.fromEntries(fields.filter((f) => f.documentId === d.id && f.confirmed).map((f) => [f.field, coerce(f.field, f.confirmedValue)])),
  }));
  const inputs: DocInput[] = inventory.filter((d) => d.status === "CONFIRMED" && d.type).map((d) => ({ id: d.id, type: d.type as string, confirmed: true, fields: d.fields }));
  return { inventory, inputs };
}

// ---------------------------------------------------------------- ProfileAgent
export async function profileNode(ctx: Ctx): Promise<Patch> {
  await ctx.tool("profile.load", "Loading the citizen's saved profile");
  const [row] = await db.select().from(userProfiles).where(eq(userProfiles.userId, ctx.userId)).limit(1);
  const data = (row?.data ?? {}) as Record<string, unknown>;
  const sources = (row?.fieldSources ?? {}) as Record<string, string>;
  const known = Object.keys(data).filter((k) => data[k] !== undefined && data[k] !== null && data[k] !== "");
  await ctx.emit("tool_result", "ProfileAgent", `Profile loaded: ${known.length} fields known`, { known: known.length });
  await db.delete(investigationEvidence).where(and(eq(investigationEvidence.caseId, ctx.caseId), eq(investigationEvidence.kind, "PROFILE")));
  await db.insert(investigationEvidence).values({ caseId: ctx.caseId, runId: ctx.runId, kind: "PROFILE", title: "Self-declared profile", detail: `${known.length} fields provided by the user; ${Object.values(sources).filter((s) => s.startsWith("document:")).length} confirmed from documents.`, ref: { fields: known } });
  await ctx.emit("evidence_added", "ProfileAgent", "Evidence added: self-declared profile snapshot", { kind: "PROFILE" });
  const pending: PendingQuestion[] = [];
  if (!ctx.state.skip_questions) {
    for (const f of ESSENTIAL_FIELDS) {
      if (data[f] === undefined || data[f] === null || data[f] === "") {
        const def = FIELD_MAP[f];
        pending.push({ field: f, question: `${def.label}?`, question_ta: `${def.labelTa}?` });
        await ctx.emit("missing_info", "ProfileAgent", `Missing essential detail: ${def.label}`, { field: f });
      }
    }
  }
  return { profile: derive(data), field_sources: sources, pending_user_questions: pending };
}

// ---------------------------------------------------------------- DiscoveryAgent
export async function discoveryNode(ctx: Ctx): Promise<Patch> {
  const p = ctx.state.profile;
  await ctx.tool("schemes.search", "Structured search over the scheme database (state, level, keywords)", { scope: ctx.state.scope_scheme_ids });
  let all = await db.select().from(schemes).where(eq(schemes.status, "ACTIVE"));
  if (ctx.state.scope_scheme_ids) all = all.filter((s) => ctx.state.scope_scheme_ids!.includes(s.id));
  const words = new Set<string>();
  if (p.occupation) words.add(String(p.occupation).replace("_", " "));
  if (p.enrolled_higher_ed === true) ["student", "college", "scholarship"].forEach((w) => words.add(w));
  if (p.owns_agri_land === true) ["farmer", "land", "agriculture"].forEach((w) => words.add(w));
  if (p.gender === "female") ["women", "woman", "girl"].forEach((w) => words.add(w));
  if (p.gender === "male") ["boy"].forEach((w) => words.add(w));
  if (p.category === "SC") words.add("sc");
  if (typeof p.annual_family_income === "number" && p.annual_family_income < 300000) ["low income", "health", "income"].forEach((w) => words.add(w));
  const candidates: RunState["candidate_schemes"] = [];
  const screened: string[] = [];
  for (const s of all) {
    if (s.level === "STATE" && p.state && s.state && p.state !== s.state) { screened.push(`${s.name} (state ${s.state})`); continue; }
    const hits = [...words].filter((w) => s.keywords.includes(w) || s.summary.toLowerCase().includes(w));
    candidates.push({ scheme_id: s.id, score: 1 + hits.length, reasons: hits.length ? [`matches: ${hits.join(", ")}`] : ["in scope for your state / central level"] });
  }
  candidates.sort((a, b) => b.score - a.score);
  await ctx.emit("tool_result", "DiscoveryAgent", `${candidates.length} candidate schemes from ${all.length} in the database${screened.length ? `; ${screened.length} screened out by state` : ""}`, { candidates: candidates.map((c) => c.scheme_id), screened });

  const ids = candidates.map((c) => c.scheme_id);
  const [rules, docsReq, sources] = ids.length ? await Promise.all([
    db.select().from(schemeEligibilityRules).where(inArray(schemeEligibilityRules.schemeId, ids)),
    db.select().from(schemeDocuments).where(inArray(schemeDocuments.schemeId, ids)),
    db.select().from(schemeSources).where(inArray(schemeSources.schemeId, ids)),
  ]) : [[], [], []];
  void rules;
  const meta: Record<string, SchemeMeta> = {};
  for (const s of all) {
    meta[s.id] = {
      id: s.id, name: s.name, nameTa: s.nameTa, value: s.benefitAnnualValue, urgency: s.urgency, verification: s.verificationStatus,
      source_url: sources.find((x) => x.schemeId === s.id)?.url ?? s.applyUrl,
      required_docs: docsReq.filter((d) => d.schemeId === s.id && d.required).map((d) => ({ type: d.docType, label: d.label })),
    };
  }
  return { candidate_schemes: candidates, scheme_meta: { ...ctx.state.scheme_meta, ...meta } };
}

// ---------------------------------------------------------------- EligibilityInvestigator
export async function eligibilityNode(ctx: Ctx): Promise<Patch> {
  const st = ctx.state;
  const ids = st.candidate_schemes.map((c) => c.scheme_id);
  await ctx.tool("rules.load", `Loading machine-readable rules for ${ids.length} schemes`);
  const rules = ids.length ? await db.select().from(schemeEligibilityRules).where(inArray(schemeEligibilityRules.schemeId, ids)) : [];
  const { inputs: docs } = await loadDocs(ctx.userId);
  await ctx.tool("rules.evaluate", `Evaluating criteria with the deterministic rule engine (${docs.length} confirmed document(s) available)`);
  const reports: Record<string, SchemeReport> = {};
  let faultInjected = false;

  for (const id of ids) {
    const m = st.scheme_meta[id];
    const rows: EvalRow[] = [];
    for (const r of rules.filter((x) => x.schemeId === id)) {
      const rule: Rule = { rule_id: r.ruleId, field: r.field, operator: r.operator as Operator, value: r.value, unit: r.unit, source_id: r.sourceId, required_evidence: r.requiredEvidence, verification_status: r.verificationStatus, applies_if: r.appliesIf as Rule["applies_if"], description: r.description };
      const e = evaluate(rule, st.profile, docs, st.field_sources);
      const gap = rule.applies_if && (st.profile[rule.applies_if.field] === undefined || st.profile[rule.applies_if.field] === null) ? rule.applies_if.field : rule.field;
      let row: EvalRow = { ...e, scheme_id: id, field: r.field, rule_text: r.description, required_evidence: r.requiredEvidence, gap_field: gap, operator: r.operator, expected: r.value, unit: r.unit, rule_verification: r.verificationStatus };
      if ((ctx.faults.unsupported_claim_always || (ctx.faults.unsupported_claim_once && !ctx.state.faults_consumed.includes("unsupported_claim_once"))) && !faultInjected && e.status !== "MET" && e.status !== "NOT_APPLICABLE") {
        // TEST-ONLY fault: fabricate an unsupported MET claim so the Critic must catch it.
        row = { ...row, status: "MET", reason: "Claimed met without evidence (injected fault)", evidence_refs: [], confidence: 0.99 };
        faultInjected = true;
      }
      rows.push(row);
      await ctx.emit("requirement_evaluated", "EligibilityInvestigator", `${m.name} · ${r.description} → ${row.status}`, { scheme_id: id, rule_id: r.ruleId, status: row.status, field: r.field });
    }
    const docTypes = m.required_docs.map((d) => d.type);
    const sum = summarizeScheme(rows, docTypes, docs.map((d) => d.type));
    reports[id] = { scheme_id: id, reused: false, evaluations: rows, overall: sum.overall, counts: sum.counts, readiness: sum.readiness, eligibility_confidence: sum.eligibilityConfidence, document_completeness: sum.documentCompleteness, application_readiness: sum.applicationReadiness };

    for (const row of rows) {
      await db.insert(eligibilityEvaluations).values({ caseId: ctx.caseId, schemeId: id, ruleId: row.rule_id, status: row.status, reason: row.reason, evidenceRefs: row.evidence_refs, confidence: row.confidence, sourceId: row.source_id, userDataUsed: row.user_data_used, runId: ctx.runId, evaluatedAt: new Date(row.evaluated_at) })
        .onConflictDoUpdate({ target: [eligibilityEvaluations.caseId, eligibilityEvaluations.schemeId, eligibilityEvaluations.ruleId], set: { status: row.status, reason: row.reason, evidenceRefs: row.evidence_refs, confidence: row.confidence, userDataUsed: row.user_data_used, runId: ctx.runId, evaluatedAt: new Date(row.evaluated_at) } });
    }
    await db.delete(investigationEvidence).where(and(eq(investigationEvidence.caseId, ctx.caseId), eq(investigationEvidence.schemeId, id), inArray(investigationEvidence.kind, ["SOURCE", "DOCUMENT"])));
    await db.insert(investigationEvidence).values({ caseId: ctx.caseId, runId: ctx.runId, schemeId: id, kind: "SOURCE", title: `Source for ${m.name}`, detail: m.verification === "DEMO_UNVERIFIED" ? "DEMO DATA — NOT VERIFIED against the official portal" : "Verified against official source", ref: { url: m.source_url } });
    const docRefs = Array.from(new Set(rows.flatMap((r) => r.evidence_refs.filter((x) => x.startsWith("document:")))));
    for (const ref of docRefs) {
      await db.insert(investigationEvidence).values({ caseId: ctx.caseId, runId: ctx.runId, schemeId: id, kind: "DOCUMENT", title: `Confirmed document supports ${m.name}`, detail: ref, ref: { document_id: ref.slice(9) } });
      await ctx.emit("evidence_added", "EligibilityInvestigator", `Evidence added: confirmed document supports ${m.name}`, { scheme_id: id, ref });
    }
  }
  if (faultInjected && !ctx.faults.unsupported_claim_always) ctx.state.faults_consumed.push("unsupported_claim_once");

  // reassessment: reuse stored results for schemes outside the scope
  if (st.kind === "REASSESS" && st.scope_scheme_ids) {
    const others = await db.select().from(caseSchemes).where(eq(caseSchemes.caseId, ctx.caseId));
    const evs = await db.select().from(eligibilityEvaluations).where(eq(eligibilityEvaluations.caseId, ctx.caseId));
    const allMeta = await db.select().from(schemes);
    const needMeta = others.filter((o) => !ids.includes(o.schemeId));
    const rulesOther = needMeta.length ? await db.select().from(schemeEligibilityRules).where(inArray(schemeEligibilityRules.schemeId, needMeta.map((o) => o.schemeId))) : [];
    const docsReq = needMeta.length ? await db.select().from(schemeDocuments).where(inArray(schemeDocuments.schemeId, needMeta.map((o) => o.schemeId))) : [];
    const srcs = needMeta.length ? await db.select().from(schemeSources).where(inArray(schemeSources.schemeId, needMeta.map((o) => o.schemeId))) : [];
    const meta = { ...st.scheme_meta };
    for (const o of needMeta) {
      const s = allMeta.find((x) => x.id === o.schemeId);
      if (!s) continue;
      meta[o.schemeId] = { id: s.id, name: s.name, nameTa: s.nameTa, value: s.benefitAnnualValue, urgency: s.urgency, verification: s.verificationStatus, source_url: srcs.find((x) => x.schemeId === s.id)?.url ?? s.applyUrl, required_docs: docsReq.filter((d) => d.schemeId === s.id).map((d) => ({ type: d.docType, label: d.label })) };
      const rows: EvalRow[] = evs.filter((e) => e.schemeId === o.schemeId).map((e) => {
        const r = rulesOther.find((x) => x.schemeId === o.schemeId && x.ruleId === e.ruleId);
        return { rule_id: e.ruleId, status: e.status as EvalRow["status"], reason: e.reason, evidence_refs: e.evidenceRefs, confidence: e.confidence, source_id: e.sourceId ?? "", evaluated_at: e.evaluatedAt.toISOString(), user_data_used: e.userDataUsed, scheme_id: o.schemeId, field: r?.field ?? "", rule_text: r?.description ?? e.ruleId, required_evidence: r?.requiredEvidence ?? [], gap_field: r?.field ?? "", operator: r?.operator ?? "", expected: r?.value, unit: r?.unit, rule_verification: r?.verificationStatus ?? "" };
      });
      const sum = summarizeScheme(rows, meta[o.schemeId].required_docs.map((d) => d.type), docs.map((d) => d.type));
      reports[o.schemeId] = { scheme_id: o.schemeId, reused: true, evaluations: rows, overall: sum.overall, counts: sum.counts, readiness: sum.readiness, eligibility_confidence: sum.eligibilityConfidence, document_completeness: sum.documentCompleteness, application_readiness: sum.applicationReadiness };
    }
    await ctx.emit("tool_result", "EligibilityInvestigator", `Reassessment scope: ${ids.length} scheme(s) re-evaluated; ${needMeta.length} reused unchanged`, { reevaluated: ids, reused: needMeta.map((o) => o.schemeId) });
    return { eligibility_reports: reports, scheme_meta: meta };
  }
  const summary = Object.values(reports).reduce((a, r) => { a[r.overall] = (a[r.overall] ?? 0) + 1; return a; }, {} as Record<string, number>);
  await ctx.emit("tool_result", "EligibilityInvestigator", `Evaluated ${ids.length} schemes: ${Object.entries(summary).map(([k, v]) => `${v} ${k.toLowerCase().replace("_", " ")}`).join(", ")}`, { summary });
  return { eligibility_reports: reports };
}

// ---------------------------------------------------------------- DocumentAgent
export async function documentNode(ctx: Ctx): Promise<Patch> {
  await ctx.tool("documents.inventory", "Reading the document inventory");
  const { inventory } = await loadDocs(ctx.userId);
  const confirmedTypes = inventory.filter((d) => d.status === "CONFIRMED" && d.type).map((d) => d.type as string);
  await ctx.emit("tool_result", "DocumentAgent", `${inventory.length} document(s) on file, ${confirmedTypes.length} confirmed`, { total: inventory.length, confirmed: confirmedTypes.length });
  const reports = { ...ctx.state.eligibility_reports };
  const missingDocs = new Map<string, { label: string; ids: Set<string> }>();
  const missingFields = new Map<string, Set<string>>();
  const nv: GapReport["needs_verification"] = [];
  for (const r of Object.values(reports)) {
    const m = ctx.state.scheme_meta[r.scheme_id];
    const sum = summarizeScheme(r.evaluations, m.required_docs.map((d) => d.type), confirmedTypes);
    reports[r.scheme_id] = { ...r, document_completeness: sum.documentCompleteness, application_readiness: sum.applicationReadiness };
    if (r.overall === "NOT_ELIGIBLE") continue;
    for (const d of m.required_docs) if (!confirmedTypes.includes(d.type)) {
      const e = missingDocs.get(d.type) ?? { label: d.label, ids: new Set<string>() };
      e.ids.add(r.scheme_id); missingDocs.set(d.type, e);
    }
    for (const e of r.evaluations) {
      if (e.status === "UNKNOWN") { const s = missingFields.get(e.gap_field) ?? new Set<string>(); s.add(r.scheme_id); missingFields.set(e.gap_field, s); }
      if (e.status === "NEEDS_VERIFICATION") nv.push({ scheme_id: r.scheme_id, rule_id: e.rule_id, doc_types: e.required_evidence });
    }
  }
  const gap: GapReport = {
    missing_docs: [...missingDocs].map(([doc_type, v]) => ({ doc_type, label: v.label, scheme_ids: [...v.ids] })),
    missing_fields: [...missingFields].map(([field, s]) => ({ field, scheme_ids: [...s] })),
    needs_verification: nv,
    pending_confirmation: inventory.filter((d) => d.status === "NEEDS_CONFIRMATION").map((d) => ({ document_id: d.id, filename: d.filename })),
  };
  for (const g of gap.missing_docs) await ctx.emit("missing_info", "DocumentAgent", `Missing confirmed document: ${g.label} (affects ${g.scheme_ids.length} scheme(s))`, { doc_type: g.doc_type, scheme_ids: g.scheme_ids });
  for (const g of gap.missing_fields) await ctx.emit("missing_info", "DocumentAgent", `Unknown profile detail: ${FIELD_MAP[g.field]?.label ?? g.field} (affects ${g.scheme_ids.length} scheme(s))`, { field: g.field });
  return { document_inventory: inventory, gap_report: gap, eligibility_reports: reports };
}

// ---------------------------------------------------------------- StrategyAgent
export async function strategyNode(ctx: Ctx): Promise<Patch> {
  await ctx.tool("plan.build", "Ranking schemes and building dependency-aware tasks (readiness, confidence, benefit, urgency, shared documents)");
  const fault = !!ctx.faults.invalid_plan_once && !ctx.state.faults_consumed.includes("invalid_plan_once");
  const plan = buildPlan({ reports: ctx.state.eligibility_reports, meta: ctx.state.scheme_meta, profile: ctx.state.profile, inventory: ctx.state.document_inventory, faultInvalid: fault });
  if (fault) ctx.state.faults_consumed.push("invalid_plan_once");
  let llmCalls = ctx.state.llm_call_count;
  const provider = getProvider();
  if (provider && llmCalls < MAX_LLM_CALLS) {
    try {
      llmCalls++;
      const facts = { schemes: Object.values(ctx.state.eligibility_reports).map((r) => ({ name: ctx.state.scheme_meta[r.scheme_id].name, status: r.overall, readiness: r.readiness })), topTasks: plan.tasks.slice(0, 3).map((t) => ({ title: t.title, why: t.why })) };
      const text = await provider.generateText(`Write a 2-3 sentence plain-language summary for a citizen. Use ONLY these facts, do not change any status, do not promise approval:\n${JSON.stringify(facts)}`, "You explain results of a deterministic eligibility engine. You never decide eligibility.");
      const clean = z.string().min(10).max(900).parse(text.trim());
      plan.summary = clean; plan.summary_mode = "ai";
      await ctx.emit("tool_result", "StrategyAgent", `Plan summary written by ${provider.name} (explanation only — statuses come from the rule engine)`, { provider: provider.name });
    } catch {
      await ctx.emit("tool_result", "StrategyAgent", "AI summary unavailable; using the deterministic summary", {});
    }
  }
  await ctx.emit("tool_result", "StrategyAgent", `Plan drafted: ${plan.tasks.length} task(s); top: ${plan.tasks[0]?.title ?? "none"}`, { tasks: plan.tasks.length });
  return { action_plan: plan, llm_call_count: llmCalls };
}

// ---------------------------------------------------------------- VerificationCritic
export async function verificationNode(ctx: Ctx): Promise<Patch> {
  const st = ctx.state;
  await ctx.tool("critic.reevaluate", "Independently re-running the rule engine on every claim and checking evidence links");
  const issues: VerificationReport["issues"] = [];
  const warnings: string[] = [];
  const fresh = Object.values(st.eligibility_reports).filter((r) => !r.reused);
  const ids = fresh.map((r) => r.scheme_id);
  const rules = ids.length ? await db.select().from(schemeEligibilityRules).where(inArray(schemeEligibilityRules.schemeId, ids)) : [];
  const { inputs } = await loadDocs(ctx.userId);
  const [row] = await db.select().from(userProfiles).where(eq(userProfiles.userId, ctx.userId)).limit(1);
  const profile = (row?.data ?? {}) as Record<string, unknown>;
  const sources = (row?.fieldSources ?? {}) as Record<string, string>;
  let checked = 0;
  for (const r of fresh) {
    for (const e of r.evaluations) {
      checked++;
      const rr = rules.find((x) => x.schemeId === r.scheme_id && x.ruleId === e.rule_id);
      if (!rr) { issues.push({ node: "eligibility", scheme_id: r.scheme_id, message: `Rule ${e.rule_id} does not exist in the database` }); continue; }
      const again = evaluate({ rule_id: rr.ruleId, field: rr.field, operator: rr.operator as Operator, value: rr.value, unit: rr.unit, source_id: rr.sourceId, required_evidence: rr.requiredEvidence, verification_status: rr.verificationStatus, applies_if: rr.appliesIf as Rule["applies_if"] }, profile, inputs, sources);
      if (again.status !== e.status) issues.push({ node: "eligibility", scheme_id: r.scheme_id, message: `Claim "${e.rule_id}" says ${e.status} but the rule engine gives ${again.status}` });
      else if (e.status === "MET" && e.evidence_refs.length === 0) issues.push({ node: "eligibility", scheme_id: r.scheme_id, message: `Claim "${e.rule_id}" is MET without any evidence reference` });
    }
    if (r.evaluations.length === 0) issues.push({ node: "eligibility", scheme_id: r.scheme_id, message: "Scheme has no evaluated criteria" });
    if (ctx.state.scheme_meta[r.scheme_id]?.verification === "DEMO_UNVERIFIED") warnings.push(`${st.scheme_meta[r.scheme_id].name}: scheme data is DEMO_UNVERIFIED`);
  }
  const plan = st.action_plan;
  if (!plan) issues.push({ node: "strategy", message: "No action plan was produced" });
  else {
    const keys = new Set(plan.tasks.map((t) => t.dedupe_key));
    for (const t of plan.tasks) {
      for (const sid of t.scheme_ids) if (!st.eligibility_reports[sid]) issues.push({ node: "strategy", message: `Task "${t.title}" references unknown scheme ${sid}` });
      for (const d of t.depends_on) if (!keys.has(d)) issues.push({ node: "strategy", message: `Task "${t.title}" depends on missing task ${d}` });
    }
    for (const g of st.gap_report?.missing_fields ?? []) if (!keys.has(`info:${g.field}`)) issues.push({ node: "strategy", message: `Unknown field ${g.field} has no task` });
  }
  const report: VerificationReport = { passed: issues.length === 0, checked_at: new Date().toISOString(), issues, warnings: [...new Set(warnings)] };
  if (report.passed) await ctx.emit("tool_result", "VerificationCritic", `All ${checked} claim(s) re-verified; plan consistent`, { checked, warnings: report.warnings.length });
  else for (const i of issues) await ctx.emit("verification_failed", "VerificationCritic", `${i.message} → reopening ${i.node}`, { node: i.node, scheme_id: i.scheme_id });
  return { verification_report: report };
}

// ---------------------------------------------------------------- Finalize
export async function recomputeBlocked(caseId: string) {
  const all = await db.select().from(tasks).where(eq(tasks.caseId, caseId));
  const done = new Set(all.filter((t) => t.status === "COMPLETED").map((t) => t.dedupeKey));
  const exist = new Set(all.map((t) => t.dedupeKey));
  for (const t of all) {
    if (t.status === "COMPLETED") continue;
    const blocked = t.dependsOn.some((k) => exist.has(k) && !done.has(k));
    if (blocked && t.status === "TODO") await db.update(tasks).set({ status: "BLOCKED", updatedAt: new Date() }).where(eq(tasks.id, t.id));
    if (!blocked && t.status === "BLOCKED") await db.update(tasks).set({ status: "TODO", updatedAt: new Date() }).where(eq(tasks.id, t.id));
  }
}

export async function finalizeNode(ctx: Ctx): Promise<Patch> {
  const st = ctx.state;
  const plan = st.action_plan!;
  await ctx.tool("db.persist", "Saving case results, action plan and tasks");
  for (const r of Object.values(st.eligibility_reports)) {
    const rk = plan.ranking.find((x) => x.scheme_id === r.scheme_id);
    const vals = { overallStatus: r.overall, readiness: r.readiness, eligibilityConfidence: r.eligibility_confidence, documentCompleteness: r.document_completeness, applicationReadiness: r.application_readiness, rank: rk?.rank ?? null, rationale: rk?.rationale ?? null, counts: r.counts as Record<string, number>, updatedAt: new Date() };
    await db.insert(caseSchemes).values({ caseId: ctx.caseId, schemeId: r.scheme_id, ...vals }).onConflictDoUpdate({ target: [caseSchemes.caseId, caseSchemes.schemeId], set: vals });
  }
  const prev = await db.select().from(actionPlans).where(eq(actionPlans.caseId, ctx.caseId)).orderBy(desc(actionPlans.version)).limit(1);
  await db.update(actionPlans).set({ isCurrent: false }).where(eq(actionPlans.caseId, ctx.caseId));
  const [ap] = await db.insert(actionPlans).values({ caseId: ctx.caseId, version: (prev[0]?.version ?? 0) + 1, summary: plan.summary, summaryMode: plan.summary_mode, runId: ctx.runId }).returning();
  const existing = await db.select().from(tasks).where(eq(tasks.caseId, ctx.caseId));
  const draftKeys = new Set(plan.tasks.map((t) => t.dedupe_key));
  const confirmedTypes = new Set(st.document_inventory.filter((d) => d.status === "CONFIRMED").map((d) => d.type));
  for (const t of plan.tasks) {
    const ex = existing.find((e) => e.dedupeKey === t.dedupe_key);
    const common = { planId: ap.id, kind: t.kind, title: t.title, titleTa: t.title_ta, description: t.description, descriptionTa: t.description_ta, priority: t.priority, whyPrioritized: t.why, whyTa: t.why_ta, dependsOn: t.depends_on, schemeIds: t.scheme_ids, docType: t.doc_type ?? null, fieldKey: t.field_key ?? null, updatedAt: new Date() };
    if (ex) await db.update(tasks).set(common).where(eq(tasks.id, ex.id));
    else await db.insert(tasks).values({ caseId: ctx.caseId, dedupeKey: t.dedupe_key, status: "TODO", ...common });
  }
  for (const e of existing) {
    if (draftKeys.has(e.dedupeKey) || e.status === "COMPLETED") continue;
    const resolved =
      (e.kind === "PROVIDE_INFO" && e.fieldKey && st.profile[e.fieldKey] !== undefined && st.profile[e.fieldKey] !== null) ||
      ((e.kind === "UPLOAD_DOCUMENT" || e.kind === "OBTAIN_DOCUMENT") && e.docType && confirmedTypes.has(e.docType)) ||
      (e.kind === "CONFIRM_DOCUMENT" && e.docType && confirmedTypes.has(e.docType));
    if (resolved) await db.update(tasks).set({ status: "COMPLETED", completedAt: new Date(), notes: [e.notes, "Resolved automatically: the requirement is now satisfied."].filter(Boolean).join("\n"), updatedAt: new Date() }).where(eq(tasks.id, e.id));
    else if (e.status === "TODO" || e.status === "BLOCKED") await db.delete(tasks).where(eq(tasks.id, e.id));
  }
  await recomputeBlocked(ctx.caseId);
  await db.update(cases).set({ latestRunId: ctx.runId, updatedAt: new Date() }).where(eq(cases.id, ctx.caseId));
  const counts = Object.values(st.eligibility_reports).reduce((a, r) => { a[r.overall] = (a[r.overall] ?? 0) + 1; return a; }, {} as Record<string, number>);
  const ok = (counts.ELIGIBLE ?? 0) + (counts.LIKELY_ELIGIBLE ?? 0);
  await db.insert(notifications).values({
    userId: ctx.userId, caseId: ctx.caseId, type: st.kind === "REASSESS" ? "REASSESSED" : "INVESTIGATION_COMPLETE",
    title: st.kind === "REASSESS" ? "Your plan was updated" : "Investigation complete",
    titleTa: st.kind === "REASSESS" ? "உங்கள் திட்டம் புதுப்பிக்கப்பட்டது" : "ஆய்வு நிறைவடைந்தது",
    body: `${ok} scheme(s) look eligible or likely eligible; ${plan.tasks.length} task(s) in your plan.`,
    bodyTa: `${ok} திட்டம்(கள்) தகுதியாகத் தெரிகிறது; உங்கள் திட்டத்தில் ${plan.tasks.length} பணிகள் உள்ளன.`,
  });
  await ctx.emit("tool_result", "Finalize", `Saved plan v${ap.version} with ${plan.tasks.length} task(s)`, { version: ap.version });
  return {};
}

export const NODE_FN: Record<NodeName, (c: Ctx) => Promise<Patch>> = {
  profile: profileNode, discovery: discoveryNode, eligibility: eligibilityNode, document: documentNode,
  strategy: strategyNode, verification: verificationNode, finalize: finalizeNode,
};
