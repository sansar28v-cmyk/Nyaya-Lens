"use client";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { Badge, Button, Card, ErrorState, LoadingBlock, Disclaimer, Toast, useToast, EASE } from "./ui";
import { FieldInput } from "./FieldInput";
import { FIELDS, DOC_TYPES, visible, coerce, fieldLabel } from "@/lib/profile-fields";
import { useI18n, type Key } from "@/lib/i18n";
import { motion } from "motion/react";
import { Logo } from "./Logo";

interface ProfileRes { profile: { data: Record<string, unknown>; onboardingStep: number; onboardingComplete: boolean; personaLabel: string | null }; consents: Record<string, boolean> }
const STEP_KEYS: Key[] = ["onb.s1", "onb.s2", "onb.s3", "onb.s4", "onb.s5"];

export function Onboarding() {
  const { t, lang } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const q = useQuery({ queryKey: ["profile"], queryFn: () => api<ProfileRes>("/api/profile"), staleTime: 0, refetchOnMount: "always" });
  const [step, setStep] = useState(1);
  const [data, setData] = useState<Record<string, unknown>>({});
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [busy, setBusy] = useState(false);
  const hydrated = useRef(false);
  const dirty = useRef(false);
  const persona = q.data?.profile.personaLabel;

  useEffect(() => {
    if (q.data && !hydrated.current) { hydrated.current = true; setData(q.data.profile.data); setStep(Math.min(5, Math.max(1, q.data.profile.onboardingStep))); setConsent(!!q.data.consents.ai_processing); }
  }, [q.data]);

  // autosave (debounced)
  useEffect(() => {
    if (!hydrated.current || !dirty.current) return;
    setSaved("saving");
    const h = setTimeout(async () => {
      try { await api("/api/profile", { method: "PUT", json: { data, step } }); setSaved("saved"); dirty.current = false; } catch { setSaved("error"); }
    }, 700);
    return () => clearTimeout(h);
  }, [data, step]);

  const set = (k: string, v: unknown) => { dirty.current = true; setData((d) => ({ ...d, [k]: v })); };

  function validate(s: number) {
    const e: Record<string, string> = {};
    for (const f of FIELDS.filter((x) => x.step === s && visible(x, data))) {
      const raw = data[f.key];
      if (f.type === "number" && raw !== undefined && raw !== "") {
        const n = coerce(f.key, raw);
        if (typeof n !== "number") e[f.key] = "Enter a number";
        else if (f.min !== undefined && n < f.min) e[f.key] = `Must be at least ${f.min}`;
        else if (f.max !== undefined && n > f.max) e[f.key] = `Must be at most ${f.max}`;
      }
    }
    setErrs(e); return Object.keys(e).length === 0;
  }
  const next = () => { if (validate(step)) { dirty.current = true; setStep(step + 1); window.scrollTo({ top: 0 }); } };
  async function loadPersona(p: string) {
    try { await api("/api/demo/persona", { method: "POST", json: { persona: p } }); hydrated.current = false; await q.refetch(); toast.show("Loaded a fictional demo persona — review each step."); } catch (e) { toast.show(e instanceof Error ? e.message : "Failed"); }
  }
  async function finish() {
    if (!consent) { setErrs({ consent: "Consent is required before an investigation can run." }); return; }
    setBusy(true);
    try {
      await api("/api/profile", { method: "PUT", json: { data, step: 5 } });
      await api("/api/consent", { method: "POST", json: { purpose: "ai_processing", granted: true } });
      await api("/api/profile", { method: "PUT", json: { data: {}, complete: true } });
      router.push("/dashboard"); router.refresh();
    } catch (e) { toast.show(e instanceof Error ? e.message : "Failed"); setBusy(false); }
  }

  if (q.isLoading) return <div className="mx-auto max-w-2xl p-8"><LoadingBlock /></div>;
  if (q.isError) return <div className="mx-auto max-w-2xl p-8"><ErrorState error={q.error} onRetry={() => q.refetch()} /></div>;
  const held = (Array.isArray(data.documents_held) ? data.documents_held : []) as string[];

  return (
    <div className="min-h-screen bg-ivory">
      <header className="border-b border-line"><div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5"><Logo /><span className="text-xs text-ink2" aria-live="polite">{saved === "saving" ? "Saving…" : saved === "saved" ? `✓ ${t("onb.saved")}` : saved === "error" ? "Autosave failed — will retry on next edit" : ""}</span></div></header>
      <main id="main" className="mx-auto max-w-3xl px-5 py-10">
        <h1 className="display-2 !text-4xl md:!text-5xl">{t("onb.title")}</h1>
        {persona && <p className="mt-3"><Badge tone="amber">{t("badge.fictional")}</Badge> <span className="text-sm text-ink2">{persona.replace("Fictional demo profile: ", "")}</span></p>}
        <ol className="mt-8 flex gap-2" aria-label="Progress">
          {STEP_KEYS.map((k, i) => (
            <li key={k} className="flex-1" aria-current={step === i + 1 ? "step" : undefined}>
              <div className={`h-1.5 rounded-full transition-colors duration-500 ${i + 1 <= step ? "bg-accent" : "bg-warm"}`} />
              <p className={`mt-2 hidden text-xs sm:block ${i + 1 === step ? "font-semibold" : "text-ink2"}`}>{i + 1}. {t(k)}</p>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-sm font-semibold sm:hidden">{step}/5 · {t(STEP_KEYS[step - 1])}</p>

        {step === 1 && (
          <Card className="mt-6 p-5">
            <p className="text-sm font-semibold">{t("onb.persona")}</p>
            <p className="mt-1 text-xs text-ink2">For judges and demos. Replaces the answers below with a fictional profile.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => loadPersona("student")}>First-generation student</Button>
              <Button variant="secondary" size="sm" onClick={() => loadPersona("farmer")}>Small farmer</Button>
              <Button variant="secondary" size="sm" onClick={() => loadPersona("household")}>Low-income household</Button>
            </div>
          </Card>
        )}

        <motion.div key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, ease: EASE }}>
          <Card className="mt-6 p-6 md:p-8">
            <h2 className="text-2xl font-extrabold">{t(STEP_KEYS[step - 1])}</h2>
            {step < 5 && <p className="mt-1 text-sm text-ink2">{t("onb.optional")}</p>}
            {step <= 3 && <div className="mt-6 grid gap-5 md:grid-cols-2">{FIELDS.filter((f) => f.step === step && visible(f, data)).map((f) => <FieldInput key={f.key} def={f} value={data[f.key]} onChange={(v) => set(f.key, v)} error={errs[f.key]} />)}</div>}
            {step === 4 && (
              <div className="mt-6 space-y-6">
                <fieldset><legend className="mb-3 text-sm font-semibold">{t("onb.docsHeld")}</legend>
                  <div className="grid gap-2 sm:grid-cols-2">{Object.entries(DOC_TYPES).map(([k, d]) => (
                    <label key={k} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm has-[:checked]:border-accent has-[:checked]:bg-[#FBE3DA]/40">
                      <input type="checkbox" className="h-4 w-4 accent-[#E45D32]" checked={held.includes(k)} onChange={(e) => set("documents_held", e.target.checked ? [...held, k] : held.filter((x) => x !== k))} />{lang === "ta" ? d.labelTa : d.label}
                    </label>))}</div>
                  <p className="mt-2 text-xs text-ink2">Saying you hold a document does not count as evidence — you’ll upload and confirm it later.</p>
                </fieldset>
                {FIELDS.filter((f) => f.step === 4).map((f) => <FieldInput key={f.key} def={f} value={data[f.key]} onChange={(v) => set(f.key, v)} />)}
              </div>
            )}
            {step === 5 && (
              <div className="mt-6 space-y-6">
                <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  {FIELDS.filter((f) => data[f.key] !== undefined && data[f.key] !== "" && visible(f, data)).map((f) => (
                    <div key={f.key} className="flex justify-between gap-3 border-b border-line py-1.5"><dt className="text-ink2">{fieldLabel(f.key, lang)}</dt><dd className="num font-semibold">{String(f.options?.find((o) => o.value === data[f.key])?.[lang === "ta" ? "labelTa" : "label"] ?? (data[f.key] === true ? "Yes" : data[f.key] === false ? "No" : data[f.key]))}</dd></div>
                  ))}
                </dl>
                {Object.keys(data).length === 0 && <p className="text-sm text-ink2">You haven’t entered anything yet — that’s allowed, but results will be mostly “unknown”.</p>}
                <label className="flex cursor-pointer gap-3 rounded-2xl border border-line bg-cream p-4 text-sm">
                  <input type="checkbox" className="mt-1 h-4 w-4 accent-[#E45D32]" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-describedby="consent-err" /><span>{t("onb.consent")}</span>
                </label>
                {errs.consent && <p id="consent-err" role="alert" className="text-sm text-danger">{errs.consent}</p>}
              </div>
            )}
          </Card>
        </motion.div>
        <div className="mt-6 flex items-center justify-between">
          <Button variant="ghost" onClick={() => setStep(Math.max(1, step - 1))} disabled={step === 1}>{t("common.back")}</Button>
          {step < 5 ? <Button onClick={next}>{t("common.next")}</Button> : <Button onClick={finish} disabled={busy}>{busy ? "…" : t("onb.finish")}</Button>}
        </div>
        <Disclaimer className="mt-10" />
      </main>
      <Toast message={toast.msg} onDone={toast.clear} />
    </div>
  );
}
