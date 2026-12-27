import "server-only";
import { redirect } from "next/navigation";
import { getSessionUser } from "./auth";

export async function requireUser(next = "/dashboard") {
  const u = await getSessionUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}
