import {
  pgTable, uuid, text, timestamp, jsonb, integer, boolean, real, index, uniqueIndex, bigserial,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  isDemo: boolean("is_demo").notNull().default(false),
  language: text("language").notNull().default("en"),
  resetTokenHash: text("reset_token_hash"),
  resetExpiresAt: timestamp("reset_expires_at", { withTimezone: true }),
  deletionRequestedAt: timestamp("deletion_requested_at", { withTimezone: true }),
  createdAt: created(),
});

export const userProfiles = pgTable("user_profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
  fieldSources: jsonb("field_sources").$type<Record<string, string>>().notNull().default({}),
  onboardingStep: integer("onboarding_step").notNull().default(1),
  onboardingComplete: boolean("onboarding_complete").notNull().default(false),
  personaLabel: text("persona_label"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userConsents = pgTable("user_consents", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  purpose: text("purpose").notNull(),
  granted: boolean("granted").notNull(),
  version: text("version").notNull().default("v1"),
  createdAt: created(),
}, (t) => [index("consent_user_idx").on(t.userId, t.purpose)]);

export const schemes = pgTable("schemes", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  nameTa: text("name_ta"),
  level: text("level").notNull(),
  state: text("state"),
  category: text("category").notNull(),
  department: text("department").notNull(),
  summary: text("summary").notNull(),
  benefitText: text("benefit_text").notNull(),
  benefitAnnualValue: integer("benefit_annual_value").notNull().default(0),
  applyUrl: text("apply_url").notNull(),
  deadlineNote: text("deadline_note"),
  urgency: integer("urgency").notNull().default(1),
  status: text("status").notNull().default("ACTIVE"),
  verificationStatus: text("verification_status").notNull().default("DEMO_UNVERIFIED"),
  lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true }),
  lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }).notNull().defaultNow(),
  keywords: text("keywords").notNull().default(""),
  createdAt: created(),
}, (t) => [index("schemes_state_idx").on(t.state), index("schemes_cat_idx").on(t.category)]);

