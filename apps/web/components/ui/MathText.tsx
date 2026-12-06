"use client";
import katex from "katex";
import { Fragment, useMemo } from "react";

/**
 * Renders plain text with optional inline math written as \( ... \).
 * ($ is deliberately NOT a delimiter — data questions use dollar amounts.)
 * Text is rendered as React text nodes (escaped); only KaTeX output is HTML,
 * with trust:false so authored content cannot inject links or scripts.
 */
export function MathText({ text, className }: { text: string; className?: string }) {
  const parts = useMemo(() => {
    const out: { math: boolean; value: string }[] = [];
    const re = /\\\((.+?)\\\)/g;
    let last = 0, m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      if (m.index > last) out.push({ math: false, value: text.slice(last, m.index) });
      out.push({ math: true, value: m[1]! });
      last = m.index + m[0].length;
    }
    if (last < text.length) out.push({ math: false, value: text.slice(last) });
    return out;
  }, [text]);
  return (
    <span className={className}>
      {parts.map((p, i) =>
        p.math ? (
          <span key={i} dangerouslySetInnerHTML={{ __html: katex.renderToString(p.value, { throwOnError: false, trust: false, strict: "ignore" }) }} />
        ) : (
          <Fragment key={i}>{p.value}</Fragment>
        ),
      )}
    </span>
  );
}
