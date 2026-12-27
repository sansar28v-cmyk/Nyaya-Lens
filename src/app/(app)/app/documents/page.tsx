"use client";
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/client";
import { Badge, Button, Card, EmptyState, ErrorState, LoadingBlock, PageHeader, Toast, useToast, inputCls } from "@/components/ui";
import { DOC_FIELDS, DOC_TYPES, FIELD_MAP } from "@/lib/profile-fields";
import { useI18n } from "@/lib/i18n";

interface Field { id: string; field: string; label: string; value: string | null; confidence: number; confirmed: boolean; confirmedValue: string | null }
interface Doc { id: string; filename: string; mime: string; size: number; docType: string | null; classificationConfidence: number | null; status: string; ocrMethod: string | null; error: string | null; createdAt: string; textPreview: string | null; fields: Field[]; mappings: { schemeId: string; ruleId: string }[] }
const SAMPLES = [
  { key: "student-income_certificate", label: "Student — Income certificate" }, { key: "farmer-land_record", label: "Farmer — Land record (patta/chitta)" },
  { key: "household-income_certificate", label: "Household — Income certificate" }, { key: "household-ration_card", label: "Household — Family card extract" },
];
const STATUS_TONE: Record<string, "green" | "amber" | "red" | "orange" | "neutral"> = { CONFIRMED: "green", NEEDS_CONFIRMATION: "orange", OCR_UNAVAILABLE: "amber", FAILED: "red", PROCESSING: "neutral" };

export default function Documents() {
  const { t, lang } = useI18n();
  const qc = useQueryClient(); const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const dq = useQuery({ queryKey: ["documents"], queryFn: () => api<{ documents: Doc[] }>("/api/documents") });
  const sq = useQuery({ queryKey: ["schemes-names"], queryFn: () => api<{ schemes: { id: string; name: string }[] }>("/api/schemes") });
  const name = (id: string) => sq.data?.schemes.find((s) => s.id === id)?.name ?? id;
  const refresh = () => { qc.invalidateQueries({ queryKey: ["documents"] }); qc.invalidateQueries({ queryKey: ["case"] }); qc.invalidateQueries({ queryKey: ["profile"] }); };
  const upload = useMutation({
    mutationFn: async (f: File) => { const fd = new FormData(); fd.append("file", f); const res = await fetch("/api/documents", { method: "POST", body: fd }); const j = await res.json(); if (!res.ok) throw new Error(j.error ?? "Upload failed"); return j; },
    onSuccess: () => { toast.show("Uploaded and read. Review the extracted values, then confirm."); refresh(); }, onError: (e) => toast.show(e instanceof Error ? e.message : "Upload failed"),
  });
  const pick = (files: FileList | null) => { if (files?.[0]) upload.mutate(files[0]); };

  return (
    <>
      <PageHeader eyebrow={t("nav.documents")} title={t("docs.title")} />
      <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files); }}
        className={`rounded-[24px] border-2 border-dashed p-8 text-center transition-colors duration-300 ${drag ? "border-accent bg-[#FBE3DA]/40" : "border-line bg-cream/60"}`}>
        <p className="font-semibold">{upload.isPending ? "Uploading and reading…" : t("docs.drop")}</p>
        <p className="mt-1 text-xs text-ink2">PDF, PNG, JPEG or text · max 5 MB · stored privately, visible only to you. Images can’t be read automatically yet (OCR unavailable) — you’ll enter values yourself.</p>
        <input ref={input} type="file" className="sr-only" aria-label="Choose a document" accept=".pdf,.png,.jpg,.jpeg,.txt,application/pdf,image/png,image/jpeg,text/plain" onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
        <Button className="mt-4" onClick={() => input.current?.click()} disabled={upload.isPending}>Choose file</Button>
      </div>
      <details className="mt-4 rounded-2xl border border-line bg-surface p-4 text-sm">
        <summary className="cursor-pointer font-semibold">{t("docs.sample")}</summary>
        <p className="mt-2 text-ink2">Generated PDFs with invented data, for trying the upload → confirm → reassessment flow.</p>
        <ul className="mt-3 flex flex-wrap gap-2">{SAMPLES.map((s) => <li key={s.key}><a className="inline-block rounded-full border border-line px-4 py-2 font-medium hover:bg-cream" href={`/api/demo/sample/${s.key}`} download>⬇ {s.label}</a></li>)}</ul>
      </details>
      <div className="mt-8 space-y-4">
        {dq.isLoading && <LoadingBlock />}
        {dq.isError && <ErrorState error={dq.error} onRetry={() => dq.refetch()} />}
        {dq.data?.documents.length === 0 && <EmptyState kind="docs" title="No documents yet" body="Upload an income certificate, land record or other evidence. Nothing counts as evidence until you confirm it." />}
        {dq.data?.documents.map((d) => <DocCard key={d.id} doc={d} lang={lang} name={name} onChanged={refresh} toast={toast.show} />)}
      </div>
      <Toast message={toast.msg} onDone={toast.clear} />
    </>
  );
}

