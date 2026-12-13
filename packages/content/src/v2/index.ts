/**
 * The v2 question bank: 200 Command-of-Evidence (Quantitative) questions built
 * from hand-written study scenarios, calibrated for students aged 14+.
 *
 *  Easy   ≈ the former Hard: two-part claims, accurate-but-irrelevant choices
 *  Medium = several rows and columns, computed differences, three-way comparisons
 *  Hard   = multi-step: changes and percent changes, reversals, exceptions,
 *           two conditions with boundaries, plateaus, confounding
 *
 * Output is deterministic. Every answer is re-derived from the stored data.
 */
import type { SeedQuestion } from "../questions";
import { R } from "../gen-core";
import { NoFit, type Family } from "./kit";
import { TABLE_FAMILIES } from "./tables";
import { GRAPH_FAMILIES } from "./graphs";
import { REASON_FAMILIES } from "./reasoning";

export const V2_FAMILIES: Family[] = [...TABLE_FAMILIES, ...GRAPH_FAMILIES, ...REASON_FAMILIES];

/** 7 per topic and level (189), plus 11 extra spread across levels = 200. */
const EXTRA = new Set(["tc-e", "pc-e", "hy-e", "tc-m", "ts-m", "dt-m", "tx-m", "sc-m", "tc-h", "bg-h", "pc-h"]);
export const PER_FAMILY = (key: string) => (EXTRA.has(key) ? 8 : 7);

export function generateV2(): SeedQuestion[] {
  const out: SeedQuestion[] = [];
  const titles = new Set<string>();
  let n = 0;
  for (const fam of V2_FAMILIES) {
    const want = PER_FAMILY(fam.key);
    let made = 0;
    for (let i = 0; made < want && i < want + 40; i++) {
      const slug = `v2-${fam.topic}-${fam.level}-${String(made + 1).padStart(2, "0")}`;
      const pos = n % 4;
      try {
        const q = fam.make({ r: new R(`${slug}#${i}`), i, pos, slug });
        // prefer a new study for each question in a family; allow repeats only when studies run out
        if (titles.has(q.doc.title)) {
          if (i < want + 20) continue;
          q.doc.title = `${q.doc.title} (set ${made + 1})`;
        }
        titles.add(q.doc.title);
        out.push(q); made++; n++;
      } catch (e) {
        if (!(e instanceof NoFit)) throw e;
      }
    }
    if (made < want) throw new Error(`${fam.key}: produced ${made} of ${want}`);
  }
  return out;
}
