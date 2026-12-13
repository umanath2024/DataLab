/**
 * v2 families built on tables: completing statements, two-part claims,
 * percentages and rates, and conditions stated in the passage.
 */
import type { QuestionDocument } from "@satdl/types";
import { ENT, SHARE, DOSE, PROGRAMS, type Meas, type ShareStudy } from "./studies";
import {
  NoFit, QT, R, bad, build, cap, col, dsOf, join, lower, mkTable, ok, retry, rowsOf, num, argmax, byDesc, spread, pct, trap, uniqueTop, L,
  poss, an, withUnit, type Family, type Cand,
} from "./kit";

const f = (m: Meas, v: number) => withUnit(v, m.suffix);
const span = (m: Meas) => m.hi - m.lo;
const grpOf = (s: ShareStudy) => lower(s.groupLabel);
/** "in Harborview" / "among 18- to 24-year-olds" */
const inG = (s: ShareStudy, g: string) => `${s.prep ?? "in"} ${g}`;
const plural = (noun: string) => (/y$/.test(noun) ? noun.replace(/y$/, "ies") : /s$/.test(noun) ? noun : `${noun}s`);
const catsSentence = (s: ShareStudy) =>
  `The three categories were ${s.cats[0]!.name} (${s.cats[0]!.def}); ${s.cats[1]!.name} (${s.cats[1]!.def}); and ${s.cats[2]!.name} (${s.cats[2]!.def}).`;
const groupRows = (d: QuestionDocument) => rowsOf(d).filter((r) => r.name !== "Overall");
const setEq = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

// =====================================================================================
// TABLE STATEMENTS
// =====================================================================================

/** Easy: every site shares one property, but one site stands apart on another measure. */
const tsEasy: Family = {
  key: "ts-e", topic: "table-statements", skill: "table-locate", level: 1,
  make: ({ r, i, pos, slug }) => {
    const s = ENT[i % ENT.length]!;
    const ai = i % 3, bi = (i + 1) % 3;
    const A = s.m[ai]!, B = s.m[bi]!;
    if (span(A) < 10 || span(B) < 6) throw new NoFit("spans");
    const nm = r.sample(s.ents, 5);
    const T = Math.round(B.lo + 0.3 * span(B));
    return retry(slug, () => {
      const bv = spread(r, 5, T + 1, B.hi, Math.max(1, Math.floor(span(B) / 14)));
      const others = spread(r, 4, A.lo + Math.ceil(0.5 * span(A)), A.hi, Math.max(1, Math.floor(span(A) / 14)));
      const low = r.int(A.lo, A.lo + Math.floor(0.15 * span(A)));
      const e = r.int(0, 4);
      const av: number[] = []; let k = 0;
      for (let j = 0; j < 5; j++) av[j] = j === e ? low : others[k++]!;
      const E = nm[e]!;
      const order = [...av.keys()].sort((x, y) => av[x]! - av[y]!);
      const F = nm[order[1]!]!;
      const rows = nm.map((name, j) => ({ name, a: av[j]!, b: bv[j]! }));
      const standsApart = (name: string) => (d: QuestionDocument) => {
        const vals = rowsOf(d).map((x) => x.a as number).sort((p, q) => p - q);
        return num(d, name, "a") === vals[0] && vals[0]! <= vals[1]! - 0.25 * span(A);
      };
      const correct = ok(`but ${E} had a much lower ${A.s} than the other four ${s.kind} did.`, standsApart(E));
      const wrong: Cand[] = [
        bad(`and all five ${s.kind} had nearly the same ${A.s}.`,
          `The ${A.s} values range from ${f(A, Math.min(...av))} to ${f(A, Math.max(...av))}, so they are not nearly the same.`,
          (d) => { const v = rowsOf(d).map((x) => x.a as number); return Math.max(...v) - Math.min(...v) <= 0.1 * span(A); }),
        bad(`even though each ${poss(s.one)} ${B.s} changed from one week to the next.`,
          `The table gives a single ${B.s} for each ${s.one}, so it cannot show week-to-week changes.`, () => false),
        bad(`but ${F} had a much lower ${A.s} than the other four ${s.kind} did.`,
          `${poss(F)} ${A.s} (${f(A, av[order[1]!]!)}) is higher than ${poss(E)} (${f(A, low)}), so ${F} does not have a lower ${A.s} than all the others.`,
          standsApart(F)),
      ];
      return build({
        slug, title: `${cap(s.kind)}: the ${s.one} that stands apart on ${A.s}`, topic: "table-statements", skill: "table-locate", difficulty: 1, type: "passage_table",
        objective: "Use two columns of a table to complete a statement about what the entities share and how one differs.",
        passage: join(s.intro, A.def, B.def, `The table shows these two measurements for five of the ${s.kind} in the study. According to the table, the ${B.s} was above ${f(B, T)} at all five ${s.kind}, ______`),
        question: QT.completeTable,
        datasets: [dsOf("t", `${cap(A.s)} and ${B.s} at five ${s.kind}`, [col("name", cap(s.one), "text"), col("a", A.label), col("b", B.label)], rows)],
        viz: [mkTable("t", "name")],
        hints: [`The first part of the statement is about the ${B.s} column. What does the ${A.s} column show?`, "Look for a value that is far from the others, not just slightly different."],
        tags: ["table", "complete-the-text", "two-columns"],
        solution: `Every ${s.one} has ${an(B.s)} ${B.s} above ${f(B, T)}, as the statement says. In the ${A.s} column, ${E} has ${f(A, low)}, while the other four range from ${f(A, Math.min(...others))} to ${f(A, Math.max(...others))}. Choice ${L(pos)} correctly contrasts ${E} with the rest; the other choices describe a sameness the data do not show, a change the table cannot show, or the wrong ${s.one}.`,
        passageEvidence: `"the ${B.s} was above ${f(B, T)} at all five ${s.kind}, ______"`,
        dataEvidence: `${cap(A.s)}: ${nm.map((n, j) => `${n} ${f(A, av[j]!)}`).join("; ")}.`,
      }, correct, wrong, pos, r);
    });
  },
};

