/**
 * Programmatically generated Command-of-Evidence (Quantitative) questions.
 *
 * Passages, researchers and numbers are INVENTED. Each question is built from a
 * seeded random dataset, its answer options are statements whose accuracy is
 * RE-COMPUTED from the stored dataset (see gen-core.ts), and generation retries
 * until the intended structure holds (one accurate on-task option; distractors
 * that are inaccurate, or accurate but off-task). Output is deterministic.
 */
import { linearRegression } from "@satdl/question-engine";
import type { Dataset, Difficulty } from "@satdl/types";
import type { SeedQuestion } from "./questions";
import {
  CTX, R, bad, build, cap, col, colLabel, gapFor, get, mkBar, mkLine, mkScatter, mkTable, ok, ranked, rowsOf,
  show, total, trap, uniq, measures, NoMeasures, type Cand, type Ctx, type Measure,
} from "./gen-core";

type Pat = (r: R, c: Ctx, i: number, pos: number, slug: string) => SeedQuestion;
const P = {
  completeTable: "Which choice most effectively uses data from the table to complete the statement?",
  completeGraph: "Which choice most effectively uses data from the graph to complete the statement?",
  supportTable: "Which choice best describes data from the table that support the claim?",
  supportGraph: "Which choice best describes data from the graph that support the claim?",
  weakenTable: "Which choice best describes data from the table that would most directly weaken the claim?",
  illustrateTable: "Which choice most effectively uses data from the table to illustrate the concept?",
};
const L = (pos: number) => String.fromCharCode(65 + pos);
const listVals = (names: string[], vals: number[], m: Measure) => names.map((n, k) => `${n} ${show(m, vals[k]!)}`).join("; ");
const spanOf = (m: Measure) => m.hi - m.lo;
const withAdd = (c: Ctx): Measure => {
  const m = c.m.find((x) => x.add && x.hi - x.lo >= 20);
  if (!m) throw new NoMeasures(`${c.id}: no additive measure`);
  return m;
};
const rankedBy = (xs: number[]) => xs.map((_, k) => k).sort((a, b) => xs[b]! - xs[a]!);
function retry<T>(slug: string, f: () => T | null, tries = 400): T {
  for (let t = 0; t < tries; t++) { const v = f(); if (v) return v; }
  throw new Error(`${slug}: could not satisfy data constraints`);
}
const dsOf = (key: string, title: string, columns: Dataset["columns"], rows: Dataset["rows"], caption?: string): Dataset =>
  ({ key, title, caption: caption ?? null, columns, rows });

// ============================================================ TABLES: COMPLETING A STATEMENT
const ts1: Pat = (r, c, i, pos, slug) => {
  const [m0, m1] = measures(c, i);
  const hi = i % 2 === 0, ext = hi ? "highest" : "lowest", opp = hi ? "lowest" : "highest";
  const names = r.sample(c.ents, 4);
  const a = uniq(r, 4, m0.lo, m0.hi, gapFor(m0.lo, m0.hi, 4));
  const ord = rankedBy(a);
  const iA = hi ? ord[0]! : ord[3]!, iB = ord[1]!;
  const bs = uniq(r, 4, m1.lo, m1.hi, gapFor(m1.lo, m1.hi, 4)).sort((x, y) => y - x);
  const b = new Array<number>(4);
  b[iA] = bs[1]!;
  const rest = r.shuffle([bs[0]!, bs[2]!, bs[3]!]);
  [0, 1, 2, 3].filter((k) => k !== iA).forEach((k, n) => { b[k] = rest[n]!; });
  const A = names[iA]!, B = names[iB]!, kind = c.kind, idx = hi ? 0 : 3, oidx = hi ? 3 : 0;
  const rows = names.map((name, k) => ({ name, a: a[k]!, b: b[k]! }));
  const correct = ok(`${A} had the ${ext} ${m0.s} of the four ${kind}, at ${show(m0, a[iA]!)}.`,
    (d) => ranked(d, "a")[idx] === A && get(d, A, "a") === a[iA]);
  const wrong: Cand[] = [
    bad(`${A} had the ${opp} ${m0.s} of the four ${kind}, at ${show(m0, a[iA]!)}.`,
      `${A}'s ${m0.s} (${show(m0, a[iA]!)}) is the ${ext} of the four, not the ${opp}.`, (d) => ranked(d, "a")[oidx] === A),
    bad(`${A} had the ${ext} ${m1.s} of the four ${kind}, at ${show(m1, b[iA]!)}.`,
      `That figure comes from the ${m1.s} column. ${A} is neither first nor last on ${m1.s}; the question concerns ${m0.s}.`, (d) => ranked(d, "b")[idx] === A),
    bad(`${B} had the ${ext} ${m0.s} of the four ${kind}, at ${show(m0, a[iB]!)}.`,
      `${B}'s ${m0.s} is ${show(m0, a[iB]!)}, which is not the ${ext}; ${A}'s ${show(m0, a[iA]!)} is.`, (d) => ranked(d, "a")[idx] === B),
  ];
  return build({
    slug, title: `${cap(kind)}: ${hi ? "highest" : "lowest"} ${m0.s}`, topic: "table-statements", skill: "table-locate", difficulty: 1, type: "passage_table",
    objective: "Locate the correct column and identify the highest or lowest value.",
    passage: `${c.who} recorded the ${m0.s} and the ${m1.s} at four ${kind}. The table summarizes the measurements. According to the table, ______`,
    question: P.completeTable,
    datasets: [dsOf("t", `${cap(m0.s)} and ${m1.s} at four ${kind}`, [col("name", cap(kind.replace(/s$/, "")), "text"), col("a", colLabel(m0)), col("b", colLabel(m1))], rows)],
    viz: [mkTable("t", "name")],
    hints: [`Use the ${m0.s} column; the ${m1.s} column is a distraction.`, `Rank the four ${kind} from highest to lowest ${m0.s} before reading the choices.`],
    tags: ["table", "complete-the-text"],
    solution: `Reading the ${m0.s} column: ${listVals(names, a, m0)}. ${A} has the ${ext} value (${show(m0, a[iA]!)}), so choice ${L(pos)} is the only accurate statement. The other choices reverse the ranking, use the wrong column, or name the wrong ${c.one}.`,
    passageEvidence: `"According to the table, ______" requires a statement that is accurate for the data.`,
    dataEvidence: `${cap(m0.s)}: ${listVals(names, a, m0)}.`,
  }, correct, wrong, pos, r);
};

const ts2: Pat = (r, c, i, pos, slug) => {
  const [m0] = measures(c, i, 30, 1);
  const up = i % 2 === 0, span = spanOf(m0);
  const y0 = 2014 + r.int(0, 4), y1 = y0 + r.int(5, 8);
  const built = retry(slug, () => {
    const names = r.sample(c.ents, 5);
    const ch = uniq(r, 5, Math.max(2, Math.round(span * 0.04)), Math.round(span * 0.3), Math.max(1, Math.round(span * 0.03)));
    const before = up ? uniq(r, 5, m0.lo, m0.hi - Math.round(span * 0.2), 1) : uniq(r, 5, m0.lo + Math.round(span * 0.4), m0.hi, 1);
    const after = before.map((v, k) => (up ? v + ch[k]! : v - ch[k]!));
    const iA = rankedBy(ch)[0]!, iS = rankedBy(ch)[1]!;
    const topAfter = rankedBy(after)[0]!;
    if (topAfter === iA) return null;
    return { names, ch, before, after, iA, iS, topAfter };
  });
  const { names, ch, before, after, iA, iS, topAfter } = built;
  const A = names[iA]!, S = names[iS]!, B = names[topAfter]!, verb = up ? "rose" : "fell";
  const rows = names.map((name, k) => ({ name, v0: before[k]!, v1: after[k]! }));
  const chg = (d: Parameters<typeof get>[0], n: string) => Math.abs(get(d, n, "v1") - get(d, n, "v0"));
  const biggest = (d: Parameters<typeof get>[0]) => [...rowsOf(d)].sort((x, y) => chg(d, y.name as string) - chg(d, x.name as string))[0]!.name;
  const Z = names.find((n, k) => k !== iA && k !== iS && k !== topAfter) ?? names.find((_, k) => k !== iA && k !== iS)!;
  const iZ = names.indexOf(Z);
  const correct = ok(`${A}'s ${m0.s} ${verb} from ${show(m0, before[iA]!)} in ${y0} to ${show(m0, after[iA]!)} in ${y1}, the largest change of the five ${c.kind}.`,
    (d) => biggest(d) === A && get(d, A, "v0") === before[iA] && get(d, A, "v1") === after[iA]);
  const wrong: Cand[] = [
    trap(`${B} had the highest ${m0.s} of the five ${c.kind} in ${y1}, at ${show(m0, after[topAfter]!)}.`,
      `This statement is true, but it describes the ${y1} value, not how much the ${m0.s} changed between ${y0} and ${y1}, which is what the text is about.`,
      (d) => ranked(d, "v1")[0] === B),
    bad(`${Z}'s ${m0.s} did not change between ${y0} and ${y1}.`,
      `${Z}'s ${m0.s} ${verb} from ${show(m0, before[iZ]!)} to ${show(m0, after[iZ]!)}, so it did change.`, (d) => get(d, Z, "v0") === get(d, Z, "v1")),
    bad(`${S}'s ${m0.s} ${verb} from ${show(m0, before[iS]!)} in ${y0} to ${show(m0, after[iS]!)} in ${y1}, the largest change of the five ${c.kind}.`,
      `${S}'s change was ${ch[iS]}, which is smaller than ${A}'s change of ${ch[iA]}.`, (d) => biggest(d) === S),
  ];
  return build({
    slug, title: `${cap(c.kind)}: ${up ? "largest increase" : "largest decrease"} in ${m0.s}`, topic: "table-statements", skill: "table-compare", difficulty: 2, type: "passage_table",
    objective: "Compare changes across rows rather than comparing final values.",
    passage: `${c.who} measured the ${m0.s} at five ${c.kind} in ${y0} and again in ${y1}. The ${m0.s} changed by very different amounts from one ${c.one} to the next. For example, ______`,
    question: P.completeTable,
    datasets: [dsOf("t", `${cap(m0.s)} at five ${c.kind}, ${y0} and ${y1}`, [col("name", cap(c.one), "text"), col("v0", `${y0} (${m0.unit})`), col("v1", `${y1} (${m0.unit})`)], rows)],
    viz: [mkTable("t", "name")],
    hints: [`The text is about how much each ${m0.s} changed, not about the highest value.`, `Subtract the ${y0} value from the ${y1} value for each ${c.one}.`],
    tags: ["table", "complete-the-text", "change"],
    solution: `The change in ${m0.s} from ${y0} to ${y1} was ${names.map((n, k) => `${n} ${up ? "+" : "−"}${ch[k]}`).join("; ")}. ${A} changed the most (${ch[iA]}), so choice ${L(pos)} is correct. The statement about ${B}'s ${y1} value is true but ignores change.`,
    passageEvidence: `"changed by very different amounts… For example, ______" asks for an example about the size of a change.`,
    dataEvidence: `${y0} → ${y1}: ${names.map((n, k) => `${n} ${before[k]} → ${after[k]}`).join("; ")}.`,
  }, correct, wrong, pos, r);
};

const ts3: Pat = (r, c, i, pos, slug) => {
  const m0 = withAdd(c);
  const g = retry(slug, () => {
    const names = r.sample(c.ents, 5);
    const v = uniq(r, 5, m0.lo, m0.hi, 1);
    const t = v.reduce((x, y) => x + y, 0);
    const o = rankedBy(v);
    const top2 = v[o[0]!]! + v[o[1]!]!;
    if (!(top2 * 2 > t && v[o[0]!]! * 2 < t && Math.min(...v) * 100 < 15 * t)) return null;
    return { names, v, t, o, top2 };
  });
  const { names, v, t, o, top2 } = g;
  const T1 = names[o[0]!]!, T2 = names[o[1]!]!;
  const rows = names.map((name, k) => ({ name, a: v[k]! }));
  const sumRanked = (d: Parameters<typeof get>[0], from: number, to: number) => ranked(d, "a").slice(from, to).reduce((s, n) => s + get(d, n, "a"), 0);
  const correct = ok(`${T1} and ${T2} together accounted for more than half of the combined ${m0.s} of the five ${c.kind} (${show(m0, top2)} of ${show(m0, t)}).`,
    (d) => { const tr = ranked(d, "a"); return new Set(tr.slice(0, 2)).has(T1) && new Set(tr.slice(0, 2)).has(T2) && sumRanked(d, 0, 2) === top2 && 2 * top2 > total(d, "a") && total(d, "a") === t; });
  const wrong: Cand[] = [
    bad(`${T1} alone accounted for more than half of the combined ${m0.s} of the five ${c.kind}.`,
      `${T1}'s ${show(m0, v[o[0]!]!)} is less than half of ${show(m0, t)}.`, (d) => 2 * get(d, T1, "a") > total(d, "a")),
    bad(`The three ${c.kind} with the lowest ${m0.s} together accounted for more than half of the combined total.`,
      `The three lowest total ${show(m0, t - top2)}, which is less than half of ${show(m0, t)}.`, (d) => 2 * sumRanked(d, 2, 5) > total(d, "a")),
    bad(`Each of the five ${c.kind} accounted for at least 15% of the combined ${m0.s}.`,
      `The smallest value, ${show(m0, Math.min(...v))}, is less than 15% of ${show(m0, t)}.`, (d) => rowsOf(d).every((x) => (x.a as number) * 100 >= 15 * total(d, "a"))),
  ];
  return build({
    slug, title: `${cap(c.kind)}: concentration of ${m0.s}`, topic: "table-statements", skill: "table-compare", difficulty: 3, type: "passage_table",
    objective: "Combine values across rows and compare the sum with the whole.",
    passage: `${c.who} recorded the ${m0.s} at five ${c.kind}. Most of the combined total came from just a few of the ${c.kind} rather than being spread evenly. For example, ______`,
    question: P.completeTable,
    datasets: [dsOf("t", `${cap(m0.s)} at five ${c.kind}`, [col("name", cap(c.one), "text"), col("a", colLabel(m0))], rows)],
    viz: [mkTable("t", "name")],
    hints: [`Add all five values to find the combined total, then check what share the top values make.`, `"More than half" means more than ${show(m0, t / 2)} here.`],
    tags: ["table", "complete-the-text", "sums"],
    solution: `The combined total is ${show(m0, t)}. ${T1} (${show(m0, v[o[0]!]!)}) and ${T2} (${show(m0, v[o[1]!]!)}) add to ${show(m0, top2)}, which exceeds half (${show(m0, t / 2)}), while ${T1} alone does not. Choice ${L(pos)} is accurate and shows the concentration.`,
    passageEvidence: `"Most of the combined total came from just a few of the ${c.kind}… For example, ______"`,
    dataEvidence: `${cap(m0.s)}: ${listVals(names, v, m0)}; total ${show(m0, t)}.`,
  }, correct, wrong, pos, r);
};

