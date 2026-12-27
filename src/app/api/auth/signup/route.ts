import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, userProfiles } from "@/db/schema";
import { createSession, hashPassword, rateLimit } from "@/lib/auth";
import { publicRoute, HttpError, audit, clientIp } from "@/lib/http";

const Body = z.object({ name: z.string().trim().min(1).max(80), email: z.string().trim().toLowerCase().email().max(200), password: z.string().min(8).max(200) });

export const POST = publicRoute(async ({ req }) => {
  if (!rateLimit(`signup:${clientIp(req)}`, 8)) throw new HttpError(429, "Too many attempts. Try again in a minute.");
  const b = Body.parse(await req.json());
  const [ex] = await db.select({ id: users.id }).from(users).where(eq(users.email, b.email)).limit(1);
  if (ex) throw new HttpError(409, "An account with this email already exists.");
  const [u] = await db.insert(users).values({ email: b.email, name: b.name, passwordHash: hashPassword(b.password) }).returning();
  await db.insert(userProfiles).values({ userId: u.id });
  await createSession(u.id);
  await audit(u.id, "signup", "user", u.id);
  return { user: { id: u.id, name: u.name, email: u.email } };
});
