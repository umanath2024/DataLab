import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const SKILLS = ["table-locate", "table-compare", "claim-support", "claim-complete", "bar-read", "bar-groups",
  "line-trend", "line-compare", "scatter-relationship", "scatter-exception", "percent-share", "percent-change",
  "hypothesis-support", "hypothesis-weaken", "text-condition", "data-illustrates", "overgeneralization", "true-but-irrelevant"];
const BASE = readFileSync(join(__dirname, "diagnostic.test.ts"), "utf8").split("const STUB = `")[1].split("`;")[0]
  .replace(/create table public\.audit_logs[^\n]*\n/, "");
const STUB = BASE + `
create table public.audit_logs(id bigint generated always as identity primary key, actor_id uuid, action text not null,
  entity text not null, entity_id uuid, details jsonb not null default '{}'::jsonb, created_at timestamptz default now());
create function public.is_staff() returns boolean language sql stable as $$ select coalesce(nullif(current_setting('test.staff', true),''),'false')::boolean $$;
create or replace function public._require_staff() returns uuid language plpgsql stable as $$
declare uid uuid := public._require_auth(); begin if not public.is_staff() then raise exception 'Staff access required' using errcode = '42501'; end if; return uid; end $$;
`;
const STAFF = "00000000-0000-0000-0000-0000000a0001";
const STUDENT = "00000000-0000-0000-0000-0000000a0002";
const GOOD_CONFIG = {
  prior_obs: 2, repeat_weight: 0.25, diff_weights: { "1": 1.0, "2": 1.5, "3": 2.0 },
  confidence_k: 4, established_min_evidence: 5, established_min_confidence: 0.5,
};
let db: PGlite;
const q = async (sql: string) => (await db.query(sql)).rows as any[];
const as = (uid: string, staff: boolean) =>
  db.exec(`select set_config('test.uid','${uid}',false); select set_config('test.staff','${staff}',false)`);
const call = (sql: string) => q(`select ${sql} r`).then((r) => r[0].r);

