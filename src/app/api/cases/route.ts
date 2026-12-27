import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cases, caseSchemes, agentRuns, userProfiles } from "@/db/schema";
import { route, HttpError, audit } from "@/lib/http";
import { ensureSeed } from "@/lib/seed";
import { hasConsent } from "@/lib/agents/reassess";
import { startRun } from "@/lib/agents/engine";

export const dynamic = "force-dynamic";

export const GET = route(async ({ user }) => {
  const rows = await db.select().from(cases).where(eq(cases.userId, user.id)).orderBy(desc(cases.createdAt));
  const out = [];
  for (const c of rows) {
    const cs = await db.select().from(caseSchemes).where(eq(caseSchemes.caseId, c.id));
    const [run] = await db.select().from(agentRuns).where(eq(agentRuns.caseId, c.id)).orderBy(desc(agentRuns.createdAt)).limit(1);
    out.push({ ...c, schemeCount: cs.length, eligible: cs.filter((x) => x.overallStatus === "ELIGIBLE" || x.overallStatus === "LIKELY_ELIGIBLE").length, latestRun: run ? { id: run.id, status: run.status, kind: run.kind, mode: run.mode } : null });
  }
  return { cases: out };
});

export const POST = route(async ({ req, user }) => {
  const b = z.object({ title: z.string().trim().max(120).optional() }).parse(await req.json().catch(() => ({})));
  await ensureSeed();
  if (!(await hasConsent(user.id))) throw new HttpError(403, "Consent for AI-assisted processing is required before an investigation can run.", { code: "consent_required" });
  const [p] = await db.select().from(userProfiles).where(eq(userProfiles.userId, user.id)).limit(1);
  if (!p?.onboardingComplete) throw new HttpError(409, "Complete onboarding first.", { code: "onboarding_required" });
  const [c] = await db.insert(cases).values({ userId: user.id, title: b.title || `Investigation ${new Date().toLocaleDateString("en-IN")}` }).returning();
  const runId = await startRun({ caseId: c.id, userId: user.id, trigger: "USER_STARTED" });
  await audit(user.id, "case_created", "case", c.id);
  return { caseId: c.id, runId };
});
