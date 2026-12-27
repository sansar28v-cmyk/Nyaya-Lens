import { z } from "zod";
import { route, HttpError } from "@/lib/http";
import { resumeRun } from "@/lib/agents/engine";
import { ownRun } from "@/lib/queries";

export const POST = route<{ id: string }>(async ({ req, user, params }) => {
  await ownRun(user.id, params.id);
  const b = z.object({ answers: z.record(z.string(), z.unknown()).default({}), skip: z.boolean().default(false) }).parse(await req.json());
  try { await resumeRun(params.id, b.answers, b.skip); } catch (e) { throw new HttpError(409, e instanceof Error ? e.message : "Cannot resume"); }
  return { ok: true };
});
