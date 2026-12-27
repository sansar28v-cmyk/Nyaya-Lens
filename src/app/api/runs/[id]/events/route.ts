import { and, asc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { agentRuns, agentEvents } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Server-Sent Events: every message is a persisted row from agent_events (replayed from the DB, never synthesised).
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  const [run] = await db.select().from(agentRuns).where(and(eq(agentRuns.id, id), eq(agentRuns.userId, user.id))).limit(1);
  if (!run) return Response.json({ error: "Run not found" }, { status: 404 });
  const url = new URL(req.url);
  let after = Number(req.headers.get("last-event-id") ?? url.searchParams.get("after") ?? 0) || 0;
  const enc = new TextEncoder();
  const started = Date.now();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (s: string) => { try { controller.enqueue(enc.encode(s)); } catch { /* closed */ } };
      let lastStatus = "";
      while (!req.signal.aborted && Date.now() - started < 100_000) {
        const evs = await db.select().from(agentEvents).where(and(eq(agentEvents.runId, id), gt(agentEvents.seq, after))).orderBy(asc(agentEvents.seq));
        for (const e of evs) { after = e.seq; send(`id: ${e.seq}\nevent: agent_event\ndata: ${JSON.stringify(e)}\n\n`); }
        const [r] = await db.select({ status: agentRuns.status, failedNode: agentRuns.failedNode }).from(agentRuns).where(eq(agentRuns.id, id)).limit(1);
        const key = `${r?.status}:${r?.failedNode}`;
        if (key !== lastStatus) { lastStatus = key; send(`event: status\ndata: ${JSON.stringify(r)}\n\n`); }
        if (r && ["COMPLETED", "FAILED", "AWAITING_USER"].includes(r.status) && evs.length === 0) break;
        send(": hb\n\n");
        await sleep(600);
      }
      try { controller.close(); } catch { /* closed */ }
    },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache, no-transform", connection: "keep-alive", "x-accel-buffering": "no" } });
}
