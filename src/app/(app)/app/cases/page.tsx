"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client";
import { Badge, Card, EmptyState, ErrorState, LoadingBlock, PageHeader, Button } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

interface C { id: string; title: string; createdAt: string; schemeCount: number; eligible: number; latestRun: { id: string; status: string; kind: string; mode: string } | null }
export default function Cases() {
  const { t } = useI18n();
  const q = useQuery({ queryKey: ["cases"], queryFn: () => api<{ cases: C[] }>("/api/cases") });
  return (
    <>
      <PageHeader eyebrow={t("nav.cases")} title={t("nav.cases")} />
      {q.isLoading && <LoadingBlock />}
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data?.cases.length === 0 && <EmptyState kind="tasks" title="No cases yet" body="A case is created when you start an investigation." action={<Button href="/dashboard">{t("dash.start")}</Button>} />}
      <ul className="space-y-3">
        {q.data?.cases.map((c) => (
          <Card as="li" key={c.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div><p className="font-bold">{c.title}</p><p className="num text-xs text-ink2">{new Date(c.createdAt).toLocaleString("en-IN")} · {c.schemeCount} schemes · {c.eligible} eligible/likely</p></div>
            <div className="flex items-center gap-3">{c.latestRun && <Badge tone={c.latestRun.status === "COMPLETED" ? "green" : c.latestRun.status === "FAILED" ? "red" : "amber"}>{c.latestRun.status}</Badge>}<Link className="text-sm font-semibold text-accent" href={`/app/investigation/${c.id}`}>{t("common.open")} →</Link></div>
          </Card>
        ))}
      </ul>
    </>
  );
}
