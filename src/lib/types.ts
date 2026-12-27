export interface CaseDetail {
  case: { id: string; title: string; status: string; latestRunId: string | null; createdAt: string };
  schemes: { schemeId: string; overallStatus: string; readiness: number; eligibilityConfidence: number; documentCompleteness: number; applicationReadiness: number; rank: number | null; rationale: string | null; counts: Record<string, number>; scheme: { id: string; name: string; nameTa: string | null; level: string; state: string | null; category: string; benefitText: string; benefitAnnualValue: number; verificationStatus: string; applyUrl: string }; sources: { id: string; title: string; url: string }[] }[];
  evaluations: { schemeId: string; ruleId: string; status: string; reason: string; evidenceRefs: string[]; confidence: number; sourceId: string | null; userDataUsed: Record<string, unknown>; evaluatedAt: string }[];
  tasks: TaskRow[];
  evidence: { id: string; kind: string; title: string; detail: string; schemeId: string | null; ref: Record<string, unknown>; createdAt: string }[];
  runs: { id: string; kind: string; status: string; mode: string; trigger: string | null; failedNode: string | null; currentNode: string | null; error: string | null; startedAt: string | null; finishedAt: string | null; createdAt: string; loopCount: number }[];
  plan: { version: number; summary: string; summaryMode: string; createdAt: string } | null;
  profile: { data: Record<string, unknown>; fieldSources: Record<string, string> } | null;
  pendingQuestions: { field: string; question: string; question_ta: string }[];
  latestRun: { id: string; status: string; mode: string; failedNode: string | null; error: string | null } | null;
}
export interface TaskRow {
  id: string; dedupeKey: string; kind: string; title: string; titleTa: string | null; description: string; descriptionTa: string | null; status: string; priority: number;
  whyPrioritized: string; whyTa: string | null; dependsOn: string[]; schemeIds: string[]; docType: string | null; fieldKey: string | null; notes: string | null; completedAt: string | null;
}
export interface AgentEvent { id: number; runId: string; seq: number; type: string; agent: string | null; message: string; payload: Record<string, unknown>; createdAt: string }
export const caseKey = ["case", "latest"] as const;
