import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { agentRuns, agentEvents } from "@/db/schema";
import { route } from "@/lib/http";

export const dynamic = "force-dynamic";
export const GET = route(async ({ user }) => {
  const runs = await db.select().from(agentRuns).where(eq(agentRuns.userId, user.id)).orderBy(desc(agentRuns.createdAt)).limit(50);
  const ids = runs.map((r) => r.id);
  const evs = ids.length ? await db.select({ runId: agentEvents.runId, type: agentEvents.type, payload: agentEvents.payload }).from(agentEvents).where(inArray(agentEvents.runId, ids)) : [];
  const tools: Record<string, number> = {};
  for (const e of evs) if (e.type === "tool_called") { const t = String((e.payload as { tool?: string }).tool ?? "unknown"); tools[t] = (tools[t] ?? 0) + 1; }
  return {
    runs: runs.map((r) => ({
      id: r.id, caseId: r.caseId, kind: r.kind, status: r.status, mode: r.mode, trigger: r.trigger, loopCount: r.loopCount, retryCount: r.retryCount, toolCallCount: r.toolCallCount,
      durationMs: r.startedAt && r.finishedAt ? r.finishedAt.getTime() - r.startedAt.getTime() : null, nodeTimings: r.nodeTimings, error: r.error, failedNode: r.failedNode, createdAt: r.createdAt,
      errorEvents: evs.filter((e) => e.runId === r.id && (e.type === "agent_failed" || e.type === "verification_failed")).length,
    })),
    tools,
  };
});
