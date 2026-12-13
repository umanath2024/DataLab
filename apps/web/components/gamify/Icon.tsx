import type { ReactNode } from "react";

const P: Record<string, ReactNode> = {
  table: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M9 4v16" /></>,
  claim: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1M9 13l2 2 4-4" /></>,
  bars: <><path d="M5 20V10M12 20V4M19 20v-7" /></>,
  line: <><path d="M3 18l5-6 4 3 8-10" /><path d="M3 21h18" /></>,
  dots: <><circle cx="6" cy="17" r="1.6" /><circle cx="10" cy="12" r="1.6" /><circle cx="15" cy="14" r="1.6" /><circle cx="18" cy="7" r="1.6" /></>,
  percent: <><path d="M19 5L5 19" /><circle cx="7" cy="7" r="2.2" /><circle cx="17" cy="17" r="2.2" /></>,
  flask: <><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3" /><path d="M7.5 15h9" /></>,
  book: <><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 21V5M9 8h6" /></>,
  shield: <><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z" /><path d="M12 8v5M12 16v.5" /></>,
  footprint: <><path d="M7 14c-2 0-3-1.5-3-3.5S5.2 6 7 6s3 2 3 4.500S9 14 7 14zM8 17h-2.5" /><path d="M16 18c-2 0-3-1.5-3-3.500S14.2 10 16 10s3 2 3 4.500S18 18 16 18z" /></>,
  magnifier: <><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></>,
  chart: <><path d="M4 20V4M4 20h16" /><path d="M8 15l4-4 3 3 5-6" /></>,
  scale: <><path d="M12 4v16M6 20h12M5 7h14" /><path d="M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z" /></>,
  target: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r=".8" /></>,
  flame: <><path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .2 1.5 1 2 2 2-.5-3 0-5 1-8z" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4M8 15l2.5 2.500L16 13" /></>,
  bolt: <><path d="M13 2L5 14h6l-1 8 8-12h-6z" /></>,
  star: <><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.100L12 17l-5.4 2.9 1-6.100L3.2 9.500l6.1-.9z" /></>,
  play: <><path d="M8 5v14l11-7z" /></>,
  check: <><path d="M5 12.500l4.5 4.500L19 7.5" /></>,
  x: <><path d="M6 6l12 12M18 6L6 18" /></>,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.900l1.4 1.400M17.7 17.700l1.4 1.400M2 12h2M20 12h2M4.9 19.100l1.4-1.400M17.7 6.300l1.4-1.4" /></>,
  moon: <><path d="M20 14.500A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.500z" /></>,
  trend: <><path d="M3 17l6-6 4 4 8-8M15 7h6v6" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
};

export type IconName = keyof typeof P;

export function Icon({ name, className = "h-5 w-5", strokeWidth = 1.8 }: { name: string; className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
      {P[name] ?? P.star}
    </svg>
  );
}

export type Accent = "indigo" | "violet" | "cyan" | "pink" | "lime" | "yellow";

/** Static class lookup so Tailwind can see every class name at build time. */
export const ACCENT: Record<Accent, { fill: string; ink: string; tint: string; text: string; ring: string; border: string }> = {
  indigo: { fill: "bg-indigo", ink: "text-indigo-ink", tint: "bg-indigo-tint", text: "text-white", ring: "var(--indigo)", border: "border-indigo" },
  violet: { fill: "bg-violet", ink: "text-violet-ink", tint: "bg-violet-tint", text: "text-white", ring: "var(--violet)", border: "border-violet" },
  cyan: { fill: "bg-cyan", ink: "text-cyan-ink", tint: "bg-cyan-tint", text: "text-brand-ink", ring: "var(--cyan)", border: "border-cyan" },
  pink: { fill: "bg-pink", ink: "text-pink-ink", tint: "bg-pink-tint", text: "text-brand-ink", ring: "var(--pink)", border: "border-pink" },
  lime: { fill: "bg-lime", ink: "text-lime-ink", tint: "bg-lime-tint", text: "text-brand-ink", ring: "var(--lime)", border: "border-lime" },
  yellow: { fill: "bg-yellow", ink: "text-yellow-ink", tint: "bg-yellow-tint", text: "text-brand-ink", ring: "var(--yellow)", border: "border-yellow" },
};

export const TOPIC_STYLE: Record<string, { icon: IconName; accent: Accent }> = {
  "table-statements": { icon: "table", accent: "indigo" },
  "table-claims": { icon: "claim", accent: "violet" },
  "bar-graphs": { icon: "bars", accent: "cyan" },
  "line-graphs": { icon: "line", accent: "pink" },
  scatterplots: { icon: "dots", accent: "lime" },
  percentages: { icon: "percent", accent: "yellow" },
  hypotheses: { icon: "flask", accent: "violet" },
  "text-and-data": { icon: "book", accent: "cyan" },
  "data-traps": { icon: "shield", accent: "pink" },
};
