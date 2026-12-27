import { StageExplorer } from "@/components/public";
import { Button } from "@/components/ui";

export const metadata = { title: "How it works — NYAYA-LENS" };

export default function HowItWorks() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 py-16 md:px-8">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-accent">How it works</p>
      <h1 className="display-2 max-w-[18ch]">An investigation, not a chat.</h1>
      <p className="prose-wide mt-5 text-lg text-ink2">Seven stages, each owned by an agent. Every step it takes is recorded as an event you can read. Choose a stage to see what the agent does, what goes in, what comes out, and what triggers the next agent.</p>
      <div className="mt-12"><StageExplorer /></div>
      <div className="mt-14 rounded-[24px] border border-line bg-cream p-8">
        <h2 className="text-2xl font-extrabold">The rule that matters most</h2>
        <p className="prose-wide mt-2 text-ink2">Language models may extract, explain and ask follow-up questions. They never decide eligibility. Eligibility comes from a deterministic rule engine, and “unknown” is never treated as “ineligible”.</p>
        <div className="mt-6"><Button href="/signup">Start an investigation</Button></div>
      </div>
    </div>
  );
}