/** Medium: find an example in which two measures do NOT rise together. */
const tsMedium: Family = {
  key: "ts-m", topic: "table-statements", skill: "table-compare", level: 2,
  make: ({ r, i, pos, slug }) => {
    const s = ENT[(i + 3) % ENT.length]!;
    const [A, B, C] = [s.m[i % 3]!, s.m[(i + 1) % 3]!, s.m[(i + 2) % 3]!];
    if (span(A) < 8 || span(B) < 8) throw new NoFit("spans");
    const nm = r.sample(s.ents, 6);
    return retry(slug, () => {
      const av = spread(r, 6, A.lo, A.hi, Math.max(1, Math.floor(span(A) / 16)));
      const bv = spread(r, 6, B.lo, B.hi, Math.max(1, Math.floor(span(B) / 16)));
      const cv = spread(r, 6, C.lo, C.hi, Math.max(1, Math.floor(span(C) / 16)));
      const pairs: [number, number][] = [];
      for (let p = 0; p < 6; p++) for (let q = 0; q < 6; q++) if (p !== q && av[p]! > av[q]!) pairs.push([p, q]);
      const clearA = (p: number, q: number) => av[p]! - av[q]! >= span(A) / 10;
      const clearB = (p: number, q: number) => Math.abs(bv[p]! - bv[q]!) >= span(B) / 10;
      const ex = r.shuffle(pairs.filter(([p, q]) => clearA(p, q) && clearB(p, q) && bv[p]! < bv[q]!));
      const together = r.shuffle(pairs.filter(([p, q]) => clearA(p, q) && clearB(p, q) && bv[p]! > bv[q]!));
      const viaC = r.shuffle(pairs.filter(([p, q]) => clearA(p, q) && cv[q]! - cv[p]! >= span(C) / 10));
      if (!ex.length || together.length < 2 || !viaC.length) return null;
      const [P, Q] = ex[0]!, [Rr, S] = together[0]!, [X, Y] = together.find(([a, b]) => !(a === Rr && b === S))!;
      const uv = viaC.find(([a, b]) => !(a === P && b === Q));
      if (!uv) return null;
      const [U, V] = uv;
      const n = (k: number) => nm[k]!;
      const rows = nm.map((name, j) => ({ name, a: av[j]!, b: bv[j]!, c: cv[j]! }));
      const stmt = (p: number, q: number, k: "b" | "c", m: Meas, conj: string, higher: number, lowerOne: number) =>
        `${n(p)} had a higher ${A.s} than ${n(q)} did (${f(A, av[p]!)} versus ${f(A, av[q]!)}), ${conj} ${n(higher)} had a higher ${m.s} (${f(m, k === "b" ? bv[higher]! : cv[higher]!)} versus ${f(m, k === "b" ? bv[lowerOne]! : cv[lowerOne]!)}).`;
      const holdsPair = (p: number, q: number, k: "b" | "c", higher: number, lowerOne: number) => (d: QuestionDocument) =>
        num(d, n(p), "a") > num(d, n(q), "a") && num(d, n(higher), k) > num(d, n(lowerOne), k);
      const correct = ok(stmt(P, Q, "b", B, "but", Q, P), holdsPair(P, Q, "b", Q, P));
      const wrong: Cand[] = [
        trap(stmt(Rr, S, "b", B, "and", Rr, S),
          `This is accurate, but ${n(Rr)} is higher on both measures, so it shows the two rising together rather than an exception.`, holdsPair(Rr, S, "b", Rr, S)),
        trap(stmt(U, V, "c", C, "but", V, U),
          `This is accurate, but it compares ${C.s}, not ${B.s}, so it is not an example of the pattern ${s.sur} noticed.`, holdsPair(U, V, "c", V, U)),
        bad(stmt(X, Y, "b", B, "but", Y, X),
          `${poss(n(Y))} ${B.s} (${f(B, bv[Y]!)}) is lower than ${poss(n(X))} (${f(B, bv[X]!)}), so the second half of this statement is inaccurate.`, holdsPair(X, Y, "b", Y, X)),
      ];
      return build({
        slug, title: `${cap(s.kind)}: when ${A.s} and ${B.s} part ways`, topic: "table-statements", skill: "table-compare", difficulty: 2, type: "passage_table",
        objective: "Compare two entities on two measures to find an example that matches a described pattern.",
        passage: join(s.intro, A.def, B.def, C.def, `Comparing the ${s.kind}, ${s.sur} noticed that ${an(s.one)} ${s.one} with a higher ${A.s} did not necessarily have a higher ${B.s}. For example, according to the table, ______`),
        question: QT.completeTable,
        datasets: [dsOf("t", `Measurements at six ${s.kind}`, [col("name", cap(s.one), "text"), col("a", A.label), col("b", B.label), col("c", C.label)], rows)],
        viz: [mkTable("t", "name")],
        hints: [`An example of the pattern needs one ${s.one} higher on ${A.s} but lower on ${B.s}.`, `Check both numbers in each choice against the table, and make sure the choice is about ${B.s}.`],
        tags: ["table", "complete-the-text", "compare-entities"],
        solution: `The pattern is a pair where ${A.s} and ${B.s} move in opposite directions. ${n(P)} has the higher ${A.s} (${f(A, av[P]!)} versus ${f(A, av[Q]!)}) but the lower ${B.s} (${f(B, bv[P]!)} versus ${f(B, bv[Q]!)}), so choice ${L(pos)} is an example of it.`,
        passageEvidence: `"a ${s.one} with a higher ${A.s} did not necessarily have a higher ${B.s}"`,
        dataEvidence: `${n(P)}: ${f(A, av[P]!)}, ${f(B, bv[P]!)}. ${n(Q)}: ${f(A, av[Q]!)}, ${f(B, bv[Q]!)}.`,
      }, correct, wrong, pos, r);
    });
  },
};

/** Hard: the largest increase is not the highest final value, the largest percentage rise, or the highest start. */
const tsHard: Family = {
  key: "ts-h", topic: "table-statements", skill: "table-compare", level: 3,
  make: ({ r, i, pos, slug }) => {
    const s = ENT[(i + 6) % ENT.length]!;
    const A = s.m.find((m) => m.time && span(m) >= 25);
    if (!A) throw new NoFit("no time measure");
    const C = s.m.find((m) => m !== A)!;
    const y0 = r.int(2013, 2016), y1 = y0 + r.int(5, 8);
    const nm = r.sample(s.ents, 6);
    return retry(slug, () => {
      const sp = span(A), at = (fr: number) => Math.round(A.lo + fr * sp);
      const u = (a: number, b: number) => a + r.float() * (b - a);
      const specs = [
        [u(0.30, 0.40), u(0.42, 0.50)], // G: largest increase
        [u(0.55, 0.62), u(0.27, 0.34)], // H: highest final
        [u(0.66, 0.74), u(0.00, 0.08)], // L: highest start
        [u(0.02, 0.08), u(0.28, 0.40)], // K: largest percentage increase
        [u(0.10, 0.50), u(-0.10, 0.15)],
        [u(0.10, 0.50), u(-0.10, 0.15)],
      ];
      const order = r.shuffle([0, 1, 2, 3, 4, 5]);
      const v0: number[] = [], v1: number[] = [];
      order.forEach((sp_, j) => { const [st, df] = specs[sp_]!; v0[j] = at(st!); v1[j] = Math.min(A.hi, at(st! + df!)); });
      const diff = v0.map((x, j) => v1[j]! - x), pc = v0.map((x, j) => (v1[j]! - x) / x);
      const top = (xs: number[]) => { const m = Math.max(...xs); return xs.filter((x) => x === m).length === 1 ? xs.indexOf(m) : -1; };
      const g = top(diff), h = top(v1), l = top(v0), k = top(pc);
      if ([g, h, l, k].some((x) => x < 0) || new Set([g, h, l, k]).size !== 4) return null;
      if (diff[g]! - Math.max(...diff.filter((_, j) => j !== g)) < sp * 0.03) return null;
      if (new Set(v0).size < 6 || new Set(v1).size < 6) return null;
      const cv = spread(r, 6, C.lo, C.hi, Math.max(1, Math.floor(span(C) / 16)));
      const rows = nm.map((name, j) => ({ name, y0: v0[j]!, y1: v1[j]!, c: cv[j]! }));
      const G = nm[g]!, H = nm[h]!, Lx = nm[l]!, K = nm[k]!;
      const biggest = (name: string) => (d: QuestionDocument) => {
        const ds = rowsOf(d).map((x) => ({ n: x.name as string, d: (x.y1 as number) - (x.y0 as number) })).sort((a, b) => b.d - a.d);
        return ds[0]!.n === name && ds[0]!.d > ds[1]!.d && argmax(d, "y1") !== name;
      };
      const rose = (j: number) => `${nm[j]}, where the ${A.s} rose from ${f(A, v0[j]!)} to ${f(A, v1[j]!)}.`;
      const correct = ok(rose(g), (d) => biggest(G)(d) && num(d, G, "y0") === v0[g] && num(d, G, "y1") === v1[g]);
      const wrong: Cand[] = [
        bad(rose(h), `${H} had the highest ${A.s} in ${y1}, so it is not the ${s.one} ${s.sur} describes; its increase (${diff[h]}) was also smaller than ${poss(G)} (${diff[g]}).`, biggest(H)),
        bad(rose(k), `${K} had the largest increase in percentage terms (from a low starting point), but its increase in amount (${diff[k]}) was smaller than ${poss(G)} (${diff[g]}).`, biggest(K)),
        bad(`${Lx}, which had the highest ${A.s} in ${y0}, at ${f(A, v0[l]!)}.`, `${Lx} started highest, but its ${A.s} changed by only ${diff[l]} over the period.`, biggest(Lx)),
      ];
      return build({
        slug, title: `${cap(s.kind)}: greatest change in ${A.s}, ${y0}–${y1}`, topic: "table-statements", skill: "table-compare", difficulty: 3, type: "passage_table",
        objective: "Compute changes between two columns and distinguish the largest increase from the largest final value, starting value, and percentage increase.",
        passage: join(s.intro, `The team also had records for the same ${s.kind} from ${y0}, collected the same way, which allowed them to see how conditions had changed.`, A.def, C.def, `The table shows the ${A.s} at six ${s.kind} in ${y0} and in ${y1}, along with each ${poss(s.one)} ${C.s} in ${y1}. ${s.sur} points out that the ${s.one} where the ${A.s} increased by the greatest amount over this period was not the ${s.one} with the highest ${A.s} in ${y1}. According to the table, that ${s.one} was ______`),
        question: QT.completeTable,
        datasets: [dsOf("t", `${cap(A.s)} at six ${s.kind}, ${y0} and ${y1}`, [col("name", cap(s.one), "text"), col("y0", `${A.label}, ${y0}`), col("y1", `${A.label}, ${y1}`), col("c", `${C.label}, ${y1}`)], rows)],
        viz: [mkTable("t", "name")],
        hints: [`Subtract the ${y0} value from the ${y1} value for every ${s.one}.`, `"Greatest amount" means the largest difference, not the largest percentage or the largest ${y1} value.`],
        tags: ["table", "complete-the-text", "change-over-time", "multi-step"],
        solution: `Increases from ${y0} to ${y1}: ${nm.map((n, j) => `${n} ${diff[j]! >= 0 ? "+" : ""}${diff[j]}`).join(", ")}. ${poss(G)} increase of ${diff[g]} is the largest, and ${G} is not the ${s.one} with the highest ${y1} value (${H} is), so choice ${L(pos)} is correct.`,
        passageEvidence: `"the ${s.one} where the ${A.s} increased by the greatest amount … was not the ${s.one} with the highest ${A.s} in ${y1}"`,
        dataEvidence: `${G}: ${f(A, v0[g]!)} → ${f(A, v1[g]!)} (+${diff[g]}). ${H}: ${f(A, v0[h]!)} → ${f(A, v1[h]!)} (+${diff[h]}).`,
      }, correct, wrong, pos, r);
    });
  },
};