// ============================================================ TABLES: SUPPORTING A CLAIM
const tc1: Pat = (r, c, i, pos, slug) => {
  const [m0, m1] = measures(c, i);
  const up = i % 2 === 0;
  const names = r.sample(c.ents, 4);
  const a = uniq(r, 4, m0.lo, m0.hi, gapFor(m0.lo, m0.hi, 4));
  const b0 = uniq(r, 4, m1.lo, m1.hi, gapFor(m1.lo, m1.hi, 4));
  const oa = rankedBy(a), ob = rankedBy(b0);
  const b = new Array<number>(4);
  // assign m1 values so ranks follow m0 (up) or oppose it (down)
  const sortedB = [...b0].sort((x, y) => y - x);
  oa.forEach((idxA, rank) => { b[idxA] = up ? sortedB[rank]! : sortedB[3 - rank]!; });
  void ob;
  const rows = names.map((name, k) => ({ name, a: a[k]!, b: b[k]! }));
  const H = names[rankedBy(b)[0]!]!, Lo = names[rankedBy(b)[3]!]!, iH = names.indexOf(H), iL = names.indexOf(Lo);
  const topA = names[oa[0]!]!, botA = names[oa[3]!]!;
  const second = names[rankedBy(b)[1]!]!;
  const aIdxHigh = up ? 0 : 3, aIdxLow = up ? 3 : 0;
  const correct = ok(`The ${c.one} with the highest ${m1.s}, ${H}, had the ${up ? "highest" : "lowest"} ${m0.s} (${show(m0, a[iH]!)}), and the one with the lowest ${m1.s}, ${Lo}, had the ${up ? "lowest" : "highest"} ${m0.s} (${show(m0, a[iL]!)}).`,
    (d) => ranked(d, "b")[0] === H && ranked(d, "b")[3] === Lo && ranked(d, "a")[aIdxHigh] === H && ranked(d, "a")[aIdxLow] === Lo && get(d, H, "a") === a[iH] && get(d, Lo, "a") === a[iL]);
  const wrong: Cand[] = [
    bad(`The ${c.one} with the highest ${m1.s}, ${H}, had the ${up ? "lowest" : "highest"} ${m0.s} (${show(m0, a[iH]!)}).`,
      `${H}'s ${m0.s} (${show(m0, a[iH]!)}) is the ${up ? "highest" : "lowest"}, so this reverses the pattern.`, (d) => ranked(d, "b")[0] === H && ranked(d, "a")[up ? 3 : 0] === H),
    trap(`${topA} had a higher ${m0.s} (${show(m0, a[oa[0]!]!)}) than ${botA} (${show(m0, a[oa[3]!]!)}).`,
      `This is true, but it compares only ${m0.s}. It says nothing about ${m1.s}, so it cannot show a relationship between the two.`, (d) => get(d, topA, "a") > get(d, botA, "a")),
    bad(`The ${c.one} with the second-highest ${m1.s}, ${second}, had the highest ${m0.s} of the four.`,
      `${second} does not have the highest ${m0.s}; ${topA} does (${show(m0, a[oa[0]!]!)}).`, (d) => ranked(d, "b")[1] === ranked(d, "a")[0]),
  ];
  return build({
    slug, title: `${cap(c.kind)}: ${m1.s} and ${m0.s}`, topic: "table-claims", skill: "claim-support", difficulty: 1, type: "passage_table",
    objective: "Choose data that address both variables named in a claim.",
    passage: `${c.who} hypothesized that ${c.kind} with a higher ${m1.s} would have a ${up ? "higher" : "lower"} ${m0.s}. To test this, the researcher measured both quantities at four ${c.kind}.`,
    question: P.supportTable,
    datasets: [dsOf("t", `${cap(m1.s)} and ${m0.s} at four ${c.kind}`, [col("name", cap(c.one), "text"), col("b", colLabel(m1)), col("a", colLabel(m0))], rows)],
    viz: [mkTable("t", "name")],
    hints: [`The claim links two quantities: ${m1.s} and ${m0.s}. A good choice mentions both.`, `Sort the table by ${m1.s}, then check what happens to ${m0.s}.`],
    tags: ["table", "support-claim"],
    solution: `Sorted by ${m1.s}, the highest is ${H} and the lowest is ${Lo}. Their ${m0.s} values are ${show(m0, a[iH]!)} and ${show(m0, a[iL]!)}, which ${up ? "rise" : "fall"} with ${m1.s}, matching the claim. Choice ${L(pos)} states exactly this. The choice that compares only ${m0.s} is true but does not involve ${m1.s}.`,
    passageEvidence: `The hypothesis ties a higher ${m1.s} to a ${up ? "higher" : "lower"} ${m0.s}.`,
    dataEvidence: `${cap(m1.s)}: ${listVals(names, b, m1)}. ${cap(m0.s)}: ${listVals(names, a, m0)}.`,
  }, correct, wrong, pos, r);
};

const tc2: Pat = (r, c, i, pos, slug) => {
  const [m0, m1] = measures(c, i);
  const g = retry(slug, () => {
    const names = r.sample(c.ents, 4);
    const a = uniq(r, 4, m0.lo, m0.hi, 1), b = uniq(r, 4, m1.lo, m1.hi, 1);
    if (!(a[0]! > a[1]! && b[0]! < b[1]!)) return null;
    return { names, a, b };
  });
  const { names, a, b } = g;
  const A = names[0]!, B = names[1]!;
  const rows = names.map((name, k) => ({ name, a: a[k]!, b: b[k]! }));
  const correct = ok(`${A} had a ${m0.s} of ${show(m0, a[0]!)}, compared with ${show(m0, a[1]!)} at ${B}, and a ${m1.s} of ${show(m1, b[0]!)}, compared with ${show(m1, b[1]!)} at ${B}.`,
    (d) => get(d, A, "a") === a[0] && get(d, B, "a") === a[1] && get(d, A, "b") === b[0] && get(d, B, "b") === b[1] && get(d, A, "a") > get(d, B, "a") && get(d, A, "b") < get(d, B, "b"));
  const wrong: Cand[] = [
    trap(`${A}'s ${m0.s} (${show(m0, a[0]!)}) was higher than ${B}'s (${show(m0, a[1]!)}).`,
      `This is true, but it covers only the first part of the claim. The claim also concerns ${m1.s}.`, (d) => get(d, A, "a") > get(d, B, "a")),
    bad(`${A} had a lower ${m0.s} (${show(m0, a[0]!)}) than ${B} (${show(m0, a[1]!)}) and a higher ${m1.s} (${show(m1, b[0]!)}) than ${B} (${show(m1, b[1]!)}).`,
      `Both comparisons are reversed: ${A}'s ${m0.s} is higher and its ${m1.s} is lower than ${B}'s.`, (d) => get(d, A, "a") < get(d, B, "a") && get(d, A, "b") > get(d, B, "b")),
    bad(`${A} had both a higher ${m0.s} (${show(m0, a[0]!)} versus ${show(m0, a[1]!)}) and a higher ${m1.s} (${show(m1, b[0]!)} versus ${show(m1, b[1]!)}) than ${B}.`,
      `${A}'s ${m1.s} (${show(m1, b[0]!)}) is lower than ${B}'s (${show(m1, b[1]!)}), so the second comparison is inaccurate.`, (d) => get(d, A, "a") > get(d, B, "a") && get(d, A, "b") > get(d, B, "b")),
  ];
  return build({
    slug, title: `${A} versus ${B}: two comparisons`, topic: "table-claims", skill: "claim-complete", difficulty: 2, type: "passage_table",
    objective: "Verify that a choice supports every part of a two-part claim.",
    passage: `${c.who} compared two of four ${c.kind}, ${A} and ${B}, and suggested that they differ in two ways: ${A} has a higher ${m0.s} than ${B}, but a lower ${m1.s}.`,
    question: P.supportTable,
    datasets: [dsOf("t", `${cap(m0.s)} and ${m1.s} at four ${c.kind}`, [col("name", cap(c.one), "text"), col("a", colLabel(m0)), col("b", colLabel(m1))], rows)],
    viz: [mkTable("t", "name")],
    hints: ["The claim has two parts. Check both.", `Find ${A} and ${B} in the table and compare each column separately.`],
    tags: ["table", "support-claim", "two-part"],
    solution: `Part 1: ${A}'s ${m0.s} (${show(m0, a[0]!)}) exceeds ${B}'s (${show(m0, a[1]!)}). Part 2: ${A}'s ${m1.s} (${show(m1, b[0]!)}) is below ${B}'s (${show(m1, b[1]!)}). Only choice ${L(pos)} reports both accurately.`,
    passageEvidence: `"${A} has a higher ${m0.s} than ${B}, but a lower ${m1.s}."`,
    dataEvidence: `${A}: ${show(m0, a[0]!)}, ${show(m1, b[0]!)}. ${B}: ${show(m0, a[1]!)}, ${show(m1, b[1]!)}.`,
  }, correct, wrong, pos, r);
};

const tc3: Pat = (r, c, i, pos, slug) => {
  const [m0, m1] = measures(c, i);
  const T = m1.lo + Math.round(spanOf(m1) * 0.5), U = m0.lo + Math.round(spanOf(m0) * 0.5);
  const names = r.sample(c.ents, 5);
  const bHigh = uniq(r, 3, T + 1, m1.hi, 1), bLow = uniq(r, 2, m1.lo, T - 1, 1);
  const aHigh = uniq(r, 4, U + 1, m0.hi, 1), aLow = r.int(m0.lo, U - 1);
  const a = [aHigh[0]!, aHigh[1]!, aHigh[2]!, aLow, aHigh[3]!];
  const b = [bHigh[0]!, bHigh[1]!, bHigh[2]!, bLow[0]!, bLow[1]!];
  const rows = names.map((name, k) => ({ name, a: a[k]!, b: b[k]! }));
  const [E1, E2, E3, E4] = names as [string, string, string, string];
  const above = (d: Parameters<typeof get>[0]) => rowsOf(d).filter((x) => (x.b as number) > T).map((x) => x.name as string).sort().join("|");
  const correct = ok(`The ${c.kind} with a ${m1.s} above ${show(m1, T)} (${E1}, ${E2}, and ${E3}) all had a ${m0.s} above ${show(m0, U)} (${a[0]}, ${a[1]}, and ${a[2]}).`,
    (d) => above(d) === [E1, E2, E3].sort().join("|") && [E1, E2, E3].every((n) => get(d, n, "a") > U) && get(d, E1, "a") === a[0] && get(d, E2, "a") === a[1] && get(d, E3, "a") === a[2]);
  const wrong: Cand[] = [
    bad(`${E1}, ${E2}, and ${E4} had a ${m1.s} above ${show(m1, T)}, and all three had a ${m0.s} above ${show(m0, U)}.`,
      `${E4}'s ${m1.s} is ${show(m1, b[3]!)}, which is below ${show(m1, T)}, so it is not one of the ${c.kind} above the threshold (and its ${m0.s} is also below ${show(m0, U)}).`, (d) => get(d, E4, "b") > T),
    trap(`${E4}, which had a ${m1.s} below ${show(m1, T)}, had a ${m0.s} of ${show(m0, a[3]!)}, the lowest of the five ${c.kind}.`,
      `This is true, but it describes a ${c.one} below the threshold. The claim concerns what happens above ${show(m1, T)}.`, (d) => get(d, E4, "b") < T && ranked(d, "a")[4] === E4),
    bad(`Of the ${c.kind} with a ${m0.s} above ${show(m0, U)}, none had a ${m1.s} above ${show(m1, T)}.`,
      `${E1}, ${E2}, and ${E3} each had both a ${m0.s} above ${show(m0, U)} and a ${m1.s} above ${show(m1, T)}.`, (d) => rowsOf(d).filter((x) => (x.a as number) > U).every((x) => (x.b as number) <= T)),
  ];
  return build({
    slug, title: `${cap(c.kind)}: threshold claim`, topic: "table-claims", skill: "claim-complete", difficulty: 3, type: "passage_table",
    objective: "Test a conditional claim against every row that meets the condition.",
    passage: `${c.who} proposed that ${c.kind} with a ${m1.s} above ${show(m1, T)} also have a ${m0.s} above ${show(m0, U)}. The researcher measured both quantities at five ${c.kind}.`,
    question: P.supportTable,
    datasets: [dsOf("t", `${cap(m1.s)} and ${m0.s} at five ${c.kind}`, [col("name", cap(c.one), "text"), col("b", colLabel(m1)), col("a", colLabel(m0))], rows)],
    viz: [mkTable("t", "name")],
    hints: [`Sort by ${m1.s} and keep only the rows above ${show(m1, T)}.`, `Then check that every one of those rows is above ${show(m0, U)} on ${m0.s}.`],
    tags: ["table", "support-claim", "threshold"],
    solution: `Rows with a ${m1.s} above ${show(m1, T)} are ${E1} (${show(m1, b[0]!)}), ${E2} (${show(m1, b[1]!)}) and ${E3} (${show(m1, b[2]!)}); their ${m0.s} values (${a[0]}, ${a[1]}, ${a[2]}) are all above ${show(m0, U)}. Choice ${L(pos)} says this accurately. One choice includes a ${c.one} that is below the threshold; another describes only a ${c.one} below it.`,
    passageEvidence: `The claim is conditional: ${m1.s} above ${show(m1, T)} goes with ${m0.s} above ${show(m0, U)}.`,
    dataEvidence: `${cap(m1.s)}: ${listVals(names, b, m1)}. ${cap(m0.s)}: ${listVals(names, a, m0)}.`,
  }, correct, wrong, pos, r);
};

// ============================================================ BAR GRAPHS
const barDs = (c: Ctx, m: Measure, names: string[], v: number[], title: string): Dataset =>
  dsOf("g", title, [col("name", cap(c.one), "text"), col("a", colLabel(m))], names.map((name, k) => ({ name, a: v[k]! })));

