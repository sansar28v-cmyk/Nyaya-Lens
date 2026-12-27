import { sql } from "drizzle-orm";
import { db } from "@/db";
import { schemes, schemeEligibilityRules } from "@/db/schema";
import { ensureSeed } from "@/lib/seed";
import { Landing } from "@/components/landing";

export const dynamic = "force-dynamic";

export default async function Home() {
  let counts = { schemes: 0, rules: 0 };
  try {
    await ensureSeed();
    const [a] = await db.select({ n: sql<number>`count(*)::int` }).from(schemes);
    const [b] = await db.select({ n: sql<number>`count(*)::int` }).from(schemeEligibilityRules);
    counts = { schemes: a.n, rules: b.n };
  } catch { /* landing still renders without live counts */ }
  return <Landing counts={counts} />;
}
