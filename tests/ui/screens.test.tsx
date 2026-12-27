// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, mockFetch } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/dashboard", redirect: vi.fn() }));
const resolved = <T,>(v: T) => Object.assign(Promise.resolve(v), { status: "fulfilled", value: v }) as Promise<T>;
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const baseCase = {
  case: { id: "c1", title: "Investigation 1", status: "OPEN", latestRunId: "r1", createdAt: new Date().toISOString() },
  schemes: [{ schemeId: "csss", overallStatus: "LIKELY_ELIGIBLE", readiness: 0.5, eligibilityConfidence: 0.6, documentCompleteness: 0, applicationReadiness: 0.3, rank: 1, rationale: "", counts: {}, scheme: { id: "csss", name: "CSSS", nameTa: null, level: "CENTRAL", state: null, category: "EDUCATION", benefitText: "x", benefitAnnualValue: 1, verificationStatus: "DEMO_UNVERIFIED", applyUrl: "https://x" }, sources: [] }],
  evaluations: [], evidence: [], runs: [{ id: "r1", kind: "FULL", status: "COMPLETED", mode: "SIMULATION", trigger: null, failedNode: null, currentNode: null, error: null, startedAt: null, finishedAt: null, createdAt: new Date().toISOString(), loopCount: 0 }],
  plan: null, profile: { data: { age: 19 }, fieldSources: {} }, pendingQuestions: [], latestRun: { id: "r1", status: "COMPLETED", mode: "SIMULATION", failedNode: null, error: null },
};
const task = (o: object) => ({ id: "t1", dedupeKey: "obtain:income_certificate", kind: "OBTAIN_DOCUMENT", title: "Obtain your Income certificate", titleTa: null, description: "d", descriptionTa: null, status: "TODO", priority: 1.2, whyPrioritized: "Shared evidence: moves 2 schemes", whyTa: null, dependsOn: [], schemeIds: ["csss"], docType: "income_certificate", fieldKey: null, notes: null, completedAt: null, ...o });

describe("dashboard states", () => {
  it("shows loading, then an error with a working retry", async () => {
    let n = 0;
    mockFetch({
      "/api/cases/latest": () => (++n === 1 ? { status: 500, body: { error: "db down" } } : { body: { detail: null } }),
      "/api/profile": () => ({ body: { profile: { onboardingComplete: true, data: {} } } }),
      "/api/notifications": () => ({ body: { notifications: [] } }),
    });
    const { default: Dashboard } = await import("@/app/(app)/dashboard/page");
    renderApp(<Dashboard />);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("db down");
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(await screen.findByText(/No investigation yet/i)).toBeInTheDocument();
  });
});

