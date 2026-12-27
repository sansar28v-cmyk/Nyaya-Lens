"use client";
import Link from "next/link";
import { useState } from "react";
import { useCase } from "@/lib/hooks";
import { Badge, Bar, Button, Card, EmptyState, ErrorState, LoadingBlock, OverallPill, PageHeader, Ring, UnverifiedBadge } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

const GROUPS = [["ELIGIBLE", "Eligible"], ["LIKELY_ELIGIBLE", "Likely eligible — verification pending"], ["INCOMPLETE", "More information needed"], ["NOT_ELIGIBLE", "Not eligible with current information"]] as const;

export default function Benefits() {
  const { t, pick } = useI18n();
  const q = useCase(); const d = q.data?.detail;
  const [cmp, setCmp] = useState<string[]>([]);
  const toggle = (id: string) => setCmp((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < 3 ? [...c, id] : c));
  const chosen = d?.schemes.filter((s) => cmp.includes(s.schemeId)) ?? [];
  return (
    <>
      <PageHeader eyebrow={t("nav.benefits")} title={t("nav.benefits")} />
      {q.isLoading && <LoadingBlock />}
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data && !d && <EmptyState kind="search" title={t("dash.empty")} body={t("dash.emptyBody")} action={<Button href="/dashboard">{t("dash.start")}</Button>} />}
      {d && (
        <>
          {chosen.length >= 2 && (
            <Card className="mb-8 overflow-x-auto p-5">
              <h2 className="mb-3 font-bold">Compare</h2>
              <table className="w-full min-w-[520px] text-sm">
                <thead><tr className="text-left text-xs text-ink2"><th className="py-2 pr-4">&nbsp;</th>{chosen.map((s) => <th key={s.schemeId} className="py-2 pr-4 font-semibold text-ink">{s.scheme.name}</th>)}</tr></thead>
                <tbody className="num">
                  <tr className="border-t border-line"><td className="py-2 pr-4 text-ink2">Status</td>{chosen.map((s) => <td key={s.schemeId} className="py-2 pr-4"><OverallPill status={s.overallStatus} /></td>)}</tr>
                  <tr className="border-t border-line"><td className="py-2 pr-4 text-ink2">Benefit</td>{chosen.map((s) => <td key={s.schemeId} className="py-2 pr-4">{s.scheme.benefitText}</td>)}</tr>
                  <tr className="border-t border-line"><td className="py-2 pr-4 text-ink2">Readiness</td>{chosen.map((s) => <td key={s.schemeId} className="py-2 pr-4">{Math.round(s.readiness * 100)}%</td>)}</tr>
                  <tr className="border-t border-line"><td className="py-2 pr-4 text-ink2">Documents</td>{chosen.map((s) => <td key={s.schemeId} className="py-2 pr-4">{Math.round(s.documentCompleteness * 100)}%</td>)}</tr>
                  <tr className="border-t border-line"><td className="py-2 pr-4 text-ink2">Met / verify / unknown / not met</td>{chosen.map((s) => <td key={s.schemeId} className="py-2 pr-4">{s.counts.MET ?? 0} / {s.counts.NEEDS_VERIFICATION ?? 0} / {s.counts.UNKNOWN ?? 0} / {s.counts.NOT_MET ?? 0}</td>)}</tr>
                </tbody>
              </table>
            </Card>
          )}
          {GROUPS.map(([k, label]) => {
            const list = d.schemes.filter((s) => s.overallStatus === k);
            if (!list.length) return null;
            return (
              <section key={k} className="mb-10" aria-label={label}>
                <h2 className="mb-4 text-xl font-extrabold">{label} <span className="num text-ink2">({list.length})</span></h2>
                <ul className="grid gap-4 md:grid-cols-2">
                  {list.map((s) => (
                    <Card as="li" key={s.schemeId} className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div><div className="mb-2 flex flex-wrap gap-1.5"><OverallPill status={s.overallStatus} /><UnverifiedBadge status={s.scheme.verificationStatus} /></div><h3 className="font-bold leading-snug">{pick(s.scheme.name, s.scheme.nameTa)}</h3><p className="mt-1 text-sm text-ink2">{s.scheme.benefitText}</p></div>
                        <Ring value={s.applicationReadiness} size={56} stroke={6} label={t("met.appReady")} />
                      </div>
                      <div className="mt-4 grid gap-3"><Bar value={s.eligibilityConfidence} label={t("met.eligConf")} /><Bar value={s.documentCompleteness} label={t("met.docComp")} /></div>
                      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm font-semibold">
                        <Link className="text-accent hover:underline" href={`/app/schemes/${s.schemeId}`}>Criteria</Link><Link className="text-accent hover:underline" href={`/app/readiness/${s.schemeId}`}>Readiness</Link>
                        <label className="ml-auto flex cursor-pointer items-center gap-2 text-xs font-medium text-ink2"><input type="checkbox" className="accent-[#E45D32]" checked={cmp.includes(s.schemeId)} onChange={() => toggle(s.schemeId)} />Compare</label>
                      </div>
                    </Card>
                  ))}
                </ul>
              </section>
            );
          })}
          <p className="text-xs text-ink2">Select up to 3 schemes to compare. {cmp.length === 1 && <Badge>Pick one more</Badge>}</p>
        </>
      )}
    </>
  );
}
