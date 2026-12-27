import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents, extractedDocumentFields, userProfiles } from "@/db/schema";
import { route, HttpError, audit } from "@/lib/http";
import { coerce, DOC_TYPES, FIELD_MAP } from "@/lib/profile-fields";
import { mapDocument } from "@/lib/documents";
import { triggerReassessment } from "@/lib/agents/reassess";

const Body = z.object({ docType: z.string().refine((t) => t in DOC_TYPES, "Unknown document type"), fields: z.array(z.object({ field: z.string(), value: z.union([z.string(), z.number(), z.boolean()]) })).max(20) });

// The ONLY path through which extracted values reach the profile — after explicit user confirmation.
export const POST = route<{ id: string }>(async ({ req, user, params }) => {
  const b = Body.parse(await req.json());
  const [d] = await db.select().from(documents).where(and(eq(documents.id, params.id), eq(documents.userId, user.id))).limit(1);
  if (!d) throw new HttpError(404, "Document not found");
  if (d.status === "FAILED") throw new HttpError(409, "This document could not be processed. Re-upload it or reprocess.");
  const [p] = await db.select().from(userProfiles).where(eq(userProfiles.userId, user.id)).limit(1);
  const data = { ...(p?.data ?? {}) } as Record<string, unknown>;
  const sources = { ...(p?.fieldSources ?? {}) };
  const changed: string[] = [];
  const existing = await db.select().from(extractedDocumentFields).where(eq(extractedDocumentFields.documentId, d.id));
  for (const f of b.fields) {
    if (!FIELD_MAP[f.field]) continue;
    const v = coerce(f.field, f.value);
    if (v === undefined) continue;
    const row = existing.find((e) => e.field === f.field);
    if (row) await db.update(extractedDocumentFields).set({ confirmed: true, confirmedValue: String(v), confirmedAt: new Date() }).where(eq(extractedDocumentFields.id, row.id));
    else await db.insert(extractedDocumentFields).values({ documentId: d.id, field: f.field, label: FIELD_MAP[f.field].label, value: null, confidence: 0, confirmed: true, confirmedValue: String(v), confirmedAt: new Date() });
    if (data[f.field] !== v) changed.push(f.field);
    data[f.field] = v; sources[f.field] = `document:${d.id}`;
  }
  await db.update(userProfiles).set({ data, fieldSources: sources, updatedAt: new Date() }).where(eq(userProfiles.userId, user.id));
  await db.update(documents).set({ status: "CONFIRMED", docType: b.docType, error: null }).where(eq(documents.id, d.id));
  await mapDocument(d.id, b.docType);
  await audit(user.id, "document_confirmed", "document", d.id, { type: b.docType, fields: b.fields.map((f) => f.field) });
  const reassessment = await triggerReassessment(user.id, "DOCUMENT_CONFIRMED", { docType: b.docType, changedFields: changed });
  return { ok: true, changed, reassessment };
});
