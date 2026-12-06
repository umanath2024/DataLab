/**
 * SAT DataLab design tokens — shared by web (Tailwind config + CSS vars) and
 * mobile (StyleSheet). Palette chosen for WCAG AA contrast on both themes.
 *
 * Identity: deep "ink" navy + a lab-teal accent, with a warm amber used only
 * for highlights/evidence. The logo is a 3-bar chart inside a rounded flask.
 */

export const brand = {
  name: "SAT DataLab",
  ink: "#0F1B3D",
  teal: "#0E9384",
  tealBright: "#2DD4BF",
  amber: "#F59E0B",
} as const;

export const palette = {
  light: {
    bg: "#F7F8FB",
    surface: "#FFFFFF",
    surfaceAlt: "#EEF1F6",
    border: "#D9DEE7",
    text: "#0F1B3D",
    textMuted: "#4A5878",
    primary: "#0E7C70",
    primaryText: "#FFFFFF",
    highlight: "#FEF3C7",
    highlightBorder: "#D97706",
    success: "#047857",
    successBg: "#D1FAE5",
    danger: "#B42318",
    dangerBg: "#FEE4E2",
    simulated: "#7C3AED",
    simulatedBg: "#EDE9FE",
  },
  dark: {
    bg: "#0B1222",
    surface: "#121B30",
    surfaceAlt: "#1A2540",
    border: "#2A3756",
    text: "#E8ECF5",
    textMuted: "#A3AECA",
    primary: "#2DD4BF",
    primaryText: "#062A26",
    highlight: "#3B2F0B",
    highlightBorder: "#F59E0B",
    success: "#34D399",
    successBg: "#063A2A",
    danger: "#F97066",
    dangerBg: "#3D1110",
    simulated: "#A78BFA",
    simulatedBg: "#2A1E4D",
  },
} as const;

/**
 * Categorical series colors (colorblind-safe ordering, Okabe–Ito-derived),
 * distinguishable for deuteranopia/protanopia. Charts also vary marker shape
 * and dash so color is never the only channel.
 */
export const seriesColors = {
  light: ["#0E7C70", "#C2410C", "#6D28D9", "#0369A1", "#A16207", "#BE185D"],
  dark: ["#2DD4BF", "#FB923C", "#A78BFA", "#38BDF8", "#FACC15", "#F472B6"],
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