describe("onboarding validation", () => {
  it("blocks Next on an invalid age and shows the error", async () => {
    mockFetch({ "/api/profile": () => ({ body: { profile: { data: {}, onboardingStep: 1, onboardingComplete: false, personaLabel: null }, consents: {} } }) });
    const { Onboarding } = await import("@/components/Onboarding");
    renderApp(<Onboarding />);
    const age = await screen.findByLabelText(/^Age/);
    await userEvent.type(age, "200");
    await userEvent.click(screen.getByRole("button", { name: /^next$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/at most 120/i);
    expect(screen.getByText(/1\. Basics/)).toBeInTheDocument();
  });
});

describe("investigation event rendering", () => {
  it("renders persisted SSE events and a failed node with Retry", async () => {
    const listeners: Record<string, ((m: MessageEvent) => void)[]> = {};
    class ES { onopen: (() => void) | null = null; onerror: (() => void) | null = null; constructor() { setTimeout(() => this.onopen?.(), 0); instances.push(this); } addEventListener(t: string, f: (m: MessageEvent) => void) { (listeners[t] ??= []).push(f); } close() {} }
    const instances: ES[] = [];
    vi.stubGlobal("EventSource", ES);
    const { calls } = mockFetch({
      "/api/cases/latest": () => ({ body: { detail: { ...baseCase, latestRun: { id: "r1", status: "FAILED", mode: "SIMULATION", failedNode: "strategy", error: "boom" } } } }),
      "/api/runs/r1": () => ({ body: { run: { id: "r1", status: "FAILED", mode: "SIMULATION", kind: "FULL", trigger: null, failedNode: "strategy", error: "boom", loopCount: 0, retryCount: 1, toolCallCount: 2, pendingQuestions: [] } } }),
      "POST /api/runs/r1/retry": () => ({ body: { ok: true } }),
    });
    const { default: Page } = await import("@/app/(app)/app/investigation/[caseId]/page");
    renderApp(<Page params={resolved({ caseId: "latest" })} />);
    await screen.findByText("Investigation 1");
    const ev = (seq: number, type: string, agent: string | null, message: string, payload = {}) => ({ id: seq, runId: "r1", seq, type, agent, message, payload, createdAt: new Date().toISOString() });
    await waitFor(() => expect(listeners.agent_event?.length).toBeGreaterThan(0));
    const { act } = await import("@testing-library/react");
    await act(async () => {
      for (const e of [ev(1, "workflow_started", null, "Investigation started"), ev(2, "agent_started", "ProfileAgent", "ProfileAgent started"), ev(3, "requirement_evaluated", "EligibilityInvestigator", "CSSS · Income → NEEDS_VERIFICATION", { status: "NEEDS_VERIFICATION" }), ev(4, "agent_failed", "StrategyAgent", "StrategyAgent failed: boom")])
        listeners.agent_event.forEach((f) => f({ data: JSON.stringify(e) } as MessageEvent));
      listeners.status.forEach((f) => f({ data: JSON.stringify({ status: "FAILED", failedNode: "strategy" }) } as MessageEvent));
    });
    const log = screen.getByRole("log");
    expect(within(log).getByText("Investigation started")).toBeInTheDocument();
    expect(within(log).getByText(/CSSS · Income/)).toBeInTheDocument();
    expect(within(log).getAllByText("Needs verification").length).toBeGreaterThan(0);
    expect(screen.getByRole("alert")).toHaveTextContent(/StrategyAgent failed/);
    await userEvent.click(screen.getByRole("button", { name: /retry from failed step/i }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST" && c.url === "/api/runs/r1/retry")).toBe(true));
  });
});

describe("document upload", () => {
  it("uploads a file and confirms extracted values", async () => {
    let docs: unknown[] = [];
    const doc = { id: "d1", filename: "income.pdf", mime: "application/pdf", size: 2048, docType: "income_certificate", classificationConfidence: 0.9, status: "NEEDS_CONFIRMATION", ocrMethod: "pdf-text", error: null, createdAt: new Date().toISOString(), textPreview: "x", fields: [{ id: "f1", field: "annual_family_income", label: "Income", value: "180000", confidence: 0.8, confirmed: false, confirmedValue: null }], mappings: [{ schemeId: "csss", ruleId: "income" }] };
    const { calls } = mockFetch({
      "/api/documents": () => ({ body: { documents: docs } }),
      "POST /api/documents": () => { docs = [doc]; return { body: { document: doc } }; },
      "/api/schemes": () => ({ body: { schemes: [{ id: "csss", name: "CSSS" }] } }),
      "POST /api/documents/d1/confirm": () => ({ body: { ok: true, changed: ["annual_family_income"], reassessment: { runId: "r2", affected: ["csss"], reason: "started" } } }),
    });
    const { default: Documents } = await import("@/app/(app)/app/documents/page");
    renderApp(<Documents />);
    expect(await screen.findByText(/No documents yet/i)).toBeInTheDocument();
    const input = screen.getByLabelText(/choose a document/i) as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["%PDF-1.4"], "income.pdf", { type: "application/pdf" })] } });
    expect(await screen.findByText("income.pdf")).toBeInTheDocument();
    expect(calls.some((c) => c.method === "POST" && c.url === "/api/documents")).toBe(true);
    expect((screen.getByLabelText(/annual family income/i) as HTMLInputElement).value).toBe("180000");
    await userEvent.click(screen.getByRole("button", { name: /confirm values/i }));
    expect(await screen.findByText(/Reassessing 1 affected scheme/i)).toBeInTheDocument();
    const body = JSON.parse(String(calls.find((c) => c.url.endsWith("/confirm"))!.body));
    expect(body.docType).toBe("income_certificate");
    expect(body.fields[0]).toEqual({ field: "annual_family_income", value: "180000" });
  });
});

describe("task completion", () => {
  it("completes a task and reports the triggered reassessment; blocked tasks cannot be completed", async () => {
    const { calls } = mockFetch({
      "/api/cases/latest": () => ({ body: { detail: { ...baseCase, tasks: [task({}), task({ id: "t2", dedupeKey: "upload:income_certificate", kind: "UPLOAD_DOCUMENT", title: "Upload your Income certificate", status: "BLOCKED", dependsOn: ["obtain:income_certificate"] })] } } }),
      "PATCH /api/tasks/t1": () => ({ body: { task: {}, reassessment: { runId: "r9", affected: ["csss"], reason: "started" } } }),
    });
    const { default: Plan } = await import("@/app/(app)/app/action-plan/page");
    renderApp(<Plan />);
    await userEvent.click(await screen.findByRole("button", { name: /Obtain your Income certificate/i }));
    expect(screen.getByText(/Shared evidence/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /mark complete/i }));
    expect(await screen.findByText(/Reassessing 1 affected scheme/i)).toBeInTheDocument();
    expect(JSON.parse(String(calls.find((c) => c.method === "PATCH")!.body))).toMatchObject({ status: "COMPLETED" });
    await userEvent.click(screen.getByRole("button", { name: /Upload your Income certificate/i }));
    expect(screen.getAllByRole("button", { name: /mark complete/i })).toHaveLength(1); // only the unblocked task offers completion
    expect(screen.getAllByText(/Blocked until dependencies/i).length).toBeGreaterThan(0);
  });
});
