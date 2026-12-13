/**
 * v2 families about reasoning with evidence: supporting and weakening hypotheses,
 * and avoiding data traps (irrelevant truths, overgeneralization, confounding).
 */
import type { QuestionDocument } from "@satdl/types";
import { ENT, GROUPED, ladder, type Meas, type GroupStudy } from "./studies";
import {
  NoFit, QT, bad, build, cap, col, dsOf, join, lower, mkTable, ok, retry, rowsOf, num, argmax, spread, spearman, trap, poss, an, withUnit, L,
  type Family, type Cand,
} from "./kit";

const f = (m: Meas, v: number) => withUnit(v, m.suffix);
const span = (m: Meas) => m.hi - m.lo;
const rankDesc = (d: QuestionDocument, key: string) => [...rowsOf(d)].sort((a, b) => (b[key] as number) - (a[key] as number)).map((x) => x.name as string);

/** y values that follow x (sign 1) or run against it (sign -1), with noise */
function follow(r: { float(): number }, xs: number[], X: Meas, Y: Meas, sign: 1 | -1, noise: number) {
  return xs.map((x) => {
    const t = (x - X.lo) / span(X), u = sign > 0 ? t : 1 - t;
    return Math.round(Math.min(Y.hi, Math.max(Y.lo, Y.lo + span(Y) * (0.1 + 0.8 * u) + (r.float() - 0.5) * span(Y) * noise)));
  });
}
const entCols = (s: typeof ENT[number], X: Meas, Y: Meas, Z: Meas) =>
  [col("name", cap(s.one), "text"), col("x", X.label), col("y", Y.label), col("z", Z.label)];

// =====================================================================================
// HYPOTHESES
// =====================================================================================

