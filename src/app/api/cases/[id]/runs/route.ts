import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { cases } from "@/db/schema";
import { route, HttpError } from "@/lib/http";
import { hasConsent } from "@/lib/agents/reassess";
import { startRun } from "@/lib/agents/engine";

export const POST = route<{ id: string }>(async ({ user, params }) => {
  const [c] = await db.select().from(cases).where(and(eq(cases.id, params.id), eq(cases.userId, user.id))).limit(1);
  if (!c) throw new HttpError(404, "Case not found");
  if (!(await hasConsent(user.id))) throw new HttpError(403, "Consent required", { code: "consent_required" });
  return { runId: await startRun({ caseId: c.id, userId: user.id, trigger: "USER_RERUN" }) };
});
