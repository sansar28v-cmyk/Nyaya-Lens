export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="21" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M32 11 L40 25 M53 32 L39 40 M32 53 L24 39 M11 32 L25 24" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M25 32.5 l5 5 l9.5 -10.5" fill="none" stroke="var(--color-accent-vivid)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-ink ${className}`}>
      <LogoMark />
      <span className="font-display text-[1.15rem] font-extrabold tracking-[-0.03em]">
        NYAYA<span className="text-accent">-</span>LENS
      </span>
    </span>
  );
}
