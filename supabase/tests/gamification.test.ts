import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Runs the real gamification migration against an in-process Postgres with a
// minimal stand-in for the tables and auth helpers it reads.
const STUB = `
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create type public.question_status as enum ('draft','published','archived');
create type public.access_tier as enum ('free','premium');
create type public.question_type as enum ('mcq');
create table public.topics(id uuid primary key default gen_random_uuid(), slug text, name text, sort_order int default 0);
create table public.skills(id uuid primary key default gen_random_uuid(), topic_id uuid, name text);
create table public.questions(id uuid primary key default gen_random_uuid(), slug text, title text, topic_id uuid, skill_id uuid,
  difficulty smallint, question_type public.question_type default 'mcq', access_tier public.access_tier default 'free',
  status public.question_status default 'published', published_at timestamptz default '2020-01-01');
create table public.student_attempts(id uuid primary key default gen_random_uuid(), user_id uuid, question_id uuid,
  is_correct boolean, time_spent_ms int default 0, created_at timestamptz default now());
create table public.student_progress(user_id uuid, question_id uuid, completed boolean default false, primary key(user_id, question_id));
create function public._require_auth() returns uuid language plpgsql stable as $$
begin if auth.uid() is null then raise exception 'Not authenticated'; end if; return auth.uid(); end $$;
create role authenticated; create role anon;
`;
const U = "00000000-0000-0000-0000-0000000000a1";
let db: PGlite;
const q = async (sql: string) => (await db.query(sql)).rows as any[];
const as = (uid: string | null) => db.exec(`select set_config('test.uid', '${uid ?? ""}', false)`);
const gam = async (tz = "UTC") => (await q(`select public.get_gamification('${tz}') g`))[0].g;

describe("review queue SQL", () => {
  it("schedules misses after 4h and corrects on a growing ladder", async () => {
    const db2 = new PGlite();
    await db2.exec(STUB);
    await db2.exec(readFileSync(join(__dirname, "../migrations/20261212000008_review_queue.sql"), "utf8"));
    await db2.exec(`alter table public.student_progress add column attempts_count int default 1, add column correct_count int default 0, add column last_is_correct boolean, add column last_attempt_at timestamptz`);
    await db2.exec(`insert into auth.users values ('${U}'); insert into public.topics(slug,name) values ('t','T');
      insert into public.skills(topic_id,name) select id,'S' from public.topics;`);
    const mk = async (slug: string) => db2.exec(`insert into public.questions(slug,title,topic_id,skill_id,difficulty) select '${slug}','${slug}',t.id,s.id,1 from public.topics t, public.skills s`);
    for (const s of ["miss-old", "miss-new", "ok1-old", "ok1-new", "ok3-old"]) await mk(s);
    const prog = (slug: string, ok: boolean, c: number, ago: string) => db2.exec(`insert into public.student_progress(user_id,question_id,completed,last_is_correct,correct_count,last_attempt_at)
      select '${U}', id, ${ok}, ${ok}, ${c}, now() - interval '${ago}' from public.questions where slug='${slug}'`);
    await prog("miss-old", false, 0, "5 hours"); await prog("miss-new", false, 0, "1 hour");
    await prog("ok1-old", true, 1, "4 days"); await prog("ok1-new", true, 1, "1 day"); await prog("ok3-old", true, 3, "10 days");
    await db2.exec(`select set_config('test.uid','${U}',false)`);
    const r = (await db2.query(`select public.get_review_queue() q`)).rows[0] as any;
    expect(r.q.items.map((i: any) => i.slug)).toEqual(["miss-old", "ok1-old"]); // misses first, then refreshers
    expect(r.q.items[0].reason).toBe("missed");
    expect(r.q.dueCount).toBe(2);
    expect(r.q.missedCount).toBe(2);
    expect(r.q.nextDueAt).not.toBeNull();
  });
});

