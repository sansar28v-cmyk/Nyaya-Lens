import { eq } from "drizzle-orm";
import { db } from "@/db";
import { schemeSources } from "@/db/schema";
import { route, HttpError } from "@/lib/http";
import { checkSource } from "@/lib/source-check";

export const POST = route<{ id: string }>(async ({ params }) => {
  const srcs = await db.select().from(schemeSources).where(eq(schemeSources.schemeId, params.id));
  if (!srcs.length) throw new HttpError(404, "No sources for this scheme");
  const out = [];
  for (const s of srcs) {
    const r = await checkSource(s.url);
    await db.update(schemeSources).set({ lastCheckedAt: new Date(), httpStatus: r.httpStatus, reachable: r.ok, verificationStatus: r.status }).where(eq(schemeSources.id, s.id));
    out.push({ id: s.id, url: s.url, ...r });
  }
  return { results: out, note: "Reachability only. Scheme facts stay DEMO_UNVERIFIED until a human reviews them against the official page." };
});
