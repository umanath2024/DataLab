/**
 * @satdl/types — the shared contract between database RPCs, web and mobile.
 *
 * Questions travel as a single JSON document ("QuestionDocument") that is
 * stored normalized in Postgres (questions, passages, datasets, dataset_columns,
 * dataset_rows, visualizations, answer_options, answer_keys, explanations,
 * hints, question_tags) and reassembled by RPCs.
 *
 * Two shapes exist on purpose:
 *  - StudentQuestion: what students receive BEFORE submitting. It has no
 *    answer key and no explanations.
 *  - QuestionDocument: the full authoring document (staff only).
 */

export type QuestionStatus = "draft" | "pending_review" | "approved" | "published" | "archived";
export type AccessTier = "free" | "premium";
export type Difficulty = 1 | 2 | 3;
export type AnswerFormat = "multiple_choice" | "numeric";
export type AppRole = "student" | "reviewer" | "admin";

export type QuestionType =
  | "table"
  | "bar_chart"
  | "line_graph"
  | "scatterplot"
  | "passage_table"
  | "passage_graph"
  | "percent_ratio"
  | "statistical_reasoning"
  | "data_mcq"
  | "numeric_entry";

export type ColumnType = "text" | "number" | "percent";

export interface DatasetColumn {
  key: string;
  label: string;
  type: ColumnType;
  unit?: string | null;
}

export type CellValue = string | number | null;
export type DatasetRow = Record<string, CellValue>;

export interface Dataset {
  key: string;
  title: string;
  caption?: string | null;
  columns: DatasetColumn[];
  rows: DatasetRow[];
}

export type VisualizationKind = "table" | "bar" | "line" | "scatter";

/** Interactions an author can switch on per visualization. */
export interface InteractionConfig {
  sort?: boolean;
  filter?: boolean;
  highlight?: boolean;
  toggleSeries?: boolean;
  inspect?: boolean;
  /** Trend line for scatterplots (computed from original data, read-only). */
  trendLine?: boolean;
  /** A "what if" slider that scales one numeric column into a SIMULATED copy. */
  whatIf?: WhatIfConfig | null;
}

export interface WhatIfConfig {
  column: string;
  label: string;
  min: number;
  max: number;
  step: number;
  /** "scale": multiply column by value; "offset": add value to column. */
  mode: "scale" | "offset";
}

export interface VisualizationConfig {
  /** column key for categories / x axis */
  x: string;
  /** one or more numeric column keys for bars / lines / y axis */
  y: string[];
  xLabel?: string;
  yLabel?: string;
  /** optional label column for scatter points */
  pointLabel?: string;
  yMin?: number;
  yMax?: number;
}

export interface Visualization {
  kind: VisualizationKind;
  datasetKey: string;
  title?: string | null;
  config: VisualizationConfig;
  interactions: InteractionConfig;
}

export interface AnswerOption {
  label: string; // "A" | "B" | ...
  body: string;
}

export type AnswerKey =
  | { format: "multiple_choice"; correctLabel: string }
  | { format: "numeric"; value: number; tolerance: number; acceptedForms?: string[] };

export interface QuestionExplanations {
  solution: string;
  passageEvidence?: string | null;
  dataEvidence?: string | null;
  /** keyed by option label; explains why each incorrect option is wrong */
  options: Record<string, string>;
}

export interface QuestionDocument {
  id?: string;
  slug: string;
  title: string;
  satDomain: string;
  topicSlug: string;
  skillSlug: string;
  difficulty: Difficulty;
  questionType: QuestionType;
  accessTier: AccessTier;
  learningObjective: string;
  passage: string | null;
  questionText: string;
  answerFormat: AnswerFormat;
  options: AnswerOption[];
  answerKey: AnswerKey;
  explanations: QuestionExplanations;
  hints: string[];
  tags: string[];
  datasets: Dataset[];
  visualizations: Visualization[];
  referenceImagePath?: string | null;
  status?: QuestionStatus;
  version?: number;
}

/** What a student receives before answering — no key, no explanations. */
export type StudentQuestion = Omit<QuestionDocument, "answerKey" | "explanations" | "status"> & {
  id: string;
  skillName: string;
  topicName: string;
  bookmarked: boolean;
  lastAttempt: { isCorrect: boolean; createdAt: string } | null;
};

export interface AnswerSubmission {
  questionId: string;
  selectedLabel?: string | null;
  numericResponse?: string | null;
  timeSpentMs: number;
  interactions?: Record<string, number>;
}