const bg1: Pat = (r, c, i, pos, slug) => {
  const [m0] = measures(c, i);
  const hi = i % 2 === 0, ext = hi ? "highest" : "lowest", opp = hi ? "lowest" : "highest";
  const names = r.sample(c.ents, 5);
  const v = uniq(r, 5, m0.lo, m0.hi, gapFor(m0.lo, m0.hi, 5));
  const o = rankedBy(v);
  const iA = hi ? o[0]! : o[4]!, iB = o[1]!, iC = o[2]!, iD = o[3]!;
  const A = names[iA]!, B = names[iB]!, idx = hi ? 0 : 4, oidx = hi ? 4 : 0;
  const correct = ok(`${A} had the ${ext} ${m0.s} of the five ${c.kind}, at ${show(m0, v[iA]!)}.`, (d) => ranked(d, "a")[idx] === A && get(d, A, "a") === v[iA]);
  const wrong: Cand[] = [
    bad(`${A} had the ${opp} ${m0.s} of the five ${c.kind}, at ${show(m0, v[iA]!)}.`, `${A}'s bar is the ${ext} of the five, not the ${opp}.`, (d) => ranked(d, "a")[oidx] === A),
    bad(`${B} had the ${ext} ${m0.s} of the five ${c.kind}, at ${show(m0, v[iB]!)}.`, `${B}'s ${m0.s} is ${show(m0, v[iB]!)}; ${A}'s ${show(m0, v[iA]!)} is more extreme.`, (d) => ranked(d, "a")[idx] === B),
    bad(`${names[iC]} and ${names[iD]} had the same ${m0.s}.`, `${names[iC]} (${show(m0, v[iC]!)}) and ${names[iD]} (${show(m0, v[iD]!)}) have different bar heights.`, (d) => get(d, names[iC]!, "a") === get(d, names[iD]!, "a")),
  ];
  return build({
    slug, title: `${cap(c.kind)}: ${hi ? "tallest" : "shortest"} bar`, topic: "bar-graphs", skill: "bar-read", difficulty: 1, type: "passage_graph",
    objective: "Read the tallest or shortest bar and report its value.",
    passage: `${c.who} measured the ${m0.s} at five ${c.kind}. The bar graph shows the results. According to the graph, ______`,
    question: P.completeGraph,
    datasets: [barDs(c, m0, names, v, `${cap(m0.s)} at five ${c.kind}`)], viz: [mkBar("g", "name", ["a"], colLabel(m0))],
    hints: [`Find the ${hi ? "tallest" : "shortest"} bar first, then read its value.`, "Hover over a bar to inspect its exact value."],
    tags: ["bar-graph", "complete-the-text"],
    solution: `The bars show ${listVals(names, v, m0)}. The ${ext} is ${A} at ${show(m0, v[iA]!)}, so choice ${L(pos)} is accurate.`,
    passageEvidence: `"According to the graph, ______" needs a statement that matches the bars.`,
    dataEvidence: `${cap(m0.s)}: ${listVals(names, v, m0)}.`,
  }, correct, wrong, pos, r);
};

const bg2: Pat = (r, c, i, pos, slug) => {
  const m0 = withAdd(c);
  const g = retry(slug, () => {
    const names = r.sample(c.ents, 5);
    const mid = r.int(m0.lo + Math.round(spanOf(m0) * 0.3), m0.hi - Math.round(spanOf(m0) * 0.3));
    const room = Math.min(mid - m0.lo, m0.hi - mid);
    if (room < 3) return null;
    const dl = r.int(2, room - 1);
    const v = [mid + dl, mid - dl, mid, r.int(m0.lo, m0.hi), r.int(m0.lo, m0.hi)];
    if (new Set(v).size < 5) return null;
    if (v[3]! + v[4]! === 2 * mid || v[0] === 2 * mid) return null;
    return { names, v };
  });
  const { names, v } = g;
  const [A, B, C, D, E] = names as [string, string, string, string, string];
  const correct = ok(`${A} and ${B} together had twice the ${m0.s} of ${C} (${show(m0, v[0]! + v[1]!)} compared with ${show(m0, v[2]!)}).`,
    (d) => get(d, A, "a") + get(d, B, "a") === 2 * get(d, C, "a") && get(d, A, "a") + get(d, B, "a") === v[0]! + v[1]!);
  const wrong: Cand[] = [
    bad(`${A} and ${B} together had three times the ${m0.s} of ${C}.`, `${A} and ${B} together total ${show(m0, v[0]! + v[1]!)}, which is twice ${C}'s ${show(m0, v[2]!)}, not three times.`, (d) => get(d, A, "a") + get(d, B, "a") === 3 * get(d, C, "a")),
    bad(`${D} and ${E} together had twice the ${m0.s} of ${C}.`, `${D} and ${E} together total ${show(m0, v[3]! + v[4]!)}, while twice ${C}'s value is ${show(m0, 2 * v[2]!)}.`, (d) => get(d, D, "a") + get(d, E, "a") === 2 * get(d, C, "a")),
    bad(`${A} alone had twice the ${m0.s} of ${C}.`, `${A}'s ${show(m0, v[0]!)} is not twice ${C}'s ${show(m0, v[2]!)}. It is the combination of ${A} and ${B} that is.`, (d) => get(d, A, "a") === 2 * get(d, C, "a")),
  ];
  return build({
    slug, title: `${cap(c.kind)}: combining bars`, topic: "bar-graphs", skill: "bar-read", difficulty: 2, type: "passage_graph",
    objective: "Add two bars and compare the total with a third.",
    passage: `${c.who} compared the ${m0.s} at five ${c.kind}. Sometimes the values at two ${c.kind} add up to a neat multiple of the value at another. The bar graph shows the results. According to the graph, ______`,
    question: P.completeGraph,
    datasets: [barDs(c, m0, names, v, `${cap(m0.s)} at five ${c.kind}`)], viz: [mkBar("g", "name", ["a"], colLabel(m0))],
    hints: ["Read the exact bar values, then add the two bars named in each choice.", `Double ${C}'s value to see what total you are looking for.`],
    tags: ["bar-graph", "complete-the-text", "combine"],
    solution: `${A} (${show(m0, v[0]!)}) plus ${B} (${show(m0, v[1]!)}) is ${show(m0, v[0]! + v[1]!)}, which equals 2 × ${C}'s ${show(m0, v[2]!)}. Choice ${L(pos)} is the only accurate comparison.`,
    passageEvidence: `"values at two ${c.kind} add up to a neat multiple of the value at another"`,
    dataEvidence: `${cap(m0.s)}: ${listVals(names, v, m0)}.`,
  }, correct, wrong, pos, r);
};

const bg3: Pat = (r, c, i, pos, slug) => {
  const [m0] = measures(c, i, 30, 1);
  const span = spanOf(m0), y0 = 2015 + r.int(0, 5), y1 = y0 + r.int(4, 7);
  const g = retry(slug, () => {
    const names = r.sample(c.ents, 4);
    const base = uniq(r, 4, m0.lo, m0.hi - Math.round(span * 0.3), 1);
    const inc = uniq(r, 3, Math.max(2, Math.round(span * 0.04)), Math.round(span * 0.25), Math.max(1, Math.round(span * 0.03)));
    const dec = r.int(Math.max(1, Math.round(span * 0.03)), Math.max(2, Math.round(span * 0.08)));
    if (base[2]! - dec <= 0) return null;
    const after = [base[0]! + inc[0]!, base[1]! + inc[1]!, base[2]! - dec, base[3]! + inc[2]!];
    const iAfterTop = rankedBy(after)[0]!;
    if (!(inc[1]! > inc[0]!)) return null;
    return { names, base, after, iAfterTop };
  });
  const { names, base, after, iAfterTop } = g;
  const [A, B, C] = names as [string, string, string];
  const T = names[iAfterTop]!;
  const rows = names.map((name, k) => ({ name, y0: base[k]!, y1: after[k]! }));
  const dl = (d: Parameters<typeof get>[0], n: string) => get(d, n, "y1") - get(d, n, "y0");
  const correct = ok(`${B}'s ${m0.s} increased by more than ${A}'s did (from ${show(m0, base[1]!)} to ${show(m0, after[1]!)}, compared with ${show(m0, base[0]!)} to ${show(m0, after[0]!)}).`,
    (d) => dl(d, B) > dl(d, A) && dl(d, A) > 0 && get(d, B, "y0") === base[1] && get(d, B, "y1") === after[1] && get(d, A, "y0") === base[0] && get(d, A, "y1") === after[0]);
  const wrong: Cand[] = [
    bad(`${A}'s ${m0.s} increased by more than ${B}'s did.`, `${A} rose by ${after[0]! - base[0]!}, while ${B} rose by ${after[1]! - base[1]!}, so ${B}'s increase was larger.`, (d) => dl(d, A) > dl(d, B)),
    trap(`${T} had the highest ${m0.s} of the four ${c.kind} in ${y1}, at ${show(m0, after[iAfterTop]!)}.`,
      `This is true, but it describes a ${y1} value rather than the size of an increase between ${y0} and ${y1}.`, (d) => ranked(d, "y1")[0] === T),
    bad(`${C}'s ${m0.s} increased between ${y0} and ${y1}.`, `${C}'s ${m0.s} fell from ${show(m0, base[2]!)} to ${show(m0, after[2]!)}.`, (d) => dl(d, C) > 0),
  ];
  return build({
    slug, title: `${cap(c.kind)}: comparing increases`, topic: "bar-graphs", skill: "bar-groups", difficulty: 3, type: "passage_graph",
    objective: "Compare how much two grouped bars changed rather than which bar is taller.",
    passage: `${c.who} measured the ${m0.s} at four ${c.kind} in ${y0} and again in ${y1}. The grouped bar graph shows both years. Although the ${m0.s} rose at several of the ${c.kind}, the size of the increase varied. For example, ______`,
    question: P.completeGraph,
    datasets: [dsOf("g", `${cap(m0.s)} at four ${c.kind}, ${y0} and ${y1}`, [col("name", cap(c.one), "text"), col("y0", `${y0} (${m0.unit})`), col("y1", `${y1} (${m0.unit})`)], rows)],
    viz: [mkBar("g", "name", ["y0", "y1"], colLabel(m0))],
    hints: ["For each pair of bars, subtract the earlier value from the later one.", "The text is about the size of an increase, not about which bar is tallest."],
    tags: ["bar-graph", "complete-the-text", "change"],
    solution: `${A} rose by ${after[0]! - base[0]!} and ${B} rose by ${after[1]! - base[1]!}, so ${B}'s increase was larger. Choice ${L(pos)} says so accurately. The ${y1} leader (${T}) is a true fact but not about change, and ${C} actually fell.`,
    passageEvidence: `"the size of the increase varied. For example, ______"`,
    dataEvidence: `${y0} → ${y1}: ${names.map((n, k) => `${n} ${base[k]} → ${after[k]}`).join("; ")}.`,
  }, correct, wrong, pos, r);
};

// ============================================================ LINE GRAPHS
const lineDs = (c: Ctx, m: Measure, A: string, B: string, years: number[], a: number[], b: number[]): Dataset =>
  dsOf("g", `${cap(m.s)} at two ${c.kind}, ${years[0]}–${years[years.length - 1]}`,
    [col("year", "Year", "text"), col("s0", A), col("s1", B)], years.map((y, k) => ({ year: String(y), s0: a[k]!, s1: b[k]! })));
const yearsFrom = (y: number, n: number) => Array.from({ length: n }, (_, k) => y + k);
const inc = (xs: number[]) => xs.every((v, k) => k === 0 || v > xs[k - 1]!), dec = (xs: number[]) => xs.every((v, k) => k === 0 || v < xs[k - 1]!);
const col_ = (d: Parameters<typeof get>[0], key: string) => rowsOf(d).map((x) => x[key] as number);

const lg1: Pat = (r, c, i, pos, slug) => {
  const [m0] = measures(c, i);
  const years = yearsFrom(2016 + r.int(0, 4), 5);
  const g = retry(slug, () => {
    const names = r.sample(c.ents, 2);
    const a = uniq(r, 5, m0.lo, m0.hi, 1).sort((x, y) => x - y), b = uniq(r, 5, m0.lo, m0.hi, 1).sort((x, y) => y - x);
    if (!(a[0]! < b[0]! && a[4]! > b[4]!)) return null;
    return { names, a, b };
  });
  const [A, B] = g.names as [string, string];
  const up = i % 2 === 0;
  const [first, second, fa, fb] = up ? [A, B, g.a, g.b] : [B, A, g.b, g.a];
  void first; void second;
  // line "s0" is A (rising), "s1" is B (falling) in both variants; variant flips which is named in the text
  const correct = ok(`${A}'s ${m0.s} rose every year from ${years[0]} to ${years[4]}, while ${B}'s fell every year.`, (d) => inc(col_(d, "s0")) && dec(col_(d, "s1")));
  const wrong: Cand[] = [
    bad(`${B}'s ${m0.s} was higher than ${A}'s in every year shown.`, `${A}'s line starts below ${B}'s but ends above it, so the lines cross.`, (d) => col_(d, "s1").every((v, k) => v > col_(d, "s0")[k]!)),
    bad(`Both ${A}'s and ${B}'s ${m0.s} rose every year from ${years[0]} to ${years[4]}.`, `${B}'s ${m0.s} fell from ${show(m0, g.b[0]!)} to ${show(m0, g.b[4]!)}.`, (d) => inc(col_(d, "s0")) && inc(col_(d, "s1"))),
    bad(`${A}'s ${m0.s} fell every year from ${years[0]} to ${years[4]}, while ${B}'s rose every year.`, `The trends are reversed: ${A}'s rose (${show(m0, g.a[0]!)} to ${show(m0, g.a[4]!)}) and ${B}'s fell.`, (d) => dec(col_(d, "s0")) && inc(col_(d, "s1"))),
  ];
  void fa; void fb;
  return build({
    slug, title: `${cap(c.kind)}: two opposite trends`, topic: "line-graphs", skill: "line-trend", difficulty: 1, type: "passage_graph",
    objective: "Describe the direction of each line over time.",
    passage: `${c.who} tracked the ${m0.s} at two ${c.kind}, ${A} and ${B}, each year from ${years[0]} to ${years[4]}. The line graph shows the trends. According to the graph, ______`,
    question: P.completeGraph,
    datasets: [lineDs(c, m0, A, B, years, g.a, g.b)], viz: [mkLine("g", "year", ["s0", "s1"], colLabel(m0), "Year")],
    hints: ["Follow each line from the first year to the last: does it go up or down?", "Toggle a series off to look at one line at a time."],
    tags: ["line-graph", "complete-the-text", "trend"],
    solution: `${A} goes ${g.a.join(" → ")} (rising every year) and ${B} goes ${g.b.join(" → ")} (falling every year). Choice ${L(pos)} describes both lines correctly.`,
    passageEvidence: `"According to the graph, ______" asks for an accurate description of the trends.`,
    dataEvidence: `${A}: ${g.a.join(", ")}. ${B}: ${g.b.join(", ")}.`,
  }, correct, wrong, pos, r);
};

