"use client";
import "./scroll-hero.css";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { useMe } from "./public";
import { LogoMark } from "./Logo";
import { bowlColor, bowlField, bowlParams, bowlPolyline, clamp, hex, letterState, letterT, lerpRGB, smooth, type RGB } from "@/lib/scroll-hero-math";


const COPY = {
  en: {
    l1a: "Benefits you ", hl: "qualify", l1b: " for.", l2: "Support you shouldn't have to search for.",
    trust: "Every scheme links to its official source", note: "Portals shown for reference only. No partnership or endorsement is implied.",
    cta: "Explore Your Benefits", sec: "See How It Works", nav: ["Schemes", "How it works", "Evidence", "Privacy"], login: "Log in", dash: "Dashboard", get: "Get started",
    stmt: ["NYAYA-LENS is an investigator, not a chatbot", "that discovers schemes, tests every requirement,", "finds the missing evidence, ranks your next steps", "and re-plans the moment your life changes"],
    h2: ["An investigation that", "adapts as you do"], rowH: "Citizens",
    rowStrong: "Know what you qualify for. See what's missing. Act in order.", rowRest: " Agents discover schemes, check each requirement with a rule engine, and keep your plan current. Unknown never means ineligible.",
    alt: "Aerial view of paddy fields and a village road at dawn in Tamil Nadu", sources: ["PM-KISAN", "Pudhumai Penn", "NSP", "CMCHIS", "MAANDHAN", "KCC", "tn.gov.in", "NAAN MUDHALVAN"],
  },
} as const;

const Chevron = () => (<svg viewBox="0 0 12 12" fill="none" aria-hidden><path d="M4.5 2.5 8 6l-3.5 3.5" stroke="#171717" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>);

function Btn({ href, children, lg, className = "" }: { href: string; children: ReactNode; lg?: boolean; className?: string }) {
  return (<Link href={href} className={`hz-btn${lg ? " lg" : ""} ${className}`}><span className="lbl">{children}</span><span className="dot"><Chevron /></span></Link>);
}

// ---- letter splitting (words never break mid-word; whitespace + <br> preserved; .hl flagged) ----
interface Ch { el: HTMLSpanElement; hl: boolean; last: number }
function splitInto(el: HTMLElement): Ch[] {
  const src = el.dataset.src ?? (el.dataset.src = el.innerHTML);
  const tmp = document.createElement("div"); tmp.innerHTML = src;
  el.innerHTML = "";
  const chars: Ch[] = [];
  const walk = (node: Node, parent: HTMLElement, hl: boolean) => {
    node.childNodes.forEach((n) => {
      if (n.nodeType === 3) {
        (n.textContent ?? "").split(/(\s+)/).forEach((w) => {
          if (!w) return;
          if (/^\s+$/.test(w)) { parent.appendChild(document.createTextNode(" ")); return; }
          const word = document.createElement("span"); word.style.cssText = "display:inline-block;white-space:nowrap";
          Array.from(w).forEach((c) => { const s = document.createElement("span"); s.textContent = c; s.style.display = "inline-block"; s.style.opacity = "0"; word.appendChild(s); chars.push({ el: s, hl, last: -1 }); });
          parent.appendChild(word);
        });
      } else if (n.nodeName === "BR") parent.appendChild(document.createElement("br"));
      else if (n instanceof HTMLElement) walk(n, parent, hl || n.classList.contains("hl"));
    });
  };
  walk(tmp, el, false);
  return chars;
}

const rgb = (c: RGB) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;
function paint(chars: Ch[], p: number, spread: number, final: RGB, accent: RGB, ghost: RGB, hlFinal?: RGB) {
  const n = chars.length;
  chars.forEach((c, i) => {
    const t = letterT(p, spread, i, n);
    const key = Math.round(t * 400);
    if (key === c.last) return;
    c.last = key;
    const s = letterState(t);
    const fin = c.hl && hlFinal ? hlFinal : final;
    const col = s.stage === 0 ? ghost : s.stage === 1 ? lerpRGB(ghost, accent, s.u) : lerpRGB(accent, fin, s.u);
    c.el.style.opacity = String(s.opacity);
    c.el.style.color = rgb(col);
    c.el.style.filter = s.blur > 0.05 ? `blur(${s.blur.toFixed(2)}px)` : "none";
  });
}

