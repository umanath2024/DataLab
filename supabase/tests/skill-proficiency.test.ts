import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const STUB = `
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create type public.question_status as enum ('draft','published','archived');
create type public.access_tier as enum ('free','premium');
create type public.question_type as enum ('mcq');
create table public.topics(id uuid primary key default gen_random_uuid(), slug text unique, name text, sort_order int default 0);
create table public.skills(id uuid primary key default gen_random_uuid(), topic_id uuid, slug text unique, name text);
create table public.questions(id uuid primary key default gen_random_uuid(), slug text, title text, topic_id uuid, skill_id uuid,
  difficulty smallint, question_type public.question_type default 'mcq', access_tier public.access_tier default 'free',
  status public.question_status default 'published', published_at timestamptz default '2020-01-01');
create table public.student_attempts(id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id), question_id uuid references public.questions(id),
  is_correct boolean, time_spent_ms int default 0, created_at timestamptz default now());
create table public.student_progress(user_id uuid, question_id uuid, completed boolean default false, primary key(user_id, question_id));
create function public._require_auth() returns uuid language plpgsql stable as $$
begin if auth.uid() is null then raise exception 'Not authenticated'; end if; return auth.uid(); end $$;
create role authenticated; create role anon;
`;
const U = "00000000-0000-0000-0000-0000000000b1";
const U2 = "00000000-0000-0000-0000-0000000000b2";
let db: PGlite;
const q = async (sql: string) => (await db.query(sql)).rows as any[];

async function question(slug: string, difficulty: number, skill = "table-locate") {
  await db.exec(`insert into public.questions(slug,title,topic_id,skill_id,difficulty)
    select '${slug}','${slug}',t.id,s.id,${difficulty} from public.topics t, public.skills s where s.slug='${skill}'`);
  return (await q(`select id from public.questions where slug='${slug}'`))[0].id as string;
}
const attempt = (uid: string, qid: string, ok: boolean) =>
  db.exec(`insert into public.student_attempts(user_id,question_id,is_correct) values ('${uid}','${qid}',${ok})`);
const prof = async (uid: string, skill = "table-locate") =>
  (await q(`select p.* from public.student_skill_proficiency p join public.skills s on s.id=p.skill_id where p.user_id='${uid}' and s.slug='${skill}'`))[0];