const lg2: Pat = (r, c, i, pos, slug) => {
  const [m0] = measures(c, i);
  const years = yearsFrom(2014 + r.int(0, 5), 6);
  const g = retry(slug, () => {
    const names = r.sample(c.ents, 2);
    const a = uniq(r, 6, m0.lo, m0.hi, 1).sort((x, y) => x - y), b = uniq(r, 6, m0.lo, m0.hi, 1).sort((x, y) => y - x);
    const k = a.findIndex((v, n) => v > b[n]!);
    if (k < 1 || k > 3 || a.some((v, n) => v === b[n])) return null;
    return { names, a, b, k };
  });
  const [A, B] = g.names as [string, string];
  const { a, b, k } = g;
  const first = (d: Parameters<typeof get>[0]) => { const x = col_(d, "s0"), y = col_(d, "s1"); return x.findIndex((v, n) => v > y[n]!); };
  const yearAt = (d: Parameters<typeof get>[0], n: number) => rowsOf(d)[n]!.year;
  const correct = ok(`${A}'s ${m0.s} first exceeded ${B}'s in ${years[k]}.`, (d) => yearAt(d, first(d)) === String(years[k]));
  const wrong: Cand[] = [
    bad(`${A}'s ${m0.s} first exceeded ${B}'s in ${years[k - 1]}.`, `In ${years[k - 1]}, ${A}'s ${m0.s} (${show(m0, a[k - 1]!)}) was still below ${B}'s (${show(m0, b[k - 1]!)}).`, (d) => yearAt(d, first(d)) === String(years[k - 1])),
    bad(`${A}'s ${m0.s} first exceeded ${B}'s in ${years[k + 1]}.`, `${A} was already above ${B} in ${years[k]} (${show(m0, a[k]!)} versus ${show(m0, b[k]!)}), so ${years[k + 1]} is not the first year.`, (d) => yearAt(d, first(d)) === String(years[k + 1])),
    trap(`${A}'s ${m0.s} in ${years[5]} was higher than ${B}'s.`, `This is true (${show(m0, a[5]!)} versus ${show(m0, b[5]!)}), but the text asks when ${A} first passed ${B}, not how they compare at the end.`, (d) => col_(d, "s0")[5]! > col_(d, "s1")[5]!),
  ];
  return build({
    slug, title: `${cap(c.kind)}: where the lines cross`, topic: "line-graphs", skill: "line-compare", difficulty: 2, type: "passage_graph",
    objective: "Find the first point where one line moves above another.",
    passage: `${c.who} tracked the ${m0.s} at two ${c.kind}, ${A} and ${B}, from ${years[0]} to ${years[5]}. At first ${B}'s ${m0.s} was higher, but the situation later reversed. The line graph shows the trends. According to the graph, ______`,
    question: P.completeGraph,
    datasets: [lineDs(c, m0, A, B, years, a, b)], viz: [mkLine("g", "year", ["s0", "s1"], colLabel(m0), "Year")],
    hints: [`Look for the first year in which ${A}'s line is above ${B}'s line.`, "Hover over both lines in the same year to compare exact values."],
    tags: ["line-graph", "complete-the-text", "crossing"],
    solution: `Comparing year by year, ${A} is below ${B} until ${years[k - 1]} and is above it from ${years[k]} (${show(m0, a[k]!)} versus ${show(m0, b[k]!)}). Choice ${L(pos)} names that first year. The statement about ${years[5]} is true but does not answer the question.`,
    passageEvidence: `"At first ${B}'s ${m0.s} was higher, but the situation later reversed."`,
    dataEvidence: years.map((y, n) => `${y}: ${A} ${a[n]}, ${B} ${b[n]}`).join("; ") + ".",
  }, correct, wrong, pos, r);
};

const lg3: Pat = (r, c, i, pos, slug) => {
  const [m0] = measures(c, i, 30, 1);
  const years = yearsFrom(2013 + r.int(0, 5), 6), span = spanOf(m0);
  const g = retry(slug, () => {
    const names = r.sample(c.ents, 2);
    const lo = m0.lo + Math.round(span * 0.2), hi = m0.hi - Math.round(span * 0.1);
    const a: number[] = [r.int(lo, lo + Math.round(span * 0.2))];
    for (let n = 1; n < 6; n++) a.push(a[n - 1]! + r.int(-Math.round(span * 0.08), Math.round(span * 0.18)));
    if (a.some((v) => v < m0.lo || v > hi + span)) return null;
    const diffs = a.slice(1).map((v, n) => v - a[n]!);
    if (new Set(diffs).size < 5) return null;
    const o = diffs.map((_, n) => n).sort((x, y) => diffs[y]! - diffs[x]!);
    if (diffs[o[0]!]! <= 0 || diffs[o[0]!]! === diffs[o[1]!]!) return null;
    const b = uniq(r, 6, m0.lo, m0.hi, 1);
    return { names, a, b, diffs, o };
  });
  const [A, B] = g.names as [string, string];
  const { a, b, diffs, o } = g;
  const interval = (n: number) => `from ${years[n]} to ${years[n + 1]}, when it changed from ${show(m0, a[n]!)} to ${show(m0, a[n + 1]!)}.`;
  const argmax = (d: Parameters<typeof get>[0]) => { const x = col_(d, "s0"); let best = 0; for (let n = 1; n < 5; n++) if (x[n + 1]! - x[n]! > x[best + 1]! - x[best]!) best = n; return best; };
  const mkHolds = (n: number) => (d: Parameters<typeof get>[0]) => argmax(d) === n;
  const worst = o[4]!;
  const correct = ok(interval(o[0]!), mkHolds(o[0]!));
  const wrong: Cand[] = [
    bad(interval(o[1]!), `The change over that interval (${diffs[o[1]!]! > 0 ? "+" : ""}${diffs[o[1]!]}) is smaller than the largest increase (+${diffs[o[0]!]}).`, mkHolds(o[1]!)),
    bad(interval(o[2]!), `The change over that interval (${diffs[o[2]!]! > 0 ? "+" : ""}${diffs[o[2]!]}) is smaller than the largest increase (+${diffs[o[0]!]}).`, mkHolds(o[2]!)),
    bad(interval(worst), `The change over that interval (${diffs[worst]}) is the smallest of the five, not the largest increase.`, mkHolds(worst)),
  ];
  return build({
    slug, title: `${A}: largest one-year increase`, topic: "line-graphs", skill: "line-trend", difficulty: 3, type: "passage_graph",
    objective: "Compute year-to-year changes to find the steepest rise.",
    passage: `${c.who} tracked the ${m0.s} at two ${c.kind}, ${A} and ${B}, each year from ${years[0]} to ${years[5]}. The line graph shows both. For ${A}, the largest single-year increase in ${m0.s} occurred ______`,
    question: P.completeGraph,
    datasets: [lineDs(c, m0, A, B, years, a, b)], viz: [mkLine("g", "year", ["s0", "s1"], colLabel(m0), "Year")],
    hints: [`Only ${A}'s line matters. Find the change over each one-year interval.`, "The largest increase is the steepest upward segment."],
    tags: ["line-graph", "complete-the-text", "rate-of-change"],
    solution: `${A}'s yearly changes are ${diffs.map((x, n) => `${years[n]}–${years[n + 1]}: ${x > 0 ? "+" : ""}${x}`).join(", ")}. The largest increase is +${diffs[o[0]!]}, ${interval(o[0]!).replace(/\.$/, "")}. That is choice ${L(pos)}.`,
    passageEvidence: `"the largest single-year increase in ${m0.s} occurred ______" asks for an interval.`,
    dataEvidence: `${A}: ${a.join(", ")} (${years[0]}–${years[5]}).`,
  }, correct, wrong, pos, r);
};

// ============================================================ SCATTERPLOTS
const scatterDs = (c: Ctx, m0: Measure, m1: Measure, rows: Dataset["rows"], n: number): Dataset =>
  dsOf("g", `${cap(m1.s)} and ${m0.s} at ${n} ${c.kind}`, [col("name", cap(c.one), "text"), col("x", colLabel(m1)), col("y", colLabel(m0))], rows);
const fit = (d: Parameters<typeof get>[0]) => linearRegression(rowsOf(d).map((x) => ({ x: x.x as number, y: x.y as number })))!;

const sp1: Pat = (r, c, i, pos, slug) => {
  const [m0, m1] = measures(c, i, 30);
  const up = i % 2 === 0, n = 8;
  const g = retry(slug, () => {
    const names = r.sample(c.ents.length >= n ? c.ents : [...c.ents, ...c.ents.map((e) => `${e} North`)], n);
    const xs = uniq(r, n, m1.lo, m1.hi, Math.max(1, Math.floor(spanOf(m1) / (n * 2))));
    const k = spanOf(m0) / spanOf(m1) * 0.8 * (up ? 1 : -1);
    const base = up ? m0.lo : m0.hi - Math.round(spanOf(m0) * 0.1);
    const ys = xs.map((x) => Math.round(base + (x - m1.lo) * k + r.int(-Math.round(spanOf(m0) * 0.06), Math.round(spanOf(m0) * 0.06)) + (up ? Math.round(spanOf(m0) * 0.05) : 0)));
    if (ys.some((y) => y < 1)) return null;
    const f = linearRegression(xs.map((x, q) => ({ x, y: ys[q]! })))!;
    if (Math.abs(f.r) < 0.9 || Math.sign(f.slope) !== (up ? 1 : -1)) return null;
    return { names, xs, ys };
  });
  const { names, xs, ys } = g;
  const rows = names.map((name, k) => ({ name, x: xs[k]!, y: ys[k]! }));
  const xo = rankedBy(xs), H = names[xo[0]!]!;
  const dirWord = up ? "higher" : "lower", opp = up ? "lower" : "higher";
  const correct = ok(`${cap(c.kind)} with a higher ${m1.s} tended to have a ${dirWord} ${m0.s}.`, (d) => { const f = fit(d); return f.slope * (up ? 1 : -1) > 0 && Math.abs(f.r) > 0.8; });
  const wrong: Cand[] = [
    bad(`${cap(c.kind)} with a higher ${m1.s} tended to have a ${opp} ${m0.s}.`, `The points slope ${up ? "upward" : "downward"}, so a higher ${m1.s} goes with a ${dirWord} ${m0.s}, not a ${opp} one.`, (d) => fit(d).slope * (up ? 1 : -1) < 0),
    bad(`There was little or no relationship between ${m1.s} and ${m0.s}.`, `The points follow a clear ${up ? "upward" : "downward"} pattern, so there is a relationship.`, (d) => Math.abs(fit(d).r) < 0.3),
    trap(`${H} had the highest ${m1.s} of the ${n} ${c.kind}, at ${show(m1, xs[xo[0]!]!)}.`, `This is true, but one data point does not describe how ${m1.s} and ${m0.s} are related across all ${n} ${c.kind}.`, (d) => ranked(d, "x")[0] === H),
  ];
  return build({
    slug, title: `${cap(c.kind)}: ${m1.s} and ${m0.s}`, topic: "scatterplots", skill: "scatter-relationship", difficulty: 1, type: "passage_graph",
    objective: "Describe the direction of the relationship shown by a scatterplot.",
    passage: `${c.who} measured the ${m1.s} and the ${m0.s} at ${n} ${c.kind}. Each point on the scatterplot is one ${c.one}. According to the scatterplot, ______`,
    question: P.completeGraph,
    datasets: [scatterDs(c, m0, m1, rows, n)], viz: [mkScatter("g", "x", "y", colLabel(m1), colLabel(m0), "name")],
    hints: ["Does the cloud of points rise or fall from left to right?", "Turn on the trend line to see the overall direction."],
    tags: ["scatterplot", "complete-the-text", "association"],
    solution: `The points trend ${up ? "upward" : "downward"} (r = ${fit({ datasets: [{ rows } as never] } as never).r.toFixed(2)}), so ${c.kind} with a higher ${m1.s} tended to have a ${dirWord} ${m0.s}. Choice ${L(pos)} says this. One choice reverses it, one denies any relationship, and one is a true fact about a single point.`,
    passageEvidence: `"According to the scatterplot, ______" requires a statement about the pattern.`,
    dataEvidence: `${rows.map((x) => `${x.name} (${x.x}, ${x.y})`).join("; ")}.`,
  }, correct, wrong, pos, r);
};

const sp2: Pat = (r, c, i, pos, slug) => {
  const [m0, m1] = measures(c, i, 30);
  const up = i % 2 === 0, below = i % 4 < 2, n = 8;
  const g = retry(slug, () => {
    const pool = c.ents.length >= n ? c.ents : [...c.ents, ...c.ents.map((e) => `${e} North`)];
    const names = r.sample(pool, n);
    const xs = uniq(r, n, m1.lo, m1.hi, Math.max(1, Math.floor(spanOf(m1) / (n * 2))));
    const k = spanOf(m0) / spanOf(m1) * 0.6 * (up ? 1 : -1);
    const ys = xs.map((x) => Math.round(m0.lo + spanOf(m0) * 0.2 + (x - m1.lo) * k + (up ? 0 : spanOf(m0) * 0.5) + r.int(-Math.round(spanOf(m0) * 0.03), Math.round(spanOf(m0) * 0.03))));
    const q = r.int(2, n - 3);
    ys[q] = ys[q]! + (below ? -1 : 1) * Math.round(spanOf(m0) * 0.35) * (up ? 1 : 1);
    if (ys.some((y) => y < 1)) return null;
    const pts = xs.map((x, p) => ({ x, y: ys[p]! }));
    const f = linearRegression(pts)!;
    const res = pts.map((p) => p.y - (f.intercept + f.slope * p.x));
    const o = res.map((v, p) => p).sort((p1, p2) => Math.abs(res[p2]!) - Math.abs(res[p1]!));
    if (o[0] !== q || Math.abs(res[q]!) < 2 * Math.abs(res[o[1]!]!) || Math.sign(res[q]!) !== (below ? -1 : 1)) return null;
    if (ranked({ datasets: [{ rows: xs.map((x, p) => ({ name: names[p]!, x })) }] } as never, "x")[0] === names[q]) return null;
    return { names, xs, ys, q, o };
  });
  const { names, xs, ys, q, o } = g;
  const rows = names.map((name, k) => ({ name, x: xs[k]!, y: ys[k]! }));
  const P0 = names[q]!, Q = names[o[1]!]!;
  const resid = (d: Parameters<typeof get>[0]) => { const f = fit(d); return rowsOf(d).map((x) => ({ n: x.name as string, e: (x.y as number) - (f.intercept + f.slope * (x.x as number)) })); };
  const worst = (d: Parameters<typeof get>[0]) => resid(d).sort((a, b) => Math.abs(b.e) - Math.abs(a.e))[0]!;
  const phrase = (nm: string, k: number, dir: boolean) => `${nm}, whose ${m0.s} (${show(m0, ys[k]!)}) was far ${dir ? "lower" : "higher"} than the overall trend would predict for its ${m1.s} (${show(m1, xs[k]!)}).`;
  const H = names[rankedBy(xs)[0]!]!;
  const correct = ok(phrase(P0, q, below), (d) => { const w = worst(d); return w.n === P0 && (below ? w.e < 0 : w.e > 0); });
  const wrong: Cand[] = [
    bad(phrase(P0, q, !below), `${P0}'s ${m0.s} is ${below ? "below" : "above"} the trend, not ${below ? "above" : "below"} it.`, (d) => { const w = worst(d); return w.n === P0 && (below ? w.e > 0 : w.e < 0); }),
    bad(phrase(Q, names.indexOf(Q), below), `${Q} is close to the trend line; the point that departs most is ${P0}.`, (d) => worst(d).n === Q),
    trap(`${H}, which had the highest ${m1.s} of the ${n} ${c.kind} (${show(m1, xs[rankedBy(xs)[0]!]!)}).`, `This is true, but having the highest ${m1.s} does not make ${H} an exception to the pattern.`, (d) => ranked(d, "x")[0] === H && worst(d).n !== H),
  ];
  return build({
    slug, title: `${cap(c.kind)}: the exception to the trend`, topic: "scatterplots", skill: "scatter-exception", difficulty: 2, type: "passage_graph",
    objective: "Identify the point that departs from the overall pattern and describe how.",
    passage: `${c.who} measured the ${m1.s} and the ${m0.s} at ${n} ${c.kind}. The ${m0.s} generally ${up ? "rose" : "fell"} as the ${m1.s} increased, with one exception: ______`,
    question: P.completeGraph,
    datasets: [scatterDs(c, m0, m1, rows, n)], viz: [mkScatter("g", "x", "y", colLabel(m1), colLabel(m0), "name")],
    hints: ["Turn on the trend line and look for the point farthest from it.", "Decide whether the exception is above or below the line."],
    tags: ["scatterplot", "complete-the-text", "outlier"],
    solution: `Seven points follow the ${up ? "upward" : "downward"} trend; ${P0} lies far ${below ? "below" : "above"} the trend line. Choice ${L(pos)} names ${P0} and the right direction. A point near the line, or the wrong direction, does not describe the exception.`,
    passageEvidence: `"with one exception: ______" asks for the point that breaks the pattern.`,
    dataEvidence: `${rows.map((x) => `${x.name} (${x.x}, ${x.y})`).join("; ")}.`,
  }, correct, wrong, pos, r);
};