export function ScrollHero() {
  const c = COPY.en;
  const me = useMe();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const r = root.current!;
    const $ = <T extends HTMLElement>(s: string) => r.querySelector(s) as T;
    const canvas = $<HTMLCanvasElement>("canvas"); const ctx = canvas.getContext("2d")!;
    const nav = $("#hz-nav"); const stmtEl = $("#hz-stmt-vis"); const stmtBox = $("#hz-stmt"); const h1El = $("#hz-h1-vis"); const h2El = $("#hz-h2-vis");
    const row = $("#hz-row"); const split = $("#hz-split"); const ship = $("#hz-ship");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const h1c = splitInto(h1El), stc = splitInto(stmtEl), h2c = splitInto(h2El);
    const WHITE = hex("#ffffff"), INK = hex("#171717"), ACC = hex("#E45D32"), GHOST_D = hex("#8a847b"), ACC_D = hex("#F6C2A8");
    const OUT = hex("#ffffff"), RIM = hex("#FBE3D3"), CORE = hex("#F4B08F");
    paint(h1c, 0, 0.35, INK, ACC, WHITE, ACC); paint(stc, 0, 0.16, INK, ACC, WHITE); paint(h2c, 0, 0.35, WHITE, ACC_D, GHOST_D);

    const W = canvas.width, H = canvas.height; const img = ctx.createImageData(W, H);
    let q = 0; let tgt = bowlParams(0);
    let cur = { tip: -0.3, half: 0.3, soft: 0.1 };
    let from = cur; let introStart = -1; let introDone = false;
    let h1Start = -1; let h1p = reduced ? 1 : 0;
    let raf = 0; let started = false; let dirty = true; let flooded = false;
    let ih = window.innerHeight; let iw = window.innerWidth; // ignore mobile URL-bar height jitter

    function onScroll() {
      q = window.scrollY / ih; tgt = bowlParams(q);
      const s = clamp((q - 0.69) / 0.74); const p = clamp((q - 0.56) / 2.03);
      stmtBox.style.transform = `translateY(${(0.205 * (1 - s) * (1 - s) * ih).toFixed(1)}px)`;
      paint(stc, p, 0.16, INK, ACC, WHITE);
      nav.classList.toggle("on", p > 0.4);
      const top = split.getBoundingClientRect().top;
      const p2 = clamp((0.8 - top / ih) / 0.65);
      paint(h2c, p2, 0.35, WHITE, ACC_D, GHOST_D);
      row.classList.toggle("in", p2 > 0.92);
      ship.style.transform = `scale(${(1.08 - 0.08 * clamp(1 - top / ih)).toFixed(4)})`;
    }

    function draw(t: number) {
      const aspect = iw / ih;
      const tip = cur.tip + Math.sin(t * 0.00033 + 1.3) * 0.02;
      const half = cur.half + Math.sin(t * 0.0005) * 0.015;
      const line = bowlPolyline(Math.max(0.05, tip), half, aspect);
      const d = img.data;
      for (let y = 0; y < H; y++) {
        const py = (y + 0.5) / H;
        for (let x = 0; x < W; x++) {
          const px = Math.abs((x + 0.5) / W - 0.5) * aspect;
          const g = bowlField(px, py, line, Math.max(0.05, tip), half, aspect, cur.soft);
          const col = bowlColor(g, OUT, RIM, CORE);
          const i = (y * W + x) * 4;
          d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    }

    function frame(t: number) {
      if (!started) { started = true; r.classList.add("ready"); introStart = t + 250; h1Start = t; if (reduced) { cur = { ...tgt }; introDone = true; } }
      if (!introDone) {
        const u = smooth((t - introStart) / 1050);
        cur = { tip: from.tip + (tgt.tip - from.tip) * u, half: from.half + (tgt.half - from.half) * u, soft: from.soft + (tgt.soft - from.soft) * u };
        if (t - introStart >= 1050) introDone = true;
        onScroll();
      } else {
        cur.tip += (tgt.tip - cur.tip) * 0.12; cur.half += (tgt.half - cur.half) * 0.12; cur.soft += (tgt.soft - cur.soft) * 0.12;
      }
      if (h1p < 1) { h1p = clamp((t - h1Start) / 1250); paint(h1c, h1p, 0.35, INK, ACC, WHITE, ACC); }
      if (dirty) { dirty = false; onScroll(); }
      if (introDone && cur.half > 2.95 && cur.tip > 2.35) { if (!flooded) { draw(t); flooded = true; } } else { flooded = false; draw(t); }
      raf = requestAnimationFrame(frame);
    }

    const mark = () => { dirty = true; };
    const onResize = () => { if (window.innerWidth !== iw || Math.abs(window.innerHeight - ih) > 150) { iw = window.innerWidth; ih = window.innerHeight; } dirty = true; };
    window.addEventListener("scroll", mark, { passive: true });
    window.addEventListener("resize", onResize);
    onScroll();
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", mark); window.removeEventListener("resize", onResize); };
  }, []);

  const marks: ReactNode[] = [
    <><svg viewBox="0 0 24 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M2 7c3-2.5 6-2.5 10 0s7 2.5 10 0M2 14c3-2.5 6-2.5 10 0s7 2.5 10 0" /></svg><span className="tx">{c.sources[0]}</span></>,
    <span className="tx" style={{ fontFamily: "Georgia, serif", fontStyle: "italic", fontWeight: 700, fontSize: 15, letterSpacing: ".02em" }}>{c.sources[1]}</span>,
    <><svg viewBox="0 0 22 20" fill="currentColor" aria-hidden><rect x="1" y="10" width="5" height="10" rx="1" /><rect x="8.5" y="5" width="5" height="15" rx="1" /><rect x="16" y="8" width="5" height="12" rx="1" /></svg><span className="tx">{c.sources[2]}</span></>,
    <><svg viewBox="0 0 22 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d="M11 2 20 18H2z" /></svg><span className="tx" style={{ fontSize: 11, fontWeight: 500, letterSpacing: ".32em" }}>{c.sources[3]}</span></>,
    <span className="tx" style={{ fontSize: 16, fontWeight: 800, letterSpacing: "-.02em", border: "2px solid currentColor", borderRadius: 4, padding: "2px 7px" }}>{c.sources[4]}</span>,
    <><svg viewBox="0 0 20 20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden><path d="M4 3v14M16 3v14M4 10h12" /></svg><span className="tx">{c.sources[5]}</span></>,
    <><svg viewBox="0 0 22 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="10" r="8" /><circle cx="11" cy="10" r="2.4" fill="currentColor" /></svg><span className="tx" style={{ fontSize: 15, fontWeight: 500, letterSpacing: "0" }}>{c.sources[6]}</span></>,
    <><svg viewBox="0 0 24 20" fill="currentColor" aria-hidden><path d="M1 19 9 5l4 7 3-4 7 11z" /></svg><span className="tx" style={{ fontSize: 10.5, letterSpacing: ".14em" }}>{c.sources[7]}</span></>,
  ];
  const delays = [1.25, 1.32, 1.39, 1.46, 1.42, 1.49, 1.56, 1.63];
  const user = me.data?.user;

  return (
    <div ref={root} className="hz-root">
      <div className="hz-atmo" aria-hidden><canvas width={96} height={60} /></div>

      <header className="hz-nav" id="hz-nav">
        <Link href="/" className="hz-brand" aria-label="NYAYA-LENS home"><LogoMark size={24} /><span>NYAYA<b style={{ color: "#E45D32" }}>-</b>LENS</span></Link>
        <nav className="hz-links" aria-label="Main">
          <Link href="/schemes">{c.nav[0]}</Link><Link href="/how-it-works">{c.nav[1]}</Link><a href="#evidence">{c.nav[2]}</a><a href="#privacy">{c.nav[3]}</a>
        </nav>
        <div className="hz-right">
          <Link href={user ? "/dashboard" : "/login"} className="hz-login">{user ? c.dash : c.login}</Link>
          <div className="hz-navcta"><Btn href={user ? "/dashboard" : "/signup"}>{c.get}</Btn></div>
        </div>
      </header>

      <div className="hz-main">
        <section className="hz-hero" id="hz-hero">
          <h1 className="hz-h1">
            <span id="hz-h1-vis" aria-hidden>{c.l1a}<span className="hl">{c.hl}</span>{c.l1b}<br />{c.l2}</span>
            <span className="sr-only">{c.l1a}{c.hl}{c.l1b} {c.l2}</span>
          </h1>
          <p className="hz-trust hz-fu" style={{ "--d": "1.15s" } as React.CSSProperties}>{c.trust}</p>
          <p className="hz-note hz-fu" style={{ "--d": "1.2s" } as React.CSSProperties}>{c.note}</p>
          <div className="hz-ctas hz-fu" style={{ "--d": "1.3s" } as React.CSSProperties}>
            <Btn href="/signup" lg>{c.cta}</Btn>
            <Link href="/how-it-works" className="hz-sec">{c.sec}</Link>
          </div>
          <div className="hz-logos" role="list" aria-label="Official source portals">
            {marks.map((m, i) => (<div key={i} role="listitem" className="hz-cell hz-fu" style={{ "--d": `${delays[i]}s` } as React.CSSProperties}>{m}</div>))}
          </div>
        </section>

        <section className="hz-statement" id="hz-statement">
          <div className="hz-pin">
            <p className="hz-stmt" id="hz-stmt">
              <span id="hz-stmt-vis" aria-hidden>{c.stmt.map((l, i) => (<span key={i}>{l}{i < 3 && <><br />{" "}</>}</span>))}</span>
              <span className="sr-only">{c.stmt.join(" ")}</span>
            </p>
          </div>
        </section>

        <section className="hz-split" id="hz-split">
          <div className="hz-l">
            <h2 className="hz-h2">
              <span id="hz-h2-vis" aria-hidden>{c.h2[0]}<br />{c.h2[1]}</span>
              <span className="sr-only">{c.h2.join(" ")}</span>
            </h2>
            <div className="hz-row" id="hz-row">
              <h3>{c.rowH}</h3>
              <p><strong>{c.rowStrong}</strong>{c.rowRest}</p>
            </div>
          </div>
          <div className="hz-r">
            <Image id="hz-ship" className="hz-ship" src="/images/hero-aerial.jpg" alt={c.alt} fill sizes="(max-width: 820px) 100vw, 42vw" />
          </div>
        </section>
      </div>
    </div>
  );
}
