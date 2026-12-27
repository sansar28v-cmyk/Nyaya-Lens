"use client";
import Link from "next/link";
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { useI18n, type Key } from "@/lib/i18n";
import { AlertIcon, CheckIcon, ClockIcon, CloseIcon, HelpIcon, MinusIcon } from "./icons";

export const EASE = [0.22, 1, 0.36, 1] as const;

type BtnProps = {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  href?: string;
  external?: boolean;
  children: ReactNode;
  className?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className">;

export function Button({ variant = "primary", size = "md", href, external, children, className = "", ...rest }: BtnProps) {
  const v = {
    primary: "bg-accent text-white hover:bg-accent-hover border border-accent shadow-[var(--shadow-sm)]",
    secondary: "bg-surface text-ink border border-line hover:bg-cream shadow-[var(--shadow-sm)]",
    ghost: "bg-transparent text-ink2 hover:text-ink hover:bg-warm border border-transparent",
    danger: "bg-surface text-danger border border-danger/40 hover:bg-danger-bg",
  }[variant];
  const s = { sm: "h-9 px-3.5 text-sm", md: "h-11 px-5 text-[15px]", lg: "h-13 px-7 text-base min-h-[52px]" }[size];
  const cls = `inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors duration-[var(--duration-normal)] disabled:opacity-50 disabled:pointer-events-none ${v} ${s} ${className}`;
  if (href) return external ? <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{children}</a> : <Link href={href} className={cls}>{children}</Link>;
  return <button className={cls} {...rest}>{children}</button>;
}

export function Card({ children, className = "", as: Tag = "div" }: { children: ReactNode; className?: string; as?: "div" | "section" | "article" | "li" }) {
  return <Tag className={`rounded-[var(--radius-lg)] border border-line bg-surface shadow-[var(--shadow-sm)] ${className}`}>{children}</Tag>;
}

export function Badge({ children, tone = "neutral", className = "" }: { children: ReactNode; tone?: "neutral" | "green" | "amber" | "red" | "orange" | "sage"; className?: string }) {
  const t = {
    neutral: "bg-warm text-ink2",
    green: "bg-met-bg text-met",
    amber: "bg-amber-bg text-amber",
    red: "bg-danger-bg text-danger",
    orange: "bg-accent-soft text-accent-ink",
    sage: "bg-softgreen text-sage",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${t} ${className}`}>{children}</span>;
}

function StatusGlyph({ status }: { status: string }) {
  const props = { size: 13, strokeWidth: 2 };
  if (status === "MET") return <CheckIcon {...props} />;
  if (status === "NOT_MET") return <CloseIcon {...props} />;
  if (status === "UNKNOWN") return <HelpIcon {...props} />;
  if (status === "NEEDS_VERIFICATION") return <ClockIcon {...props} />;
  return <MinusIcon {...props} />;
}

const TONE: Record<string, "green" | "red" | "amber" | "orange" | "neutral"> = {
  MET: "green",
  NOT_MET: "red",
  UNKNOWN: "amber",
  NEEDS_VERIFICATION: "orange",
  NOT_APPLICABLE: "neutral",
};

export function StatusPill({ status }: { status: string }) {
  const { t } = useI18n();
  return <Badge tone={TONE[status] ?? "neutral"}><StatusGlyph status={status} />{t(`status.${status}` as Key)}</Badge>;
}

const OTONE: Record<string, "green" | "red" | "amber" | "orange"> = {
  ELIGIBLE: "green",
  LIKELY_ELIGIBLE: "orange",
  INCOMPLETE: "amber",
  NOT_ELIGIBLE: "red",
};

export function OverallPill({ status }: { status: string }) {
  const { t } = useI18n();
  return <Badge tone={OTONE[status] ?? "neutral"}>{t(`overall.${status}` as Key)}</Badge>;
}

export function UnverifiedBadge({ status = "DEMO_UNVERIFIED" }: { status?: string }) {
  const { t } = useI18n();
  if (status !== "DEMO_UNVERIFIED") return <Badge tone="green"><CheckIcon size={13} strokeWidth={2} />Verified</Badge>;
  return <Badge tone="amber"><AlertIcon size={13} strokeWidth={2} />{t("badge.unverified")}</Badge>;
}

export function SimBadge() {
  const { t } = useI18n();
  return <Badge tone="neutral">{t("badge.sim")}</Badge>;
}

export function Counter({ to, prefix = "", suffix = "", className = "" }: { to: number; prefix?: string; suffix?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => `${prefix}${Math.round(v).toLocaleString("en-IN")}${suffix}`);
  useEffect(() => {
    if (!inView) return;
    if (reduce) { mv.set(to); return; }
    const c = animate(mv, to, { duration: 1.4, ease: EASE });
    return () => c.stop();
  }, [inView, to, reduce, mv]);
  return <motion.span ref={ref} className={`num ${className}`}>{text}</motion.span>;
}

export function Ring({ value, size = 72, stroke = 7, label, tone = "accent" }: { value: number; size?: number; stroke?: number; label?: string; tone?: "accent" | "sage" }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  const reduce = useReducedMotion();
  return (
    <div className="relative inline-flex flex-col items-center" role="img" aria-label={`${label ?? "Score"}: ${Math.round(pct * 100)}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-warm)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tone === "accent" ? "var(--color-accent-vivid)" : "var(--color-sage)"}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: reduce ? c * (1 - pct) : c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 0.9, ease: EASE }}
        />
      </svg>
      <span className="num absolute inset-0 grid place-items-center text-sm font-bold" style={{ height: size }}>{Math.round(pct * 100)}%</span>
    </div>
  );
}