// =====================================================================================
// TABLE CLAIMS (category shares)
// =====================================================================================

const shareCols = (s: ShareStudy) => [col("name", s.groupLabel, "text"), ...s.cats.map((c) => col(c.key, `${cap(c.name)} (%)`, "percent"))];

/** Easy: a two-part claim (every group, and overall) — only one choice addresses both parts. */
const tcEasy: Family = {
  key: "tc-e", topic: "table-claims", skill: "claim-support", level: 1,
  make: ({ r, i, pos, slug }) => {
    const s = SHARE[i % SHARE.length]!;
    const xi = i % 3, X = s.cats[xi]!, Y = s.cats[(xi + 1) % 3]!, Z = s.cats[(xi + 2) % 3]!;
    const grp = grpOf(s), gs = r.sample(s.groups, 5);
    return retry(slug, () => {
      const xs = spread(r, 4, 40, 82, 3);
      const lowX = r.int(26, 36);
      const m = r.int(0, 4);
      const xv: number[] = []; let k = 0;
      for (let j = 0; j < 5; j++) xv[j] = j === m ? lowX : xs[k++]!;
      const rows = gs.map((name, j) => {
        const x = xv[j]!;
        const y = j === m ? r.int(x + 5, 97 - x) : r.int(3, 97 - x);
        return { name, [X.key]: x, [Y.key]: y, [Z.key]: 100 - x - y };
      });
      if (rows.some((row) => (row[Z.key] as number) < 3)) return null;
      const ov = r.int(53, 70), oy = r.int(5, 100 - ov - 5);
      rows.unshift({ name: "Overall", [X.key]: ov, [Y.key]: oy, [Z.key]: 100 - ov - oy });
      const mn = Math.min(...xv), mx = Math.max(...xv), gmin = gs[xv.indexOf(mn)]!, gmax = gs[xv.indexOf(mx)]!;
      const [g1, g2] = r.sample(gs.filter((g) => g !== gmin), 2) as [string, string];
      const gx = (g: string) => xv[gs.indexOf(g)]!;
      const minX = (d: QuestionDocument) => Math.min(...groupRows(d).map((x) => x[X.key] as number));
      const correct = ok(`None of the percentages for ${X.name} shown for an individual ${grp} is lower than ${mn}%, and the overall percentage for ${X.name} is ${ov}%.`,
        (d) => minX(d) === mn && mn >= 25 && num(d, "Overall", X.key) === ov && ov > 50);
      const wrong: Cand[] = [
        trap(`${cap(X.name)} accounted for ${gx(g1)}% of the ${s.of} ${inG(s, g1)} and ${gx(g2)}% ${inG(s, g2)}, and for ${ov}% overall.`,
          `These figures are accurate, but they cover only two ${s.groupsNoun}, so they do not show that the share was at least a quarter in every ${grp}.`,
          (d) => num(d, g1, X.key) === gx(g1) && num(d, g2, X.key) === gx(g2) && num(d, "Overall", X.key) === ov),
        trap(`${cap(inG(s, gmin))}, ${Y.name} made up a larger share of the ${s.of} than ${X.name} did.`,
          `This is accurate, but comparing ${Y.name} with ${X.name} in one ${grp} says nothing about whether ${X.name} reached a quarter everywhere or a majority overall.`,
          (d) => num(d, gmin, Y.key) > num(d, gmin, X.key)),
        trap(`The greatest percentage for ${X.name} shown for ${an(grp)} ${grp} is ${mx}% (${gmax}), and the least is ${mn}% (${gmin}).`,
          `This is accurate and shows every ${grp} is at ${mn}% or more, but it leaves out the overall figure, the second part of the assertion.`,
          (d) => Math.max(...groupRows(d).map((x) => x[X.key] as number)) === mx && minX(d) === mn),
      ];
      return build({
        slug, title: `${cap(s.of)} by ${grp}: ${X.name} in every ${grp} and overall`, topic: "table-claims", skill: "claim-support", difficulty: 1, type: "passage_table",
        objective: "Choose the data that address both parts of a two-part assertion.",
        passage: join(s.intro, catsSentence(s), `${s.sur} asserts that ${X.name} accounted for at least a quarter of the ${s.of} in every ${grp} and for most of the ${s.of} overall.`),
        question: QT.support(`${s.sur}`, "assertion"),
        datasets: [dsOf("t", `Share of ${s.of} by ${grp} (%)`, shareCols(s), rows)],
        viz: [mkTable("t", "name")],
        hints: ["The assertion has two parts: every group, and overall. A correct choice needs evidence for both.", '"Most" means more than 50%, and "at least a quarter" means 25% or more.'],
        tags: ["table", "support-claim", "two-part-claim", "percent"],
        solution: `The lowest ${X.name} share for any ${grp} is ${mn}% (${gmin}), which is at least 25%, and the overall share is ${ov}%, which is more than half. Only choice ${L(pos)} gives evidence for both parts.`,
        passageEvidence: `"at least a quarter … in every ${grp} and … most … overall"`,
        dataEvidence: `${cap(X.name)}: ${gs.map((g, j) => `${g} ${xv[j]}%`).join(", ")}; overall ${ov}%.`,
      }, correct, wrong, pos, r);
    });
  },
};

