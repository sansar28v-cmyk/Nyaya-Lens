// Deterministic eligibility rule engine. No LLM, no I/O. This is the ONLY place that decides criterion status.
export type Status = "MET" | "NOT_MET" | "UNKNOWN" | "NEEDS_VERIFICATION" | "NOT_APPLICABLE";
export type Operator = "eq" | "neq" | "lt" | "lte" | "gt" | "gte" | "in" | "not_in" | "exists" | "between";

export interface Rule {
  rule_id: string;
  field: string;
  operator: Operator;
  value: unknown;
  unit?: string | null;
  source_id: string;
  required_evidence: string[];
  verification_status: string;
  applies_if?: { field: string; operator: Operator; value: unknown } | null;
  description?: string;
}

export interface DocInput {
  id: string;
  type: string;
  confirmed: boolean;
  /** confirmed field values only */
  fields: Record<string, unknown>;
}

export interface Evaluation {
  rule_id: string;
  status: Status;
  reason: string;
  evidence_refs: string[];
  confidence: number;
  source_id: string;
  evaluated_at: string;
  user_data_used: Record<string, unknown>;
}

export type Profile = Record<string, unknown>;

export function derive(profile: Profile): Profile {
  const p = { ...profile };
  const wet = typeof p.land_wet_acres === "number" ? p.land_wet_acres : undefined;
  const dry = typeof p.land_dry_acres === "number" ? p.land_dry_acres : undefined;
  if (p.owns_agri_land === false) p.land_total_acres = 0;
  else if (wet !== undefined || dry !== undefined) p.land_total_acres = (wet ?? 0) + (dry ?? 0);
  return p;
}

const present = (v: unknown) => v !== undefined && v !== null && v !== "";
const norm = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : v);

export function compare(op: Operator, actual: unknown, expected: unknown): boolean {
  switch (op) {
    case "eq": return norm(actual) === norm(expected);
    case "neq": return norm(actual) !== norm(expected);
    case "lt": return Number(actual) < Number(expected);
    case "lte": return Number(actual) <= Number(expected);
    case "gt": return Number(actual) > Number(expected);
    case "gte": return Number(actual) >= Number(expected);
    case "in": return Array.isArray(expected) && expected.map(norm).includes(norm(actual));
    case "not_in": return Array.isArray(expected) && !expected.map(norm).includes(norm(actual));
    case "exists": return present(actual);
    case "between": {
      if (!Array.isArray(expected) || expected.length !== 2) return false;
      const n = Number(actual);
      return n >= Number(expected[0]) && n <= Number(expected[1]);
    }
    default: return false;
  }
}

function fmt(v: unknown, unit?: string | null) {
  if (Array.isArray(v)) return v.join(" – ");
  if (typeof v === "number" && unit === "₹") return `₹${v.toLocaleString("en-IN")}`;
  return unit && unit !== "₹" ? `${v} ${unit}` : String(v);
}
const OP_TEXT: Record<Operator, string> = {
  eq: "equal to", neq: "not equal to", lt: "below", lte: "at most", gt: "above", gte: "at least",
  in: "one of", not_in: "none of", exists: "provided", between: "between",
};

