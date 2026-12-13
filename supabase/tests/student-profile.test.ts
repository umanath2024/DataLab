import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const SKILLS = ["table-locate", "table-compare", "claim-support", "claim-complete", "bar-read", "bar-groups",
  "line-trend", "line-compare", "scatter-relationship", "scatter-exception", "percent-share", "percent-change",
  "hypothesis-support", "hypothesis-weaken", "text-condition", "data-illustrates", "overgeneralization", "true-but-irrelevant"];
const STUB = readFileSync(join(__dirname, "diagnostic.test.ts"), "utf8").split("const STUB = `")[1].split("`;")[0];
const U = "00000000-0000-0000-0000-0000000000e1";
const U2 = "00000000-0000-0000-0000-0000000000e2";
let db: PGlite;
const q = async (sql: string) => (await db.query(sql)).rows as any[];
const as = (uid: string) => db.exec(`select set_config('test.uid','${uid}',false)`);
const save = (section: string, data: object) =>
  q(`select public.save_profile_section('${section}', '${JSON.stringify(data).replace(/'/g, "''")}'::jsonb) s`).then((r) => r[0].s);

describe("expanded student profile", () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(STUB);
    await db.exec(`insert into auth.users values ('${U}'),('${U2}')`);
    await db.exec(`insert into public.topics(slug,name) values ('t','Topic T')`);
    for (const s of SKILLS) await db.exec(`insert into public.skills(topic_id,slug,name) select id,'${s}','${s}' from public.topics`);
    for (const f of ["20261212000009_skill_proficiency", "20261212000010_diagnostic", "20261212000011_learning_plan", "20261212000012_student_profile", "20261212000015_age_14_plus"])
      await db.exec(readFileSync(join(__dirname, `../migrations/${f}.sql`), "utf8"));
    await db.exec(`insert into public.questions(slug,title,topic_id,skill_id,difficulty) select 'tl-1','TL 1',t.id,s.id,1 from public.topics t, public.skills s where s.slug='table-locate'`);
  });

  it("starts with empty sections and notifications off", async () => {
    await as(U);
    const s = (await q(`select public.get_profile_sections() s`))[0].s;
    expect(s.notifications).toBeNull();
    expect(s.privacy).toBeNull();
    expect(s.deletionRequested).toBe(false);
  });

  it("saves and reads back each section", async () => {
    await as(U);
    await save("personal", { ageRange: "16_17", country: "US", stateRegion: "CA", timeZone: "America/Los_Angeles", language: "en" });
    await save("academic", { gradeLevel: "11", schoolYear: "2026-27", priorSatExperience: "once", schoolName: "" });
    await save("goals", { goals: ["prepare_for_sat", "build_confidence"], targetTestDate: "2027-03-13", targetScore: 1350 });
    await save("learning", { preferences: ["visual_examples", "short_practice"] });
    await save("schedule", { weeklyMinutes: 120, studyDays: ["mon", "wed"], preferredTime: "evening" });
    await save("accessibility", { fontSize: "large", highContrast: true, reduceMotion: false, chartDescriptions: true, preferredVisualization: "table" });
    const s = await save("notifications", { practiceReminders: true });
    expect(s.personal.ageRange).toBe("16_17");
    expect(s.academic.schoolName).toBeNull(); // empty optional field is stored as empty
    expect(s.goals.goals).toEqual(["prepare_for_sat", "build_confidence"]);
    expect(s.schedule.studyDays).toEqual(["mon", "wed"]);
    expect(s.accessibility.highContrast).toBe(true);
    expect(s.notifications.practiceReminders).toBe(true);
    expect(s.notifications.channelEmail).toBe(false); // notification channels default off
    expect(s.notifications.weeklySummary).toBe(false);
  });

  it("saving a section replaces it; other sections are untouched", async () => {
    await as(U);
    await save("personal", { ageRange: "18_plus", country: "US" });
    const s = (await q(`select public.get_profile_sections() s`))[0].s;
    expect(s.personal.ageRange).toBe("18_plus");
    expect(s.personal.timeZone).toBeNull();
    expect(s.goals.targetScore).toBe(1350);
  });

  it("rejects values outside the allowed lists and unknown sections", async () => {
    await as(U);
    await expect(save("personal", { ageRange: "45" })).rejects.toThrow();
    // 14+ only: the under-13 and 13–15 ranges are gone
    await expect(save("personal", { ageRange: "under_13" })).rejects.toThrow();
    await expect(save("personal", { ageRange: "13_15" })).rejects.toThrow();
    expect((await save("personal", { ageRange: "14_15" })).personal.ageRange).toBe("14_15");
    await save("personal", { ageRange: "18_plus", country: "US" });
    await expect(save("goals", { goals: ["be_famous"] })).rejects.toThrow();
    await expect(save("learning", { preferences: ["telepathy"] })).rejects.toThrow();
    await expect(save("privacy", { guardianEmail: "not-an-email" })).rejects.toThrow();
    await expect(save("schedule", { weeklyMinutes: 99999 })).rejects.toThrow();
    await expect(save("payment", { card: "4242" })).rejects.toThrow(/Unknown profile section/);
  });

  it("a guardian is optional and nothing is shared with one by default", async () => {
    await as(U);
    const s = await save("privacy", { guardianEmail: "", guardianInvolvement: "none", analyticsOptIn: false });
    expect(s.privacy.guardianEmail).toBeNull();
    expect(s.privacy.guardianInvolvement).toBe("none");
    expect(s.privacy.marketingOptIn).toBe(false);
  });

  it("keeps every profile private to its student (RLS as authenticated)", async () => {
    await as(U);
    await db.exec(`set role authenticated`);
    await as(U2);
    const theirs = await q(`select count(*)::int n from public.student_profiles where user_id='${U}'`);
    expect(theirs[0].n).toBe(0);
    const ownAfter = (await q(`select public.get_profile_sections() s`))[0].s;
    expect(ownAfter.personal).toBeNull(); // U2 sees only their own (empty) profile
    await expect(db.exec(`update public.notification_preferences set channel_email = true`)).rejects.toThrow();
    await expect(db.exec(`insert into public.student_goals(user_id) values ('${U2}')`)).rejects.toThrow();
    await db.exec(`reset role`);
  });

  it("exports only the caller's own data, without answer keys", async () => {
    await as(U);
    const qid = (await q(`select id from public.questions where slug='tl-1'`))[0].id;
    await db.exec(`insert into public.student_attempts(user_id,question_id,is_correct) values ('${U}','${qid}',true)`);
    const exp = (await q(`select public.export_my_learning_data() e`))[0].e;
    expect(exp.attempts).toHaveLength(1);
    expect(exp.profile.personal.ageRange).toBe("18_plus");
    expect(Object.keys(exp.attempts[0]).sort()).toEqual(["answeredAt", "isCorrect", "question", "slug"]);
    expect(JSON.stringify(exp)).not.toMatch(/answerKey|explanation/i);
    await as(U2);
    const other = (await q(`select public.export_my_learning_data() e`))[0].e;
    expect(other.attempts).toHaveLength(0);
  });

  it("records a deletion request once and reports it on the profile", async () => {
    await as(U);
    const a = (await q(`select public.request_account_deletion() r`))[0].r;
    const b = (await q(`select public.request_account_deletion() r`))[0].r;
    expect(a.status).toBe("requested");
    expect(b.status).toBe("requested");
    const n = await q(`select count(*)::int n from public.account_deletion_requests where user_id='${U}'`);
    expect(n[0].n).toBe(1);
    expect((await q(`select public.get_profile_sections() s`))[0].s.deletionRequested).toBe(true);
  });
});
