import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { agentEvents } from "@/db/schema";
import { route } from "@/lib/http";
import { ownRun } from "@/lib/queries";
import type { RunState } from "@/lib/agents/types";

export const dynamic = "force-dynamic";

export const GET = route<{ id: string }>(async ({ user, params }) => {
  const r = await ownRun(user.id, params.id);
  const events = await db.select().from(agentEvents).where(eq(agentEvents.runId, r.id)).orderBy(asc(agentEvents.seq));
  const st = r.state as unknown as RunState;
  return { run: { id: r.id, caseId: r.caseId, kind: r.kind, status: r.status, mode: r.mode, trigger: r.trigger, failedNode: r.failedNode, currentNode: r.currentNode, error: r.error, loopCount: r.loopCount, retryCount: r.retryCount, toolCallCount: r.toolCallCount, nodeTimings: r.nodeTimings, startedAt: r.startedAt, finishedAt: r.finishedAt, pendingQuestions: r.status === "AWAITING_USER" ? st.pending_user_questions : [] }, events };
});
