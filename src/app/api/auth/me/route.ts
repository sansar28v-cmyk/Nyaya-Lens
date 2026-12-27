import { getSessionUser } from "@/lib/auth";
import { publicRoute } from "@/lib/http";
export const dynamic = "force-dynamic";
export const GET = publicRoute(async () => ({ user: await getSessionUser() }));