/** Medium: one category beats another in every group, and the gap is largest in a named group. */
const tcMedium: Family = {
  key: "tc-m", topic: "table-claims", skill: "claim-support", level: 2,
  make: ({ r, i, pos, slug }) => {
    const s = SHARE[(i + 2) % SHARE.length]!;
    const xi = (i + 1) % 3, X = s.cats[xi]!, Y = s.cats[(xi + 1) % 3]!, Z = s.cats[(xi + 2) % 3]!;
    const grp = grpOf(s), gs = r.sample(s.groups, 6);
    return retry(slug, () => {
      const rows = gs.map((name) => {
        const y = r.int(8, 34), x = r.int(y + 4, Math.min(85, 95 - y));
        return { name, [X.key]: x, [Y.key]: y, [Z.key]: 100 - x - y };
      });
      if (rows.some((row) => (row[Z.key] as number) < 3)) return null;
      const gap = rows.map((row) => (row[X.key] as number) - (row[Y.key] as number));
      const sorted = [...gap].sort((a, b) => b - a);
      if (sorted[0]! - sorted[1]! < 4) return null;
      const g = gap.indexOf(sorted[0]!);
      const xvals = rows.map((row) => row[X.key] as number), xs = [...xvals].sort((a, b) => b - a);
      if (xs[0]! - xs[1]! < 3) return null;
      const h = xvals.indexOf(xs[0]!);
      if (h === g) return null;
      const kk = r.pick(gs.map((_, j) => j).filter((j) => j !== g && j !== h));
      const G = gs[g]!, H = gs[h]!, K = gs[kk]!;
      const xG = rows[g]![X.key] as number, yG = rows[g]![Y.key] as number, xH = rows[h]![X.key] as number, xK = rows[kk]![X.key] as number, yK = rows[kk]![Y.key] as number;
      const allAbove = (d: QuestionDocument) => rowsOf(d).every((x) => (x[X.key] as number) > (x[Y.key] as number));
      const widest = (name: string) => (d: QuestionDocument) => {
        const gaps = rowsOf(d).map((x) => ({ n: x.name as string, v: (x[X.key] as number) - (x[Y.key] as number) })).sort((a, b) => b.v - a.v);
        return gaps[0]!.n === name && gaps[0]!.v > gaps[1]!.v;
      };
      const correct = ok(`${cap(X.name)} made up a larger share of the ${s.of} than ${Y.name} did in each of the six ${s.groupsNoun}, and the difference was greatest ${inG(s, G)} (${xG}% versus ${yG}%).`,
        (d) => allAbove(d) && widest(G)(d) && num(d, G, X.key) === xG && num(d, G, Y.key) === yG);
      const wrong: Cand[] = [
        trap(`${cap(X.name)} made up a larger share of the ${s.of} than ${Y.name} did in each of the six ${s.groupsNoun}, and the percentage for ${X.name} was highest ${inG(s, H)} (${xH}%).`,
          `This is accurate, but the highest ${X.name} share is not the same as the largest gap between ${X.name} and ${Y.name}; the claim is about the gap.`,
          (d) => allAbove(d) && argmax(d, X.key) === H && num(d, H, X.key) === xH),
        trap(`${cap(inG(s, G))}, ${X.name} made up ${xG}% of the ${s.of} and ${Y.name} made up ${yG}%.`,
          `These figures are accurate, but they describe only ${G}; they show neither that ${X.name} led in every ${grp} nor that ${poss(G)} gap was the largest.`,
          (d) => num(d, G, X.key) === xG && num(d, G, Y.key) === yG),
        bad(`${cap(X.name)} made up a larger share of the ${s.of} than ${Y.name} did in each of the six ${s.groupsNoun}, and the difference was greatest ${inG(s, K)} (${xK}% versus ${yK}%).`,
          `The gap in ${K} is ${xK - yK} points, smaller than the ${xG - yG}-point gap in ${G}.`,
          (d) => allAbove(d) && widest(K)(d)),
      ];
      return build({
        slug, title: `${cap(s.of)}: where the gap between ${X.name} and ${Y.name} is widest`, topic: "table-claims", skill: "claim-support", difficulty: 2, type: "passage_table",
        objective: "Support a claim that has a universal part and a comparative part by computing differences in every row.",
        passage: join(s.intro, catsSentence(s), `${s.sur} claims that ${X.name} made up a larger share of the ${s.of} than ${Y.name} did in every ${grp} the team studied, and that the difference between the two categories was greatest ${inG(s, G)}.`),
        question: QT.support(s.sur, "claim"),
        datasets: [dsOf("t", `Share of ${s.of} by ${grp} (%)`, shareCols(s), rows)],
        viz: [mkTable("t", "name")],
        hints: [`For each ${grp}, subtract the ${Y.name} percentage from the ${X.name} percentage.`, "The claim has two parts; a choice that supports only one of them is not enough."],
        tags: ["table", "support-claim", "two-part-claim", "differences"],
        solution: `${cap(X.name)} exceeds ${Y.name} in every ${grp}. The gaps are ${gs.map((n, j) => `${n}: ${gap[j]}`).join("; ")}; ${poss(G)} ${gap[g]}-point gap is the largest. Choice ${L(pos)} states both facts.`,
        passageEvidence: `"in every ${grp} … the difference … was greatest in ${G}"`,
        dataEvidence: `${gs.map((n, j) => `${n}: ${rows[j]![X.key]}% vs ${rows[j]![Y.key]}%`).join("; ")}.`,
      }, correct, wrong, pos, r);
    });
  },
};

/** Hard: a majority everywhere but one group, and a different category leads in that group. */
const tcHard: Family = {
  key: "tc-h", topic: "table-claims", skill: "claim-complete", level: 3,
  make: ({ r, i, pos, slug }) => {
    const s = SHARE[(i + 5) % SHARE.length]!;
    const xi = (i + 2) % 3, X = s.cats[xi]!, Y = s.cats[(xi + 1) % 3]!, Z = s.cats[(xi + 2) % 3]!;
    const grp = grpOf(s), gs = r.sample(s.groups, 6);
    return retry(slug, () => {
      const g = r.int(0, 5);
      const rows = gs.map((name, j) => {
        if (j === g) {
          const x = r.int(26, 40), y = r.int(x + 4, Math.min(60, 96 - x)), z = 100 - x - y;
          return { name, [X.key]: x, [Y.key]: y, [Z.key]: z };
        }
        const x = r.int(52, 80), y = r.int(4, Math.min(30, 96 - x));
        return { name, [X.key]: x, [Y.key]: y, [Z.key]: 100 - x - y };
      });
      const G = gs[g]!;
      const xG = rows[g]![X.key] as number, yG = rows[g]![Y.key] as number, zG = rows[g]![Z.key] as number;
      if (zG < 3 || yG <= zG || rows.some((row) => (row[Z.key] as number) < 3)) return null;
      const yOthers = rows.filter((_, j) => j !== g).map((row) => row[Y.key] as number);
      if (Math.max(...yOthers) >= yG - 3) return null;
      const ov = r.int(51, 66), oy = r.int(10, 100 - ov - 6);
      rows.unshift({ name: "Overall", [X.key]: ov, [Y.key]: oy, [Z.key]: 100 - ov - oy });
      const majorityExcept = (d: QuestionDocument) => groupRows(d).every((x) => (x.name === G) === ((x[X.key] as number) <= 50));
      const correct = ok(`${cap(X.name)} accounted for more than 50% of the ${s.of} in every ${grp} except ${G}; ${inG(s, G)}, ${Y.name} accounted for ${yG}%, compared with ${xG}% for ${X.name} and ${zG}% for ${Z.name}.`,
        (d) => majorityExcept(d) && num(d, G, Y.key) === yG && num(d, G, X.key) === xG && num(d, G, Z.key) === zG && yG > xG && yG > zG);
      const wrong: Cand[] = [
        trap(`${cap(X.name)} accounted for more than 50% of the ${s.of} in every ${grp} except ${G}, and for ${ov}% of the ${s.of} overall.`,
          `This is accurate, but it does not show which category was largest in ${G}, the second part of ${poss(s.sur)} finding.`,
          (d) => majorityExcept(d) && num(d, "Overall", X.key) === ov),
        trap(`The percentage for ${Y.name} was higher ${inG(s, G)} (${yG}%) than in any other ${grp}.`,
          `This is accurate, but being high relative to other ${s.groupsNoun} does not show that ${Y.name} was the largest category within ${G}, or that ${X.name} was a majority elsewhere.`,
          (d) => argmax(groupDoc(d), Y.key) === G && num(d, G, Y.key) === yG),
        bad(`${cap(X.name)} accounted for more than 50% of the ${s.of} in every ${grp}, and ${Y.name} made up the largest share in ${G}.`,
          `${cap(X.name)} accounted for only ${xG}% in ${G}, so it was not a majority in every ${grp}.`,
          (d) => groupRows(d).every((x) => (x[X.key] as number) > 50)),
      ];
      return build({
        slug, title: `${cap(s.of)}: the one ${grp} without a ${X.name} majority`, topic: "table-claims", skill: "claim-complete", difficulty: 3, type: "passage_table",
        objective: "Support a finding with an exception: a majority in all but one group and a different leading category in that group.",
        passage: join(s.intro, catsSentence(s), `Because the ${s.groupsNoun} differ greatly in size, the team reported each ${poss(grp)} figures as percentages of its own total rather than as raw amounts. ${s.sur} reports that ${X.name} made up most of the ${s.of} in every ${grp} but one, and that in the exception, ${Y.name}, rather than ${X.name}, was the largest of the three categories.`),
        question: QT.support(s.sur, "finding"),
        datasets: [dsOf("t", `Share of ${s.of} by ${grp} (%)`, shareCols(s), rows)],
        viz: [mkTable("t", "name")],
        hints: ["Find the one group where the first category is 50% or less. Then compare all three categories in that group.", "A correct choice must show the majority elsewhere and name the largest category in the exception."],
        tags: ["table", "support-claim", "exception", "percent", "multi-part"],
        solution: `${cap(X.name)} is above 50% in every ${grp} except ${G} (${xG}%). ${cap(inG(s, G))}, ${Y.name} (${yG}%) exceeds both ${X.name} (${xG}%) and ${Z.name} (${zG}%). Only choice ${L(pos)} supports both parts of the finding.`,
        passageEvidence: `"most … in every ${grp} but one … in the exception, ${Y.name} … was the largest"`,
        dataEvidence: `${cap(X.name)} by ${grp}: ${gs.map((n, j) => `${n} ${rows[j + 1]![X.key]}%`).join(", ")}.`,
      }, correct, wrong, pos, r);
    });
  },
};
/** a copy of the question with the Overall row removed, for argmax over groups */
function groupDoc(d: QuestionDocument): QuestionDocument {
  return { ...d, datasets: [{ ...d.datasets[0]!, rows: groupRows(d) }, ...d.datasets.slice(1)] };
}

