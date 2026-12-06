"use client";
import { useMemo, useState } from "react";
import { MathText } from "@/components/ui/MathText";

/** Passage with sentence-level highlighting so students can mark evidence. */
export function EvidenceHighlighter({ text, onHighlight, resetSignal }: { text: string; onHighlight?: () => void; resetSignal?: number }) {
  const sentences = useMemo(() => text.match(/[^.!?]+[.!?]+["”)]*\s*|[^.!?]+$/g) ?? [text], [text]);
  const [marked, setMarked] = useState<Set<number>>(new Set());
  const [last, setLast] = useState(resetSignal);
  if (last !== resetSignal) { setLast(resetSignal); setMarked(new Set()); }
  return (
    <div>
      <p className="text-[15px] leading-7">
        {sentences.map((s, i) => (
          <span
            key={i}
            role="button"
            tabIndex={0}
            aria-pressed={marked.has(i)}
            onClick={() => toggle(i)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(i); } }}
            className={`cursor-pointer rounded px-0.5 transition ${marked.has(i) ? "bg-hl underline decoration-hl-border decoration-2 underline-offset-4" : "hover:bg-surface-alt"}`}
          >
            <MathText text={s} />
          </span>
        ))}
      </p>
      <p className="mt-2 text-xs text-muted">Tap a sentence to mark it as evidence{marked.size ? ` · ${marked.size} marked` : ""}.</p>
    </div>
  );

  function toggle(i: number) {
    onHighlight?.();
    setMarked((m) => {
      const n = new Set(m);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  }
}
