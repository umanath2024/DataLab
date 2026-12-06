import { logoMark } from "@satdl/design-system";

/** SAT DataLab mark: a lab flask whose contents are a bar chart. */
export function LogoMark({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox={logoMark.viewBox} className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#0F1B3D" />
      <path d={logoMark.flask} fill="none" stroke="#2DD4BF" strokeWidth="1.8" strokeLinejoin="round" />
      {logoMark.bars.map((b, i) => (
        <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx="0.8" fill={i === 1 ? "#F59E0B" : "#2DD4BF"} />
      ))}
    </svg>
  );
}

export function Logo({ suffix }: { suffix?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark />
      <span className="text-[17px] font-bold tracking-tight text-ink">
        SAT <span className="text-primary">DataLab</span>
        {suffix ? <span className="ml-2 rounded-md bg-brand-amber px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-brand-ink">{suffix}</span> : null}
      </span>
    </span>
  );
}
