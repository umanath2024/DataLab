import { describe, expect, it } from "vitest";
import type { Dataset, Visualization } from "@satdl/types";
import {
  mean, median, mode, range, stdDev, linearRegression, percentChange, percentOf, simplifyRatio, summarize,
  indexRows, sortRows, filterRows, applyWhatIf, isIdentityWhatIf, formatCell, compareValues,
  parseNumericResponse, gradeResponse, topicAccuracy,
  niceTicks, buildChartModel, nearestPoint, visibleTickEvery,
} from "./index";

const ds: Dataset = {
  key: "d",
  title: "Plants",
  columns: [
    { key: "name", label: "Plant", type: "text" },
    { key: "height", label: "Height", type: "number", unit: "cm" },
    { key: "pct", label: "Share", type: "percent" },
  ],
  rows: [
    { name: "Fern", height: 30, pct: 25 },
    { name: "Aloe", height: 12, pct: 10 },
    { name: "Basil", height: null, pct: 40 },
    { name: "Cedar", height: 120, pct: 25 },
  ],
};

describe("stats", () => {
  it("computes center and spread, ignoring nulls", () => {
    expect(mean([2, 4, null, 6])).toBe(4);
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(mode([1, 2, 2, 3, 3])).toEqual([2, 3]);
    expect(mode([1, 2, 3])).toEqual([]);
    expect(range([3, 9, 1])).toBe(8);
    expect(stdDev([2, 4, 4, 4, 5, 5, 7, 9])).toBe(2);
    expect(mean([])).toBeNull();
  });
  it("fits a perfect line", () => {
    const fit = linearRegression([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }])!;
    expect(fit.slope).toBeCloseTo(2);
    expect(fit.intercept).toBeCloseTo(1);
    expect(fit.r).toBeCloseTo(1);
    expect(linearRegression([{ x: 1, y: 1 }, { x: 1, y: 2 }])).toBeNull();
  });
  it("handles percents and ratios", () => {
    expect(percentChange(80, 100)).toBe(25);
    expect(percentChange(0, 5)).toBeNull();
    expect(percentOf(15, 60)).toBe(25);
    expect(simplifyRatio(12, 18)).toEqual([2, 3]);
    expect(summarize([1, 2, 3]).sum).toBe(6);
  });
});

describe("data operations keep originals immutable", () => {
  const snapshot = JSON.stringify(ds);
  it("sorts numerically with nulls last in both directions", () => {
    const asc = sortRows(indexRows(ds), "height", "asc").map((r) => r.row.name);
    expect(asc).toEqual(["Aloe", "Fern", "Cedar", "Basil"]);
    const desc = sortRows(indexRows(ds), "height", "desc").map((r) => r.row.name);
    expect(desc).toEqual(["Cedar", "Fern", "Aloe", "Basil"]);
    expect(sortRows(indexRows(ds), "pct", "asc").map((r) => r.index)).toEqual([1, 0, 3, 2]); // stable ties
  });
  it("filters by text and numeric range", () => {
    expect(filterRows(indexRows(ds), [{ column: "name", text: "a" }]).length).toBe(3);
    expect(filterRows(indexRows(ds), [{ column: "height", min: 20, max: 100 }]).map((r) => r.row.name)).toEqual(["Fern"]);
  });
  it("simulates what-if on a copy", () => {
    const sim = applyWhatIf(ds, { column: "height", label: "x", min: 0, max: 3, step: 0.5, mode: "scale" }, 2);
    expect(sim.simulated).toBe(true);
    expect(sim.rows[0]!.height).toBe(60);
    expect(sim.rows[2]!.height).toBeNull();
    const clamped = applyWhatIf(ds, { column: "height", label: "x", min: -10, max: 10, step: 1, mode: "offset" }, 50);
    expect(clamped.simulation.value).toBe(10);
    expect(isIdentityWhatIf({ column: "h", label: "", min: 0, max: 2, step: 1, mode: "scale" }, 1)).toBe(true);
    expect(JSON.stringify(ds)).toBe(snapshot);
  });
  it("formats cells", () => {
    expect(formatCell(ds.columns[2], 25)).toBe("25%");
    expect(formatCell({ key: "m", label: "m", type: "number", unit: "$" }, 1200)).toBe("$1,200");
    expect(formatCell(undefined, null)).toBe("—");
    expect(compareValues(30, 12).ratio).toBe(2.5);
  });
});

