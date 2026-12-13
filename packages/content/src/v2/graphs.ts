/**
 * v2 families built on graphs: grouped bar charts, line graphs, and scatterplots.
 * Statements about graphs avoid values that would be hard to read precisely;
 * where values are quoted, the graph's inspect tool shows them exactly.
 */
import type { QuestionDocument } from "@satdl/types";
import { GROUPED, SERIES, ENT, ladder, type Meas } from "./studies";
import {
  NoFit, QT, bad, build, cap, col, dsOf, join, lower, mkBar, mkLine, mkScatter, ok, retry, rowsOf, num, argmax, spread, spearman, trap, L,
  poss, an, withUnit, type Family, type Cand,
} from "./kit";

const f = (m: Meas, v: number) => withUnit(v, m.suffix);
const span = (m: Meas) => m.hi - m.lo;

// =====================================================================================
// BAR GRAPHS (grouped: one bar per condition for each group)
// =====================================================================================

/** Easy: one condition beats another for every group. */
const bgEasy: Family = {
  key: "bg-e", topic: "bar-graphs", skill: "bar-read", level: 1,
  make: ({ r, i, pos, slug }) => {
    const s = GROUPED[i % GROUPED.length]!;
    const lad = ladder(s), [lo, hi] = [lad[0]!, lad[2]!];
    const gs = r.sample(s.groups, 5), sp = s.hi - s.lo;
    return retry(slug, () => {
      const base = spread(r, 5, s.lo, Math.round(s.lo + sp * 0.6), Math.max(1, Math.round(sp / 18)));
      const lift = base.map(() => Math.max(1, Math.round(sp * (0.12 + r.float() * 0.3))));
      const top = base.map((b, k) => Math.min(s.hi, b + lift[k]!));
      const diff = top.map((t, k) => t - base[k]!);
      const dmax = Math.max(...diff);
      if (diff.filter((x) => x === dmax).length !== 1 || dmax - [...diff].sort((a, b) => b - a)[1]! < sp * 0.04) return null;
      const tmax = Math.max(...top);
      if (top.filter((x) => x === tmax).length !== 1) return null;
      const H = gs[diff.indexOf(dmax)]!, G = gs[top.indexOf(tmax)]!;
      const rows = gs.map((name, k) => ({ name, [lo.key]: base[k]!, [hi.key]: top[k]! }));
      const allHigher = (d: QuestionDocument, a: string, b: string) => rowsOf(d).every((x) => (x[a] as number) > (x[b] as number));
      const correct = ok(`For each of the five ${s.groupsNoun}, the ${s.measure} was higher under the ${lower(hi.name)} condition than under the ${lower(lo.name)} condition.`,
        (d) => allHigher(d, hi.key, lo.key));
      const wrong: Cand[] = [
        trap(`Under the ${lower(hi.name)} condition, ${G} had the highest ${s.measure} of the five ${s.groupsNoun}.`,
          `This is accurate, but it compares ${s.groupsNoun} under one condition; it does not compare the two conditions for each ${s.groupLabel.toLowerCase()}.`,
          (d) => argmax(d, hi.key) === G),
        trap(`The difference between the two conditions was greatest for ${H}.`,
          `This is accurate, but it describes one ${s.groupLabel.toLowerCase()} only; the hypothesis is about every ${s.groupLabel.toLowerCase()}.`,
          (d) => { const ds = rowsOf(d).map((x) => ({ n: x.name, v: (x[hi.key] as number) - (x[lo.key] as number) })).sort((a, b) => b.v - a.v); return ds[0]!.n === H; }),
        bad(`For each of the five ${s.groupsNoun}, the ${s.measure} was higher under the ${lower(lo.name)} condition than under the ${lower(hi.name)} condition.`,
          `It is the reverse: every ${s.groupLabel.toLowerCase()} had a higher value under the ${lower(hi.name)} condition.`,
          (d) => allHigher(d, lo.key, hi.key)),
      ];
      return build({
        slug, title: `${s.measure.replace(/^./, (c) => c.toUpperCase())}: ${hi.name} vs. ${lo.name}`, topic: "bar-graphs", skill: "bar-read", difficulty: 1, type: "passage_graph",
        objective: "Compare paired bars for every group to support a hypothesis about all groups.",
        passage: join(s.intro, s.condDef, `${s.sur} hypothesized that every ${s.groupLabel.toLowerCase()} tested would show a higher ${s.measure} under the ${lower(hi.name)} condition than under the ${lower(lo.name)} condition. The graph shows the results for those two conditions.`),
        question: QT.support(s.sur, "hypothesis", "graph"),
        datasets: [dsOf("g", `${cap(s.measure)} by ${s.groupLabel.toLowerCase()}`, [col("name", s.groupLabel, "text"), col(lo.key, lo.name), col(hi.key, hi.name)], rows)],
        viz: [mkBar("g", "name", [lo.key, hi.key], s.yLabel)],
        hints: ["Compare the two bars for each group, one group at a time.", "The hypothesis is about every group, so the evidence must cover all five."],
        tags: ["bar-graph", "support-claim", "grouped-bars"],
        solution: `In all five pairs of bars, the ${lower(hi.name)} bar is taller than the ${lower(lo.name)} bar, which is what the hypothesis predicts. Choice ${L(pos)} states this for every ${s.groupLabel.toLowerCase()}.`,
        passageEvidence: `"every ${s.groupLabel.toLowerCase()} tested would show a higher ${s.measure} under the ${lower(hi.name)} condition"`,
        dataEvidence: gs.map((n, k) => `${n}: ${base[k]} vs ${top[k]}`).join("; ") + ".",
      }, correct, wrong, pos, r);
    });
  },
};

