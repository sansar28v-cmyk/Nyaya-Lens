import { z } from "zod";
import { db } from "@/db";
import { userConsents } from "@/db/schema";
import { route, audit } from "@/lib/http";

export const POST = route(async ({ req, user }) => {
  const b = z.object({ purpose: z.enum(["ai_processing", "document_processing"]), granted: z.boolean() }).parse(await req.json());
  await db.insert(userConsents).values({ userId: user.id, purpose: b.purpose, granted: b.granted });
  await audit(user.id, b.granted ? "consent_granted" : "consent_revoked", "consent", b.purpose);
  return { ok: true };
});
