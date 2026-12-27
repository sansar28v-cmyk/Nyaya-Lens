import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { route } from "@/lib/http";

export const dynamic = "force-dynamic";
export const GET = route(async ({ user }) => ({ notifications: await db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(100) }));
export const PATCH = route(async ({ req, user }) => {
  const b = z.object({ id: z.string().uuid().optional() }).parse(await req.json().catch(() => ({})));
  await db.update(notifications).set({ read: true }).where(b.id ? and(eq(notifications.userId, user.id), eq(notifications.id, b.id)) : eq(notifications.userId, user.id));
  return { ok: true };
});