/** Medium: one of three conditions produced the highest value for every group. */
const bgMedium: Family = {
  key: "bg-m", topic: "bar-graphs", skill: "bar-groups", level: 2,
  make: ({ r, i, pos, slug }) => {
    const s = GROUPED[(i + 3) % GROUPED.length]!;
    const best = ladder(s)[2]!, others = s.conds.filter((c) => c !== best);
    const wrongBest = others[i % 2]!;
    const gs = r.sample(s.groups, 5), sp = s.hi - s.lo;
    return retry(slug, () => {
      const rows = gs.map((name) => {
        const o = spread(r, 2, s.lo, Math.round(s.hi - sp * 0.2), Math.max(1, Math.round(sp / 14)));
        const b = Math.min(s.hi, Math.max(...o) + Math.max(1, Math.round(sp * (0.08 + r.float() * 0.12))));
        return { name, [others[0]!.key]: o[0]!, [others[1]!.key]: o[1]!, [best.key]: b };
      });
      const tops = rows.map((x) => x[best.key] as number), tmax = Math.max(...tops);
      if (tops.filter((x) => x === tmax).length !== 1) return null;
      const G = gs[tops.indexOf(tmax)]!;
      const avg = (d: QuestionDocument, k: string) => rowsOf(d).reduce((a, x) => a + (x[k] as number), 0) / rowsOf(d).length;
      const highestEvery = (k: string) => (d: QuestionDocument) => rowsOf(d).every((x) => s.conds.every((c) => c.key === k || (x[k] as number) > (x[c.key] as number)));
      const correct = ok(`For every ${s.groupLabel.toLowerCase()}, the ${s.measure} was higher under the ${lower(best.name)} condition than under either of the other two conditions.`, highestEvery(best.key));
      const wrong: Cand[] = [
        trap(`Averaged across the five ${s.groupsNoun}, the ${s.measure} was highest under the ${lower(best.name)} condition.`,
          `This is accurate, but an average can be highest even if the condition loses for some ${s.groupsNoun}; the claim is about every ${s.groupLabel.toLowerCase()}.`,
          (d) => s.conds.every((c) => c === best || avg(d, best.key) > avg(d, c.key))),
        trap(`Under the ${lower(best.name)} condition, ${G} had a higher ${s.measure} than any other ${s.groupLabel.toLowerCase()}.`,
          `This is accurate, but it compares ${s.groupsNoun} with one another rather than comparing the three conditions within each ${s.groupLabel.toLowerCase()}.`,
          (d) => argmax(d, best.key) === G),
        bad(`For every ${s.groupLabel.toLowerCase()}, the ${s.measure} was higher under the ${lower(wrongBest.name)} condition than under either of the other two conditions.`,
          `For every ${s.groupLabel.toLowerCase()}, the ${lower(best.name)} bar is the tallest, not the ${lower(wrongBest.name)} bar.`, highestEvery(wrongBest.key)),
      ];
      return build({
        slug, title: `${cap(s.measure)}: which of three conditions is best for every ${s.groupLabel.toLowerCase()}?`, topic: "bar-graphs", skill: "bar-groups", difficulty: 2, type: "passage_graph",
        objective: "Compare three bars within each group to support a claim that holds for every group.",
        passage: join(s.intro, s.condDef, s.method, `After reviewing the results, ${s.sur} claimed that the ${lower(best.name)} condition produced the highest ${s.measure} not just on average but for every ${s.groupLabel.toLowerCase()} tested. The graph shows the ${s.measure} for each ${s.groupLabel.toLowerCase()} under each condition.`),
        question: QT.support(s.sur, "claim", "graph"),
        datasets: [dsOf("g", `${cap(s.measure)} by ${s.groupLabel.toLowerCase()} and condition`, [col("name", s.groupLabel, "text"), ...s.conds.map((c) => col(c.key, c.name))], rows)],
        viz: [mkBar("g", "name", s.conds.map((c) => c.key), s.yLabel)],
        hints: ["Within each cluster of three bars, which condition is tallest?", "An average or a single group cannot show what is true for every group."],
        tags: ["bar-graph", "support-claim", "grouped-bars", "every-group"],
        solution: `In each of the five clusters, the ${lower(best.name)} bar is the tallest. Choice ${L(pos)} is the only one that states this for every ${s.groupLabel.toLowerCase()}.`,
        passageEvidence: `"not just on average but for every ${s.groupLabel.toLowerCase()} tested"`,
        dataEvidence: rows.map((x) => `${x.name}: ${s.conds.map((c) => `${c.name} ${x[c.key]}`).join(", ")}`).join("; ") + ".",
      }, correct, wrong, pos, r);
    });
  },
};

