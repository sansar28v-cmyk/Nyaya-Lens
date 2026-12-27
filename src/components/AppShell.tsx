"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { motion } from "motion/react";
import { Logo } from "./Logo";
import { Badge, Disclaimer, EASE } from "./ui";
import {
  AgentsIcon,
  BellIcon,
  BenefitsIcon,
  CasesIcon,
  CloseIcon,
  DiscoverIcon,
  DocumentsIcon,
  HelpIcon,
  InvestigationIcon,
  MenuIcon,
  MoonIcon,
  OverviewIcon,
  PlanIcon,
  ProfileIcon,
  SettingsIcon,
  SunIcon,
} from "./icons";
import { useI18n, type Key } from "@/lib/i18n";
import { api } from "@/lib/client";

type NavItem = { href: string; key: Key; match: string; Icon: ComponentType<{ size?: number }> };

const MAIN: NavItem[] = [
  { href: "/dashboard", key: "nav.overview", match: "/dashboard", Icon: OverviewIcon },
  { href: "/app/discover", key: "nav.discover", match: "/app/discover", Icon: DiscoverIcon },
  { href: "/app/benefits", key: "nav.benefits", match: "/app/benefits", Icon: BenefitsIcon },
  { href: "/app/investigation/latest", key: "nav.investigations", match: "/app/investigation", Icon: InvestigationIcon },
  { href: "/app/documents", key: "nav.documents", match: "/app/documents", Icon: DocumentsIcon },
  { href: "/app/action-plan", key: "nav.plan", match: "/app/action-plan", Icon: PlanIcon },
  { href: "/app/cases", key: "nav.cases", match: "/app/cases", Icon: CasesIcon },
  { href: "/app/agents", key: "nav.agents", match: "/app/agents", Icon: AgentsIcon },
];

const BOTTOM: NavItem[] = [
  { href: "/app/profile", key: "nav.profile", match: "/app/profile", Icon: ProfileIcon },
  { href: "/app/settings", key: "nav.settings", match: "/app/settings", Icon: SettingsIcon },
  { href: "/app/help", key: "nav.help", match: "/app/help", Icon: HelpIcon },
];

function NavLinkItem({
  it,
  isCurrent,
  label,
  onNavigate,
}: {
  it: NavItem;
  isCurrent: boolean;
  label: string;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={it.href}
      onClick={onNavigate}
      aria-current={isCurrent ? "page" : undefined}
      className={`relative flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-sm font-medium transition-colors duration-[var(--duration-fast)] ${
        isCurrent ? "bg-surface text-ink shadow-[var(--shadow-sm)]" : "text-ink2 hover:bg-warm hover:text-ink"
      }`}
    >
      {isCurrent && (
        <motion.span
          layoutId="nav-active"
          transition={{ duration: 0.3, ease: EASE }}
          className="absolute inset-y-2 left-0 w-1 rounded-full bg-accent"
        />
      )}
      <it.Icon size={18} />
      {label}
    </Link>
  );
}

function SidebarNav({
  path,
  t,
  onLogout,
  onNavigate,
}: {
  path: string;
  t: (k: Key) => string;
  onLogout: () => void;
  onNavigate?: () => void;
}) {
  const active = (m: string) => path === m || path.startsWith(m + "/");
  return (
    <>
      <nav aria-label="Primary" className="space-y-1">
        {MAIN.map((it) => (
          <NavLinkItem key={it.href} it={it} isCurrent={active(it.match)} label={t(it.key)} onNavigate={onNavigate} />
        ))}
      </nav>
      <div className="mt-auto space-y-1 border-t border-line pt-4">
        {BOTTOM.map((it) => (
          <NavLinkItem key={it.href} it={it} isCurrent={active(it.match)} label={t(it.key)} onNavigate={onNavigate} />
        ))}
        <button
          onClick={onLogout}
          className="w-full rounded-[var(--radius-md)] px-3 py-2.5 text-left text-sm font-medium text-ink2 transition-colors duration-[var(--duration-fast)] hover:bg-warm hover:text-ink"
        >
          {t("nav.logout")}
        </button>
      </div>
    </>
  );
}

