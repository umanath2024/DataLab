import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { palette, accents, seriesColors } from "../../packages/design-system/src/index";

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const css = readFileSync(join(__dirname, "../../apps/web/app/globals.css"), "utf8");
const block = (sel: string) => {
  const i = css.indexOf(sel);
  const body = css.slice(css.indexOf("{", i) + 1, css.indexOf("\n}", i));
  return Object.fromEntries([...body.matchAll(/--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2].toUpperCase()]));
};
const themes = { light: block(":root {"), dark: block(':root[data-theme="dark"]') } as const;
const camel = (k: string) => k.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

describe.each(["light", "dark"] as const)("%s theme", (mode) => {
  const p = palette[mode], t = themes[mode], a = accents[mode];

  it("globals.css mirrors the design-system palette (no drift)", () => {
    const map: Record<string, string> = { bg: p.bg, surface: p.surface, "surface-alt": p.surfaceAlt, border: p.border, text: p.text, muted: p.textMuted, primary: p.primary, "primary-text": p.primaryText, highlight: p.highlight, "highlight-border": p.highlightBorder, success: p.success, "success-bg": p.successBg, danger: p.danger, "danger-bg": p.dangerBg };
    for (const [k, v] of Object.entries(map)) expect(t[k], k).toBe(v.toUpperCase());
    for (const [name, c] of Object.entries(a)) {
      expect(t[name], name).toBe(c.fill.toUpperCase());
      expect(t[`${name}-ink`], `${name}-ink`).toBe(c.ink.toUpperCase());
      expect(t[`${name}-tint`], `${name}-tint`).toBe(c.tint.toUpperCase());
    }
    seriesColors[mode].forEach((c, i) => expect(t[`s${i}`], `s${i}`).toBe(c.toUpperCase()));
    void camel;
  });

  it("body text and muted text meet AA (4.5:1) on every surface", () => {
    for (const bg of [p.bg, p.surface, p.surfaceAlt]) {
      expect(ratio(p.text, bg)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(p.textMuted, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("primary button text, success and danger text meet AA", () => {
    expect(ratio(p.primaryText, p.primary)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(p.primary, p.surface)).toBeGreaterThanOrEqual(4.5); // primary used as text/link
    expect(ratio(p.success, p.successBg)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(p.success, p.surface)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(p.danger, p.dangerBg)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(p.danger, p.surface)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(p.text, p.highlight)).toBeGreaterThanOrEqual(4.5);
  });

  it("accent ink text is AA on its own tint and on the surface", () => {
    for (const [name, c] of Object.entries(a)) {
      expect(ratio(c.ink, c.tint), `${name} on tint`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(c.ink, p.surface), `${name} on surface`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("accent fills and chart series are >= 3:1 non-text contrast on the surface (series) / icons on fills readable", () => {
    for (const c of seriesColors[mode]) expect(ratio(c, p.surface), c).toBeGreaterThanOrEqual(3);
    for (const [name, c] of Object.entries(a)) {
      // Accent fills only ever carry icon glyphs (graphics need 3:1); text sits on tints.
      const best = Math.max(ratio("#FFFFFF", c.fill), ratio(mode === "light" ? "#111827" : "#0F172A", c.fill));
      expect(best, `${name} fill icon contrast`).toBeGreaterThanOrEqual(3);
    }
  });

  it("focus ring (primary) is >= 3:1 against the page background", () => {
    expect(ratio(p.primary, p.bg)).toBeGreaterThanOrEqual(3);
    expect(ratio(p.highlightBorder, p.surface)).toBeGreaterThanOrEqual(3);
  });
});