/** Hard: six groups and three conditions; find the one result that contradicts the conclusion. */
const bgHard: Family = {
  key: "bg-h", topic: "bar-graphs", skill: "bar-groups", level: 3,
  make: ({ r, i, pos, slug }) => {
    const s = GROUPED[(i + 5) % GROUPED.length]!;
    const best = ladder(s)[2]!, others = s.conds.filter((c) => c !== best);
    const gs = r.sample(s.groups, 6), sp = s.hi - s.lo;
    return retry(slug, () => {
      const g = r.int(0, 5), beat = others[r.int(0, 1)]!, other = others.find((c) => c !== beat)!;
      const rows = gs.map((name, k) => {
        const o = spread(r, 2, s.lo, Math.round(s.hi - sp * 0.25), Math.max(1, Math.round(sp / 12)));
        if (k === g) {
          const b = Math.max(...o) - Math.max(1, Math.round(sp * (0.07 + r.float() * 0.06)));
          if (b <= Math.min(...o)) return null;
          const hiV = Math.max(...o), loV = Math.min(...o);
          return { name, [beat.key]: hiV, [other.key]: loV, [best.key]: b };
        }
        const b = Math.min(s.hi, Math.max(...o) + Math.max(1, Math.round(sp * (0.07 + r.float() * 0.12))));
        return { name, [others[0]!.key]: o[0]!, [others[1]!.key]: o[1]!, [best.key]: b };
      });
      if (rows.some((x) => !x)) return null;
      const rs = rows as Record<string, string | number>[];
      const G = gs[g]!;
      const tops = rs.map((x) => x[best.key] as number), tmax = Math.max(...tops);
      if (tops.filter((x) => x === tmax).length !== 1) return null;
      const K = gs[tops.indexOf(tmax)]!;
      if (K === G) return null;
      const H = r.pick(gs.filter((n) => n !== G && n !== K));
      const M = r.pick(gs.filter((n) => n !== G && n !== H));
      const beats = (name: string, a: string, b: string) => (d: QuestionDocument) => num(d, name, a) > num(d, name, b);
      const correct = ok(`For ${G}, the ${s.measure} was higher under the ${lower(beat.name)} condition than under the ${lower(best.name)} condition.`, beats(G, beat.key, best.key));
      const wrong: Cand[] = [
        trap(`For ${H}, the ${s.measure} was higher under the ${lower(best.name)} condition than under either of the other two conditions.`,
          `This is accurate, but it agrees with ${poss(s.sur)} conclusion rather than weakening it.`,
          (d) => beats(H, best.key, others[0]!.key)(d) && beats(H, best.key, others[1]!.key)(d)),
        trap(`Under the ${lower(best.name)} condition, ${K} had the highest ${s.measure} of the six ${s.groupsNoun}.`,
          `This is accurate, but it compares ${s.groupsNoun} with one another; it says nothing about whether the ${lower(best.name)} condition won within each ${s.groupLabel.toLowerCase()}.`,
          (d) => argmax(d, best.key) === K),
        bad(`For ${M}, the ${s.measure} was higher under the ${lower(beat.name)} condition than under the ${lower(best.name)} condition.`,
          `For ${M}, the ${lower(best.name)} bar is taller than the ${lower(beat.name)} bar.`, beats(M, beat.key, best.key)),
      ];
      return build({
        slug, title: `${cap(s.measure)}: testing whether the ${lower(best.name)} condition always wins`, topic: "bar-graphs", skill: "bar-groups", difficulty: 3, type: "passage_graph",
        objective: "Scan eighteen bars to find the single result that contradicts a universal conclusion.",
        passage: join(s.intro, s.condDef, s.method, `The study included six ${s.groupsNoun}, and the graph shows the ${s.measure} for each one under all three conditions. Summarizing the results for a general audience, ${s.sur} concluded that the ${lower(best.name)} condition produced the highest ${s.measure} for every ${s.groupLabel.toLowerCase()} in the study. A colleague who examined the same graph argued that this conclusion was stated too broadly.`),
        question: QT.weaken(s.sur, "conclusion", "graph"),
        datasets: [dsOf("g", `${cap(s.measure)} by ${s.groupLabel.toLowerCase()} and condition`, [col("name", s.groupLabel, "text"), ...s.conds.map((c) => col(c.key, c.name))], rs)],
        viz: [mkBar("g", "name", s.conds.map((c) => c.key), s.yLabel)],
        hints: [`To weaken "for every ${s.groupLabel.toLowerCase()}," you need just one ${s.groupLabel.toLowerCase()} where the ${lower(best.name)} condition did not produce the highest value.`, "Check each cluster: is the claimed condition's bar the tallest?"],
        tags: ["bar-graph", "weaken-claim", "grouped-bars", "exception"],
        solution: `In five of the six clusters, the ${lower(best.name)} bar is tallest. For ${G}, the ${lower(beat.name)} bar is taller, so the conclusion does not hold for every ${s.groupLabel.toLowerCase()}. Choice ${L(pos)} identifies that exception.`,
        passageEvidence: `"produced the highest ${s.measure} for every ${s.groupLabel.toLowerCase()} in the study"`,
        dataEvidence: `${G}: ${s.conds.map((c) => `${c.name} ${rs[g]![c.key]}`).join(", ")}.`,
      }, correct, wrong, pos, r);
    });
  },
};

// =====================================================================================
// LINE GRAPHS
// =====================================================================================

/** a smooth-ish series from start to end with noise, clamped to range */
function path(r: { float(): number }, n: number, a: number, b: number, lo: number, hi: number, shape: "lin" | "concave" | "convex" = "lin", noise = 0.03) {
  const out: number[] = [];
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1);
    const u = shape === "concave" ? Math.sqrt(t) : shape === "convex" ? t * t : t;
    const v = a + (b - a) * u + (r.float() - 0.5) * 2 * noise * (hi - lo);
    out.push(Math.round(Math.min(hi, Math.max(lo, v))));
  }
  return out;
}

