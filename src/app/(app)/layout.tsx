import type { ReactNode } from "react";
import { requireUser } from "@/lib/server-auth";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";
export default async function AppLayout({ children }: { children: ReactNode }) {
  const u = await requireUser();
  return <AppShell user={{ name: u.name, email: u.email, isDemo: u.isDemo }}>{children}</AppShell>;
}
