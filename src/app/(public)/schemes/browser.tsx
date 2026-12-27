"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/client";
import { Badge, Card, EmptyState, ErrorState, LoadingBlock, PageHeader, UnverifiedBadge } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

export interface SchemeRow { id: string; name: string; nameTa: string | null; level: string; state: string | null; category: string; department: string; summary: string; benefitText: string; verificationStatus: string }
const CATS = ["EDUCATION", "AGRICULTURE", "HEALTH", "WOMEN", "LIVELIHOOD"];

export function SchemesBrowser({ base = "/scheme" }: { base?: string }) {
  const { pick, t } = useI18n();
  const [q, setQ] = useState(""); const [cat, setCat] = useState(""); const [level, setLevel] = useState("");
  const query = useQuery({ queryKey: ["schemes", q, cat, level], queryFn: () => api<{ schemes: SchemeRow[] }>(`/api/schemes?q=${encodeURIComponent(q)}&category=${cat}&level=${level}`) });
  return (
    <>
      <PageHeader eyebrow="Scheme database" title={t("nav.schemes")} />
      <p className="prose-wide -mt-4 mb-6 text-ink2">Every scheme carries its official source link and verification status. Search is a live database query.</p>
      <form role="search" onSubmit={(e) => e.preventDefault()} className="mb-8 grid gap-3 md:grid-cols-[1fr_200px_160px]">
        <input aria-label="Search schemes" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search e.g. farmer, scholarship, health" className="h-12 rounded-full border border-line bg-surface px-5 focus:border-accent" />
        <select aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)} className="h-12 rounded-full border border-line bg-surface px-4"><option value="">All categories</option>{CATS.map((c) => <option key={c} value={c}>{c[0] + c.slice(1).toLowerCase()}</option>)}</select>
        <select aria-label="Level" value={level} onChange={(e) => setLevel(e.target.value)} className="h-12 rounded-full border border-line bg-surface px-4"><option value="">Central + State</option><option value="CENTRAL">Central</option><option value="STATE">State</option></select>
      </form>
      {query.isLoading && <LoadingBlock rows={4} />}
      {query.isError && <ErrorState error={query.error} onRetry={() => query.refetch()} />}
      {query.data && query.data.schemes.length === 0 && <EmptyState kind="search" title="No schemes match" body="Try fewer words or clear the filters." />}
      <ul className="grid gap-4 md:grid-cols-2">
        {query.data?.schemes.map((s) => (
          <Card as="li" key={s.id} className="flex flex-col p-6 transition-colors duration-300 hover:border-ink">
            <div className="mb-3 flex flex-wrap gap-2"><Badge tone="sage">{s.level === "CENTRAL" ? "Central" : s.state}</Badge><Badge>{s.category[0] + s.category.slice(1).toLowerCase()}</Badge><UnverifiedBadge status={s.verificationStatus} /></div>
            <h2 className="text-xl font-bold leading-tight">{pick(s.name, s.nameTa)}</h2>
            <p className="mt-2 text-sm text-ink2">{s.summary}</p>
            <p className="num mt-3 text-sm font-semibold">{s.benefitText}</p>
            <div className="mt-5 flex-1" />
            <Link href={`${base}/${s.id}`} className="text-sm font-semibold text-accent hover:underline">View criteria & sources →</Link>
          </Card>
        ))}
      </ul>
    </>
  );
}