/** Easy: the year one series overtook another for good. */
const lgEasy: Family = {
  key: "lg-e", topic: "line-graphs", skill: "line-trend", level: 1,
  make: ({ r, i, pos, slug }) => {
    const s = SERIES[i % SERIES.length]!;
    const [A, B] = r.sample(s.series, 2) as [typeof s.series[number], typeof s.series[number]];
    const n = s.years.length, sp = s.hi - s.lo;
    return retry(slug, () => {
      const a = path(r, n, s.lo + sp * 0.1, s.lo + sp * 0.9, s.lo, s.hi, "lin", 0.02);
      const b = path(r, n, s.lo + sp * 0.45, s.lo + sp * 0.6, s.lo, s.hi, "lin", 0.02);
      const firstLead = a.findIndex((v, k) => v > b[k]! && a.slice(k).every((x, j) => x > b[k + j]!));
      if (firstLead < 2 || firstLead > n - 3) return null;
      if (a.slice(0, firstLead).some((v, k) => v >= b[k]!)) return null;
      if (a.some((v, k) => Math.abs(v - b[k]!) < sp * 0.03)) return null;
      const yc = s.years[firstLead]!;
      const rows = s.years.map((y, k) => ({ year: String(y), [A.key]: a[k]!, [B.key]: b[k]! }));
      const overtook = (year: number) => (d: QuestionDocument) => {
        const rs = rowsOf(d); const k = rs.findIndex((x) => x.year === String(year));
        if (k < 0) return false;
        return rs.slice(k).every((x) => (x[A.key] as number) > (x[B.key] as number)) && (k === 0 || (rs[k - 1]![A.key] as number) <= (rs[k - 1]![B.key] as number));
      };
      const yWrong = [s.years[firstLead - 1]!, s.years[firstLead + 1]!, s.years[0]!];
      const correct = ok(`${yc}`, overtook(yc));
      const why = (y: number) => y < yc
        ? `In ${y}, ${poss(A.name)} value was still below ${poss(B.name)}, so ${A.name} had not yet moved ahead.`
        : `${A.name} was already ahead in ${s.years[firstLead]}, so ${y} is not the first year it was higher.`;
      const wrong: Cand[] = yWrong.map((y) => bad(`${y}`, why(y), overtook(y)));
      return build({
        slug, title: `${cap(s.measure)}: when ${A.name} moved ahead of ${B.name}`, topic: "line-graphs", skill: "line-trend", difficulty: 1, type: "passage_graph",
        objective: "Read two lines across years to find the point where one overtakes the other for good.",
        passage: join(s.intro, s.def, `The graph shows the ${s.measure} for ${A.name} and ${B.name} from ${s.years[0]} to ${s.years.at(-1)}. ${s.sur} observed that ${A.name} started the period behind ${B.name} but eventually moved ahead and stayed ahead. According to the graph, the value for ${A.name} first rose above the value for ${B.name}, and stayed above it in every later year shown, in ______`),
        question: QT.completeGraph,
        datasets: [dsOf("g", `${cap(s.measure)}, ${s.years[0]}–${s.years.at(-1)}`, [col("year", "Year", "text"), col(A.key, A.name), col(B.key, B.name)], rows)],
        viz: [mkLine("g", "year", [A.key, B.key], s.yLabel, "Year")],
        hints: ["Find where the two lines cross.", "The answer is the first year the line for the first series is above the other and stays above afterward."],
        tags: ["line-graph", "complete-the-text", "crossover"],
        solution: `${poss(A.name)} line is below ${poss(B.name)} through ${s.years[firstLead - 1]} and above it from ${yc} onward, so the answer is ${yc} (choice ${L(pos)}).`,
        passageEvidence: `"first greater … and remained greater in every later year shown"`,
        dataEvidence: `${s.years[firstLead - 1]}: ${a[firstLead - 1]} vs ${b[firstLead - 1]}. ${yc}: ${a[firstLead]} vs ${b[firstLead]}.`,
      }, correct, wrong, pos, r);
    });
  },
};

/** Medium: growth was faster in the first half than in the second half. */
const lgMedium: Family = {
  key: "lg-m", topic: "line-graphs", skill: "line-compare", level: 2,
  make: ({ r, i, pos, slug }) => {
    const s = SERIES[(i + 3) % SERIES.length]!;
    const [A, B] = r.sample(s.series, 2) as [typeof s.series[number], typeof s.series[number]];
    const n = s.years.length, m = Math.floor((n - 1) / 2), sp = s.hi - s.lo;
    return retry(slug, () => {
      const a = path(r, n, s.lo + sp * 0.1, s.lo + sp * 0.85, s.lo, s.hi, "concave", 0.015);
      const b = path(r, n, s.lo + sp * 0.05, s.lo + sp * 0.6, s.lo, s.hi, "convex", 0.015);
      const a1 = a[m]! - a[0]!, a2 = a[n - 1]! - a[m]!, b1 = b[m]! - b[0]!, b2 = b[n - 1]! - b[m]!;
      if (!(a1 > a2 + sp * 0.08 && b2 > b1 + sp * 0.08 && a2 > 0 && b1 > 0)) return null;
      if (Math.max(...a) !== a[n - 1]) return null;
      const Y0 = s.years[0]!, Ym = s.years[m]!, Yn = s.years[n - 1]!;
      const rows = s.years.map((y, k) => ({ year: String(y), [A.key]: a[k]!, [B.key]: b[k]! }));
      const at = (d: QuestionDocument, key: string, y: number) => num(d, String(y), key, 0, "year");
      const halves = (key: string, v: number[]) => (d: QuestionDocument) =>
        at(d, key, Y0) === v[0] && at(d, key, Ym) === v[m] && at(d, key, Yn) === v[n - 1] && v[m]! - v[0]! > v[n - 1]! - v[m]!;
      const say = (nm: string, v: number[]) => `${poss(nm)} ${s.measure} rose from ${v[0]} to ${v[m]} between ${Y0} and ${Ym}, an increase of ${v[m]! - v[0]!}, but rose only from ${v[m]} to ${v[n - 1]} between ${Ym} and ${Yn}, an increase of ${v[n - 1]! - v[m]!}.`;
      const correct = ok(say(A.name, a), halves(A.key, a));
      const wrong: Cand[] = [
        trap(`${A.name} reached a higher value in ${Yn} than in any earlier year shown.`,
          `This is accurate, but reaching a high point says nothing about whether growth was faster in the first half or the second.`,
          (d) => rowsOf(d).every((x) => (x[A.key] as number) <= at(d, A.key, Yn))),
        bad(say(B.name, b),
          `For ${B.name}, the second-half increase (${b[n - 1]! - b[m]!}) was larger than the first-half increase (${b[m]! - b[0]!}); the statement is also about the wrong series.`,
          halves(B.key, b)),
        trap(`Between ${Y0} and ${Yn}, ${poss(A.name)} ${s.measure} increased by ${a[n - 1]! - a[0]!} in total.`,
          `This is accurate, but a total for the whole period cannot show how the growth was split between the two halves.`,
          (d) => at(d, A.key, Yn) - at(d, A.key, Y0) === a[n - 1]! - a[0]!),
      ];
      return build({
        slug, title: `${cap(s.measure)}: ${poss(A.name)} growth, first half vs. second half`, topic: "line-graphs", skill: "line-compare", difficulty: 2, type: "passage_graph",
        objective: "Compare the change over two intervals of a line graph.",
        passage: join(s.intro, s.method, s.def, `The graph shows the ${s.measure} for ${A.name} and ${B.name} from ${Y0} to ${Yn}. ${s.sur} argues that growth for ${A.name} was concentrated early: its ${s.measure} increased by more between ${Y0} and ${Ym} than it did between ${Ym} and ${Yn}.`),
        question: QT.support(s.sur, "argument", "graph"),
        datasets: [dsOf("g", `${cap(s.measure)}, ${Y0}–${Yn}`, [col("year", "Year", "text"), col(A.key, A.name), col(B.key, B.name)], rows)],
        viz: [mkLine("g", "year", [A.key, B.key], s.yLabel, "Year")],
        hints: [`Read ${poss(A.name)} values in ${Y0}, ${Ym}, and ${Yn}.`, "Compare the two increases, and make sure the choice is about the right series."],
        tags: ["line-graph", "support-claim", "rate-of-change"],
        solution: `${A.name}: ${a[0]} → ${a[m]} (+${a1}) in the first half, ${a[m]} → ${a[n - 1]} (+${a2}) in the second. The first-half increase is larger, so choice ${L(pos)} supports the argument.`,
        passageEvidence: `"increased by more between ${Y0} and ${Ym} than it did between ${Ym} and ${Yn}"`,
        dataEvidence: `${A.name}: ${Y0} ${a[0]}, ${Ym} ${a[m]}, ${Yn} ${a[n - 1]}.`,
      }, correct, wrong, pos, r);
    });
  },
};

