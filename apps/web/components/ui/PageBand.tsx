import type { ReactNode } from "react";
import type { Accent } from "@/components/gamify/Icon";

/** Mark colours chosen to read on the deep-indigo band in both themes. */
const MARK: Record<Accent, string> = {
  indigo: "#A5B4FC", violet: "#C4B5FD", cyan: "#22D3EE", pink: "#F472B6", lime: "#A3E635", yellow: "#FBBF24",
};
const SUPPORT = ["#22D3EE", "#F472B6", "#A3E635", "#FBBF24", "#C4B5FD"];

/** A small plotted series in the band's corner: the product's signature, drawn from its own subject. */
function PlotMarks({ accent }: { accent: Accent }) {
  const pts: [number, number][] = [[30, 128], [85, 104], [140, 112], [195, 74], [250, 58], [305, 26]];
  const others = SUPPORT.filter((c) => c !== MARK[accent]);
  return (
    <svg viewBox="0 0 340 160" className="pointer-events-none absolute -right-2 top-2 h-28 w-[min(46%,320px)] opacity-25 md:h-36 md:opacity-90" aria-hidden focusable="false" preserveAspectRatio="xMaxYMin meet">
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={MARK[accent]} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map(([x, y], k) => <circle key={k} cx={x} cy={y} r={k === pts.length - 1 ? 8 : 5.5} fill={k === pts.length - 1 ? MARK[accent] : "#221C63"} stroke={MARK[accent]} strokeWidth="3" />)}
      {[[60, 146, 0], [120, 140, 1], [175, 132, 2], [230, 120, 3]].map(([x, y, c], k) => <rect key={k} x={x! - 7} y={y} width="14" height={160 - y!} rx="3" fill={others[c! % others.length]} opacity="0.55" />)}
    </svg>
  );
}

/**
 * Page header for the student app: deep-indigo graph paper with a plotted series in the
 * section's colour. Each section owns one accent (Dashboard indigo, Learn cyan, Adaptive pink,
 * Review yellow, Account lime, Skills check violet).
 */
export function PageBand({ title, lead, accent = "indigo", children, titleId, compact = false }: {
  title: ReactNode; lead?: ReactNode; accent?: Accent; children?: ReactNode; titleId?: string; compact?: boolean;
}) {
  return (
    <section className={`band relative overflow-hidden ${compact ? "px-5 py-5 sm:px-7" : "px-5 py-7 sm:px-8 sm:py-9"}`} aria-labelledby={titleId}>
      <PlotMarks accent={accent} />
      <div className="relative max-w-2xl md:pr-[min(30%,300px)] lg:pr-0 lg:max-w-[calc(100%-340px)]">
        <h1 id={titleId} className={`font-display font-extrabold leading-[1.05] tracking-tight ${compact ? "text-2xl sm:text-3xl" : "text-3xl sm:text-[2.6rem]"}`}>{title}</h1>
        {lead ? <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-[var(--band-muted)]">{lead}</p> : null}
      </div>
      {children ? <div className="relative mt-5">{children}</div> : null}
    </section>
  );
}

/** A stat that sits on the band. */
export function BandStat({ label, value, hint, color }: { label: string; value: ReactNode; hint?: ReactNode; color: Accent }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl bg-white/[0.08] px-3.5 py-2.5 ring-1 ring-white/10">
      <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: MARK[color] }} aria-hidden />
      <div className="min-w-0">
        <dt className="text-xs font-medium text-[var(--band-muted)]">{label}</dt>
        <dd className="font-display text-xl font-bold leading-tight tabular">{value}</dd>
        {hint ? <dd className="truncate text-xs text-[var(--band-muted)]">{hint}</dd> : null}
      </div>
    </div>
  );
}
