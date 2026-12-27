"use client";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/client";
import { Badge, Button, Card, ErrorState, LoadingBlock, PageHeader, Toast, useToast } from "@/components/ui";
import { FieldInput } from "@/components/FieldInput";
import { FIELDS, visible } from "@/lib/profile-fields";
import { useI18n, type Key } from "@/lib/i18n";

interface P { profile: { data: Record<string, unknown>; fieldSources: Record<string, string>; personaLabel: string | null } }
const STEPS: [number, Key][] = [[1, "onb.s1"], [2, "onb.s2"], [3, "onb.s3"]];
export default function Profile() {
  const { t } = useI18n();
  const qc = useQueryClient(); const toast = useToast();
  const q = useQuery({ queryKey: ["profile"], queryFn: () => api<P>("/api/profile"), refetchOnMount: "always" });
  const [data, setData] = useState<Record<string, unknown>>({});
  const [errs, setErrs] = useState<Record<string, string>>({});
  useEffect(() => { if (q.data) setData(q.data.profile.data); }, [q.data]);
  const save = useMutation({
    mutationFn: () => api<{ changed: string[]; reassessment: { runId: string | null; affected: string[] } | null }>("/api/profile", { method: "PUT", json: { data } }),
    onSuccess: (r) => { toast.show(r.changed.length === 0 ? "No changes." : r.reassessment?.runId ? `Saved. Reassessing ${r.reassessment.affected.length} affected scheme(s)…` : "Saved."); qc.invalidateQueries({ queryKey: ["profile"] }); qc.invalidateQueries({ queryKey: ["case"] }); },
    onError: (e) => toast.show(e instanceof Error ? e.message : "Failed"),
  });
  function submit() {
    const e: Record<string, string> = {};
    for (const f of FIELDS) { const v = data[f.key]; if (f.type === "number" && v !== undefined && v !== "" && (!Number.isFinite(Number(String(v).replace(/,/g, ""))) || (f.min !== undefined && Number(v) < f.min) || (f.max !== undefined && Number(v) > f.max))) e[f.key] = "Enter a valid number"; }
    setErrs(e); if (!Object.keys(e).length) save.mutate();
  }
  return (
    <>
      <PageHeader eyebrow={t("nav.profile")} title={t("profile.title")}>{q.data?.profile.personaLabel && <Badge tone="amber">{t("badge.fictional")}</Badge>}<Button onClick={submit} disabled={save.isPending}>{save.isPending ? "…" : t("common.save")}</Button></PageHeader>
      {q.isLoading && <LoadingBlock />}
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data && (
        <>
          <p className="prose-wide mb-6 text-sm text-ink2">Saving a change re-assesses only the schemes that use the fields you changed. Values marked <span className="font-semibold text-met">✓ document</span> were confirmed from a document; editing them returns them to self-declared.</p>
          <div className="space-y-6">
            {[...STEPS, [4, "onb.s4" as Key] as [number, Key]].map(([n, k]) => (
              <Card key={n} className="p-6"><h2 className="mb-4 text-lg font-extrabold">{t(k)}</h2>
                <div className="grid gap-5 md:grid-cols-2">
                  {FIELDS.filter((f) => f.step === n && visible(f, data)).map((f) => (
                    <div key={f.key}><FieldInput def={f} value={data[f.key]} onChange={(v) => setData((d) => ({ ...d, [f.key]: v }))} error={errs[f.key]} />{q.data.profile.fieldSources[f.key]?.startsWith("document:") && <p className="mt-1 text-xs font-semibold text-met">✓ document</p>}</div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
      <Toast message={toast.msg} onDone={toast.clear} />
    </>
  );
}
