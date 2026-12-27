"use client";
import Link from "next/link";
import { use, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { api } from "@/lib/client";
import { useRunEvents } from "@/lib/hooks";
import type { CaseDetail } from "@/lib/types";
import { NODE_LABEL, NODE_ORDER } from "@/lib/agents/types";
import { Badge, Button, Card, EASE, EmptyState, ErrorState, LoadingBlock, OverallPill, PageHeader, SimBadge, StatusPill, Toast, UnverifiedBadge, useToast } from "@/components/ui";
import { FieldInput } from "@/components/FieldInput";
import { FIELD_MAP, fieldLabel } from "@/lib/profile-fields";
import { useI18n } from "@/lib/i18n";

const TYPE_TONE: Record<string, "neutral" | "green" | "amber" | "red" | "sage" | "orange"> = {
  workflow_started: "sage", agent_started: "neutral", agent_completed: "green", tool_called: "neutral", tool_result: "sage", evidence_added: "orange", requirement_evaluated: "neutral",
  missing_info: "amber", verification_failed: "red", retry_started: "amber", replanning: "amber", workflow_paused: "amber", workflow_completed: "green", agent_failed: "red",
};
const KEY_FACTS = ["state", "age", "gender", "category", "occupation", "annual_family_income", "household_size"];

export default function Page({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = use(params);
  const { t, lang } = useI18n();
  const qc = useQueryClient(); const toast = useToast();
  const [sel, setSel] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const dq = useQuery({
    queryKey: ["case", caseId], queryFn: () => api<{ detail: CaseDetail | null }>(`/api/cases/${caseId}`),
    refetchInterval: (q) => { const s = q.state.data?.detail?.latestRun?.status; return s === "RUNNING" || s === "QUEUED" ? 2500 : false; },
  });
  const d = dq.data?.detail;
  const runId = sel ?? d?.latestRun?.id ?? null;
  const live = useRunEvents(runId, nonce);
  const rq = useQuery({
    queryKey: ["run", runId, live.status], enabled: !!runId,
    queryFn: () => api<{ run: { id: string; status: string; mode: string; kind: string; trigger: string | null; failedNode: string | null; error: string | null; loopCount: number; retryCount: number; toolCallCount: number; pendingQuestions: { field: string }[] } }>(`/api/runs/${runId}`),
  });
  const run = rq.data?.run;
  const status = live.status || run?.status || "";
  const failedNode = live.failedNode ?? run?.failedNode ?? null;
  const logRef = useRef<HTMLOListElement>(null);
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" }); }, [live.events.length]);

  const nodes = useMemo(() => NODE_ORDER.map((n) => {
    const label = NODE_LABEL[n];
    const started = live.events.filter((e) => e.type === "agent_started" && e.agent === label).length;
    const done = live.events.filter((e) => e.type === "agent_completed" && e.agent === label).length;
    const failed = live.events.some((e) => e.type === "agent_failed" && e.agent === label) && failedNode === n;
    const paused = n === "profile" && status === "AWAITING_USER";
    const state = failed ? "failed" : paused ? "paused" : started > done ? "running" : done > 0 ? "done" : "idle";
    return { n, label, state, runs: started };
  }), [live.events, failedNode, status]);

  const act = useMutation({
    mutationFn: async (a: { kind: "retry" | "resume" | "rerun"; skip?: boolean }) => {
      if (a.kind === "retry") return api(`/api/runs/${runId}/retry`, { method: "POST" });
      if (a.kind === "resume") return api(`/api/runs/${runId}/resume`, { method: "POST", json: { answers, skip: !!a.skip } });
      const r = await api<{ runId: string }>(`/api/cases/${d!.case.id}/runs`, { method: "POST" }); setSel(r.runId); return r;
    },
    onSuccess: () => { setNonce((x) => x + 1); qc.invalidateQueries({ queryKey: ["case"] }); qc.invalidateQueries({ queryKey: ["run"] }); },
    onError: (e) => toast.show(e instanceof Error ? e.message : "Failed"),
  });

  if (dq.isLoading) return <LoadingBlock rows={3} />;
  if (dq.isError) return <ErrorState error={dq.error} onRetry={() => dq.refetch()} />;
  if (!d) return <><PageHeader eyebrow={t("nav.investigations")} title={t("inv.title")} /><EmptyState kind="search" title={t("dash.empty")} body={t("dash.emptyBody")} action={<Button href="/dashboard">{t("dash.start")}</Button>} /></>;

  const unknowns = d.evaluations.filter((e) => e.status === "UNKNOWN");
  const nv = d.evaluations.filter((e) => e.status === "NEEDS_VERIFICATION").length;
  const sources = d.evidence.filter((e) => e.kind === "SOURCE");
  const evidence = d.evidence.filter((e) => e.kind !== "SOURCE");
  const questions = run?.pendingQuestions ?? [];
  const schemeName = (id: string) => d.schemes.find((s) => s.schemeId === id)?.scheme.name ?? id;
  const mode = run?.mode ?? d.latestRun?.mode;

  return (
    <>
      <PageHeader eyebrow={t("nav.investigations")} title={d.case.title}>
        {mode === "SIMULATION" && <SimBadge />}
        <Button variant="secondary" size="sm" onClick={() => act.mutate({ kind: "rerun" })} disabled={act.isPending || status === "RUNNING"}>{t("inv.rerun")}</Button>
      </PageHeader>
      <div className="grid gap-5 xl:grid-cols-[270px_minmax(0,1fr)_310px]">
        {/* LEFT: case + profile */}
        <aside aria-label={t("inv.case")} className="space-y-4">
          <Card className="p-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-ink2">{t("inv.case")}</h2>
            <dl className="mt-3 space-y-2 text-sm">
              {KEY_FACTS.filter((k) => d.profile?.data[k] !== undefined).map((k) => {
                const def = FIELD_MAP[k]; const v = d.profile!.data[k];
                const shown = def.options?.find((o) => o.value === v)?.[lang === "ta" ? "labelTa" : "label"] ?? String(v);
                return <div key={k} className="flex justify-between gap-2"><dt className="text-ink2">{fieldLabel(k, lang)}</dt><dd className="num text-right font-semibold">{shown}{d.profile!.fieldSources[k]?.startsWith("document:") && <span title="Confirmed from a document" className="ml-1 text-met">✓doc</span>}</dd></div>;
              })}
            </dl>
            <Link href="/app/profile" className="mt-4 inline-block text-sm font-semibold text-accent">Edit profile →</Link>
          </Card>
          <Card className="p-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-ink2">Runs</h2>
            <ul className="mt-3 space-y-2">
              {d.runs.map((r) => (
                <li key={r.id}><button onClick={() => setSel(r.id)} aria-pressed={r.id === runId} className={`w-full rounded-xl border px-3 py-2 text-left text-xs transition-colors ${r.id === runId ? "border-accent bg-[#FBE3DA]/40" : "border-line hover:bg-cream"}`}>
                  <span className="font-semibold">{r.kind === "REASSESS" ? "Reassessment" : "Investigation"}</span> · <span>{r.status}</span><br /><span className="num text-ink2">{new Date(r.createdAt).toLocaleString("en-IN")}{r.trigger ? ` · ${r.trigger}` : ""}</span>
                </button></li>
              ))}
            </ul>
          </Card>
        </aside>

        {/* CENTER: workflow + logs */}
        <section aria-label={t("inv.workflow")} className="min-w-0 space-y-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wide text-ink2">{t("inv.workflow")}</h2>
              <span className="flex items-center gap-2 text-xs"><Badge tone={status === "COMPLETED" ? "green" : status === "FAILED" ? "red" : status === "AWAITING_USER" ? "amber" : "orange"}>{status === "RUNNING" && <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-accent" />}{status || "—"}</Badge>{status === "RUNNING" && <span className="text-ink2">{live.connected ? "live" : "reconnecting…"}</span>}</span>
            </div>
            <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              {nodes.map((nd) => (
                <motion.li key={nd.n} layout animate={{ backgroundColor: nd.state === "done" ? "#DCE8D6" : nd.state === "running" ? "#FBE3DA" : nd.state === "failed" ? "#F9DEDA" : nd.state === "paused" ? "#FBEBC8" : "#FFFFFF" }} transition={{ duration: 0.45, ease: EASE }} className="rounded-2xl border border-line p-3" aria-label={`${nd.label}: ${nd.state}`}>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-ink2">{nd.state === "idle" ? "waiting" : nd.state}{nd.runs > 1 ? ` ×${nd.runs}` : ""}</p>
                  <p className="mt-1 text-xs font-bold leading-tight">{nd.label.replace("Agent", "").replace("Investigator", "Investigator")}</p>
                  <p className="mt-1 text-lg" aria-hidden>{nd.state === "done" ? "✓" : nd.state === "running" ? <span className="live-dot">●</span> : nd.state === "failed" ? "✕" : nd.state === "paused" ? "⏸" : "○"}</p>
                </motion.li>
              ))}
            </ol>
            {status === "FAILED" && (
              <div role="alert" className="mt-4 rounded-2xl border border-danger/30 bg-danger-bg p-4">
                <p className="font-semibold text-danger">{failedNode ? NODE_LABEL[failedNode as keyof typeof NODE_LABEL] : "A step"} failed</p>
                <p className="mt-1 text-sm text-ink2">{run?.error ?? d.latestRun?.error ?? "Unknown error"}. Earlier results are preserved; retry resumes from the failed step.</p>
                <Button size="sm" className="mt-3" onClick={() => act.mutate({ kind: "retry" })} disabled={act.isPending}>{t("inv.retryNode")}</Button>
              </div>
            )}
            {status === "AWAITING_USER" && (
              <div className="mt-4 rounded-2xl border border-amber/30 bg-amber-bg/60 p-4">
                <p className="font-semibold text-amber">The investigation is paused — we need a few details</p>
                <p className="mt-1 text-sm text-ink2">Answer what you know, or continue and these will be treated as <strong>unknown</strong> (never as ineligible).</p>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {(d.pendingQuestions.length ? d.pendingQuestions : questions.map((q) => ({ field: q.field }))).map((q) => FIELD_MAP[q.field] && <FieldInput key={q.field} def={FIELD_MAP[q.field]} value={answers[q.field]} onChange={(v) => setAnswers((a) => ({ ...a, [q.field]: v }))} />)}
                </div>
                <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" onClick={() => act.mutate({ kind: "resume" })} disabled={act.isPending}>{t("inv.answer")}</Button><Button size="sm" variant="secondary" onClick={() => act.mutate({ kind: "resume", skip: true })} disabled={act.isPending}>{t("inv.continueUnknown")}</Button></div>
              </div>
            )}
          </Card>
          <Card className="p-0">
            <div className="flex items-center justify-between border-b border-line px-5 py-3"><h3 className="text-sm font-bold">Event log <span className="num font-normal text-ink2">({live.events.length})</span></h3><span className="text-xs text-ink2">Every line is a persisted backend event</span></div>
            {live.events.length === 0 && <p className="p-6 text-sm text-ink2">{runId ? "Waiting for the first event…" : "No run selected."}</p>}
            <ol ref={logRef} role="log" aria-live="off" aria-label="Agent event log" className="max-h-[520px] divide-y divide-line overflow-y-auto">
              {live.events.map((e) => (
                <motion.li key={e.seq} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="flex gap-3 px-5 py-2.5 text-sm">
                  <span className="num w-8 shrink-0 text-xs text-ink2">{e.seq}</span>
                  <div className="min-w-0 flex-1">
                    <div className="mb-0.5 flex flex-wrap items-center gap-1.5"><Badge tone={TYPE_TONE[e.type] ?? "neutral"}>{e.type}</Badge>{e.agent && <span className="text-xs font-semibold text-ink2">{e.agent}</span>}{e.type === "requirement_evaluated" && <StatusPill status={String(e.payload.status)} />}</div>
                    <p className="break-words">{e.message}</p>
                  </div>
                  <time className="num hidden shrink-0 text-xs text-ink2 sm:block" dateTime={e.createdAt}>{new Date(e.createdAt).toLocaleTimeString("en-IN")}</time>
                </motion.li>
              ))}
            </ol>
          </Card>
        </section>

        {/* RIGHT: evidence, sources, missing */}
        <aside aria-label={t("inv.evidence")} className="space-y-4">
          <Card className="p-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-ink2">Results</h2>
            <ul className="mt-3 space-y-2">{d.schemes.map((s) => <li key={s.schemeId} className="flex items-center justify-between gap-2 text-sm"><Link href={`/app/schemes/${s.schemeId}`} className="truncate font-medium hover:underline">{s.scheme.name}</Link><OverallPill status={s.overallStatus} /></li>)}{d.schemes.length === 0 && <li className="text-sm text-ink2">Results appear when the run finishes.</li>}</ul>
          </Card>
          <Card className="p-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-ink2">{t("inv.missing")}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {Array.from(new Set(unknowns.map((u) => u.schemeId + "|" + u.ruleId))).slice(0, 8).map((k) => { const [sid, rid] = k.split("|"); const ev = unknowns.find((u) => u.schemeId === sid && u.ruleId === rid)!; return <li key={k} className="rounded-xl bg-amber-bg px-3 py-2 text-xs"><span className="font-semibold">{schemeName(sid)}</span><br />{ev.reason}</li>; })}
              {nv > 0 && <li className="rounded-xl bg-[#FBE3DA] px-3 py-2 text-xs"><span className="font-semibold">{nv} criteria need a confirmed document.</span> <Link href="/app/documents" className="font-semibold underline">Upload →</Link></li>}
              {unknowns.length === 0 && nv === 0 && <li className="text-ink2">Nothing missing right now.</li>}
            </ul>
          </Card>
          <Card className="p-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-ink2">{t("inv.evidence")}</h2>
            <ul className="mt-3 space-y-2 text-xs">
              {evidence.slice(0, 10).map((e) => <li key={e.id} className="rounded-xl border border-line px-3 py-2"><Badge tone={e.kind === "DOCUMENT" ? "green" : "neutral"}>{e.kind}</Badge><p className="mt-1 font-semibold">{e.title}</p><p className="text-ink2">{e.detail}</p></li>)}
              {evidence.length === 0 && <li className="text-ink2">No evidence yet.</li>}
            </ul>
            <h3 className="mt-5 text-xs font-bold uppercase tracking-wide text-ink2">Sources</h3>
            <ul className="mt-2 space-y-2 text-xs">
              {sources.slice(0, 8).map((e) => <li key={e.id}><a href={String(e.ref.url)} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent hover:underline">{e.title} ↗</a><div className="mt-0.5">{e.detail.startsWith("DEMO") ? <UnverifiedBadge /> : <Badge tone="green">Verified</Badge>}</div></li>)}
            </ul>
          </Card>
        </aside>
      </div>
      <Toast message={toast.msg} onDone={toast.clear} />
    </>
  );
}
