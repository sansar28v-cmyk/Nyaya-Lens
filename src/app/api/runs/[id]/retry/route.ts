import { route, HttpError } from "@/lib/http";
import { retryRun } from "@/lib/agents/engine";
import { ownRun } from "@/lib/queries";

export const POST = route<{ id: string }>(async ({ user, params }) => {
  await ownRun(user.id, params.id);
  try { await retryRun(params.id); } catch (e) { throw new HttpError(409, e instanceof Error ? e.message : "Cannot retry"); }
  return { ok: true };
});
