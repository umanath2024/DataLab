import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AnswerResult, AnswerSubmission, AppRole, DashboardData, QuestionDocument, QuestionStatus,
  QuestionSummary, StudentQuestion, Gamification, DailyChallenge, ReviewQueue, SkillProfile, DiagnosticState, DiagnosticNext, DiagnosticListItem, DiagnosticReport, LearningPlan, Recommendation, ProfileSections, AlgorithmAdmin, Analytics, Topic, UsageStats, ClientPlatform,
} from "@satdl/types";

/**
 * Typed wrapper over the Supabase RPCs. Shared verbatim by web and mobile.
 * All question reads/writes go through SECURITY DEFINER functions that
 * enforce publication status, entitlements, roles and answer-key secrecy on
 * the server — the client never selects from answer_keys/explanations.
 */

export class ApiError extends Error {
  constructor(message: string, public code?: string) {
    super(message);
    this.name = "ApiError";
  }
}

async function rpc<T>(sb: SupabaseClient, fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb.rpc(fn, args ?? {});
  if (error) throw new ApiError(friendly(error.message), error.code);
  return data as T;
}

function friendly(msg: string): string {
  if (/not authenticated/i.test(msg)) return "Please sign in to continue.";
  if (/rate limit/i.test(msg)) return "You're going a little fast — wait a moment and try again.";
  if (/premium/i.test(msg)) return "This question is part of premium content.";
  return msg;
}

export interface AdminQuestionRow {
  id: string;
  slug: string;
  title: string;
  status: QuestionStatus;
  topicName: string;
  difficulty: number;
  accessTier: "free" | "premium";
  version: number;
  updatedAt: string;
  attemptCount: number;
}

export interface AdminDashboard {
  total: number;
  byStatus: Record<QuestionStatus, number>;
  byTopic: { name: string; count: number }[];
  recent: { id: string; title: string; action: string; at: string; actor: string | null }[];
}

export interface QuestionHistory {
  versions: { version: number; createdAt: string; createdBy: string | null }[];
  reviews: { fromStatus: string; toStatus: string; comment: string | null; createdAt: string; reviewer: string | null }[];
}

function localTz(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Chicago"; } catch { return "America/Chicago"; }
}