// =====================================================================================
// PERCENTAGES AND RATES
// =====================================================================================
const COUNTABLE = SHARE.filter((s) => s.count);

/** Easy: a larger count can still be a smaller share. */
const pcEasy: Family = {
  key: "pc-e", topic: "percentages", skill: "percent-share", level: 1,
  make: ({ r, i, pos, slug }) => {
    const s = COUNTABLE[i % COUNTABLE.length]!;
    const X = s.cats[i % 3]!, grp = grpOf(s), cnt = s.count!;
    const gs = r.sample(s.groups, 5);
    return retry(slug, () => {
      const g = r.int(0, 4), h = r.pick([0, 1, 2, 3, 4].filter((j) => j !== g));
      const tot = gs.map((_, j) => (j === g ? r.int(120, 240) : j === h ? r.int(640, 900) : r.int(280, 620)));
      const sh = gs.map((_, j) => (j === g ? r.int(46, 68) : j === h ? r.int(16, 32) : r.int(20, 60)));
      const xc = tot.map((t, j) => Math.round((t * sh[j]!) / 100));
      const pg = pct(xc[g]!, tot[g]!), ph = pct(xc[h]!, tot[h]!);
      if (!(xc[h]! > xc[g]! + 20 && pg >= ph + 10)) return null;
      if (Math.min(...tot) !== tot[g]) return null;
      const G = gs[g]!, H = gs[h]!;
      const rows = gs.map((name, j) => ({ name, total: tot[j]!, x: xc[j]! }));
      const share = (d: QuestionDocument, n: string) => pct(num(d, n, "x"), num(d, n, "total"));
      const correct = ok(`${cap(inG(s, G))}, ${xc[g]} of ${tot[g]} ${cnt} (${pg}%) were attributed to ${X.name}, compared with ${xc[h]} of ${tot[h]} (${ph}%) ${inG(s, H)}.`,
        (d) => num(d, G, "x") === xc[g] && num(d, G, "total") === tot[g] && num(d, H, "x") === xc[h] && num(d, H, "total") === tot[h] && share(d, G) === pg && share(d, H) === ph && pg > ph);
      const wrong: Cand[] = [
        trap(`${cap(inG(s, H))}, ${xc[h]} ${cnt} were attributed to ${X.name}, more than the ${xc[g]} recorded ${inG(s, G)}.`,
          `This is accurate, but it compares amounts, not shares. ${H} recorded far more ${cnt} in total, so a larger amount does not mean a larger share.`,
          (d) => num(d, H, "x") > num(d, G, "x") && num(d, H, "x") === xc[h]),
        trap(`The fewest ${cnt} in total were recorded ${inG(s, G)}: ${tot[g]}.`,
          `This is accurate, but a small total alone says nothing about what share of it was ${X.name}.`,
          (d) => byDesc(d, "total").at(-1) === G && num(d, G, "total") === tot[g]),
        bad(`${cap(inG(s, G))}, ${ph}% of the ${cnt} were attributed to ${X.name}, compared with ${pg}% ${inG(s, H)}.`,
          `The percentages are reversed: ${X.name} made up ${pg}% in ${G} and ${ph}% in ${H}.`,
          (d) => share(d, G) === ph && share(d, H) === pg),
      ];
      return build({
        slug, title: `${cap(s.of)}: ${X.name} as a share, ${G} vs. ${H}`, topic: "percentages", skill: "percent-share", difficulty: 1, type: "passage_table",
        objective: "Distinguish a count from a share of a total.",
        passage: join(s.intro, catsSentence(s), `The table shows, for five ${s.groupsNoun}, the total ${cnt} the team recorded and the number attributed to ${X.name}. ${s.sur} notes that although more ${cnt} were attributed to ${X.name} ${inG(s, H)} than ${inG(s, G)}, ${X.name} made up a larger share of the total ${inG(s, G)}.`),
        question: QT.support(s.sur, "observation"),
        datasets: [dsOf("t", `${cap(cnt)} recorded by ${grp}`, [col("name", s.groupLabel, "text"), col("total", `Total ${cnt}`), col("x", `${cap(cnt)} attributed to ${X.name}`)], rows)],
        viz: [mkTable("t", "name")],
        hints: ["A share is a part divided by its total.", `Compute ${X.name} ÷ total for ${G} and for ${H}.`],
        tags: ["table", "percent", "share-vs-count", "support-claim"],
        solution: `${G}: ${xc[g]} ÷ ${tot[g]} ≈ ${pg}%. ${H}: ${xc[h]} ÷ ${tot[h]} ≈ ${ph}%. ${H} has the larger amount, but ${G} has the larger share, so choice ${L(pos)} supports both parts of the observation.`,
        passageEvidence: `"although ${H} had more … ${X.name} made up a larger share of the total in ${G}"`,
        dataEvidence: `${G}: ${xc[g]} of ${tot[g]}. ${H}: ${xc[h]} of ${tot[h]}.`,
      }, correct, wrong, pos, r);
    });
  },
};

