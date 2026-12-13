import { describe, it, expect } from "vitest";
import type { Gamification } from "@satdl/types";
import { BADGES, diffProgress, evaluateBadges, levelFromXp, masteryOf } from "./gamification";

const base = (o: Partial<Gamification> = {}): Gamification => ({
  today: "2026-12-12", xp: 0, xpBreakdown: { tries: 0, correct: 0, sessions: 0, challenges: 0, mastery: 0 },
  streak: { current: 0, best: 0, activeToday: false }, activeDays: 0, todayAttempts: 0, todayCorrect: 0, completedTotal: 0, answeredTotal: 0,
  week: [], topics: [], byDifficulty: {}, ...o,
});
const stats = (g: Gamification, attempts = 0, accuracy: number | null = null) => ({ g, attempts, accuracy });

describe("levels", () => {
  it("starts at 1 and grows with XP", () => {
    expect(levelFromXp(0).level).toBe(1);
    expect(levelFromXp(60).level).toBe(2);
    expect(levelFromXp(240).level).toBe(3);
    expect(levelFromXp(59).pct).toBeLessThan(100);
  });
});
describe("badges", () => {
  it("defines the eight required badges", () => {
    expect(BADGES.map((b) => b.name)).toEqual(["First Steps", "Data Detective", "Table Master", "Graph Guru", "Evidence Expert", "Accuracy Champion", "Seven-Day Streak", "Consistency Champion"]);
  });
  it("earns nothing without activity", () => {
    expect(evaluateBadges(stats(base())).filter((b) => b.earned)).toHaveLength(0);
  });
  it("earns badges from real activity only", () => {
    const g = base({ answeredTotal: 1, completedTotal: 10, streak: { current: 7, best: 7, activeToday: true }, activeDays: 14,
      topics: [{ slug: "table-statements", name: "", total: 20, attempted: 8, completed: 8, mastered: false }] });
    const got = evaluateBadges(stats(g, 25, 84)).filter((b) => b.earned).map((b) => b.id);
    expect(got).toEqual(expect.arrayContaining(["first-steps", "data-detective", "table-master", "accuracy-champion", "seven-day-streak", "consistency-champion"]));
    expect(got).not.toContain("graph-guru");
  });
  it("accuracy badge needs both volume and accuracy", () => {
    expect(evaluateBadges(stats(base(), 5, 100)).find((b) => b.id === "accuracy-champion")!.earned).toBe(false);
    expect(evaluateBadges(stats(base(), 30, 70)).find((b) => b.id === "accuracy-champion")!.earned).toBe(false);
  });
});
describe("mastery + diff", () => {
  it("labels skill status", () => {
    expect(masteryOf({ total: 10, attempted: 0, completed: 0, mastered: false })).toBe("new");
    expect(masteryOf({ total: 10, attempted: 2, completed: 1, mastered: false })).toBe("learning");
    expect(masteryOf({ total: 10, attempted: 6, completed: 5, mastered: false })).toBe("strong");
    expect(masteryOf({ total: 10, attempted: 9, completed: 8, mastered: true })).toBe("mastered");
  });
  it("reports XP and newly unlocked badges between snapshots", () => {
    const a = stats(base());
    const b = stats(base({ xp: 70, answeredTotal: 1 }));
    const d = diffProgress(a, b);
    expect(d.xp).toBe(70);
    expect(d.newBadges.map((x) => x.id)).toEqual(["first-steps"]);
    expect(d.levelUp).toBe(true);
    expect(diffProgress(b, b)).toMatchObject({ xp: 0, newBadges: [], levelUp: false });
  });
});
