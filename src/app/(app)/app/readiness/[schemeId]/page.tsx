"use client";
import Link from "next/link";
import { use } from "react";
import { useCase } from "@/lib/hooks";
import { Button, Card, Disclaimer, EmptyState, ErrorState, LoadingBlock, OverallPill, PageHeader, Ring, StatusPill, UnverifiedBadge } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { FIELD_MAP } from "@/lib/profile-fields";

export default function Readiness({ params }: { params: Promise<{ schemeId: string }> }) {
  const { schemeId } = use(params);
  const { t, pick } = useI18n();
  const q = useCase(); const d = q.data?.detail;
  const s = d?.schemes.find((x) => x.schemeId === schemeId);
  const evals = d?.evaluations.filter((e) => e.schemeId === schemeId) ?? [];
  const tasks = d?.tasks.filter((x) => x.schemeIds.includes(schemeId) && x.status !== "COMPLETED") ?? [];
  return (
    <>
      <PageHeader eyebrow="Readiness" title={s ? pick(s.scheme.name, s.scheme.nameTa) : "Readiness"}>{s && <OverallPill status={s.overallStatus} />}</PageHeader>
      {q.isLoading && <LoadingBlock />}
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data && !s && <EmptyState kind="search" title="Not assessed yet" body="This scheme isn’t part of your latest investigation." action={<Button href="/dashboard">{t("dash.start")}</Button>} />}
      {s && (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            {[[t("met.eligConf"), s.eligibilityConfidence], [t("met.docComp"), s.documentCompleteness], [t("met.appReady"), s.applicationReadiness]].map(([l, v]) => (
              <Card key={String(l)} className="flex items-center gap-4 p-6"><Ring value={Number(v)} size={84} stroke={8} label={String(l)} /><p className="font-semibold">{l}</p></Card>
            ))}
          </div>
          <p className="mt-3 text-sm text-ink2">Readiness (criteria satisfied ÷ applicable criteria): <span className="num font-semibold">{Math.round(s.readiness * 100)}%</span>. Three separate measures — a high score in one doesn’t imply the others.</p>
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <Card className="p-6"><h2 className="font-bold">Criteria</h2>
              <ul className="mt-4 space-y-2 text-sm">{evals.map((e) => <li key={e.ruleId} className="flex items-start justify-between gap-3 border-b border-line pb-2"><span className="text-ink2">{e.reason.slice(0, 120)}</span><StatusPill status={e.status} /></li>)}</ul>
            </Card>
            <Card className="p-6"><h2 className="font-bold">Remaining steps</h2>
              {tasks.length === 0 ? <p className="mt-3 text-sm text-ink2">No open steps for this scheme.</p> : <ul className="mt-4 space-y-3 text-sm">{tasks.map((x) => <li key={x.id}><span className="font-semibold">{pick(x.title, x.titleTa)}</span><span className="block text-xs text-ink2">{x.fieldKey ? FIELD_MAP[x.fieldKey]?.label : x.status}</span></li>)}</ul>}
              <Link href="/app/action-plan" className="mt-4 inline-block text-sm font-semibold text-accent">{t("nav.plan")} →</Link>
            </Card>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3"><UnverifiedBadge status={s.scheme.verificationStatus} /><Button href={s.scheme.applyUrl} external variant="secondary" size="sm">Official portal ↗</Button></div>
          <Disclaimer className="mt-6" />
        </>
      )}
    </>
  );
}
