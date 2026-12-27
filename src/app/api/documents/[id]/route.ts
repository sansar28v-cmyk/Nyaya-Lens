import fs from "node:fs/promises";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents, userProfiles } from "@/db/schema";
import { route, HttpError, audit } from "@/lib/http";
import { triggerReassessment } from "@/lib/agents/reassess";
import { docsWithFields } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const GET = route<{ id: string }>(async ({ user, params }) => {
  const d = (await docsWithFields(user.id, params.id))[0];
  if (!d) throw new HttpError(404, "Document not found");
  return { document: d };
});

export const DELETE = route<{ id: string }>(async ({ user, params }) => {
  const [d] = await db.select().from(documents).where(and(eq(documents.id, params.id), eq(documents.userId, user.id))).limit(1);
  if (!d) throw new HttpError(404, "Document not found");
  await fs.unlink(d.storagePath).catch(() => undefined);
  await db.delete(documents).where(eq(documents.id, d.id));
  const [p] = await db.select().from(userProfiles).where(eq(userProfiles.userId, user.id)).limit(1);
  const changed: string[] = [];
  if (p) {
    const src = { ...p.fieldSources };
    for (const [k, v] of Object.entries(src)) if (v === `document:${d.id}`) { src[k] = "self_declared"; changed.push(k); }
    await db.update(userProfiles).set({ fieldSources: src }).where(eq(userProfiles.userId, user.id));
  }
  await audit(user.id, "document_deleted", "document", d.id);
  const reassessment = d.status === "CONFIRMED" ? await triggerReassessment(user.id, "DOCUMENT_REMOVED", { docType: d.docType, changedFields: changed }) : null;
  return { ok: true, reassessment };
});
