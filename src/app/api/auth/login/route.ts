import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, verifyPassword, rateLimit } from "@/lib/auth";
import { publicRoute, HttpError, audit, clientIp } from "@/lib/http";

const Body = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(200) });

export const POST = publicRoute(async ({ req }) => {
  if (!rateLimit(`login:${clientIp(req)}`, 10)) throw new HttpError(429, "Too many attempts. Try again in a minute.");
  const b = Body.parse(await req.json());
  const [u] = await db.select().from(users).where(eq(users.email, b.email)).limit(1);
  if (!u || !verifyPassword(b.password, u.passwordHash)) throw new HttpError(401, "Incorrect email or password.");
  await createSession(u.id);
  await audit(u.id, "login", "user", u.id);
  return { user: { id: u.id, name: u.name, email: u.email } };
});