export interface AnswerResult {
  attemptId: string | null;
  isCorrect: boolean;
  correctLabel: string | null;
  correctValue: number | null;
  explanations: QuestionExplanations;
  skillName: string;
}

export interface QuestionSummary {
  id: string;
  slug: string;
  title: string;
  topicSlug: string;
  topicName: string;
  skillName: string;
  difficulty: Difficulty;
  questionType: QuestionType;
  accessTier: AccessTier;
  locked: boolean;
  attempted: boolean;
  lastCorrect: boolean | null;
  bookmarked: boolean;
}

export interface TopicStat {
  slug: string;
  name: string;
  total: number;
  attempted: number;
  correct: number;
  accuracy: number | null;
}

export interface DashboardData {
  displayName: string | null;
  totalPublished: number;
  /** distinct published questions answered at least once */
  attemptedQuestions: number;
  /** distinct questions answered correctly at least once */
  completed: number;
  totalTimeMs: number;
  attempts: number;
  correctAttempts: number;
  accuracy: number | null;
  topics: TopicStat[];
  recent: { questionId: string; slug: string; title: string; isCorrect: boolean; createdAt: string }[];
  bookmarks: { questionId: string; slug: string; title: string }[];
  recommended: { slug: string; title: string; reason: string } | null;
}

export interface Topic {
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
  skills: { slug: string; name: string }[];
}

export interface UsageStats {
  generatedAt: string;
  days: number;
  timezone: string;
  includeTest: boolean;
  totals: {
    users: number; newUsersToday: number; newUsers7: number; newUsersPeriod: number;
    activeToday: number; active7: number; active30: number; neverPracticed: number;
    attemptsTotal: number; attemptsPeriod: number; accuracyPeriod: number | null;
    avgSecondsPerAttempt: number | null; totalPracticeHours: number | null; bookmarks: number;
    questionsPublished: number; signInsPeriod: number;
  };
  daily: { day: string; signups: number; activeUsers: number; attempts: number; correct: number }[];
  byClient: Record<string, number>;
  topics: { name: string; attempts: number; users: number; accuracy: number | null }[];
  topQuestions: { id: string; title: string; status: string; attempts: number; users: number; accuracy: number | null; avgSeconds: number | null }[];
  hardestQuestions: { id: string; title: string; attempts: number; accuracy: number | null }[];
  recentUsers: { email: string; displayName: string | null; joinedAt: string; lastSignIn: string | null; lastActive: string | null; attempts: number; accuracy: number | null; roles: string[] }[];
}

export type ClientPlatform = "web" | "ios" | "android";

/** Output of the read-only get_gamification RPC. XP is derived, never stored. */
export interface Gamification {
  today: string;
  xp: number;
  xpBreakdown: { tries: number; correct: number; sessions: number; challenges: number; mastery: number };
  streak: { current: number; best: number; activeToday: boolean };
  activeDays: number;
  todayAttempts: number;
  todayCorrect: number;
  completedTotal: number;
  answeredTotal: number;
  week: { day: string; attempts: number; correct: number }[];
  topics: { slug: string; name: string; total: number; attempted: number; completed: number; mastered: boolean }[];
  byDifficulty: Record<string, { total: number; completed: number }>;
}

export interface DailyChallenge {
  day: string;
  slug: string;
  title: string;
  difficulty: 1 | 2 | 3;
  questionType: string;
  topicName: string;
  topicSlug: string;
  skillName: string;
  estMinutes: number;
  bonusXp: number;
  xpReward: number;
  doneToday: boolean;
  triedToday: boolean;
}

export interface ReviewQueue {
  dueCount: number;
  missedCount: number;
  nextDueAt: string | null;
  items: { slug: string; title: string; difficulty: Difficulty; topicName: string; topicSlug: string; reason: "missed" | "refresh"; dueAt: string }[];
}

export type ProficiencyLabel = "not_started" | "preliminary" | "developing" | "established";

export interface SkillProfile {
  algorithmVersion: string;
  categories: {
    slug: string;
    name: string;
    sortOrder: number;
    estimate: number;
    confidence: number;
    evidenceCount: number;
    label: ProficiencyLabel;
    skills: { slug: string; name: string; estimate: number; confidence: number; evidenceCount: number; label: ProficiencyLabel }[] | null;
  }[];
}

export type DiagnosticStatus = "in_progress" | "completed" | "abandoned";

