import type { Gamification } from "@satdl/types";

/** Daily goal: answer this many questions today to fill the ring. */
export const DAILY_GOAL = 5;

export function levelFromXp(xp: number) {
  const level = Math.floor(Math.sqrt(Math.max(0, xp) / 60)) + 1;
  const floor = 60 * (level - 1) ** 2;
  const next = 60 * level ** 2;
  return { level, floor, next, into: xp - floor, span: next - floor, pct: Math.min(100, Math.round(((xp - floor) / (next - floor)) * 100)) };
}

export interface BadgeStats {
  g: Gamification;
  attempts: number;
  accuracy: number | null;
}
export interface Badge {
  id: string;
  name: string;
  how: string;
  /** which accent token the UI paints the badge with */
  accent: "indigo" | "violet" | "cyan" | "pink" | "lime" | "yellow";
  icon: "footprint" | "magnifier" | "table" | "chart" | "scale" | "target" | "flame" | "calendar";
  progress: (s: BadgeStats) => { value: number; goal: number };
}

const done = (g: Gamification, slugs: string[]) => g.topics.filter((t) => slugs.includes(t.slug)).reduce((n, t) => n + t.completed, 0);

export const BADGES: Badge[] = [
  { id: "first-steps", name: "First Steps", how: "Answer your first question", accent: "lime", icon: "footprint", progress: ({ g }) => ({ value: g.answeredTotal, goal: 1 }) },
  { id: "data-detective", name: "Data Detective", how: "Solve 10 questions", accent: "indigo", icon: "magnifier", progress: ({ g }) => ({ value: g.completedTotal, goal: 10 }) },
  { id: "table-master", name: "Table Master", how: "Solve 8 table questions", accent: "cyan", icon: "table", progress: ({ g }) => ({ value: done(g, ["table-statements", "table-claims"]), goal: 8 }) },
  { id: "graph-guru", name: "Graph Guru", how: "Solve 10 bar, line or scatterplot questions", accent: "violet", icon: "chart", progress: ({ g }) => ({ value: done(g, ["bar-graphs", "line-graphs", "scatterplots"]), goal: 10 }) },
  { id: "evidence-expert", name: "Evidence Expert", how: "Solve 10 hypothesis, text-and-data or data-trap questions", accent: "pink", icon: "scale", progress: ({ g }) => ({ value: done(g, ["hypotheses", "text-and-data", "data-traps"]), goal: 10 }) },
  { id: "accuracy-champion", name: "Accuracy Champion", how: "Keep 80% accuracy across 20+ attempts", accent: "yellow", icon: "target", progress: (s) => ({ value: s.attempts >= 20 && (s.accuracy ?? 0) >= 80 ? 1 : 0, goal: 1 }) },
  { id: "seven-day-streak", name: "Seven-Day Streak", how: "Practise 7 days in a row", accent: "pink", icon: "flame", progress: ({ g }) => ({ value: g.streak.best, goal: 7 }) },
  { id: "consistency-champion", name: "Consistency Champion", how: "Practise on 14 different days", accent: "indigo", icon: "calendar", progress: ({ g }) => ({ value: g.activeDays, goal: 14 }) },
];

export function evaluateBadges(s: BadgeStats) {
  return BADGES.map((b) => {
    const p = b.progress(s);
    const value = Math.min(p.value, p.goal);
    return { ...b, value, goal: p.goal, earned: p.value >= p.goal, pct: Math.round((value / p.goal) * 100) };
  });
}

export type MasteryStatus = "new" | "learning" | "strong" | "mastered";
export function masteryOf(t: { total: number; attempted: number; completed: number; mastered: boolean }): MasteryStatus {
  if (t.mastered) return "mastered";
  if (t.total && t.completed / t.total >= 0.4) return "strong";
  if (t.attempted > 0) return "learning";
  return "new";
}
export const MASTERY_LABEL: Record<MasteryStatus, string> = { new: "Not started", learning: "Learning", strong: "Getting strong", mastered: "Mastered" };

/** XP gained between two snapshots plus any badges earned in between. */
export function diffProgress(before: BadgeStats | null, after: BadgeStats) {
  const a = evaluateBadges(after);
  const b = before ? evaluateBadges(before) : null;
  return {
    xp: before ? Math.max(0, after.g.xp - before.g.xp) : 0,
    newBadges: a.filter((x) => x.earned && b && !b.find((y) => y.id === x.id)?.earned),
    levelUp: before ? levelFromXp(after.g.xp).level > levelFromXp(before.g.xp).level : false,
  };
}