/** Medium: the largest percentage increase is not the largest increase in amount. */
const pcMedium: Family = {
  key: "pc-m", topic: "percentages", skill: "percent-change", level: 2,
  make: ({ r, i, pos, slug }) => {
    const s = COUNTABLE[(i + 3) % COUNTABLE.length]!;
    const X = s.cats[(i + 1) % 3]!, grp = grpOf(s), cnt = s.count!;
    const gs = r.sample(s.groups, 5);
    const y0 = r.int(2012, 2016), y1 = y0 + r.int(4, 7);
    return retry(slug, () => {
      const specs: [number, number][] = [
        [r.int(60, 110), r.int(70, 110)],   // G largest percentage
        [r.int(300, 380), r.int(130, 170)], // H largest amount
        [r.int(420, 470), r.int(95, 120)],  // K largest final
        [r.int(500, 560), r.int(-25, 30)],  // L largest start
        [r.int(150, 260), r.int(0, 50)],
      ];
      const order = r.shuffle([0, 1, 2, 3, 4]);
      const v0: number[] = [], v1: number[] = [];
      order.forEach((k, j) => { v0[j] = specs[k]![0]; v1[j] = specs[k]![0] + specs[k]![1]; });
      const top = (xs: number[]) => { const m = Math.max(...xs); return xs.filter((x) => x === m).length === 1 ? xs.indexOf(m) : -1; };
      const diff = v0.map((v, j) => v1[j]! - v), pc = v0.map((v, j) => (v1[j]! - v) / v);
      const g = top(pc), h = top(diff), k = top(v1), l = top(v0);
      if ([g, h, k, l].some((x) => x < 0) || new Set([g, h, k, l]).size !== 4) return null;
      const rows = gs.map((name, j) => ({ name, y0: v0[j]!, y1: v1[j]! }));
      const G = gs[g]!, H = gs[h]!, K = gs[k]!, Lx = gs[l]!;
      const best = (name: string) => (d: QuestionDocument) => {
        const p = rowsOf(d).map((x) => ({ n: x.name as string, p: ((x.y1 as number) - (x.y0 as number)) / (x.y0 as number), a: (x.y1 as number) - (x.y0 as number) }));
        const byP = [...p].sort((a, b) => b.p - a.p), byA = [...p].sort((a, b) => b.a - a.a);
        return byP[0]!.n === name && byP[0]!.p > byP[1]!.p && byA[0]!.n !== name;
      };
      const rose = (j: number) => `${gs[j]}, where the number rose from ${v0[j]} to ${v1[j]}.`;
      const pcs = (j: number) => Math.round(pc[j]! * 100);
      const correct = ok(rose(g), (d) => best(G)(d) && num(d, G, "y0") === v0[g] && num(d, G, "y1") === v1[g]);
      const wrong: Cand[] = [
        bad(rose(h), `${H} added the most ${cnt} (${diff[h]}), but that was an increase of about ${pcs(h)}%, smaller than ${poss(G)} ${pcs(g)}%.`, best(H)),
        bad(rose(k), `${K} had the most ${cnt} in ${y1}, but its increase of about ${pcs(k)}% was smaller than ${poss(G)} ${pcs(g)}%.`, best(K)),
        bad(`${Lx}, which had the most ${cnt} attributed to ${X.name} in ${y0}, with ${v0[l]}.`, `${Lx} started highest, but its number changed by only about ${pcs(l)}%.`, best(Lx)),
      ];
      return build({
        slug, title: `${cap(s.of)}: fastest growth in ${X.name}, ${y0}–${y1}`, topic: "percentages", skill: "percent-change", difficulty: 2, type: "passage_table",
        objective: "Compute percent change and distinguish it from absolute change, final size, and starting size.",
        passage: join(s.intro, catsSentence(s), `To track change over time, the team repeated the analysis with records from ${y0}, sorted in exactly the same way. The table shows the number of ${cnt} attributed to ${X.name} in five ${s.groupsNoun} in ${y0} and in ${y1}. ${s.sur} notes that the ${grp} with the largest percentage increase in this number over the period was not the ${grp} that added the most ${cnt}. According to the table, that ${grp} was ______`),
        question: QT.completeTable,
        datasets: [dsOf("t", `${cap(cnt)} attributed to ${X.name}, ${y0} and ${y1}`, [col("name", s.groupLabel, "text"), col("y0", `${y0}`), col("y1", `${y1}`)], rows)],
        viz: [mkTable("t", "name")],
        hints: ["Percent increase = (new − old) ÷ old.", "Compute both the increase in amount and the percent increase for every row before choosing."],
        tags: ["table", "percent-change", "complete-the-text", "multi-step"],
        solution: `Percent increases: ${gs.map((n, j) => `${n} ${pcs(j)}%`).join(", ")}. ${cap(G)} has the largest (${pcs(g)}%), while ${H} added the most (${diff[h]}). Choice ${L(pos)} names ${G}.`,
        passageEvidence: `"the ${grp} with the largest percentage increase … was not the ${grp} that added the most"`,
        dataEvidence: `${G}: ${v0[g]} → ${v1[g]}. ${H}: ${v0[h]} → ${v1[h]}.`,
      }, correct, wrong, pos, r);
    });
  },
};

/** Hard: higher rate in every subgroup, lower rate overall (a reversal caused by group sizes). */
const pcHard: Family = {
  key: "pc-h", topic: "percentages", skill: "percent-share", level: 3,
  make: ({ r, i, pos, slug }) => {
    const s = PROGRAMS[i % PROGRAMS.length]!;
    const [A, B] = s.progs, bands = s.bands;
    return retry(slug, () => {
      const base = [r.int(30, 45) / 100, r.int(52, 66) / 100, r.int(72, 84) / 100];
      const delta = [r.int(4, 8) / 100, r.int(4, 8) / 100, r.int(4, 8) / 100];
      const nA = [r.int(150, 230), r.int(50, 90), r.int(30, 55)], nB = [r.int(30, 55), r.int(50, 90), r.int(150, 230)];
      const sA = nA.map((n, k) => Math.round(n * (base[k]! + delta[k]!))), sB = nB.map((n, k) => Math.round(n * base[k]!));
      const ra = nA.map((n, k) => pct(sA[k]!, n)), rb = nB.map((n, k) => pct(sB[k]!, n));
      const TA = nA.reduce((a, b) => a + b, 0), TB = nB.reduce((a, b) => a + b, 0);
      const SA = sA.reduce((a, b) => a + b, 0), SB = sB.reduce((a, b) => a + b, 0);
      const oa = pct(SA, TA), ob = pct(SB, TB);
      if (!ra.every((x, k) => x >= rb[k]! + 2) || ob < oa + 4) return null;
      const rows = [
        ...bands.map((name, k) => ({ name, an: nA[k]!, as: sA[k]!, bn: nB[k]!, bs: sB[k]! })),
        { name: "All", an: TA, as: SA, bn: TB, bs: SB },
      ];
      const rate = (d: QuestionDocument, band: string, p: "a" | "b") => pct(num(d, band, `${p}s`), num(d, band, `${p}n`));
      const everyBand = (d: QuestionDocument) => bands.every((b) => rate(d, b, "a") > rate(d, b, "b"));
      const overallB = (d: QuestionDocument) => rate(d, "All", "b") > rate(d, "All", "a");
      const lowerB = lower(s.bandLabel);
      const correct = ok(`${poss(A)} ${s.rateName} was higher than ${poss(B)} for every ${lowerB} group (${bands.map((b, k) => `${ra[k]}% versus ${rb[k]}%`).join("; ")}), but overall it was ${oa}%, compared with ${ob}% for ${B}.`,
        (d) => everyBand(d) && overallB(d) && bands.every((b, k) => rate(d, b, "a") === ra[k] && rate(d, b, "b") === rb[k]) && rate(d, "All", "a") === oa && rate(d, "All", "b") === ob);
      const wrong: Cand[] = [
        trap(`Overall, ${poss(B)} ${s.rateName} (${ob}%) was higher than ${poss(A)} (${oa}%).`,
          `This is accurate, but it shows only the overall comparison; it does not show that ${A} did better within every ${lowerB} group.`,
          (d) => overallB(d) && rate(d, "All", "a") === oa && rate(d, "All", "b") === ob),
        trap(`${poss(A)} ${s.rateName} was higher than ${poss(B)} for the ${lower(bands[0])} group (${ra[0]}% versus ${rb[0]}%) and for the ${lower(bands[2])} group (${ra[2]}% versus ${rb[2]}%).`,
          `This is accurate, but it skips the middle group and says nothing about the overall rates, so it cannot show the reversal ${s.sur} describes.`,
          (d) => rate(d, bands[0], "a") === ra[0] && rate(d, bands[0], "b") === rb[0] && rate(d, bands[2], "a") === ra[2] && rate(d, bands[2], "b") === rb[2]),
        bad(`${poss(B)} ${s.rateName} was higher than ${poss(A)} for every ${lowerB} group, and overall it was ${ob}%, compared with ${oa}% for ${A}.`,
          `Within each ${lowerB} group, ${poss(A)} rate is the higher one (${ra.map((x, k) => `${x}% vs ${rb[k]}%`).join(", ")}).`,
          (d) => bands.every((b) => rate(d, b, "b") > rate(d, b, "a"))),
      ];
      return build({
        slug, title: `${s.progs.join(" vs. ")}: rates by ${lowerB} and overall`, topic: "percentages", skill: "percent-share", difficulty: 3, type: "passage_table",
        objective: "Compute rates within subgroups and overall, and recognize when group sizes reverse an overall comparison.",
        passage: join(s.intro, s.method, `The table shows how many ${s.unit} each ${s.progNoun} had and how many of them ${s.success}, broken down by ${lowerB}. Because the ${s.unit} were not assigned at random, the two ${plural(s.progNoun)} ended up with very different mixes of ${s.unit} in each group. ${s.sur} cautions that comparing only the overall ${s.rateName}s would be misleading: ${B} had the higher ${s.rateName} overall, even though ${A} had the higher ${s.rateName} within every ${lowerB} group.`),
        question: QT.support(s.sur, "caution"),
        datasets: [dsOf("t", `${s.progs.join(" and ")} results by ${lowerB}`, [
          col("name", s.bandLabel, "text"), col("an", `${A}: ${s.unit}`), col("as", `${A}: ${s.success}`), col("bn", `${B}: ${s.unit}`), col("bs", `${B}: ${s.success}`),
        ], rows)],
        viz: [mkTable("t", "name")],
        hints: [`Rate = number who ${s.success} ÷ number of ${s.unit}. Compute it for each program in each row.`, "Look at how each program's participants are spread across the groups."],
        tags: ["table", "rates", "reversal", "support-claim", "multi-step"],
        solution: `Within groups, ${A} leads: ${bands.map((b, k) => `${b} ${ra[k]}% vs ${rb[k]}%`).join("; ")}. Overall, ${A} is ${oa}% and ${B} is ${ob}%, because most of ${poss(A)} ${s.unit} are in the hardest group and most of ${poss(B)} are in the easiest. Only choice ${L(pos)} shows both halves of the caution.`,
        passageEvidence: `"${B} had the higher ${s.rateName} overall, even though ${A} had the higher ${s.rateName} within every ${lowerB} group"`,
        dataEvidence: `Overall: ${A} ${SA}/${TA}, ${B} ${SB}/${TB}.`,
      }, correct, wrong, pos, r);
    });
  },
};

