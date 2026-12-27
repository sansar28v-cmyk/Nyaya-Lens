// Pure strategy logic: ranking + action-plan construction. Deterministic. No I/O.
import { DOC_TYPES, FIELD_MAP } from "../profile-fields";
import type { DocInv, PlanDraft, SchemeMeta, SchemeReport, TaskDraft } from "./types";

export function schemeScore(meta: SchemeMeta, r: SchemeReport) {
  const benefit = Math.min(meta.value / 60000, 1);
  return 0.35 * r.readiness + 0.2 * r.eligibility_confidence + 0.25 * benefit + 0.2 * (meta.urgency / 3);
}

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const docName = (t: string, ta = false) => (ta ? DOC_TYPES[t]?.labelTa : DOC_TYPES[t]?.label) ?? t;

export function buildPlan(input: {
  reports: Record<string, SchemeReport>; meta: Record<string, SchemeMeta>; profile: Record<string, unknown>;
  inventory: DocInv[]; faultInvalid?: boolean;
}): PlanDraft {
  const { reports, meta, profile, inventory } = input;
  const held = new Set<string>(Array.isArray(profile.documents_held) ? (profile.documents_held as string[]) : []);
  const active = Object.values(reports).filter((r) => r.overall !== "NOT_ELIGIBLE");
  const score = Object.fromEntries(active.map((r) => [r.scheme_id, schemeScore(meta[r.scheme_id], r)]));
  const confirmedTypes = new Set(inventory.filter((d) => d.status === "CONFIRMED" && d.type).map((d) => d.type as string));
  const tasks = new Map<string, TaskDraft & { _schemes: Set<string> }>();

  const upsert = (t: Omit<TaskDraft, "scheme_ids" | "priority" | "why" | "why_ta">, schemeId: string) => {
    const ex = tasks.get(t.dedupe_key);
    if (ex) { ex._schemes.add(schemeId); return ex; }
    const n = { ...t, scheme_ids: [], priority: 0, why: "", why_ta: "", _schemes: new Set([schemeId]) };
    tasks.set(t.dedupe_key, n);
    return n;
  };
  const gapKeysByScheme: Record<string, string[]> = {};
  const needDoc = (schemeId: string, type: string) => {
    if (confirmedTypes.has(type)) return;
    const keys = (gapKeysByScheme[schemeId] ??= []);
    const pending = inventory.find((d) => d.type === type && d.status === "NEEDS_CONFIRMATION");
    if (pending) {
      const k = `confirm:${pending.id}`;
      upsert({ dedupe_key: k, kind: "CONFIRM_DOCUMENT", title: `Review and confirm the values read from "${pending.filename}"`, title_ta: `"${pending.filename}" இலிருந்து எடுத்த மதிப்புகளைச் சரிபார்த்து உறுதிசெய்யவும்`, description: "Extracted values are never applied to your profile until you confirm them.", description_ta: "நீங்கள் உறுதிசெய்யும் வரை எடுக்கப்பட்ட மதிப்புகள் உங்கள் சுயவிவரத்தில் சேராது.", depends_on: [], doc_type: type }, schemeId);
      keys.push(k);
      return;
    }
    const up = `upload:${type}`;
    const deps: string[] = [];
    if (!held.has(type)) {
      const ob = `obtain:${type}`;
      upsert({ dedupe_key: ob, kind: "OBTAIN_DOCUMENT", title: `Obtain your ${docName(type)}`, title_ta: `உங்கள் ${docName(type, true)} பெறவும்`, description: `You indicated you do not hold this yet. Apply at the issuing office (e.g. e-Sevai / taluk office) and mark this done when you have it.`, description_ta: "இது உங்களிடம் இல்லை என்று தெரிவித்துள்ளீர்கள். வழங்கும் அலுவலகத்தில் விண்ணப்பித்து, கிடைத்ததும் இதை முடிந்ததாகக் குறிக்கவும்.", depends_on: [], doc_type: type }, schemeId);
      deps.push(ob); keys.push(ob);
    }
    upsert({ dedupe_key: up, kind: "UPLOAD_DOCUMENT", title: `Upload your ${docName(type)}`, title_ta: `உங்கள் ${docName(type, true)} பதிவேற்றவும்`, description: "Upload a PDF or image; you will confirm the extracted fields before they count as evidence.", description_ta: "PDF அல்லது படத்தைப் பதிவேற்றவும்; எடுக்கப்பட்ட விவரங்களை உறுதிசெய்த பிறகே அவை சான்றாகக் கருதப்படும்.", depends_on: deps, doc_type: type }, schemeId);
    keys.push(up);
  };

  for (const r of active) {
    const keys = (gapKeysByScheme[r.scheme_id] ??= []);
    for (const e of r.evaluations) {
      if (e.status === "UNKNOWN") {
        const f = e.gap_field;
        const lbl = FIELD_MAP[f]?.label ?? f;
        const k = `info:${f}`;
        upsert({ dedupe_key: k, kind: "PROVIDE_INFO", title: `Provide: ${lbl}`, title_ta: `வழங்கவும்: ${FIELD_MAP[f]?.labelTa ?? f}`, description: "This detail is unknown, so related criteria cannot be judged yet. Add it in your profile.", description_ta: "இந்த விவரம் தெரியவில்லை; எனவே தொடர்புடைய அளவுகோல்களை மதிப்பிட முடியவில்லை. சுயவிவரத்தில் சேர்க்கவும்.", depends_on: [], field_key: f }, r.scheme_id);
        keys.push(k);
      } else if (e.status === "NEEDS_VERIFICATION" && e.required_evidence[0]) {
        needDoc(r.scheme_id, e.required_evidence[0]);
      }
    }
    for (const d of meta[r.scheme_id].required_docs) needDoc(r.scheme_id, d.type);
  }

  // apply tasks
  for (const r of active) {
    const m = meta[r.scheme_id];
    const deps = Array.from(new Set(gapKeysByScheme[r.scheme_id] ?? []));
    const ready = deps.length === 0 && r.overall === "ELIGIBLE";
    const k = `apply:${r.scheme_id}`;
    const t = upsert({ dedupe_key: k, kind: "APPLY", title: `Apply for ${m.name}`, title_ta: `${m.nameTa ?? m.name} க்கு விண்ணப்பிக்கவும்`, description: ready ? "All checked criteria are satisfied with confirmed evidence. Apply on the official portal." : "Apply on the official portal once the steps above are complete.", description_ta: ready ? "சரிபார்க்கப்பட்ட அனைத்து அளவுகோல்களும் சான்றுகளுடன் பூர்த்தியாகியுள்ளன. அதிகாரப்பூர்வ தளத்தில் விண்ணப்பிக்கவும்." : "மேலுள்ள படிகள் முடிந்ததும் அதிகாரப்பூர்வ தளத்தில் விண்ணப்பிக்கவும்.", depends_on: deps }, r.scheme_id);
    void t;
  }

  const out: TaskDraft[] = [];
  for (const t of tasks.values()) {
    const ids = Array.from(t._schemes).filter((id) => score[id] !== undefined);
    const names = ids.map((id) => meta[id].name);
    const total = ids.reduce((a, id) => a + meta[id].value, 0);
    let p = ids.reduce((a, id) => a + score[id], 0);
    let why: string; let whyTa: string;
    if (t.kind === "APPLY") {
      const r = reports[ids[0]];
      p = score[ids[0]] * (r.overall === "ELIGIBLE" && t.depends_on.length === 0 ? 1.6 : 0.6);
      why = r.overall === "ELIGIBLE" && t.depends_on.length === 0 ? `Ready now: every applicable criterion is met with evidence. Estimated benefit ${total ? inr(total) + " per year" : "varies"}.` : `Final step for ${names[0]}; it unlocks after ${t.depends_on.length} preceding step(s).`;
      whyTa = r.overall === "ELIGIBLE" && t.depends_on.length === 0 ? "இப்போதே தயார்: பொருந்தும் அனைத்து அளவுகோல்களும் சான்றுடன் பூர்த்தி." : `முந்தைய ${t.depends_on.length} படி(கள்) முடிந்த பின் திறக்கும்.`;
    } else if (ids.length > 1) {
      p *= 1.2;
      why = `Shared evidence: this single step moves ${ids.length} schemes forward (${names.join(", ")}). Combined estimated benefit ${total ? inr(total) + " per year" : "varies"}.`;
      whyTa = `பகிரப்பட்ட சான்று: இந்த ஒரு படி ${ids.length} திட்டங்களை முன்னேற்றும் (${names.join(", ")}).`;
    } else {
      why = `Needed for ${names[0] ?? "a scheme"}${total ? ` (estimated ${inr(total)} per year)` : ""}.`;
      whyTa = `${names[0] ?? "திட்டம்"} க்குத் தேவை.`;
    }
    out.push({ dedupe_key: t.dedupe_key, kind: t.kind, title: t.title, title_ta: t.title_ta, description: t.description, description_ta: t.description_ta, priority: Math.round(p * 1000) / 1000, why, why_ta: whyTa, depends_on: t.depends_on, scheme_ids: ids, doc_type: t.doc_type, field_key: t.field_key });
  }
  out.sort((a, b) => b.priority - a.priority);
  if (input.faultInvalid && out.length) out[0] = { ...out[0], scheme_ids: ["nonexistent-scheme"] };

  const ranked = [...active].sort((a, b) => score[b.scheme_id] - score[a.scheme_id]);
  const ranking = Object.values(reports).map((r) => {
    const idx = ranked.findIndex((x) => x.scheme_id === r.scheme_id);
    return { scheme_id: r.scheme_id, score: score[r.scheme_id] ?? 0, rank: idx >= 0 ? idx + 1 : null, rationale: rationaleFor(meta[r.scheme_id], r) };
  });

  const n = (o: string) => Object.values(reports).filter((r) => r.overall === o).length;
  const top = out.find((t) => t.kind !== "APPLY") ?? out[0];
  const summary = `${n("ELIGIBLE") + n("LIKELY_ELIGIBLE")} scheme(s) look eligible or likely eligible, ${n("INCOMPLETE")} need more information, and ${n("NOT_ELIGIBLE")} do not currently match your declared profile. ${top ? `Highest-impact next step: ${top.title}.` : "No open steps."}`;
  return { tasks: out, summary, summary_mode: "simulation", ranking };
}

function rationaleFor(m: SchemeMeta, r: SchemeReport) {
  const c = r.counts;
  const bits = [`${c.MET} met`, `${c.NEEDS_VERIFICATION} need verification`, `${c.UNKNOWN} unknown`, `${c.NOT_MET} not met`];
  return `${m.name}: ${bits.join(", ")} — readiness ${Math.round(r.readiness * 100)}%.`;
}
