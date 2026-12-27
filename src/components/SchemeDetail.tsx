"use client";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { api } from "@/lib/client";
import { Badge, Bar, Button, Card, Disclaimer, EASE, ErrorState, LoadingBlock, OverallPill, StatusPill, Toast, UnverifiedBadge, useToast } from "./ui";
import { useI18n } from "@/lib/i18n";
import { DOC_TYPES, FIELD_MAP } from "@/lib/profile-fields";
import type { CaseDetail } from "@/lib/types";

interface SchemeFull {
  scheme: { id: string; name: string; nameTa: string | null; level: string; state: string | null; category: string; department: string; summary: string; benefitText: string; applyUrl: string; deadlineNote: string | null; verificationStatus: string; lastVerifiedAt: string | null; lastReviewedAt: string };
  rules: { ruleId: string; field: string; operator: string; value: unknown; unit: string | null; sourceId: string; requiredEvidence: string[]; description: string; descriptionTa: string | null; verificationStatus: string }[];
  docs: { docType: string; label: string }[];
  sources: { id: string; title: string; url: string; publisher: string; lastCheckedAt: string | null; httpStatus: number | null; reachable: boolean | null; verificationStatus: string }[];
}

const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—");
const fmtVal = (v: unknown, unit?: string | null) => (Array.isArray(v) ? v.join("–") : unit === "₹" ? `₹${Number(v).toLocaleString("en-IN")}` : `${v}${unit && unit !== "₹" ? " " + unit : ""}`);
const OP: Record<string, string> = { eq: "=", neq: "≠", lt: "<", lte: "≤", gt: ">", gte: "≥", in: "in", not_in: "not in", exists: "exists", between: "between" };