/** Hard: three series; the one that started lowest finished highest. */
const lgHard: Family = {
  key: "lg-h", topic: "line-graphs", skill: "line-compare", level: 3,
  make: ({ r, i, pos, slug }) => {
    const s = SERIES.filter((x) => x.series.length === 3)[i % SERIES.filter((x) => x.series.length === 3).length]!;
    if (!s) throw new NoFit("needs three series");
    const order = r.shuffle([0, 1, 2]);
    const C = s.series[order[0]!]!, A = s.series[order[1]!]!, B = s.series[order[2]!]!;
    const n = s.years.length, sp = s.hi - s.lo;
    return retry(slug, () => {
      const c = path(r, n, s.lo + sp * 0.05, s.lo + sp * 0.92, s.lo, s.hi, "convex", 0.01);
      const a = path(r, n, s.lo + sp * 0.35, s.lo + sp * 0.75, s.lo, s.hi, "lin", 0.02);
      const b = path(r, n, s.lo + sp * 0.25, s.lo + sp * 0.62, s.lo, s.hi, "concave", 0.02);
      const N = n - 1;
      if (!(c[0]! < Math.min(a[0]!, b[0]!) - sp * 0.05 && c[N]! > Math.max(a[N]!, b[N]!) + sp * 0.04)) return null;
      const steps = c.slice(1).map((v, k) => v - c[k]!);
      if (!steps.every((x) => x > 0)) return null;
      const gains = [c[N]! - c[0]!, a[N]! - a[0]!, b[N]! - b[0]!];
      if (!(gains[0]! > gains[1]! && gains[0]! > gains[2]!)) return null;
      const big = Math.max(...steps), kBig = steps.indexOf(big);
      if (steps.filter((x) => x === big).length !== 1) return null;
      const Y0 = s.years[0]!, Yn = s.years[N]!;
      const rows = s.years.map((y, k) => ({ year: String(y), [A.key]: a[k]!, [B.key]: b[k]!, [C.key]: c[k]! }));
      const at = (d: QuestionDocument, key: string, y: number) => num(d, String(y), key, 0, "year");
      const correct = ok(`${C.name} stood at ${c[0]} in ${Y0}, below ${A.name} (${a[0]}) and ${B.name} (${b[0]}), and at ${c[N]} in ${Yn}, above ${A.name} (${a[N]}) and ${B.name} (${b[N]}).`,
        (d) => at(d, C.key, Y0) === c[0] && at(d, A.key, Y0) === a[0] && at(d, B.key, Y0) === b[0] && at(d, C.key, Yn) === c[N] && at(d, A.key, Yn) === a[N] && at(d, B.key, Yn) === b[N]
          && c[0]! < Math.min(a[0]!, b[0]!) && c[N]! > Math.max(a[N]!, b[N]!));
      const wrong: Cand[] = [
        trap(`In ${Yn}, ${C.name} had the highest value of the three.`,
          `This is accurate, but it shows only where ${C.name} finished, not that it started lowest; the claim needs both.`,
          (d) => at(d, C.key, Yn) > at(d, A.key, Yn) && at(d, C.key, Yn) > at(d, B.key, Yn)),
        trap(`${poss(C.name)} largest one-step increase came between ${s.years[kBig]} and ${s.years[kBig + 1]}.`,
          `This is accurate, but the timing of ${poss(C.name)} fastest growth says nothing about how it compared with the other two series at the start and end.`,
          (d) => { const v = s.years.map((y) => at(d, C.key, y)); const st = v.slice(1).map((x, k) => x - v[k]!); return st.indexOf(Math.max(...st)) === kBig; }),
        bad(`Between ${Y0} and ${Yn}, ${A.name} gained more than either of the other two did.`,
          `${A.name} gained ${gains[1]}, less than ${poss(C.name)} ${gains[0]}.`,
          (d) => { const g = (k: string) => at(d, k, Yn) - at(d, k, Y0); return g(A.key) > g(B.key) && g(A.key) > g(C.key); }),
      ];
      return build({
        slug, title: `${cap(s.measure)}: from last place to first`, topic: "line-graphs", skill: "line-compare", difficulty: 3, type: "passage_graph",
        objective: "Compare three series at both ends of a period to support a two-part claim about rank.",
        passage: join(s.intro, s.method, s.def, `The graph shows the ${s.measure} for ${A.name}, ${B.name}, and ${C.name} from ${Y0} to ${Yn}. Commentators often pointed to whichever series was ahead in a given year as the leader. ${s.sur} argues that this habit hid the most striking change: the series that began the period with the lowest ${s.measure} ended it with the highest.`),
        question: QT.support(s.sur, "argument", "graph"),
        datasets: [dsOf("g", `${cap(s.measure)}, ${Y0}–${Yn}`, [col("year", "Year", "text"), col(A.key, A.name), col(B.key, B.name), col(C.key, C.name)], rows)],
        viz: [mkLine("g", "year", [A.key, B.key, C.key], s.yLabel, "Year")],
        hints: [`Compare all three series in ${Y0}, then in ${Yn}.`, "The claim has two parts: lowest at the start, highest at the end."],
        tags: ["line-graph", "support-claim", "three-series", "two-part-claim"],
        solution: `In ${Y0}: ${C.name} ${c[0]}, ${A.name} ${a[0]}, ${B.name} ${b[0]} (${C.name} lowest). In ${Yn}: ${C.name} ${c[N]}, ${A.name} ${a[N]}, ${B.name} ${b[N]} (${C.name} highest). Only choice ${L(pos)} shows both.`,
        passageEvidence: `"the series that began the period with the lowest ${s.measure} ended it with the highest"`,
        dataEvidence: `${Y0}: ${c[0]}, ${a[0]}, ${b[0]}. ${Yn}: ${c[N]}, ${a[N]}, ${b[N]}.`,
      }, correct, wrong, pos, r);
    });
  },
};

