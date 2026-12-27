import { SchemeDetail } from "@/components/SchemeDetail";
export default async function SchemePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (<div className="mx-auto max-w-[1100px] px-5 py-14 md:px-8"><SchemeDetail id={id} back="/schemes" /></div>);
}
