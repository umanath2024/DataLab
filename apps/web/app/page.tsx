import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { TOPICS, TAGLINE } from "@satdl/shared";

export default function Landing() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/login" className="btn-ghost">Log in</Link>
          <Link href="/signup" className="btn-primary hidden sm:inline-flex">Start free</Link>
        </nav>
      </header>

      <main id="main" className="mx-auto max-w-6xl px-4 sm:px-6">
        <section className="grid items-center gap-10 py-10 lg:grid-cols-2 lg:py-20">
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-primary">SAT Problem-Solving & Data Analysis</p>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">{TAGLINE.split(". ").map((t, i) => <span key={i} className="block">{t.replace(/\.$/, "")}.</span>)}</h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              Don&apos;t just pick A, B, C or D. Sort the table, inspect the points, test a what-if, and see exactly how the evidence supports the answer.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/signup" className="btn-primary px-6 text-base">Create a free account</Link>
              <Link href="/login" className="btn-ghost px-6 text-base">I already have an account</Link>
            </div>
            <p className="mt-3 text-xs text-muted">Free to start · Works on web, iPhone and Android with one account</p>
          </div>
          <HeroIllustration />
        </section>

        <section className="pb-16">
          <h2 className="mb-4 text-xl font-bold">Nine skills. One way of thinking.</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TOPICS.map((t, i) => (
              <li key={t.slug} className="card flex items-start gap-3 p-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-surface-alt text-sm font-bold text-primary tabular">{i + 1}</span>
                <div>
                  <p className="font-semibold">{t.name}</p>
                  <p className="text-sm text-muted">{t.skills.map((s) => s[1]).join(" · ")}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="mb-20 grid gap-4 sm:grid-cols-5">
          {["Understand", "Explore", "Analyze", "Answer", "Learn"].map((s, i) => (
            <div key={s} className="card p-4">
              <p className="text-xs font-bold text-primary tabular">STEP {i + 1}</p>
              <p className="mt-1 font-semibold">{s}</p>
              <p className="mt-1 text-sm text-muted">{[
                "Read the passage and the question carefully.",
                "Sort, filter, inspect and toggle the data.",
                "Compare values and test hypotheses safely.",
                "Commit to an answer — hints are optional.",
                "See the evidence and why each choice is right or wrong.",
              ][i]}</p>
            </div>
          ))}
        </section>
      </main>
      <footer className="border-t border-line py-6 text-center text-xs text-muted">
        © {new Date().getFullYear()} SAT DataLab. SAT® is a trademark registered by the College Board, which is not affiliated with, and does not endorse, this product.
      </footer>
    </div>
  );
}

function HeroIllustration() {
  const bars = [42, 68, 55, 81, 63];
  return (
    <div className="card relative overflow-hidden p-5 shadow-xl" aria-hidden>
      <div className="mb-3 flex items-center justify-between text-xs text-muted">
        <span className="font-semibold text-ink">Leaf-spot trial results</span>
        <span className="chip">Sorted ▼ · 2 highlighted</span>
      </div>
      <svg viewBox="0 0 320 170" className="w-full">
        {[0, 1, 2, 3].map((i) => <line key={i} x1="30" x2="310" y1={20 + i * 40} y2={20 + i * 40} stroke="var(--border)" strokeDasharray="3 4" />)}
        {bars.map((b, i) => (
          <rect key={i} x={45 + i * 54} y={140 - b * 1.4} width="34" height={b * 1.4} rx="4" fill={i === 3 ? "var(--highlight-border)" : "var(--s0)"} opacity={i === 1 ? 0.45 : 1} />
        ))}
        <line x1="40" y1="118" x2="300" y2="34" stroke="var(--highlight-border)" strokeWidth="2" strokeDasharray="7 5" />
        <line x1="30" x2="310" y1="140" y2="140" stroke="var(--muted)" />
      </svg>
      <div className="mt-3 flex items-center gap-3 rounded-xl border border-sim bg-sim-bg px-3 py-2 text-xs text-sim">
        <span className="font-semibold">What if prices rise 8%?</span>
        <span className="h-1.5 flex-1 rounded bg-sim/30"><span className="block h-1.5 w-3/5 rounded bg-sim" /></span>
        <span className="tabular">×1.08</span>
      </div>
      <div className="mt-3 rounded-xl border-2 border-ok bg-ok-bg px-3 py-2 text-sm text-ok"><strong>✓ Correct.</strong> Crimson: 18 of 150 plants = 12% &lt; 15%.</div>
    </div>
  );
}
