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
const STUB = readFileSync(join(__dirname, "diagnostic.test.ts"), "utf8").split("const STUB = `")[1].split("`;")[0];
const U = "00000000-0000-0000-0000-0000000000d1";
const U2 = "00000000-0000-0000-0000-0000000000d2";
let db: PGlite;
const q = async (sql: string) => (await db.query(sql)).rows as any[];
const as = (uid: string) => db.exec(`select set_config('test.uid','${uid}',false)`);
const slugId = async (slug: string) => (await q(`select id from public.questions where slug='${slug}'`))[0].id as string;
const attempt = (uid: string, qid: string, ok: boolean) =>
  db.exec(`insert into public.student_attempts(user_id,question_id,is_correct) values ('${uid}','${qid}',${ok})`);

describe("learning plan, recommendations and strengths", () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(STUB);
    await db.exec(`insert into auth.users values ('${U}'),('${U2}')`);
    await db.exec(`insert into public.topics(slug,name) values ('t','Topic T')`);
    for (const s of SKILLS) await db.exec(`insert into public.skills(topic_id,slug,name) select id,'${s}','Skill ${s}' from public.topics`);
    await db.exec(readFileSync(join(__dirname, "../migrations/20261212000009_skill_proficiency.sql"), "utf8"));
    await db.exec(readFileSync(join(__dirname, "../migrations/20261212000010_diagnostic.sql"), "utf8"));
    await db.exec(readFileSync(join(__dirname, "../migrations/20261212000011_learning_plan.sql"), "utf8"));
    await db.exec(readFileSync(join(__dirname, "../migrations/20261212000016_recommendations_published_only.sql"), "utf8"));
    for (const s of SKILLS) for (const d of [1, 2, 3]) {
      await db.exec(`insert into public.questions(slug,title,topic_id,skill_id,difficulty)
        select '${s}-${d}','Q ${s} ${d}',t.id,sk.id,${d} from public.topics t, public.skills sk where sk.slug='${s}'`);
    }
    // U has some evidence: strong on table-locate, weaker on bar-read
    await as(U);
    await attempt(U, await slugId("table-locate-3"), true);
    await attempt(U, await slugId("table-compare-3"), true);
    await attempt(U, await slugId("bar-read-1"), false);
  });

  it("lists every category, lowest estimate first, with honest status words", async () => {
    await as(U);
    const plan = (await q(`select public.get_learning_plan() p`))[0].p;
    expect(plan.path).toHaveLength(10);
    const est = plan.path.map((c: any) => c.estimate);
    expect([...est].sort((a: number, b: number) => a - b)).toEqual(est);
    for (const c of plan.path) expect(["Strong", "Developing", "Needs practice", "Preliminary"]).toContain(c.status);
  });

  it("returns question summaries only, never answer keys or explanations", async () => {
    await as(U);
    const plan = (await q(`select public.get_learning_plan() p`))[0].p;
    const all = plan.path.flatMap((c: any) => c.nextQuestions).concat(plan.challenge);
    expect(all.length).toBeGreaterThan(0);
    for (const item of all) {
      expect(Object.keys(item).sort()).toEqual(["categorySlug", "difficulty", "questionType", "reason", "skillName", "slug", "title", "topicName"]);
    }
    expect(JSON.stringify(plan)).not.toMatch(/answer|explanation/i);
  });

  it("starts unseen categories at a fitting difficulty and shows the next questions", async () => {
    await as(U);
    const plan = (await q(`select public.get_learning_plan() p`))[0].p;
    const notStarted = plan.path.find((c: any) => c.label === "not_started");
    expect(notStarted).toBeDefined();
    // a prior estimate of 3.0 maps to difficulty 2
    expect(notStarted.nextQuestions[0].difficulty).toBe(2);
  });

  it("builds up to four recommendations, each with a reason, and is idempotent", async () => {
    await as(U);
    const first = (await q(`select public.get_recommendations() r`))[0].r;
    expect(first.length).toBeGreaterThan(0);
    expect(first.length).toBeLessThanOrEqual(4);
    for (const r of first) expect(["next_in_path", "strengthen", "challenge"]).toContain(r.reason);
    const again = (await q(`select public.get_recommendations() r`))[0].r;
    expect(again.map((r: any) => r.id).sort()).toEqual(first.map((r: any) => r.id).sort());
  });

  it("challenge items come from the strongest category and skip questions already mastered", async () => {
    await as(U);
    const plan = (await q(`select public.get_learning_plan() p`))[0].p;
    expect(plan.strengths.length).toBeGreaterThan(0);
    expect(plan.challenge.length).toBeGreaterThan(0);
    const mastered = ["table-locate-3", "table-compare-3"]; // answered correctly in setup
    for (const c of plan.challenge) {
      expect(c.categorySlug).toBe(plan.strengths[0].slug);
      expect(mastered).not.toContain(c.slug);
    }
    // both difficulty-3 items in this category are mastered, so the challenge steps down to 2
    expect(plan.challenge[0].difficulty).toBe(2);
  });

  it("dismissing removes a recommendation and it is not offered again", async () => {
    await as(U);
    const recs = (await q(`select public.get_recommendations() r`))[0].r;
    const target = recs[0];
    expect((await q(`select public.dismiss_recommendation('${target.id}') d`))[0].d).toBe(true);
    const after = (await q(`select public.get_recommendations() r`))[0].r;
    expect(after.map((r: any) => r.id)).not.toContain(target.id);
    // the same question must not return on a later refresh either
    expect(after.map((r: any) => r.slug)).not.toContain(target.slug);
    const plan = (await q(`select public.get_learning_plan() p`))[0].p;
    expect(plan.path.flatMap((c: any) => c.nextQuestions.map((x: any) => x.slug))).not.toContain(target.slug);
  });

  it("records whether a student answered a recommendation within 24 hours", async () => {
    await as(U);
    const recs = (await q(`select public.get_recommendations() r`))[0].r;
    const target = recs[0];
    await attempt(U, await slugId(target.slug), true);
    const row = (await q(`select acted_at, acted_correct from public.question_recommendations where id='${target.id}'`))[0];
    expect(row.acted_at).not.toBeNull();
    expect(row.acted_correct).toBe(true);
    const after = (await q(`select public.get_recommendations() r`))[0].r;
    expect(after.map((r: any) => r.id)).not.toContain(target.id);
  });

  it("keeps recommendations private to each student (RLS as authenticated)", async () => {
    await as(U);
    const mine = (await q(`select public.get_recommendations() r`))[0].r;
    expect(mine.length).toBeGreaterThan(0);
    const qid = await slugId("bar-read-1");
    await db.exec(`set role authenticated`);
    await as(U2);
    const theirs = await q(`select count(*)::int n from public.question_recommendations where user_id='${U}'`);
    expect(theirs[0].n).toBe(0);
    await expect(db.exec(`insert into public.question_recommendations(user_id,question_id,category_slug,difficulty,reason,algorithm_version) values ('${U2}','${qid}','bar-charts',1,'challenge','wacc-1')`)).rejects.toThrow();
    await db.exec(`reset role`);
  });

  it("never recommends a question after it is archived", async () => {
    await as(U);
    const recs = (await q(`select public.get_recommendations() r`))[0].r;
    const target = recs[0];
    await db.exec(`update public.questions set status = 'archived' where slug = '${target.slug}'`);
    const after = (await q(`select public.get_recommendations() r`))[0].r;
    expect(after.map((r: any) => r.slug)).not.toContain(target.slug);
    expect(after.length).toBeGreaterThan(0);
    await db.exec(`update public.questions set status = 'published' where slug = '${target.slug}'`);
  });

  it("a new student gets a plan and recommendations without any evidence", async () => {
    await as(U2);
    const plan = (await q(`select public.get_learning_plan() p`))[0].p;
    expect(plan.path).toHaveLength(10);
    expect(plan.strengths).toHaveLength(0);
    expect(plan.challenge).toHaveLength(0);
    const recs = (await q(`select public.get_recommendations() r`))[0].r;
    expect(recs.every((r: any) => r.reason !== "challenge")).toBe(true);
  });
});
