"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/client";
import { Badge, Button, Card, EmptyState, ErrorState, LoadingBlock, PageHeader } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

interface N { id: string; type: string; title: string; titleTa: string | null; body: string; bodyTa: string | null; read: boolean; createdAt: string }
export default function Notifications() {
  const { t, pick } = useI18n(); const qc = useQueryClient();
  const q = useQuery({ queryKey: ["notifications"], queryFn: () => api<{ notifications: N[] }>("/api/notifications") });
  const mark = useMutation({ mutationFn: (id?: string) => api("/api/notifications", { method: "PATCH", json: id ? { id } : {} }), onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }) });
  return (
    <>
      <PageHeader eyebrow={t("nav.notifications")} title={t("notif.title")}><Button variant="secondary" size="sm" onClick={() => mark.mutate(undefined)} disabled={!q.data?.notifications.some((n) => !n.read)}>{t("notif.markAll")}</Button></PageHeader>
      {q.isLoading && <LoadingBlock />}
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data?.notifications.length === 0 && <EmptyState kind="tasks" title={t("notif.empty")} />}
      <ul className="space-y-3">
        {q.data?.notifications.map((n) => (
          <Card as="li" key={n.id} className={`p-5 ${n.read ? "" : "border-accent/50"}`}>
            <div className="flex items-start justify-between gap-3">
              <div><p className="font-bold">{!n.read && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-accent align-middle" aria-label="unread" />}{pick(n.title, n.titleTa)}</p><p className="mt-1 text-sm text-ink2">{pick(n.body, n.bodyTa)}</p><p className="num mt-2 text-xs text-ink2">{new Date(n.createdAt).toLocaleString("en-IN")} <Badge className="ml-2">{n.type}</Badge></p></div>
              {!n.read && <Button variant="ghost" size="sm" onClick={() => mark.mutate(n.id)}>Mark read</Button>}
            </div>
          </Card>
        ))}
      </ul>
    </>
  );
}
