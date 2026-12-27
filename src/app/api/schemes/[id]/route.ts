import { publicRoute } from "@/lib/http";
import { ensureSeed } from "@/lib/seed";
import { getSchemeFull } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const GET = publicRoute<{ id: string }>(async ({ params }) => { await ensureSeed(); return getSchemeFull(params.id); });