export function evaluate(rule: Rule, profileIn: Profile, documents: DocInput[], fieldSources: Record<string, string> = {}): Evaluation {
  const profile = derive(profileIn);
  const at = new Date().toISOString();
  const base = { rule_id: rule.rule_id, source_id: rule.source_id, evaluated_at: at };

  // 1. applicability
  if (rule.applies_if) {
    const a = profile[rule.applies_if.field];
    if (!present(a)) {
      return { ...base, status: "UNKNOWN", reason: `Cannot tell whether this criterion applies: "${rule.applies_if.field}" is not known.`, evidence_refs: [], confidence: 0, user_data_used: {} };
    }
    if (!compare(rule.applies_if.operator, a, rule.applies_if.value)) {
      return { ...base, status: "NOT_APPLICABLE", reason: `Not applicable: "${rule.applies_if.field}" is ${String(a)}.`, evidence_refs: [`profile:${rule.applies_if.field}`], confidence: 1, user_data_used: { [rule.applies_if.field]: a } };
    }
  }

  // 2. missing data => UNKNOWN (never ineligible)
  const actual = profile[rule.field];
  if (!present(actual)) {
    return { ...base, status: "UNKNOWN", reason: `No value for "${rule.field}" yet, so this cannot be judged. Unknown is not the same as ineligible.`, evidence_refs: [], confidence: 0, user_data_used: {} };
  }

  const used = { [rule.field]: actual };
  const ok = compare(rule.operator, actual, rule.value);
  const need = `${OP_TEXT[rule.operator]} ${rule.operator === "exists" ? "" : fmt(rule.value, rule.unit)}`.trim();
  const source = fieldSources[rule.field];
  const profRef = `profile:${rule.field}`;

  // 3. documents of an acceptable type that are CONFIRMED
  const docs = documents.filter((d) => d.confirmed && rule.required_evidence.includes(d.type));

  if (!ok) {
    const fromDoc = source?.startsWith("document:");
    return { ...base, status: "NOT_MET", reason: `Requirement: ${need}. Your value: ${fmt(actual, rule.unit)}.`, evidence_refs: [profRef, ...docs.map((d) => `document:${d.id}`)], confidence: fromDoc ? 0.97 : 0.9, user_data_used: used };
  }

  if (rule.required_evidence.length === 0) {
    return { ...base, status: "MET", reason: `Requirement ${need}; your value ${fmt(actual, rule.unit)} satisfies it (self-declared).`, evidence_refs: [profRef], confidence: 0.85, user_data_used: used };
  }

  if (docs.length > 0) {
    const conflict = docs.find((d) => present(d.fields[rule.field]) && !compare(rule.operator, d.fields[rule.field], rule.value));
    if (conflict) {
      return { ...base, status: "NEEDS_VERIFICATION", reason: `Your declared value satisfies the rule, but the confirmed document shows ${fmt(conflict.fields[rule.field], rule.unit)}. Resolve the conflict.`, evidence_refs: [profRef, `document:${conflict.id}`], confidence: 0.4, user_data_used: used };
    }
    return { ...base, status: "MET", reason: `Requirement ${need}; ${fmt(actual, rule.unit)} is supported by a confirmed document.`, evidence_refs: [profRef, ...docs.map((d) => `document:${d.id}`)], confidence: 0.98, user_data_used: used };
  }

  return { ...base, status: "NEEDS_VERIFICATION", reason: `Your declared value ${fmt(actual, rule.unit)} satisfies "${need}", but it is self-declared. A confirmed document is needed: ${rule.required_evidence.join(" or ")}.`, evidence_refs: [profRef], confidence: 0.6, user_data_used: used };
}

export type Overall = "ELIGIBLE" | "LIKELY_ELIGIBLE" | "INCOMPLETE" | "NOT_ELIGIBLE";

export interface SchemeSummary {
  overall: Overall;
  counts: Record<Status, number>;
  readiness: number;
  eligibilityConfidence: number;
  documentCompleteness: number;
  applicationReadiness: number;
}

/** Overall status derives ONLY from criterion statuses. */
export function summarizeScheme(evals: Pick<Evaluation, "status">[], requiredDocTypes: string[], confirmedDocTypes: string[]): SchemeSummary {
  const counts: Record<Status, number> = { MET: 0, NOT_MET: 0, UNKNOWN: 0, NEEDS_VERIFICATION: 0, NOT_APPLICABLE: 0 };
  for (const e of evals) counts[e.status]++;
  const applicable = evals.length - counts.NOT_APPLICABLE;
  let overall: Overall;
  if (counts.NOT_MET > 0) overall = "NOT_ELIGIBLE";
  else if (counts.UNKNOWN > 0) overall = "INCOMPLETE";
  else if (counts.NEEDS_VERIFICATION > 0) overall = "LIKELY_ELIGIBLE";
  else overall = "ELIGIBLE";
  const readiness = applicable === 0 ? 0 : counts.MET / applicable;
  const eligibilityConfidence = applicable === 0 ? 0 : (counts.MET + counts.NEEDS_VERIFICATION * 0.6) / applicable;
  const have = requiredDocTypes.filter((t) => confirmedDocTypes.includes(t)).length;
  const documentCompleteness = requiredDocTypes.length === 0 ? 1 : have / requiredDocTypes.length;
  const totalReq = applicable + requiredDocTypes.length;
  const applicationReadiness = totalReq === 0 ? 0 : (counts.MET + have) / totalReq;
  return { overall, counts, readiness, eligibilityConfidence, documentCompleteness, applicationReadiness };
}
