import fs from "node:fs/promises";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { route, HttpError } from "@/lib/http";
import { mapDocument, processDocument } from "@/lib/documents";

export const POST = route<{ id: string }>(async ({ user, params }) => {
  const [d] = await db.select().from(documents).where(and(eq(documents.id, params.id), eq(documents.userId, user.id))).limit(1);
  if (!d) throw new HttpError(404, "Document not found");
  const buf = await fs.readFile(d.storagePath).catch(() => null);
  if (!buf) throw new HttpError(410, "File missing from storage");
  await db.update(documents).set({ status: "PROCESSING" }).where(eq(documents.id, d.id));
  const res = await processDocument(d.id, buf, d.filename, null);
  await mapDocument(d.id, res.type);
  return { ok: true, status: res.status, docType: res.type };
});
