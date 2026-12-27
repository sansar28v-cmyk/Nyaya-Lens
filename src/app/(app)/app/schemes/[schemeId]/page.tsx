"use client";
import { use } from "react";
import { SchemeDetail } from "@/components/SchemeDetail";
export default function Page({ params }: { params: Promise<{ schemeId: string }> }) {
  const { schemeId } = use(params);
  return <SchemeDetail id={schemeId} back="/app/discover" assessed />;
}
