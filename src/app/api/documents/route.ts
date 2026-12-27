import { db } from "@/db";
import { documents } from "@/db/schema";
import { route, HttpError, audit } from "@/lib/http";
import { docsWithFields } from "@/lib/queries";
import { DOC_TYPES } from "@/lib/profile-fields";
import { MAX_BYTES, mapDocument, processDocument, saveFile, sniff } from "@/lib/documents";

export const dynamic = "force-dynamic";

export const GET = route(async ({ user }) => ({ documents: await docsWithFields(user.id) }));

export const POST = route(async ({ req, user }) => {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Choose a file to upload.");
  if (file.size === 0) throw new HttpError(400, "The file is empty.");
  if (file.size > MAX_BYTES) throw new HttpError(413, "File too large (max 5 MB).");
  const buf = Buffer.from(await file.arrayBuffer());
  const kind = sniff(buf);
  if (!kind) throw new HttpError(415, "Unsupported file type. Upload a PDF, PNG, JPEG or plain-text file.");
  const hint = String(form?.get("docType") ?? "");
  const filename = file.name.replace(/[^\w.\- ()]/g, "_").slice(0, 120) || "document";
  const storagePath = await saveFile(user.id, buf, filename);
  const mime = kind === "pdf" ? "application/pdf" : kind === "png" ? "image/png" : kind === "jpeg" ? "image/jpeg" : "text/plain";
  const [d] = await db.insert(documents).values({ userId: user.id, filename, mime, size: buf.length, storagePath, status: "PROCESSING" }).returning();
  const res = await processDocument(d.id, buf, filename, hint in DOC_TYPES ? hint : null);
  await mapDocument(d.id, res.type);
  await audit(user.id, "document_uploaded", "document", d.id, { type: res.type, status: res.status });
  return { document: (await docsWithFields(user.id, d.id))[0] };
});
