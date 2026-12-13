"use client";
import { PageBand, BandStat } from "@/components/ui/PageBand";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { DailyChallenge, Gamification, ReviewQueue } from "@satdl/types";
import { BADGES, DAILY_GOAL, DIFFICULTY_LABELS, MASTERY_LABEL, evaluateBadges, levelFromXp, masteryOf, type BadgeStats } from "@satdl/shared";
import { ACCENT, Icon, TOPIC_STYLE } from "./Icon";
import { ProgressRing } from "./ProgressRing";

export function Avatar({ name }: { name: string | null }) {
  const initials = (name ?? "You").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary text-lg font-extrabold text-on-primary" aria-hidden>{initials}</span>;
}

export function Welcome({ name, g }: { name: string | null; g: Gamification | null }) {
  const lv = g ? levelFromXp(g.xp) : null;
  const goalPct = g ? Math.min(100, (g.todayAttempts / DAILY_GOAL) * 100) : 0;
  return (
    <section className="card anim-rise p-5" aria-labelledby="welcome-h">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <Avatar name={name} />
          <div className="min-w-0">
            <p className="text-sm text-muted">Welcome back</p>
            <h1 id="welcome-h" className="truncate text-2xl font-extrabold tracking-tight sm:text-3xl">{name ?? "Let's explore some data"}</h1>
            {lv ? <p className="mt-0.5 text-sm font-semibold text-indigo-ink">Level {lv.level}</p> : null}
          </div>
        </div>
        {g ? (
          <dl className="flex flex-wrap items-center gap-3">
            <Pill icon="flame" accent="pink" label="Day streak" value={`${g.streak.current}`} hint={g.streak.activeToday ? "Done for today" : g.streak.current ? "Practise today to keep it" : `Best ${g.streak.best}`} />
            <Pill icon="bolt" accent="indigo" label="Total XP" value={g.xp.toLocaleString()} hint={`${lv!.span - lv!.into} to level ${lv!.level + 1}`} />
            <div className="flex items-center gap-3 rounded-2xl bg-surface-alt px-3 py-2">
              <ProgressRing value={goalPct} size={52} stroke={6} color="var(--lime)" label="Daily goal">
                <span className="text-xs font-extrabold tabular">{Math.min(g.todayAttempts, DAILY_GOAL)}/{DAILY_GOAL}</span>
              </ProgressRing>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Daily goal</dt><dd className="text-sm font-semibold">{g.todayAttempts >= DAILY_GOAL ? "Goal reached" : `${DAILY_GOAL - g.todayAttempts} to go`}</dd></div>
            </div>
          </dl>
        ) : null}
      </div>
      {lv ? (
        <div className="mt-4">
          <div className="mb-1 flex justify-between text-xs text-muted"><span>Level {lv.level}</span><span className="tabular">{lv.into} / {lv.span} XP</span></div>
          <div className="h-2.5 overflow-hidden rounded-full bg-surface-alt" role="progressbar" aria-label="Progress to next level" aria-valuenow={lv.pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-indigo transition-[width] duration-700" style={{ width: `${lv.pct}%` }} />
          </div>
        </div>
      ) : null}
    </section>
  );
}

function Pill({ icon, accent, label, value, hint }: { icon: string; accent: keyof typeof ACCENT; label: string; value: string; hint: string }) {
  const a = ACCENT[accent];
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-surface-alt px-3 py-2">
      <span className={`grid h-10 w-10 place-items-center rounded-xl ${a.tint} ${a.ink}`}><Icon name={icon} /></span>
      <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt><dd className="text-lg font-extrabold leading-tight tabular">{value}<span className="block text-xs font-medium text-muted">{hint}</span></dd></div>
    </div>
  );
}