const sp3: Pat = (r, c, i, pos, slug) => {
  let [m0, m1] = measures(c, i, 30);
  if (spanOf(m0) / spanOf(m1) < 0.6) [m0, m1] = [m1, m0]; // keep the slope readable (>= ~0.4)
  const n = 8;
  const g = retry(slug, () => {
    const pool = c.ents.length >= n ? c.ents : [...c.ents, ...c.ents.map((e) => `${e} North`)];
    const names = r.sample(pool, n);
    const xs = uniq(r, n, m1.lo, m1.hi, Math.max(1, Math.floor(spanOf(m1) / (n * 2)))).sort((a, b) => a - b);
    const b = Math.round((spanOf(m0) / spanOf(m1)) * (0.5 + r.float() * 0.8) * 10) / 10;
    const ys = xs.map((x) => Math.round(m0.lo + (x - m1.lo) * b + r.int(-Math.round(spanOf(m0) * 0.03), Math.round(spanOf(m0) * 0.03))));
    const f = linearRegression(xs.map((x, p) => ({ x, y: ys[p]! })))!;
    const st = Math.round(f.slope * 10) / 10;
    if (Math.abs(f.r) < 0.9 || st < 0.4 || st === Math.round(2 * st * 10) / 10 || Math.abs(Math.round(f.slope * 10) / 10 - f.slope) > 0.05) return null;
    const alt = [Math.round(2 * f.slope * 10) / 10, Math.round((f.slope / 2) * 10) / 10, -st];
    if (new Set([st, ...alt]).size < 4 || alt.some((v) => Math.abs(v - f.slope) <= 0.05)) return null;
    return { names, xs, ys, st, alt };
  });
  const { names, xs, ys, st, alt } = g;
  const rows = names.map((name, k) => ({ name, x: xs[k]!, y: ys[k]! }));
  const say = (v: number) => (v >= 0 ? `On average, each 1-unit increase in ${m1.s} was associated with an increase of about ${v} in ${m0.s}.` : `On average, each 1-unit increase in ${m1.s} was associated with a decrease of about ${-v} in ${m0.s}.`);
  const ok2 = (v: number) => (d: Parameters<typeof get>[0]) => Math.abs(fit(d).slope - v) <= 0.05;
  const correct = ok(say(st), ok2(st));
  const wrong: Cand[] = [
    bad(say(alt[0]!), `The slope of the trend line is about ${st}, not ${alt[0]}; that is about double.`, ok2(alt[0]!)),
    bad(say(alt[1]!), `The slope of the trend line is about ${st}, not ${alt[1]}; that is about half.`, ok2(alt[1]!)),
    bad(say(alt[2]!), `The trend slopes upward (slope about +${st}), so ${m0.s} increases with ${m1.s}.`, ok2(alt[2]!)),
  ];
  return build({
    slug, title: `${cap(c.kind)}: reading the slope`, topic: "scatterplots", skill: "scatter-relationship", difficulty: 3, type: "passage_graph",
    objective: "Interpret the slope of a line of best fit as a rate of change.",
    passage: `${c.who} measured the ${m1.s} and the ${m0.s} at ${n} ${c.kind}. The points fall close to a straight line, shown as the trend line on the scatterplot. According to the trend line, ______`,
    question: P.completeGraph,
    datasets: [scatterDs(c, m0, m1, rows, n)], viz: [mkScatter("g", "x", "y", colLabel(m1), colLabel(m0), "name")],
    hints: ["The slope is the change in the vertical value for each 1-unit change in the horizontal value.", "Pick two points on the trend line far apart and divide the rise by the run."],
    tags: ["scatterplot", "complete-the-text", "slope"],
    solution: `The least-squares line has a slope of about ${st} (${m0.s} per unit of ${m1.s}). Choice ${L(pos)} states that rate. The others double it, halve it, or reverse its sign.`,
    passageEvidence: `"According to the trend line, ______" asks for an accurate rate.`,
    dataEvidence: `${rows.map((x) => `(${x.x}, ${x.y})`).join(", ")}; slope ≈ ${st}.`,
  }, correct, wrong, pos, r);
};

// ============================================================ PERCENTAGES AND PROPORTIONS
interface Survey { who: string; group: string; ask: string; opts: string[] }
const SURVEYS: Survey[] = [
  { who: "Survey researcher Elena Costa", group: "students at a middle school", ask: "how they usually get to school", opts: ["Bus", "Walk", "Car", "Bike", "Train"] },
  { who: "Librarian Marcus Obi", group: "library patrons", ask: "which kind of book they borrow most often", opts: ["Mystery", "Biography", "Science", "Fantasy", "History"] },
  { who: "Nutrition researcher Hana Sato", group: "high school students", ask: "which lunch option they chose most often", opts: ["Sandwich", "Salad", "Pasta", "Pizza", "Soup"] },
  { who: "City analyst Rosa Delgado", group: "commuters", ask: "which type of transportation they used most weekdays", opts: ["Subway", "Bus", "Bicycle", "Car", "Walking"] },
  { who: "Volunteer coordinator Ben Whitaker", group: "volunteers", ask: "which weekly shift they prefer", opts: ["Weekday morning", "Weekday evening", "Saturday", "Sunday", "No preference"] },
  { who: "Sleep researcher Dr. Amara Eze", group: "teenagers", ask: "how many hours they usually sleep on school nights", opts: ["Under 6", "6 to 7", "7 to 8", "8 to 9", "Over 9"] },
  { who: "Museum educator Chloe Park", group: "visitors", ask: "which gallery they enjoyed most", opts: ["Space", "Ocean", "Dinosaurs", "Inventions", "Art"] },
  { who: "Recreation planner Jamal Reed", group: "residents", ask: "which activity they would most like added to the park", opts: ["Skate park", "Dog run", "Garden", "Splash pad", "Courts"] },
];
function shares(r: R, T: number, step: number, n = 5): number[] | null {
  const units = T / step;
  const cuts = new Set<number>();
  while (cuts.size < n - 1) cuts.add(r.int(1, units - 1));
  const c = [0, ...[...cuts].sort((a, b) => a - b), units];
  const parts = c.slice(1).map((x, k) => (x - c[k]!) * step);
  return new Set(parts).size === n ? parts : null;
}
const stepFor = (T: number) => ({ 200: 2, 250: 5, 400: 4, 500: 5 }[T] as number);
const survDs = (s: Survey, names: string[], counts: number[], T: number): Dataset =>
  dsOf("t", `Responses of ${T} ${s.group}`, [col("name", "Response", "text"), col("count", "Respondents")], names.map((name, k) => ({ name, count: counts[k]! })));

const pc1: Pat = (r, c, i, pos, slug) => {
  const s = SURVEYS[(i * 3) % SURVEYS.length]!;
  const T = r.pick([200, 250, 400, 500]), step = stepFor(T);
  const g = retry(slug, () => {
    const ps = shares(r, T, step); if (!ps) return null;
    const big = Math.max(...ps);
    if (big * 100 < 52 * T || big * 100 > 68 * T) return null;
    const o = ps.map((_, k) => k).sort((a, b) => ps[b]! - ps[a]!);
    const names = r.shuffle(s.opts);
    return { counts: ps, names, o };
  });
  const { counts, names, o } = g;
  const A = names[o[0]!]!, B = names[o[1]!]!, cA = counts[o[0]!]!, cB = counts[o[1]!]!;
  const half = (d: Parameters<typeof get>[0], n: string) => 2 * get(d, n, "count") > total(d, "count");
  const correct = ok(`${A} was chosen by ${cA} of the ${T} respondents, which is more than half.`, (d) => half(d, A) && get(d, A, "count") === cA && total(d, "count") === T);
  const wrong: Cand[] = [
    bad(`${B} was chosen by ${cB} of the ${T} respondents, which is more than half.`, `${cB} is less than half of ${T} (${T / 2}).`, (d) => half(d, B)),
    bad(`${A} and ${B} together were chosen by fewer than half of the ${T} respondents.`, `Together they were chosen by ${cA + cB} respondents, which is more than half of ${T}.`, (d) => 2 * (get(d, A, "count") + get(d, B, "count")) < total(d, "count")),
    trap(`${A} was the most common response, chosen by ${cA} respondents.`, `This is true, but being the most common response does not by itself show that more than half of the respondents chose it.`, (d) => ranked(d, "count")[0] === A),
  ];
  return build({
    slug, title: `Survey of ${s.group}: is it a majority?`, topic: "percentages", skill: "percent-share", difficulty: 1, type: "passage_table",
    objective: "Test whether a count is more than half of the total.",
    passage: `${s.who} asked ${T} ${s.group} ${s.ask}. The researcher claims that more than half of the respondents gave the same answer.`,
    question: P.supportTable,
    datasets: [survDs(s, names, counts, T)], viz: [mkTable("t", "name")],
    hints: [`Half of ${T} is ${T / 2}. Does any count exceed that?`, "Sort the table by number of respondents."],
    tags: ["table", "support-claim", "percent", "majority"],
    solution: `Half of ${T} is ${T / 2}. ${A} has ${cA}, which is more than half; ${B}, the next highest, has only ${cB}. Choice ${L(pos)} states this. "Most common" is true of ${A} but would be true even without a majority.`,
    passageEvidence: `"more than half of the respondents gave the same answer"`,
    dataEvidence: `${names.map((n, k) => `${n} ${counts[k]}`).join("; ")} (total ${T}).`,
  }, correct, wrong, pos, r);
};

const pc2: Pat = (r, c, i, pos, slug) => {
  const s = SURVEYS[(i * 3 + 1) % SURVEYS.length]!;
  const T = r.pick([200, 250, 400, 500]), step = stepFor(T);
  const g = retry(slug, () => {
    const ps = shares(r, T, step); if (!ps) return null;
    const names = r.shuffle(s.opts);
    const iA = r.int(0, 4);
    const pA = (ps[iA]! * 100) / T;
    const iB = ps.findIndex((_, k) => k !== iA);
    const p2 = Math.round((ps[iA]! * 100) / (T - ps[iB]!));
    const flip = pA === 50 ? 55 : 100 - pA;
    if (!Number.isInteger(pA) || pA < 8 || pA > 60 || p2 === pA || ps[iB]! === ps[iA]!) return null;
    return { counts: ps, names, iA, iB, pA, p2, flip };
  });
  const { counts, names, iA, iB, pA, p2, flip } = g;
  const A = names[iA]!, B = names[iB]!;
  const pct = (d: Parameters<typeof get>[0], n: string) => (get(d, n, "count") * 100) / total(d, "count");
  const correct = ok(`${A} accounted for ${pA}% of all ${T} responses.`, (d) => pct(d, A) === pA);
  const wrong: Cand[] = [
    bad(`${B} accounted for ${pA}% of all ${T} responses.`, `${B} was chosen by ${counts[iB]} respondents, which is ${(counts[iB]! * 100) / T}% of ${T}. The ${pA}% belongs to ${A}.`, (d) => pct(d, B) === pA),
    bad(`${A} accounted for ${p2}% of all ${T} responses.`, `${p2}% is ${counts[iA]} out of ${T - counts[iB]!}, which leaves out the ${counts[iB]} respondents who chose ${B}. The total is ${T}.`, (d) => pct(d, A) === p2),
    bad(`${A} accounted for ${flip}% of all ${T} responses.`, `${100 - pA === flip ? `${flip}% is the share of respondents who did NOT choose ${A}.` : `${flip}% does not match ${counts[iA]} out of ${T}.`}`, (d) => pct(d, A) === flip),
  ];
  return build({
    slug, title: `Survey of ${s.group}: share of the total`, topic: "percentages", skill: "percent-share", difficulty: 2, type: "passage_table",
    objective: "Convert a count to a percent of the whole.",
    passage: `${s.who} asked ${T} ${s.group} ${s.ask} and recorded one answer from each. The table shows how many gave each answer. According to the table, ______`,
    question: P.completeTable,
    datasets: [survDs(s, names, counts, T)], viz: [mkTable("t", "name")],
    hints: ["Percent of the whole = part ÷ whole × 100.", `Use all ${T} responses as the whole, not just some of them.`],
    tags: ["table", "complete-the-text", "percent"],
    solution: `${A}: ${counts[iA]} ÷ ${T} × 100 = ${pA}%. Choice ${L(pos)} gives this share. The others attach it to the wrong answer, divide by the wrong total, or report the complementary percent.`,
    passageEvidence: `"According to the table, ______" asks for an accurate statement about shares.`,
    dataEvidence: `${names.map((n, k) => `${n} ${counts[k]}`).join("; ")} (total ${T}).`,
  }, correct, wrong, pos, r);
};