/** Easy: the extremes of x line up with the predicted extremes of y. */
const hyEasy: Family = {
  key: "hy-e", topic: "hypotheses", skill: "hypothesis-support", level: 1,
  make: ({ r, i, pos, slug }) => {
    const s = ENT[(i + 9) % ENT.length]!;
    const X = s.m[s.mech.x]!, Y = s.m[s.mech.y]!, Z = s.m[3 - s.mech.x - s.mech.y]!, sign = s.mech.sign;
    const nm = r.sample(s.ents, 5);
    const top = sign > 0 ? "highest" : "lowest", bottom = sign > 0 ? "lowest" : "highest";
    return retry(slug, () => {
      const xs = spread(r, 5, X.lo, X.hi, Math.max(1, Math.floor(span(X) / 10)));
      const ys = follow(r, xs, X, Y, sign, 0.25);
      const zs = spread(r, 5, Z.lo, Z.hi, Math.max(1, Math.floor(span(Z) / 10)));
      if (new Set(ys).size !== 5) return null;
      const P = nm[xs.indexOf(Math.max(...xs))]!, Q = nm[xs.indexOf(Math.min(...xs))]!;
      const yP = ys[nm.indexOf(P)]!, yQ = ys[nm.indexOf(Q)]!;
      if (sign > 0 ? !(yP === Math.max(...ys) && yQ === Math.min(...ys)) : !(yP === Math.min(...ys) && yQ === Math.max(...ys))) return null;
      const rows = nm.map((name, k) => ({ name, x: xs[k]!, y: ys[k]!, z: zs[k]! }));
      const extremes = (hiY: "highest" | "lowest") => (d: QuestionDocument) => {
        const ry = rankDesc(d, "y"), rx = rankDesc(d, "x");
        const want = (n: string, which: "highest" | "lowest") => (which === "highest" ? ry[0] : ry.at(-1)) === n;
        return rx[0] === P && rx.at(-1) === Q && want(P, hiY) && want(Q, hiY === "highest" ? "lowest" : "highest");
      };
      const correct = ok(`The ${s.one} with the highest ${X.s}, ${P}, also had the ${top} ${Y.s}, and the ${s.one} with the lowest ${X.s}, ${Q}, had the ${bottom} ${Y.s}.`, extremes(top));
      const wrong: Cand[] = [
        trap(`${P} had the highest ${X.s} of the five ${s.kind}, at ${f(X, Math.max(...xs))}.`,
          `This is accurate, but it says nothing about ${Y.s}, so it cannot show whether ${X.s} and ${Y.s} are related as predicted.`,
          (d) => argmax(d, "x") === P && num(d, P, "x") === Math.max(...xs)),
        trap(`The ${s.one} with the highest ${X.s}, ${P}, had ${an(Z.s)} ${Z.s} of ${f(Z, zs[nm.indexOf(P)]!)}.`,
          `This is accurate, but ${Z.s} is not part of the hypothesis.`,
          (d) => argmax(d, "x") === P && num(d, P, "z") === zs[nm.indexOf(P)]),
        bad(`The ${s.one} with the highest ${X.s}, ${P}, had the ${bottom} ${Y.s}, and the ${s.one} with the lowest ${X.s}, ${Q}, had the ${top} ${Y.s}.`,
          `It is the other way around: ${P} had the ${top} ${Y.s} and ${Q} the ${bottom}.`, extremes(bottom)),
      ];
      return build({
        slug, title: `${cap(s.kind)}: testing whether ${X.s} ${sign > 0 ? "raises" : "lowers"} ${Y.s}`, topic: "hypotheses", skill: "hypothesis-support", difficulty: 1, type: "passage_table",
        objective: "Use the extremes of one variable to support a predicted relationship with another.",
        passage: join(s.intro, X.def, Y.def, Z.def, `${s.sur} hypothesizes that ${X.s} affects ${Y.s} because ${s.mech.because}. If the hypothesis is correct, ${s.kind} with higher ${X.s} should tend to have ${sign > 0 ? "higher" : "lower"} ${Y.s}.`),
        question: QT.support(s.sur, "hypothesis"),
        datasets: [dsOf("t", `Measurements at five ${s.kind}`, entCols(s, X, Y, Z), rows)],
        viz: [mkTable("t", "name")],
        hints: [`The hypothesis links ${X.s} and ${Y.s}. A supporting choice must mention both.`, `Find the ${s.kind} with the highest and lowest ${X.s}. What are their ${Y.s} values?`],
        tags: ["table", "hypothesis", "support-claim"],
        solution: `${P} has the highest ${X.s} and the ${top} ${Y.s}; ${Q} has the lowest ${X.s} and the ${bottom} ${Y.s}. That matches the prediction, so choice ${L(pos)} supports the hypothesis.`,
        passageEvidence: `"${s.kind} with higher ${X.s} should tend to have ${sign > 0 ? "higher" : "lower"} ${Y.s}"`,
        dataEvidence: `${P}: ${f(X, Math.max(...xs))}, ${f(Y, yP)}. ${Q}: ${f(X, Math.min(...xs))}, ${f(Y, yQ)}.`,
      }, correct, wrong, pos, r);
    });
  },
};

