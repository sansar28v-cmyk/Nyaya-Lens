"use client";
import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

const FAQ = [
  ["What does “Needs verification” mean?", "You declared a value that satisfies the rule, but the scheme requires a document. Upload it and confirm the extracted values to turn the criterion green."],
  ["Why is something “Unknown”?", "We don’t have the information. Unknown is never treated as ineligible — add the detail in your profile or answer the agent’s question."],
  ["Does AI decide whether I’m eligible?", "No. A deterministic rule engine decides every criterion. AI, when connected, only helps explain and summarise."],
  ["Why can’t I tick a task?", "It’s blocked until the steps it depends on are completed. The task card lists its dependencies."],
  ["Can it read photos of documents?", "Not yet: image OCR is unavailable in this build. Upload a text-based PDF, or enter the values yourself and confirm."],
];
export default function Help() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader eyebrow={t("nav.help")} title={t("help.title")} />
      <Card className="p-6"><h2 className="text-lg font-extrabold">Try the demo in 6 steps</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-ink2">
          <li>In <Link className="font-semibold text-accent" href="/onboarding">onboarding</Link>, load a fictional persona and give consent.</li>
          <li>On the <Link className="font-semibold text-accent" href="/dashboard">dashboard</Link>, start an investigation and watch the live events.</li>
          <li>Open <Link className="font-semibold text-accent" href="/app/documents">Documents</Link>, download a sample PDF and upload it.</li>
          <li>Review the extracted values and press Confirm.</li>
          <li>Watch the affected criteria turn green and the plan update.</li>
          <li>Edit your <Link className="font-semibold text-accent" href="/app/profile">profile</Link> or complete a task to trigger another reassessment.</li>
        </ol>
      </Card>
      <ul className="mt-6 space-y-3">{FAQ.map(([q, a]) => <Card as="li" key={q} className="p-5"><h3 className="font-bold">{q}</h3><p className="mt-1 text-sm text-ink2">{a}</p></Card>)}</ul>
      <p className="mt-6 text-sm text-ink2">Learn more: <Link className="font-semibold text-accent" href="/how-it-works">How it works</Link> · <Link className="font-semibold text-accent" href="/schemes">All schemes</Link></p>
    </>
  );
}
