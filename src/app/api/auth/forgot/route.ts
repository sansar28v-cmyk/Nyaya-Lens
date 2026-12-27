import crypto from "node:crypto";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashToken, rateLimit } from "@/lib/auth";
import { publicRoute, HttpError, clientIp } from "@/lib/http";

export const POST = publicRoute(async ({ req }) => {
  if (!rateLimit(`forgot:${clientIp(req)}`, 5)) throw new HttpError(429, "Too many attempts. Try again in a minute.");
  const { email } = z.object({ email: z.string().trim().toLowerCase().email() }).parse(await req.json());
  const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (u && !u.isDemo) {
    const token = crypto.randomBytes(24).toString("hex");
    await db.update(users).set({ resetTokenHash: hashToken(token), resetExpiresAt: new Date(Date.now() + 30 * 60_000) }).where(eq(users.id, u.id));
    // DEV ONLY: no email provider is configured, so the reset link is written to the server console.
    console.log(`[DEV-ONLY PASSWORD RESET — no email provider configured] /forgot-password?token=${token}`);
  }
  return { ok: true, message: "If that email exists, a reset link has been issued. In this demo build the link is printed to the server console (no email provider configured)." };
});
