import { validateQuestion } from "@satdl/validation";
import { gradeResponse } from "@satdl/question-engine";
import type { SeedQuestion } from "./questions";

/** Returns a list of problems; empty means every question is verified. */
export function verifySeed(questions: SeedQuestion[]): string[] {
  const problems: string[] = [];
  const slugs = new Set<string>();
  for (const { doc, verify } of questions) {
    const tag = `[${doc.slug}]`;
    if (slugs.has(doc.slug)) problems.push(`${tag} duplicate slug`);
    slugs.add(doc.slug);
    const v = validateQuestion(doc);
    if (!v.success) problems.push(...v.error.issues.map((i) => `${tag} ${i.path.join(".")}: ${i.message}`));
    let expected: string | number;
    try {
      expected = verify(doc);
    } catch (e) {
      problems.push(`${tag} verify threw: ${(e as Error).message}`);
      continue;
    }
    const key = doc.answerKey;
    if (key.format === "multiple_choice") {
      const matches = doc.options.filter((o) => o.body === String(expected));
      if (matches.length !== 1) problems.push(`${tag} computed answer "${expected}" matches ${matches.length} options`);
      else if (matches[0]!.label !== key.correctLabel) problems.push(`${tag} key ${key.correctLabel} but data says ${matches[0]!.label}`);
    } else {
      if (typeof expected !== "number" || Math.abs(expected - key.value) > 1e-9) {
        problems.push(`${tag} key ${key.value} but data says ${expected}`);
      }
      // every accepted form must actually grade as correct
      for (const f of key.acceptedForms ?? []) {
        if (!gradeResponse(key, { numericResponse: f })) problems.push(`${tag} accepted form ${f} does not grade correct`);
      }
      if (!gradeResponse(key, { numericResponse: String(+key.value.toFixed(2)) })) {
        problems.push(`${tag} a 2-decimal answer is not accepted; widen tolerance`);
      }
    }
  }
  return problems;
}