// =====================================================================================
// SCATTERPLOTS
// =====================================================================================

const scatterDs = (s: typeof ENT[number], X: Meas, Y: Meas, rows: Record<string, string | number>[]) =>
  dsOf("g", `${cap(Y.s)} and ${X.s} at ${rows.length} ${s.kind}`, [col("name", cap(s.one), "text"), col("x", X.label), col("y", Y.label)], rows);

/** Easy: direction of the overall relationship. */
const scEasy: Family = {
  key: "sc-e", topic: "scatterplots", skill: "scatter-relationship", level: 1,
  make: ({ r, i, pos, slug }) => {
    const s = ENT[(i + 1) % ENT.length]!;
    const X = s.m[s.mech.x]!, Y = s.m[s.mech.y]!, sign = s.mech.sign;
    const nm = s.ents.slice(0, 7);
    return retry(slug, () => {
      const xs = spread(r, 7, X.lo, X.hi, Math.max(1, Math.floor(span(X) / 12)));
      const ys = xs.map((x) => {
        const t = (x - X.lo) / span(X), u = sign > 0 ? t : 1 - t;
        return Math.round(Math.min(Y.hi, Math.max(Y.lo, Y.lo + span(Y) * (0.1 + 0.8 * u) + (r.float() - 0.5) * span(Y) * 0.22)));
      });
      const rows = nm.map((name, k) => ({ name, x: xs[k]!, y: ys[k]! }));
      const d0 = { datasets: [{ rows }] } as unknown as QuestionDocument;
      const rho = spearman(d0, "x", "y");
      if (sign * rho < 0.75 || sign * rho > 0.97) return null;
      const ymax = Math.max(...ys);
      if (ys.filter((v) => v === ymax).length !== 1) return null;
      const P = nm[ys.indexOf(ymax)]!;
      const dir = sign > 0 ? "higher" : "lower", opp = sign > 0 ? "lower" : "higher";
      const correct = ok(`${cap(s.kind)} with higher ${X.s} generally had ${dir} ${Y.s}.`, (d) => sign * spearman(d, "x", "y") >= 0.7);
      const wrong: Cand[] = [
        trap(`${P} had the highest ${Y.s} of the seven ${s.kind}, at ${f(Y, ymax)}.`,
          `This is accurate, but a single ${s.one} cannot show how ${Y.s} changes as ${X.s} changes.`,
          (d) => argmax(d, "y") === P && num(d, P, "y") === ymax),
        trap(`The ${Y.s} values ranged from ${f(Y, Math.min(...ys))} to ${f(Y, ymax)}.`,
          `This is accurate, but a range of values says nothing about whether ${Y.s} is related to ${X.s}.`,
          (d) => Math.min(...rowsOf(d).map((x) => x.y as number)) === Math.min(...ys) && Math.max(...rowsOf(d).map((x) => x.y as number)) === ymax),
        bad(`${cap(s.kind)} with higher ${X.s} generally had ${opp} ${Y.s}.`,
          `The points trend the other way: as ${X.s} increases, ${Y.s} tends to be ${dir}.`, (d) => -sign * spearman(d, "x", "y") >= 0.7),
      ];
      return build({
        slug, title: `${cap(s.kind)}: ${X.s} and ${Y.s}`, topic: "scatterplots", skill: "scatter-relationship", difficulty: 1, type: "passage_graph",
        objective: "Describe the overall direction of a relationship shown in a scatterplot.",
        passage: join(s.intro, X.def, Y.def, `${s.sur} suspects that ${X.s} affects ${Y.s} because ${s.mech.because}. If so, ${s.kind} with higher ${X.s} should tend to have ${dir} ${Y.s}. The scatterplot shows both measurements for seven ${s.kind}.`),
        question: QT.support(s.sur, "suspicion", "graph"),
        datasets: [scatterDs(s, X, Y, rows)],
        viz: [mkScatter("g", "x", "y", X.label, Y.label, "name")],
        hints: ["Move from left to right across the graph. Do the points tend to rise or fall?", "A statement about one point, or about a range, cannot show a relationship."],
        tags: ["scatterplot", "support-claim", "direction"],
        solution: `As ${X.s} increases from left to right, the points tend to be ${dir}. Choice ${L(pos)} describes that pattern; the others describe one point, a range, or the opposite direction.`,
        passageEvidence: `"${s.kind} with higher ${X.s} should tend to have ${dir} ${Y.s}"`,
        dataEvidence: nm.map((n, k) => `${n} (${xs[k]}, ${ys[k]})`).join("; ") + ".",
      }, correct, wrong, pos, r);
    });
  },
};

