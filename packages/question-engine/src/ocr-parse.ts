/**
 * Turns raw OCR text from a reference question image into an EDITABLE draft.
 * Heuristics only — every field must be checked by an administrator, and the
 * result is never published automatically.
 */
export interface OcrDraft {
  passage: string;
  questionText: string;
  options: { label: string; body: string }[];
  table: { headers: string[]; rows: string[][] } | null;
  /** tokens that look numeric/symbolic and should be double-checked */
  checkTokens: string[];
  warnings: string[];
}

const OPTION_RE = /^\s*\(?([A-D])[).:\]]\s+(.+)$/;
const QUESTION_HINT = /\?\s*$|^(which|what|how|based on|according to|if|the table|the graph)\b/i;

export function parseOcrText(raw: string): OcrDraft {
  const lines = raw.replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+$/g, "")).filter((l) => l.trim() !== "");
  const options: OcrDraft["options"] = [];
  const tableLines: string[][] = [];
  const prose: string[] = [];
  let lastOption: { label: string; body: string } | null = null;

  for (const line of lines) {
    const m = OPTION_RE.exec(line);
    if (m) {
      lastOption = { label: m[1]!, body: m[2]!.trim() };
      options.push(lastOption);
      continue;
    }
    const cells = splitCells(line);
    if (cells.length >= 2 && cells.filter(isNumberLike).length >= 1 && line.length < 120) {
      tableLines.push(cells);
      lastOption = null;
      continue;
    }
    if (lastOption && options.length < 4 && !QUESTION_HINT.test(line)) {
      lastOption.body += " " + line.trim(); // wrapped option text
      continue;
    }
    lastOption = null;
    prose.push(line.trim());
  }

  // the question is the last prose sentence that looks like a question
  let qi = -1;
  for (let i = prose.length - 1; i >= 0; i--) if (QUESTION_HINT.test(prose[i]!)) { qi = i; break; }
  const questionText = qi >= 0 ? prose.slice(qi).join(" ") : "";
  const passage = (qi >= 0 ? prose.slice(0, qi) : prose).join(" ").replace(/\s{2,}/g, " ");

  let table: OcrDraft["table"] = null;
  if (tableLines.length >= 2) {
    const width = mostCommon(tableLines.map((r) => r.length));
    const rows = tableLines.filter((r) => r.length === width);
    // header = a row of the same width just before the numeric rows that has no numbers
    const headerIdx = lines.findIndex((l) => {
      const c = splitCells(l);
      return c.length === width && c.every((x) => !isNumberLike(x));
    });
    table = { headers: headerIdx >= 0 ? splitCells(lines[headerIdx]!) : Array.from({ length: width }, (_, i) => `Column ${i + 1}`), rows };
  }

  const checkTokens = [...new Set((raw.match(/[-−]?\$?\d[\d,]*\.?\d*%?|[<>≤≥±×÷√π]/g) ?? []))].slice(0, 60);
  const warnings: string[] = [];
  if (!questionText) warnings.push("No question sentence detected — enter the question text manually.");
  if (options.length && options.length !== 4) warnings.push(`Found ${options.length} answer options; SAT multiple-choice questions usually have 4.`);
  if (!table) warnings.push("No table detected — rebuild the table or chart manually in the data editor.");
  if (/[|]{2,}|[~_]{3,}/.test(raw)) warnings.push("The OCR text contains table-border artifacts; check every value.");
  warnings.push("Verify every number, unit, scientific name and symbol against the original image.");
  return { passage, questionText, options: options.slice(0, 6), table, checkTokens, warnings };
}

function splitCells(line: string): string[] {
  const byGap = line.trim().split(/\s{2,}|\t|\s\|\s|\|/).map((c) => c.trim()).filter(Boolean);
  return byGap;
}

export function isNumberLike(s: string): boolean {
  return /^[-−]?\$?\d[\d,]*(\.\d+)?%?$/.test(s.trim());
}

export function toNumber(s: string): number | null {
  if (!isNumberLike(s)) return null;
  const n = Number(s.replace(/[−]/g, "-").replace(/[$,%]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function mostCommon(xs: number[]): number {
  const c = new Map<number, number>();
  for (const x of xs) c.set(x, (c.get(x) ?? 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]![0];
}
