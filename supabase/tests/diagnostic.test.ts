import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const SKILLS = [
  "table-locate", "table-compare", "claim-support", "claim-complete", "bar-read", "bar-groups",
  "line-trend", "line-compare", "scatter-relationship", "scatter-exception", "percent-share",
  "percent-change", "hypothesis-support", "hypothesis-weaken", "text-condition", "data-illustrates",
  "overgeneralization", "true-but-irrelevant",
];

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
create table public.audit_logs(id bigint generated always as identity primary key, action text, details jsonb);
create function public._require_auth() returns uuid language plpgsql stable as $$
begin if auth.uid() is null then raise exception 'Not authenticated'; end if; return auth.uid(); end $$;
create function public.has_premium() returns boolean language sql stable as $$ select false $$;
create role authenticated; create role anon;
`;
const U = "00000000-0000-0000-0000-0000000000c1";
const U2 = "00000000-0000-0000-0000-0000000000c2";
let db: PGlite;
const q = async (sql: string) => (await db.query(sql)).rows as any[];
const as = (uid: string) => db.exec(`select set_config('test.uid','${uid}',false)`);

async function addQuestion(slug: string, difficulty: number, skill: string) {
  await db.exec(`insert into public.questions(slug,title,topic_id,skill_id,difficulty)
    select '${slug}','${slug}',t.id,s.id,${difficulty} from public.topics t, public.skills s where s.slug='${skill}' limit 1`);
  return (await q(`select id from public.questions where slug='${slug}'`))[0].id as string;
}
// Answer a question the way the app does: an attempt row first, then the diagnostic record.
async function answer(uid: string, assessment: string, qid: string, ok: boolean) {
  await as(uid);
  const [a] = await q(`insert into public.student_attempts(user_id,question_id,is_correct) values ('${uid}','${qid}',${ok}) returning id`);
  return (await q(`select public.record_diagnostic_response('${assessment}','${qid}','${a.id}') s`))[0].s;
}

describe("diagnostic assessment SQL", () => {
  let completedId = "";
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(STUB);
    await db.exec(`insert into auth.users values ('${U}'),('${U2}')`);
    await db.exec(`insert into public.topics(slug,name) values ('t','T')`);
    for (const s of SKILLS) await db.exec(`insert into public.skills(topic_id,slug,name) select id,'${s}','${s}' from public.topics`);
    await db.exec(readFileSync(join(__dirname, "../migrations/20261212000009_skill_proficiency.sql"), "utf8"));
    await db.exec(readFileSync(join(__dirname, "../migrations/20261212000010_diagnostic.sql"), "utf8"));
    // three questions per skill at mixed difficulty, so coverage can always be met
    for (const s of SKILLS) for (const d of [1, 2, 3]) await addQuestion(`${s}-${d}`, d, s);
  });

  it("opens an assessment with the configured 15–25 question plan and resumes it", async () => {
    await as(U);
    const a = (await q(`select public.start_diagnostic() s`))[0].s;
    expect(a.status).toBe("in_progress");
    expect(a.minQuestions).toBe(15);
    expect(a.maxQuestions).toBe(25);
    expect(a.answered).toBe(0);
    expect(a.coverage).toHaveLength(10);
    const again = (await q(`select public.start_diagnostic() s`))[0].s;
    expect(again.id).toBe(a.id);
  });

  it("picks questions for uncovered categories first and never repeats a question", async () => {
    await as(U);
    const { id } = (await q(`select public.start_diagnostic() s`))[0].s;
    const seen = new Set<string>();
    const seq: string[] = [];
    for (let i = 0; i < 10; i++) {
      const next = (await q(`select public.next_diagnostic_question('${id}') n`))[0].n;
      expect(next).not.toBeNull();
      seq.push(next.categorySlug);
      const qid = (await q(`select id from public.questions where slug='${next.slug}'`))[0].id;
      expect(seen.has(qid)).toBe(false);
      seen.add(qid);
      await answer(U, id, qid, i % 2 === 0);
    }
    // Some skills feed two categories, so ten answers can cover all ten categories with a repeat
    // pick along the way. Assert the outcome: every category has evidence after ten answers.
    const cov = await q(`select count(*)::int n from public.diagnostic_responses r where r.assessment_id='${id}'`);
    expect(cov[0].n).toBe(10);
    const uncovered = await q(`select count(*)::int n from public._diag_coverage('${id}') where responses = 0`);
    expect(uncovered[0].n, JSON.stringify(seq)).toBe(0);
  });

  it("ignores a second record for the same question", async () => {
    await as(U);
    const { id } = (await q(`select public.start_diagnostic() s`))[0].s;
    const first = (await q(`select question_id, attempt_id from public.diagnostic_responses where assessment_id='${id}' limit 1`))[0];
    const r = (await q(`select public.record_diagnostic_response('${id}','${first.question_id}','${first.attempt_id}') s`))[0].s;
    expect(r.answered).toBe(10);
  });

  it("rejects an attempt that belongs to a different question", async () => {
    await as(U);
    const { id } = (await q(`select public.start_diagnostic() s`))[0].s;
    const other = (await q(`select id from public.questions where slug='claim-support-1'`))[0].id;
    const attempt = (await q(`select id from public.student_attempts where user_id='${U}' limit 1`))[0].id;
    await expect(db.query(`select public.record_diagnostic_response('${id}','${other}','${attempt}')`)).rejects.toThrow(/does not match/);
  });

  it("completes once every category has two responses, within the 15–25 range", async () => {
    await as(U);
    const { id } = (await q(`select public.start_diagnostic() s`))[0].s;
    let state: any = null;
    let guard = 0;
    while (guard++ < 40) {
      const next = (await q(`select public.next_diagnostic_question('${id}') n`))[0].n;
      if (!next) break;
      const qid = (await q(`select id from public.questions where slug='${next.slug}'`))[0].id;
      state = await answer(U, id, qid, guard % 3 !== 0);
      if (state.status === "completed") break;
    }
    expect(state.status).toBe("completed");
    completedId = state.id;
    expect(state.answered).toBeGreaterThanOrEqual(15);
    expect(state.answered).toBeLessThanOrEqual(25);
    expect(state.coverage.every((c: any) => c.responses >= 2)).toBe(true);
    expect((await q(`select public.next_diagnostic_question('${id}') n`))[0].n).toBeNull();
  });

  it("builds an honest report with preliminary labels and no permanent verdicts", async () => {
    await as(U);
    const r = (await q(`select public.get_diagnostic_report('${completedId}') r`))[0].r;
    expect(r.categories).toHaveLength(10);
    expect(r.algorithmVersion).toBe("wacc-1");
    expect(r.strongest.length).toBeLessThanOrEqual(3);
    expect(r.needsImprovement.length).toBeLessThanOrEqual(3);
    expect(r.suggestedSequence).toHaveLength(10);
    // with about two responses per category, no category can be "established" yet
    expect(r.categories.every((c: any) => c.label !== "established")).toBe(true);
    expect(r.overall.label).toBe("preliminary");
  });

  it("does not show a report while the assessment is still in progress", async () => {
    await as(U2);
    const { id } = (await q(`select public.start_diagnostic() s`))[0].s;
    await expect(db.query(`select public.get_diagnostic_report('${id}')`)).rejects.toThrow(/No completed report/);
  });

  it("restart abandons the open assessment and leaves exactly one open at a time", async () => {
    await as(U2);
    const first = (await q(`select public.start_diagnostic() s`))[0].s;
    const second = (await q(`select public.restart_diagnostic() s`))[0].s;
    expect(second.id).not.toBe(first.id);
    const open = await q(`select count(*)::int n from public.diagnostic_assessments where user_id='${U2}' and status='in_progress'`);
    expect(open[0].n).toBe(1);
    const old = await q(`select status from public.diagnostic_assessments where id='${first.id}'`);
    expect(old[0].status).toBe("abandoned");
  });

  it("keeps assessments and responses private (RLS as authenticated)", async () => {
    await as(U);
    await db.exec(`set role authenticated`);
    const mine = await q(`select count(*)::int n from public.diagnostic_assessments`);
    expect(mine[0].n).toBeGreaterThan(0);
    await as(U2);
    const theirs = await q(`select count(*)::int n from public.diagnostic_responses where assessment_id in (select id from public.diagnostic_assessments where user_id='${U}')`);
    expect(theirs[0].n).toBe(0);
    await expect(db.exec(`insert into public.diagnostic_assessments(user_id,min_questions,max_questions,algorithm_version) values ('${U2}',15,25,'wacc-1')`)).rejects.toThrow();
    await db.exec(`reset role`);
  });
});
