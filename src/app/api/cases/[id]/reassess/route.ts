import { route } from "@/lib/http";
import { triggerReassessment } from "@/lib/agents/reassess";
export const POST = route<{ id: string }>(async ({ user, params }) => triggerReassessment(user.id, "MANUAL", { caseId: params.id, all: true }));
