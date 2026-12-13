/**
 * Shared machinery for the programmatically generated question bank.
 *
 * Every generated question carries, for each answer option, a predicate that is
 * re-evaluated against the question's own persisted dataset. `verify` fails if
 * anything other than the keyed option is both accurate and on-task.
 *  - holds: is the statement accurate for the data? (computed, never assumed)
 *  - fits:  does it do what the question asks? (set by construction; false for
 *           the "true but irrelevant / incomplete" trap options)
 */
import type { AnswerOption, Dataset, DatasetColumn, Difficulty, QuestionDocument, QuestionType, Visualization } from "@satdl/types";
import type { SeedQuestion } from "./questions";

// ------------------------------------------------------------------ seeded RNG
function xmur3(str: string) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}
function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class R {
  private next: () => number;
  constructor(seed: string) { this.next = mulberry32(xmur3(seed)()); }
  float() { return this.next(); }
  int(lo: number, hi: number) { return lo + Math.floor(this.next() * (hi - lo + 1)); }
  pick<T>(a: readonly T[]): T { return a[this.int(0, a.length - 1)]!; }
  shuffle<T>(a: readonly T[]): T[] {
    const o = [...a];
    for (let i = o.length - 1; i > 0; i--) { const j = this.int(0, i); [o[i], o[j]] = [o[j]!, o[i]!]; }
    return o;
  }
  sample<T>(a: readonly T[], k: number): T[] { return this.shuffle(a).slice(0, k); }
}

/** n distinct integers in [lo, hi] at least `gap` apart. */
export function uniq(r: R, n: number, lo: number, hi: number, gap = 1): number[] {
  for (let t = 0; t < 2000; t++) {
    const v: number[] = [];
    for (let k = 0; k < 200 && v.length < n; k++) {
      const x = r.int(lo, hi);
      if (v.every((y) => Math.abs(y - x) >= gap)) v.push(x);
    }
    if (v.length === n) return v;
  }
  throw new Error(`uniq: cannot place ${n} values in [${lo},${hi}] with gap ${gap}`);
}
export const gapFor = (lo: number, hi: number, n: number) => Math.max(1, Math.floor((hi - lo) / (n * 2.5)));

// ------------------------------------------------------------------ contexts
export interface Measure {
  /** noun phrase that works after "higher/lower/the highest", e.g. "nitrate concentration" */
  s: string; unit: string; suffix: string; lo: number; hi: number;
  /** values can be meaningfully added across sites ("combined", "together") */
  add: boolean;
  /** ratios are meaningful ("twice as large"); false for temperatures */
  ratio: boolean;
}
export interface Ctx { id: string; who: string; kind: string; one: string; ents: string[]; m: [Measure, Measure, Measure] }
const M = (s: string, unit: string, suffix: string, lo: number, hi: number, flags = ""): Measure =>
  ({ s, unit, suffix, lo, hi, add: flags.includes("a"), ratio: !flags.includes("x") });

