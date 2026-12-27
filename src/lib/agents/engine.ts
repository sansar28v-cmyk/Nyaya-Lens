import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { agentRuns, agentEvents, userProfiles, notifications, cases } from "@/db/schema";
import { getProvider } from "../llm";
import { coerce, FIELD_MAP } from "../profile-fields";
import { NODE_FN, type Ctx } from "./nodes";
import { initialState, NODE_ORDER, NODE_LABEL, type NodeName, type RunFaults, type RunState, type VerificationReport } from "./types";

const NODE_TIMEOUT_MS = 25_000;
const MAX_ATTEMPTS = 2;
const MAX_CRITIC_LOOPS = 3;
const MAX_TOOL_CALLS = 400;
const PACE_MS = Number(process.env.AGENT_PACE_MS ?? 120);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const locks = new Map<string, Promise<unknown>>();
function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(fn);
  locks.set(key, next);
  next.finally(() => { if (locks.get(key) === next) locks.delete(key); }).catch(() => undefined);
  return next;
}

export async function startRun(o: {
  caseId: string; userId: string; kind?: "FULL" | "REASSESS"; trigger?: string; scopeSchemeIds?: string[] | null; faults?: RunFaults; autostart?: boolean;
}) {
  const kind = o.kind ?? "FULL";
  const state = initialState({ case_id: o.caseId, user_id: o.userId, kind, scope: o.scopeSchemeIds ?? null, trigger: o.trigger ?? null });
  const [run] = await db.insert(agentRuns).values({
    caseId: o.caseId, userId: o.userId, kind, status: "QUEUED", mode: getProvider() ? "AI" : "SIMULATION", trigger: o.trigger ?? null,
    state: state as unknown as Record<string, unknown>, scope: { faults: o.faults ?? {} },
  }).returning();
  await db.update(cases).set({ latestRunId: run.id, updatedAt: new Date() }).where(eq(cases.id, o.caseId));
  if (o.autostart !== false) void executeRun(run.id).catch((e) => console.error("[engine] run crashed", e instanceof Error ? e.message : e));
  return run.id;
}

export function executeRun(runId: string) {
  return db.select({ caseId: agentRuns.caseId }).from(agentRuns).where(eq(agentRuns.id, runId)).limit(1)
    .then(([r]) => (r ? withLock(r.caseId, () => loop(runId, "start")) : undefined));
}

export async function retryRun(runId: string) {
  const [r] = await db.select().from(agentRuns).where(eq(agentRuns.id, runId)).limit(1);
  if (!r || r.status !== "FAILED") throw new Error("Run is not in a failed state");
  await db.update(agentRuns).set({ status: "QUEUED", error: null }).where(eq(agentRuns.id, runId));
  void withLock(r.caseId, () => loop(runId, "retry")).catch(() => undefined);
}

export async function resumeRun(runId: string, answers: Record<string, unknown>, skip: boolean) {
  const [r] = await db.select().from(agentRuns).where(eq(agentRuns.id, runId)).limit(1);
  if (!r || r.status !== "AWAITING_USER") throw new Error("Run is not waiting for input");
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(answers)) {
    if (!FIELD_MAP[k]) continue;
    const c = coerce(k, v);
    if (c !== undefined) clean[k] = c;
  }
  if (Object.keys(clean).length) {
    const [p] = await db.select().from(userProfiles).where(eq(userProfiles.userId, r.userId)).limit(1);
    const sources = { ...(p?.fieldSources ?? {}) };
    for (const k of Object.keys(clean)) sources[k] = "self_declared";
    await db.update(userProfiles).set({ data: { ...(p?.data ?? {}), ...clean }, fieldSources: sources, updatedAt: new Date() }).where(eq(userProfiles.userId, r.userId));
  }
  const state = r.state as unknown as RunState;
  state.skip_questions = skip || state.skip_questions;
  await db.update(agentRuns).set({ status: "QUEUED", state: state as unknown as Record<string, unknown> }).where(eq(agentRuns.id, runId));
  void withLock(r.caseId, () => loop(runId, "resume")).catch(() => undefined);
}

class Timeout extends Error {}

