"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/client";
import { Badge, Button, Card, ErrorState, LoadingBlock, PageHeader, Toast, useToast } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useMe } from "@/components/public";

export default function Settings() {
  const { t } = useI18n();
  const qc = useQueryClient(); const toast = useToast(); const me = useMe();
  const [confirmDel, setConfirmDel] = useState(false);
  const pq = useQuery({ queryKey: ["profile"], queryFn: () => api<{ consents: Record<string, boolean> }>("/api/profile") });
  const aq = useQuery({ queryKey: ["account"], queryFn: () => api<{ deletionRequestedAt: string | null }>("/api/account") });
  const consent = useMutation({ mutationFn: (a: { purpose: string; granted: boolean }) => api("/api/consent", { method: "POST", json: a }), onSuccess: () => { toast.show("Consent updated."); qc.invalidateQueries({ queryKey: ["profile"] }); } });
  const del = useMutation({ mutationFn: (deletion: "request" | "cancel") => api("/api/account", { method: "PATCH", json: { deletion } }), onSuccess: () => { toast.show("Updated."); setConfirmDel(false); qc.invalidateQueries({ queryKey: ["account"] }); } });
  const c = pq.data?.consents ?? {};
  const Row = ({ purpose, title, body }: { purpose: string; title: string; body: string }) => (
    <label className="flex cursor-pointer items-start justify-between gap-4 border-b border-line py-4 last:border-0">
      <span><span className="block font-semibold">{title}</span><span className="text-sm text-ink2">{body}</span></span>
      <input type="checkbox" role="switch" className="mt-1 h-5 w-5 accent-[#E45D32]" checked={!!c[purpose]} onChange={(e) => consent.mutate({ purpose, granted: e.target.checked })} />
    </label>
  );
  return (
    <>
      <PageHeader eyebrow={t("nav.settings")} title={t("settings.title")} />
      <div className="space-y-6">
        <Card className="p-6"><h2 className="text-lg font-extrabold">{t("settings.privacy")}</h2>
          {pq.isLoading ? <LoadingBlock rows={1} /> : pq.isError ? <ErrorState error={pq.error} onRetry={() => pq.refetch()} /> : (<>
            <Row purpose="ai_processing" title="Investigations & AI-assisted explanation" body="Required to run investigations. Withdrawing stops new runs and reassessments." />
            <Row purpose="document_processing" title="Document processing" body="Read uploaded documents to suggest values for you to confirm." />
          </>)}
          <p className="mt-3 text-xs text-ink2">We never collect Aadhaar or bank account numbers. Sensitive fields are optional.</p>
        </Card>
        <Card className="p-6"><h2 className="text-lg font-extrabold">Notifications</h2><p className="mt-2 text-sm text-ink2">Notifications are delivered in-app only. <Badge tone="neutral">Email / SMS: Unavailable</Badge></p></Card>
        <Card className="p-6"><h2 className="text-lg font-extrabold">Sessions</h2><p className="mt-2 text-sm text-ink2">Signed in as <span className="font-semibold">{me.data?.user?.email}</span> on this browser (7-day session cookie). <Badge>Per-device session list: Unavailable</Badge></p></Card>
        <Card className="p-6"><h2 className="text-lg font-extrabold">Your data</h2>
          <div className="mt-3 flex flex-wrap gap-3"><Button href="/api/export" external variant="secondary" size="sm">{t("settings.export")}</Button></div>
          <div className="mt-5 border-t border-line pt-5">
            {aq.data?.deletionRequestedAt ? <p className="text-sm">Deletion requested on {new Date(aq.data.deletionRequestedAt).toLocaleDateString("en-IN")}. <Button variant="secondary" size="sm" className="ml-2" onClick={() => del.mutate("cancel")}>Cancel request</Button></p>
              : confirmDel ? <div className="flex flex-wrap items-center gap-3"><p className="text-sm">Request deletion of your account and data?</p><Button variant="danger" size="sm" onClick={() => del.mutate("request")}>Yes, request deletion</Button><Button variant="ghost" size="sm" onClick={() => setConfirmDel(false)}>{t("common.cancel")}</Button></div>
              : <Button variant="danger" size="sm" onClick={() => setConfirmDel(true)}>{t("settings.delete")}</Button>}
            <p className="mt-2 text-xs text-ink2">Deletion is recorded as a request; automated erasure is not implemented in this build.</p>
          </div>
        </Card>
      </div>
      <Toast message={toast.msg} onDone={toast.clear} />
    </>
  );
}