export function Bar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-ink2">
        <span>{label}</span>
        <span className="num font-semibold text-ink">{pct}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-warm" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <motion.div className="h-full rounded-full bg-accent" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease: EASE }} />
      </div>
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-[var(--radius-md)] bg-warm ${className}`} aria-hidden />;
}

export function LoadingBlock({ rows = 3 }: { rows?: number }) {
  const { t } = useI18n();
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">{t("common.loading")}</span>
      {Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-24" />)}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useI18n();
  const msg = error instanceof Error ? error.message : t("common.error");
  return (
    <div role="alert" className="rounded-[var(--radius-lg)] border border-danger/30 bg-danger-bg p-6">
      <p className="font-semibold text-danger">{t("common.error")}</p>
      <p className="mt-1 text-sm text-ink2">{msg}</p>
      {onRetry && <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>{t("common.retry")}</Button>}
    </div>
  );
}

export function Illustration({ kind }: { kind: "search" | "docs" | "tasks" }) {
  return (
    <svg width="132" height="104" viewBox="0 0 132 104" fill="none" aria-hidden>
      {kind === "search" && (
        <>
          <circle cx="56" cy="48" r="28" stroke="var(--color-ink)" strokeWidth="2.5" />
          <path d="M77 69l22 22" stroke="var(--color-ink)" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="56" cy="48" r="8" fill="var(--color-accent-vivid)" />
          <path d="M20 20h14M98 30h14M16 86h18" stroke="var(--color-line)" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {kind === "docs" && (
        <>
          <rect x="30" y="14" width="56" height="76" rx="8" stroke="var(--color-ink)" strokeWidth="2.5" fill="var(--color-ivory)" />
          <rect x="46" y="26" width="56" height="76" rx="8" stroke="var(--color-ink)" strokeWidth="2.5" fill="var(--color-surface)" />
          <path d="M58 50h32M58 62h32M58 74h18" stroke="var(--color-line)" strokeWidth="3" strokeLinecap="round" />
          <path d="M58 88l5 5 9-10" stroke="var(--color-accent-vivid)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {kind === "tasks" && (
        <>
          <path d="M20 78 C 44 78, 44 26, 68 26 S 92 78, 114 40" stroke="var(--color-line)" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 8" />
          <circle cx="20" cy="78" r="8" fill="var(--color-sage)" />
          <circle cx="68" cy="26" r="8" fill="var(--color-surface)" stroke="var(--color-ink)" strokeWidth="2.5" />
          <circle cx="114" cy="40" r="9" fill="var(--color-accent-vivid)" />
          <path d="M110 40l3 3 6-7" stroke="var(--color-surface)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

export function EmptyState({ kind, title, body, action }: { kind: "search" | "docs" | "tasks"; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-lg)] border border-dashed border-line bg-cream/60 px-6 py-12 text-center">
      <Illustration kind={kind} />
      <h3 className="mt-4 text-h3">{title}</h3>
      {body && <p className="mt-1 max-w-md text-sm text-ink2">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Disclaimer({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  return <p className={`text-caption leading-relaxed prose-wide ${className}`}>{t("disclaimer")}</p>;
}

export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <motion.header
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE }}
      className="mb-8 flex flex-wrap items-end justify-between gap-4"
    >
      <div>
        {eyebrow && <p className="text-overline mb-2 text-accent">{eyebrow}</p>}
        <h1 className="text-h1">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </motion.header>
  );
}

export function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

export function Field({ label, children, hint, htmlFor }: { label: string; children: ReactNode; hint?: string; htmlFor?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-ink2">{hint}</p>}
    </div>
  );
}

export const inputCls = "h-11 w-full rounded-[var(--radius-md)] border border-line bg-surface px-3.5 text-[15px] text-ink placeholder:text-ink3 focus:border-accent transition-colors duration-[var(--duration-fast)]";

export function Toast({ message, onDone }: { message: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onDone, 4500);
    return () => clearTimeout(t);
  }, [message, onDone]);
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full border border-line bg-ink px-5 py-3 text-sm font-medium text-surface shadow-[var(--shadow-lg)] md:bottom-8"
    >
      {message}
    </div>
  );
}

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  return { msg, show: setMsg, clear: () => setMsg(null) };
}
