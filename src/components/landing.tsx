"use client";
import { motion } from "motion/react";
import Link from "next/link";
import { Button, Card, Counter, EASE, Reveal, Badge } from "./ui";
import { HeroGraph, StageExplorer } from "./public";
import { ScrollHero } from "./ScrollHero";
import { useI18n } from "@/lib/i18n";

export function Landing({ counts }: { counts: { schemes: number; rules: number } }) {
  const { t } = useI18n();
  const loop = ["DISCOVER", "INVESTIGATE", "VERIFY", "PREPARE", "TRACK", "REASSESS"];
  return (
    <>
      <ScrollHero />
      <div className="relative z-[2] bg-ivory">
      <section className="mx-auto max-w-[1280px] px-5 pt-24 md:px-8" aria-labelledby="graph-h">
        <Reveal><p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">The investigation graph</p><h2 id="graph-h" className="display-2 mt-3 max-w-[18ch]">From one citizen to every requirement.</h2></Reveal>
        <Reveal delay={0.1}><div className="mt-10 rounded-[28px] border border-line bg-surface p-4 md:p-8"><HeroGraph /></div></Reveal>
      </section>

      <section className="mx-auto mt-24 grid max-w-[1280px] gap-10 px-5 md:px-8 lg:grid-cols-[1fr_1.2fr]">
        <Reveal><h2 className="display-2">The problem isn’t that help doesn’t exist.</h2></Reveal>
        <Reveal delay={0.1}><p className="prose-wide text-lg text-ink2">Schemes live on different portals, with eligibility written in dense language and evidence rules that differ from one to the next. People are left to guess which ones apply, which documents to gather, and in what order. A chatbot that answers questions doesn’t fix that. Someone has to actually investigate.</p></Reveal>
      </section>

      <section className="mt-24 bg-cream py-20">
        <div className="mx-auto max-w-[1280px] px-5 md:px-8">
          <Reveal><p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">The benefit-access gap</p><h2 className="display-2 mt-3 max-w-[20ch]">Closing it takes evidence, not guesses.</h2></Reveal>
          <div className="mt-10 grid gap-4 md:grid-cols-4">
            {[{ n: counts.schemes, l: "schemes in this build’s database" }, { n: counts.rules, l: "machine-readable eligibility rules" }, { n: 5, l: "criterion states, so unknown is never “no”" }, { n: 7, l: "agents, each with persisted events" }].map((c, i) => (
              <Reveal key={c.l} delay={i * 0.08}><Card className="p-6"><p className="font-display text-5xl font-extrabold tracking-tight"><Counter to={c.n} /></p><p className="mt-2 text-sm text-ink2">{c.l}</p></Card></Reveal>
            ))}
          </div>
          <p className="mt-4 text-xs text-ink2">These counts come live from this deployment’s database — they are not national statistics, and we do not present unsourced statistics.</p>
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-[1280px] px-5 md:px-8">
        <Reveal><h2 className="display-2 max-w-[16ch]">A loop that keeps working for you.</h2></Reveal>
        <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {loop.map((s, i) => (
            <Reveal key={s} delay={i * 0.06}><li className="h-full rounded-2xl border border-line bg-surface p-5"><span className="num text-xs font-bold text-accent">0{i + 1}</span><p className="mt-2 font-display font-extrabold tracking-tight">{s}</p></li></Reveal>
          ))}
        </ol>
      </section>

      <section className="mx-auto mt-24 max-w-[1280px] px-5 md:px-8" aria-labelledby="wf">
        <Reveal><p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">Interactive agent workflow</p><h2 id="wf" className="display-2 mt-3">Meet the agents.</h2></Reveal>
        <div className="mt-10"><StageExplorer /></div>
      </section>

      <section className="mx-auto mt-24 max-w-[1280px] px-5 md:px-8">
        <Reveal><h2 className="display-2 max-w-[18ch]">Built to be inspected.</h2></Reveal>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            ["Live investigation", "Watch each agent start, call tools, evaluate criteria and finish. Events are streamed straight from the database."],
            ["Evidence you confirm", "Values read from documents are shown to you first. Nothing changes your profile until you confirm it."],
            ["Re-plans on change", "Edit your profile, add a document or finish a task: only the affected schemes are re-assessed."],
            ["Shared-document priority", "If one income certificate moves three schemes forward, it becomes your top task, with the reason."],
            ["Critic that can say no", "A verification agent re-runs the rules and can send work back to the agent that made an unsupported claim."],
            ["Honest about gaps", "Unverified scheme data wears a badge. Unknown is unknown — never silently counted as ineligible."],
          ].map(([h, b], i) => (<Reveal key={h} delay={(i % 3) * 0.08}><Card className="h-full p-6"><h3 className="text-lg font-bold">{h}</h3><p className="mt-2 text-sm text-ink2">{b}</p></Card></Reveal>))}
        </div>
      </section>

      <section id="evidence" className="mt-24 bg-cream py-20">
        <div className="mx-auto grid max-w-[1280px] gap-10 px-5 md:px-8 lg:grid-cols-2">
          <Reveal>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">Evidence verification</p>
            <h2 className="display-2 mt-3">Every criterion lands in exactly one state.</h2>
            <p className="prose-wide mt-4 text-ink2">The overall result is derived from these states by code. A model’s opinion never changes it.</p>
          </Reveal>
          <Reveal delay={0.1}>
            <ul className="space-y-3">
              {[["MET", "green", "Satisfied, with evidence"], ["NEEDS_VERIFICATION", "orange", "Declared, but a confirmed document is still needed"], ["UNKNOWN", "amber", "We don’t have the data yet"], ["NOT_MET", "red", "Clearly not satisfied"], ["NOT_APPLICABLE", "neutral", "Doesn’t apply to your situation"]].map(([k, tone, d]) => (
                <li key={k} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4"><Badge tone={tone as "green"}>{k.replace("_", " ")}</Badge><span className="text-sm text-ink2">{d}</span></li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>


      <section className="mx-auto mt-24 max-w-[1280px] px-5 md:px-8">
        <span id="privacy" className="block scroll-mt-24" /><Reveal><h2 className="display-2 max-w-[16ch]">Privacy by default.</h2></Reveal>
        <ul className="mt-8 grid gap-4 md:grid-cols-4">
          {["No Aadhaar or bank numbers — ever.", "Sensitive fields are optional.", "Consent is recorded before any AI run.", "Fictional demo profiles for judges."].map((x, i) => (<Reveal key={x} delay={i * 0.06}><li className="h-full rounded-2xl border border-line bg-surface p-5 text-sm font-medium">{x}</li></Reveal>))}
        </ul>
      </section>

      <section className="mx-auto mt-24 max-w-[1280px] px-5 md:px-8">
        <Reveal>
          <div className="rounded-[32px] bg-ink px-8 py-14 text-ivory md:px-14">
            <h2 className="display-2 max-w-[18ch]">See what’s within your reach.</h2>
            <p className="mt-4 max-w-[52ch] text-[#DCD7CE]">Start with a fictional persona in demo mode, or create your own account.</p>
            <div className="mt-8 flex flex-wrap gap-3"><Button href="/signup" size="lg">{t("cta.explore")}</Button><Link href="/login?demo=1" className="inline-flex min-h-[52px] items-center rounded-full border border-[#5F5A54] px-7 font-semibold text-ivory hover:bg-[#2a2a2a]">{t("cta.demo")}</Link></div>
          </div>
        </Reveal>
      </section>
      </div>
    </>
  );
}