export function ProgressCards({ g, total, accuracy, attempts }: { g: Gamification; total: number; accuracy: number | null; attempts: number }) {
  const solvedPct = total ? (g.completedTotal / total) * 100 : 0;
  const cards = [
    { label: "Questions solved", value: `${g.completedTotal}`, sub: `of ${total}`, pct: solvedPct, color: "var(--indigo)" },
    { label: "Accuracy", value: accuracy === null ? "—" : `${accuracy}%`, sub: `${attempts} attempts`, pct: accuracy ?? 0, color: "var(--cyan)" },
    { label: "Active days", value: `${g.activeDays}`, sub: `best streak ${g.streak.best}`, pct: Math.min(100, (g.activeDays / 14) * 100), color: "var(--pink)" },
    { label: "Skills mastered", value: `${g.topics.filter((t) => t.mastered).length}`, sub: `of ${g.topics.length}`, pct: g.topics.length ? (g.topics.filter((t) => t.mastered).length / g.topics.length) * 100 : 0, color: "var(--lime)" },
  ];
  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Your progress">
      {cards.map((c, i) => (
        <div key={c.label} className="card anim-rise flex items-center gap-3 p-4" style={{ animationDelay: `${i * 50}ms` }}>
          <ProgressRing value={c.pct} size={60} stroke={7} color={c.color} label={c.label}><span className="text-base font-extrabold tabular">{c.value}</span></ProgressRing>
          <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-muted">{c.label}</p><p className="text-sm text-muted">{c.sub}</p></div>
        </div>
      ))}
    </section>
  );
}

export function ContinueLearning({ rec, last }: { rec: { slug: string; title: string; reason: string } | null; last: { slug: string; title: string } | null }) {
  const item = rec ?? last;
  return (
    <section className="flex flex-col justify-between gap-4 rounded-3xl bg-cyan-tint p-5 ring-1 ring-cyan sm:p-6" aria-labelledby="cont-h">
      <div className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-cyan text-brand-ink"><Icon name="play" /></span>
        <div className="min-w-0 flex-1">
          <h2 id="cont-h" className="text-sm font-semibold text-cyan-ink">Continue learning{rec ? `: ${rec.reason}` : ""}</h2>
          <p className="mt-0.5 line-clamp-2 font-display text-xl font-bold leading-snug text-ink">{item ? item.title : "Pick your first topic"}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href={item ? `/q/${item.slug}` : "/learn"} className="btn-primary">{item ? "Resume" : "Start learning"}</Link>
        <Link href="/adaptive" className="btn-ghost">Adaptive practice</Link>
      </div>
    </section>
  );
}

export function DailyChallengeCard({ c }: { c: DailyChallenge | null }) {
  if (!c) return null;
  return (
    <section className={`card anim-rise relative overflow-hidden p-5 ${c.doneToday ? "border-ok" : "border-yellow"}`} aria-labelledby="daily-h">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-yellow text-brand-ink"><Icon name="star" /></span>
        <div className="min-w-0 flex-1">
          <h2 id="daily-h" className="text-xs font-semibold uppercase tracking-wide text-yellow-ink">Challenge of the day</h2>
          <p className="mt-0.5 font-bold leading-snug">{c.title}</p>
          <p className="mt-1 text-sm text-muted">{c.topicName} · {DIFFICULTY_LABELS[c.difficulty]} · ~{c.estMinutes} min</p>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="chip"><Icon name="bolt" className="h-3.5 w-3.5" /> +{c.xpReward} XP</span>
        {c.doneToday
          ? <span className="inline-flex items-center gap-1 text-sm font-semibold text-ok"><Icon name="check" className="h-4 w-4" /> Completed today</span>
          : <Link href={`/q/${c.slug}`} className="btn-primary">{c.triedToday ? "Try again" : "Take the challenge"}</Link>}
      </div>
    </section>
  );
}