/** Medium: the one observation that runs against the prediction. */
const hyMedium: Family = {
  key: "hy-m", topic: "hypotheses", skill: "hypothesis-weaken", level: 2,
  make: ({ r, i, pos, slug }) => {
    const s = ENT[(i + 2) % ENT.length]!;
    const X = s.m[s.mech.x]!, Y = s.m[s.mech.y]!, Z = s.m[3 - s.mech.x - s.mech.y]!, sign = s.mech.sign;
    const nm = r.sample(s.ents, 6);
    const good = sign > 0 ? "highest" : "lowest", badEnd = sign > 0 ? "lowest" : "highest";
    return retry(slug, () => {
      const xs = spread(r, 6, X.lo, X.hi, Math.max(1, Math.floor(span(X) / 10))).sort((a, b) => a - b);
      // consistent pattern by rank, then the second-highest x gets the "wrong" extreme of y
      const ys = xs.map((_, k) => { const u = sign > 0 ? k / 5 : 1 - k / 5; return Math.round(Y.lo + span(Y) * (0.15 + 0.7 * u) + (r.float() - 0.5) * span(Y) * 0.05); });
      ys[4] = sign > 0 ? Math.round(Y.lo + span(Y) * 0.04) : Math.round(Y.hi - span(Y) * 0.04);
      if (new Set(ys).size !== 6) return null;
      const yr = [...ys].sort((a, b) => a - b);
      if (sign > 0 ? ys[4] !== yr[0] : ys[4] !== yr[5]) return null;
      const zs = spread(r, 6, Z.lo, Z.hi, Math.max(1, Math.floor(span(Z) / 12)));
      const perm = r.shuffle([0, 1, 2, 3, 4, 5]);
      const rows = perm.map((k, j) => ({ name: nm[j]!, x: xs[k]!, y: ys[k]!, z: zs[j]! }));
      const who = (k: number) => nm[perm.indexOf(k)]!;
      const W = who(4), P = who(5), Q = who(0), S = who(3);
      const rank = (d: QuestionDocument, n: string, key: string) => rankDesc(d, key).indexOf(n);
      const yAt = (d: QuestionDocument, n: string, which: "highest" | "lowest" | "second-lowest" | "second-highest") => {
        const k = rank(d, n, "y"), N = rowsOf(d).length;
        return which === "highest" ? k === 0 : which === "lowest" ? k === N - 1 : which === "second-lowest" ? k === N - 2 : k === 1;
      };
      const qY = sign > 0 ? "second-lowest" : "second-highest";
      const correct = ok(`${W} had the second-highest ${X.s} of the six ${s.kind} but the ${badEnd} ${Y.s}.`, (d) => rank(d, W, "x") === 1 && yAt(d, W, badEnd));
      const wrong: Cand[] = [
        trap(`${P} had the highest ${X.s} of the six ${s.kind} and the ${good} ${Y.s}.`,
          `This is accurate, but it fits the hypothesis, so it does not weaken it.`, (d) => rank(d, P, "x") === 0 && yAt(d, P, good)),
        trap(`${Q} had the lowest ${X.s} of the six ${s.kind} and the ${qY} ${Y.s}.`,
          `This is accurate, but a low ${X.s} paired with a ${sign > 0 ? "low" : "high"} ${Y.s} is what the hypothesis predicts.`,
          (d) => rank(d, Q, "x") === 5 && yAt(d, Q, qY)),
        bad(`${S} had the third-highest ${X.s} of the six ${s.kind} but the ${badEnd} ${Y.s}.`, `${W}, not ${S}, had the ${badEnd} ${Y.s}.`,
          (d) => rank(d, S, "x") === 2 && yAt(d, S, badEnd)),
      ];
      return build({
        slug, title: `${cap(s.kind)}: a result that cuts against the ${X.s} hypothesis`, topic: "hypotheses", skill: "hypothesis-weaken", difficulty: 2, type: "passage_table",
        objective: "Identify the data point that most directly contradicts a predicted relationship.",
        passage: join(s.intro, X.def, Y.def, Z.def, `${s.sur} hypothesizes that ${X.s} ${sign > 0 ? "raises" : "lowers"} ${Y.s} because ${s.mech.because}. To test this idea, the team compared six ${s.kind}, predicting that the ${s.kind} with the highest ${X.s} values would have the ${good} ${Y.s} values.`),
        question: QT.weaken(s.sur, "hypothesis"),
        datasets: [dsOf("t", `Measurements at six ${s.kind}`, entCols(s, X, Y, Z), rows)],
        viz: [mkTable("t", "name")],
        hints: [`Rank the ${s.kind} by ${X.s}. Does ${Y.s} follow that order everywhere?`, "A weakening choice must be accurate and must go against the prediction; accurate choices that fit the prediction do not weaken it."],
        tags: ["table", "hypothesis", "weaken-claim", "exception"],
        solution: `By ${X.s}, the ${s.kind} rank ${rankDesc({ datasets: [{ rows }] } as unknown as QuestionDocument, "x").join(", ")}. ${Y.s.replace(/^./, (c) => c.toUpperCase())} follows the prediction except at ${W}, which has a high ${X.s} but the ${badEnd} ${Y.s}. Choice ${L(pos)} points to that result.`,
        passageEvidence: `"the ${s.kind} with the highest ${X.s} values would have the ${good} ${Y.s} values"`,
        dataEvidence: `${W}: ${f(X, xs[4]!)}, ${f(Y, ys[4]!)}.`,
      }, correct, wrong, pos, r);
    });
  },
};


