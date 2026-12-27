import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { userProfiles } from "@/db/schema";
import { route } from "@/lib/http";
import { PERSONAS } from "@/lib/seed-data";

// Loads a FICTIONAL demo persona into the signed-in user's profile (still requires the user to review + consent).
export const POST = route(async ({ req, user }) => {
  const b = z.object({ persona: z.enum(["student", "farmer", "household"]) }).parse(await req.json());
  const p = PERSONAS[b.persona];
  const sources = Object.fromEntries(Object.keys(p.profile).map((k) => [k, "self_declared"]));
  await db.insert(userProfiles).values({ userId: user.id }).onConflictDoNothing();
  await db.update(userProfiles).set({ data: p.profile as unknown as Record<string, unknown>, fieldSources: sources, personaLabel: `Fictional demo profile: ${p.label}`, onboardingComplete: false, onboardingStep: 5, updatedAt: new Date() }).where(eq(userProfiles.userId, user.id));
  return { ok: true, label: p.label, sampleDocs: p.docs.map((d) => `${b.persona}-${d}`) };
});