// =====================================================================================
// TEXT AND DATA (conditions and concepts stated in the passage)
// =====================================================================================

/** Easy: apply a threshold stated in the passage, including a value exactly at the threshold. */
const txEasy: Family = {
  key: "tx-e", topic: "text-and-data", skill: "text-condition", level: 1,
  make: ({ r, i, pos, slug }) => {
    const s = ENT[(i + 2) % ENT.length]!;
    const A = s.m[(i + 1) % 3]!, B = s.m[(i + 2) % 3]!;
    if (span(A) < 12) throw new NoFit("span");
    const nm = r.sample(s.ents, 5);
    return retry(slug, () => {
      const T = Math.round(A.lo + span(A) * (0.45 + r.float() * 0.2));
      const above = r.int(T + Math.ceil(span(A) * 0.08), Math.min(A.hi, T + Math.ceil(span(A) * 0.4)));
      const near = T - r.int(1, Math.max(1, Math.round(span(A) * 0.04)));
      const rest = spread(r, 2, A.lo, T - Math.ceil(span(A) * 0.12), Math.max(1, Math.floor(span(A) / 12)));
      const vals = r.shuffle([above, T, near, ...rest]);
      if (new Set(vals).size !== 5) return null;
      const bv = spread(r, 5, B.lo, B.hi, Math.max(1, Math.floor((B.hi - B.lo) / 12)));
      const P = nm[vals.indexOf(above)]!, Q = nm[vals.indexOf(T)]!, S = nm[vals.indexOf(near)]!;
      const Rb = nm[bv.indexOf(Math.max(...bv))]!;
      if (Rb === P || Rb === Q) return null;
      const rows = nm.map((name, j) => ({ name, a: vals[j]!, b: bv[j]! }));
      const inOrder = (xs: string[]) => nm.filter((n) => xs.includes(n));
      const said = (xs: string[]) => { const o = inOrder(xs); return o.length === 1 ? `only ${o[0]}.` : `${o.length === 2 ? "only " : ""}${o.slice(0, -1).join(", ")}${o.length > 2 ? "," : ""} and ${o.at(-1)}.`; };
      const meets = (d: QuestionDocument) => rowsOf(d).filter((x) => (x.a as number) >= T).map((x) => x.name as string);
      const correct = ok(said([P, Q]), (d) => setEq(meets(d), [P, Q]));
      const wrong: Cand[] = [
        bad(said([P]), `${poss(Q)} ${A.s} is exactly ${f(A, T)}. "At least" includes values equal to the threshold, so ${Q} also qualifies.`, (d) => setEq(meets(d), [P])),
        bad(said([P, Q, S]), `${poss(S)} ${A.s} is ${f(A, near)}, just below ${f(A, T)}, so it does not meet the criterion.`, (d) => setEq(meets(d), [P, Q, S])),
        bad(said([Rb, P]), `${Rb} has the highest ${B.s}, but the criterion is about ${A.s}; ${poss(Rb)} ${A.s} is below ${f(A, T)}.`, (d) => setEq(meets(d), [Rb, P])),
      ];
      return build({
        slug, title: `${cap(s.kind)}: which meet the ${A.s} threshold?`, topic: "text-and-data", skill: "text-condition", difficulty: 1, type: "passage_table",
        objective: "Apply a numeric condition stated in the passage to every row of a table, including a boundary value.",
        passage: join(s.intro, A.def, B.def, `${poss(s.sur)} team flags ${an(s.one)} ${s.one} for follow-up monitoring when its ${A.s} is at least ${f(A, T)}. According to the table, the ${s.kind} that meet this criterion are ______`),
        question: QT.completeTable,
        datasets: [dsOf("t", `${cap(A.s)} and ${B.s} at five ${s.kind}`, [col("name", cap(s.one), "text"), col("a", A.label), col("b", B.label)], rows)],
        viz: [mkTable("t", "name")],
        hints: [`Use only the ${A.s} column.`, `"At least ${f(A, T)}" includes a value of exactly ${f(A, T)}.`],
        tags: ["table", "passage-condition", "complete-the-text", "boundary"],
        solution: `${cap(A.s)} values: ${nm.map((n, j) => `${n} ${f(A, vals[j]!)}`).join("; ")}. Only ${P} (${f(A, above)}) and ${Q} (exactly ${f(A, T)}) are at least ${f(A, T)}.`,
        passageEvidence: `"when its ${A.s} is at least ${f(A, T)}"`,
        dataEvidence: `${P} ${f(A, above)}; ${Q} ${f(A, T)}; ${S} ${f(A, near)}.`,
      }, correct, wrong, pos, r);
    });
  },
};