export interface DiagnosticState {
  id: string;
  status: DiagnosticStatus;
  answered: number;
  minQuestions: number;
  maxQuestions: number;
  coverage: { slug: string; name: string; responses: number; target: number }[];
  startedAt?: string;
  completedAt?: string | null;
}

export interface DiagnosticNext {
  slug: string;
  title: string;
  difficulty: Difficulty;
  questionType: string;
  skillName: string;
  categorySlug: string;
  position: number;
  maxQuestions: number;
}

export interface DiagnosticListItem {
  id: string;
  status: DiagnosticStatus;
  startedAt: string;
  completedAt: string | null;
  answered: number;
}

export interface DiagnosticReport {
  algorithmVersion: string;
  generatedAt: string;
  categories: {
    slug: string;
    name: string;
    sortOrder: number;
    estimate: number;
    confidence: number;
    label: ProficiencyLabel;
    evidenceCount: number;
    diagnosticResponses: number;
    insufficientEvidence: boolean;
    /** "Strong" | "Developing" | "Needs practice" once established, otherwise "Preliminary". */
    status: "Strong" | "Developing" | "Needs practice" | "Preliminary";
  }[];
  overall: { estimate: number | null; label: ProficiencyLabel };
  strongest: DiagnosticReport["categories"];
  needsImprovement: DiagnosticReport["categories"];
  suggestedSequence: string[];
  insufficientEvidence: string[];
}

export interface PlanQuestion {
  slug: string;
  title: string;
  difficulty: Difficulty;
  questionType: string;
  topicName: string;
  skillName: string;
  categorySlug: string;
  reason: "next_in_path" | "strengthen" | "challenge";
}

export interface LearningPlan {
  algorithmVersion: string;
  path: {
    slug: string;
    name: string;
    sortOrder: number;
    estimate: number;
    label: ProficiencyLabel;
    evidenceCount: number;
    status: "Strong" | "Developing" | "Needs practice" | "Preliminary";
    nextQuestions: PlanQuestion[];
  }[];
  strengths: LearningPlan["path"];
  opportunities: LearningPlan["path"];
  challenge: PlanQuestion[];
}

export interface Recommendation extends PlanQuestion {
  id: string;
  createdAt: string;
}

/** Profile sections as the server returns them. A null section means the student has not filled it in yet. */
export interface ProfileSections {
  personal: { avatarKey: string; ageRange: string | null; country: string | null; stateRegion: string | null; timeZone: string | null; language: string } | null;
  academic: { gradeLevel: string | null; schoolYear: string | null; graduationYear: number | null; schoolName: string | null; mathCourse: string | null; englishCourse: string | null; academicLevel: string | null; priorSatExperience: string } | null;
  goals: { goals: string[]; targetTestDate: string | null; targetScore: number | null } | null;
  learning: { preferences: string[] } | null;
  schedule: { weeklyMinutes: number; studyDays: string[]; preferredTime: string } | null;
  accessibility: { fontSize: string; highContrast: boolean; reduceMotion: boolean; soundEffects: boolean; haptics: boolean; chartDescriptions: boolean; preferredVisualization: string } | null;
  notifications: { practiceReminders: boolean; weeklySummary: boolean; newContent: boolean; channelEmail: boolean; channelPush: boolean } | null;
  privacy: { guardianEmail: string | null; guardianInvolvement: string; guardianConsentConfirmed: boolean; analyticsOptIn: boolean; marketingOptIn: boolean } | null;
  deletionRequested: boolean;
}

export interface AlgorithmAdmin {
  active: { version: string; description: string; config: Record<string, unknown>; createdAt: string };
  versions: { version: string; active: boolean; createdAt: string }[];
  categoryWeights: { category: string; skill: string; weight: number }[];
}

/** Aggregate analytics. Any breakdown below the minimum cell has its numbers set to null and `suppressed: true`. */
export interface Analytics {
  windowDays: number;
  minCell: number;
  activeStudents: number;
  attempts: number;
  accuracy: number | null;
  byDifficulty: { difficulty: number; attempts: number; accuracy: number | null; suppressed: boolean }[];
  categories: { category: string; students: number; needsPractice: number | null; suppressed: boolean }[];
  flaggedQuestions: { slug: string; title: string; difficulty: number; attempts: number; correctRate: number; flag: "very_hard" | "very_easy" }[];
  recommendations: { shown: number | null; answeredWithin24h: number | null; correctWithin24h: number | null; suppressed: boolean };
  diagnostics: { started: number | null; completed: number | null };
}
