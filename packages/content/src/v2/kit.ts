/**
 * Shared helpers for v2 question families.
 *
 * A family is a function that builds one question from a study and a seeded
 * random generator. Every answer option carries a predicate that is re-checked
 * against the question's stored dataset by verifySeed (see ../gen-core.ts).
 */
import type { Dataset, QuestionDocument } from "@satdl/types";
import type { SeedQuestion } from "../questions";
import { R, build, bad, ok, trap, col, mkTable, mkBar, mkLine, mkScatter, cap, type Cand, type Spec } from "../gen-core";

export { R, build, bad, ok, trap, col, mkTable, mkBar, mkLine, mkScatter, cap, type Cand, type Spec };

export type Level = 1 | 2 | 3;
export interface FamArgs { r: R; i: number; pos: number; slug: string }
export interface Family { key: string; topic: string; skill: string; level: Level; make: (a: FamArgs) => SeedQuestion }

/** Thrown when a study cannot support a family; the planner moves to the next study. */
export class NoFit extends Error {}

export const QT = {
  completeTable: "Which choice most effectively uses data from the table to complete the statement?",
  completeGraph: "Which choice most effectively uses data from the graph to complete the statement?",
  completeText: "Which choice most logically completes the text?",
  support: (who: string, what: string, src = "table") => `Which choice best describes data from the ${src} that support ${poss(who)} ${what}?`,
  weaken: (who: string, what: string, src = "table") => `Which choice best describes data from the ${src} that would most directly weaken ${poss(who)} ${what}?`,
  illustrate: (concept: string) => `Which choice most effectively uses data from the table to illustrate ${concept}?`,
};

/** value with unit suffix; singular unit for 1 ("1 hour", "1 student"), unchanged for "species" and symbols */
export const withUnit = (v: number, suffix: string) => {
  if (v === 1 || v === -1) {
    const m = suffix.match(/^ (\w+?)s(\b.*)$/);
    if (m && m[1] !== "specie") return `${v} ${m[1]}${m[2]}`;
  }
  return `${v}${suffix}`;
};
export const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
export const join = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");
export const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** indefinite article for a noun phrase: "an orchard", "a lake" */
export const an = (s: string) => (/^[aeiou]/i.test(s) ? "an" : "a");
/** possessive: "Okoye's", "Moss Flats'" */
export const poss = (s: string) => (/s$/.test(s) ? `${s}'` : `${s}'s`);
export const listAnd = (xs: string[]) => xs.length <= 1 ? (xs[0] ?? "") : xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs.slice(0, -1).join(", ")}, and ${xs.at(-1)}`;

export const dsOf = (key: string, title: string, columns: Dataset["columns"], rows: Dataset["rows"]): Dataset =>
  ({ key, title, caption: null, columns, rows });

export function retry<T>(slug: string, f: () => T | null, tries = 1500): T {
  for (let t = 0; t < tries; t++) { const v = f(); if (v) return v; }
  throw new NoFit(`${slug}: could not satisfy data constraints`);
}

// ---------------------------------------------------------------- reading the stored data
export const rowsOf = (d: QuestionDocument, i = 0) => d.datasets[i]!.rows;
export const num = (d: QuestionDocument, name: string, key: string, i = 0, nameKey = "name"): number => {
  const r = rowsOf(d, i).find((x) => x[nameKey] === name);
  return r && typeof r[key] === "number" ? (r[key] as number) : NaN;
};
export const names = (d: QuestionDocument, i = 0, nameKey = "name") => rowsOf(d, i).map((r) => String(r[nameKey]));
/** names ordered by a column, highest first */
export const byDesc = (d: QuestionDocument, key: string, i = 0, nameKey = "name") =>
  [...rowsOf(d, i)].sort((a, b) => (b[key] as number) - (a[key] as number)).map((r) => String(r[nameKey]));
export const argmax = (d: QuestionDocument, key: string, i = 0, nameKey = "name") => byDesc(d, key, i, nameKey)[0]!;
export const argmin = (d: QuestionDocument, key: string, i = 0, nameKey = "name") => byDesc(d, key, i, nameKey).at(-1)!;
/** true when the column's maximum is unique */
export const uniqueTop = (d: QuestionDocument, key: string, i = 0) => {
  const v = rowsOf(d, i).map((r) => r[key] as number).sort((a, b) => b - a);
  return v[0]! > v[1]!;
};
export const uniqueBottom = (d: QuestionDocument, key: string, i = 0) => {
  const v = rowsOf(d, i).map((r) => r[key] as number).sort((a, b) => a - b);
  return v[0]! < v[1]!;
};

/** Spearman rank correlation of two numeric columns. */
export function spearman(d: QuestionDocument, x: string, y: string, i = 0): number {
  const rs = rowsOf(d, i);
  const rank = (k: string) => {
    const order = [...rs.keys()].sort((a, b) => (rs[a]![k] as number) - (rs[b]![k] as number));
    const out = new Array<number>(rs.length);
    order.forEach((idx, r) => { out[idx] = r; });
    return out;
  };
  const rx = rank(x), ry = rank(y), n = rs.length;
  const d2 = rx.reduce((s, v, k) => s + (v - ry[k]!) ** 2, 0);
  return 1 - (6 * d2) / (n * (n * n - 1));
}

// ---------------------------------------------------------------- making numbers
/** n distinct integers in [lo, hi], each at least `gap` apart */
export function spread(r: R, n: number, lo: number, hi: number, gap = 1): number[] {
  for (let t = 0; t < 3000; t++) {
    const v: number[] = [];
    for (let k = 0; k < 400 && v.length < n; k++) {
      const x = r.int(lo, hi);
      if (v.every((y) => Math.abs(y - x) >= gap)) v.push(x);
    }
    if (v.length === n) return v;
  }
  throw new NoFit(`spread: cannot place ${n} values in [${lo},${hi}] with gap ${gap}`);
}
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const pct = (a: number, b: number) => Math.round((100 * a) / b);
/** split 100 into three positive integer parts with the first fixed */
export function threeParts(r: R, first: number, minOther = 3): [number, number, number] {
  const rest = 100 - first;
  const b = r.int(minOther, rest - minOther);
  return [first, b, rest - b];
}
export const pick = <T>(r: R, xs: readonly T[], k: number) => r.sample(xs, k);
export const L = (pos: number) => String.fromCharCode(65 + pos);
