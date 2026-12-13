import type { ReactNode } from "react";

/** Circular progress. Value is conveyed by the number in the middle and aria-label, never by colour alone. */
export function ProgressRing({ value, size = 72, stroke = 8, color = "var(--primary)", label, children }: {
  value: number; size?: number; stroke?: number; color?: string; label: string; children?: ReactNode;
}) {
  const pct = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${Math.round(pct)}%`}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-alt)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} style={{ transition: "stroke-dashoffset .6s ease" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children ?? <span className="text-sm font-extrabold tabular">{Math.round(pct)}%</span>}</div>
    </div>
  );
}
