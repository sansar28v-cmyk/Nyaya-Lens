import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { userProfiles, userConsents, cases, eligibilityEvaluations, tasks, documents, notifications, caseSchemes } from "@/db/schema";
import { route } from "@/lib/http";

export const dynamic = "force-dynamic";
export const GET = route(async ({ user }) => {
  const cs = await db.select().from(cases).where(eq(cases.userId, user.id));
  const ids = cs.map((c) => c.id);
  const data = {
    exportedAt: new Date().toISOString(), user: { id: user.id, name: user.name, email: user.email },
    profile: (await db.select().from(userProfiles).where(eq(userProfiles.userId, user.id)))[0] ?? null,
    consents: await db.select().from(userConsents).where(eq(userConsents.userId, user.id)),
    cases: cs,
    caseSchemes: ids.length ? await db.select().from(caseSchemes).where(inArray(caseSchemes.caseId, ids)) : [],
    evaluations: ids.length ? await db.select().from(eligibilityEvaluations).where(inArray(eligibilityEvaluations.caseId, ids)) : [],
    tasks: ids.length ? await db.select().from(tasks).where(inArray(tasks.caseId, ids)) : [],
    documents: (await db.select().from(documents).where(eq(documents.userId, user.id))).map((d) => ({ id: d.id, filename: d.filename, docType: d.docType, status: d.status, createdAt: d.createdAt })),
    notifications: await db.select().from(notifications).where(eq(notifications.userId, user.id)),
  };
  return new Response(JSON.stringify(data, null, 2), { headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="nyaya-lens-export.json"' } });
});
