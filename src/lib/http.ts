import "server-only";
import { ZodError } from "zod";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { getSessionUser, type SessionUser } from "./auth";

export class HttpError extends Error {
  constructor(public status: number, message: string, public extra?: Record<string, unknown>) { super(message); }
}

type Ctx<P> = { params: Promise<P> };

export function route<P extends Record<string, string> = Record<string, never>>(
  fn: (a: { req: Request; user: SessionUser; params: P }) => Promise<unknown>,
  opts: { auth?: true } = {},
) {
  void opts;
  return async (req: Request, ctx: Ctx<P>) => {
    try {
      const user = await getSessionUser();
      if (!user) throw new HttpError(401, "Not signed in");
      const params = (await ctx.params) as P;
      const out = await fn({ req, user, params });
      if (out instanceof Response) return out;
      return Response.json(out ?? { ok: true });
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export function publicRoute<P extends Record<string, string> = Record<string, never>>(
  fn: (a: { req: Request; params: P }) => Promise<unknown>,
) {
  return async (req: Request, ctx: Ctx<P>) => {
    try {
      const params = (await ctx.params) as P;
      const out = await fn({ req, params });
      if (out instanceof Response) return out;
      return Response.json(out ?? { ok: true });
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export function errorResponse(e: unknown) {
  if (e instanceof HttpError) return Response.json({ error: e.message, ...e.extra }, { status: e.status });
  if (e instanceof ZodError) return Response.json({ error: "Validation failed", issues: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, { status: 400 });
  console.error("[api] unhandled", e instanceof Error ? e.message : "unknown error");
  return Response.json({ error: "Something went wrong on the server." }, { status: 500 });
}

export async function audit(userId: string | null, action: string, entity?: string, entityId?: string, meta: Record<string, unknown> = {}) {
  try { await db.insert(auditLogs).values({ userId, action, entity, entityId, meta }); } catch { /* never block */ }
}

export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}
