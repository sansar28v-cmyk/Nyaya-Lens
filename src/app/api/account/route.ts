import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { route, audit } from "@/lib/http";

export const PATCH = route(async ({ req, user }) => {
  const b = z.object({ language: z.enum(["en", "ta"]).optional(), deletion: z.enum(["request", "cancel"]).optional() }).parse(await req.json());
  const patch: Partial<typeof users.$inferInsert> = {};
  if (b.language) patch.language = b.language;
  if (b.deletion) patch.deletionRequestedAt = b.deletion === "request" ? new Date() : null;
  if (Object.keys(patch).length) await db.update(users).set(patch).where(eq(users.id, user.id));
  if (b.deletion) await audit(user.id, `deletion_${b.deletion}`, "user", user.id);
  return { ok: true };
});
export const GET = route(async ({ user }) => {
  const [u] = await db.select().from(users).where(eq(users.id, user.id));
  return { deletionRequestedAt: u?.deletionRequestedAt ?? null, language: u?.language ?? "en", isDemo: u?.isDemo ?? false };
});