describe("gamification SQL", () => {
  let easy: string, hard: string;
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(STUB);
    await db.exec(readFileSync(join(__dirname, "../migrations/20261212000007_gamification.sql"), "utf8"));
    await db.exec(`insert into auth.users values ('${U}')`);
    await db.exec(`insert into public.topics(slug,name) values ('t1','Topic 1')`);
    await db.exec(`insert into public.skills(topic_id,name) select id,'S' from public.topics`);
    for (let i = 0; i < 6; i++)
      await db.exec(`insert into public.questions(slug,title,topic_id,skill_id,difficulty)
        select 'q${i}','Q${i}',t.id,s.id,${i < 3 ? 1 : 3} from public.topics t, public.skills s`);
    easy = (await q(`select id from public.questions where slug='q0'`))[0].id;
    hard = (await q(`select id from public.questions where slug='q5'`))[0].id;
  });

  it("requires authentication", async () => {
    await as(null);
    await expect(q(`select public.get_gamification('UTC')`)).rejects.toThrow(/Not authenticated/);
  });

  it("starts at zero", async () => {
    await as(U);
    const g = await gam();
    expect(g.xp).toBe(0);
    expect(g.streak.current).toBe(0);
    expect(g.week).toHaveLength(7);
  });

  it("awards XP once per question, no matter how often it is resubmitted", async () => {
    await as(U);
    const add = (id: string, ok: boolean, ago = 0) =>
      db.exec(`insert into public.student_attempts(user_id,question_id,is_correct,created_at)
               values ('${U}','${id}',${ok}, now() - interval '${ago} days' + interval '1 minute' * (select count(*) from public.student_attempts))`);
    await add(easy, false);
    expect((await gam()).xpBreakdown).toMatchObject({ tries: 2, correct: 0 }); // first try only
    await add(easy, true);
    expect((await gam()).xpBreakdown).toMatchObject({ tries: 2, correct: 8 }); // first correct
    for (let i = 0; i < 5; i++) await add(easy, true); // spam resubmits
    const g = await gam();
    expect(g.xpBreakdown.correct).toBe(8);
    expect(g.xpBreakdown.tries).toBe(2);
    await add(hard, true);
    expect((await gam()).xpBreakdown.correct).toBe(8 + 20);
  });

  it("builds streaks from consecutive days and tracks the best run", async () => {
    await as(U);
    await db.exec(`delete from public.student_attempts`);
    for (const ago of [0, 1, 2, 5, 6, 7, 8, 9])
      await db.exec(`insert into public.student_attempts(user_id,question_id,is_correct,created_at)
        values ('${U}','${easy}',true, date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' - interval '${ago} days' + interval '12 hours')`);
    const g = await gam("UTC");
    expect(g.streak.current).toBe(3);
    expect(g.streak.best).toBe(5);
    expect(g.streak.activeToday).toBe(true);
  });

  it("keeps a streak alive until the end of the next day", async () => {
    await as(U);
    await db.exec(`delete from public.student_attempts`);
    for (const ago of [1, 2])
      await db.exec(`insert into public.student_attempts(user_id,question_id,is_correct,created_at)
        values ('${U}','${easy}',true, date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' - interval '${ago} days' + interval '12 hours')`);
    const g = await gam("UTC");
    expect(g.streak.current).toBe(2);
    expect(g.streak.activeToday).toBe(false);
  });

  it("grants a bonus for 5+ answers in a day", async () => {
    await as(U);
    await db.exec(`delete from public.student_attempts`);
    for (let i = 0; i < 5; i++)
      await db.exec(`insert into public.student_attempts(user_id,question_id,is_correct) values ('${U}','${easy}',false)`);
    expect((await gam()).xpBreakdown.sessions).toBe(10);
  });

  it("picks a stable daily challenge and credits it once per day", async () => {
    await as(U);
    const a = (await q(`select public.get_daily_challenge('UTC') c`))[0].c;
    const b = (await q(`select public.get_daily_challenge('UTC') c`))[0].c;
    expect(a.slug).toBe(b.slug);
    expect(a.doneToday).toBe(false);
    await db.exec(`delete from public.student_attempts`);
    const id = (await q(`select id from public.questions where slug='${a.slug}'`))[0].id;
    await db.exec(`insert into public.student_attempts(user_id,question_id,is_correct) values ('${U}','${id}',true)`);
    await db.exec(`insert into public.student_attempts(user_id,question_id,is_correct) values ('${U}','${id}',true)`);
    expect((await gam()).xpBreakdown.challenges).toBe(15);
    expect((await q(`select public.get_daily_challenge('UTC') c`))[0].c.doneToday).toBe(true);
  });

  it("ignores unpublished questions and falls back on a bad time zone", async () => {
    await as(U);
    await db.exec(`update public.questions set status='archived' where id='${easy}'`);
    await db.exec(`delete from public.student_attempts`);
    await db.exec(`insert into public.student_attempts(user_id,question_id,is_correct) values ('${U}','${easy}',true)`);
    expect((await gam("Not/AZone")).xp).toBe(0);
  });
});