/** Medium: illustrate diminishing returns. */
const txMedium: Family = {
  key: "tx-m", topic: "text-and-data", skill: "data-illustrates", level: 2,
  make: ({ r, i, pos, slug }) => {
    const s = DOSE[i % DOSE.length]!;
    const rd = (v: number) => (s.dec ? Math.round(v * 10) / 10 : Math.round(v));
    const show = (v: number) => (s.dec ? v.toFixed(1) : String(v));
    return retry(slug, () => {
      const i1 = rd(s.inc * (0.9 + r.float() * 0.25));
      const i2 = rd(i1 * (0.55 + r.float() * 0.15)), i3 = rd(i2 * (0.45 + r.float() * 0.2)), i4 = rd(i3 * (0.3 + r.float() * 0.3));
      const inc = [i1, i2, i3, i4];
      if (!(i1 > i2 && i2 > i3 && i3 > i4 && i4 > 0)) return null;
      const y0 = rd(s.yLo + r.float() * s.inc);
      const ys = [y0]; inc.forEach((d) => ys.push(rd(ys.at(-1)! + d)));
      const xs = s.xs;
      const rows = xs.map((x, k) => ({ x, y: ys[k]! }));
      const gain = (d: QuestionDocument, a: number, b: number) => rd((rowsOf(d)[b]!.y as number) - (rowsOf(d)[a]!.y as number));
      const unit = s.ySuffix;
      const correct = ok(`Increasing the ${s.xName} from ${xs[0]} to ${xs[1]}${s.xSuffix} raised the ${s.yName} by ${show(i1)}${unit}, but increasing it from ${xs[3]} to ${xs[4]}${s.xSuffix} raised the ${s.yName} by only ${show(i4)}${unit}.`,
        (d) => gain(d, 0, 1) === i1 && gain(d, 3, 4) === i4 && i1 > i4);
      const wrong: Cand[] = [
        trap(`The ${s.yName} was greatest at ${xs[4]}${s.xSuffix}, where it reached ${show(ys[4]!)}${unit}.`,
          `This is accurate, but showing where output was highest does not show that each added unit of input produced a smaller gain.`,
          (d) => (rowsOf(d)[4]!.y as number) === ys[4] && rowsOf(d).every((x) => (x.y as number) <= ys[4]!)),
        trap(`Every increase in the ${s.xName} shown in the table was followed by an increase in the ${s.yName}.`,
          `This is accurate, but steady increases could still be equal or growing in size; it does not show the gains shrinking.`,
          (d) => [0, 1, 2, 3].every((k) => gain(d, k, k + 1) > 0)),
        bad(`Increasing the ${s.xName} from ${xs[0]} to ${xs[1]}${s.xSuffix} raised the ${s.yName} by ${show(i1)}${unit}, and increasing it from ${xs[1]} to ${xs[2]}${s.xSuffix} raised it by an even larger amount, ${show(i2)}${unit}.`,
          `The second gain (${show(i2)}) is smaller than the first (${show(i1)}), so "an even larger amount" is inaccurate.`,
          (d) => gain(d, 1, 2) > gain(d, 0, 1)),
      ];
      return build({
        slug, title: `${cap(s.yName)} and ${s.xName}: diminishing returns`, topic: "text-and-data", skill: "data-illustrates", difficulty: 2, type: "passage_table",
        objective: "Use differences between consecutive rows to illustrate a concept defined in the passage.",
        passage: join(s.intro, s.method, `Scientists and economists use the term "diminishing returns" for a pattern in which each additional unit of an input produces a smaller gain in output than the unit before it. Identifying where returns begin to diminish helps researchers decide how much of an input is worth its cost. The table shows the average ${s.yName} at each level of ${s.xName} that ${s.sur} tested.`),
        question: QT.illustrate("diminishing returns"),
        datasets: [dsOf("t", `${cap(s.yName)} at each level of ${s.xName}`, [col("x", s.xLabel), col("y", s.yLabel)], rows)],
        viz: [mkTable("t", "x")],
        hints: ["Compute the gain from each row to the next.", "Diminishing returns means the gains get smaller, not that the output falls."],
        tags: ["table", "illustrate-concept", "differences"],
        solution: `Gains from one level to the next: ${inc.map(show).join(", ")}. The gains shrink, which is diminishing returns. Choice ${L(pos)} shows a large early gain (${show(i1)}) and a small late gain (${show(i4)}).`,
        passageEvidence: `"each additional unit of an input produces a smaller gain in output than the unit before it"`,
        dataEvidence: `${cap(s.yName)}: ${ys.map(show).join(", ")}.`,
      }, correct, wrong, pos, r);
    });
  },
};

/** Hard: two conditions from the passage must both hold; one value sits exactly on a boundary. */
const txHard: Family = {
  key: "tx-h", topic: "text-and-data", skill: "text-condition", level: 3,
  make: ({ r, i, pos, slug }) => {
    const s = ENT[(i + 5) % ENT.length]!;
    const A = s.m[i % 3]!, B = s.m[(i + 1) % 3]!, C = s.m[(i + 2) % 3]!;
    if (span(A) < 12 || span(B) < 12) throw new NoFit("span");
    const nm = r.sample(s.ents, 7);
    return retry(slug, () => {
      const T1 = Math.round(A.lo + span(A) * (0.4 + r.float() * 0.2)), T2 = Math.round(B.lo + span(B) * (0.4 + r.float() * 0.2));
      const hiA = () => r.int(T1 + 1, A.hi), loA = () => r.int(A.lo, T1 - 1);
      const loB = () => r.int(B.lo, T2 - 1), hiB = () => r.int(T2 + 1, B.hi);
      // P: both; Q: both with B exactly T2; R: A only; S: B only with A just below T1; others: neither
      const a = [hiA(), hiA(), hiA(), T1 - r.int(1, Math.max(1, Math.round(span(A) * 0.05))), loA(), loA(), hiA()];
      const b = [loB(), T2, hiB(), loB(), hiB(), loB(), hiB()];
      const c = spread(r, 7, C.lo, C.hi, Math.max(1, Math.floor(span(C) / 20)));
      if (new Set(a).size < 7 || new Set(b).size < 7) return null;
      const perm = r.shuffle([0, 1, 2, 3, 4, 5, 6]);
      const rows = perm.map((k, j) => ({ name: nm[j]!, a: a[k]!, b: b[k]!, c: c[j]! }));
      const who = (k: number) => nm[perm.indexOf(k)]!;
      const P = who(0), Q = who(1), Rr = who(2), S = who(3);
      const tableOrder = (xs: string[]) => nm.filter((n) => xs.includes(n));
      const said = (xs: string[]) => { const o = tableOrder(xs); return o.length === 1 ? `only ${o[0]}.` : o.length === 2 ? `only ${o[0]} and ${o[1]}.` : `${o.slice(0, -1).join(", ")}, and ${o.at(-1)}.`; };
      const both = (d: QuestionDocument) => rowsOf(d).filter((x) => (x.a as number) >= T1 && (x.b as number) <= T2).map((x) => x.name as string);
      const correct = ok(said([P, Q]), (d) => setEq(both(d), [P, Q]));
      const wrong: Cand[] = [
        bad(said([P]), `${poss(Q)} ${B.s} is exactly ${f(B, T2)}. "No more than" includes the limit itself, so ${Q} meets both requirements.`, (d) => setEq(both(d), [P])),
        bad(said([P, Q, Rr]), `${Rr} meets the ${A.s} requirement, but its ${B.s} (${f(B, b[2]!)}) is above ${f(B, T2)}.`, (d) => setEq(both(d), [P, Q, Rr])),
        bad(said([P, Q, S]), `${poss(S)} ${B.s} is low enough, but its ${A.s} (${f(A, a[3]!)}) is just below ${f(A, T1)}.`, (d) => setEq(both(d), [P, Q, S])),
      ];
      return build({
        slug, title: `${cap(s.kind)}: meeting both selection requirements`, topic: "text-and-data", skill: "text-condition", difficulty: 3, type: "passage_table",
        objective: "Apply two numeric conditions from the passage at once, including inclusive boundaries, across a seven-row table.",
        passage: join(s.intro, A.def, B.def, C.def, `${s.sur} plans to choose ${s.kind} for a longer follow-up study. To be chosen, ${an(s.one)} ${s.one} must have ${an(A.s)} ${A.s} of at least ${f(A, T1)} and ${an(B.s)} ${B.s} of no more than ${f(B, T2)}; the ${C.s} is recorded but is not used to make the choice. According to the table, the ${s.kind} that meet both requirements are ______`),
        question: QT.completeTable,
        datasets: [dsOf("t", `Measurements at seven ${s.kind}`, [col("name", cap(s.one), "text"), col("a", A.label), col("b", B.label), col("c", C.label)], rows)],
        viz: [mkTable("t", "name")],
        hints: [`First list every ${s.one} with ${A.s} ≥ ${f(A, T1)}. Then keep only those with ${B.s} ≤ ${f(B, T2)}.`, `"At least" and "no more than" both include the limit itself. Ignore the ${C.s} column.`],
        tags: ["table", "passage-condition", "two-conditions", "boundary", "complete-the-text"],
        solution: `${cap(A.s)} ≥ ${f(A, T1)}: ${tableOrder([P, Q, Rr, who(6)]).join(", ")}. Of these, ${B.s} ≤ ${f(B, T2)}: ${tableOrder([P, Q]).join(" and ")} (${Q} is exactly at the limit). Choice ${L(pos)} is correct.`,
        passageEvidence: `"at least ${f(A, T1)} and … no more than ${f(B, T2)}"`,
        dataEvidence: `${P}: ${f(A, a[0]!)}, ${f(B, b[0]!)}. ${Q}: ${f(A, a[1]!)}, ${f(B, T2)}.`,
      }, correct, wrong, pos, r);
    });
  },
};

export const TABLE_FAMILIES: Family[] = [tsEasy, tsMedium, tsHard, tcEasy, tcMedium, tcHard, pcEasy, pcMedium, pcHard, txEasy, txMedium, txHard];
// keep R referenced for type-only imports in some toolchains
export type { R };