export function SchemeDetail({ id, back, assessed = false }: { id: string; back: string; assessed?: boolean }) {
  const { pick, lang, t } = useI18n();
  const qc = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["scheme", id], queryFn: () => api<SchemeFull>(`/api/schemes/${id}`) });
  const cq = useQuery({ queryKey: ["case", "latest"], queryFn: () => api<{ detail: CaseDetail | null }>("/api/cases/latest"), enabled: assessed });
  const check = useMutation({
    mutationFn: () => api<{ results: { ok: boolean; httpStatus: number | null }[] }>(`/api/schemes/${id}/check-source`, { method: "POST" }),
    onSuccess: (r) => { toast.show(r.results.every((x) => x.ok) ? "Source reachable (not a content verification)." : "Source check failed — marked unverified."); qc.invalidateQueries({ queryKey: ["scheme", id] }); },
    onError: (e) => toast.show(e instanceof Error ? e.message : "Check failed"),
  });

  if (q.isLoading) return <LoadingBlock rows={4} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const { scheme: s, rules, docs, sources } = q.data!;
  const detail = cq.data?.detail ?? null;
  const cs = detail?.schemes.find((x) => x.schemeId === id);
  const evals = detail?.evaluations.filter((e) => e.schemeId === id) ?? [];

  return (
    <article>
      <Link href={back} className="text-sm font-semibold text-ink2 hover:text-ink">← Back</Link>
      <div className="mt-4 flex flex-wrap gap-2"><Badge tone="sage">{s.level === "CENTRAL" ? "Central" : s.state}</Badge><Badge>{s.category}</Badge><UnverifiedBadge status={s.verificationStatus} />{cs && <OverallPill status={cs.overallStatus} />}</div>
      <h1 className="display-2 mt-4 max-w-[22ch]">{pick(s.name, s.nameTa)}</h1>
      <p className="prose-wide mt-4 text-lg text-ink2">{s.summary}</p>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <Card className="p-5"><p className="text-xs font-semibold uppercase tracking-wide text-ink2">Benefit</p><p className="num mt-1 font-semibold">{s.benefitText}</p></Card>
        <Card className="p-5"><p className="text-xs font-semibold uppercase tracking-wide text-ink2">Department</p><p className="mt-1 font-semibold">{s.department}</p></Card>
        <Card className="p-5"><p className="text-xs font-semibold uppercase tracking-wide text-ink2">Deadline</p><p className="mt-1 font-semibold">{s.deadlineNote ?? "Not stated in our data — check the portal"}</p></Card>
      </div>

      {cs && (
        <Card className="mt-6 grid gap-5 p-6 md:grid-cols-3">
          <Bar value={cs.eligibilityConfidence} label={t("met.eligConf")} /><Bar value={cs.documentCompleteness} label={t("met.docComp")} /><Bar value={cs.applicationReadiness} label={t("met.appReady")} />
        </Card>
      )}

      <h2 className="mt-12 text-2xl font-extrabold">Criteria {assessed && !cs && <span className="text-base font-medium text-ink2">— run an investigation to see your results</span>}</h2>
      <ul className="mt-4 space-y-3">
        {rules.map((r) => {
          const e = evals.find((x) => x.ruleId === r.ruleId);
          const isOpen = open === r.ruleId;
          return (
            <Card as="li" key={r.ruleId} className="overflow-hidden">
              <button className="flex w-full items-start justify-between gap-4 p-5 text-left" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.ruleId)}>
                <span><span className="block font-semibold">{lang === "ta" && r.descriptionTa ? r.descriptionTa : r.description}</span><span className="num mt-1 block text-xs text-ink2">{FIELD_MAP[r.field]?.label ?? r.field} {OP[r.operator]} {r.operator === "exists" ? "" : fmtVal(r.value, r.unit)}</span></span>
                <span className="flex shrink-0 items-center gap-2">{e ? <StatusPill status={e.status} /> : <Badge>Not evaluated</Badge>}<span aria-hidden className={`transition-transform ${isOpen ? "rotate-180" : ""}`}>⌄</span></span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }} className="overflow-hidden">
                    <dl className="grid gap-x-8 gap-y-3 border-t border-line bg-cream/50 p-5 text-sm md:grid-cols-2">
                      <div><dt className="font-semibold">Requirement</dt><dd className="text-ink2">{r.description}</dd></div>
                      <div><dt className="font-semibold">Rule (machine-readable)</dt><dd className="num font-mono text-xs text-ink2">{`{ rule_id: "${r.ruleId}", field: "${r.field}", operator: "${r.operator}", value: ${JSON.stringify(r.value)}${r.unit ? `, unit: "${r.unit}"` : ""} }`}</dd></div>
                      <div><dt className="font-semibold">Evidence required</dt><dd className="text-ink2">{r.requiredEvidence.length ? r.requiredEvidence.map((x) => DOC_TYPES[x]?.label ?? x).join(" or ") : "None — self-declaration is enough for this criterion"}</dd></div>
                      <div><dt className="font-semibold">Source & verification</dt><dd className="text-ink2"><UnverifiedBadge status={r.verificationStatus} /></dd></div>
                      {e && (<>
                        <div><dt className="font-semibold">Your data used</dt><dd className="num text-ink2">{Object.keys(e.userDataUsed).length ? Object.entries(e.userDataUsed).map(([k, v]) => `${FIELD_MAP[k]?.label ?? k}: ${String(v)}`).join("; ") : "Nothing yet (value unknown)"}</dd></div>
                        <div><dt className="font-semibold">Result & reason</dt><dd className="text-ink2">{e.reason}</dd></div>
                        <div><dt className="font-semibold">Confidence</dt><dd className="num text-ink2">{Math.round(e.confidence * 100)}%</dd></div>
                        <div><dt className="font-semibold">Evaluated at</dt><dd className="num text-ink2">{fmtDate(e.evaluatedAt)}</dd></div>
                        <div className="md:col-span-2"><dt className="font-semibold">Evidence references</dt><dd className="text-ink2">{e.evidenceRefs.length ? e.evidenceRefs.join(", ") : "None"}</dd></div>
                      </>)}
                    </dl>
                  </motion.div>
                )}
              </AnimatePresence>
            </Card>
          );
        })}
      </ul>

      <div className="mt-12 grid gap-6 md:grid-cols-2">
        <section aria-labelledby="docs-h"><h2 id="docs-h" className="text-xl font-extrabold">Documents typically required</h2>
          <ul className="mt-3 space-y-2 text-sm">{docs.map((d) => <li key={d.docType} className="rounded-xl border border-line bg-surface px-4 py-3">{d.label}</li>)}</ul></section>
        <section aria-labelledby="src-h"><h2 id="src-h" className="text-xl font-extrabold">Official sources</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {sources.map((x) => (
              <li key={x.id} className="rounded-xl border border-line bg-surface px-4 py-3">
                <a href={x.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent hover:underline">{x.title} ↗</a>
                <p className="text-ink2">{x.publisher}</p>
                <p className="num mt-1 text-xs text-ink2">Last reviewed: {fmtDate(s.lastReviewedAt)} · Last verified against official page: {fmtDate(s.lastVerifiedAt)}</p>
                <p className="num text-xs text-ink2">Reachability check: {x.lastCheckedAt ? `${x.reachable ? "reachable" : "FAILED"} (HTTP ${x.httpStatus ?? "n/a"}) on ${fmtDate(x.lastCheckedAt)}` : "not yet run"} · status {x.verificationStatus}</p>
              </li>
            ))}
          </ul>
          {assessed && <Button variant="secondary" size="sm" className="mt-3" onClick={() => check.mutate()} disabled={check.isPending}>{check.isPending ? "Checking…" : "Check source reachability"}</Button>}
        </section>
      </div>
      <div className="mt-10 flex flex-wrap items-center gap-3">
        <Button href={s.applyUrl} external>Open official portal ↗</Button>
        {assessed && cs && <Button variant="secondary" href={`/app/readiness/${id}`}>View readiness</Button>}
      </div>
      <p className="mt-6 text-xs text-ink2">Scheme details here were cross-checked against secondary summaries only and have not been verified against the official page. Always confirm on the official portal.</p>
      <Disclaimer className="mt-4" />
      <Toast message={toast.msg} onDone={toast.clear} />
    </article>
  );
}
