import { and, desc, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { schemes, cases, caseSchemes } from "@/db/schema";
import { route } from "@/lib/http";
import { getProvider } from "@/lib/llm";

export const dynamic = "force-dynamic";
const STOP = new Set(["i", "am", "a", "an", "the", "for", "in", "of", "and", "to", "my", "me", "is", "are", "need", "want", "help", "with", "scheme", "schemes", "get", "any"]);
const Interp = z.object({ keywords: z.array(z.string()).max(8).default([]), category: z.enum(["EDUCATION", "AGRICULTURE", "HEALTH", "WOMEN", "LIVELIHOOD"]).nullable().default(null) });

export const GET = route(async ({ req, user }) => {
  const u = new URL(req.url);
  const q = (u.searchParams.get("q") ?? "").trim().slice(0, 200);
  let category = u.searchParams.get("category");
  const level = u.searchParams.get("level");
  let keywords = q.toLowerCase().split(/[^a-z0-9\u0B80-\u0BFF]+/).filter((w) => w.length > 2 && !STOP.has(w)).slice(0, 6);
  let mode = "keyword";
  const provider = getProvider();
  if (q && provider) {
    try {
      const r = await provider.generateJSON(`Extract search filters from a citizen's description of their situation. keywords = up to 6 lowercase English topic words (e.g. farmer, scholarship, health, girl, student). category = one of EDUCATION, AGRICULTURE, HEALTH, WOMEN, LIVELIHOOD or null. Text: """${q}"""`, Interp, "You only extract search filters. You never decide eligibility.");
      keywords = r.keywords.map((k) => k.toLowerCase()); category = category || r.category; mode = `ai:${provider.name}`;
    } catch { mode = "keyword (AI unavailable)"; }
  }
  const conds = [eq(schemes.status, "ACTIVE")];
  if (category) conds.push(eq(schemes.category, category));
  if (level) conds.push(eq(schemes.level, level));
  if (keywords.length) conds.push(or(...keywords.flatMap((k) => { const l = `%${k}%`; return [ilike(schemes.name, l), ilike(schemes.summary, l), ilike(schemes.keywords, l)]; }))!);
  const rows = await db.select().from(schemes).where(and(...conds));
  const [c] = await db.select().from(cases).where(eq(cases.userId, user.id)).orderBy(desc(cases.createdAt)).limit(1);
  const cs = c ? await db.select().from(caseSchemes).where(eq(caseSchemes.caseId, c.id)) : [];
  return {
    mode, keywords, category,
    results: rows.map((s) => ({ ...s, assessment: cs.find((x) => x.schemeId === s.id) ? { overall: cs.find((x) => x.schemeId === s.id)!.overallStatus, readiness: cs.find((x) => x.schemeId === s.id)!.readiness } : null })),
  };
});