/** Hard: a two-step hypothesis (a big gain, then a plateau) tested across six groups. */
const hyHard: Family = {
  key: "hy-h", topic: "hypotheses", skill: "hypothesis-support", level: 3,
  make: ({ r, i, pos, slug }) => {
    const s = GROUPED[i % GROUPED.length]!;
    const [c0, c1, c2] = ladder(s) as [GroupStudy["conds"][number], GroupStudy["conds"][number], GroupStudy["conds"][number]];
    const gs = r.sample(s.groups, 6), sp = s.hi - s.lo, grp = s.groupLabel.toLowerCase();
    const k = Math.max(2, Math.round(sp * 0.15)), e = Math.max(1, Math.round(sp * 0.04));
    const suf = s.suffix;
    return retry(slug, () => {
      const rows = gs.map((name) => {
        const a = r.int(s.lo, Math.round(s.lo + sp * 0.45));
        const b = Math.min(s.hi - e, a + k + r.int(0, Math.round(sp * 0.25)));
        const c = b + r.int(-e, e);
        return { name, [c0.key]: a, [c1.key]: b, [c2.key]: Math.max(s.lo, Math.min(s.hi, c)) };
      });
      const tops = rows.map((x) => x[c2.key] as number), tmax = Math.max(...tops);
      if (tops.filter((x) => x === tmax).length !== 1) return null;
      if (rows.some((x) => (x[c1.key] as number) - (x[c0.key] as number) < k)) return null;
      if (rows.every((x) => (x[c2.key] as number) === (x[c1.key] as number))) return null;
      const G = gs[tops.indexOf(tmax)]!;
      const gainEvery = (a: string, b: string, min: number) => (d: QuestionDocument) => rowsOf(d).every((x) => (x[b] as number) - (x[a] as number) >= min);
      const within = (d: QuestionDocument) => rowsOf(d).every((x) => Math.abs((x[c2.key] as number) - (x[c1.key] as number)) <= e);
      const correct = ok(`For every ${grp}, the ${s.measure} under the ${lower(c1.name)} condition was at least ${withUnit(k, suf)} higher than under the ${lower(c0.name)} condition, and the value under the ${lower(c2.name)} condition was within ${withUnit(e, suf)} of the value under the ${lower(c1.name)} condition.`,
        (d) => gainEvery(c0.key, c1.key, k)(d) && within(d));
      const wrong: Cand[] = [
        trap(`For every ${grp}, the ${s.measure} was higher under the ${lower(c2.name)} condition than under the ${lower(c0.name)} condition.`,
          `This is accurate, but it does not show the second part of the hypothesis: that moving from ${lower(c1.name)} to ${lower(c2.name)} added little.`,
          (d) => rowsOf(d).every((x) => (x[c2.key] as number) > (x[c0.key] as number))),
        trap(`Under the ${lower(c2.name)} condition, ${G} had the highest ${s.measure} of the six ${s.groupsNoun}.`,
          `This is accurate, but it compares ${s.groupsNoun} with one another instead of comparing the conditions within each ${grp}.`,
          (d) => argmax(d, c2.key) === G),
        bad(`For every ${grp}, the ${s.measure} under the ${lower(c2.name)} condition was at least ${withUnit(k, suf)} higher than under the ${lower(c1.name)} condition.`,
          `The values under the ${lower(c2.name)} and ${lower(c1.name)} conditions differ by at most ${e}, so this is inaccurate, and it would contradict the hypothesis rather than support it.`,
          gainEvery(c1.key, c2.key, k)),
      ];
      return build({
        slug, title: `${cap(s.measure)}: a large first step, then a plateau?`, topic: "hypotheses", skill: "hypothesis-support", difficulty: 3, type: "passage_table",
        objective: "Support a two-part hypothesis by checking two different comparisons in every row.",
        passage: join(s.intro, s.condDef, s.method, `Based on earlier pilot work, ${s.sur} hypothesized that the effect of the conditions would not be steady. Moving from the ${lower(c0.name)} condition to the ${lower(c1.name)} condition, ${s.sur} predicted, would produce a substantial increase in ${s.measure} for every ${grp}, but moving further, from the ${lower(c1.name)} condition to the ${lower(c2.name)} condition, would produce little or no additional change. The table shows the results for six ${s.groupsNoun}.`),
        question: QT.support(s.sur, "hypothesis"),
        datasets: [dsOf("t", `${cap(s.measure)} by ${grp} and condition`, [col("name", s.groupLabel, "text"), col(c0.key, c0.name), col(c1.key, c1.name), col(c2.key, c2.name)], rows)],
        viz: [mkTable("t", "name")],
        hints: [`For each row, compute ${c1.name} − ${c0.name}, then ${c2.name} − ${c1.name}.`, "Both parts of the hypothesis must hold in every row."],
        tags: ["table", "hypothesis", "support-claim", "two-part-claim", "plateau"],
        solution: `In every row the ${lower(c1.name)} value exceeds the ${lower(c0.name)} value by at least ${k}, and the ${lower(c2.name)} value is within ${e} of the ${lower(c1.name)} value. Choice ${L(pos)} states both parts.`,
        passageEvidence: `"a substantial increase … for every ${grp} … little or no additional change"`,
        dataEvidence: rows.map((x) => `${x.name}: ${x[c0.key]}, ${x[c1.key]}, ${x[c2.key]}`).join("; ") + ".",
      }, correct, wrong, pos, r);
    });
  },
};

