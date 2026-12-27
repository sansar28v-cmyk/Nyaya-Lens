import { samplePdf } from "@/lib/sample-docs";

export async function GET(_req: Request, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  const buf = await samplePdf(key);
  if (!buf) return Response.json({ error: "Unknown sample" }, { status: 404 });
  return new Response(new Uint8Array(buf), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="sample-${key}.pdf"` } });
}