export function SkillGrid({ g }: { g: Gamification }) {
  return (
    <section aria-labelledby="skills-h">
      <div className="mb-3 flex items-end justify-between"><h2 id="skills-h" className="text-lg font-bold">Your skills</h2><Link href="/learn" className="text-sm font-semibold text-primary underline">Browse all</Link></div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {g.topics.map((t, i) => {
          const st = TOPIC_STYLE[t.slug] ?? { icon: "star", accent: "indigo" as const };
          const a = ACCENT[st.accent];
          const m = masteryOf(t);
          const pct = t.total ? Math.round((t.completed / t.total) * 100) : 0;
          return (
            <li key={t.slug} className="anim-rise" style={{ animationDelay: `${i * 30}ms` }}>
              <Link href={`/learn?topic=${t.slug}`} className="card flex h-full items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:border-primary">
                <ProgressRing value={pct} size={64} stroke={6} color={a.ring} label={`${t.name} progress`}>
                  <span className={`grid h-9 w-9 place-items-center rounded-full ${a.tint} ${a.ink}`}><Icon name={st.icon} className="h-5 w-5" /></span>
                </ProgressRing>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug">{t.name}</p>
                  <p className="text-sm text-muted tabular">{t.completed}/{t.total} solved · {pct}%</p>
                  <span className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${a.tint} ${a.ink}`}>
                    {m === "mastered" ? <Icon name="check" className="h-3 w-3" /> : null}{MASTERY_LABEL[m]}
                  </span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function WeekActivity({ g }: { g: Gamification }) {
  const max = Math.max(DAILY_GOAL, ...g.week.map((d) => d.attempts));
  return (
    <section className="card p-5" aria-labelledby="week-h">
      <h2 id="week-h" className="mb-3 font-bold">This week</h2>
      <ol className="flex items-end justify-between gap-2" aria-label="Questions answered per day">
        {g.week.map((d) => {
          const label = new Date(`${d.day}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" });
          const h = d.attempts ? Math.max(12, (d.attempts / max) * 72) : 4;
          return (
            <li key={d.day} className="flex flex-1 flex-col items-center gap-1" aria-label={`${label}: ${d.attempts} answered, ${d.correct} correct`}>
              <span className="text-xs font-semibold tabular text-muted">{d.attempts || ""}</span>
              <span className={`w-full max-w-9 rounded-md ${d.attempts ? "bg-indigo" : "bg-surface-alt"}`} style={{ height: h }} />
              <span className={`text-xs ${d.day === g.today ? "font-bold text-ink" : "text-muted"}`}>{label}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function BadgeShelf({ stats }: { stats: BadgeStats }) {
  const list = evaluateBadges(stats);
  const earned = list.filter((b) => b.earned).length;
  return (
    <section className="card p-5" aria-labelledby="badges-h">
      <div className="mb-3 flex items-center justify-between"><h2 id="badges-h" className="font-bold">Badges</h2><span className="chip tabular">{earned}/{BADGES.length}</span></div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        {list.map((b) => {
          const a = ACCENT[b.accent];
          return (
            <li key={b.id} className={`flex flex-col items-center rounded-xl border p-3 text-center ${b.earned ? `${a.border} ${a.tint}` : "border-line"}`}>
              <span className={`relative grid h-11 w-11 place-items-center rounded-full ${b.earned ? `${a.fill} ${a.text}` : "bg-surface-alt text-muted"}`}>
                <Icon name={b.icon} />
                {!b.earned ? <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-surface text-muted ring-1 ring-line"><Icon name="lock" className="h-3 w-3" /></span> : null}
              </span>
              <p className="mt-2 text-xs font-bold leading-tight">{b.name}</p>
              <p className="mt-0.5 text-[11px] leading-tight text-muted">{b.earned ? "Earned" : b.how}</p>
              {!b.earned ? <p className="mt-1 text-[11px] font-semibold tabular text-muted">{b.value}/{b.goal}</p> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const GOAL_KEY = "satdl-weekly-goal";
const GOALS = [15, 30, 50] as const;

/** Weekly goal: questions answered over the last 7 days. The target is a per-device setting (localStorage). */
export function WeeklyGoal({ g }: { g: Gamification }) {
  const [goal, setGoal] = useState<number>(30);
  useEffect(() => { try { const v = Number(localStorage.getItem(GOAL_KEY)); if (GOALS.includes(v as 15)) setGoal(v); } catch { /* ignore */ } }, []);
  const done = g.week.reduce((n, d) => n + d.attempts, 0);
  const pct = Math.min(100, (done / goal) * 100);
  return (
    <section className="card p-5" aria-labelledby="goal-h">
      <div className="flex items-center gap-4">
        <ProgressRing value={pct} size={72} stroke={8} color="var(--lime)" label="Weekly goal"><span className="text-sm font-extrabold tabular">{done}/{goal}</span></ProgressRing>
        <div className="min-w-0">
          <h2 id="goal-h" className="font-bold">Weekly goal</h2>
          <p className="text-sm text-muted">{done >= goal ? "Goal reached. Nice work." : `${goal - done} more questions in the last-7-days window`}</p>
        </div>
      </div>
      <div className="mt-3 flex gap-2" role="radiogroup" aria-label="Weekly goal size">
        {GOALS.map((n) => (
          <button key={n} role="radio" aria-checked={goal === n} onClick={() => { setGoal(n); try { localStorage.setItem(GOAL_KEY, String(n)); } catch { /* ignore */ } }}
            className={`min-h-9 flex-1 rounded-lg border-2 text-sm font-bold ${goal === n ? "border-primary bg-primary text-on-primary" : "border-line hover:border-primary"}`}>{n}</button>
        ))}
      </div>
    </section>
  );
}

export function ReviewQueueCard({ q }: { q: ReviewQueue | null }) {
  if (!q) return null;
  return (
    <section className="card p-5" aria-labelledby="rq-h">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-cyan-tint text-cyan-ink"><Icon name="clock" /></span>
        <div className="min-w-0 flex-1">
          <h2 id="rq-h" className="font-bold">Review queue</h2>
          <p className="text-sm text-muted">{q.dueCount ? `${q.dueCount} due now${q.missedCount ? ` · ${q.missedCount} missed overall` : ""}` : "Nothing due. Come back after your next session."}</p>
        </div>
      </div>
      <Link href="/review-queue" className={`${q.dueCount ? "btn-primary" : "btn-ghost"} mt-3 w-full`}>{q.dueCount ? "Review now" : "Open queue"}</Link>
    </section>
  );
}

/** Dashboard header: the plot band with the student's name, level and today's numbers. */
export function DashboardBand({ name, g }: { name: string | null; g: Gamification | null }) {
  const lv = g ? levelFromXp(g.xp) : null;
  const first = (name ?? "").trim().split(/\s+/)[0];
  return (
    <PageBand titleId="welcome-h" accent="indigo" title={first ? `Welcome back, ${first}` : "Welcome to SAT DataLab"}
      lead={lv ? `Level ${lv.level}. ${lv.span - lv.into} XP to level ${lv.level + 1}.` : "Practise reading tables and graphs the way the SAT asks."}>
      {g && lv ? (
        <>
          <div className="mb-4 max-w-xl">
            <div className="h-2.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-label="Progress to next level" aria-valuenow={lv.pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-[#A3E635] transition-[width] duration-700" style={{ width: `${lv.pct}%` }} />
            </div>
          </div>
          <dl className="grid max-w-3xl grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
            <BandStat color="pink" label="Day streak" value={`${g.streak.current} ${g.streak.current === 1 ? "day" : "days"}`} hint={g.streak.activeToday ? "Done for today" : g.streak.current ? "Practise today to keep it" : `Best: ${g.streak.best}`} />
            <BandStat color="indigo" label="Total XP" value={g.xp.toLocaleString()} />
            <BandStat color="lime" label="Today" value={`${Math.min(g.todayAttempts, DAILY_GOAL)} of ${DAILY_GOAL}`} hint={g.todayAttempts >= DAILY_GOAL ? "Daily goal reached" : `${DAILY_GOAL - g.todayAttempts} more for your daily goal`} />
          </dl>
        </>
      ) : null}
    </PageBand>
  );
}
