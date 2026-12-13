import type { ReactNode } from "react";
import type { Accent } from "@/components/gamify/Icon";

/** Mark colours chosen to read on the deep-indigo band in both themes. */
const MARK: Record<Accent, string> = {
  indigo: "#A5B4FC", violet: "#C4B5FD", cyan: "#22D3EE", pink: "#F472B6", lime: "#A3E635", yellow: "#FBBF24",
};
const SUPPORT = ["#22D3EE", "#F472B6", "#A3E635", "#FBBF24", "#C4B5FD"];

/** A small plotted series: the product's signature, drawn from its own subject. */
function PlotMarks({ accent }: { accent: Accent }) {
  const pts: [number, number][] = [[6, 40], [30, 30], [54, 34], [78, 18], [102, 12], [126, 4]];
  return (
    <svg viewBox="0 0 132 48" className="pointer-events-none h-10 w-28 shrink-0" aria-hidden focusable="false">
      {([[18, 0], [42, 1], [66, 2], [90, 3]] as const).map(([x, c], k) => <rect key={k} x={x - 4} y={44 - (k + 1) * 6} width="8" height={(k + 1) * 6 + 4} rx="2" fill={SUPPORT[c]} opacity="0.5" />)}
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={MARK[accent]} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map(([x, y], k) => <circle key={k} cx={x} cy={y} r={k === pts.length - 1 ? 4.5 : 3} fill={k === pts.length - 1 ? MARK[accent] : "#221C63"} stroke={MARK[accent]} strokeWidth="2" />)}
    </svg>
  );
}

/**
 * Compact page header for the student app: a deep-indigo graph-paper strip with the section's
 * colour. Title and one short line on the left; actions or stats on the right (`aside`);
 * anything longer goes in `children`, below. Accents: Dashboard indigo, Learn cyan, Adaptive pink,
 * Review yellow, Account lime, Skills check violet.
 */
export function PageBand({ title, lead, accent = "indigo", aside, children, titleId, leading }: {
  title: ReactNode; lead?: ReactNode; accent?: Accent; aside?: ReactNode; children?: ReactNode; titleId?: string;
  /** Optional element before the title, e.g. an avatar. */ leading?: ReactNode;
}) {
  return (
    <section className="band relative overflow-hidden px-4 py-4 sm:px-6 sm:py-5" aria-labelledby={titleId}>
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: MARK[accent] }} />
      <div className="relative flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-[22rem] items-center gap-3.5">
          {leading}
          <div className="min-w-0">
            <h1 id={titleId} className="font-display text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">{title}</h1>
            {lead ? <p className="mt-0.5 max-w-[68ch] text-sm leading-snug text-[var(--band-muted)]">{lead}</p> : null}
          </div>
        </div>
        {aside ? <div className="flex flex-wrap items-center gap-2">{aside}</div> : <div className="hidden md:block"><PlotMarks accent={accent} /></div>}
      </div>
      {children ? <div className="relative mt-4">{children}</div> : null}
    </section>
  );
}

/** A stat that sits on the band. */
export function BandStat({ label, value, hint, color }: { label: string; value: ReactNode; hint?: ReactNode; color: Accent }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-xl bg-white/[0.08] px-3 py-1.5 ring-1 ring-white/10" title={typeof hint === "string" ? hint : undefined}>
      <span className="h-7 w-1 shrink-0 rounded-full" style={{ background: MARK[color] }} aria-hidden />
      <div className="min-w-0">
        <dt className="text-[11px] font-medium leading-tight text-[var(--band-muted)]">{label}</dt>
        <dd className="font-display text-base font-bold leading-tight tabular">{value}</dd>
      </div>
      {hint ? <dd className="sr-only">{hint}</dd> : null}
    </div>
  );
}