// =====================================================================================
// DATA TRAPS
// =====================================================================================

/** Easy: several accurate statements, only one bears on the claim. */
const dtEasy: Family = {
  key: "dt-e", topic: "data-traps", skill: "true-but-irrelevant", level: 1,
  make: ({ r, i, pos, slug }) => {
    const s = ENT[(i + 4) % ENT.length]!;
    const X = s.m[s.mech.x]!, Y = s.m[s.mech.y]!, Z = s.m[3 - s.mech.x - s.mech.y]!, sign = s.mech.sign;
    const nm = r.sample(s.ents, 5);
    const more = sign > 0 ? "higher" : "lower";
    return retry(slug, () => {
      const xs = spread(r, 5, X.lo, X.hi, Math.max(1, Math.floor(span(X) / 10)));
      const ys = follow(r, xs, X, Y, sign, 0.2), zs = spread(r, 5, Z.lo, Z.hi, Math.max(1, Math.floor(span(Z) / 10)));
      if (new Set(ys).size !== 5) return null;
      const ox = [...xs.keys()].sort((a, b) => xs[b]! - xs[a]!);
      const [p, q] = [ox[0]!, ox[1]!], rest = ox.slice(2);
      const ok2 = sign > 0 ? Math.min(ys[p]!, ys[q]!) > Math.max(...rest.map((k) => ys[k]!)) : Math.max(ys[p]!, ys[q]!) < Math.min(...rest.map((k) => ys[k]!));
      if (!ok2) return null;
      const P = nm[p]!, Q = nm[q]!, Rlow = nm[ox[4]!]!, Zt = nm[zs.indexOf(Math.max(...zs))]!;
      const rows = nm.map((name, k) => ({ name, x: xs[k]!, y: ys[k]! , z: zs[k]! }));
      const topTwo = (d: QuestionDocument) => { const rx = rankDesc(d, "x"); return [rx[0], rx[1]].sort().join() === [P, Q].sort().join(); };
      const beyond = (d: QuestionDocument) => {
        const others = rowsOf(d).filter((x) => x.name !== P && x.name !== Q).map((x) => x.y as number);
        return sign > 0 ? Math.min(num(d, P, "y"), num(d, Q, "y")) > Math.max(...others) : Math.max(num(d, P, "y"), num(d, Q, "y")) < Math.min(...others);
      };
      const correct = ok(`${P} and ${Q}, the two ${s.kind} with the highest ${X.s}, had ${Y.s} values of ${f(Y, ys[p]!)} and ${f(Y, ys[q]!)}, both ${more} than those of the other three ${s.kind}.`,
        (d) => topTwo(d) && beyond(d) && num(d, P, "y") === ys[p] && num(d, Q, "y") === ys[q]);
      const wrong: Cand[] = [
        trap(`${Zt} had the highest ${Z.s} of the five ${s.kind}, at ${f(Z, Math.max(...zs))}.`,
          `This is accurate, but ${Z.s} is not part of ${poss(s.sur)} claim.`, (d) => argmax(d, "z") === Zt),
        trap(`${Rlow} had the lowest ${X.s} of the five ${s.kind}, at ${f(X, xs[ox[4]!]!)}.`,
          `This is accurate, but it gives no ${Y.s} values, so it cannot show how ${Y.s} relates to ${X.s}.`, (d) => rankDesc(d, "x").at(-1) === Rlow),
        bad(`${P} and ${Q}, the two ${s.kind} with the highest ${X.s}, had the two ${sign > 0 ? "lowest" : "highest"} ${Y.s} values of the five ${s.kind}.`,
          `${P} and ${Q} had the two ${sign > 0 ? "highest" : "lowest"} ${Y.s} values, not the ${sign > 0 ? "lowest" : "highest"}.`,
          (d) => { const ry = rankDesc(d, "y"); const ends = sign > 0 ? ry.slice(-2) : ry.slice(0, 2); return ends.includes(P) && ends.includes(Q); }),
      ];
      return build({
        slug, title: `${cap(s.kind)}: which fact bears on the ${X.s} claim?`, topic: "data-traps", skill: "true-but-irrelevant", difficulty: 1, type: "passage_table",
        objective: "Choose the one statement that is both accurate and relevant to the claim.",
        passage: join(s.intro, X.def, Y.def, Z.def, `${s.sur} claims that the two ${s.kind} in the study with the highest ${X.s} both had a ${more} ${Y.s} than any of the other three ${s.kind}.`),
        question: QT.support(s.sur, "claim"),
        datasets: [dsOf("t", `Measurements at five ${s.kind}`, entCols(s, X, Y, Z), rows)],
        viz: [mkTable("t", "name")],
        hints: ["Several choices are accurate. Which one is about both measures in the claim?", `Identify the two ${s.kind} with the highest ${X.s} first.`],
        tags: ["table", "support-claim", "true-but-irrelevant"],
        solution: `${P} and ${Q} have the two highest ${X.s} values, and their ${Y.s} values (${ys[p]}, ${ys[q]}) are ${more} than the other three. Choice ${L(pos)} is accurate and relevant; the others are irrelevant or inaccurate.`,
        passageEvidence: `"the two ${s.kind} … with the highest ${X.s} both had a ${more} ${Y.s} than any of the other three"`,
        dataEvidence: nm.map((n, k) => `${n}: ${xs[k]}, ${ys[k]}`).join("; ") + ".",
      }, correct, wrong, pos, r);
    });
  },
};

