"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/client";
import { useCase } from "@/lib/hooks";
import { Button, Card, Counter, EmptyState, ErrorState, LoadingBlock, OverallPill, PageHeader, Reveal, Ring, SimBadge, Badge } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

export default function Dashboard() {
  const { t, pick, lang } = useI18n();
  const router = useRouter(); const qc = useQueryClient();
  const q = useCase();
  const prof = useQuery({ queryKey: ["profile"], queryFn: () => api<{ profile: { onboardingComplete: boolean; data: Record<string, unknown> } }>("/api/profile") });
  const start = useMutation({
    mutationFn: () => api<{ caseId: string }>("/api/cases", { method: "POST", json: {} }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ["case"] }); router.push(`/app/investigation/${r.caseId}`); },
  });
  const d = q.data?.detail;
  const needOnb = prof.data && !prof.data.profile.onboardingComplete;
  const count = (o: string[]) => d?.schemes.filter((s) => o.includes(s.overallStatus)).length ?? 0;
  const open = d?.tasks.filter((x) => x.status !== "COMPLETED") ?? [];
  const next = open.filter((x) => x.status !== "BLOCKED").sort((a, b) => b.priority - a.priority)[0];
  const err = start.error instanceof ApiError ? start.error : null;

  return (
    <>
      <PageHeader eyebrow={t("nav.overview")} title={t("dash.title")}>
        {d?.latestRun?.mode === "SIMULATION" && <SimBadge />}
        <Button onClick={() => start.mutate()} disabled={start.isPending || !!needOnb}>{start.isPending ? "…" : t("dash.start")}</Button>
      </PageHeader>
      {needOnb && <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 border-accent/40 bg-[#FBE3DA]/40 p-5"><p className="text-sm font-medium">Finish onboarding so the agents have something to investigate.</p><Button href="/onboarding" size="sm">{t("nav.profile")} →</Button></Card>}
      {err && <div className="mb-6"><ErrorState error={err} />{err.body?.code === "consent_required" && <Button className="mt-3" href="/onboarding">Give consent</Button>}</div>}
      {q.isLoading && <LoadingBlock rows={3} />}
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data && !d && !needOnb && <EmptyState kind="search" title={t("dash.empty")} body={t("dash.emptyBody")} action={<Button onClick={() => start.mutate()}>{t("dash.start")}</Button>} />}
      {d && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            {[
              { l: t("dash.eligible"), n: count(["ELIGIBLE", "LIKELY_ELIGIBLE"]), c: "text-met" },
              { l: t("dash.needInfo"), n: count(["INCOMPLETE"]), c: "text-amber" },
              { l: t("dash.notNow"), n: count(["NOT_ELIGIBLE"]), c: "text-ink2" },
              { l: t("dash.openTasks"), n: open.length, c: "text-accent" },
            ].map((m, i) => (
              <Reveal key={m.l} delay={i * 0.06}><Card className="p-6"><p className={`font-display text-5xl font-extrabold ${m.c}`}><Counter to={m.n} /></p><p className="mt-2 text-sm text-ink2">{m.l}</p></Card></Reveal>
            ))}
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <Card className="p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">{t("dash.next")}</p>
              {next ? (<>
                <h2 className="mt-2 text-xl font-bold">{pick(next.title, next.titleTa)}</h2>
                <p className="mt-2 text-sm text-ink2">{lang === "ta" && next.whyTa ? next.whyTa : next.whyPrioritized}</p>
                <Button href="/app/action-plan" className="mt-5">{t("nav.plan")} →</Button>
              </>) : <p className="mt-2 text-sm text-ink2">No open tasks. {d.latestRun?.status === "RUNNING" ? "An investigation is running…" : ""}</p>}
              {d.plan && <p className="mt-5 border-t border-line pt-4 text-sm text-ink2">{d.plan.summary} <Badge className="ml-1">{d.plan.summaryMode === "ai" ? "AI-written summary" : "Deterministic summary"}</Badge></p>}
            </Card>
            <Card className="p-6">
              <div className="mb-4 flex items-center justify-between"><h2 className="font-bold">{t("nav.benefits")}</h2><Link href="/app/benefits" className="text-sm font-semibold text-accent">{t("common.view")} →</Link></div>
              <ul className="space-y-3">
                {d.schemes.filter((s) => s.overallStatus !== "NOT_ELIGIBLE").slice(0, 4).map((s) => (
                  <li key={s.schemeId} className="flex items-center gap-3"><Ring value={s.applicationReadiness} size={48} stroke={5} label="Application readiness" />
                    <div className="min-w-0 flex-1"><Link href={`/app/schemes/${s.schemeId}`} className="block truncate text-sm font-semibold hover:underline">{pick(s.scheme.name, s.scheme.nameTa)}</Link><OverallPill status={s.overallStatus} /></div></li>
                ))}
                {d.schemes.filter((s) => s.overallStatus !== "NOT_ELIGIBLE").length === 0 && <p className="text-sm text-ink2">No matching schemes yet.</p>}
              </ul>
            </Card>
          </div>
          <div className="mt-6"><Button variant="secondary" href={`/app/investigation/${d.case.id}`}>{t("nav.investigations")} →</Button></div>
        </>
      )}
    </>
  );
}
