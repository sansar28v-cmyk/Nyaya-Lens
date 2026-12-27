"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/lib/client";
import { Badge, Button, Disclaimer, Field, inputCls } from "./ui";
import { Logo } from "./Logo";

type Mode = "login" | "signup" | "forgot";
const schemas = {
  login: z.object({ email: z.string().email("Enter a valid email"), password: z.string().min(1, "Enter your password") }),
  signup: z.object({ name: z.string().trim().min(1, "Enter your name"), email: z.string().email("Enter a valid email"), password: z.string().min(8, "Use at least 8 characters") }),
  forgot: z.object({ email: z.string().email("Enter a valid email") }),
};

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter(); const qc = useQueryClient();
  const [v, setV] = useState({ name: "", email: "", password: "" });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [serverErr, setServerErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => { setToken(new URLSearchParams(window.location.search).get("token")); }, []);
  const go = () => { const n = new URLSearchParams(window.location.search).get("next"); router.push(n && n.startsWith("/") && !n.startsWith("//") ? n : mode === "signup" ? "/onboarding" : "/dashboard"); router.refresh(); };

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setServerErr(null); setInfo(null);
    if (token && mode === "forgot") {
      if (v.password.length < 8) return setErrs({ password: "Use at least 8 characters" });
      setBusy(true);
      try { await api("/api/auth/reset", { method: "POST", json: { token, password: v.password } }); setInfo("Password updated. You can log in now."); } catch (er) { setServerErr(er instanceof Error ? er.message : "Failed"); } finally { setBusy(false); }
      return;
    }
    const parsed = schemas[mode].safeParse(v);
    if (!parsed.success) { setErrs(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]))); return; }
    setErrs({}); setBusy(true);
    try {
      const r = await api<{ message?: string }>(`/api/auth/${mode === "forgot" ? "forgot" : mode}`, { method: "POST", json: parsed.data });
      if (mode === "forgot") setInfo(r.message ?? "Request received."); else { await qc.invalidateQueries({ queryKey: ["me"] }); go(); }
    } catch (er) { setServerErr(er instanceof Error ? er.message : "Failed"); } finally { setBusy(false); }
  }
  async function demo() {
    setServerErr(null); setBusy(true);
    try { await api("/api/auth/demo", { method: "POST" }); await qc.invalidateQueries({ queryKey: ["me"] }); go(); } catch (er) { setServerErr(er instanceof Error ? er.message : "Demo mode failed"); } finally { setBusy(false); }
  }
  useEffect(() => { if (mode === "login" && new URLSearchParams(window.location.search).get("demo") === "1") void demo(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const title = mode === "login" ? "Welcome back" : mode === "signup" ? "Create your account" : token ? "Choose a new password" : "Reset your password";
  return (
    <div className="mx-auto grid min-h-screen max-w-[1100px] items-center gap-10 px-5 py-10 lg:grid-cols-2">
      <div className="hidden lg:block"><Link href="/"><Logo /></Link><h2 className="display-2 mt-10 max-w-[12ch]">Every benefit. Within reach.</h2><p className="prose-wide mt-5 text-ink2">Sign in to investigate schemes against your situation, upload evidence and track your plan.</p></div>
      <main id="main" className="rounded-[28px] border border-line bg-surface p-7 md:p-10">
        <Link href="/" className="lg:hidden"><Logo /></Link>
        <h1 className="mt-6 text-3xl font-extrabold lg:mt-0">{title}</h1>
        <form onSubmit={submit} noValidate className="mt-7 space-y-5">
          {mode === "signup" && <Field label="Name" htmlFor="name"><input id="name" autoComplete="name" className={inputCls} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} aria-invalid={!!errs.name} />{errs.name && <p role="alert" className="mt-1 text-sm text-danger">{errs.name}</p>}</Field>}
          {!(token && mode === "forgot") && <Field label="Email" htmlFor="email"><input id="email" type="email" autoComplete="email" className={inputCls} value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} aria-invalid={!!errs.email} />{errs.email && <p role="alert" className="mt-1 text-sm text-danger">{errs.email}</p>}</Field>}
          {(mode !== "forgot" || token) && <Field label={token ? "New password" : "Password"} htmlFor="password" hint={mode === "signup" ? "At least 8 characters" : undefined}><input id="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} className={inputCls} value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} aria-invalid={!!errs.password} />{errs.password && <p role="alert" className="mt-1 text-sm text-danger">{errs.password}</p>}</Field>}
          {serverErr && <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger">{serverErr}</p>}
          {info && <p role="status" className="rounded-xl bg-softgreen px-4 py-3 text-sm text-met">{info}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Log in" : mode === "signup" ? "Create account" : token ? "Update password" : "Send reset link"}</Button>
        </form>
        <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
          {mode === "login" && (<><Link className="font-semibold text-accent hover:underline" href="/signup">Create an account</Link><Link className="text-ink2 hover:underline" href="/forgot-password">Forgot password?</Link></>)}
          {mode === "signup" && <Link className="font-semibold text-accent hover:underline" href="/login">I already have an account</Link>}
          {mode === "forgot" && <Link className="font-semibold text-accent hover:underline" href="/login">Back to log in</Link>}
        </div>
        {mode === "forgot" && <p className="mt-4 rounded-xl bg-amber-bg px-4 py-3 text-xs text-amber">DEV ONLY: no email provider is configured. The reset link is printed to the server console.</p>}
        {mode !== "forgot" && (
          <div className="mt-8 border-t border-line pt-6">
            <div className="mb-3 flex items-center gap-2"><Badge tone="amber">Demo mode</Badge><span className="text-xs text-ink2">Logs into a seeded demo account through the real backend.</span></div>
            <Button variant="secondary" className="w-full" onClick={demo} disabled={busy}>Continue in demo mode</Button>
          </div>
        )}
        <Disclaimer className="mt-6" />
      </main>
    </div>
  );
}
