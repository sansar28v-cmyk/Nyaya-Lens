"use client";
import { createContext, useContext, type ReactNode } from "react";

export type Lang = "en" | "ta";
const EN = {
  "nav.overview": "Overview", "nav.discover": "Discover", "nav.benefits": "My Benefits", "nav.investigations": "Investigations", "nav.documents": "Documents",
  "nav.plan": "Action Plan", "nav.cases": "Cases", "nav.agents": "Agent Activity", "nav.profile": "Profile", "nav.language": "Language", "nav.settings": "Settings", "nav.help": "Help",
  "nav.notifications": "Notifications", "nav.logout": "Log out", "nav.schemes": "Schemes", "nav.how": "How it works", "nav.login": "Log in", "nav.signup": "Sign up", "nav.menu": "Menu",
  "tagline": "Every benefit. Within reach.",
  "hero.title": "Benefits you qualify for. Support you shouldn't have to search for.",
  "hero.sub": "An intelligent system that investigates government benefits, verifies eligibility, uncovers missing requirements, and guides you from possibility to application readiness.",
  "cta.explore": "Explore Your Benefits", "cta.how": "See How It Works", "cta.demo": "Try demo mode",
  "disclaimer": "NYAYA-LENS is an independent assistance tool. Eligibility assessments are informational and do not guarantee approval. Final decisions are made by the relevant government authority.",
  "status.MET": "Met", "status.NOT_MET": "Not met", "status.UNKNOWN": "Unknown", "status.NEEDS_VERIFICATION": "Needs verification", "status.NOT_APPLICABLE": "Not applicable",
  "overall.ELIGIBLE": "Eligible", "overall.LIKELY_ELIGIBLE": "Likely eligible", "overall.INCOMPLETE": "More info needed", "overall.NOT_ELIGIBLE": "Not eligible now",
  "badge.unverified": "DEMO DATA — NOT VERIFIED", "badge.sim": "Demo simulation — AI provider not connected.", "badge.fictional": "Fictional demo profile",
  "common.loading": "Loading…", "common.retry": "Retry", "common.save": "Save", "common.next": "Next", "common.back": "Back", "common.cancel": "Cancel", "common.delete": "Delete", "common.confirm": "Confirm",
  "common.error": "Something went wrong.", "common.unavailable": "Unavailable", "common.source": "Source", "common.view": "View", "common.open": "Open",
  "dash.title": "Your benefit overview", "dash.start": "Start an investigation", "dash.empty": "No investigation yet", "dash.emptyBody": "Complete onboarding and start an investigation to see which schemes fit your situation.",
  "dash.eligible": "Eligible / likely", "dash.needInfo": "Need more info", "dash.notNow": "Not eligible now", "dash.openTasks": "Open tasks", "dash.next": "Next best action",
  "onb.title": "Tell us about your situation", "onb.s1": "Basics", "onb.s2": "Education & work", "onb.s3": "Household", "onb.s4": "Documents held", "onb.s5": "Review & consent",
  "onb.consent": "I consent to NYAYA-LENS processing my profile and documents (including AI-assisted explanation, when an AI provider is connected) to investigate benefits. I can withdraw this in Settings.",
  "onb.finish": "Save and continue", "onb.saved": "Autosaved", "onb.persona": "Load a fictional demo persona", "onb.optional": "Optional — leave blank if unsure. Unknown is fine.",
  "onb.docsHeld": "Which documents do you already hold?",
  "inv.title": "Investigation", "inv.workflow": "Live agent workflow", "inv.evidence": "Evidence & sources", "inv.missing": "Missing information", "inv.case": "Case & profile",
  "inv.run": "Run investigation", "inv.rerun": "Re-run", "inv.retryNode": "Retry from failed step", "inv.continueUnknown": "Continue with unknowns", "inv.answer": "Answer & continue",
  "docs.title": "Documents", "docs.drop": "Drag & drop a PDF, image or text file here, or choose a file", "docs.confirmFields": "Confirm extracted values", "docs.sample": "Fictional sample documents",
  "plan.title": "Action plan", "plan.why": "Why prioritized", "plan.notes": "Notes", "plan.blocked": "Blocked until dependencies are done",
  "task.TODO": "To do", "task.IN_PROGRESS": "In progress", "task.WAITING": "Waiting", "task.COMPLETED": "Completed", "task.BLOCKED": "Blocked",
  "disc.title": "Discover schemes", "disc.placeholder": "Describe your situation, e.g. “I am a girl studying in college from a government school”", "disc.search": "Search",
  "met.eligConf": "Eligibility confidence", "met.docComp": "Document completeness", "met.appReady": "Application readiness",
  "settings.title": "Settings", "settings.privacy": "Privacy & consent", "settings.export": "Export my data", "settings.delete": "Request account deletion", "settings.lang": "Language",
  "notif.title": "Notifications", "notif.markAll": "Mark all read", "notif.empty": "No notifications yet.",
  "profile.title": "Profile", "help.title": "Help",
} as const;
export type Key = keyof typeof EN;

interface Ctx { lang: Lang; t: (k: Key) => string; pick: (en: string, ta?: string | null) => string }
const value: Ctx = { lang: "en", t: (k) => EN[k], pick: (en) => en };
const I18n = createContext<Ctx>(value);

/** English only. (Keeps the t()/pick() API so copy stays centralised.) */
export function I18nProvider({ children }: { children: ReactNode }) {
  return <I18n.Provider value={value}>{children}</I18n.Provider>;
}
export const useI18n = () => useContext(I18n);
