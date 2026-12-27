import { createSession, rateLimit } from "@/lib/auth";
import { ensureDemoUser } from "@/lib/seed";
import { publicRoute, HttpError, clientIp } from "@/lib/http";

// Demo mode: logs into the seeded demo account through the real backend + database. If the DB is down this fails honestly.
export const POST = publicRoute(async ({ req }) => {
  if (!rateLimit(`demo:${clientIp(req)}`, 20)) throw new HttpError(429, "Too many attempts.");
  let u;
  try { u = await ensureDemoUser(); } catch { throw new HttpError(503, "The backend or database is unavailable, so demo mode cannot start."); }
  await createSession(u.id);
  return { user: { id: u.id, name: u.name, email: u.email, isDemo: true } };
});