function subscribeTheme(cb: () => void) {
  window.addEventListener("nl-theme-change", cb);
  return () => window.removeEventListener("nl-theme-change", cb);
}

function getThemeSnapshot() {
  return localStorage.getItem("nl-theme") === "dark";
}

export function AppShell({ user, children }: { user: { name: string; email: string; isDemo: boolean }; children: ReactNode }) {
  const { t } = useI18n();
  const path = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const [drawer, setDrawer] = useState(false);
  const dark = useSyncExternalStore(subscribeTheme, getThemeSnapshot, () => false);

  useEffect(() => {
    if (dark) {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }, [dark]);

  function toggleTheme() {
    localStorage.setItem("nl-theme", dark ? "light" : "dark");
    window.dispatchEvent(new Event("nl-theme-change"));
  }

  const notif = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api<{ notifications: { read: boolean }[] }>("/api/notifications"),
    refetchInterval: 15000,
  });
  const unread = notif.data?.notifications.filter((n) => !n.read).length ?? 0;
  const active = (m: string) => path === m || path.startsWith(m + "/");

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    qc.clear();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-ivory">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-line bg-cream px-4 py-5 lg:flex">
        <Link href="/" className="mb-6 px-2" aria-label="NYAYA-LENS home">
          <Logo />
        </Link>
        <SidebarNav path={path} t={t} onLogout={logout} />
      </aside>
      <div className="lg:pl-64">
        <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-ivory px-4 md:px-8">
          <div className="lg:hidden">
            <Link href="/" aria-label="Home">
              <Logo />
            </Link>
          </div>
          <div className="hidden items-center gap-2 lg:flex">{user.isDemo && <Badge tone="amber">Demo mode</Badge>}</div>
          <div className="flex items-center gap-2">
            {user.isDemo && (
              <span className="lg:hidden">
                <Badge tone="amber">Demo</Badge>
              </span>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
              className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-ink2 transition-colors duration-[var(--duration-fast)] hover:bg-warm hover:text-ink"
            >
              {dark ? <SunIcon size={17} /> : <MoonIcon size={17} />}
            </button>
            <Link
              href="/app/notifications"
              className="relative grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-ink2 transition-colors duration-[var(--duration-fast)] hover:bg-warm hover:text-ink"
              aria-label={`${t("nav.notifications")}${unread ? `, ${unread} unread` : ""}`}
            >
              <BellIcon size={17} />
              {unread > 0 && (
                <span className="num absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-white">
                  {unread}
                </span>
              )}
            </Link>
            <span className="hidden text-sm font-medium text-ink2 md:inline">{user.name}</span>
          </div>
        </div>
        <main id="main" className="mx-auto max-w-[1180px] px-4 pb-36 pt-6 md:px-8 md:pt-8 lg:pb-16">
          {children}
          <div className="mt-16 border-t border-line pt-6">
            <Disclaimer />
          </div>
        </main>
      </div>

      <nav aria-label="Mobile" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-cream pb-[env(safe-area-inset-bottom)] lg:hidden">
        {[MAIN[0], MAIN[1], MAIN[4], MAIN[5]].map((it) => (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active(it.match) ? "page" : undefined}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold ${active(it.match) ? "text-accent" : "text-ink2"}`}
          >
            <it.Icon size={18} />
            {t(it.key)}
          </Link>
        ))}
        <button
          onClick={() => setDrawer(true)}
          aria-expanded={drawer}
          aria-controls="drawer"
          className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold text-ink2"
        >
          <MenuIcon size={18} />
          {t("nav.menu")}
        </button>
      </nav>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-ink/40" aria-label="Close menu" onClick={() => setDrawer(false)} />
          <motion.div
            id="drawer"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="absolute inset-y-0 right-0 flex w-[82%] max-w-sm flex-col overflow-y-auto bg-cream p-5 shadow-[var(--shadow-lg)]"
          >
            <button
              onClick={() => setDrawer(false)}
              className="mb-4 inline-flex items-center gap-1.5 self-end rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink"
            >
              Close <CloseIcon size={14} />
            </button>
            <SidebarNav path={path} t={t} onLogout={logout} onNavigate={() => setDrawer(false)} />
          </motion.div>
        </div>
      )}
    </div>
  );
}