/** Medium: the one point that breaks the pattern. */
const scMedium: Family = {
  key: "sc-m", topic: "scatterplots", skill: "scatter-exception", level: 2,
  make: ({ r, i, pos, slug }) => {
    const s = ENT[(i + 4) % ENT.length]!;
    const X = s.m[s.mech.x]!, Y = s.m[s.mech.y]!;
    if (s.mech.sign < 0) throw new NoFit("rising relationships only");
    const nm = s.ents.slice(0, 7);
    return retry(slug, () => {
      const xs = spread(r, 7, X.lo, X.hi, Math.max(1, Math.floor(span(X) / 12))).sort((a, b) => a - b);
      const ys = xs.map((_, k) => Math.round(Y.lo + span(Y) * (0.12 + 0.75 * (k / 6)) + (r.float() - 0.5) * span(Y) * 0.06));
      ys[5] = Math.round(Y.lo + span(Y) * (0.02 + r.float() * 0.05));
      if (new Set(ys).size !== 7 || Math.min(...ys) !== ys[5]) return null;
      const perm = r.shuffle([0, 1, 2, 3, 4, 5, 6]);
      const rows = perm.map((k, j) => ({ name: nm[j]!, x: xs[k]!, y: ys[k]! }));
      const who = (k: number) => nm[perm.indexOf(k)]!;
      const O = who(5), P = who(6), Q = who(0), R2 = who(1);
      const rankOf = (d: QuestionDocument, name: string, key: string) => [...rowsOf(d)].sort((a, b) => (b[key] as number) - (a[key] as number)).findIndex((x) => x.name === name);
      const lowestY = (d: QuestionDocument, name: string) => rankOf(d, name, "y") === rowsOf(d).length - 1;
      const correct = ok(`${O}, which had the second-highest ${X.s} of the seven ${s.kind} but the lowest ${Y.s}.`,
        (d) => rankOf(d, O, "x") === 1 && lowestY(d, O));
      const wrong: Cand[] = [
        trap(`${P}, which had both the highest ${X.s} and the highest ${Y.s}.`,
          `This is accurate, but ${P} fits the overall pattern; it is not an exception to it.`,
          (d) => rankOf(d, P, "x") === 0 && rankOf(d, P, "y") === 0),
        bad(`${Q}, which had the lowest ${X.s} but the highest ${Y.s}.`, `${Q} had the lowest ${X.s} and a low ${Y.s}, which fits the pattern.`,
          (d) => rankOf(d, Q, "x") === 6 && rankOf(d, Q, "y") === 0),
        bad(`${R2}, which had the second-lowest ${X.s} and the lowest ${Y.s}.`, `${O}, not ${R2}, had the lowest ${Y.s}.`,
          (d) => rankOf(d, R2, "x") === 5 && lowestY(d, R2)),
      ];
      return build({
        slug, title: `${cap(s.kind)}: the exception to the ${X.s}–${Y.s} pattern`, topic: "scatterplots", skill: "scatter-exception", difficulty: 2, type: "passage_graph",
        objective: "Identify the point that departs from the overall trend in a scatterplot.",
        passage: join(s.intro, X.def, Y.def, `Plotting the results for seven ${s.kind}, ${s.sur} found that ${s.kind} with higher ${X.s} generally had higher ${Y.s}, consistent with the idea that ${s.mech.because}. One ${s.one}, however, did not fit this pattern at all, and ${s.sur} plans to revisit it to look for an explanation. According to the scatterplot, that ${s.one} was ______`),
        question: QT.completeGraph,
        datasets: [scatterDs(s, X, Y, rows)],
        viz: [mkScatter("g", "x", "y", X.label, Y.label, "name")],
        hints: ["Picture the rising trend through most of the points. Which point is far from it?", "An exception has a high value on one measure but a low value on the other."],
        tags: ["scatterplot", "complete-the-text", "outlier"],
        solution: `Most points rise from lower left to upper right. ${O} sits far to the right but at the very bottom, so it breaks the pattern. Choice ${L(pos)} is correct.`,
        passageEvidence: `"One ${s.one}, however, did not fit this pattern at all"`,
        dataEvidence: `${O}: ${f(X, xs[5]!)}, ${f(Y, ys[5]!)}.`,
      }, correct, wrong, pos, r);
    });
  },
};

