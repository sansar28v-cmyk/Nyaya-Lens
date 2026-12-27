import fs from "node:fs/promises";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  const [d] = await db.select().from(documents).where(and(eq(documents.id, id), eq(documents.userId, user.id))).limit(1);
  if (!d) return Response.json({ error: "Document not found" }, { status: 404 });
  const buf = await fs.readFile(d.storagePath).catch(() => null);
  if (!buf) return Response.json({ error: "File missing from storage" }, { status: 410 });
  return new Response(new Uint8Array(buf), { headers: { "content-type": d.mime, "content-disposition": `inline; filename="${encodeURIComponent(d.filename)}"`, "x-content-type-options": "nosniff", "cache-control": "private, no-store" } });
}