/** Medium: a cautious conclusion versus overgeneralizations. */
const dtMedium: Family = {
  key: "dt-m", topic: "data-traps", skill: "overgeneralization", level: 2,
  make: ({ r, i, pos, slug }) => {
    const s = ENT[(i + 8) % ENT.length]!;
    const X = s.m[s.mech.x]!, Y = s.m[s.mech.y]!, Z = s.m[3 - s.mech.x - s.mech.y]!, sign = s.mech.sign;
    const nm = r.sample(s.ents, 6);
    const dir = sign > 0 ? "higher" : "lower";
    return retry(slug, () => {
      const xs = spread(r, 6, X.lo, X.hi, Math.max(1, Math.floor(span(X) / 10)));
      const ys = follow(r, xs, X, Y, sign, 0.3), zs = spread(r, 6, Z.lo, Z.hi, Math.max(1, Math.floor(span(Z) / 12)));
      const rows = nm.map((name, k) => ({ name, x: xs[k]!, y: ys[k]!, z: zs[k]! }));
      const d0 = { datasets: [{ rows }] } as unknown as QuestionDocument;
      const rho = sign * spearman(d0, "x", "y");
      if (rho < 0.7 || rho > 0.95 || new Set(ys).size !== 6) return null;
      const monotone = (d: QuestionDocument) => { const rs = [...rowsOf(d)].sort((a, b) => (a.x as number) - (b.x as number)).map((x) => x.y as number); return rs.every((v, k) => k === 0 || sign * (v - rs[k - 1]!) > 0); };
      const correct = ok(`among the six ${s.kind} studied, those with higher ${X.s} tended to have ${dir} ${Y.s}.`, (d) => sign * spearman(d, "x", "y") >= 0.7);
      const wrong: Cand[] = [
        bad(`${X.s} determines the ${Y.s} of every ${s.one}, wherever it is located.`,
          `Six ${s.kind} in one area cannot show what is true everywhere, and a pattern in the data does not prove that ${X.s} determines ${Y.s}.`, () => false),
        bad(`${s.kind} with higher ${X.s} always have ${dir} ${Y.s}.`,
          `"Always" goes too far: in the table, at least one ${s.one} with a higher ${X.s} has a ${sign > 0 ? "lower" : "higher"} ${Y.s} than another ${s.one}.`, monotone),
        bad(`${X.s} is unrelated to ${Y.s} among the ${s.kind} studied.`,
          `The ${s.kind} with higher ${X.s} generally have ${dir} ${Y.s}, so the two are related in these data.`, (d) => Math.abs(spearman(d, "x", "y")) < 0.3),
      ];
      return build({
        slug, title: `${cap(s.kind)}: a cautious conclusion about ${X.s}`, topic: "data-traps", skill: "overgeneralization", difficulty: 2, type: "passage_table",
        objective: "Choose a conclusion that matches the scope and strength of the evidence.",
        passage: join(s.intro, X.def, Y.def, Z.def, `Some earlier reports had made sweeping statements about how ${X.s} affects ${Y.s}. ${s.sur} wanted to be more careful. Noting that the study included only six ${s.kind}, all in one area, and that the measurements were taken during a single season, ${s.sur} concluded that ______`),
        question: QT.completeText,
        datasets: [dsOf("t", `Measurements at six ${s.kind}`, entCols(s, X, Y, Z), rows)],
        viz: [mkTable("t", "name")],
        hints: ["Words like \"always\" and \"every\" claim more than a small sample can show.", "The conclusion should describe what these six cases show, and no more."],
        tags: ["table", "complete-the-text", "overgeneralization", "scope"],
        solution: `The ${s.kind} with higher ${X.s} generally have ${dir} ${Y.s}, but not in every pair, and the sample is small and local. Choice ${L(pos)} limits the conclusion to the six ${s.kind} and says "tended to," which fits the evidence.`,
        passageEvidence: `"the study included only six ${s.kind}, all in one area … during a single season"`,
        dataEvidence: nm.map((n, k) => `${n}: ${xs[k]}, ${ys[k]}`).join("; ") + ".",
      }, correct, wrong, pos, r);
    });
  },
};