/** Hard: the relationship holds only up to a threshold, then levels off. */
const scHard: Family = {
  key: "sc-h", topic: "scatterplots", skill: "scatter-relationship", level: 3,
  make: ({ r, i, pos, slug }) => {
    const s = ENT[(i + 7) % ENT.length]!;
    const X = s.m[s.mech.x]!, Y = s.m[s.mech.y]!;
    if (s.mech.sign < 0) throw new NoFit("rising relationships only");
    const nm = s.ents.slice(0, 7);
    return retry(slug, () => {
      const xs = spread(r, 7, X.lo, X.hi, Math.max(1, Math.floor(span(X) / 10))).sort((a, b) => a - b);
      const t = Math.round((xs[3]! + xs[4]!) / 2);
      const plateau = Y.lo + span(Y) * (0.7 + r.float() * 0.1);
      const ys = xs.map((x, k) => (k < 4
        ? Math.round(Y.lo + span(Y) * 0.1 + ((plateau - Y.lo - span(Y) * 0.1) * k) / 3.4)
        : Math.round(plateau + (r.float() - 0.5) * span(Y) * 0.06)));
      const low = ys.slice(0, 4), hi = ys.slice(4);
      if (!low.every((v, k) => k === 0 || v > low[k - 1]! + span(Y) * 0.06)) return null;
      if (Math.max(...hi) - Math.min(...hi) > span(Y) * 0.08 || new Set(ys).size !== 7) return null;
      if (xs[3]! >= t || xs[4]! <= t) return null;
      const perm = r.shuffle([0, 1, 2, 3, 4, 5, 6]);
      const rows = perm.map((k, j) => ({ name: nm[j]!, x: xs[k]!, y: ys[k]! }));
      const below = (d: QuestionDocument) => rowsOf(d).filter((x) => (x.x as number) < t).sort((a, b) => (a.x as number) - (b.x as number));
      const above = (d: QuestionDocument) => rowsOf(d).filter((x) => (x.x as number) > t);
      const cmin = Math.min(...hi), cmax = Math.max(...hi);
      const topX = nm[perm.indexOf(6)]!;
      const correct = ok(`Among the ${s.kind} with ${X.s} below ${f(X, t)}, ${Y.s} rose steadily as ${X.s} increased, while all of the ${s.kind} above ${f(X, t)} had ${Y.s} between ${f(Y, cmin)} and ${f(Y, cmax)}.`,
        (d) => { const b = below(d).map((x) => x.y as number), a = above(d).map((x) => x.y as number); return b.every((v, k) => k === 0 || v > b[k - 1]!) && Math.min(...a) === cmin && Math.max(...a) === cmax && cmax - cmin <= span(Y) * 0.08; });
      const wrong: Cand[] = [
        trap(`Overall, ${s.kind} with higher ${X.s} tended to have higher ${Y.s}.`,
          `This is accurate, but it describes the whole set of points and hides the leveling off that ${s.sur} proposes.`,
          (d) => spearman(d, "x", "y") >= 0.6),
        trap(`The ${s.one} with the highest ${X.s}, ${topX}, had ${an(Y.s)} ${Y.s} of ${f(Y, ys[6]!)}.`,
          `This is accurate, but a single point cannot show where the relationship changes.`,
          (d) => argmax(d, "x") === topX && num(d, topX, "y") === ys[6]),
        bad(`Among the ${s.kind} with ${X.s} above ${f(X, t)}, ${Y.s} continued to rise steadily as ${X.s} increased.`,
          `Above ${f(X, t)}, the ${Y.s} values stay within a narrow band (${f(Y, cmin)}–${f(Y, cmax)}) instead of rising steadily.`,
          (d) => { const a = above(d).sort((p, q) => (p.x as number) - (q.x as number)).map((x) => x.y as number); return a.every((v, k) => k === 0 || v > a[k - 1]! + span(Y) * 0.05); }),
      ];
      return build({
        slug, title: `${cap(s.kind)}: where ${Y.s} stops rising with ${X.s}`, topic: "scatterplots", skill: "scatter-relationship", difficulty: 3, type: "passage_graph",
        objective: "Evaluate a relationship that changes partway along the x-axis.",
        passage: join(s.intro, X.def, Y.def, `Earlier work suggested that ${Y.s} rises with ${X.s} because ${s.mech.because}. ${s.sur} proposes a refinement: ${Y.s} increases with ${X.s} only up to about ${f(X, t)}, and beyond that point additional ${X.s} makes little difference, perhaps because some other factor becomes limiting. The scatterplot shows both measurements for seven ${s.kind}.`),
        question: QT.support(s.sur, "proposal", "graph"),
        datasets: [scatterDs(s, X, Y, rows)],
        viz: [mkScatter("g", "x", "y", X.label, Y.label, "name")],
        hints: [`Split the points at ${f(X, t)}. Describe each side separately.`, "An overall upward trend is not enough; the proposal is that the trend stops."],
        tags: ["scatterplot", "support-claim", "threshold", "multi-part"],
        solution: `Below ${f(X, t)}, the ${Y.s} values climb: ${low.join(", ")}. Above it, they stay between ${cmin} and ${cmax}. Choice ${L(pos)} describes both halves of the proposal.`,
        passageEvidence: `"only up to about ${f(X, t)}, and beyond that point additional ${X.s} makes little difference"`,
        dataEvidence: `Sorted by ${X.s}: ${xs.map((x, k) => `(${x}, ${ys[k]})`).join(", ")}.`,
      }, correct, wrong, pos, r);
    });
  },
};

export const GRAPH_FAMILIES: Family[] = [bgEasy, bgMedium, bgHard, lgEasy, lgMedium, lgHard, scEasy, scMedium, scHard];
export { spread };
