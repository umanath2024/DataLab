import type { AnswerKey } from "@satdl/types";

/**
 * Parse a student's numeric-entry response. Accepts integers, decimals,
 * negatives and simple fractions (SAT grid-in style). Returns null if invalid.
 * Must stay in sync with public.parse_numeric_response() in SQL.
 */
export function parseNumericResponse(input: string | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  const s = input.trim();
  if (!/^-?(\d+(\.\d*)?|\.\d+|\d+\/\d+)$/.test(s)) return null;
  if (s.includes("/")) {
    const neg = s.startsWith("-");
    const [n, d] = s.replace("-", "").split("/").map(Number);
    if (!d) return null;
    return (neg ? -1 : 1) * (n! / d);
  }
  return Number(s);
}

/**
 * Grade a response. The SERVER is authoritative (public.submit_answer); this
 * mirror is used only for admin preview and for tests that assert parity.
 */
export function gradeResponse(
  key: AnswerKey,
  response: { selectedLabel?: string | null; numericResponse?: string | null },
): boolean {
  if (key.format === "multiple_choice") {
    return !!response.selectedLabel && response.selectedLabel === key.correctLabel;
  }
  const raw = response.numericResponse?.trim() ?? "";
  if (key.acceptedForms?.includes(raw)) return true;
  const value = parseNumericResponse(raw);
  if (value === null) return false;
  return Math.abs(value - key.value) <= key.tolerance + 1e-9;
}

export interface AttemptLike {
  questionId: string;
  topicSlug: string;
  isCorrect: boolean;
  createdAt: string;
}

/** Topic accuracy computed from each question's LATEST attempt. */
export function topicAccuracy(attempts: readonly AttemptLike[]) {
  const latest = new Map<string, AttemptLike>();
  for (const a of attempts) {
    const prev = latest.get(a.questionId);
    if (!prev || prev.createdAt < a.createdAt) latest.set(a.questionId, a);
  }
  const byTopic = new Map<string, { attempted: number; correct: number }>();
  for (const a of latest.values()) {
    const t = byTopic.get(a.topicSlug) ?? { attempted: 0, correct: 0 };
    t.attempted += 1;
    if (a.isCorrect) t.correct += 1;
    byTopic.set(a.topicSlug, t);
  }
  return [...byTopic.entries()].map(([topicSlug, t]) => ({
    topicSlug,
    ...t,
    accuracy: t.attempted ? Math.round((t.correct / t.attempted) * 100) : null,
  }));
}
