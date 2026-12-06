import { describe, expect, it } from "vitest";
import { parseOcrText, toNumber } from "./ocr-parse";

const sample = `A botanist compared the growth of four seedlings under
different light conditions over two weeks.
Seedling    Light (hours)    Growth (mm)
North       8                12.5
South       12               18
East        10               15.2
Which seedling grew the most per hour of light?
A) North
B) South
C) East
D) All grew the same amount`;

describe("OCR draft parser", () => {
  const d = parseOcrText(sample);
  it("finds passage, question and options", () => {
    expect(d.passage).toMatch(/^A botanist compared/);
    expect(d.questionText).toBe("Which seedling grew the most per hour of light?");
    expect(d.options.map((o) => o.label)).toEqual(["A", "B", "C", "D"]);
    expect(d.options[3]!.body).toBe("All grew the same amount");
  });
  it("reconstructs a table with headers", () => {
    expect(d.table!.headers).toEqual(["Seedling", "Light (hours)", "Growth (mm)"]);
    expect(d.table!.rows).toEqual([["North", "8", "12.5"], ["South", "12", "18"], ["East", "10", "15.2"]]);
  });
  it("always asks for human verification of numbers", () => {
    expect(d.checkTokens).toContain("12.5");
    expect(d.warnings.join(" ")).toMatch(/Verify every number/);
  });
  it("warns when nothing is detected", () => {
    const e = parseOcrText("blurry");
    expect(e.table).toBeNull();
    expect(e.warnings.join(" ")).toMatch(/No question sentence/);
  });
  it("parses numeric cell text", () => {
    expect(toNumber("$1,250")).toBe(1250);
    expect(toNumber("45%")).toBe(45);
    expect(toNumber("−3.5")).toBe(-3.5);
    expect(toNumber("abc")).toBeNull();
  });
});
