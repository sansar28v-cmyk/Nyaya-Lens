import type { Evaluation, Overall, Status } from "../rules";

export type NodeName = "profile" | "discovery" | "eligibility" | "document" | "strategy" | "verification" | "finalize";
export const NODE_ORDER: NodeName[] = ["profile", "discovery", "eligibility", "document", "strategy", "verification", "finalize"];
export const NODE_LABEL: Record<NodeName, string> = {
  profile: "ProfileAgent", discovery: "DiscoveryAgent", eligibility: "EligibilityInvestigator", document: "DocumentAgent",
  strategy: "StrategyAgent", verification: "VerificationCritic", finalize: "Finalize",
};

export interface EvalRow extends Evaluation {
  scheme_id: string; field: string; rule_text: string; required_evidence: string[]; gap_field: string; operator: string; expected: unknown; unit?: string | null; rule_verification: string;
}
export interface SchemeMeta {
  id: string; name: string; nameTa: string | null; value: number; urgency: number; verification: string; source_url: string;
  required_docs: { type: string; label: string }[];
}
export interface SchemeReport {
  scheme_id: string; reused: boolean; evaluations: EvalRow[]; overall: Overall; counts: Record<Status, number>;
  readiness: number; eligibility_confidence: number; document_completeness: number; application_readiness: number;
}
export interface DocInv { id: string; type: string | null; status: string; filename: string; fields: Record<string, unknown> }
export interface GapReport {
  missing_docs: { doc_type: string; label: string; scheme_ids: string[] }[];
  missing_fields: { field: string; scheme_ids: string[] }[];
  needs_verification: { scheme_id: string; rule_id: string; doc_types: string[] }[];
  pending_confirmation: { document_id: string; filename: string }[];
}
export interface TaskDraft {
  dedupe_key: string; kind: "PROVIDE_INFO" | "OBTAIN_DOCUMENT" | "UPLOAD_DOCUMENT" | "CONFIRM_DOCUMENT" | "APPLY";
  title: string; title_ta: string; description: string; description_ta: string; priority: number; why: string; why_ta: string;
  depends_on: string[]; scheme_ids: string[]; doc_type?: string; field_key?: string;
}
export interface PlanDraft {
  tasks: TaskDraft[]; summary: string; summary_mode: "ai" | "simulation";
  ranking: { scheme_id: string; score: number; rank: number | null; rationale: string }[];
}
export interface VerificationReport {
  passed: boolean; checked_at: string; issues: { node: NodeName; scheme_id?: string; message: string }[]; warnings: string[];
}
export interface PendingQuestion { field: string; question: string; question_ta: string }

export interface RunFaults { fail_node_once?: NodeName; fail_node_always?: NodeName; unsupported_claim_once?: boolean; unsupported_claim_always?: boolean; invalid_plan_once?: boolean }

export interface RunState {
  case_id: string; user_id: string; kind: "FULL" | "REASSESS"; scope_scheme_ids: string[] | null; trigger: string | null;
  profile: Record<string, unknown>; field_sources: Record<string, string>;
  candidate_schemes: { scheme_id: string; score: number; reasons: string[] }[];
  scheme_meta: Record<string, SchemeMeta>;
  eligibility_reports: Record<string, SchemeReport>;
  document_inventory: DocInv[]; gap_report: GapReport | null; action_plan: PlanDraft | null; verification_report: VerificationReport | null;
  pending_user_questions: PendingQuestion[]; skip_questions: boolean;
  iteration_count: number; tool_call_count: number; llm_call_count: number; errors: string[]; faults_consumed: string[];
}

export function initialState(p: { case_id: string; user_id: string; kind: "FULL" | "REASSESS"; scope: string[] | null; trigger: string | null }): RunState {
  return {
    case_id: p.case_id, user_id: p.user_id, kind: p.kind, scope_scheme_ids: p.scope, trigger: p.trigger,
    profile: {}, field_sources: {}, candidate_schemes: [], scheme_meta: {}, eligibility_reports: {}, document_inventory: [],
    gap_report: null, action_plan: null, verification_report: null, pending_user_questions: [], skip_questions: false,
    iteration_count: 0, tool_call_count: 0, llm_call_count: 0, errors: [], faults_consumed: [],
  };
}
