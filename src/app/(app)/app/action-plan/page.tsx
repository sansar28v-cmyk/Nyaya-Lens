"use client";
import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { api } from "@/lib/client";
import { useCase } from "@/lib/hooks";
import type { TaskRow } from "@/lib/types";
import { Badge, Button, Card, EASE, EmptyState, ErrorState, LoadingBlock, PageHeader, SimBadge, Toast, useToast, inputCls } from "@/components/ui";
import { useI18n, type Key } from "@/lib/i18n";

const COLS = ["TODO", "IN_PROGRESS", "WAITING", "BLOCKED", "COMPLETED"] as const;
const TONE: Record<string, "neutral" | "orange" | "amber" | "red" | "green"> = { TODO: "neutral", IN_PROGRESS: "orange", WAITING: "amber", BLOCKED: "red", COMPLETED: "green" };

export default function ActionPlan() {
  const { t } = useI18n();
  const q = useCase(); const qc = useQueryClient(); const toast = useToast();
  const d = q.data?.detail;
  const patch = useMutation({
    mutationFn: (a: { id: string; status?: string; notes?: string }) => api<{ reassessment?: { runId: string | null; affected: string[]; reason: string } | null }>(`/api/tasks/${a.id}`, { method: "PATCH", json: { status: a.status, notes: a.notes } }),
    onSuccess: (r, v) => { if (v.status === "COMPLETED") toast.show(r.reassessment?.runId ? `Task completed. Reassessing ${r.reassessment.affected.length} affected scheme(s) — your plan will update.` : "Task completed. No scheme was affected."); qc.invalidateQueries({ queryKey: ["case"] }); },
    onError: (e) => toast.show(e instanceof Error ? e.message : "Failed"),
  });
  return (
    <>
      <PageHeader eyebrow={t("nav.plan")} title={t("plan.title")}>{d?.latestRun?.mode === "SIMULATION" && <SimBadge />}{d?.latestRun?.status === "RUNNING" && <Badge tone="orange"><span className="live-dot">●</span> Updating…</Badge>}</PageHeader>
      {q.isLoading && <LoadingBlock />}
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data && !d && <EmptyState kind="tasks" title="No action plan yet" body="Start an investigation and the Strategy agent will build your plan." action={<Button href="/dashboard">{t("dash.start")}</Button>} />}
      {d && (
        <>
          {d.plan && <Card className="mb-6 p-5"><p className="text-xs font-semibold uppercase tracking-wide text-accent">Plan v{d.plan.version} · {d.plan.summaryMode === "ai" ? "AI-written summary (statuses come from the rule engine)" : "Deterministic summary"}</p><p className="prose-wide mt-2 text-sm">{d.plan.summary}</p></Card>}
          {d.tasks.length === 0 && <EmptyState kind="tasks" title="No open tasks" body="Nothing is blocking your applications right now." />}
          <div className="grid gap-4 lg:grid-cols-5">
            {COLS.map((c) => {
              const list = d.tasks.filter((x) => x.status === c);
              return (
                <section key={c} aria-label={t(`task.${c}` as Key)} className={`min-w-0 ${list.length === 0 ? "hidden lg:block" : ""}`}>
                  <h2 className="mb-3 flex items-center justify-between text-sm font-bold"><span>{t(`task.${c}` as Key)}</span><Badge tone={TONE[c]}>{list.length}</Badge></h2>
                  <ul className="space-y-3">
                    <AnimatePresence initial={false}>{list.map((x) => <TaskCard key={x.id} task={x} all={d.tasks} schemes={d.schemes} onPatch={(a) => patch.mutate({ id: x.id, ...a })} busy={patch.isPending} />)}</AnimatePresence>
                  </ul>
                </section>
              );
            })}
          </div>
        </>
      )}
      <Toast message={toast.msg} onDone={toast.clear} />
    </>
  );
}

function TaskCard({ task, all, schemes, onPatch, busy }: { task: TaskRow; all: TaskRow[]; schemes: { schemeId: string; scheme: { name: string } }[]; onPatch: (a: { status?: string; notes?: string }) => void; busy: boolean }) {
  const { t, pick, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState(task.notes ?? "");
  const blocked = task.status === "BLOCKED";
  const deps = task.dependsOn.map((k) => all.find((x) => x.dedupeKey === k)).filter(Boolean) as TaskRow[];
  const link = task.kind === "UPLOAD_DOCUMENT" || task.kind === "CONFIRM_DOCUMENT" ? { href: "/app/documents", label: "Go to documents →" } : task.kind === "PROVIDE_INFO" ? { href: "/app/profile", label: "Update profile →" } : null;
  return (
    <motion.li layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease: EASE }}>
      <Card className={`overflow-hidden ${task.status === "COMPLETED" ? "opacity-75" : ""}`}>
        <button className="w-full p-4 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
          <div className="mb-2 flex flex-wrap gap-1.5"><Badge tone={task.kind === "APPLY" ? "green" : "neutral"}>{task.kind.replace("_", " ").toLowerCase()}</Badge><Badge tone="orange" className="num">★ {task.priority.toFixed(2)}</Badge></div>
          <p className="text-sm font-bold leading-snug">{pick(task.title, task.titleTa)}</p>
          {blocked && <p className="mt-1 text-xs text-danger">{t("plan.blocked")}</p>}
        </button>
        {open && (
          <div className="space-y-3 border-t border-line bg-cream/50 p-4 text-sm">
            <div><p className="text-xs font-bold uppercase tracking-wide text-accent">{t("plan.why")}</p><p className="mt-1 text-ink2">{lang === "ta" && task.whyTa ? task.whyTa : task.whyPrioritized}</p></div>
            <p className="text-ink2">{pick(task.description, task.descriptionTa)}</p>
            {task.schemeIds.length > 0 && <p className="text-xs text-ink2"><span className="font-semibold">Schemes:</span> {task.schemeIds.map((id) => schemes.find((s) => s.schemeId === id)?.scheme.name ?? id).join(", ")}</p>}
            {deps.length > 0 && <div><p className="text-xs font-semibold">Depends on</p><ul className="mt-1 space-y-1 text-xs">{deps.map((x) => <li key={x.id}>{x.status === "COMPLETED" ? "✓" : "○"} {pick(x.title, x.titleTa)}</li>)}</ul></div>}
            {link && <Link href={link.href} className="font-semibold text-accent">{link.label}</Link>}
            <div><label htmlFor={`n-${task.id}`} className="text-xs font-semibold">{t("plan.notes")}</label><textarea id={`n-${task.id}`} className={`${inputCls} mt-1 !h-20 py-2 text-sm`} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== (task.notes ?? "") && onPatch({ notes })} /></div>
            <div className="flex flex-wrap gap-2">
              {!blocked && task.status !== "COMPLETED" && <Button size="sm" disabled={busy} onClick={() => onPatch({ status: "COMPLETED" })}>Mark complete</Button>}
              {!blocked && task.status === "TODO" && <Button size="sm" variant="secondary" disabled={busy} onClick={() => onPatch({ status: "IN_PROGRESS" })}>Start</Button>}
              {!blocked && task.status === "IN_PROGRESS" && <Button size="sm" variant="secondary" disabled={busy} onClick={() => onPatch({ status: "WAITING" })}>Waiting</Button>}
              {!blocked && (task.status === "WAITING" || task.status === "COMPLETED") && <Button size="sm" variant="secondary" disabled={busy} onClick={() => onPatch({ status: "TODO" })}>Reopen</Button>}
            </div>
          </div>
        )}
      </Card>
    </motion.li>
  );
}