export function createApi(sb: SupabaseClient, client?: ClientPlatform) {
  return {
    // ---------- student ----------
    listTopics: () => rpc<Topic[]>(sb, "list_topics"),
    listQuestions: (topicSlug?: string | null) => rpc<QuestionSummary[]>(sb, "list_questions", { p_topic: topicSlug ?? null }),
    getQuestion: (slug: string) => rpc<StudentQuestion>(sb, "get_question", { p_slug: slug }),
    submitAnswer: (s: AnswerSubmission) =>
      rpc<AnswerResult>(sb, "submit_answer", {
        p_question_id: s.questionId,
        p_selected_label: s.selectedLabel ?? null,
        p_numeric_response: s.numericResponse ?? null,
        p_time_spent_ms: Math.max(0, Math.round(s.timeSpentMs)),
        p_interactions: s.interactions ?? {},
        p_client: client ?? null,
      }),
    getReview: (questionId: string) =>
      rpc<{ result: AnswerResult; attempts: { isCorrect: boolean; createdAt: string; response: string | null }[] } | null>(
        sb, "get_review", { p_question_id: questionId }),
    getDashboard: () => rpc<DashboardData>(sb, "get_dashboard"),
    getGamification: (tz?: string) => rpc<Gamification>(sb, "get_gamification", { p_tz: tz ?? localTz() }),
    getSkillProfile: () => rpc<SkillProfile>(sb, "get_skill_profile"),
    getReviewQueue: () => rpc<ReviewQueue>(sb, "get_review_queue"),
    // Diagnostic "Discover your data skills" (phase 2)
    listDiagnostics: () => rpc<DiagnosticListItem[]>(sb, "list_diagnostics"),
    startDiagnostic: () => rpc<DiagnosticState>(sb, "start_diagnostic"),
    restartDiagnostic: () => rpc<DiagnosticState>(sb, "restart_diagnostic"),
    nextDiagnosticQuestion: (id: string) => rpc<DiagnosticNext | null>(sb, "next_diagnostic_question", { p_id: id }),
    recordDiagnosticResponse: (id: string, questionId: string, attemptId: string) =>
      rpc<DiagnosticState>(sb, "record_diagnostic_response", { p_id: id, p_question_id: questionId, p_attempt_id: attemptId }),
    getDiagnosticReport: (id: string) => rpc<DiagnosticReport>(sb, "get_diagnostic_report", { p_id: id }),
    // Learning path and recommendations (phase 3)
    getLearningPlan: () => rpc<LearningPlan>(sb, "get_learning_plan"),
    getRecommendations: () => rpc<Recommendation[]>(sb, "get_recommendations"),
    dismissRecommendation: (id: string) => rpc<boolean>(sb, "dismiss_recommendation", { p_id: id }),
    // Student profile (phase 4)
    getProfileSections: () => rpc<ProfileSections>(sb, "get_profile_sections"),
    saveProfileSection: (section: string, data: Record<string, unknown>) =>
      rpc<ProfileSections>(sb, "save_profile_section", { p_section: section, p_data: data }),
    exportLearningData: () => rpc<Record<string, unknown>>(sb, "export_my_learning_data"),
    requestAccountDeletion: () => rpc<{ requested: boolean; status: string }>(sb, "request_account_deletion"),
    // Staff controls and aggregate analytics (phase 5)
    adminGetAlgorithmConfig: () => rpc<AlgorithmAdmin>(sb, "admin_get_algorithm_config"),
    adminPublishAlgorithmVersion: (version: string, description: string, config: Record<string, unknown>, reason: string) =>
      rpc<AlgorithmAdmin>(sb, "admin_publish_algorithm_version", { p_version: version, p_description: description, p_config: config, p_reason: reason }),
    adminSetCategoryWeight: (category: string, skill: string, weight: number, reason: string) =>
      rpc<AlgorithmAdmin>(sb, "admin_set_category_weight", { p_category: category, p_skill: skill, p_weight: weight, p_reason: reason }),
    adminAnalytics: (days: number) => rpc<Analytics>(sb, "admin_analytics", { p_days: days }),
    getDailyChallenge: () => rpc<DailyChallenge | null>(sb, "get_daily_challenge", { p_tz: localTz() }),
    toggleBookmark: (questionId: string) => rpc<boolean>(sb, "toggle_bookmark", { p_question_id: questionId }),
    myRoles: () => rpc<AppRole[]>(sb, "get_my_roles"),
    updateProfile: (displayName: string) => rpc<void>(sb, "update_my_profile", { p_display_name: displayName }),

    // ---------- staff ----------
    adminDashboard: () => rpc<AdminDashboard>(sb, "admin_dashboard"),
    adminListQuestions: (status?: QuestionStatus | null, search?: string | null) =>
      rpc<AdminQuestionRow[]>(sb, "admin_list_questions", { p_status: status ?? null, p_search: search ?? null }),
    adminGetQuestion: (id: string) => rpc<QuestionDocument>(sb, "admin_get_question", { p_id: id }),
    adminSaveQuestion: (doc: QuestionDocument) => rpc<{ id: string; version: number }>(sb, "admin_save_question", { p_doc: doc }),
    adminTransition: (id: string, to: QuestionStatus, comment?: string) =>
      rpc<{ status: QuestionStatus }>(sb, "admin_transition_question", { p_id: id, p_to: to, p_comment: comment ?? null }),
    adminHistory: (id: string) => rpc<QuestionHistory>(sb, "admin_question_history", { p_id: id }),
    adminRestoreVersion: (id: string, version: number) =>
      rpc<{ id: string; version: number }>(sb, "admin_restore_version", { p_id: id, p_version: version }),
    adminSetRole: (email: string, role: AppRole, grant: boolean) =>
      rpc<void>(sb, "admin_set_role", { p_email: email, p_role: role, p_grant: grant }),
    adminUsageStats: (days = 30, includeTest = false, tz?: string) =>
      rpc<UsageStats>(sb, "admin_usage_stats", { p_days: days, p_include_test: includeTest, p_tz: tz ?? "America/Chicago" }),
    adminLog: (action: string, entityId: string | null, details: Record<string, unknown>) =>
      rpc<void>(sb, "admin_log", { p_action: action, p_entity_id: entityId, p_details: details }),
  };
}

export type Api = ReturnType<typeof createApi>;
