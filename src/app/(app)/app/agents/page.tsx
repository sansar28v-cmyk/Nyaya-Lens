"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client";
import { Badge, Card, EmptyState, ErrorState, LoadingBlock, PageHeader } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

interface R { id: string; caseId: string; kind: string; status: string; mode: string; trigger: string | null; loopCount: number; retryCount: number; toolCallCount: number; durationMs: number | null; nodeTimings: Record<string, number>; error: string | null; failedNode: string | null; createdAt: string; errorEvents: number }
export default function Agents() {
  const { t } = useI18n();
  const q = useQuery({ queryKey: ["agents"], queryFn: () => api<{ runs: R[]; tools: Record<string, number> }>("/api/agents") });
  const maxTool = Math.max(1, ...Object.values(q.data?.tools ?? {}));
  const agg: Record<string, number> = {};
  q.data?.runs.forEach((r) => Object.entries(r.nodeTimings).forEach(([k, v]) => (agg[k] = (agg[k] ?? 0) + v)));
  const maxT = Math.max(1, ...Object.values(agg));
  return (
    <>
      <PageHeader eyebrow={t("nav.agents")} title={t("nav.agents")} />
      <p className="prose-wide -mt-4 mb-6 text-sm text-ink2">All numbers come from persisted run records and events — nothing is estimated.</p>
      {q.isLoading && <LoadingBlock />}
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data?.runs.length === 0 && <EmptyState kind="tasks" title="No agent runs yet" body="Start an investigation to see runs, durations and tool usage here." />}
      {q.data && q.data.runs.length > 0 && (
        <>
          <div className="mb-6 grid gap-4 md:grid-cols-2">
            <Card className="p-5"><h2 className="font-bold">Time per agent (ms, all runs)</h2><ul className="mt-4 space-y-2">{Object.entries(agg).map(([k, v]) => <li key={k} className="text-xs"><div className="flex justify-between"><span>{k}</span><span className="num font-semibold">{v}</span></div><div className="mt-1 h-2 rounded-full bg-warm"><div className="h-2 rounded-full bg-accent" style={{ width: `${(v / maxT) * 100}%` }} /></div></li>)}</ul></Card>
            <Card className="p-5"><h2 className="font-bold">Tool usage</h2><ul className="mt-4 space-y-2">{Object.entries(q.data.tools).sort((a, b) => b[1] - a[1]).map(([k, v]) => <li key={k} className="text-xs"><div className="flex justify-between"><span className="font-mono">{k}</span><span className="num font-semibold">{v}</span></div><div className="mt-1 h-2 rounded-full bg-warm"><div className="h-2 rounded-full bg-sage" style={{ width: `${(v / maxTool) * 100}%` }} /></div></li>)}</ul></Card>
          </div>
          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-[760px] text-sm">
              <caption className="sr-only">Agent runs</caption>
              <thead className="bg-cream text-left text-xs text-ink2"><tr><th className="p-3">Started</th><th>Kind</th><th>Status</th><th>Mode</th><th className="num">Duration</th><th className="num">Tools</th><th className="num">Retries</th><th className="num">Critic loops</th><th className="num">Errors</th><th>&nbsp;</th></tr></thead>
              <tbody className="num">
                {q.data.runs.map((r) => (
                  <tr key={r.id} className="border-t border-line">
                    <td className="p-3">{new Date(r.createdAt).toLocaleString("en-IN")}</td><td>{r.kind}{r.trigger ? <span className="block text-xs text-ink2">{r.trigger}</span> : null}</td>
                    <td><Badge tone={r.status === "COMPLETED" ? "green" : r.status === "FAILED" ? "red" : "amber"}>{r.status}</Badge></td><td className="text-xs">{r.mode}</td>
                    <td>{r.durationMs != null ? `${r.durationMs} ms` : "—"}</td><td>{r.toolCallCount}</td><td>{r.retryCount}</td><td>{r.loopCount}</td><td>{r.errorEvents}{r.failedNode ? ` (${r.failedNode})` : ""}</td>
                    <td><Link className="font-semibold text-accent" href={`/app/investigation/${r.caseId}`}>Open</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </>
  );
}
