"use client";
import { useEffect, useState } from "react";

type Mode = "light" | "dark";

function read(): Mode {
  try {
    const saved = localStorage.getItem("satdl-theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {}
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeToggle() {
  const [mode, setMode] = useState<Mode | null>(null);
  useEffect(() => setMode(read()), []);
  if (!mode) return <span className="inline-block h-11 w-11" />;
  const next = mode === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      className="btn-ghost w-11 px-0"
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      onClick={() => {
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem("satdl-theme", next); } catch {}
        setMode(next);
      }}
    >
      {mode === "dark" ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
      )}
    </button>
  );
}

/** Inline script that applies the saved theme before paint (avoids a flash). */
export const themeInitScript = `try{var t=localStorage.getItem('satdl-theme');if(!t){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){}`;