export const CTX: Ctx[] = [
  { id: "wetlands", who: "Ecologist Priya Nair", kind: "wetland sites", one: "wetland site",
    ents: ["Cedar Marsh", "Heron Bog", "Willow Fen", "Otter Pond", "Reed Basin", "Alder Swamp", "Moss Flats"],
    m: [M("nitrate concentration", "mg/L", " mg/L", 2, 19), M("bird species count", "species", " species", 12, 60), M("water depth", "cm", " cm", 20, 120)] },
  { id: "orchards", who: "Agronomist Tomás Rivera", kind: "orchards", one: "orchard",
    ents: ["Hillcrest", "Brookside", "Sandy Ridge", "Maple Hollow", "Stonegate", "Larkspur", "Fairview"],
    m: [M("apple yield per tree", "kg", " kg", 40, 180), M("average fruit weight", "g", " g", 120, 260), M("average tree age", "years", " years", 4, 30)] },
  { id: "libraries", who: "Urban planner Mei Tanaka", kind: "branch libraries", one: "branch library",
    ents: ["Eastgate", "Riverside", "Linden", "Harbor Street", "Oakmont", "Westfield", "Pinecrest"],
    m: [M("monthly visitor count", "thousands", " thousand", 8, 60, "a"), M("children's program attendance", "people", " people", 120, 900, "a"), M("weekly opening time", "hours", " hours", 30, 72)] },
  { id: "rivers", who: "Hydrologist Daniel Okoye", kind: "river stretches", one: "river stretch",
    ents: ["Upper Mill", "Stony Run", "Lower Falls", "Birch Bend", "Quarry Reach", "Fox Narrows", "Long Pool"],
    m: [M("fish density", "fish per 100 m²", " fish per 100 m²", 6, 70), M("water clarity", "cm", " cm", 30, 200), M("water temperature", "°C", "°C", 8, 24, "x")] },
  { id: "apiaries", who: "Entomologist Sofia Lindqvist", kind: "apiaries", one: "apiary",
    ents: ["Clover Field", "Pine Ridge", "Meadowbrook", "Cliffside", "Orchard Row", "Lakeshore", "Heather Hill"],
    m: [M("honey yield per hive", "kg", " kg", 12, 48), M("colony size", "thousand bees", " thousand bees", 20, 70), M("elevation", "m", " m", 100, 900)] },
  { id: "solar", who: "Energy analyst Kwame Mensah", kind: "solar farms", one: "solar farm",
    ents: ["Mesa Verde", "Dune Crest", "Sun Valley", "Red Plains", "Salt Flat", "High Desert", "Canyon Edge"],
    m: [M("annual energy output", "GWh", " GWh", 60, 400, "a"), M("panel efficiency", "%", "%", 15, 24), M("installation cost", "$ millions", " million dollars", 80, 520, "a")] },
  { id: "buses", who: "Transit researcher Aisha Rahman", kind: "bus routes", one: "bus route",
    ents: ["Route 4", "Route 9", "Route 12", "Route 17", "Route 21", "Route 30", "Route 44"],
    m: [M("daily ridership", "thousands", " thousand riders", 4, 46, "a"), M("on-time arrival rate", "%", "%", 62, 97), M("route length", "km", " km", 6, 38)] },
  { id: "reefs", who: "Marine biologist Lucas Ferreira", kind: "reef sites", one: "reef site",
    ents: ["Coral Gate", "Blue Shelf", "Sandbar Edge", "Turtle Wall", "Anchor Point", "Lagoon Rim", "Deep Step"],
    m: [M("coral cover", "%", "%", 18, 82), M("fish diversity", "species", " species", 14, 66), M("survey depth", "m", " m", 4, 30)] },
  { id: "gardens", who: "Horticulturist Hannah Brooks", kind: "community gardens", one: "community garden",
    ents: ["Elm Court", "Baker Lot", "Sunrise Plot", "Canal Garden", "Union Yard", "Orchard Lane", "Harvest Corner"],
    m: [M("harvest weight", "kg", " kg", 90, 520, "a"), M("volunteer time", "hours", " hours", 60, 400, "a"), M("plot area", "m²", " m²", 150, 900)] },
  { id: "coffee", who: "Agricultural economist Ibrahim Yusuf", kind: "coffee farms", one: "coffee farm",
    ents: ["Finca Alta", "Rio Verde", "Monte Claro", "San Luis", "La Cumbre", "El Mirador", "Casa Piedra"],
    m: [M("yield per hectare", "kg", " kg", 600, 1900), M("elevation", "m", " m", 900, 2000), M("annual rainfall", "mm", " mm", 1200, 3200)] },
  { id: "lakes", who: "Limnologist Grace Okonkwo", kind: "lakes", one: "lake",
    ents: ["Lake Aster", "Lake Briar", "Lake Corvin", "Lake Dunmore", "Lake Elston", "Lake Fenwick", "Lake Garnet"],
    m: [M("algae concentration", "µg/L", " µg/L", 3, 58), M("water clarity", "m", " m", 1, 9), M("surface temperature", "°C", "°C", 12, 27, "x")] },
  { id: "greenhouses", who: "Plant scientist Yuki Matsuda", kind: "greenhouses", one: "greenhouse",
    ents: ["North House", "South House", "Glass Row", "Tunnel One", "Tunnel Two", "Dome House", "Garden Annex"],
    m: [M("tomato yield", "kg", " kg", 20, 95, "a"), M("daily light exposure", "hours", " hours", 8, 16), M("weekly water use", "L", " L", 200, 900, "a")] },
  { id: "trails", who: "Park researcher Omar Haddad", kind: "hiking trails", one: "hiking trail",
    ents: ["Ridge Loop", "Cedar Run", "Falls Path", "Summit Spur", "Lakeview", "Fern Hollow", "Boulder Way"],
    m: [M("weekly hiker count", "hikers", " hikers", 150, 2400, "a"), M("trail length", "km", " km", 3, 24), M("elevation gain", "m", " m", 40, 900)] },
  { id: "study", who: "Education researcher Noor Aziz", kind: "study groups", one: "study group",
    ents: ["Group Orion", "Group Vega", "Group Lyra", "Group Cygnus", "Group Draco", "Group Aries", "Group Libra"],
    m: [M("weekly study time", "hours", " hours", 3, 14), M("average quiz score", "points", " points", 55, 96), M("attendance rate", "%", "%", 70, 99)] },
];

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const show = (m: Measure, v: number) => `${v}${m.suffix}`;
export const colLabel = (m: Measure) => `${cap(m.s)} (${m.unit})`;
export const col = (key: string, label: string, type: DatasetColumn["type"] = "number", unit: string | null = null): DatasetColumn => ({ key, label, type, unit });

export class NoMeasures extends Error {}

/**
 * Pick measures (rotating with i) whose value range is wide enough for the
 * pattern. Throws NoMeasures when this context cannot support it; the planner
 * then moves on to the next context.
 */
export function measures(c: Ctx, i: number, minSpan = 20, need = 2): [Measure, Measure, Measure] {
  const q = c.m.filter((m) => m.hi - m.lo >= minSpan);
  if (q.length < need) throw new NoMeasures(`${c.id}: no measure with span >= ${minSpan}`);
  const k = i % q.length;
  return [q[k]!, q[(k + 1) % q.length]!, q[(k + 2) % q.length]!];
}

