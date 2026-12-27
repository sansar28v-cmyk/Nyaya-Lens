// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { Suspense, type ReactElement } from "react";
import { vi } from "vitest";
import { I18nProvider } from "@/lib/i18n";

export function renderApp(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><I18nProvider><Suspense fallback={<p>suspended</p>}>{ui}</Suspense></I18nProvider></QueryClientProvider>);
}

type Handler = (url: string, init?: RequestInit) => { status?: number; body: unknown } | Promise<{ status?: number; body: unknown }>;
export function mockFetch(routes: Record<string, Handler>) {
  const calls: { url: string; method: string; body?: unknown }[] = [];
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const method = (init?.method ?? "GET").toUpperCase();
    calls.push({ url, method, body: init?.body });
    const key = Object.keys(routes).find((k) => { const [m, p] = k.includes(" ") ? k.split(" ") : ["GET", k]; return m === method && url.split("?")[0] === p; });
    if (!key) return new Response(JSON.stringify({ error: `unmocked ${method} ${url}` }), { status: 404 });
    const r = await routes[key](url, init);
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200, headers: { "content-type": "application/json" } });
  });
  vi.stubGlobal("fetch", fn);
  return { calls, fn };
}
