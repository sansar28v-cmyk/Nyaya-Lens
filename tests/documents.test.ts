import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { eligibilityEvaluations, tasks, userProfiles, agentRuns, documents } from "@/db/schema";
import { startRun, executeRun } from "@/lib/agents/engine";
import { samplePdf } from "@/lib/sample-docs";
import { makeUser, cleanup, getRun } from "./helpers";

const current: { user: { id: string; email: string; name: string; isDemo: boolean; language: string } | null } = { user: null };
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<typeof import("@/lib/auth")>()), getSessionUser: async () => current.user }));

const ids: string[] = [];
afterAll(async () => { for (const i of ids) await cleanup(i); });

async function waitDone(runId: string) {
  for (let i = 0; i < 200; i++) { const r = await getRun(runId); if (["COMPLETED", "FAILED"].includes(r.status)) return r; await new Promise((r) => setTimeout(r, 100)); }
  throw new Error("timeout");
}

let docs: typeof import("@/app/api/documents/route");
let confirm: typeof import("@/app/api/documents/[id]/confirm/route");
let taskRoute: typeof import("@/app/api/tasks/[id]/route");
beforeAll(async () => {
  docs = await import("@/app/api/documents/route");
  confirm = await import("@/app/api/documents/[id]/confirm/route");
  taskRoute = await import("@/app/api/tasks/[id]/route");
});

async function upload(buf: Buffer, name: string, type = "application/pdf") {
  const fd = new FormData();
  fd.append("file", new File([new Uint8Array(buf)], name, { type }));
  const res = await docs.POST(new Request("http://x/api/documents", { method: "POST", body: fd }), { params: Promise.resolve({}) } as never);
  return { res, body: await res.json() };
}

describe("documents → criteria → plan", () => {
  it("upload → extract → (profile untouched) → confirm → criteria flip → plan updates", async () => {
    const { user, caseId } = await makeUser("student", { annual_family_income: 150000 });
    ids.push(user.id);
    current.user = { id: user.id, email: user.email, name: user.name, isDemo: false, language: "en" };
    const run1 = await startRun({ caseId, userId: user.id, autostart: false });
    await executeRun(run1);
    const before = await db.select().from(eligibilityEvaluations).where(eq(eligibilityEvaluations.caseId, caseId));
    expect(before.find((e) => e.schemeId === "csss" && e.ruleId === "income")!.status).toBe("NEEDS_VERIFICATION");

    const pdf = (await samplePdf("student-income_certificate"))!;
    const { res, body } = await upload(pdf, "income.pdf");
    expect(res.status).toBe(200);
    const d = body.document;
    expect(d.docType).toBe("income_certificate");
    expect(d.status).toBe("NEEDS_CONFIRMATION");
    const f = d.fields.find((x: { field: string }) => x.field === "annual_family_income");
    expect(f.value).toBe("180000");
    expect(f.confirmed).toBe(false);
    // OCR values never silently change the profile
    const [p] = await db.select().from(userProfiles).where(eq(userProfiles.userId, user.id));
    expect(p.data.annual_family_income).toBe(150000);

    const cres = await confirm.POST(new Request("http://x", { method: "POST", body: JSON.stringify({ docType: "income_certificate", fields: [{ field: "annual_family_income", value: "180000" }] }) }), { params: Promise.resolve({ id: d.id }) } as never);
    const cb = await cres.json();
    expect(cres.status).toBe(200);
    expect(cb.reassessment.runId).toBeTruthy();
    expect(cb.reassessment.affected).toContain("csss");
    await waitDone(cb.reassessment.runId);
    const after = await db.select().from(eligibilityEvaluations).where(eq(eligibilityEvaluations.caseId, caseId));
    const inc = after.find((e) => e.schemeId === "csss" && e.ruleId === "income")!;
    expect(inc.status).toBe("MET");
    const [p2] = await db.select().from(userProfiles).where(eq(userProfiles.userId, user.id));
    expect(p2.data.annual_family_income).toBe(180000);
    expect(p2.fieldSources.annual_family_income).toBe(`document:${d.id}`);
    const t = await db.select().from(tasks).where(eq(tasks.caseId, caseId));
    expect(t.find((x) => x.dedupeKey === "upload:income_certificate")?.status).toBe("COMPLETED");
  });

  it("completing a task triggers reassessment and unblocks dependents", async () => {
    const { user, caseId } = await makeUser("student");
    ids.push(user.id);
    current.user = { id: user.id, email: user.email, name: user.name, isDemo: false, language: "en" };
    await executeRun(await startRun({ caseId, userId: user.id, autostart: false }));
    const all = await db.select().from(tasks).where(eq(tasks.caseId, caseId));
    const obtain = all.find((x) => x.dedupeKey === "obtain:income_certificate")!;
    const blocked = await taskRoute.PATCH(new Request("http://x", { method: "PATCH", body: JSON.stringify({ status: "COMPLETED" }) }), { params: Promise.resolve({ id: all.find((x) => x.dedupeKey === "upload:income_certificate")!.id }) } as never);
    expect(blocked.status).toBe(409);
    const res = await taskRoute.PATCH(new Request("http://x", { method: "PATCH", body: JSON.stringify({ status: "COMPLETED" }) }), { params: Promise.resolve({ id: obtain.id }) } as never);
    const body = await res.json();
    expect(body.reassessment.runId).toBeTruthy();
    await waitDone(body.reassessment.runId);
    const kinds = await db.select().from(agentRuns).where(eq(agentRuns.caseId, caseId));
    expect(kinds.some((r) => r.kind === "REASSESS" && r.trigger === "TASK_COMPLETED")).toBe(true);
    const up = (await db.select().from(tasks).where(eq(tasks.caseId, caseId))).find((x) => x.dedupeKey === "upload:income_certificate")!;
    expect(up.status).toBe("TODO");
  });

  it("rejects unsupported files and enforces per-user access", async () => {
    const { user } = await makeUser("student");
    ids.push(user.id);
    current.user = { id: user.id, email: user.email, name: user.name, isDemo: false, language: "en" };
    const bad = await upload(Buffer.from([0, 1, 2, 3, 0, 0]), "x.bin", "application/octet-stream");
    expect(bad.res.status).toBe(415);
    const good = await upload(Buffer.from("Income Certificate\nAnnual Family Income: Rs. 90000"), "i.txt", "text/plain");
    const other = await makeUser("farmer");
    ids.push(other.user.id);
    current.user = { id: other.user.id, email: other.user.email, name: "o", isDemo: false, language: "en" };
    const single = await import("@/app/api/documents/[id]/route");
    const r = await single.GET(new Request("http://x"), { params: Promise.resolve({ id: good.body.document.id }) } as never);
    expect(r.status).toBe(404);
    const del = await single.DELETE(new Request("http://x", { method: "DELETE" }), { params: Promise.resolve({ id: good.body.document.id }) } as never);
    expect(del.status).toBe(404);
    expect((await db.select().from(documents).where(eq(documents.id, good.body.document.id))).length).toBe(1);
  });

  it("farmer land record sample is classified and fields extracted", async () => {
    const { user } = await makeUser("farmer");
    ids.push(user.id);
    current.user = { id: user.id, email: user.email, name: "f", isDemo: false, language: "en" };
    const { body } = await upload((await samplePdf("farmer-land_record"))!, "land.pdf");
    expect(body.document.docType).toBe("land_record");
    expect(body.document.fields.map((f: { field: string; value: string }) => `${f.field}=${f.value}`)).toEqual(expect.arrayContaining(["land_wet_acres=1.5", "land_dry_acres=1.0"]));
  });
});