const pc3: Pat = (r, c, i, pos, slug) => {
  const cc = CTX.filter((x) => x.m.some((m) => m.add && m.hi >= 150));
  const cx = cc[(i + 2) % cc.length]!, m0 = cx.m.find((m) => m.add && m.hi >= 150)!;
  const y0 = 2015 + r.int(0, 5), y1 = y0 + r.int(4, 8);
  const g = retry(slug, () => {
    const names = r.sample(cx.ents, 4);
    const before = uniq(r, 4, Math.max(m0.lo, 40), m0.hi - 40, 8).map((v) => Math.round(v / 10) * 10);
    if (new Set(before).size < 4) return null;
    const pr = uniq(r, 4, 8, 60, 3);
    const after = before.map((v, k) => Math.round(v * (100 + pr[k]!) / 100));
    const pcts = before.map((v, k) => Math.round(((after[k]! - v) * 100) / v)), abs = before.map((v, k) => after[k]! - v);
    const op = rankedBy(pcts), oa = rankedBy(abs);
    if (op[0] === oa[0] || pcts[op[0]!]! - pcts[op[1]!]! < 3 || abs[oa[0]!]! - abs[oa[1]!]! < 3 || new Set(pcts).size < 4 || Math.min(...abs) <= 0) return null;
    return { names, before, after, pcts, abs, op, oa };
  });
  const { names, before, after, pcts, abs, op, oa } = g;
  const Pn = names[op[0]!]!, Qn = names[oa[0]!]!;
  const pc = (d: Parameters<typeof get>[0], n: string) => Math.round(((get(d, n, "v1") - get(d, n, "v0")) * 100) / get(d, n, "v0"));
  const am = (d: Parameters<typeof get>[0], n: string) => get(d, n, "v1") - get(d, n, "v0");
  const topBy = (d: Parameters<typeof get>[0], f: (d: Parameters<typeof get>[0], n: string) => number) => [...rowsOf(d)].sort((a, b) => f(d, b.name as string) - f(d, a.name as string))[0]!.name;
  const correct = ok(`${Pn}'s ${m0.s} grew by ${pcts[op[0]!]}%, the largest percent increase, although ${Qn}'s grew by the largest amount (${show(m0, abs[oa[0]!]!)}).`,
    (d) => topBy(d, pc) === Pn && pc(d, Pn) === pcts[op[0]!] && topBy(d, am) === Qn && am(d, Qn) === abs[oa[0]!]);
  const wrong: Cand[] = [
    bad(`${Qn}'s ${m0.s} grew by ${pcts[oa[0]!]}%, the largest percent increase, although ${Pn}'s grew by the largest amount (${show(m0, abs[op[0]!]!)}).`,
      `The roles are swapped: ${Pn} has the largest percent increase (${pcts[op[0]!]}%) and ${Qn} has the largest amount (${show(m0, abs[oa[0]!]!)}).`, (d) => topBy(d, pc) === Qn && topBy(d, am) === Pn),
    trap(`${Qn}'s ${m0.s} grew by the largest amount, ${show(m0, abs[oa[0]!]!)}, between ${y0} and ${y1}.`, `This is true, but the text is about which grew by the largest percent, and ${Qn} is not that one.`, (d) => topBy(d, am) === Qn),
    bad(`${Pn} and ${Qn} had the same percent increase.`, `${Pn} grew by ${pcts[op[0]!]}% and ${Qn} by ${pcts[oa[0]!]}%.`, (d) => pc(d, Pn) === pc(d, Qn)),
  ];
  const rows = names.map((name, k) => ({ name, v0: before[k]!, v1: after[k]! }));
  return build({
    slug, title: `${cap(cx.kind)}: percent versus amount of growth`, topic: "percentages", skill: "percent-change", difficulty: 3, type: "passage_table",
    objective: "Distinguish the largest percent change from the largest amount of change.",
    passage: `${cx.who} compared the ${m0.s} at four ${cx.kind} in ${y0} and ${y1}. Which ${cx.one} grew most depends on whether growth is measured as an amount or as a percent. According to the table, ______`,
    question: P.completeTable,
    datasets: [dsOf("t", `${cap(m0.s)} at four ${cx.kind}, ${y0} and ${y1}`, [col("name", cap(cx.one), "text"), col("v0", `${y0} (${m0.unit})`), col("v1", `${y1} (${m0.unit})`)], rows)],
    viz: [mkTable("t", "name")],
    hints: ["Percent change = (new − old) ÷ old × 100. Amount of change = new − old.", "A site that starts small can have the biggest percent change without the biggest amount."],
    tags: ["table", "complete-the-text", "percent-change"],
    solution: `Percent growth: ${names.map((n, k) => `${n} ${pcts[k]}%`).join(", ")}. Amount of growth: ${names.map((n, k) => `${n} ${abs[k]}`).join(", ")}. ${Pn} leads in percent and ${Qn} in amount; choice ${L(pos)} says exactly that.`,
    passageEvidence: `"whether growth is measured as an amount or as a percent"`,
    dataEvidence: names.map((n, k) => `${n}: ${before[k]} → ${after[k]}`).join("; ") + ".",
  }, correct, wrong, pos, r);
};

// ============================================================ HYPOTHESES (support / weaken)
interface Exp { who: string; treat: string; subject: string; withN: string; withoutN: string; outcome: string; unit: string; sfx: string; lo: number; hi: number; exposure: string }
const EXPS: Exp[] = [
  { who: "Botanist Leila Haddad", treat: "applying a seaweed-based fertilizer", subject: "tomato plots", withN: "Fertilized plots", withoutN: "Unfertilized plots", outcome: "mean yield per plot", unit: "kg", sfx: " kg", lo: 20, hi: 70, exposure: "fertilizer" },
  { who: "Education researcher Paul Nguyen", treat: "weekly small-group tutoring", subject: "classes", withN: "Tutored classes", withoutN: "Untutored classes", outcome: "mean quiz score", unit: "points", sfx: " points", lo: 55, hi: 92, exposure: "tutoring" },
  { who: "Ecologist Ines Marchetti", treat: "planting wildflower strips beside fields", subject: "farms", withN: "Farms with strips", withoutN: "Farms without strips", outcome: "mean pollinator visits per hour", unit: "visits", sfx: " visits", lo: 8, hi: 48, exposure: "strip width" },
  { who: "Fisheries biologist Tariq Mahmood", treat: "shading stream banks with trees", subject: "stream sections", withN: "Shaded sections", withoutN: "Unshaded sections", outcome: "mean trout count per 100 m", unit: "trout", sfx: " trout", lo: 6, hi: 40, exposure: "shade" },
  { who: "Plant scientist Mika Tanaka", treat: "adding two extra hours of grow-light exposure", subject: "seedling trays", withN: "Extra-light trays", withoutN: "Standard-light trays", outcome: "mean seedling height", unit: "cm", sfx: " cm", lo: 6, hi: 30, exposure: "light" },
  { who: "Sports scientist Dana Whitfield", treat: "a structured warm-up routine", subject: "teams", withN: "Teams with the routine", withoutN: "Teams without the routine", outcome: "mean sprint speed", unit: "km/h", sfx: " km/h", lo: 18, hi: 34, exposure: "warm-up time" },
];
const SITES = ["Northfield", "Southgate", "Eastbrook", "Westmere", "Rivermont", "Highland"];
const LEVELS = ["Low", "Moderate", "High", "Very high"];
const expPick = (i: number) => EXPS[i % EXPS.length]!;
const mn = (e: Exp, v: number) => `${v}${e.sfx}`;

const hy1: Pat = (r, c, i, pos, slug) => {
  const e = expPick(i), support = i % 2 === 0;
  const g = retry(slug, () => {
    const w = r.int(e.lo, e.hi), delta = r.int(Math.max(3, Math.round((e.hi - e.lo) * 0.08)), Math.round((e.hi - e.lo) * 0.3));
    const x = support ? w - delta : w + delta;
    if (x < 1 || x > e.hi + 10) return null;
    const n1 = r.int(12, 40), n2 = r.int(12, 40);
    return { w, x, n1, n2 };
  });
  const { w, x, n1, n2 } = g;
  const rows = [{ name: e.withN, n: g.n1, mean: w }, { name: e.withoutN, n: g.n2, mean: x }];
  const cmp = (d: Parameters<typeof get>[0], f: (a: number, b: number) => boolean) => f(get(d, e.withN, "mean"), get(d, e.withoutN, "mean"));
  const correct = ok(`${e.withN} had a ${support ? "higher" : "lower"} ${e.outcome} (${mn(e, w)}) than ${e.withoutN} (${mn(e, x)}).`, (d) => cmp(d, (a, b) => (support ? a > b : a < b)) && get(d, e.withN, "mean") === w);
  const wrong: Cand[] = [
    bad(`${e.withN} had a ${support ? "lower" : "higher"} ${e.outcome} (${mn(e, w)}) than ${e.withoutN} (${mn(e, x)}).`, `${mn(e, w)} is ${support ? "higher" : "lower"} than ${mn(e, x)}, so this reverses the comparison.`, (d) => cmp(d, (a, b) => (support ? a < b : a > b))),
    trap(`${e.withN} included ${n1} ${e.subject}, compared with ${n2} for ${e.withoutN}.`, `This is true, but the number of ${e.subject} in each group says nothing about whether ${e.treat} ${support ? "raised" : "failed to raise"} the ${e.outcome}.`, (d) => get(d, e.withN, "n") === n1 && get(d, e.withoutN, "n") === n2),
    bad(`${e.withN} and ${e.withoutN} had the same ${e.outcome}.`, `The values differ: ${mn(e, w)} and ${mn(e, x)}.`, (d) => cmp(d, (a, b) => a === b)),
  ];
  return build({
    slug, title: `${cap(e.subject)}: ${support ? "supporting" : "weakening"} the hypothesis`, topic: "hypotheses", skill: support ? "hypothesis-support" : "hypothesis-weaken", difficulty: 1, type: "passage_table",
    objective: `Pick the data that ${support ? "support" : "undercut"} a hypothesis about a treatment.`,
    passage: `${e.who} hypothesized that ${e.treat} increases the ${e.outcome} of ${e.subject}. The researcher compared two groups of ${e.subject}, one with and one without the practice.`,
    question: support ? P.supportTable : P.weakenTable,
    datasets: [dsOf("t", `${cap(e.outcome)} by group`, [col("name", "Group", "text"), col("n", `Number of ${e.subject}`), col("mean", `${cap(e.outcome)} (${e.unit})`)], rows)],
    viz: [mkTable("t", "name")],
    hints: [`The hypothesis predicts a higher ${e.outcome} with the practice. Compare the two groups' means.`, "The number of items in a group is not evidence about the effect."],
    tags: ["table", support ? "support-hypothesis" : "weaken-hypothesis"],
    solution: `The hypothesis predicts a higher ${e.outcome} for ${e.withN.toLowerCase()}. The data show ${mn(e, w)} versus ${mn(e, x)}, which ${support ? "supports" : "weakens"} it. Choice ${L(pos)} states that comparison accurately.`,
    passageEvidence: `"${e.treat} increases the ${e.outcome}"`,
    dataEvidence: `${e.withN}: ${mn(e, w)} (n = ${n1}). ${e.withoutN}: ${mn(e, x)} (n = ${n2}).`,
  }, correct, wrong, pos, r);
};

const hy2: Pat = (r, c, i, pos, slug) => {
  const e = expPick(i + 1), support = i % 2 === 0;
  const [sa, sb] = r.sample(SITES, 2) as [string, string];
  const g = retry(slug, () => {
    const lo = e.lo + 5, hi = e.hi - 5, d1 = r.int(3, 12), d2 = r.int(3, 12);
    const wa = r.int(lo + d1, hi), xa = wa - d1;
    const wb = support ? r.int(lo + d2, hi) : r.int(lo, hi - d2), xb = support ? wb - d2 : wb + d2;
    if (new Set([wa, xa, wb, xb]).size < 4) return null;
    return { wa, xa, wb, xb };
  });
  const { wa, xa, wb, xb } = g;
  const rows = [{ name: sa, w: wa, x: xa }, { name: sb, w: wb, x: xb }];
  const higher = (d: Parameters<typeof get>[0], s: string) => get(d, s, "w") > get(d, s, "x");
  const correct = support
    ? ok(`At both sites, ${e.subject} with the practice had a higher ${e.outcome} than those without it: ${sa} (${mn(e, wa)} versus ${mn(e, xa)}) and ${sb} (${mn(e, wb)} versus ${mn(e, xb)}).`, (d) => higher(d, sa) && higher(d, sb) && get(d, sb, "w") === wb && get(d, sb, "x") === xb)
    : ok(`At ${sb}, ${e.subject} without the practice had a higher ${e.outcome} (${mn(e, xb)}) than those with it (${mn(e, wb)}).`, (d) => get(d, sb, "x") > get(d, sb, "w") && get(d, sb, "x") === xb);
  const wrong: Cand[] = support ? [
    bad(`At ${sa}, ${e.subject} with the practice had a higher ${e.outcome} than those without it, but at ${sb} they had a lower one.`, `At ${sb} the practice group's ${mn(e, wb)} is higher than ${mn(e, xb)}, so the pattern holds at both sites.`, (d) => higher(d, sa) && !higher(d, sb)),
    trap(`At ${sa}, ${e.subject} with the practice had a higher ${e.outcome} (${mn(e, wa)}) than those without it (${mn(e, xa)}).`, `This is true, but it covers only one of the two sites, so it does not show that the pattern holds more generally.`, (d) => higher(d, sa)),
    bad(`At neither site did ${e.subject} with the practice have a higher ${e.outcome} than those without it.`, `At both sites the practice group's value is higher.`, (d) => !higher(d, sa) && !higher(d, sb)),
  ] : [
    trap(`At ${sa}, ${e.subject} with the practice had a higher ${e.outcome} (${mn(e, wa)}) than those without it (${mn(e, xa)}).`, `This is true, but it fits the hypothesis rather than undercutting it. The question asks for data that weaken it.`, (d) => higher(d, sa)),
    bad(`At both sites, ${e.subject} without the practice had a higher ${e.outcome} than those with it.`, `At ${sa}, the practice group had the higher value (${mn(e, wa)} versus ${mn(e, xa)}).`, (d) => !higher(d, sa) && !higher(d, sb)),
    bad(`At ${sb}, ${e.subject} with the practice had a higher ${e.outcome} (${mn(e, wb)}) than those without it (${mn(e, xb)}).`, `The numbers are reversed: at ${sb} the group without the practice had ${mn(e, xb)} and the group with it had ${mn(e, wb)}.`, (d) => get(d, sb, "w") > get(d, sb, "x") && get(d, sb, "w") === wb),
  ];
  return build({
    slug, title: `${cap(e.subject)} at two sites: ${support ? "support" : "weaken"}`, topic: "hypotheses", skill: support ? "hypothesis-support" : "hypothesis-weaken", difficulty: 2, type: "passage_table",
    objective: `Check both sites before deciding whether data ${support ? "support" : "weaken"} a hypothesis.`,
    passage: `${e.who} hypothesized that ${e.treat} increases the ${e.outcome} of ${e.subject}. The researcher tested this at two sites, ${sa} and ${sb}, comparing ${e.subject} with and without the practice.`,
    question: support ? P.supportTable : P.weakenTable,
    datasets: [dsOf("t", `${cap(e.outcome)} by site and group`, [col("name", "Site", "text"), col("w", `With practice (${e.unit})`), col("x", `Without practice (${e.unit})`)], rows)],
    viz: [mkTable("t", "name")],
    hints: ["Compare the two columns within each site.", support ? "A choice that covers only one site is not enough to show a general pattern." : "Look for a site where the result goes against the hypothesis."],
    tags: ["table", support ? "support-hypothesis" : "weaken-hypothesis", "two-sites"],
    solution: support
      ? `With-practice values exceed without-practice values at ${sa} (${wa} > ${xa}) and ${sb} (${wb} > ${xb}). Only choice ${L(pos)} covers both sites accurately.`
      : `At ${sb}, the group without the practice scored higher (${xb} versus ${wb}), which is the opposite of what the hypothesis predicts. Choice ${L(pos)} reports it. The ${sa} result agrees with the hypothesis, so it cannot weaken it.`,
    passageEvidence: `"${e.treat} increases the ${e.outcome}"`,
    dataEvidence: `${sa}: ${wa} with, ${xa} without. ${sb}: ${wb} with, ${xb} without.`,
  }, correct, wrong, pos, r);
};

