import "dotenv/config";
import { ensureSeed, ensureDemoUser } from "../src/lib/seed";
(async () => { await ensureSeed(); const u = await ensureDemoUser(); console.log("Seeded schemes + demo user", u.email); process.exit(0); })().catch((e) => { console.error(e); process.exit(1); });
