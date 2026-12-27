"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/client";
import { Badge, Button, Card, EmptyState, ErrorState, LoadingBlock, OverallPill, PageHeader, UnverifiedBadge } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import type { SchemeRow } from "@/app/(public)/schemes/browser";

interface Res { mode: string; keywords: string[]; category: string | null; results: (SchemeRow & { assessment: { overall: string; readiness: number } | null })[] }
export default function Discover() {
  const { t, pick } = useI18n();
  const [text, setText] = useState(""); const [submitted, setSubmitted] = useState(""); const [cat, setCat] = useState(""); const [level, setLevel] = useState("");
  const q = useQuery({ queryKey: ["discover", submitted, cat, level], queryFn: () => api<Res>(`/api/discover?q=${encodeURIComponent(submitted)}&category=${cat}&level=${level}`) });
  return (
    <>
      <PageHeader eyebrow={t("nav.discover")} title={t("disc.title")} />
      <form role="search" onSubmit={(e) => { e.preventDefault(); setSubmitted(text); }} className="grid gap-3 md:grid-cols-[1fr_auto]">
        <input aria-label="Describe your situation" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("disc.placeholder")} className="h-12 rounded-full border border-line bg-surface px-5 focus:border-accent" />
        <Button type="submit" size="lg">{t("disc.search")}</Button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        <select aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)} className="h-10 rounded-full border border-line bg-surface px-4 text-sm"><option value="">All categories</option>{["EDUCATION", "AGRICULTURE", "HEALTH", "WOMEN", "LIVELIHOOD"].map((c) => <option key={c} value={c}>{c[0] + c.slice(1).toLowerCase()}</option>)}</select>
        <select aria-label="Level" value={level} onChange={(e) => setLevel(e.target.value)} className="h-10 rounded-full border border-line bg-surface px-4 text-sm"><option value="">Central + State</option><option value="CENTRAL">Central</option><option value="STATE">State</option></select>
      </div>
      <div className="mt-6">
        {q.isLoading && <LoadingBlock />}
        {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
        {q.data && (<p className="mb-4 text-sm text-ink2">{q.data.results.length} result(s) from the scheme database · search mode: <span className="font-semibold">{q.data.mode}</span>{q.data.keywords.length > 0 && <> · keywords: {q.data.keywords.join(", ")}</>}. Search finds candidates only — eligibility is decided by the rule engine in an investigation.</p>)}
        {q.data?.results.length === 0 && <EmptyState kind="search" title="Nothing found" body="Try describing your situation with fewer words, or clear the filters." />}
        <ul className="grid gap-4 md:grid-cols-2">
          {q.data?.results.map((s) => (
            <Card as="li" key={s.id} className="p-6">
              <div className="mb-3 flex flex-wrap gap-2"><Badge tone="sage">{s.level === "CENTRAL" ? "Central" : s.state}</Badge><UnverifiedBadge status={s.verificationStatus} />{s.assessment && <OverallPill status={s.assessment.overall} />}</div>
              <h2 className="text-lg font-bold">{pick(s.name, s.nameTa)}</h2><p className="mt-1 text-sm text-ink2">{s.summary}</p>
              <Link href={`/app/schemes/${s.id}`} className="mt-4 inline-block text-sm font-semibold text-accent hover:underline">{t("common.view")} →</Link>
            </Card>
          ))}
        </ul>
      </div>
    </>
  );
}
