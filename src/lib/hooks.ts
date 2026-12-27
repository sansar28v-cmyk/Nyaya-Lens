"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api } from "./client";
import { caseKey, type AgentEvent, type CaseDetail } from "./types";

export function useCase() {
  return useQuery({
    queryKey: caseKey,
    queryFn: () => api<{ detail: CaseDetail | null }>("/api/cases/latest"),
    refetchInterval: (q) => { const s = q.state.data?.detail?.latestRun?.status; return s === "RUNNING" || s === "QUEUED" ? 2000 : false; },
  });
}

export interface RunMeta { id: string; status: string; mode: string; kind: string; failedNode: string | null; error: string | null; trigger: string | null; loopCount: number }

/** Subscribes to persisted agent events via SSE. Nothing is generated client-side. */
export function useRunEvents(runId: string | null, nonce = 0) {
  const qc = useQueryClient();
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [status, setStatus] = useState<string>("");
  const [failedNode, setFailedNode] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const seen = useRef(new Set<number>());

  useEffect(() => {
    setEvents([]); setStatus(""); setFailedNode(null); seen.current = new Set();
    if (!runId) return;
    const es = new EventSource(`/api/runs/${runId}/events`);
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.addEventListener("agent_event", (m) => {
      const e = JSON.parse((m as MessageEvent).data) as AgentEvent;
      if (seen.current.has(e.seq)) return;
      seen.current.add(e.seq);
      setEvents((x) => [...x, e]);
    });
    es.addEventListener("status", (m) => {
      const s = JSON.parse((m as MessageEvent).data) as { status: string; failedNode: string | null };
      setStatus(s.status); setFailedNode(s.failedNode);
      qc.invalidateQueries({ queryKey: ["case"] });
      if (["COMPLETED", "FAILED", "AWAITING_USER"].includes(s.status)) { setTimeout(() => es.close(), 1200); }
    });
    return () => es.close();
  }, [runId, qc, nonce]);
  return { events, status, failedNode, connected };
}