const hy3: Pat = (r, c, i, pos, slug) => {
  const e = expPick(i + 2), support = i % 2 === 0;
  const g = retry(slug, () => {
    const step = Math.max(3, Math.round((e.hi - e.lo) / 10));
    const v: number[] = [r.int(e.lo, e.lo + step)];
    for (let k = 1; k < 4; k++) v.push(v[k - 1]! + r.int(step, step * 2));
    if (!support) { v[2] = v[1]! - r.int(2, step); if (v[2]! <= v[0]!) return null; v[3] = Math.max(v[3]!, v[1]! + 2); }
    return new Set(v).size === 4 ? v : null;
  });
  const v = g;
  const rows = LEVELS.map((name, k) => ({ name, mean: v[k]! }));
  const vals = (d: Parameters<typeof get>[0]) => LEVELS.map((n) => get(d, n, "mean"));
  const correct = support
    ? ok(`The ${e.outcome} rose at each level of ${e.exposure}: ${v.map((x) => mn(e, x)).join(", ")} at the low, moderate, high and very high levels.`, (d) => inc(vals(d)) && vals(d).join() === v.join())
    : ok(`The high level (${mn(e, v[2]!)}) had a lower ${e.outcome} than the moderate level (${mn(e, v[1]!)}), even though it involved more ${e.exposure}.`, (d) => get(d, "High", "mean") < get(d, "Moderate", "mean") && get(d, "High", "mean") === v[2]);
  const wrong: Cand[] = support ? [
    trap(`The very high level had the highest ${e.outcome} of the four levels, at ${mn(e, v[3]!)}.`, `This is true, but the hypothesis is about every increase in ${e.exposure}, not just the top level.`, (d) => ranked(d, "mean")[0] === "Very high"),
    bad(`The low level had a higher ${e.outcome} than the very high level.`, `The low level (${mn(e, v[0]!)}) is the lowest; the very high level (${mn(e, v[3]!)}) is the highest.`, (d) => get(d, "Low", "mean") > get(d, "Very high", "mean")),
    bad(`The moderate level had a higher ${e.outcome} than the high level.`, `The moderate level (${mn(e, v[1]!)}) is lower than the high level (${mn(e, v[2]!)}).`, (d) => get(d, "Moderate", "mean") > get(d, "High", "mean")),
  ] : [
    trap(`The very high level had the highest ${e.outcome} of the four levels, at ${mn(e, v[3]!)}.`, `This is true, but it fits an increase at the top level and does not contradict the claim about each level.`, (d) => ranked(d, "mean")[0] === "Very high"),
    bad(`The ${e.outcome} rose at each level of ${e.exposure}.`, `It did not: it fell from ${mn(e, v[1]!)} at the moderate level to ${mn(e, v[2]!)} at the high level.`, (d) => inc(vals(d))),
    bad(`The low level had a higher ${e.outcome} than the moderate level.`, `The low level (${mn(e, v[0]!)}) is below the moderate level (${mn(e, v[1]!)}).`, (d) => get(d, "Low", "mean") > get(d, "Moderate", "mean")),
  ];
  return build({
    slug, title: `${cap(e.subject)}: ${e.exposure} levels (${support ? "support" : "weaken"})`, topic: "hypotheses", skill: support ? "hypothesis-support" : "hypothesis-weaken", difficulty: 3, type: "passage_table",
    objective: `Use every level of a series to ${support ? "support" : "weaken"} a claim that covers each step.`,
    passage: `${e.who} hypothesized that the ${e.outcome} of ${e.subject} rises with each increase in ${e.exposure}. The researcher measured the ${e.outcome} at four levels of ${e.exposure}.`,
    question: support ? P.supportTable : P.weakenTable,
    datasets: [dsOf("t", `${cap(e.outcome)} by level of ${e.exposure}`, [col("name", `Level of ${e.exposure}`, "text"), col("mean", `${cap(e.outcome)} (${e.unit})`)], rows)],
    viz: [mkTable("t", "name")],
    hints: ["The claim says each increase. Check every step from one level to the next.", "A fact about only the highest or lowest level cannot confirm or refute a claim about each step."],
    tags: ["table", support ? "support-hypothesis" : "weaken-hypothesis", "trend"],
    solution: support
      ? `The means are ${v.join(", ")}: each is larger than the one before. Choice ${L(pos)} reports every step. The statement about the top level alone is true but does not address each increase.`
      : `The means are ${v.join(", ")}. The drop from the moderate level (${v[1]}) to the high level (${v[2]}) contradicts "rises with each increase". Choice ${L(pos)} reports it.`,
    passageEvidence: `"rises with each increase in ${e.exposure}"`,
    dataEvidence: LEVELS.map((n, k) => `${n}: ${v[k]}`).join("; ") + ".",
  }, correct, wrong, pos, r);
};

// ============================================================ COMBINING TEXT AND DATA
const td1: Pat = (r, c, i, pos, slug) => {
  const [m0, m1] = measures(c, i);
  const below = i % 2 === 0, label = r.pick(["flagged", "high-priority", "under review"]);
  const g = retry(slug, () => {
    const names = r.sample(c.ents, 4);
    const T = m0.lo + Math.round(spanOf(m0) * 0.45);
    const on = below ? uniq(r, 1, m0.lo, T - 1, 1) : uniq(r, 1, T + 1, m0.hi, 1);
    const off = below ? uniq(r, 3, T + 1, m0.hi, 1) : uniq(r, 3, m0.lo, T - 1, 1);
    return { names, T, a: [...on, ...off], b: uniq(r, 4, m1.lo, m1.hi, 1) };
  });
  const { names, T, a, b } = g;
  const sat = (d: Parameters<typeof get>[0], n: string) => (below ? get(d, n, "a") < T : get(d, n, "a") > T);
  const opt = (k: number): Cand => {
    const body = `${names[k]}, which had a ${m0.s} of ${show(m0, a[k]!)}.`;
    return k === 0 ? ok(body, (d) => sat(d, names[0]!)) : bad(body, `${names[k]}'s ${m0.s} (${show(m0, a[k]!)}) is not ${below ? "below" : "above"} ${show(m0, T)}, so it does not meet the definition.`, (d) => sat(d, names[k]!));
  };
  const rows = names.map((name, k) => ({ name, a: a[k]!, b: b[k]! }));
  return build({
    slug, title: `${cap(c.kind)}: applying a definition`, topic: "text-and-data", skill: "text-condition", difficulty: 1, type: "passage_table",
    objective: "Apply a numerical definition from the text to a table.",
    passage: `${c.who} classifies a ${c.one} as "${label}" when its ${m0.s} is ${below ? "below" : "above"} ${show(m0, T)}. The table lists the ${m0.s} and the ${m1.s} for four ${c.kind}.`,
    question: P.illustrateTable,
    datasets: [dsOf("t", `${cap(m0.s)} and ${m1.s} at four ${c.kind}`, [col("name", cap(c.one), "text"), col("a", colLabel(m0)), col("b", colLabel(m1))], rows)],
    viz: [mkTable("t", "name")],
    hints: [`Use only the ${m0.s} column and the threshold of ${show(m0, T)}.`, `Which ${c.one} is ${below ? "below" : "above"} the threshold?`],
    tags: ["table", "definition"],
    solution: `The rule is ${m0.s} ${below ? "below" : "above"} ${show(m0, T)}. Only ${names[0]} (${show(m0, a[0]!)}) meets it; the others (${names.slice(1).map((n, k) => `${n} ${show(m0, a[k + 1]!)}`).join(", ")}) do not. Choice ${L(pos)} names ${names[0]}.`,
    passageEvidence: `"${label}" when its ${m0.s} is ${below ? "below" : "above"} ${show(m0, T)}.`,
    dataEvidence: `${cap(m0.s)}: ${listVals(names, a, m0)}.`,
  }, opt(0), [opt(1), opt(2), opt(3)], pos, r);
};

const td2: Pat = (r, c, i, pos, slug) => {
  const [m0, m1] = measures(c, i);
  const label = r.pick(["a priority site", "ready for upgrade", "eligible for funding"]);
  const T0 = m0.lo + Math.round(spanOf(m0) * 0.5), T1 = m1.lo + Math.round(spanOf(m1) * 0.5);
  const names = r.sample(c.ents, 4);
  const hiA = uniq(r, 2, T0 + 1, m0.hi, 1), loA = uniq(r, 2, m0.lo, T0 - 1, 1), loB = uniq(r, 2, m1.lo, T1 - 1, 1), hiB = uniq(r, 2, T1 + 1, m1.hi, 1);
  // 0: both, 1: first only, 2: second only, 3: neither
  const a = [hiA[0]!, hiA[1]!, loA[0]!, loA[1]!], b = [loB[0]!, hiB[0]!, loB[1]!, hiB[1]!];
  const sat = (d: Parameters<typeof get>[0], n: string) => get(d, n, "a") > T0 && get(d, n, "b") < T1;
  const reason = (k: number) => k === 1 ? `its ${m1.s} (${show(m1, b[k]!)}) is not below ${show(m1, T1)}` : k === 2 ? `its ${m0.s} (${show(m0, a[k]!)}) is not above ${show(m0, T0)}` : `neither condition is met (${m0.s} ${show(m0, a[k]!)}, ${m1.s} ${show(m1, b[k]!)})`;
  const opt = (k: number): Cand => {
    const body = `${names[k]}, with a ${m0.s} of ${show(m0, a[k]!)} and a ${m1.s} of ${show(m1, b[k]!)}.`;
    return k === 0 ? ok(body, (d) => sat(d, names[0]!)) : bad(body, `${names[k]} does not qualify: ${reason(k)}.`, (d) => sat(d, names[k]!));
  };
  const rows = names.map((name, k) => ({ name, a: a[k]!, b: b[k]! }));
  return build({
    slug, title: `${cap(c.kind)}: two-condition rule`, topic: "text-and-data", skill: "text-condition", difficulty: 2, type: "passage_table",
    objective: "Apply a definition with two conditions that must both be met.",
    passage: `${c.who} describes a ${c.one} as ${label} only if its ${m0.s} is above ${show(m0, T0)} and its ${m1.s} is below ${show(m1, T1)}. The table lists both measurements for four ${c.kind}.`,
    question: P.illustrateTable,
    datasets: [dsOf("t", `${cap(m0.s)} and ${m1.s} at four ${c.kind}`, [col("name", cap(c.one), "text"), col("a", colLabel(m0)), col("b", colLabel(m1))], rows)],
    viz: [mkTable("t", "name")],
    hints: ["Both conditions must be true at once. Check them one at a time.", "Cross out any row that fails either condition."],
    tags: ["table", "definition", "two-conditions"],
    solution: `Only ${names[0]} satisfies both: ${m0.s} ${show(m0, a[0]!)} > ${show(m0, T0)} and ${m1.s} ${show(m1, b[0]!)} < ${show(m1, T1)}. Each other choice fails at least one condition. Choice ${L(pos)} is correct.`,
    passageEvidence: `"only if its ${m0.s} is above ${show(m0, T0)} and its ${m1.s} is below ${show(m1, T1)}"`,
    dataEvidence: names.map((n, k) => `${n}: ${a[k]}, ${b[k]}`).join("; ") + ".",
  }, opt(0), [opt(1), opt(2), opt(3)], pos, r);
};

const td3: Pat = (r, c, i, pos, slug) => {
  const pool = CTX.filter((x) => x.m.some((m) => m.add && m.hi >= 150));
  const cx = pool[(i + 3) % pool.length]!, m0 = cx.m.find((m) => m.add && m.hi >= 150)!;
  const y0 = 2016 + r.int(0, 4), y1 = y0 + r.int(4, 7), thr = r.pick([25, 30]);
  const g = retry(slug, () => {
    const names = r.sample(cx.ents, 4);
    const lowB = 20 * r.int(Math.max(2, Math.ceil(m0.lo / 20)), 6), bigB = 20 * r.int(Math.max(7, lowB / 20 + 2), Math.max(8, Math.floor(m0.hi / 20)));
    const midB = 20 * r.int(3, Math.max(4, Math.floor(m0.hi / 20)));
    const p1 = thr + 5 * r.int(0, 2), p2 = 5 * r.int(2, Math.floor((thr - 5) / 5)), p3 = 5 * r.int(1, 2);
    const before = [lowB, bigB, midB, 20 * r.int(3, Math.max(4, Math.floor(m0.hi / 20)))];
    const after = [before[0]! * (100 - p1) / 100, before[1]! * (100 - p2) / 100, before[2]! * (100 - p3) / 100, before[3]! * 11 / 10];
    if (!after.every(Number.isInteger)) return null;
    const dropAbs = [before[0]! - after[0]!, before[1]! - after[1]!, before[2]! - after[2]!];
    if (!(dropAbs[1]! > dropAbs[0]!)) return null;
    return { names, before, after, p1, p2 };
  });
  const { names, before, after } = g;
  const drop = (d: Parameters<typeof get>[0], n: string) => ((get(d, n, "v0") - get(d, n, "v1")) * 100) / get(d, n, "v0");
  const opt = (k: number): Cand => {
    const body = `${names[k]}, whose ${m0.s} changed from ${show(m0, before[k]!)} in ${y0} to ${show(m0, after[k]!)} in ${y1}.`;
    const dk = ((before[k]! - after[k]!) * 100) / before[k]!;
    const why = k === 1 ? `${names[k]} had the largest drop in amount (${before[k]! - after[k]!}), but that is only a ${Math.round(dk)}% decline, below ${thr}%.`
      : k === 3 ? `${names[k]}'s ${m0.s} rose, so it did not decline at all.` : `${names[k]}'s decline is only ${Math.round(dk)}%, below ${thr}%.`;
    return k === 0 ? ok(body, (d) => drop(d, names[0]!) >= thr) : bad(body, why, (d) => drop(d, names[k]!) >= thr);
  };
  const rows = names.map((name, k) => ({ name, v0: before[k]!, v1: after[k]! }));
  return build({
    slug, title: `${cap(cx.kind)}: a ${thr}% decline`, topic: "text-and-data", skill: "data-illustrates", difficulty: 3, type: "passage_table",
    objective: "Apply a percent-change definition, not a raw-difference one.",
    passage: `${cx.who} defines a "major decline" as a drop in ${m0.s} of at least ${thr}% between ${y0} and ${y1}. The table shows the ${m0.s} at four ${cx.kind} in both years.`,
    question: P.illustrateTable,
    datasets: [dsOf("t", `${cap(m0.s)} at four ${cx.kind}, ${y0} and ${y1}`, [col("name", cap(cx.one), "text"), col("v0", `${y0} (${m0.unit})`), col("v1", `${y1} (${m0.unit})`)], rows)],
    viz: [mkTable("t", "name")],
    hints: [`Percent decline = (earlier − later) ÷ earlier × 100.`, "The largest drop in amount may not be the largest drop in percent."],
    tags: ["table", "definition", "percent-change"],
    solution: `Percent declines: ${names.map((n, k) => `${n} ${Math.round(((before[k]! - after[k]!) * 100) / before[k]!)}%`).join(", ")}. Only ${names[0]} reaches ${thr}%. ${names[1]} lost the most in amount but not in percent. Choice ${L(pos)} is correct.`,
    passageEvidence: `"a drop in ${m0.s} of at least ${thr}%"`,
    dataEvidence: names.map((n, k) => `${n}: ${before[k]} → ${after[k]}`).join("; ") + ".",
  }, opt(0), [opt(1), opt(2), opt(3)], pos, r);
};

