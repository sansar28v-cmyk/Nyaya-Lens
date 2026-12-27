import { afterAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { agentRuns, caseSchemes, eligibilityEvaluations, tasks } from "@/db/schema";
import { startRun, executeRun, retryRun, resumeRun } from "@/lib/agents/engine";
import { triggerReassessment } from "@/lib/agents/reassess";
import { getCaseDetail } from "@/lib/queries";
import { HttpError } from "@/lib/http";
import { makeUser, cleanup, events, getRun, addConfirmedDoc } from "./helpers";

const created: string[] = [];
const mk = async (...a: Parameters<typeof makeUser>) => { const r = await makeUser(...a); created.push(r.user.id); return r; };
afterAll(async () => { for (const id of created) await cleanup(id); });

async function waitDone(runId: string, statuses = ["COMPLETED", "FAILED", "AWAITING_USER"]) {
  for (let i = 0; i < 200; i++) { const r = await getRun(runId); if (statuses.includes(r.status)) return r; await new Promise((r) => setTimeout(r, 100)); }
  throw new Error("timeout");
}

describe("full investigation", () => {
  it("runs end to end with persisted events and UNKNOWN handled", async () => {
    const { user, caseId } = await mk("student");
    const runId = await startRun({ caseId, userId: user.id, autostart: false });
    await executeRun(runId);
    const run = await getRun(runId);
    expect(run.status).toBe("COMPLETED");
    const ev = await events(runId);
    const types = ev.map((e) => e.type);
    for (const t of ["workflow_started", "agent_started", "tool_called", "tool_result", "requirement_evaluated", "agent_completed", "workflow_completed"]) expect(types).toContain(t);
    expect(ev.map((e) => e.seq)).toEqual([...ev.map((e) => e.seq)].sort((a, b) => a - b));
    const cs = await db.select().from(caseSchemes).where(eq(caseSchemes.caseId, caseId));
    const csss = cs.find((c) => c.schemeId === "csss")!;
    expect(csss.overallStatus).toBe("LIKELY_ELIGIBLE"); // declared, not yet verified
    expect(cs.find((c) => c.schemeId === "kmut")!.overallStatus).toBe("NOT_ELIGIBLE"); // age 19
    expect(cs.find((c) => c.schemeId === "post-matric-sc")!.overallStatus).toBe("NOT_ELIGIBLE"); // BC, not SC
    const evals = await db.select().from(eligibilityEvaluations).where(eq(eligibilityEvaluations.caseId, caseId));
    const states = new Set(evals.map((e) => e.status));
    for (const s of ["MET", "NOT_MET", "NEEDS_VERIFICATION", "NOT_APPLICABLE"]) expect(states.has(s)).toBe(true);
    const t = await db.select().from(tasks).where(eq(tasks.caseId, caseId));
    expect(t.some((x) => x.dedupeKey === "upload:income_certificate")).toBe(true);
    const up = t.find((x) => x.dedupeKey === "upload:income_certificate")!;
    expect(up.status).toBe("BLOCKED"); // depends on obtain (income cert not held)
  });

  it("missing income pauses (AWAITING_USER); skip continues with UNKNOWN, never eligible/ineligible", async () => {
    const { user, caseId } = await mk("student", { annual_family_income: undefined });
    const runId = await startRun({ caseId, userId: user.id, autostart: false });
    await executeRun(runId);
    expect((await getRun(runId)).status).toBe("AWAITING_USER");
    expect((await events(runId)).map((e) => e.type)).toContain("workflow_paused");
    await resumeRun(runId, {}, true);
    const r = await waitDone(runId);
    expect(r.status).toBe("COMPLETED");
    const evals = await db.select().from(eligibilityEvaluations).where(eq(eligibilityEvaluations.caseId, caseId));
    const inc = evals.find((e) => e.schemeId === "csss" && e.ruleId === "income")!;
    expect(inc.status).toBe("UNKNOWN");
    const cs = await db.select().from(caseSchemes).where(eq(caseSchemes.caseId, caseId));
    expect(cs.find((c) => c.schemeId === "csss")!.overallStatus).toBe("INCOMPLETE");
    const t = await db.select().from(tasks).where(eq(tasks.caseId, caseId));
    expect(t.some((x) => x.dedupeKey === "info:annual_family_income")).toBe(true);
  });

  it("resume with an answer evaluates the criterion", async () => {
    const { user, caseId } = await mk("student", { annual_family_income: undefined });
    const runId = await startRun({ caseId, userId: user.id, autostart: false });
    await executeRun(runId);
    await resumeRun(runId, { annual_family_income: 90000 }, false);
    expect((await waitDone(runId)).status).toBe("COMPLETED");
    const evals = await db.select().from(eligibilityEvaluations).where(eq(eligibilityEvaluations.caseId, caseId));
    expect(evals.find((e) => e.schemeId === "csss" && e.ruleId === "income")!.status).toBe("NEEDS_VERIFICATION");
  });
});

describe("verification critic", () => {
  it("reopens the eligibility node on an unsupported claim, then passes", async () => {
    const { user, caseId } = await mk("student");
    const runId = await startRun({ caseId, userId: user.id, autostart: false, faults: { unsupported_claim_once: true } });
    await executeRun(runId);
    const run = await getRun(runId);
    expect(run.status).toBe("COMPLETED");
    expect(run.loopCount).toBe(1);
    const ev = await events(runId);
    expect(ev.some((e) => e.type === "verification_failed")).toBe(true);
    const re = ev.find((e) => e.type === "replanning")!;
    expect((re.payload as { target: string }).target).toBe("eligibility");
    expect(ev.filter((e) => e.type === "agent_started" && e.agent === "EligibilityInvestigator").length).toBe(2);
    const evals = await db.select().from(eligibilityEvaluations).where(eq(eligibilityEvaluations.caseId, caseId));
    expect(evals.some((e) => e.status === "MET" && e.evidenceRefs.length === 0)).toBe(false);
  });
  it("reopens strategy on an invalid plan", async () => {
    const { user, caseId } = await mk("farmer");
    const runId = await startRun({ caseId, userId: user.id, autostart: false, faults: { invalid_plan_once: true } });
    await executeRun(runId);
    const ev = await events(runId);
    expect((ev.find((e) => e.type === "replanning")!.payload as { target: string }).target).toBe("strategy");
    expect((await getRun(runId)).status).toBe("COMPLETED");
  });
  it("enforces the loop limit (max 3)", async () => {
    const { user, caseId } = await mk("student");
    const runId = await startRun({ caseId, userId: user.id, autostart: false, faults: { unsupported_claim_always: true } });
    await executeRun(runId);
    const run = await getRun(runId);
    expect(run.loopCount).toBe(3);
    expect(run.status).toBe("COMPLETED");
    const ev = await events(runId);
    expect(ev.filter((e) => e.type === "replanning").length).toBe(4); // 3 reopenings + limit message
    expect(ev.at(-1)!.message).toContain("unresolved");
  });
});

describe("failure, retry and resume", () => {
  it("failed node preserves prior outputs; retry resumes from the failed node, not the start", async () => {
    const { user, caseId } = await mk("student");
    const runId = await startRun({ caseId, userId: user.id, autostart: false, faults: { fail_node_always: "strategy" } });
    await executeRun(runId);
    const failed = await getRun(runId);
    expect(failed.status).toBe("FAILED");
    expect(failed.failedNode).toBe("strategy");
    expect(Object.keys((failed.state as { eligibility_reports: object }).eligibility_reports).length).toBeGreaterThan(0);
    await db.update(agentRuns).set({ scope: { faults: {} } }).where(eq(agentRuns.id, runId));
    await retryRun(runId);
    expect((await waitDone(runId)).status).toBe("COMPLETED");
    const ev = await events(runId);
    expect(ev.filter((e) => e.type === "agent_started" && e.agent === "ProfileAgent").length).toBe(1);
    expect(ev.filter((e) => e.type === "agent_started" && e.agent === "EligibilityInvestigator").length).toBe(1);
    expect(ev.some((e) => e.type === "retry_started" && (e.payload as { node?: string }).node === "strategy")).toBe(true);
  });
});

describe("reassessment", () => {
  it("re-runs only affected schemes and flips the income criterion when a confirmed document appears", async () => {
    const { user, caseId } = await mk("student");
    const first = await startRun({ caseId, userId: user.id, autostart: false });
    await executeRun(first);
    await addConfirmedDoc(user.id, "income_certificate", { annual_family_income: "180000" });
    const res = await triggerReassessment(user.id, "DOCUMENT_CONFIRMED", { docType: "income_certificate", changedFields: ["annual_family_income"], caseId });
    expect(res.runId).toBeTruthy();
    expect(res.affected).toContain("csss");
    expect(res.affected).not.toContain("pm-kisan");
    expect(res.affected).not.toContain("pudhumai-penn"); // no income rule, no income-cert evidence
    const r = await waitDone(res.runId!);
    expect(r.status).toBe("COMPLETED");
    expect(r.kind).toBe("REASSESS");
    const evals = await db.select().from(eligibilityEvaluations).where(eq(eligibilityEvaluations.caseId, caseId));
    const inc = evals.find((e) => e.schemeId === "csss" && e.ruleId === "income")!;
    expect(inc.status).toBe("MET");
    expect(inc.evidenceRefs.some((x) => x.startsWith("document:"))).toBe(true);
    const t = await db.select().from(tasks).where(eq(tasks.caseId, caseId));
    expect(t.find((x) => x.dedupeKey === "upload:income_certificate")?.status).toBe("COMPLETED");
  });
  it("no consent => no run", async () => {
    const { user, caseId } = await mk("student");
    const { userConsents } = await import("@/db/schema");
    await db.delete(userConsents).where(eq(userConsents.userId, user.id));
    expect((await triggerReassessment(user.id, "MANUAL", { caseId, all: true })).reason).toBe("no_consent");
  });
});

describe("action plan", () => {
  it("one income certificate unlocking several schemes becomes a top, explained task", async () => {
    const { user, caseId } = await mk("household");
    const runId = await startRun({ caseId, userId: user.id, autostart: false });
    await executeRun(runId);
    const t = await db.select().from(tasks).where(eq(tasks.caseId, caseId));
    const up = t.find((x) => x.dedupeKey === "upload:income_certificate")!;
    expect(up.schemeIds.length).toBeGreaterThanOrEqual(2);
    expect(up.whyPrioritized).toContain("Shared evidence");
    const sorted = [...t].sort((a, b) => b.priority - a.priority).filter((x) => x.kind !== "APPLY");
    expect(sorted[0].whyPrioritized).toContain("Shared evidence");
  });
});

describe("authorization", () => {
  it("a user cannot read another user's case", async () => {
    const a = await mk("student"); const b = await mk("farmer");
    await expect(getCaseDetail(b.user.id, a.caseId)).rejects.toBeInstanceOf(HttpError);
    expect((await getCaseDetail(a.user.id, a.caseId))!.case.id).toBe(a.caseId);
  });
});
