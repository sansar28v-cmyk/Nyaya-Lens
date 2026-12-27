"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { useRef, useState } from "react";
import { Logo } from "./Logo";
import { Button, Disclaimer, EASE } from "./ui";
import { useI18n } from "@/lib/i18n";
import { api } from "@/lib/client";
import { STAGES } from "@/lib/stages";

export function useMe() {
  return useQuery({ queryKey: ["me"], queryFn: () => api<{ user: { id: string; name: string; email: string; isDemo: boolean } | null }>("/api/auth/me"), staleTime: 30_000 });
}

export function PublicHeader() {
  const { t } = useI18n();
  const path = usePathname();
  const me = useMe();
  const [open, setOpen] = useState(false);
  if (path === "/") return null; // the landing page has its own floating pill nav
  const links = [{ href: "/schemes", label: t("nav.schemes") }, { href: "/how-it-works", label: t("nav.how") }];
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-ivory">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-5 md:px-8">
        <Link href="/" aria-label="NYAYA-LENS home"><Logo /></Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {links.map((l) => <Link key={l.href} href={l.href} className="rounded-full px-4 py-2 text-sm font-medium text-ink2 hover:bg-warm hover:text-ink">{l.label}</Link>)}
        </nav>
        <div className="hidden items-center gap-3 md:flex">
          {me.data?.user ? <Button href="/dashboard" size="sm">{t("nav.overview")}</Button> : (<><Button href="/login" variant="ghost" size="sm">{t("nav.login")}</Button><Button href="/signup" size="sm">{t("nav.signup")}</Button></>)}
        </div>
        <button className="rounded-full border border-line px-4 py-2 text-sm font-semibold md:hidden" aria-expanded={open} aria-controls="pub-menu" onClick={() => setOpen(!open)}>{t("nav.menu")}</button>
      </div>
      {open && (
        <div id="pub-menu" className="border-t border-line bg-ivory px-5 py-4 md:hidden">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {links.map((l) => <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 font-medium hover:bg-warm">{l.label}</Link>)}
            {me.data?.user ? <Link href="/dashboard" className="rounded-xl px-3 py-3 font-semibold text-accent">{t("nav.overview")}</Link> : (<><Link href="/login" className="rounded-xl px-3 py-3 font-medium">{t("nav.login")}</Link><Link href="/signup" className="rounded-xl px-3 py-3 font-semibold text-accent">{t("nav.signup")}</Link></>)}
          </nav>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="relative z-[2] mt-24 border-t border-line bg-cream">
      <div className="mx-auto grid max-w-[1280px] gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr] md:px-8">
        <div>
          <Logo />
          <p className="mt-3 font-display text-lg font-semibold">{t("tagline")}</p>
          <Disclaimer className="mt-5" />
        </div>
        <nav aria-label="Footer product" className="space-y-2 text-sm">
          <p className="font-semibold">Product</p>
          <Link className="block text-ink2 hover:text-ink" href="/schemes">{t("nav.schemes")}</Link>
          <Link className="block text-ink2 hover:text-ink" href="/how-it-works">{t("nav.how")}</Link>
          <Link className="block text-ink2 hover:text-ink" href="/login">{t("nav.login")}</Link>
        </nav>
        <div className="space-y-2 text-sm text-ink2">
          <p className="font-semibold text-ink">Data integrity</p>
          <p>Scheme data shown with its source URL and verification status. Unverified data is labelled “DEMO DATA — NOT VERIFIED”.</p>
        </div>
      </div>
    </footer>
  );
}

export function StageExplorer() {
  const [i, setI] = useState(0);
  const s = STAGES[i];
  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <div role="tablist" aria-label="Investigation stages" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
        {STAGES.map((st, idx) => (
          <button key={st.id} role="tab" aria-selected={i === idx} aria-controls="stage-panel" id={`tab-${st.id}`} onClick={() => setI(idx)}
            className={`flex shrink-0 items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors duration-300 ${i === idx ? "border-accent bg-surface" : "border-line bg-transparent hover:bg-surface"}`}>
            <span className={`num grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${i === idx ? "bg-accent text-white" : "bg-warm text-ink2"}`}>{idx + 1}</span>
            <span className="font-display font-bold">{st.name}</span>
          </button>
        ))}
      </div>
      <motion.div key={s.id} id="stage-panel" role="tabpanel" aria-labelledby={`tab-${s.id}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }} className="rounded-[24px] border border-line bg-surface p-6 md:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">{s.agent}</p>
        <h3 className="mt-2 text-2xl font-extrabold md:text-3xl">{s.name}</h3>
        <p className="prose-wide mt-3 text-ink2">{s.what}</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-cream p-4"><p className="text-xs font-semibold uppercase tracking-wide text-ink2">Inputs</p><ul className="mt-2 space-y-1 text-sm">{s.inputs.map((x) => <li key={x}>• {x}</li>)}</ul></div>
          <div className="rounded-2xl bg-softgreen/60 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-ink2">Outputs</p><ul className="mt-2 space-y-1 text-sm">{s.outputs.map((x) => <li key={x}>• {x}</li>)}</ul></div>
        </div>
        <p className="mt-5 border-t border-line pt-4 text-sm"><span className="font-semibold">Next agent trigger: </span><span className="text-ink2">{s.next}</span></p>
      </motion.div>
    </div>
  );
}

/** Illustrative investigation graph (labelled as such): citizen → schemes → requirement chips that flip amber → green. */
export function HeroGraph() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.9", "end 0.2"] });
  const [stage, setStage] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  useMotionValueEvent(scrollYProgress, "change", (v) => setStage(Math.min(6, Math.floor(v * 7.5))));
  const schemes = [
    { y: 100, name: "Scholarship", chips: ["Income ≤ ₹4.5L", "Regular course"] },
    { y: 260, name: "Monthly support", chips: ["Age ≥ 21", "Family card"] },
    { y: 420, name: "Health cover", chips: ["State resident", "Income ≤ ₹1.2L"] },
  ];
  const flipped = (si: number, ci: number) => (hover === si ? true : stage > si * 2 + ci);
  return (
    <div ref={ref} className="relative">
      <div className="-mx-2 overflow-x-auto px-2 pb-2">
      <svg viewBox="0 0 900 520" className="h-auto w-full min-w-[640px]" role="img" aria-label="Illustrative investigation graph: a citizen node connects to scheme nodes, which connect to requirement chips that turn from amber to green as they are verified.">
        {schemes.map((s, si) => (
          <g key={s.name}>
            <path d={`M120 260 C 250 260, 250 ${s.y}, 380 ${s.y}`} fill="none" stroke="#DCD7CE" strokeWidth="2" className="flow-edge" />
            {s.chips.map((c, ci) => {
              const cy = s.y - 28 + ci * 56; const on = flipped(si, ci);
              return (
                <g key={c}>
                  <path d={`M470 ${s.y} C 560 ${s.y}, 560 ${cy}, 620 ${cy}`} fill="none" stroke={on ? "#68745A" : "#DCD7CE"} strokeWidth="2" style={{ transition: "stroke .5s" }} />
                  <motion.g animate={{ scale: on ? 1 : 0.98 }} transition={{ duration: 0.4, ease: EASE }}>
                    <rect x="620" y={cy - 20} width="250" height="40" rx="20" fill={on ? "#DCE8D6" : "#FBEBC8"} stroke={on ? "#68745A" : "#E6C57A"} style={{ transition: "fill .5s, stroke .5s" }} />
                    <text x="642" y={cy + 5} fontSize="15" fontFamily="Inter, sans-serif" fontWeight="600" fill={on ? "#2F6B3F" : "#8A5A0B"}>{on ? "✓ " : "? "}{c}</text>
                  </motion.g>
                </g>
              );
            })}
            <g tabIndex={0} role="button" aria-label={`${s.name} scheme node`} onMouseEnter={() => setHover(si)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(si)} onBlur={() => setHover(null)} style={{ cursor: "pointer" }}>
              <rect x="380" y={s.y - 28} width="170" height="56" rx="18" fill="#fff" stroke={hover === si ? "#E45D32" : "#171717"} strokeWidth="2" style={{ transition: "stroke .3s" }} />
              <text x="465" y={s.y + 6} textAnchor="middle" fontSize="16" fontFamily="Manrope, sans-serif" fontWeight="700" fill="#171717">{s.name}</text>
            </g>
          </g>
        ))}
        <circle cx="90" cy="260" r="46" fill="#171717" />
        <circle cx="90" cy="260" r="46" fill="none" stroke="#E45D32" strokeWidth="3" strokeDasharray="6 8" className="flow-edge" />
        <text x="90" y="256" textAnchor="middle" fontSize="13" fontFamily="Manrope, sans-serif" fontWeight="700" fill="#FAF8F3">Citizen</text>
        <text x="90" y="274" textAnchor="middle" fontSize="11" fontFamily="Inter, sans-serif" fill="#DCD7CE">fictional</text>
      </svg>
      </div>
      <p className="mt-2 text-xs text-ink2">Illustrative example with a fictional citizen. Hover a scheme, or scroll, to watch requirements flip from unknown to verified.</p>
    </div>
  );
}