function DocCard({ doc, lang, name, onChanged, toast }: { doc: Doc; lang: "en" | "ta"; name: (id: string) => string; onChanged: () => void; toast: (m: string) => void }) {
  const [type, setType] = useState(doc.docType ?? "");
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(doc.fields.map((f) => [f.field, f.confirmed ? f.confirmedValue ?? "" : f.value ?? ""])));
  const [preview, setPreview] = useState(false);
  const editable = doc.status !== "CONFIRMED" && doc.status !== "FAILED";
  const keys = type ? Array.from(new Set([...(DOC_FIELDS[type] ?? []), ...doc.fields.map((f) => f.field)])) : doc.fields.map((f) => f.field);
  const confirm = useMutation({
    mutationFn: () => api<{ reassessment?: { runId: string | null; affected: string[]; reason: string } }>(`/api/documents/${doc.id}/confirm`, { method: "POST", json: { docType: type, fields: keys.filter((k) => vals[k] !== undefined && vals[k] !== "").map((k) => ({ field: k, value: vals[k] })) } }),
    onSuccess: (r) => { toast(r.reassessment?.runId ? `Confirmed. Reassessing ${r.reassessment.affected.length} affected scheme(s)…` : "Confirmed. No investigation to update yet."); onChanged(); },
    onError: (e) => toast(e instanceof Error ? e.message : "Failed"),
  });
  const reprocess = useMutation({ mutationFn: () => api(`/api/documents/${doc.id}/reprocess`, { method: "POST" }), onSuccess: () => { toast("Reprocessed."); onChanged(); }, onError: (e) => toast(e instanceof Error ? e.message : "Failed") });
  const del = useMutation({ mutationFn: () => api(`/api/documents/${doc.id}`, { method: "DELETE" }), onSuccess: () => { toast("Document deleted."); onChanged(); }, onError: (e) => toast(e instanceof Error ? e.message : "Failed") });
  const isImg = doc.mime.startsWith("image/");
  return (
    <Card className="p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="font-bold">{doc.filename}</h2><p className="num text-xs text-ink2">{(doc.size / 1024).toFixed(1)} KB · {new Date(doc.createdAt).toLocaleString("en-IN")} · read via {doc.ocrMethod ?? "—"}</p></div>
        <div className="flex flex-wrap items-center gap-2"><Badge tone={STATUS_TONE[doc.status] ?? "neutral"}>{doc.status.replace("_", " ")}</Badge>{doc.classificationConfidence ? <Badge>classified {Math.round(doc.classificationConfidence * 100)}%</Badge> : null}</div>
      </div>
      {doc.error && <p role="alert" className="mt-3 rounded-xl bg-amber-bg px-4 py-3 text-sm text-amber">{doc.error}</p>}
      <div className="mt-4 grid gap-5 md:grid-cols-2">
        <div>
          <label className="text-sm font-semibold" htmlFor={`t-${doc.id}`}>Document type</label>
          <select id={`t-${doc.id}`} className={`${inputCls} mt-1.5`} value={type} onChange={(e) => setType(e.target.value)} disabled={!editable}>
            <option value="">— Select type —</option>{Object.entries(DOC_TYPES).map(([k, v]) => <option key={k} value={k}>{lang === "ta" ? v.labelTa : v.label}</option>)}
          </select>
          {doc.mappings.length > 0 && <div className="mt-4"><p className="text-xs font-semibold uppercase tracking-wide text-ink2">Counts as evidence for</p><ul className="mt-2 flex flex-wrap gap-1.5">{Array.from(new Set(doc.mappings.map((m) => m.schemeId))).map((s) => <li key={s}><Badge tone="sage">{name(s)}</Badge></li>)}</ul></div>}
        </div>
        <div>
          <p className="text-sm font-semibold">{editable ? "Confirm extracted values" : "Confirmed values"}</p>
          {keys.length === 0 && <p className="mt-2 text-sm text-ink2">{type ? "No fields for this type." : "Choose a type to see the fields."}</p>}
          <div className="mt-2 space-y-2">
            {keys.map((k) => {
              const f = doc.fields.find((x) => x.field === k); const def = FIELD_MAP[k];
              return (
                <div key={k} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                  <label htmlFor={`${doc.id}-${k}`} className="text-xs text-ink2 sm:w-40 sm:shrink-0">{lang === "ta" ? def?.labelTa : def?.label ?? k}{f && f.confidence > 0 && <span className="num ml-1">({Math.round(f.confidence * 100)}%)</span>}</label>
                  {def?.type === "select" || def?.type === "boolean" ? (
                    <select id={`${doc.id}-${k}`} className={`${inputCls} !h-9 text-sm`} disabled={!editable} value={vals[k] ?? ""} onChange={(e) => setVals({ ...vals, [k]: e.target.value })}>
                      <option value="">—</option>{def.type === "boolean" ? <><option value="true">Yes</option><option value="false">No</option></> : def.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  ) : <input id={`${doc.id}-${k}`} className={`${inputCls} !h-9 text-sm`} disabled={!editable} value={vals[k] ?? ""} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} />}
                </div>
              );
            })}
          </div>
          {editable && <p className="mt-2 text-xs text-ink2">These values will only update your profile when you press Confirm.</p>}
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {editable && <Button size="sm" onClick={() => confirm.mutate()} disabled={!type || confirm.isPending}>{confirm.isPending ? "Confirming…" : t_confirm}</Button>}
        <Button variant="secondary" size="sm" onClick={() => setPreview(!preview)} aria-expanded={preview}>{preview ? "Hide preview" : "Preview"}</Button>
        <Button variant="secondary" size="sm" onClick={() => reprocess.mutate()} disabled={reprocess.isPending}>Reprocess</Button>
        <Button variant="danger" size="sm" onClick={() => { if (confirmWindow("Delete this document? Criteria it supports will be re-assessed.")) del.mutate(); }} disabled={del.isPending}>Delete</Button>
      </div>
      {preview && (
        <div className="mt-4 overflow-hidden rounded-2xl border border-line">
          {isImg ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/documents/${doc.id}/file`} alt={`Preview of ${doc.filename}`} className="max-h-[420px] w-full object-contain" /> : doc.mime === "application/pdf" ? <iframe title={`Preview of ${doc.filename}`} src={`/api/documents/${doc.id}/file`} className="h-[420px] w-full" /> : <pre className="max-h-[320px] overflow-auto whitespace-pre-wrap p-4 text-xs">{doc.textPreview}</pre>}
        </div>
      )}
    </Card>
  );
}
const t_confirm = "Confirm values";
const confirmWindow = (m: string) => (typeof window !== "undefined" ? window.confirm(m) : false);