async function loop(runId: string, mode: "start" | "retry" | "resume") {
  const [run] = await db.select().from(agentRuns).where(eq(agentRuns.id, runId)).limit(1);
  if (!run || run.status === "COMPLETED") return;
  const state = run.state as unknown as RunState;
  const faults = ((run.scope as { faults?: RunFaults }).faults ?? {}) as RunFaults;
  const [{ m }] = await db.select({ m: sql<number>`coalesce(max(${agentEvents.seq}),0)::int` }).from(agentEvents).where(eq(agentEvents.runId, runId));
  let seq = m;
  let loops = run.loopCount;
  let retries = run.retryCount;
  const timings = { ...run.nodeTimings };

  const emit: Ctx["emit"] = async (type, agent, message, payload = {}) => {
    seq++;
    await db.insert(agentEvents).values({ runId, caseId: run.caseId, seq, type, agent, message, payload });
  };
  const ctx: Ctx = {
    runId, caseId: run.caseId, userId: run.userId, state, faults, loopCount: loops, emit,
    tool: async (name, message, payload = {}) => {
      state.tool_call_count++;
      if (state.tool_call_count > MAX_TOOL_CALLS) throw new Error("Tool-call budget exceeded");
      await emit("tool_called", null, message, { tool: name, ...payload });
    },
  };
  const save = async (extra: Partial<typeof agentRuns.$inferInsert> = {}) => {
    await db.update(agentRuns).set({ state: state as unknown as Record<string, unknown>, loopCount: loops, retryCount: retries, toolCallCount: state.tool_call_count, nodeTimings: timings, ...extra }).where(eq(agentRuns.id, runId));
  };

  let node: NodeName | null = (mode === "retry" ? (run.failedNode as NodeName) : (run.currentNode as NodeName)) ?? "profile";
  if (mode === "resume") node = "profile";
  await save({ status: "RUNNING", startedAt: run.startedAt ?? new Date(), failedNode: null, error: null, currentNode: node });

  if (mode === "start" && !run.currentNode) {
    await emit("workflow_started", null, run.kind === "REASSESS" ? `Reassessment started (trigger: ${run.trigger ?? "manual"})` : "Investigation started", { kind: run.kind, mode: run.mode, scope: state.scope_scheme_ids });
  } else if (mode === "retry") {
    await emit("retry_started", NODE_LABEL[node], `Retrying from ${NODE_LABEL[node]} — earlier results are preserved`, { node });
  } else if (mode === "resume") {
    await emit("workflow_started", null, "Resumed after your answers", { resumed: true });
  }

  while (node) {
    const name: NodeName = node;
    const label = NODE_LABEL[name];
    const t0 = Date.now();
    await emit("agent_started", label, `${label} started`, { node: name });
    let patch: Partial<RunState> | undefined;
    let lastErr = "";
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        if (faults.fail_node_always === name) throw new Error(`Injected failure in ${name}`);
        if (faults.fail_node_once === name && !state.faults_consumed.includes(`fail_once:${name}`)) { state.faults_consumed.push(`fail_once:${name}`); throw new Error(`Injected one-time failure in ${name}`); }
        patch = await Promise.race([NODE_FN[name](ctx), new Promise<never>((_, rej) => setTimeout(() => rej(new Timeout(`${label} timed out`)), NODE_TIMEOUT_MS))]);
        break;
      } catch (e) {
        lastErr = e instanceof Error ? e.message : "unknown error";
        state.errors.push(`${name}: ${lastErr}`);
        if (attempt < MAX_ATTEMPTS) {
          retries++;
          await emit("retry_started", label, `${label} failed (${lastErr}); retrying (attempt ${attempt + 1}/${MAX_ATTEMPTS})`, { node: name, attempt });
          await sleep(150 * 2 ** attempt);
        }
      }
    }
    if (!patch) {
      await emit("agent_failed", label, `${label} failed: ${lastErr}`, { node: name, error: lastErr });
      await save({ status: "FAILED", failedNode: name, error: lastErr, finishedAt: new Date(), currentNode: name });
      return;
    }
    Object.assign(state, patch);
    timings[name] = (timings[name] ?? 0) + (Date.now() - t0);
    state.iteration_count++;
    await emit("agent_completed", label, `${label} completed in ${Date.now() - t0} ms`, { node: name, ms: Date.now() - t0 });

    let next: NodeName | null;
    if (name === "profile" && state.pending_user_questions.length > 0) {
      await save({ status: "AWAITING_USER", currentNode: "profile" });
      await emit("workflow_paused", label, `Paused: ${state.pending_user_questions.length} essential detail(s) needed from you`, { questions: state.pending_user_questions });
      await db.insert(notifications).values({ userId: run.userId, caseId: run.caseId, type: "NEEDS_INPUT", title: "Your investigation needs a little more information", titleTa: "உங்கள் ஆய்வுக்கு மேலும் சில தகவல்கள் தேவை", body: "Open the investigation and answer the questions, or continue with unknowns.", bodyTa: "ஆய்வைத் திறந்து கேள்விகளுக்குப் பதிலளிக்கவும் அல்லது தெரியாதவற்றுடன் தொடரவும்." });
      return;
    }
    if (name === "verification") {
      const rep: VerificationReport = state.verification_report!;
      if (rep.passed) next = "finalize";
      else if (loops < MAX_CRITIC_LOOPS) {
        loops++;
        const target: NodeName = rep.issues.map((i): NodeName => i.node).sort((a: NodeName, b: NodeName) => NODE_ORDER.indexOf(a) - NODE_ORDER.indexOf(b))[0];
        await emit("replanning", label, `Critic reopened ${NODE_LABEL[target]} (loop ${loops}/${MAX_CRITIC_LOOPS})`, { target, loop: loops });
        next = target;
      } else {
        await emit("replanning", label, `Critic loop limit (${MAX_CRITIC_LOOPS}) reached — finishing with unresolved issues flagged`, { unresolved: rep.issues.length });
        next = "finalize";
      }
    } else {
      const i = NODE_ORDER.indexOf(name);
      next = NODE_ORDER[i + 1] ?? null;
    }
    ctx.loopCount = loops;
    await save({ currentNode: next ?? name });
    node = next;
    if (PACE_MS) await sleep(PACE_MS);
  }

  await save({ status: "COMPLETED", finishedAt: new Date(), currentNode: "finalize" });
  const reports = Object.values(state.eligibility_reports);
  await emit("workflow_completed", null, `Workflow completed: ${reports.length} scheme(s), ${state.action_plan?.tasks.length ?? 0} task(s)${state.verification_report?.passed === false ? " (with unresolved critic issues)" : ""}`, {
    schemes: reports.length, tasks: state.action_plan?.tasks.length ?? 0, loops,
  });
}
