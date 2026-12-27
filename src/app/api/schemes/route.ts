import { and, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { schemes } from "@/db/schema";
import { publicRoute } from "@/lib/http";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

export const GET = publicRoute(async ({ req }) => {
  await ensureSeed();
  const u = new URL(req.url);
  const q = (u.searchParams.get("q") ?? "").trim().slice(0, 100);
  const category = u.searchParams.get("category");
  const level = u.searchParams.get("level");
  const conds = [eq(schemes.status, "ACTIVE")];
  if (category) conds.push(eq(schemes.category, category));
  if (level) conds.push(eq(schemes.level, level));
  if (q) for (const w of q.split(/\s+/).filter(Boolean).slice(0, 5)) {
    const like = `%${w.replace(/[%_]/g, "")}%`;
    conds.push(or(ilike(schemes.name, like), ilike(schemes.summary, like), ilike(schemes.keywords, like), ilike(schemes.department, like))!);
  }
  const rows = await db.select().from(schemes).where(and(...conds)).orderBy(sql`${schemes.name}`);
  return { schemes: rows };
});