describe("grading", () => {
  it("parses SAT-style numeric responses", () => {
    expect(parseNumericResponse("7/2")).toBe(3.5);
    expect(parseNumericResponse("-3")).toBe(-3);
    expect(parseNumericResponse(".25")).toBe(0.25);
    expect(parseNumericResponse("1/0")).toBeNull();
    expect(parseNumericResponse("abc")).toBeNull();
    expect(parseNumericResponse("2e5")).toBeNull();
  });
  it("grades multiple choice and numeric with tolerance", () => {
    expect(gradeResponse({ format: "multiple_choice", correctLabel: "C" }, { selectedLabel: "C" })).toBe(true);
    expect(gradeResponse({ format: "multiple_choice", correctLabel: "C" }, { selectedLabel: "B" })).toBe(false);
    expect(gradeResponse({ format: "multiple_choice", correctLabel: "C" }, {})).toBe(false);
    const key = { format: "numeric" as const, value: 0.375, tolerance: 0.001 };
    expect(gradeResponse(key, { numericResponse: "3/8" })).toBe(true);
    expect(gradeResponse(key, { numericResponse: ".375" })).toBe(true);
    expect(gradeResponse(key, { numericResponse: "0.38" })).toBe(false);
  });
  it("computes topic accuracy from latest attempts", () => {
    const acc = topicAccuracy([
      { questionId: "q1", topicSlug: "t", isCorrect: false, createdAt: "2026-01-01" },
      { questionId: "q1", topicSlug: "t", isCorrect: true, createdAt: "2026-01-02" },
      { questionId: "q2", topicSlug: "t", isCorrect: false, createdAt: "2026-01-01" },
    ]);
    expect(acc).toEqual([{ topicSlug: "t", attempted: 2, correct: 1, accuracy: 50 }]);
  });
});

describe("chart model", () => {
  it("produces nice ticks", () => {
    expect(niceTicks(0, 97)).toEqual([0, 20, 40, 60, 80, 100]);
    expect(niceTicks(12, 13)[0]).toBeLessThanOrEqual(12);
    expect(niceTicks(5, 5).length).toBeGreaterThan(1);
  });
  const bar: Visualization = { kind: "bar", datasetKey: "d", config: { x: "name", y: ["height", "pct"] }, interactions: { toggleSeries: true } };
  it("bars start at zero and heights are proportional", () => {
    const m = buildChartModel(bar, ds, { width: 400, height: 300 });
    const fern = m.bars.find((b) => b.category === "Fern" && b.series === "height")!;
    const cedar = m.bars.find((b) => b.category === "Cedar" && b.series === "height")!;
    expect(cedar.h / fern.h).toBeCloseTo(4);
    expect(fern.y + fern.h).toBeCloseTo(m.plot.bottom);
    expect(m.bars.filter((b) => b.category === "Basil" && b.series === "height").length).toBe(0);
  });
  it("hidden series are excluded and flagged", () => {
    const m = buildChartModel(bar, ds, { width: 400, height: 300, hiddenSeries: new Set(["pct"]) });
    expect(m.bars.every((b) => b.series === "height")).toBe(true);
    expect(m.series.find((s) => s.key === "pct")!.hidden).toBe(true);
  });
  it("scatter has a trend line and nearest-point lookup", () => {
    const sds: Dataset = {
      key: "s", title: "s",
      columns: [{ key: "x", label: "x", type: "number" }, { key: "y", label: "y", type: "number" }],
      rows: [{ x: 0, y: 1 }, { x: 5, y: 11 }, { x: 10, y: 21 }],
    };
    const m = buildChartModel({ kind: "scatter", datasetKey: "s", config: { x: "x", y: ["y"] }, interactions: { trendLine: true } }, sds, { width: 300, height: 300 });
    expect(m.points.length).toBe(3);
    expect(m.trend!.fit.slope).toBeCloseTo(2);
    const p = m.points[1]!;
    expect(nearestPoint(m.points, p.x + 2, p.y - 1)!.rowIndex).toBe(1);
  });
  it("line charts order points by row", () => {
    const m = buildChartModel({ kind: "line", datasetKey: "d", config: { x: "name", y: ["pct"] }, interactions: {} }, ds, { width: 400, height: 200 });
    expect(m.lines[0]!.points.map((p) => p.category)).toEqual(["Fern", "Aloe", "Basil", "Cedar"]);
    expect(m.lines[0]!.points[0]!.x).toBeLessThan(m.lines[0]!.points[1]!.x);
    expect(visibleTickEvery(20, 300)).toBeGreaterThan(1);
  });
});