export const mkTable = (datasetKey: string, x: string): Visualization => ({
  kind: "table", datasetKey, config: { x, y: [] }, interactions: { sort: true, highlight: true, inspect: true },
});
export const mkBar = (datasetKey: string, x: string, y: string[], yLabel: string): Visualization => ({
  kind: "bar", datasetKey, title: null, config: { x, y, yLabel }, interactions: { inspect: true, highlight: true, toggleSeries: y.length > 1 },
});
export const mkLine = (datasetKey: string, x: string, y: string[], yLabel: string, xLabel?: string): Visualization => ({
  kind: "line", datasetKey, config: { x, y, yLabel, ...(xLabel ? { xLabel } : {}) }, interactions: { inspect: true, toggleSeries: y.length > 1 },
});
export const mkScatter = (datasetKey: string, x: string, y: string, xLabel: string, yLabel: string, pointLabel: string): Visualization => ({
  kind: "scatter", datasetKey, config: { x, y: [y], xLabel, yLabel, pointLabel }, interactions: { inspect: true, trendLine: true },
});

// ------------------------------------------------------------------ data access (works on the persisted doc)
export const rowsOf = (d: QuestionDocument, i = 0) => d.datasets[i]!.rows;
export function get(d: QuestionDocument, name: string, key: string, i = 0): number {
  const r = rowsOf(d, i).find((x) => x.name === name);
  return r ? (r[key] as number) : NaN;
}
/** entity names ordered by a numeric column, highest first */
export function ranked(d: QuestionDocument, key: string, i = 0): string[] {
  return [...rowsOf(d, i)].sort((a, b) => (b[key] as number) - (a[key] as number)).map((r) => r.name as string);
}
export const total = (d: QuestionDocument, key: string, i = 0) => rowsOf(d, i).reduce((s, r) => s + (r[key] as number), 0);

// ------------------------------------------------------------------ question builder
export interface Cand { body: string; holds: (d: QuestionDocument) => boolean; fits: boolean; why: string }
export interface Spec {
  slug: string; title: string; topic: string; skill: string; difficulty: Difficulty; type: QuestionType;
  objective: string; passage: string; question: string; datasets: Dataset[]; viz: Visualization[];
  hints: string[]; tags: string[]; solution: string; passageEvidence: string; dataEvidence: string;
}
const DOMAIN = "Information and Ideas (Command of Evidence: Quantitative)";

export function build(s: Spec, correct: Cand, wrong: Cand[], pos: number, r: R): SeedQuestion {
  if (wrong.length !== 3) throw new Error(`${s.slug}: need exactly 3 distractors`);
  const shuffled = r.shuffle(wrong);
  const ordered: Cand[] = [...shuffled];
  ordered.splice(pos, 0, correct);
  const options: AnswerOption[] = ordered.map((c, i) => ({ label: String.fromCharCode(65 + i), body: c.body }));
  const correctLabel = String.fromCharCode(65 + pos);
  const why: Record<string, string> = {};
  ordered.forEach((c, i) => { if (i !== pos) why[String.fromCharCode(65 + i)] = c.why; });

  const doc: QuestionDocument = {
    slug: s.slug, title: s.title, satDomain: DOMAIN, topicSlug: s.topic, skillSlug: s.skill, difficulty: s.difficulty,
    questionType: s.type, accessTier: "free", learningObjective: s.objective, passage: s.passage,
    questionText: s.question, answerFormat: "multiple_choice", options,
    answerKey: { format: "multiple_choice", correctLabel },
    explanations: { solution: s.solution, passageEvidence: s.passageEvidence, dataEvidence: s.dataEvidence, options: why },
    hints: s.hints, tags: ["command-of-evidence", "generated", ...s.tags], datasets: s.datasets, visualizations: s.viz,
  };
  return {
    doc,
    verify: (d) => {
      const passing = ordered.filter((c) => c.holds(d) && c.fits);
      if (passing.length !== 1) throw new Error(`${passing.length} options are accurate and on-task (expected 1)`);
      if (passing[0] !== correct) throw new Error("the accurate, on-task option is not the keyed one");
      for (const c of wrong) {
        if (c.holds(d) && c.fits) throw new Error(`distractor is accurate and on-task: ${c.body}`);
        // a distractor that is accurate must be a deliberate off-task trap
        if (c.holds(d) && c.fits === false && !/(true|accurate|correct)/i.test(c.why)) throw new Error(`accurate trap lacks an explanation: ${c.body}`);
      }
      return correct.body;
    },
  };
}

/** Helpers for authors of patterns. */
export const ok = (body: string, holds: Cand["holds"]): Cand => ({ body, holds, fits: true, why: "" });
export const bad = (body: string, why: string, holds: Cand["holds"]): Cand => ({ body, holds, fits: true, why });
/** accurate but does not do what the question asks */
export const trap = (body: string, why: string, holds: Cand["holds"]): Cand => ({ body, holds, fits: false, why });