export const schemeSources = pgTable("scheme_sources", {
  id: text("id").primaryKey(),
  schemeId: text("scheme_id").notNull().references(() => schemes.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  url: text("url").notNull(),
  publisher: text("publisher").notNull(),
  lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
  httpStatus: integer("http_status"),
  reachable: boolean("reachable"),
  verificationStatus: text("verification_status").notNull().default("DEMO_UNVERIFIED"),
}, (t) => [index("sources_scheme_idx").on(t.schemeId)]);

export const schemeEligibilityRules = pgTable("scheme_eligibility_rules", {
  id: id(),
  schemeId: text("scheme_id").notNull().references(() => schemes.id, { onDelete: "cascade" }),
  ruleId: text("rule_id").notNull(),
  field: text("field").notNull(),
  operator: text("operator").notNull(),
  value: jsonb("value").$type<unknown>(),
  unit: text("unit"),
  sourceId: text("source_id").notNull(),
  requiredEvidence: jsonb("required_evidence").$type<string[]>().notNull().default([]),
  appliesIf: jsonb("applies_if").$type<{ field: string; operator: string; value: unknown } | null>(),
  verificationStatus: text("verification_status").notNull().default("DEMO_UNVERIFIED"),
  description: text("description").notNull(),
  descriptionTa: text("description_ta"),
}, (t) => [uniqueIndex("rules_unique").on(t.schemeId, t.ruleId)]);

export const schemeDocuments = pgTable("scheme_documents", {
  id: id(),
  schemeId: text("scheme_id").notNull().references(() => schemes.id, { onDelete: "cascade" }),
  docType: text("doc_type").notNull(),
  label: text("label").notNull(),
  required: boolean("required").notNull().default(true),
}, (t) => [uniqueIndex("scheme_docs_unique").on(t.schemeId, t.docType)]);

export const cases = pgTable("cases", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  status: text("status").notNull().default("OPEN"),
  latestRunId: uuid("latest_run_id"),
  createdAt: created(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("cases_user_idx").on(t.userId)]);

export const caseSchemes = pgTable("case_schemes", {
  id: id(),
  caseId: uuid("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
  schemeId: text("scheme_id").notNull().references(() => schemes.id, { onDelete: "cascade" }),
  overallStatus: text("overall_status").notNull(),
  readiness: real("readiness").notNull().default(0),
  eligibilityConfidence: real("eligibility_confidence").notNull().default(0),
  documentCompleteness: real("document_completeness").notNull().default(0),
  applicationReadiness: real("application_readiness").notNull().default(0),
  rank: integer("rank"),
  rationale: text("rationale"),
  counts: jsonb("counts").$type<Record<string, number>>().notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("case_schemes_unique").on(t.caseId, t.schemeId)]);

export const eligibilityEvaluations = pgTable("eligibility_evaluations", {
  id: id(),
  caseId: uuid("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
  schemeId: text("scheme_id").notNull().references(() => schemes.id, { onDelete: "cascade" }),
  ruleId: text("rule_id").notNull(),
  status: text("status").notNull(),
  reason: text("reason").notNull(),
  evidenceRefs: jsonb("evidence_refs").$type<string[]>().notNull().default([]),
  confidence: real("confidence").notNull().default(0),
  sourceId: text("source_id"),
  userDataUsed: jsonb("user_data_used").$type<Record<string, unknown>>().notNull().default({}),
  runId: uuid("run_id"),
  evaluatedAt: timestamp("evaluated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("evals_unique").on(t.caseId, t.schemeId, t.ruleId)]);

export const documents = pgTable("documents", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  storagePath: text("storage_path").notNull(),
  docType: text("doc_type"),
  classificationConfidence: real("classification_confidence"),
  status: text("status").notNull().default("PROCESSING"),
  extractedText: text("extracted_text"),
  ocrMethod: text("ocr_method"),
  error: text("error"),
  createdAt: created(),
}, (t) => [index("docs_user_idx").on(t.userId)]);

export const extractedDocumentFields = pgTable("extracted_document_fields", {
  id: id(),
  documentId: uuid("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }),
  field: text("field").notNull(),
  label: text("label").notNull(),
  value: text("value"),
  confidence: real("confidence").notNull().default(0),
  confirmed: boolean("confirmed").notNull().default(false),
  confirmedValue: text("confirmed_value"),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
}, (t) => [index("fields_doc_idx").on(t.documentId)]);

export const documentSchemeMappings = pgTable("document_scheme_mappings", {
  id: id(),
  documentId: uuid("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }),
  schemeId: text("scheme_id").notNull().references(() => schemes.id, { onDelete: "cascade" }),
  ruleId: text("rule_id").notNull(),
  relation: text("relation").notNull().default("SUPPORTS"),
  createdAt: created(),
}, (t) => [index("map_doc_idx").on(t.documentId)]);

export const actionPlans = pgTable("action_plans", {
  id: id(),
  caseId: uuid("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  summary: text("summary").notNull(),
  summaryMode: text("summary_mode").notNull().default("simulation"),
  runId: uuid("run_id"),
  isCurrent: boolean("is_current").notNull().default(true),
  createdAt: created(),
}, (t) => [index("plans_case_idx").on(t.caseId)]);

export const tasks = pgTable("tasks", {
  id: id(),
  caseId: uuid("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
  planId: uuid("plan_id"),
  dedupeKey: text("dedupe_key").notNull(),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  titleTa: text("title_ta"),
  description: text("description").notNull().default(""),
  descriptionTa: text("description_ta"),
  status: text("status").notNull().default("TODO"),
  priority: real("priority").notNull().default(0),
  whyPrioritized: text("why_prioritized").notNull().default(""),
  whyTa: text("why_ta"),
  dependsOn: jsonb("depends_on").$type<string[]>().notNull().default([]),
  schemeIds: jsonb("scheme_ids").$type<string[]>().notNull().default([]),
  docType: text("doc_type"),
  fieldKey: text("field_key"),
  notes: text("notes"),
  evidenceDocumentId: uuid("evidence_document_id"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: created(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("tasks_unique").on(t.caseId, t.dedupeKey)]);

export const agentRuns = pgTable("agent_runs", {
  id: id(),
  caseId: uuid("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull().default("FULL"),
  status: text("status").notNull().default("QUEUED"),
  mode: text("mode").notNull().default("SIMULATION"),
  trigger: text("trigger"),
  state: jsonb("state").$type<Record<string, unknown>>().notNull().default({}),
  scope: jsonb("scope").$type<Record<string, unknown>>().notNull().default({}),
  currentNode: text("current_node"),
  failedNode: text("failed_node"),
  loopCount: integer("loop_count").notNull().default(0),
  toolCallCount: integer("tool_call_count").notNull().default(0),
  retryCount: integer("retry_count").notNull().default(0),
  nodeTimings: jsonb("node_timings").$type<Record<string, number>>().notNull().default({}),
  error: text("error"),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [index("runs_case_idx").on(t.caseId)]);

export const agentEvents = pgTable("agent_events", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  runId: uuid("run_id").notNull().references(() => agentRuns.id, { onDelete: "cascade" }),
  caseId: uuid("case_id").notNull(),
  seq: integer("seq").notNull(),
  type: text("type").notNull(),
  agent: text("agent"),
  message: text("message").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: created(),
}, (t) => [index("events_run_idx").on(t.runId, t.seq)]);

export const investigationEvidence = pgTable("investigation_evidence", {
  id: id(),
  caseId: uuid("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
  runId: uuid("run_id"),
  schemeId: text("scheme_id"),
  ruleId: text("rule_id"),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  detail: text("detail").notNull().default(""),
  ref: jsonb("ref").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: created(),
}, (t) => [index("evidence_case_idx").on(t.caseId)]);

export const notifications = pgTable("notifications", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  caseId: uuid("case_id"),
  type: text("type").notNull(),
  title: text("title").notNull(),
  titleTa: text("title_ta"),
  body: text("body").notNull(),
  bodyTa: text("body_ta"),
  read: boolean("read").notNull().default(false),
  createdAt: created(),
}, (t) => [index("notif_user_idx").on(t.userId)]);

export const reassessmentEvents = pgTable("reassessment_events", {
  id: id(),
  caseId: uuid("case_id").notNull().references(() => cases.id, { onDelete: "cascade" }),
  trigger: text("trigger").notNull(),
  changed: jsonb("changed").$type<Record<string, unknown>>().notNull().default({}),
  affectedSchemeIds: jsonb("affected_scheme_ids").$type<string[]>().notNull().default([]),
  runId: uuid("run_id"),
  createdAt: created(),
});

export const auditLogs = pgTable("audit_logs", {
  id: id(),
  userId: uuid("user_id"),
  action: text("action").notNull(),
  entity: text("entity"),
  entityId: text("entity_id"),
  meta: jsonb("meta").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: created(),
});
