/**
 * SAT DataLab design tokens — shared by web (Tailwind config + CSS vars) and
 * mobile (StyleSheet). Palette chosen for WCAG AA contrast on both themes.
 *
 * Identity: neutral surfaces, an indigo primary, and six vivid accents used
 * with intent (progress, mastery, rewards). The logo is a 3-bar chart inside a rounded flask.
 */

export const brand = {
  name: "SAT DataLab",
  ink: "#111827",
  indigo: "#5145E5",
  cyan: "#22D3EE",
  yellow: "#FBBF24",
} as const;

/**
 * Accent hues (the Gen-Z palette). Each is a FILL colour — use it for rings,
 * icon tiles and bars, with `ink` text on top when the fill is light.
 * `*Ink` variants are the same hue darkened/lightened until they reach
 * WCAG AA (4.5:1) as TEXT on the surface of their theme.
 */
export const accents = {
  light: {
    indigo: { fill: "#5145E5", ink: "#4338CA", tint: "#EEF0FF" },
    violet: { fill: "#8B5CF6", ink: "#6D28D9", tint: "#F3EEFF" },
    cyan: { fill: "#06B6D4", ink: "#0E7490", tint: "#E3F8FC" },
    pink: { fill: "#F472B6", ink: "#BE185D", tint: "#FDEBF4" },
    lime: { fill: "#84CC16", ink: "#4D7C0F", tint: "#F0F9DC" },
    yellow: { fill: "#FBBF24", ink: "#92400E", tint: "#FEF4D3" },
  },
  dark: {
    indigo: { fill: "#818CF8", ink: "#A5B4FC", tint: "#1E2250" },
    violet: { fill: "#A78BFA", ink: "#C4B5FD", tint: "#2A1F52" },
    cyan: { fill: "#22D3EE", ink: "#67E8F9", tint: "#0B3441" },
    pink: { fill: "#F472B6", ink: "#F9A8D4", tint: "#46183A" },
    lime: { fill: "#A3E635", ink: "#BEF264", tint: "#273610" },
    yellow: { fill: "#FBBF24", ink: "#FDE68A", tint: "#42310A" },
  },
} as const;
export type AccentName = keyof (typeof accents)["light"];

export const palette = {
  light: {
    bg: "#F8FAFC",
    surface: "#FFFFFF",
    surfaceAlt: "#EEF2F7",
    border: "#D3DAE5",
    text: "#111827",
    textMuted: "#55637A",
    primary: "#5145E5",
    primaryText: "#FFFFFF",
    highlight: "#FDEBF4",
    highlightBorder: "#DB2777",
    success: "#15803D",
    successBg: "#DCFCE7",
    danger: "#BE3A34",
    dangerBg: "#FDECEA",
    simulated: "#6D28D9",
    simulatedBg: "#F3EEFF",
  },
  dark: {
    bg: "#0F172A",
    surface: "#172136",
    surfaceAlt: "#1F2B45",
    border: "#33415F",
    text: "#F1F5F9",
    textMuted: "#A8B3C9",
    primary: "#818CF8",
    primaryText: "#0F172A",
    highlight: "#46183A",
    highlightBorder: "#F472B6",
    success: "#4ADE80",
    successBg: "#10361F",
    danger: "#FB8B83",
    dangerBg: "#3A1716",
    simulated: "#C4B5FD",
    simulatedBg: "#2A1F52",
  },
} as const;

/**
 * Categorical chart series. Every colour reaches >= 3:1 against its theme's
 * surface (WCAG 1.4.11 non-text contrast). Charts also vary marker shape and
 * dash so colour is never the only channel.
 */
export const seriesColors = {
  light: ["#5145E5", "#DB2777", "#0891B2", "#D97706", "#8B5CF6", "#65A30D"],
  dark: ["#818CF8", "#F472B6", "#22D3EE", "#FBBF24", "#A78BFA", "#A3E635"],
} as const;

export const seriesDash = ["", "6 4", "2 3", "8 3 2 3", "1 2", "10 4"] as const;

export const radius = { sm: 6, md: 10, lg: 16, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const font = {
  /** Web uses Inter via next/font; mobile uses the platform system font. */
  sizes: { xs: 12, sm: 14, md: 16, lg: 18, xl: 22, xxl: 28, display: 40 },
  weights: { regular: "400", medium: "500", semibold: "600", bold: "700" },
} as const;

/** Minimum touch target (Apple HIG 44pt, Material 48dp → use 44 floor). */
export const minTouch = 44;

export type ThemeName = keyof typeof palette;
export type Palette = (typeof palette)[ThemeName];

/** SVG path for the logo mark on a 32×32 grid (flask outline + 3 bars). */
export const logoMark = {
  viewBox: "0 0 32 32",
  flask: "M12 3h8v2h-1v7.2l7.6 12.3A3 3 0 0 1 24 29H8a3 3 0 0 1-2.6-4.5L13 12.2V5h-1z",
  bars: [
    { x: 9.5, y: 21, w: 3, h: 5 },
    { x: 14.5, y: 17, w: 3, h: 9 },
    { x: 19.5, y: 19, w: 3, h: 7 },
  ],
} as const;
