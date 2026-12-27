import { requireUser } from "@/lib/server-auth";
import { Onboarding } from "@/components/Onboarding";

export const dynamic = "force-dynamic";
export default async function Page() { await requireUser("/onboarding"); return <Onboarding />; }