// ============================================================ AVOIDING DATA TRAPS
const dt1: Pat = (r, c, i, pos, slug) => {
  const [m0, m1] = measures(c, i);
  const g = retry(slug, () => {
    const names = r.sample(c.ents, 4);
    const a = uniq(r, 4, m0.lo, m0.hi, gapFor(m0.lo, m0.hi, 4)), b = uniq(r, 4, m1.lo, m1.hi, 1);
    if (rankedBy(a)[0] !== 0 || b.filter((x) => x < b[0]!).length < 2) return null;
    return { names, a, b };
  });
  const { names, a, b } = g;
  const [A, B] = names as [string, string];
  const rows = names.map((name, k) => ({ name, a: a[k]!, b: b[k]! }));
  const correct = ok(`${A} had the highest ${m0.s} of the four ${c.kind}, at ${show(m0, a[0]!)}.`, (d) => ranked(d, "a")[0] === A && get(d, A, "a") === a[0]);
  const wrong: Cand[] = [
    trap(`${A}'s ${m1.s} (${show(m1, b[0]!)}) was higher than that of at least two of the other ${c.kind}.`, `This is true, but it concerns ${m1.s}. The claim is about ${m0.s}, so this evidence is irrelevant.`, (d) => rowsOf(d).filter((x) => (x.b as number) < get(d, A, "b")).length >= 2),
    bad(`${A} had the second-highest ${m0.s} of the four ${c.kind}.`, `${A}'s ${m0.s} (${show(m0, a[0]!)}) is the highest, not second-highest.`, (d) => ranked(d, "a")[1] === A),
    bad(`${B} had a higher ${m0.s} (${show(m0, a[1]!)}) than ${A} (${show(m0, a[0]!)}).`, `${show(m0, a[1]!)} is lower than ${show(m0, a[0]!)}.`, (d) => get(d, B, "a") > get(d, A, "a")),
  ];
  return build({
    slug, title: `${cap(c.kind)}: relevant versus true`, topic: "data-traps", skill: "true-but-irrelevant", difficulty: 1, type: "passage_table",
    objective: "Reject a choice that is true but about the wrong variable.",
    passage: `${c.who} wrote that ${A} stood out among four ${c.kind} because of its high ${m0.s}. The table lists the ${m0.s} and the ${m1.s} for each.`,
    question: P.supportTable,
    datasets: [dsOf("t", `${cap(m0.s)} and ${m1.s} at four ${c.kind}`, [col("name", cap(c.one), "text"), col("a", colLabel(m0)), col("b", colLabel(m1))], rows)],
    viz: [mkTable("t", "name")],
    hints: [`The claim is about ${m0.s}. Evidence about ${m1.s} cannot support it.`, "A choice can be accurate and still not answer the question."],
    tags: ["table", "support-claim", "relevance"],
    solution: `The claim concerns ${m0.s}. ${A} has ${show(m0, a[0]!)}, the highest of the four. Choice ${L(pos)} says so. The statement about ${m1.s} is true but irrelevant to the claim.`,
    passageEvidence: `"stood out among four ${c.kind} because of its high ${m0.s}"`,
    dataEvidence: `${cap(m0.s)}: ${listVals(names, a, m0)}.`,
  }, correct, wrong, pos, r);
};

const dt2: Pat = (r, c, i, pos, slug) => {
  const [m0, m1] = measures(c, i);
  const names = r.sample(c.ents, 4);
  const a = uniq(r, 4, m0.lo, m0.hi, gapFor(m0.lo, m0.hi, 4)), b0 = uniq(r, 4, m1.lo, m1.hi, gapFor(m1.lo, m1.hi, 4));
  const oa = rankedBy(a), sortedB = [...b0].sort((x, y) => y - x), b = new Array<number>(4);
  oa.forEach((idxA, rank) => { b[idxA] = sortedB[rank]!; });
  const ob = rankedBy(b); // identical order to oa
  const rows = names.map((name, k) => ({ name, a: a[k]!, b: b[k]! }));
  const order = ob.map((k) => names[k]!);
  const H = order[0]!, Lw = order[3]!;
  const same = (d: Parameters<typeof get>[0]) => ranked(d, "a").join("|") === ranked(d, "b").join("|") && ranked(d, "b").join("|") === order.join("|");
  const correct = ok(`The four surveyed ${c.kind} ranked in the same order on ${m1.s} and ${m0.s}: ${order[0]}, ${order[1]}, ${order[2]}, then ${order[3]}.`, same);
  const wrong: Cand[] = [
    { body: `Across all ${c.kind} everywhere, a higher ${m1.s} guarantees a higher ${m0.s}.`, holds: () => false, fits: true,
      why: `The table covers only four ${c.kind}. It cannot show what is true of all ${c.kind}, and an association is not a guarantee.` },
    bad(`The ${c.one} with the lowest ${m1.s}, ${Lw}, had the highest ${m0.s} of the four.`, `${Lw} has the lowest ${m0.s} (${show(m0, a[names.indexOf(Lw)]!)}) as well as the lowest ${m1.s}.`, (d) => ranked(d, "b")[3] === Lw && ranked(d, "a")[0] === Lw),
    trap(`${H} had the highest ${m1.s} of the four ${c.kind}, at ${show(m1, b[names.indexOf(H)]!)}.`, `This is true, but it describes one ${c.one}; it does not show that the pattern holds across all four.`, (d) => ranked(d, "b")[0] === H),
  ];
  return build({
    slug, title: `${cap(c.kind)}: staying within the data`, topic: "data-traps", skill: "overgeneralization", difficulty: 2, type: "passage_table",
    objective: "Reject conclusions that reach beyond the sample or beyond what the data show.",
    passage: `${c.who} surveyed four ${c.kind} in one region and concluded that, at those ${c.kind}, a higher ${m1.s} goes with a higher ${m0.s}.`,
    question: P.supportTable,
    datasets: [dsOf("t", `${cap(m1.s)} and ${m0.s} at four ${c.kind}`, [col("name", cap(c.one), "text"), col("b", colLabel(m1)), col("a", colLabel(m0))], rows)],
    viz: [mkTable("t", "name")],
    hints: ["The conclusion is limited to these four sites. A good choice stays within that limit.", "Be wary of words like “everywhere” and “guarantees”."],
    tags: ["table", "support-claim", "overgeneralization"],
    solution: `Ranking the ${c.kind} by ${m1.s} gives ${order.join(", ")}, the same order as for ${m0.s}. Choice ${L(pos)} reports that for the four ${c.kind} surveyed. The "everywhere… guarantees" choice goes far beyond four sites.`,
    passageEvidence: `"in one region… at those ${c.kind}" limits the conclusion to the four sites.`,
    dataEvidence: `${cap(m1.s)}: ${listVals(names, b, m1)}. ${cap(m0.s)}: ${listVals(names, a, m0)}.`,
  }, correct, wrong, pos, r);
};

const dt3: Pat = (r, c, i, pos, slug) => {
  const [m0, m1] = measures(c, i);
  const names = r.sample(c.ents, 4);
  const a = uniq(r, 4, m0.lo, m0.hi, gapFor(m0.lo, m0.hi, 4)), b0 = uniq(r, 4, m1.lo, m1.hi, gapFor(m1.lo, m1.hi, 4));
  const oa = rankedBy(a), sortedB = [...b0].sort((x, y) => y - x), b = new Array<number>(4);
  oa.forEach((idxA, rank) => { b[idxA] = sortedB[rank]!; });
  const rows = names.map((name, k) => ({ name, a: a[k]!, b: b[k]! }));
  const iH = rankedBy(b)[0]!, iL = rankedBy(b)[3]!, H = names[iH]!, Lw = names[iL]!;
  const correct = ok(`${H}, with the highest ${m1.s} (${show(m1, b[iH]!)}), also had the highest ${m0.s} (${show(m0, a[iH]!)}), and ${Lw}, with the lowest ${m1.s} (${show(m1, b[iL]!)}), had the lowest ${m0.s} (${show(m0, a[iL]!)}).`,
    (d) => ranked(d, "b")[0] === H && ranked(d, "a")[0] === H && ranked(d, "b")[3] === Lw && ranked(d, "a")[3] === Lw);
  const wrong: Cand[] = [
    { body: `A higher ${m1.s} causes a higher ${m0.s}, as the table shows.`, holds: () => false, fits: true,
      why: `A table of measurements shows that the two quantities go together, not that one causes the other. The researcher explicitly warned against this conclusion.` },
    { body: `The table proves that raising the ${m1.s} at any ${c.one} would raise its ${m0.s}.`, holds: () => false, fits: true,
      why: `The table is observational and covers four ${c.kind}; it cannot prove what would happen if a ${c.one} were changed.` },
    bad(`${H}, with the highest ${m1.s} (${show(m1, b[iH]!)}), had the lowest ${m0.s} (${show(m0, a[iH]!)}).`, `${H}'s ${m0.s} (${show(m0, a[iH]!)}) is the highest, not the lowest.`, (d) => ranked(d, "b")[0] === H && ranked(d, "a")[3] === H),
  ];
  return build({
    slug, title: `${cap(c.kind)}: association is not causation`, topic: "data-traps", skill: "overgeneralization", difficulty: 3, type: "passage_table",
    objective: "Describe an association without claiming causation.",
    passage: `${c.who} noticed that ${c.kind} with a higher ${m1.s} also had a higher ${m0.s}, but cautioned that the data cannot show whether one causes the other. The table shows measurements at four ${c.kind}.`,
    question: "Which choice most effectively uses data from the table to illustrate the pattern the researcher describes without overstating it?",
    datasets: [dsOf("t", `${cap(m1.s)} and ${m0.s} at four ${c.kind}`, [col("name", cap(c.one), "text"), col("b", colLabel(m1)), col("a", colLabel(m0))], rows)],
    viz: [mkTable("t", "name")],
    hints: ["The researcher warned against claiming cause. Rule out any choice that does.", "Look for the choice that only reports what the numbers show."],
    tags: ["table", "causation", "overgeneralization"],
    solution: `${H} has the highest ${m1.s} and the highest ${m0.s}; ${Lw} has the lowest of both. Choice ${L(pos)} reports this association without claiming a cause. The "causes" and "proves" choices overstate what a table of measurements can show.`,
    passageEvidence: `"the data cannot show whether one causes the other"`,
    dataEvidence: `${cap(m1.s)}: ${listVals(names, b, m1)}. ${cap(m0.s)}: ${listVals(names, a, m0)}.`,
  }, correct, wrong, pos, r);
};

// ============================================================ PLAN
const PATTERNS: Record<string, Record<1 | 2 | 3, Pat>> = {
  "table-statements": { 1: ts1, 2: ts2, 3: ts3 },
  "table-claims": { 1: tc1, 2: tc2, 3: tc3 },
  "bar-graphs": { 1: bg1, 2: bg2, 3: bg3 },
  "line-graphs": { 1: lg1, 2: lg2, 3: lg3 },
  scatterplots: { 1: sp1, 2: sp2, 3: sp3 },
  percentages: { 1: pc1, 2: pc2, 3: pc3 },
  hypotheses: { 1: hy1, 2: hy2, 3: hy3 },
  "text-and-data": { 1: td1, 2: td2, 3: td3 },
  "data-traps": { 1: dt1, 2: dt2, 3: dt3 },
};

/** Total questions per topic and difficulty after generation (existing launch questions count toward them). */
export const TARGET_PER_CELL: Record<1 | 2 | 3, number> = { 1: 7, 2: 8, 3: 7 };
export const EXTRA: Record<string, Partial<Record<1 | 2 | 3, number>>> = { "table-statements": { 2: 1 }, "table-claims": { 2: 1 } };

export function generateQuestions(existing: { topicSlug: string; difficulty: Difficulty }[]): SeedQuestion[] {
  const have: Record<string, number> = {};
  for (const q of existing) { const k = `${q.topicSlug}:${q.difficulty}`; have[k] = (have[k] ?? 0) + 1; }
  const out: SeedQuestion[] = [];
  let g = 0;
  for (const topic of Object.keys(PATTERNS)) {
    for (const d of [1, 2, 3] as const) {
      const want = TARGET_PER_CELL[d] + (EXTRA[topic]?.[d] ?? 0), need = Math.max(0, want - (have[`${topic}:${d}`] ?? 0));
      for (let k = 0; k < need; k++, g++) {
        const slug = `gen-${topic}-d${d}-${String(k + 1).padStart(2, "0")}`;
        const start = (g * 5 + k * 3 + d) % CTX.length;
        let made: SeedQuestion | null = null;
        for (let a = 0; a < CTX.length && !made; a++) {
          try {
            made = PATTERNS[topic]![d]!(new R(slug), CTX[(start + a) % CTX.length]!, k + (have[`${topic}:${d}`] ?? 0), out.length % 4, slug);
          } catch (e) { if (!(e instanceof NoMeasures)) throw e; }
        }
        if (!made) throw new Error(`${slug}: no context supports this pattern`);
        out.push(made);
      }
    }
  }
  // titles are shown in lists: make repeats distinguishable
  const seen: Record<string, number> = {};
  for (const q of out) {
    const n = (seen[q.doc.title] = (seen[q.doc.title] ?? 0) + 1);
    if (n > 1) q.doc.title = `${q.doc.title} (${n})`;
  }
  return out;
}