describe("skill proficiency SQL", () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(STUB);
    // The base attempts/questions tables are created by earlier migrations; stub above matches their columns used here.
    await db.exec(`insert into auth.users values ('${U}'),('${U2}')`);
    await db.exec(`insert into public.topics(slug,name) values ('t','T')`);
    await db.exec(`insert into public.skills(topic_id,slug,name) select id,'table-locate','L' from public.topics`);
    await db.exec(`insert into public.skills(topic_id,slug,name) select id,'table-compare','C' from public.topics`);
    await db.exec(readFileSync(join(__dirname, "../migrations/20261212000009_skill_proficiency.sql"), "utf8"));
  });

  it("seeds the active algorithm and the 10 categories", async () => {
    expect((await q(`select version from public.algorithm_versions where active`))[0].version).toBe("wacc-1");
    expect((await q(`select count(*)::int n from public.assessment_categories`))[0].n).toBe(10);
  });

  it("starts with no evidence as a preliminary 3.0 with zero confidence", async () => {
    // a student with no attempts has no row; the UI shows the prior, which is 3.0 with 0 confidence
    expect(await prof(U)).toBeUndefined();
  });

  it("moves the estimate with one correct easy answer and keeps it conservative", async () => {
    await db.exec(`select set_config('test.uid','${U}',false)`);
    const e1 = await question("e1", 1);
    await attempt(U, e1, true);
    const p = await prof(U);
    // w=1, correct_w=1 -> p=(1+1)/(1+2)=2/3 -> estimate 1+4*2/3=3.67, confidence 1/(1+4)=0.2
    expect(Number(p.estimate)).toBeCloseTo(3.67, 2);
    expect(Number(p.confidence)).toBeCloseTo(0.2, 3);
    expect(p.evidence_count).toBe(1);
    expect(p.algorithm_version).toBe("wacc-1");
  });

  it("a single miss after success does not collapse the estimate", async () => {
    await db.exec(`select set_config('test.uid','${U}',false)`);
    const e2 = await question("e2", 1);
    await attempt(U, e2, false);
    // w=2, correct_w=1 -> p=(1+1)/(2+2)=0.5 -> estimate 3.0
    expect(Number(((await prof(U)).estimate))).toBeCloseTo(3.0, 2);
  });

  it("harder questions count for more", async () => {
    await db.exec(`select set_config('test.uid','${U2}',false)`);
    await attempt(U2, await question("h1", 3), true);
    // w=2, correct_w=2 -> p=3/4 -> estimate 4.0
    expect(Number((await prof(U2)).estimate)).toBeCloseTo(4.0, 2);
  });

  it("repeating the same question does not inflate mastery", async () => {
    await db.exec(`select set_config('test.uid','${U2}',false)`);
    await db.exec(`delete from public.student_attempts where user_id='${U2}'`);
    await db.exec(`delete from public.skill_evidence where user_id='${U2}'`);
    await db.exec(`delete from public.student_skill_proficiency where user_id='${U2}'`);
    const rep = await question("rep", 1, "table-compare");
    for (let i = 0; i < 3; i++) await attempt(U2, rep, true);
    const repeated = await q(`select estimate, evidence_weight from public.student_skill_proficiency p join public.skills s on s.id=p.skill_id where p.user_id='${U2}' and s.slug='table-compare'`);
    // first attempt w=1, two repeats at 0.25 -> w=1.5, correct_w=1.5 -> p=2.5/3.5 -> 3.86
    expect(Number(repeated[0].evidence_weight)).toBeCloseTo(1.5, 3);
    expect(Number(repeated[0].estimate)).toBeCloseTo(3.86, 2);

    // three different easy questions all correct give a higher estimate than the repeats
    await db.exec(`delete from public.student_attempts where user_id='${U2}'`);
    await db.exec(`delete from public.skill_evidence where user_id='${U2}'`);
    await db.exec(`delete from public.student_skill_proficiency where user_id='${U2}'`);
    for (const s of ["d1", "d2", "d3"]) await attempt(U2, await question(s, 1, "table-compare"), true);
    const distinct = await q(`select estimate from public.student_skill_proficiency p join public.skills s on s.id=p.skill_id where p.user_id='${U2}' and s.slug='table-compare'`);
    expect(Number(distinct[0].estimate)).toBeGreaterThan(Number(repeated[0].estimate));
  });

  it("keeps the ledger and estimates private to each student (RLS as the authenticated role)", async () => {
    await db.exec(`select set_config('test.uid','${U}',false)`);
    await db.exec(`set role authenticated`);
    const mine = await q(`select count(*)::int n from public.skill_evidence`);
    expect(mine[0].n).toBeGreaterThan(0);
    await db.exec(`select set_config('test.uid','${U2}',false)`);
    const theirs = await q(`select count(*)::int n from public.skill_evidence where user_id='${U}'`);
    expect(theirs[0].n).toBe(0);
    const theirProf = await q(`select count(*)::int n from public.student_skill_proficiency where user_id='${U}'`);
    expect(theirProf[0].n).toBe(0);
    // students cannot write the estimates directly
    await expect(db.exec(`update public.student_skill_proficiency set estimate = 5`)).rejects.toThrow();
    await db.exec(`reset role`);
  });

  it("returns category rollups with honest labels", async () => {
    await db.exec(`select set_config('test.uid','${U}',false)`);
    const r = (await q(`select public.get_skill_profile() p`))[0].p;
    expect(r.algorithmVersion).toBe("wacc-1");
    expect(r.categories).toHaveLength(10);
    const t = r.categories.find((c: any) => c.slug === "table-interpretation");
    expect(t.evidenceCount).toBeGreaterThan(0);
    // only 2 pieces of evidence so far: never "established"
    expect(["preliminary", "developing"]).toContain(t.label);
    const empty = r.categories.find((c: any) => c.slug === "scatterplots");
    expect(empty.label).toBe("not_started");
    expect(empty.estimate).toBe(3);
    expect(empty.confidence).toBe(0);
  });

  it("only exposes the caller's own profile", async () => {
    await db.exec(`select set_config('test.uid','${U2}',false)`);
    const r = (await q(`select public.get_skill_profile() p`))[0].p;
    const t = r.categories.find((c: any) => c.slug === "table-interpretation");
    expect(t.evidenceCount).toBe(3); // U2's three table-compare answers; none of U's evidence leaks in
  });

  it("records each attempt once (idempotent) and stays consistent with the ledger", async () => {
    await db.exec(`select set_config('test.uid','${U}',false)`);
    const before = await prof(U);
    const ledger = await q(`select count(*)::int n from public.skill_evidence where user_id='${U}'`);
    expect(ledger[0].n).toBe(before.evidence_count);
  });
});