/** Hard: a correlation that a third variable could explain. */
const dtHard: Family = {
  key: "dt-h", topic: "data-traps", skill: "overgeneralization", level: 3,
  make: ({ r, i, pos, slug }) => {
    const s = ENT[(i + 11) % ENT.length]!;
    const X = s.m[s.mech.x]!, Y = s.m[s.mech.y]!, Z = s.m[3 - s.mech.x - s.mech.y]!, sign = s.mech.sign;
    const nm = r.sample(s.ents, 7);
    const dir = sign > 0 ? "higher" : "lower";
    return retry(slug, () => {
      const xs = spread(r, 7, X.lo, X.hi, Math.max(1, Math.floor(span(X) / 12)));
      const ys = follow(r, xs, X, Y, sign, 0.25), zs = follow(r, xs, X, Z, 1, 0.25);
      const rows = nm.map((name, k) => ({ name, x: xs[k]!, y: ys[k]!, z: zs[k]! }));
      const d0 = { datasets: [{ rows }] } as unknown as QuestionDocument;
      if (sign * spearman(d0, "x", "y") < 0.75 || spearman(d0, "x", "z") < 0.75) return null;
      const correct = ok(`${Y.s} tended to be ${dir} where ${X.s} was higher, but because those ${s.kind} also tended to have higher ${Z.s}, the data alone cannot show that ${X.s} is responsible for the difference.`,
        (d) => sign * spearman(d, "x", "y") >= 0.7 && spearman(d, "x", "z") >= 0.7);
      const wrong: Cand[] = [
        bad(`raising the ${X.s} at any ${s.one} would make its ${Y.s} ${dir}.`,
          `The data show an association among seven ${s.kind}; they cannot show what would happen at any ${s.one} if ${X.s} were changed, especially with ${Z.s} varying alongside it.`, () => false),
        bad(`${Z.s} was unrelated to ${X.s} among the ${s.kind} studied.`,
          `The ${s.kind} with higher ${X.s} also tended to have higher ${Z.s}, so the two are related in these data.`, (d) => Math.abs(spearman(d, "x", "z")) < 0.3),
        bad(`${Y.s} was unrelated to ${X.s}, so ${Z.s} must explain all of the differences in ${Y.s}.`,
          `${cap(Y.s)} does vary with ${X.s} in these data, and nothing in the table shows that ${Z.s} explains all of it.`, (d) => Math.abs(spearman(d, "x", "y")) < 0.3),
      ];
      return build({
        slug, title: `${cap(s.kind)}: ${X.s}, ${Y.s}, and a third factor`, topic: "data-traps", skill: "overgeneralization", difficulty: 3, type: "passage_table",
        objective: "Recognize when a third variable prevents a causal conclusion, and choose a conclusion that is accurate but appropriately limited.",
        passage: join(s.intro, X.def, Y.def, Z.def, `A local report cited ${poss(s.sur)} data as proof that ${X.s} ${sign > 0 ? "raises" : "lowers"} ${Y.s}. ${s.sur} responded that the measurements were observational: the team recorded conditions as they were rather than changing any of them. Looking at all three columns in the table, ${s.sur} explained that the data are consistent with the report's idea but also with another explanation. Taken together, the data suggest that ______`),
        question: QT.completeText,
        datasets: [dsOf("t", `Measurements at seven ${s.kind}`, entCols(s, X, Y, Z), rows)],
        viz: [mkTable("t", "name")],
        hints: [`Check how ${Z.s} changes as ${X.s} increases.`, "An observational study can show that things go together, not which one causes the other."],
        tags: ["table", "complete-the-text", "causation", "confounding", "multi-step"],
        solution: `${cap(s.kind)} with higher ${X.s} tend to have ${dir} ${Y.s}, but they also tend to have higher ${Z.s}. Either could account for the ${Y.s} differences, so the data cannot single out ${X.s} as the cause. Choice ${L(pos)} states the association and its limit.`,
        passageEvidence: `"the measurements were observational … consistent with the report's idea but also with another explanation"`,
        dataEvidence: nm.map((n, k) => `${n}: ${xs[k]}, ${ys[k]}, ${zs[k]}`).join("; ") + ".",
      }, correct, wrong, pos, r);
    });
  },
};

export const REASON_FAMILIES: Family[] = [hyEasy, hyMedium, hyHard, dtEasy, dtMedium, dtHard];
export { NoFit };
