import { route } from "@/lib/http";
import { getCaseDetail } from "@/lib/queries";
export const dynamic = "force-dynamic";
export const GET = route<{ id: string }>(async ({ user, params }) => ({ detail: await getCaseDetail(user.id, params.id) }));