describe("staff controls and analytics", () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(STUB);
    await db.exec(`insert into auth.users values ('${STAFF}'),('${STUDENT}')`);
    await db.exec(`insert into public.topics(slug,name) values ('t','Topic T')`);
    for (const s of SKILLS) await db.exec(`insert into public.skills(topic_id,slug,name) select id,'${s}','${s}' from public.topics`);
    for (const f of ["20261212000009_skill_proficiency", "20261212000010_diagnostic", "20261212000011_learning_plan", "20261212000013_admin_analytics"])
      await db.exec(readFileSync(join(__dirname, `../migrations/${f}.sql`), "utf8"));
    await db.exec(`insert into public.questions(slug,title,topic_id,skill_id,difficulty,status)
      select 'tl-1','TL 1',t.id,s.id,1,'published' from public.topics t, public.skills s where s.slug='table-locate'`);
    await db.exec(`insert into public.questions(slug,title,topic_id,skill_id,difficulty,status)
      select 'hard-q','Hard question',t.id,s.id,3,'published' from public.topics t, public.skills s where s.slug='bar-read'`);
  });

  it("blocks students from every staff function", async () => {
    await as(STUDENT, false);
    await expect(db.query(`select public.admin_get_algorithm_config()`)).rejects.toThrow(/Staff access required/);
    await expect(db.query(`select public.admin_analytics(30)`)).rejects.toThrow(/Staff access required/);
    await expect(db.query(`select public.admin_publish_algorithm_version('wacc-x','x','${JSON.stringify(GOOD_CONFIG)}'::jsonb,'long enough reason here')`)).rejects.toThrow(/Staff access required/);
  });

  it("staff can read the active version and category weights", async () => {
    await as(STAFF, true);
    const c = await call(`public.admin_get_algorithm_config()`);
    expect(c.active.version).toBe("wacc-1");
    expect(c.categoryWeights.length).toBeGreaterThan(0);
    expect(c.versions.map((v: any) => v.version)).toContain("wacc-1");
  });

  it("publishes a new version, keeps the old one, and audits the change", async () => {
    await as(STAFF, true);
    const cfg = { ...GOOD_CONFIG, repeat_weight: 0.2 };
    const c = await call(`public.admin_publish_algorithm_version('wacc-2', 'Lower repeat weight', '${JSON.stringify(cfg)}'::jsonb, 'Repeats were inflating estimates in pilot data')`);
    expect(c.active.version).toBe("wacc-2");
    // the skills-check settings carry over, so the diagnostic keeps working after a publish
    expect(c.active.config.diagnostic.min_questions).toBe(15);
    const versions = await q(`select version, active from public.algorithm_versions order by version`);
    expect(versions.find((v: any) => v.version === "wacc-1")).toEqual({ version: "wacc-1", active: false });
    const audit = await q(`select action, details from public.audit_logs where action='algorithm.publish'`);
    expect(audit[0].details.previous).toBe("wacc-1");
    expect(audit[0].details.reason).toMatch(/pilot/);
  });

  it("rejects incomplete, out-of-range, duplicate or unexplained changes", async () => {
    await as(STAFF, true);
    const bad = (cfg: object) => `'${JSON.stringify(cfg)}'::jsonb`;
    await expect(db.query(`select public.admin_publish_algorithm_version('wacc-3','x',${bad({ ...GOOD_CONFIG, repeat_weight: 2 })},'long enough reason here')`)).rejects.toThrow(/repeat_weight/);
    await expect(db.query(`select public.admin_publish_algorithm_version('wacc-3','x',${bad({ prior_obs: 2 })},'long enough reason here')`)).rejects.toThrow(/missing required/);
    await expect(db.query(`select public.admin_publish_algorithm_version('wacc-2','x',${bad(GOOD_CONFIG)},'long enough reason here')`)).rejects.toThrow(/already exists/);
    await expect(db.query(`select public.admin_publish_algorithm_version('Bad Name','x',${bad(GOOD_CONFIG)},'long enough reason here')`)).rejects.toThrow(/lowercase/);
    await expect(db.query(`select public.admin_publish_algorithm_version('wacc-3','x',${bad(GOOD_CONFIG)},'short')`)).rejects.toThrow(/reason/);
    const active = await q(`select version from public.algorithm_versions where active`);
    expect(active).toEqual([{ version: "wacc-2" }]);
  });

  it("changes a category weight only for an existing mapping, and audits it", async () => {
    await as(STAFF, true);
    const c = await call(`public.admin_set_category_weight('table-interpretation', 'table-locate', 0.5, 'Table questions need more weight')`);
    const w = c.categoryWeights.find((x: any) => x.category === "table-interpretation" && x.skill === "table-locate");
    expect(Number(w.weight)).toBe(0.5);
    const audit = await q(`select details from public.audit_logs where action='category_weight.update'`);
    expect(Number(audit[0].details.from)).toBe(1);
    await expect(db.query(`select public.admin_set_category_weight('table-interpretation','claim-support',0.5,'no such mapping exists here')`)).rejects.toThrow(/No existing mapping/);
    await expect(db.query(`select public.admin_set_category_weight('table-interpretation','table-locate',0,'zero would drop the skill entirely')`)).rejects.toThrow(/above 0/);
  });

  it("suppresses breakdowns with fewer than five students or attempts", async () => {
    await as(STAFF, true);
    await as(STUDENT, false);
    await db.exec(`insert into public.student_attempts(user_id,question_id,is_correct) select '${STUDENT}', id, true from public.questions where slug='tl-1'`);
    await as(STAFF, true);
    const a = await call(`public.admin_analytics(30)`);
    expect(a.attempts).toBe(1);
    expect(a.byDifficulty.every((d: any) => d.suppressed && d.accuracy === null)).toBe(true);
    expect(a.recommendations.suppressed).toBe(true);
    expect(a.recommendations.shown).toBeNull();
  });

  it("shows accuracy once there are enough attempts, and flags very hard questions for review", async () => {
    await as(STAFF, true);
    // twenty distinct students answer the hard question incorrectly
    await db.exec(`insert into auth.users select gen_random_uuid() from generate_series(1,20)`);
    const users = await q(`select id from auth.users where id not in ('${STAFF}','${STUDENT}')`);
    for (const u of users) {
      await db.exec(`insert into public.student_attempts(user_id,question_id,is_correct) select '${u.id}', id, false from public.questions where slug='hard-q'`);
    }
    const a = await call(`public.admin_analytics(30)`);
    expect(a.byDifficulty.find((d: any) => d.difficulty === 3).suppressed).toBe(false);
    expect(a.byDifficulty.find((d: any) => d.difficulty === 3).accuracy).toBe(0);
    const flag = a.flaggedQuestions.find((f: any) => f.slug === "hard-q");
    expect(flag.flag).toBe("very_hard");
    expect(flag.attempts).toBe(20);
    // only aggregate fields: no answer keys, no per-student identifiers
    expect(JSON.stringify(a)).not.toMatch(/user_id|answerKey|explanation/i);
  });

  it("category breakdowns stay suppressed for small groups", async () => {
    await as(STAFF, true);
    const a = await call(`public.admin_analytics(30)`);
    for (const c of a.categories) {
      expect(c.suppressed).toBe(c.students < 5);
      if (c.suppressed) expect(c.needsPractice).toBeNull();
    }
  });
});
