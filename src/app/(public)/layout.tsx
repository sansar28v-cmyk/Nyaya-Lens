import type { ReactNode } from "react";
import { PublicHeader, Footer } from "@/components/public";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (<><PublicHeader /><main id="main">{children}</main><Footer /></>);
}
