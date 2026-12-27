import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, hashToken, rateLimit } from "@/lib/auth";
import { publicRoute, HttpError, clientIp } from "@/lib/http";

export const POST = publicRoute(async ({ req }) => {
  if (!rateLimit(`reset:${clientIp(req)}`, 8)) throw new HttpError(429, "Too many attempts.");
  const b = z.object({ token: z.string().min(10), password: z.string().min(8).max(200) }).parse(await req.json());
  const [u] = await db.select().from(users).where(eq(users.resetTokenHash, hashToken(b.token))).limit(1);
  if (!u || !u.resetExpiresAt || u.resetExpiresAt < new Date()) throw new HttpError(400, "This reset link is invalid or has expired.");
  await db.update(users).set({ passwordHash: hashPassword(b.password), resetTokenHash: null, resetExpiresAt: null }).where(eq(users.id, u.id));
  return { ok: true };
});
