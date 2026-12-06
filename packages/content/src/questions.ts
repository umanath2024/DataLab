/**
 * SAT DataLab launch content — SAT Reading & Writing, Information and Ideas:
 * Command of Evidence (Quantitative). 31 ORIGINAL questions. Passages,
 * researchers and data are invented for practice; nothing is copied from
 * College Board or published test-prep material.
 *
 * Format (mirrors the SAT task, not its items): a short informational passage
 * states a claim or leaves a blank; a table or graph supplies data; the four
 * choices are statements. The correct choice is ACCURATE to the data AND does
 * what the text requires. Distractors are inaccurate, or accurate but
 * irrelevant / incomplete.
 *
 * Every question's `verify` re-derives the facts in the correct choice from
 * the question's own dataset and throws if the data and key disagree; the
 * seed pipeline refuses to load anything that fails.
 */
import type { AnswerOption, Dataset, DatasetColumn, Difficulty, QuestionDocument, QuestionType, Visualization } from "@satdl/types";
import { linearRegression } from "@satdl/question-engine";

export interface SeedQuestion {
  doc: QuestionDocument;
  /** returns the correct option BODY, re-derived from the data */
  verify: (doc: QuestionDocument) => string | number;
}

const DOMAIN = "Information and Ideas (Command of Evidence: Quantitative)";
const col = (key: string, label: string, type: DatasetColumn["type"] = "number", unit?: string): DatasetColumn => ({ key, label, type, unit: unit ?? null });
const opts = (...bodies: string[]): AnswerOption[] => bodies.map((body, i) => ({ label: String.fromCharCode(65 + i), body }));
const rows = (d: QuestionDocument, i = 0) => d.datasets[i]!.rows;
const row = (d: QuestionDocument, key: string, value: string, i = 0) => {
  const r = rows(d, i).find((x) => Object.values(x).includes(value));
  if (!r) throw new Error(`row ${value} missing`);
  return r;
};
const n = (v: unknown) => v as number;
function check(cond: boolean, msg: string): void {
  if (!cond) throw new Error(`data check failed: ${msg}`);
}

const PROMPT = {
  completeTable: "Which choice most effectively uses data from the table to complete the statement?",
  completeGraph: "Which choice most effectively uses data from the graph to complete the statement?",
  supportTable: "Which choice best describes data from the table that support the claim?",
  supportGraph: "Which choice best describes data from the graph that support the claim?",
  weakenTable: "Which choice best describes data from the table that would most directly weaken the claim?",
  weakenGraph: "Which choice best describes data from the graph that would most directly weaken the claim?",
};

interface Base {
  slug: string; title: string; topic: string; skill: string; difficulty: Difficulty; type: QuestionType;
  objective: string; passage: string; question: string; datasets: Dataset[]; viz: Visualization[];
  hints: string[]; tags: string[]; solution: string; passageEvidence: string; dataEvidence: string;
}

function mc(b: Base, options: string[], correct: string, why: Record<string, string>, verify: SeedQuestion["verify"]): SeedQuestion {
  return {
    verify,
    doc: {
      slug: b.slug, title: b.title, satDomain: DOMAIN, topicSlug: b.topic, skillSlug: b.skill, difficulty: b.difficulty,
      questionType: b.type, accessTier: "free", learningObjective: b.objective, passage: b.passage,
      questionText: b.question, answerFormat: "multiple_choice", options: opts(...options),
      answerKey: { format: "multiple_choice", correctLabel: correct },
      explanations: { solution: b.solution, passageEvidence: b.passageEvidence, dataEvidence: b.dataEvidence, options: why },
      hints: b.hints, tags: ["command-of-evidence", ...b.tags], datasets: b.datasets, visualizations: b.viz,
    },
  };
}

const table = (datasetKey: string, x: string): Visualization => ({
  kind: "table", datasetKey, config: { x, y: [] }, interactions: { sort: true, highlight: true, inspect: true },
});
const bar = (datasetKey: string, x: string, y: string[], yLabel: string, title?: string): Visualization => ({
  kind: "bar", datasetKey, title: title ?? null, config: { x, y, yLabel }, interactions: { inspect: true, highlight: true, toggleSeries: y.length > 1 },
});
const line = (datasetKey: string, x: string, y: string[], yLabel: string, xLabel?: string): Visualization => ({
  kind: "line", datasetKey, config: { x, y, yLabel, ...(xLabel ? { xLabel } : {}) }, interactions: { inspect: true, toggleSeries: y.length > 1 },
});
const scatter = (datasetKey: string, x: string, y: string, xLabel: string, yLabel: string, pointLabel?: string, trend = false): Visualization => ({
  kind: "scatter", datasetKey, config: { x, y: [y], xLabel, yLabel, ...(pointLabel ? { pointLabel } : {}) }, interactions: { inspect: true, trendLine: trend },
});

export const SEED_QUESTIONS: SeedQuestion[] = [
  // ======================================================== 1. TABLES: COMPLETING A STATEMENT
  mc({
    slug: "seed-bank-germination", title: "Wildflower seeds after ten years in storage", topic: "table-statements", skill: "table-compare",
    difficulty: 1, type: "passage_table",
    objective: "Choose the example that accurately illustrates a contrast stated in the text.",
    passage: "Botanist Lena Okafor tested how well wildflower seeds survive long-term storage in a regional seed bank. She measured the germination rate of four species before storage and again after ten years in cold storage. Okafor found that storage affected the species very differently: for example, ______",
    question: PROMPT.completeTable,
    datasets: [{
      key: "seeds", title: "Germination Rates Before and After Ten Years of Storage",
      columns: [col("species", "Species", "text"), col("before", "Before storage (%)", "percent"), col("after", "After 10 years (%)", "percent")],
      rows: [
        { species: "Prairie aster", before: 92, after: 88 },
        { species: "Blue flax", before: 85, after: 41 },
        { species: "Wild bergamot", before: 78, after: 74 },
        { species: "Showy goldenrod", before: 90, after: 63 },
      ],
    }],
    viz: [table("seeds", "species")],
    hints: ["The blank must illustrate that storage affected species very differently.", "Look for a choice that contrasts a large drop with a small one."],
    tags: ["table", "complete-the-text"],
    solution: "The text needs an example showing that storage affected species very differently. Blue flax fell from 85% to 41% (a 44-point drop), while prairie aster fell only from 92% to 88% (a 4-point drop). Choice C states both figures accurately and shows the contrast.",
    passageEvidence: "\"storage affected the species very differently: for example, ______\" — the example must show a difference between species.",
    dataEvidence: "Blue flax: 85% → 41%. Prairie aster: 92% → 88%.",
  }, [
    "wild bergamot had the lowest germination rate of the four species both before and after storage.",
    "every species germinated at a rate above 60% after ten years of storage.",
    "blue flax germination fell from 85% to 41%, while prairie aster germination fell only from 92% to 88%.",
    "showy goldenrod germinated at a higher rate than prairie aster did before storage.",
  ], "C", {
    A: "Wild bergamot had the lowest rate before storage (78%), but after storage blue flax was lowest (41%), so this is inaccurate.",
    B: "Blue flax germinated at only 41% after storage, so not every species stayed above 60%.",
    D: "Before storage, showy goldenrod (90%) germinated at a lower rate than prairie aster (92%).",
  }, (d) => {
    const flax = row(d, "species", "Blue flax"), aster = row(d, "species", "Prairie aster");
    check(n(flax.before) === 85 && n(flax.after) === 41 && n(aster.before) === 92 && n(aster.after) === 88, "figures");
    check(n(flax.before) - n(flax.after) > 5 * (n(aster.before) - n(aster.after)), "contrast is large");
    check(Math.min(...rows(d).map((r) => n(r.after))) < 60, "B false");
    return "blue flax germination fell from 85% to 41%, while prairie aster germination fell only from 92% to 88%.";
  }),

  mc({
    slug: "reading-program-enjoyment", title: "Books finished and enjoyment in a reading program", topic: "table-statements", skill: "table-locate",
    difficulty: 1, type: "passage_table",
    objective: "Locate and compare two rows of a table to complete a statement accurately.",
    passage: "Teacher Daniel Marsh ran a summer reading program and recorded how many books each participant finished. At the end, participants rated how much they enjoyed the program on a scale from 1 (not at all) to 5 (very much). The table shows the results for four participants. According to the table, readers 4 and 7 finished the same number of books, ______",
    question: PROMPT.completeTable,
    datasets: [{
      key: "readers", title: "Summer Reading Program Results for Four Participants",
      columns: [col("reader", "Reader", "text"), col("books", "Books finished"), col("enjoyment", "Enjoyment rating (1–5)")],
      rows: [
        { reader: "Reader 4", books: 6, enjoyment: 2 },
        { reader: "Reader 7", books: 6, enjoyment: 4 },
        { reader: "Reader 9", books: 8, enjoyment: 3 },
        { reader: "Reader 11", books: 3, enjoyment: 5 },
      ],
    }],
    viz: [table("readers", "reader")],
    hints: ["Find readers 4 and 7 in the table and compare their enjoyment ratings."],
    tags: ["table", "complete-the-text"],
    solution: "Readers 4 and 7 each finished 6 books. Reader 4 rated enjoyment 2 and reader 7 rated it 4, so reader 7's rating was two points higher. Only choice B is accurate.",
    passageEvidence: "\"readers 4 and 7 finished the same number of books, ______\" — the completion should say something accurate about those two readers.",
    dataEvidence: "Reader 4: 6 books, rating 2. Reader 7: 6 books, rating 4.",
  }, [
    "and both readers rated their enjoyment of the program equally.",
    "but reader 7 rated their enjoyment of the program two points higher than reader 4 did.",
    "and they finished more books than any other reader in the table.",
    "but reader 4 rated their enjoyment of the program higher than reader 7 did.",
  ], "B", {
    A: "Reader 4 rated the program 2 and reader 7 rated it 4, so their ratings were not equal.",
    C: "Reader 9 finished 8 books, more than the 6 finished by readers 4 and 7.",
    D: "Reader 4's rating (2) was lower, not higher, than reader 7's (4).",
  }, (d) => {
    const a = row(d, "reader", "Reader 4"), b = row(d, "reader", "Reader 7");
    check(a.books === b.books && n(b.enjoyment) - n(a.enjoyment) === 2, "B facts");
    check(Math.max(...rows(d).map((r) => n(r.books))) > n(a.books), "C false");
    return "but reader 7 rated their enjoyment of the program two points higher than reader 4 did.";
  }),

  mc({
    slug: "museum-exhibit-attendance", title: "Weekday and weekend museum attendance", topic: "table-statements", skill: "table-compare",
    difficulty: 2, type: "passage_table",
    objective: "Check every part of a compound statement against two columns of a table.",
    passage: "Curator Mateo Ruiz tracked average daily attendance at four exhibits in a science museum, separating weekdays from weekends. Most exhibits drew larger crowds on weekends, when families visit. The interactive Sound Lab, however, was popular with school groups. According to the table, the Sound Lab drew more visitors on an average weekday than any other exhibit did, ______",
    question: PROMPT.completeTable,
    datasets: [{
      key: "exhibits", title: "Average Daily Visitors by Exhibit",
      columns: [col("exhibit", "Exhibit", "text"), col("weekday", "Weekday average"), col("weekend", "Weekend average")],
      rows: [
        { exhibit: "Ancient Coins", weekday: 310, weekend: 520 },
        { exhibit: "Sound Lab", weekday: 640, weekend: 590 },
        { exhibit: "Desert Ecology", weekday: 280, weekend: 460 },
        { exhibit: "Ocean Light", weekday: 420, weekend: 700 },
      ],
    }],
    viz: [table("exhibits", "exhibit")],
    hints: ["Compare each exhibit's weekday and weekend numbers.", "Sort by the weekend column to check which exhibit was highest on weekends."],
    tags: ["table", "complete-the-text"],
    solution: "The Sound Lab averaged 640 weekday visitors and 590 weekend visitors, so its weekend average was lower. Every other exhibit's weekend average was higher than its weekday average (520 > 310, 460 > 280, 700 > 420). Choice A is accurate and fits the text's point that the Sound Lab was unusual.",
    passageEvidence: "\"Most exhibits drew larger crowds on weekends… The interactive Sound Lab, however…\" sets up the Sound Lab as an exception.",
    dataEvidence: "Sound Lab: 640 weekday vs 590 weekend — the only exhibit lower on weekends.",
  }, [
    "and it was also the only exhibit whose weekend average was lower than its weekday average.",
    "and it also had the highest weekend average of any exhibit.",
    "but the Ancient Coins exhibit drew more weekday visitors than the Sound Lab did.",
    "but every exhibit drew fewer visitors on weekends than on weekdays.",
  ], "A", {
    B: "Ocean Light had the highest weekend average (700), not the Sound Lab (590).",
    C: "Ancient Coins averaged 310 weekday visitors, far fewer than the Sound Lab's 640.",
    D: "Three of the four exhibits drew more visitors on weekends than on weekdays.",
  }, (d) => {
    const lower = rows(d).filter((r) => n(r.weekend) < n(r.weekday));
    check(lower.length === 1 && lower[0]!.exhibit === "Sound Lab", "only Sound Lab lower on weekends");
    check([...rows(d)].sort((a, b) => n(b.weekday) - n(a.weekday))[0]!.exhibit === "Sound Lab", "highest weekday");
    check([...rows(d)].sort((a, b) => n(b.weekend) - n(a.weekend))[0]!.exhibit !== "Sound Lab", "B false");
    return "and it was also the only exhibit whose weekend average was lower than its weekday average.";
  }),

  mc({
    slug: "flood-tolerant-rice", title: "Which rice varieties are flood-tolerant?", topic: "table-statements", skill: "table-locate",
    difficulty: 2, type: "passage_table",
    objective: "Apply a definition from the passage to the correct column of a table.",
    passage: "Plant breeder Aisha Mensah tested four rice varieties by keeping young plants fully submerged and recording the percentage that survived after 7 days and after 14 days. In Mensah's classification, a variety is \"flood-tolerant\" only if at least 70% of its plants survive 14 days underwater. According to the table, ______ met this standard.",
    question: PROMPT.completeTable,
    datasets: [{
      key: "rice", title: "Survival of Submerged Rice Plants",
      columns: [col("variety", "Variety", "text"), col("day7", "Survival after 7 days (%)", "percent"), col("day14", "Survival after 14 days (%)", "percent")],
      rows: [
        { variety: "Kalanam", day7: 95, day14: 72 },
        { variety: "Seru", day7: 88, day14: 54 },
        { variety: "Tamba", day7: 97, day14: 81 },
        { variety: "Varra", day7: 90, day14: 69 },
      ],
    }],
    viz: [table("rice", "variety")],
    hints: ["Which column does the definition refer to: 7 days or 14 days?", "\"At least 70%\" includes 70 itself — but is any value exactly 70?"],
    tags: ["table", "definition"],
    solution: "The standard uses 14-day survival of at least 70%. Kalanam (72%) and Tamba (81%) meet it; Varra (69%) and Seru (54%) do not. Choice B is correct.",
    passageEvidence: "\"at least 70% of its plants survive 14 days underwater\" — the 14-day column is the one that matters.",
    dataEvidence: "14-day survival: Kalanam 72%, Seru 54%, Tamba 81%, Varra 69%.",
  }, [
    "only Tamba",
    "Kalanam and Tamba",
    "Kalanam, Tamba, and Varra",
    "all four varieties, since each had at least 88% survival after 7 days,",
  ], "B", {
    A: "Kalanam's 14-day survival (72%) also meets the 70% standard.",
    C: "Varra's 14-day survival was 69%, just below the standard.",
    D: "The definition uses 14-day survival, not 7-day survival; Seru and Varra fall below 70% at 14 days.",
  }, (d) => {
    const ok = rows(d).filter((r) => n(r.day14) >= 70).map((r) => String(r.variety)).sort();
    check(JSON.stringify(ok) === JSON.stringify(["Kalanam", "Tamba"]), `qualifying ${ok}`);
    return "Kalanam and Tamba";
  }),

  // ======================================================== 2. TABLES: SUPPORTING A CLAIM
  mc({
    slug: "tree-canopy-heat", title: "Tree canopy and summer heat in four cities", topic: "table-claims", skill: "claim-complete",
    difficulty: 2, type: "passage_table",
    objective: "Choose data that support every part of a claim — here, \"in each city.\"",
    passage: "Urban ecologist Priya Nandakumar compared summer surface temperatures in neighborhoods with extensive tree canopy and neighborhoods with little canopy in four cities. She claims that in each of the four cities, high-canopy neighborhoods were cooler than low-canopy neighborhoods.",
    question: PROMPT.supportTable,
    datasets: [{
      key: "canopy", title: "Average Summer Surface Temperature (°C) by Neighborhood Type",
      columns: [col("city", "City", "text"), col("high", "High-canopy (°C)", "number", "°C"), col("low", "Low-canopy (°C)", "number", "°C")],
      rows: [
        { city: "Aldria", high: 31.2, low: 36.8 },
        { city: "Benton", high: 29.5, low: 33.1 },
        { city: "Corvale", high: 33.0, low: 38.4 },
        { city: "Dunmore", high: 30.1, low: 31.0 },
      ],
    }],
    viz: [table("canopy", "city")],
    hints: ["The claim is about EACH of the four cities.", "A choice about one city, or about which city was hottest, can't support a claim about every city."],
    tags: ["table", "support-claim"],
    solution: "The claim covers all four cities, so the supporting data must show that high-canopy neighborhoods were cooler in every city. Aldria 31.2 < 36.8, Benton 29.5 < 33.1, Corvale 33.0 < 38.4, Dunmore 30.1 < 31.0. Choice D states exactly this.",
    passageEvidence: "\"in each of the four cities, high-canopy neighborhoods were cooler\"",
    dataEvidence: "High-canopy is lower than low-canopy in all four rows.",
  }, [
    "Corvale had the highest average surface temperatures of the four cities in both types of neighborhood.",
    "The difference between high-canopy and low-canopy neighborhoods was largest in Dunmore.",
    "High-canopy neighborhoods in Benton were cooler than low-canopy neighborhoods in every one of the four cities.",
    "In all four cities, the average surface temperature was lower in high-canopy neighborhoods than in low-canopy neighborhoods.",
  ], "D", {
    A: "This is accurate (33.0 °C and 38.4 °C are the highest values), but it compares cities rather than showing that canopy cooled each city.",
    B: "Dunmore's difference (0.9 °C) was the smallest, not the largest.",
    C: "This is accurate, but it only describes Benton's high-canopy neighborhoods, so it doesn't show the pattern held in each city.",
  }, (d) => {
    check(rows(d).every((r) => n(r.high) < n(r.low)), "all cooler");
    const diffs = rows(d).map((r) => ({ c: r.city, g: n(r.low) - n(r.high) })).sort((a, b) => b.g - a.g);
    check(diffs[0]!.c !== "Dunmore", "B false");
    return "In all four cities, the average surface temperature was lower in high-canopy neighborhoods than in low-canopy neighborhoods.";
  }),

  mc({
    slug: "library-format-borrowing", title: "Print, e-book, and audiobook borrowing by age", topic: "table-claims", skill: "claim-complete",
    difficulty: 3, type: "passage_table",
    objective: "Select data that address both parts of a two-part assertion.",
    passage: "Librarian Grace Liu analyzed one year of borrowing at a county library system, sorting each loan by format and by the borrower's age group. Liu asserts that print books account for most of the borrowing in every age group and for most of the borrowing overall.",
    question: "Which choice best describes data from the table that support Liu's assertion?",
    datasets: [{
      key: "formats", title: "Share of Loans by Format and Age Group",
      columns: [col("group", "Age group", "text"), col("print", "Print (%)", "percent"), col("ebook", "E-book (%)", "percent"), col("audio", "Audiobook (%)", "percent")],
      rows: [
        { group: "Overall", print: 68, ebook: 22, audio: 10 },
        { group: "13–17", print: 74, ebook: 18, audio: 8 },
        { group: "18–34", print: 55, ebook: 30, audio: 15 },
        { group: "35–54", print: 63, ebook: 24, audio: 13 },
        { group: "55 and older", print: 81, ebook: 14, audio: 5 },
      ],
    }],
    viz: [table("formats", "group")],
    hints: ["The assertion has two parts: every age group, and overall.", "What's the smallest print percentage in any age group? Is it above 50%?"],
    tags: ["table", "support-claim", "two-part-claim"],
    solution: "\"Most\" means more than half. The lowest print share in any age group is 55% (ages 18–34), so print exceeds half in every group; overall it is 68%. Only choice B addresses both parts of the assertion.",
    passageEvidence: "\"most of the borrowing in every age group and… most of the borrowing overall\"",
    dataEvidence: "Print shares: 74%, 55%, 63%, 81% by group; 68% overall. Minimum = 55% > 50%.",
  }, [
    "Print books account for 74% of loans among 13–17-year-olds and 55% of loans among 18–34-year-olds, and e-books account for 22% overall.",
    "None of the print percentages shown for an age group is lower than 55%, and print books account for 68% of loans overall.",
    "E-books account for a larger share of loans among 18–34-year-olds than among any other age group.",
    "The greatest print percentage shown is 81% for borrowers 55 and older, and the least is 55% for borrowers 18–34.",
  ], "B", {
    A: "These figures are accurate but cover only two of the four age groups and give no overall print figure.",
    C: "Accurate (30% is the highest e-book share), but it says nothing about whether print accounts for most borrowing.",
    D: "Accurate, and it implies print is a majority in every group, but it omits the overall figure — the second part of the assertion.",
  }, (d) => {
    const groups = rows(d).filter((r) => r.group !== "Overall");
    check(Math.min(...groups.map((r) => n(r.print))) === 55, "min 55");
    check(n(row(d, "group", "Overall").print) === 68, "overall 68");
    check(Math.max(...groups.map((r) => n(r.ebook))) === n(row(d, "group", "18–34").ebook), "C accurate");
    return "None of the print percentages shown for an age group is lower than 55%, and print books account for 68% of loans overall.";
  }),

  mc({
    slug: "club-volunteer-hours", title: "Volunteer hours per club member", topic: "table-claims", skill: "claim-support",
    difficulty: 1, type: "passage_table",
    objective: "Match the measure in the claim (per member, not total) to the right column.",
    passage: "A high school tracked the community-service hours logged by members of four clubs during the fall semester. The robotics club advisor claims that, on average, robotics club members volunteered more hours than members of any other club.",
    question: PROMPT.supportTable,
    datasets: [{
      key: "clubs", title: "Fall Semester Volunteer Hours by Club",
      columns: [col("club", "Club", "text"), col("members", "Members"), col("total", "Total hours"), col("perMember", "Hours per member")],
      rows: [
        { club: "Robotics", members: 12, total: 300, perMember: 25 },
        { club: "Debate", members: 20, total: 380, perMember: 19 },
        { club: "Drama", members: 30, total: 420, perMember: 14 },
        { club: "Chess", members: 8, total: 160, perMember: 20 },
      ],
    }],
    viz: [table("clubs", "club")],
    hints: ["\"On average\" points to hours per member, not total hours."],
    tags: ["table", "support-claim"],
    solution: "The claim is about the average per member. Robotics members averaged 25 hours each — more than debate (19), chess (20), or drama (14). Choice C supports the claim.",
    passageEvidence: "\"on average, robotics club members volunteered more hours\"",
    dataEvidence: "Hours per member: Robotics 25, Chess 20, Debate 19, Drama 14.",
  }, [
    "The drama club logged the most total volunteer hours of any club, 420.",
    "The chess club had the fewest members and the fewest total volunteer hours.",
    "Robotics club members averaged 25 volunteer hours each, more than members of any other club.",
    "Debate club members averaged more volunteer hours than chess club members did.",
  ], "C", {
    A: "Accurate, but total hours reflect club size; drama has the most members, so this doesn't address the per-member claim.",
    B: "Accurate, but it says nothing about robotics members' average.",
    D: "Debate members averaged 19 hours, fewer than chess members' 20.",
  }, (d) => {
    rows(d).forEach((r) => check(Math.abs(n(r.total) / n(r.members) - n(r.perMember)) < 1e-9, `perMember ${r.club}`));
    check([...rows(d)].sort((a, b) => n(b.perMember) - n(a.perMember))[0]!.club === "Robotics", "robotics top");
    check(n(row(d, "club", "Debate").perMember) < n(row(d, "club", "Chess").perMember), "D false");
    return "Robotics club members averaged 25 volunteer hours each, more than members of any other club.";
  }),

  mc({
    slug: "nest-box-color", title: "Nest box color and occupancy", topic: "table-claims", skill: "claim-support",
    difficulty: 2, type: "passage_table",
    objective: "Choose the data that directly compare the groups named in the claim.",
    passage: "Ornithologist Kwame Asante installed nest boxes painted four colors in a forest preserve and recorded how many boxes of each color were used by nesting birds. Asante claims that the lighter-colored boxes (white and tan) were occupied more often than the darker-colored boxes (green and brown).",
    question: PROMPT.supportTable,
    datasets: [{
      key: "boxes", title: "Nest Boxes Installed and Occupied, by Color",
      columns: [col("color", "Box color", "text"), col("installed", "Boxes installed"), col("occupied", "Boxes occupied")],
      rows: [
        { color: "White", installed: 40, occupied: 26 },
        { color: "Tan", installed: 40, occupied: 22 },
        { color: "Green", installed: 40, occupied: 14 },
        { color: "Brown", installed: 40, occupied: 12 },
      ],
    }],
    viz: [table("boxes", "color"), bar("boxes", "color", ["occupied"], "Boxes occupied", "Boxes occupied (of 40 per color)")],
    hints: ["The claim compares lighter colors with darker colors — the right choice must mention both groups."],
    tags: ["table", "support-claim"],
    solution: "With 40 boxes of each color, occupied counts can be compared directly: white 26 and tan 22 versus green 14 and brown 12. Choice A compares the lighter group with the darker group, which is exactly what the claim needs.",
    passageEvidence: "\"lighter-colored boxes (white and tan) were occupied more often than the darker-colored boxes (green and brown)\"",
    dataEvidence: "Occupied of 40: White 26, Tan 22, Green 14, Brown 12.",
  }, [
    "26 of 40 white boxes and 22 of 40 tan boxes were occupied, compared with 14 of 40 green boxes and 12 of 40 brown boxes.",
    "The same number of boxes, 40, was installed for each of the four colors.",
    "More green boxes than brown boxes were occupied.",
    "Fewer than half of the boxes of each color were occupied.",
  ], "A", {
    B: "Accurate, and it makes the counts comparable, but it doesn't show that lighter boxes were occupied more.",
    C: "Accurate (14 vs 12), but it compares two darker colors, not lighter versus darker.",
    D: "Inaccurate: 26 of 40 white boxes and 22 of 40 tan boxes were occupied — more than half.",
  }, (d) => {
    check(rows(d).every((r) => r.installed === 40), "equal installed");
    const light = ["White", "Tan"].map((c) => n(row(d, "color", c).occupied));
    const dark = ["Green", "Brown"].map((c) => n(row(d, "color", c).occupied));
    check(Math.min(...light) > Math.max(...dark), "lighter > darker");
    check(rows(d).some((r) => n(r.occupied) > n(r.installed) / 2), "D false");
    return "26 of 40 white boxes and 22 of 40 tan boxes were occupied, compared with 14 of 40 green boxes and 12 of 40 brown boxes.";
  }),

  // ======================================================== 3. BAR GRAPHS
  mc({
    slug: "pollinator-flower-color", title: "Pollinator visits by flower color", topic: "bar-graphs", skill: "bar-read",
    difficulty: 1, type: "passage_graph",
    objective: "Read a bar graph accurately to complete a statement.",
    passage: "Field ecologist Sofia Lindqvist counted how often pollinating insects visited flowers of four colors in a meadow, recording the average number of visits per hour. Her observations showed that purple flowers ______",
    question: PROMPT.completeGraph,
    datasets: [{
      key: "visits", title: "Average Pollinator Visits per Hour by Flower Color",
      columns: [col("color", "Flower color", "text"), col("visits", "Visits per hour")],
      rows: [{ color: "Yellow", visits: 46 }, { color: "Purple", visits: 58 }, { color: "White", visits: 31 }, { color: "Red", visits: 12 }],
    }],
    viz: [bar("visits", "color", ["visits"], "Visits per hour")],
    hints: ["Find the purple bar and compare it with every other bar."],
    tags: ["bar-graph", "complete-the-text"],
    solution: "The purple bar (58 visits per hour) is the tallest; yellow is 46, white 31, red 12. Choice B is accurate.",
    passageEvidence: "\"Her observations showed that purple flowers ______\"",
    dataEvidence: "Purple 58 > Yellow 46 > White 31 > Red 12.",
  }, [
    "received fewer visits per hour than yellow flowers did.",
    "received more visits per hour than flowers of any other color.",
    "received the same number of visits per hour as yellow flowers.",
    "received fewer visits per hour than red flowers did.",
  ], "B", {
    A: "Purple (58) received more visits than yellow (46), not fewer.",
    C: "Purple received 58 visits per hour and yellow 46 — not the same.",
    D: "Red flowers received the fewest visits (12), far fewer than purple's 58.",
  }, (d) => {
    check([...rows(d)].sort((a, b) => n(b.visits) - n(a.visits))[0]!.color === "Purple", "purple top");
    return "received more visits per hour than flowers of any other color.";
  }),

  mc({
    slug: "commute-mode-change", title: "How a city's commuters changed in ten years", topic: "bar-graphs", skill: "bar-groups",
    difficulty: 2, type: "passage_graph",
    objective: "Choose grouped-bar data that support both parts of a claim about change.",
    passage: "After a city built a network of protected bike lanes, transportation planner Rafael Ortiz compared commuter surveys from 2015 and 2025. Ortiz claims that the share of commuters who cycled to work nearly tripled over the decade while the share who drove declined.",
    question: PROMPT.supportGraph,
    datasets: [{
      key: "modes", title: "Share of Commuters by Main Travel Mode",
      columns: [col("mode", "Travel mode", "text"), col("y2015", "2015 (%)", "percent"), col("y2025", "2025 (%)", "percent")],
      rows: [
        { mode: "Car", y2015: 71, y2025: 58 }, { mode: "Bus", y2015: 14, y2025: 17 },
        { mode: "Bicycle", y2015: 4, y2025: 11 }, { mode: "Walking", y2015: 11, y2025: 14 },
      ],
    }],
    viz: [bar("modes", "mode", ["y2015", "y2025"], "Share of commuters (%)")],
    hints: ["The claim has two parts: cycling nearly tripled, and driving declined.", "Toggle each year to compare the bars for bicycle and car."],
    tags: ["grouped-bars", "support-claim"],
    solution: "Cycling rose from 4% to 11% (nearly three times as large) and driving fell from 71% to 58%. Choice C gives both changes, supporting both parts of the claim.",
    passageEvidence: "\"the share of commuters who cycled… nearly tripled… while the share who drove declined\"",
    dataEvidence: "Bicycle 4% → 11%; Car 71% → 58%.",
  }, [
    "Driving remained the most common way to commute in both 2015 and 2025.",
    "The share of commuters who took the bus rose from 14% in 2015 to 17% in 2025.",
    "The share of commuters who cycled rose from 4% in 2015 to 11% in 2025, while the share who drove fell from 71% to 58%.",
    "In 2025, a greater share of commuters cycled than took the bus.",
  ], "C", {
    A: "Accurate, but it doesn't show cycling growth or the decline in driving.",
    B: "Accurate, but bus commuting isn't part of the claim.",
    D: "Inaccurate: in 2025, 11% cycled and 17% took the bus.",
  }, (d) => {
    const bike = row(d, "mode", "Bicycle"), car = row(d, "mode", "Car");
    const ratio = n(bike.y2025) / n(bike.y2015);
    check(ratio > 2.5 && ratio < 3.05, `near triple ${ratio}`);
    check(n(car.y2025) < n(car.y2015), "car declined");
    check(n(bike.y2025) < n(row(d, "mode", "Bus").y2025), "D false");
    return "The share of commuters who cycled rose from 4% in 2015 to 11% in 2025, while the share who drove fell from 71% to 58%.";
  }),

  mc({
    slug: "dictionary-word-sources", title: "Spoken versus written sources for a dictionary", topic: "bar-graphs", skill: "bar-read",
    difficulty: 2, type: "passage_graph",
    objective: "Combine bars into the groups a claim compares.",
    passage: "Lexicographer Tomas Weller led a project to document words used in a regional dialect. Each new dictionary entry was traced to the source where the team first recorded it. Weller argues that spoken sources (interviews and radio broadcasts) contributed more new entries than written sources (letters and newspapers) did.",
    question: PROMPT.supportGraph,
    datasets: [{
      key: "sources", title: "New Dictionary Entries by Source",
      columns: [col("source", "Source", "text"), col("entries", "New entries")],
      rows: [{ source: "Interviews", entries: 140 }, { source: "Letters", entries: 95 }, { source: "Newspapers", entries: 60 }, { source: "Radio", entries: 35 }],
    }],
    viz: [bar("sources", "source", ["entries"], "New entries")],
    hints: ["Add the two spoken sources together and the two written sources together.", "Inspect each bar to read its exact value."],
    tags: ["bar-graph", "support-claim"],
    solution: "Spoken: interviews 140 + radio 35 = 175. Written: letters 95 + newspapers 60 = 155. Choice D compares the two groups exactly as the argument does.",
    passageEvidence: "\"spoken sources (interviews and radio broadcasts) contributed more… than written sources (letters and newspapers)\"",
    dataEvidence: "140 + 35 = 175 spoken vs 95 + 60 = 155 written.",
  }, [
    "Interviews contributed more new entries than any other single source.",
    "Letters contributed more new entries than newspapers and radio broadcasts combined.",
    "Radio broadcasts contributed fewer new entries than any other source.",
    "Interviews and radio broadcasts together contributed 175 new entries, compared with 155 from letters and newspapers.",
  ], "D", {
    A: "Accurate, but one spoken source alone doesn't show that spoken sources as a group outnumbered written ones.",
    B: "Inaccurate: letters (95) equal newspapers plus radio (60 + 35 = 95); they are not greater.",
    C: "Accurate, but radio is a spoken source, so this fact, if anything, works against the argument.",
  }, (d) => {
    const v = (s: string) => n(row(d, "source", s).entries);
    check(v("Interviews") + v("Radio") === 175 && v("Letters") + v("Newspapers") === 155, "sums");
    check(v("Letters") === v("Newspapers") + v("Radio"), "B false (equal)");
    return "Interviews and radio broadcasts together contributed 175 new entries, compared with 155 from letters and newspapers.";
  }),

  mc({
    slug: "teen-sleep-gap", title: "School-night and weekend sleep by grade", topic: "bar-graphs", skill: "bar-groups",
    difficulty: 3, type: "passage_graph",
    objective: "Distinguish data that show a widening gap from data that only show a difference.",
    passage: "Sleep researcher Hannah Okoye surveyed students in grades 9 through 12 about how long they sleep on school nights and on weekend nights. Okoye claims that the gap between weekend and school-night sleep widened with each successive grade.",
    question: PROMPT.supportGraph,
    datasets: [{
      key: "sleep", title: "Average Nightly Sleep (hours) by Grade",
      columns: [col("grade", "Grade", "text"), col("school", "School nights (h)", "number", "h"), col("weekend", "Weekend nights (h)", "number", "h")],
      rows: [
        { grade: "Grade 9", school: 7.6, weekend: 9.1 }, { grade: "Grade 10", school: 7.2, weekend: 9.0 },
        { grade: "Grade 11", school: 6.8, weekend: 8.9 }, { grade: "Grade 12", school: 6.5, weekend: 9.2 },
      ],
    }],
    viz: [bar("sleep", "grade", ["school", "weekend"], "Hours of sleep")],
    hints: ["For each grade, subtract school-night sleep from weekend sleep.", "Does the difference grow every time?"],
    tags: ["grouped-bars", "support-claim", "trend"],
    solution: "Weekend minus school-night sleep: grade 9 = 1.5 h, grade 10 = 1.8 h, grade 11 = 2.1 h, grade 12 = 2.7 h. The gap grows at every grade, which is exactly what choice B shows.",
    passageEvidence: "\"the gap… widened with each successive grade\" — the evidence must show the gap at each grade growing.",
    dataEvidence: "Gaps: 1.5, 1.8, 2.1, 2.7 hours.",
  }, [
    "Students in every grade slept more on weekend nights than on school nights.",
    "The difference between weekend and school-night sleep grew from 1.5 hours in grade 9 to 1.8, 2.1, and 2.7 hours in grades 10, 11, and 12.",
    "Average school-night sleep decreased from 7.6 hours in grade 9 to 6.5 hours in grade 12.",
    "Average weekend sleep was highest for students in grade 9.",
  ], "B", {
    A: "Accurate, but a gap existing in every grade doesn't show it widening.",
    C: "Accurate, but it describes only school-night sleep, not the gap between the two.",
    D: "Inaccurate: weekend sleep was highest in grade 12 (9.2 hours).",
  }, (d) => {
    const gaps = rows(d).map((r) => Math.round((n(r.weekend) - n(r.school)) * 10) / 10);
    check(JSON.stringify(gaps) === JSON.stringify([1.5, 1.8, 2.1, 2.7]), `gaps ${gaps}`);
    check([...rows(d)].sort((a, b) => n(b.weekend) - n(a.weekend))[0]!.grade === "Grade 12", "D false");
    return "The difference between weekend and school-night sleep grew from 1.5 hours in grade 9 to 1.8, 2.1, and 2.7 hours in grades 10, 11, and 12.";
  }),

  // ======================================================== 4. LINE GRAPHS
  mc({
    slug: "ferry-route-ridership", title: "Ferry ridership over a summer", topic: "line-graphs", skill: "line-compare",
    difficulty: 1, type: "passage_graph",
    objective: "Track each line across every month to find the one that fits a condition.",
    passage: "A coastal transit agency operates four ferry routes. The graph shows the average number of daily riders, in hundreds, on each route from May through July. An agency analyst notes that the only route whose ridership increased from May to June and again from June to July was ______",
    question: PROMPT.completeGraph,
    datasets: [{
      key: "ferries", title: "Average Daily Ferry Riders (hundreds), May–July",
      columns: [col("month", "Month", "text"), col("north", "North Harbor"), col("island", "Island Loop"), col("bay", "Bay Express"), col("point", "Point Line")],
      rows: [
        { month: "May", north: 12.5, island: 9.8, bay: 13.1, point: 7.2 },
        { month: "June", north: 14.0, island: 11.6, bay: 13.5, point: 8.0 },
        { month: "July", north: 13.2, island: 12.4, bay: 12.9, point: 7.7 },
      ],
    }],
    viz: [line("ferries", "month", ["north", "island", "bay", "point"], "Riders (hundreds)")],
    hints: ["Toggle lines off so you can follow one route at a time.", "A route must rise twice: May→June AND June→July."],
    tags: ["line-graph", "complete-the-text"],
    solution: "Island Loop rose from 9.8 to 11.6 to 12.4. North Harbor, Bay Express and Point Line each rose in June but fell in July. Choice B is correct.",
    passageEvidence: "\"increased from May to June and again from June to July\"",
    dataEvidence: "Island Loop: 9.8 → 11.6 → 12.4 (rises both times).",
  }, ["the North Harbor route.", "the Island Loop route.", "the Bay Express route.", "the Point Line route."], "B", {
    A: "North Harbor rose in June (14.0) but fell in July (13.2).",
    C: "Bay Express rose slightly in June (13.5) but fell in July (12.9).",
    D: "Point Line rose in June (8.0) but fell in July (7.7).",
  }, (d) => {
    const r = rows(d);
    const names: Record<string, string> = { north: "the North Harbor route.", island: "the Island Loop route.", bay: "the Bay Express route.", point: "the Point Line route." };
    const rising = Object.keys(names).filter((k) => n(r[1]![k]) > n(r[0]![k]) && n(r[2]![k]) > n(r[1]![k]));
    check(rising.length === 1, `rising ${rising}`);
    return names[rising[0]!]!;
  }),

  mc({
    slug: "solar-overtakes-coal", title: "When solar overtook coal", topic: "line-graphs", skill: "line-compare",
    difficulty: 2, type: "passage_graph",
    objective: "Find where two lines cross on a line graph.",
    passage: "Energy analyst Mei Tanaka tracked the share of a state's electricity generated from coal and from solar power between 2016 and 2024. Coal's share fell steadily while solar's grew. According to the graph, solar power first provided a larger share of the state's electricity than coal did in ______",
    question: PROMPT.completeGraph,
    datasets: [{
      key: "power", title: "Share of State Electricity by Source (%)",
      columns: [col("year", "Year", "text"), col("coal", "Coal (%)", "percent"), col("solar", "Solar (%)", "percent")],
      rows: [
        { year: "2016", coal: 48, solar: 3 }, { year: "2017", coal: 44, solar: 5 }, { year: "2018", coal: 41, solar: 8 },
        { year: "2019", coal: 37, solar: 11 }, { year: "2020", coal: 33, solar: 15 }, { year: "2021", coal: 29, solar: 19 },
        { year: "2022", coal: 26, solar: 24 }, { year: "2023", coal: 22, solar: 28 }, { year: "2024", coal: 19, solar: 33 },
      ],
    }],
    viz: [line("power", "year", ["coal", "solar"], "Share of electricity (%)", "Year")],
    hints: ["Find the first year where the solar line is above the coal line.", "Inspect 2022 and 2023 closely — the lines are near each other."],
    tags: ["line-graph", "complete-the-text"],
    solution: "In 2022 coal (26%) still exceeded solar (24%). In 2023 solar (28%) exceeded coal (22%) for the first time. Choice C is correct.",
    passageEvidence: "\"solar power first provided a larger share… than coal did in ______\"",
    dataEvidence: "2022: coal 26 vs solar 24. 2023: coal 22 vs solar 28.",
  }, ["2021.", "2022.", "2023.", "2024."], "C", {
    A: "In 2021 coal (29%) was still well above solar (19%).",
    B: "In 2022 the lines were close, but coal (26%) was still above solar (24%).",
    D: "Solar exceeded coal in 2024, but it had already done so in 2023, so 2024 wasn't the first year.",
  }, (d) => {
    const first = rows(d).find((r) => n(r.solar) > n(r.coal))!;
    check(first.year === "2023", `first ${first.year}`);
    return "2023.";
  }),

  mc({
    slug: "swallow-arrival-dates", title: "Earlier spring arrivals of swallows", topic: "line-graphs", skill: "line-trend",
    difficulty: 2, type: "passage_graph",
    objective: "Choose data that capture a trend across every point, not just the endpoints.",
    passage: "Volunteers have recorded the first spring sightings of barn swallows at a wetland reserve for five decades. Naturalist Owen Brightwater claims that the birds' average arrival date became earlier in every decade from the 1980s to the 2020s.",
    question: PROMPT.supportGraph,
    datasets: [{
      key: "arrivals", title: "Average Arrival Date of Barn Swallows (days after March 1)",
      columns: [col("decade", "Decade", "text"), col("days", "Days after March 1")],
      rows: [{ decade: "1980s", days: 48 }, { decade: "1990s", days: 45 }, { decade: "2000s", days: 41 }, { decade: "2010s", days: 38 }, { decade: "2020s", days: 35 }],
    }],
    viz: [line("arrivals", "decade", ["days"], "Days after March 1", "Decade")],
    hints: ["Fewer days after March 1 means an EARLIER arrival.", "\"Every decade\" — check each step, not just the first and last."],
    tags: ["line-graph", "support-claim", "trend"],
    solution: "Arrival moved from 48 to 45 to 41 to 38 to 35 days after March 1 — earlier at every step. Choice A states both the overall change and that it occurred in every decade.",
    passageEvidence: "\"became earlier in every decade\"",
    dataEvidence: "48 → 45 → 41 → 38 → 35.",
  }, [
    "The average arrival date moved from 48 days after March 1 in the 1980s to 35 days after March 1 in the 2020s, becoming earlier in every decade.",
    "The average arrival date was later in the 2020s than in the 1980s.",
    "The average arrival date changed by the same number of days from each decade to the next.",
    "The earliest average arrival date shown is for the 1980s.",
  ], "A", {
    B: "Inaccurate: 35 days after March 1 (2020s) is earlier than 48 days (1980s).",
    C: "Inaccurate: the changes were 3, 4, 3, and 3 days.",
    D: "Inaccurate: the 1980s had the latest arrival (48 days); the 2020s had the earliest.",
  }, (d) => {
    const v = rows(d).map((r) => n(r.days));
    check(v.every((x, i) => i === 0 || x < v[i - 1]!), "strictly earlier");
    check(new Set(v.slice(1).map((x, i) => v[i]! - x)).size > 1, "C false");
    return "The average arrival date moved from 48 days after March 1 in the 1980s to 35 days after March 1 in the 2020s, becoming earlier in every decade.";
  }),

  mc({
    slug: "vocabulary-methods-weeks", title: "Two ways to learn vocabulary", topic: "line-graphs", skill: "line-compare",
    difficulty: 3, type: "passage_graph",
    objective: "Support a multi-part claim about two lines that cross.",
    passage: "Linguist Rosa Delgado compared two ways of learning new vocabulary over five weeks: studying flashcards and reading the words in context. Delgado claims that although the flashcard group scored higher at first, the context group overtook it and gained more over the five weeks.",
    question: PROMPT.supportGraph,
    datasets: [{
      key: "vocab", title: "Average Weekly Vocabulary Quiz Scores",
      columns: [col("week", "Week", "text"), col("flash", "Flashcards"), col("context", "Reading in context")],
      rows: [
        { week: "Week 1", flash: 62, context: 58 }, { week: "Week 2", flash: 66, context: 64 }, { week: "Week 3", flash: 69, context: 70 },
        { week: "Week 4", flash: 71, context: 75 }, { week: "Week 5", flash: 72, context: 80 },
      ],
    }],
    viz: [line("vocab", "week", ["flash", "context"], "Quiz score")],
    hints: ["The claim has three parts: flashcards ahead at first, context group overtakes, context group gains more.", "Compute each group's gain from week 1 to week 5."],
    tags: ["line-graph", "support-claim", "multi-part"],
    solution: "Flashcards led in weeks 1–2 (62 vs 58, 66 vs 64); context led in weeks 3–5 (70 vs 69, 75 vs 71, 80 vs 72). Gains: context 80 − 58 = 22, flashcards 72 − 62 = 10. Only choice D covers all three parts.",
    passageEvidence: "\"although the flashcard group scored higher at first, the context group overtook it and gained more\"",
    dataEvidence: "Leads: flashcards weeks 1–2, context weeks 3–5. Gains: 22 vs 10.",
  }, [
    "The context group's average score reached 80 in week 5.",
    "The flashcard group's average score rose every week.",
    "Both groups had the same average score in week 3.",
    "The flashcard group scored higher in weeks 1 and 2, but the context group scored higher in weeks 3 through 5 and improved by 22 points overall, compared with 10 points for the flashcard group.",
  ], "D", {
    A: "Accurate, but a single score doesn't show the early flashcard lead, the overtaking, or the larger gain.",
    B: "Accurate, but it describes only the flashcard group.",
    C: "Inaccurate: in week 3 the context group scored 70 and the flashcard group 69.",
  }, (d) => {
    const r = rows(d);
    check(n(r[0]!.flash) > n(r[0]!.context) && n(r[1]!.flash) > n(r[1]!.context), "flash leads early");
    check(r.slice(2).every((x) => n(x.context) > n(x.flash)), "context leads 3–5");
    check(n(r[4]!.context) - n(r[0]!.context) === 22 && n(r[4]!.flash) - n(r[0]!.flash) === 10, "gains");
    return "The flashcard group scored higher in weeks 1 and 2, but the context group scored higher in weeks 3 through 5 and improved by 22 points overall, compared with 10 points for the flashcard group.";
  }),

  // ======================================================== 5. SCATTERPLOTS
  mc({
    slug: "lake-size-fish-species", title: "Lake size and fish diversity", topic: "scatterplots", skill: "scatter-relationship",
    difficulty: 2, type: "passage_graph",
    objective: "Describe the overall relationship shown in a scatterplot.",
    passage: "Limnologist Erik Sandvold surveyed eight lakes in a mountain watershed, recording each lake's surface area and the number of fish species living in it. Sandvold claims that larger lakes in the watershed tend to support more fish species.",
    question: PROMPT.supportGraph,
    datasets: [{
      key: "lakes", title: "Lake Area and Number of Fish Species",
      columns: [col("lake", "Lake", "text"), col("area", "Surface area (km²)", "number", "km²"), col("species", "Fish species")],
      rows: [
        { lake: "Lake A", area: 2, species: 8 }, { lake: "Lake B", area: 4, species: 11 }, { lake: "Lake C", area: 5, species: 12 }, { lake: "Lake D", area: 7, species: 15 },
        { lake: "Lake E", area: 9, species: 17 }, { lake: "Lake F", area: 11, species: 20 }, { lake: "Lake G", area: 13, species: 21 }, { lake: "Lake H", area: 15, species: 25 },
      ],
    }],
    viz: [scatter("lakes", "area", "species", "Surface area (km²)", "Fish species", "lake", true)],
    hints: ["Look at the overall direction of the points from left to right."],
    tags: ["scatterplot", "support-claim", "relationship"],
    solution: "As surface area increases, the number of species rises — from 8 species in the smallest lake (2 km²) to 25 in the largest (15 km²) — with points close to an upward line. Choice C supports the claim.",
    passageEvidence: "\"larger lakes… tend to support more fish species\"",
    dataEvidence: "Smallest lake: 2 km², 8 species. Largest: 15 km², 25 species. Upward trend throughout.",
  }, [
    "Every lake larger than 10 km² had more than 25 fish species.",
    "The number of fish species decreased as lake area increased.",
    "Lakes with larger areas generally had more fish species, with the largest lake (15 km²) having 25 species and the smallest (2 km²) having 8.",
    "Two of the lakes had the same surface area but different numbers of fish species.",
  ], "C", {
    A: "Inaccurate: the lakes over 10 km² had 20, 21 and 25 species — none had more than 25.",
    B: "Inaccurate: the trend is upward, not downward.",
    D: "Inaccurate: every lake has a different surface area.",
  }, (d) => {
    const fit = linearRegression(rows(d).map((r) => ({ x: n(r.area), y: n(r.species) })))!;
    check(fit.r > 0.95, "strong positive");
    check(!rows(d).some((r) => n(r.area) > 10 && n(r.species) > 25), "A false");
    check(new Set(rows(d).map((r) => r.area)).size === rows(d).length, "D false");
    return "Lakes with larger areas generally had more fish species, with the largest lake (15 km²) having 25 species and the smallest (2 km²) having 8.";
  }),

  mc({
    slug: "practice-hours-ratings", title: "Practice time and performance ratings", topic: "scatterplots", skill: "scatter-exception",
    difficulty: 3, type: "passage_graph",
    objective: "Find the single data point that contradicts an absolute (\"every\") claim.",
    passage: "Music teacher Leonie Brandt recorded how many hours per week nine students practiced and the rating (out of 100) each received from judges at a regional festival. Brandt claims that every student who practiced more than 10 hours per week received a rating above 80.",
    question: PROMPT.weakenGraph,
    datasets: [{
      key: "practice", title: "Weekly Practice and Festival Rating",
      columns: [col("student", "Student", "text"), col("hours", "Practice (hours/week)", "number", "h"), col("rating", "Festival rating")],
      rows: [
        { student: "S1", hours: 4, rating: 62 }, { student: "S2", hours: 6, rating: 68 }, { student: "S3", hours: 8, rating: 71 },
        { student: "S4", hours: 9, rating: 75 }, { student: "S5", hours: 11, rating: 84 }, { student: "S6", hours: 12, rating: 86 },
        { student: "S7", hours: 14, rating: 79 }, { student: "S8", hours: 15, rating: 91 }, { student: "S9", hours: 17, rating: 93 },
      ],
    }],
    viz: [scatter("practice", "hours", "rating", "Practice (hours per week)", "Festival rating", "student")],
    hints: ["An \"every\" claim is weakened by a single counterexample.", "Look only at students to the right of 10 hours. Is any of them at or below 80?"],
    tags: ["scatterplot", "weaken-claim", "counterexample"],
    solution: "The claim covers students who practiced more than 10 hours. Student S7 practiced 14 hours but received 79, which is not above 80. One counterexample directly weakens an \"every\" claim, so choice B is correct.",
    passageEvidence: "\"every student who practiced more than 10 hours per week received a rating above 80\"",
    dataEvidence: "S7: 14 hours, rating 79.",
  }, [
    "One student practiced 4 hours per week and received a rating of 62.",
    "One student practiced 14 hours per week and received a rating of 79.",
    "The student who practiced the most hours per week received the highest rating, 93.",
    "In general, ratings were higher for students who practiced more hours per week.",
  ], "B", {
    A: "Accurate, but this student practiced fewer than 10 hours, so the claim says nothing about them.",
    C: "Accurate, but it is consistent with the claim rather than weakening it.",
    D: "Accurate, but a general upward trend is consistent with the claim.",
  }, (d) => {
    const exceptions = rows(d).filter((r) => n(r.hours) > 10 && n(r.rating) <= 80);
    check(exceptions.length === 1 && exceptions[0]!.hours === 14 && exceptions[0]!.rating === 79, "single exception");
    return "One student practiced 14 hours per week and received a rating of 79.";
  }),

  mc({
    slug: "screen-time-sleep-schools", title: "Screen time and sleep across schools", topic: "scatterplots", skill: "scatter-relationship",
    difficulty: 2, type: "passage_graph",
    objective: "Describe a negative relationship accurately using the data's range.",
    passage: "Public-health researcher Imani Clarke surveyed students at eight middle schools about their average daily recreational screen time and their average nightly sleep. Clarke observes that schools where students reported more screen time tended to be schools where students reported ______",
    question: PROMPT.completeGraph,
    datasets: [{
      key: "screens", title: "Average Screen Time and Sleep at Eight Schools",
      columns: [col("school", "School", "text"), col("screen", "Screen time (h/day)", "number", "h"), col("sleep", "Sleep (h/night)", "number", "h")],
      rows: [
        { school: "School 1", screen: 3.1, sleep: 8.2 }, { school: "School 2", screen: 3.8, sleep: 8.0 }, { school: "School 3", screen: 4.2, sleep: 7.7 },
        { school: "School 4", screen: 4.9, sleep: 7.6 }, { school: "School 5", screen: 5.5, sleep: 7.2 }, { school: "School 6", screen: 6.0, sleep: 7.1 },
        { school: "School 7", screen: 6.8, sleep: 6.8 }, { school: "School 8", screen: 7.4, sleep: 6.5 },
      ],
    }],
    viz: [scatter("screens", "screen", "sleep", "Screen time (hours per day)", "Sleep (hours per night)", "school", true)],
    hints: ["Which way do the points slope?"],
    tags: ["scatterplot", "complete-the-text", "relationship"],
    solution: "As screen time rises from about 3 to about 7.5 hours a day, average sleep falls from about 8.2 to about 6.5 hours — a negative association. Choice A completes the observation accurately.",
    passageEvidence: "\"schools where students reported more screen time tended to be schools where students reported ______\"",
    dataEvidence: "School 1: 3.1 h screen, 8.2 h sleep. School 8: 7.4 h screen, 6.5 h sleep.",
  }, [
    "less sleep, with average sleep falling from about 8.2 hours to about 6.5 hours as average screen time rose from about 3 hours to about 7.5 hours.",
    "more sleep, since the school with the most screen time also reported the most sleep.",
    "at least 7 hours of sleep per night, as did students at every school in the survey.",
    "the same amount of sleep, since sleep varied by less than half an hour across the schools.",
  ], "A", {
    B: "Inaccurate: the school with the most screen time (7.4 h) reported the least sleep (6.5 h).",
    C: "Inaccurate: Schools 7 and 8 averaged less than 7 hours of sleep.",
    D: "Inaccurate: sleep ranged from 6.5 to 8.2 hours, a difference of 1.7 hours.",
  }, (d) => {
    const fit = linearRegression(rows(d).map((r) => ({ x: n(r.screen), y: n(r.sleep) })))!;
    check(fit.r < -0.95, "strong negative");
    check(rows(d).some((r) => n(r.sleep) < 7), "C false");
    return "less sleep, with average sleep falling from about 8.2 hours to about 6.5 hours as average screen time rose from about 3 hours to about 7.5 hours.";
  }),

  // ======================================================== 6. PERCENTAGES & PROPORTIONS
  mc({
    slug: "bike-lane-survey", title: "Support for a bike lane by neighborhood", topic: "percentages", skill: "percent-share",
    difficulty: 2, type: "passage_table",
    objective: "Use counts to support a claim about an overall majority and a local exception.",
    passage: "A city council surveyed 400 residents about a proposed bike lane on Main Street. Council member Jordan Pike claims that a majority of the residents surveyed supported the lane, although support was not a majority in every neighborhood.",
    question: PROMPT.supportTable,
    datasets: [{
      key: "survey", title: "Bike Lane Survey Responses",
      columns: [col("area", "Neighborhood", "text"), col("surveyed", "Residents surveyed"), col("support", "Residents in support")],
      rows: [
        { area: "North", surveyed: 120, support: 78 }, { area: "South", surveyed: 90, support: 36 },
        { area: "East", surveyed: 110, support: 66 }, { area: "West", surveyed: 80, support: 52 },
      ],
    }],
    viz: [table("survey", "area"), bar("survey", "area", ["surveyed", "support"], "Residents")],
    hints: ["Add up supporters across all neighborhoods and compare with half of 400.", "Which neighborhood had fewer than half its residents in support?"],
    tags: ["table", "support-claim", "percent"],
    solution: "Supporters total 78 + 36 + 66 + 52 = 232 of 400 (58%) — a majority. In South only 36 of 90 (40%) supported the lane — not a majority. Choice D supports both parts of the claim.",
    passageEvidence: "\"a majority of the residents surveyed supported the lane, although support was not a majority in every neighborhood\"",
    dataEvidence: "Total support 232/400 = 58%. South 36/90 = 40%.",
  }, [
    "North and West had the same rate of support, 65%.",
    "More residents supported the lane in East than in West.",
    "More than half of the residents surveyed in every neighborhood supported the lane.",
    "232 of the 400 residents surveyed supported the lane, but only 36 of the 90 residents surveyed in South did.",
  ], "D", {
    A: "Accurate (78/120 and 52/80 both equal 65%), but it doesn't address the overall majority or the exception.",
    B: "Accurate (66 vs 52), but irrelevant to either part of the claim.",
    C: "Inaccurate: in South, 36 of 90 (40%) supported the lane.",
  }, (d) => {
    const total = rows(d).reduce((a, r) => a + n(r.support), 0), surveyed = rows(d).reduce((a, r) => a + n(r.surveyed), 0);
    check(total === 232 && surveyed === 400 && total / surveyed > 0.5, "overall majority");
    const south = row(d, "area", "South");
    check(n(south.support) / n(south.surveyed) < 0.5, "South exception");
    check(n(row(d, "area", "North").support) / 120 === n(row(d, "area", "West").support) / 80, "A accurate");
    return "232 of the 400 residents surveyed supported the lane, but only 36 of the 90 residents surveyed in South did.";
  }),

  mc({
    slug: "program-enrollment-growth", title: "Which program grew fastest?", topic: "percentages", skill: "percent-change",
    difficulty: 3, type: "passage_table",
    objective: "Distinguish percentage growth from growth in raw numbers.",
    passage: "A public library compared enrollment in four after-school programs in 2023 and 2024. Program director Nadia Haddad claims that the chess program grew by a larger percentage than any other program, even though it gained fewer new members than the coding club did.",
    question: PROMPT.supportTable,
    datasets: [{
      key: "programs", title: "Program Enrollment, 2023 and 2024",
      columns: [col("program", "Program", "text"), col("y2023", "2023 enrollment"), col("y2024", "2024 enrollment")],
      rows: [
        { program: "Coding club", y2023: 20, y2024: 35 }, { program: "Book club", y2023: 60, y2024: 78 },
        { program: "Art workshop", y2023: 45, y2024: 54 }, { program: "Chess", y2023: 10, y2024: 18 },
      ],
    }],
    viz: [table("programs", "program")],
    hints: ["Percent growth = (2024 − 2023) ÷ 2023.", "The claim also says chess gained FEWER new members than coding."],
    tags: ["table", "support-claim", "percent-change"],
    solution: "Chess grew from 10 to 18 (+8, an 80% increase); coding grew from 20 to 35 (+15, a 75% increase); book club +30%; art +20%. Choice A shows chess's larger percentage growth and smaller gain in members compared with coding — both parts of the claim.",
    passageEvidence: "\"grew by a larger percentage than any other program, even though it gained fewer new members than the coding club\"",
    dataEvidence: "Chess +8 (80%), Coding +15 (75%), Book +18 (30%), Art +9 (20%).",
  }, [
    "Chess enrollment grew by 80%, from 10 to 18 members, while coding club enrollment grew by 75%, from 20 to 35 members.",
    "The book club gained the most new members of any program, 18.",
    "The coding club had more members than the chess program in both 2023 and 2024.",
    "Art workshop enrollment grew by a larger percentage than book club enrollment did.",
  ], "A", {
    B: "Accurate, but it doesn't address chess's percentage growth.",
    C: "Accurate, but enrollment size isn't what the claim compares.",
    D: "Inaccurate: art grew 20% and the book club grew 30%.",
  }, (d) => {
    const pct = (p: string) => { const r = row(d, "program", p); return (n(r.y2024) - n(r.y2023)) / n(r.y2023); };
    check([...rows(d)].sort((a, b) => pct(String(b.program)) - pct(String(a.program)))[0]!.program === "Chess", "chess top %");
    const gain = (p: string) => { const r = row(d, "program", p); return n(r.y2024) - n(r.y2023); };
    check(gain("Chess") < gain("Coding club") && Math.round(pct("Chess") * 100) === 80 && Math.round(pct("Coding club") * 100) === 75, "chess facts");
    check(pct("Art workshop") < pct("Book club"), "D false");
    return "Chess enrollment grew by 80%, from 10 to 18 members, while coding club enrollment grew by 75%, from 20 to 35 members.";
  }),

  mc({
    slug: "household-waste-share", title: "What households throw away", topic: "percentages", skill: "percent-share",
    difficulty: 2, type: "passage_graph",
    objective: "Combine shares of a whole to support a claim about \"more than half.\"",
    passage: "A town's sustainability office sorted a sample of household trash to find out what it contained by weight. Sustainability officer Ben Adeyemi claims that food waste and paper — materials the town could compost or recycle locally — together make up more than half of household waste.",
    question: PROMPT.supportGraph,
    datasets: [{
      key: "waste", title: "Composition of Household Waste by Weight",
      columns: [col("material", "Material", "text"), col("share", "Share of waste (%)", "percent")],
      rows: [
        { material: "Food", share: 34 }, { material: "Paper", share: 22 }, { material: "Plastic", share: 18 },
        { material: "Glass", share: 7 }, { material: "Metal", share: 5 }, { material: "Other", share: 14 },
      ],
    }],
    viz: [bar("waste", "material", ["share"], "Share of waste (%)")],
    hints: ["Add the food and paper bars.", "\"More than half\" means more than 50%."],
    tags: ["bar-graph", "support-claim", "percent"],
    solution: "Food (34%) + paper (22%) = 56%, which is more than half. Choice C states this combined share directly.",
    passageEvidence: "\"food waste and paper… together make up more than half of household waste\"",
    dataEvidence: "34% + 22% = 56% > 50%.",
  }, [
    "Plastic accounts for more of household waste than glass and metal combined.",
    "Food waste is the largest category of household waste, at 34%.",
    "Food waste and paper together account for 56% of household waste by weight.",
    "Paper and plastic together account for 40% of household waste by weight.",
  ], "C", {
    A: "Accurate (18% > 12%), but plastic isn't part of the claim.",
    B: "Accurate, but 34% on its own isn't more than half; the claim is about food and paper together.",
    D: "Accurate (22% + 18% = 40%), but plastic isn't one of the materials in the claim.",
  }, (d) => {
    const s = (m: string) => n(row(d, "material", m).share);
    check(rows(d).reduce((a, r) => a + n(r.share), 0) === 100, "sums to 100");
    check(s("Food") + s("Paper") === 56, "56");
    return "Food waste and paper together account for 56% of household waste by weight.";
  }),

  // ======================================================== 7. HYPOTHESES
  mc({
    slug: "light-color-plant-growth", title: "Light color and plant growth", topic: "hypotheses", skill: "hypothesis-support",
    difficulty: 2, type: "passage_table",
    objective: "Choose data that support every part of a hypothesis about one group versus the others.",
    passage: "Horticulturist Yuki Mori grew basil seedlings under red, blue, or white light for four weeks. Mori hypothesized that plants grown under blue light would be shorter but have more leaves than plants grown under the other two colors.",
    question: "Which choice best describes data from the table that support Mori's hypothesis?",
    datasets: [{
      key: "light", title: "Basil Seedlings After Four Weeks",
      columns: [col("light", "Light color", "text"), col("height", "Average height (cm)", "number", "cm"), col("leaves", "Average number of leaves")],
      rows: [{ light: "Red", height: 24, leaves: 9 }, { light: "Blue", height: 15, leaves: 14 }, { light: "White", height: 19, leaves: 11 }],
    }],
    viz: [table("light", "light"), bar("light", "light", ["height", "leaves"], "Value")],
    hints: ["The hypothesis has two parts about blue-light plants: shorter AND more leaves."],
    tags: ["table", "hypothesis"],
    solution: "Blue-light plants averaged 15 cm and 14 leaves; red and white averaged at least 19 cm and at most 11 leaves. Choice B shows blue plants were both shorter and leafier — supporting both parts of the hypothesis.",
    passageEvidence: "\"plants grown under blue light would be shorter but have more leaves than plants grown under the other two colors\"",
    dataEvidence: "Blue: 15 cm, 14 leaves. Red: 24 cm, 9. White: 19 cm, 11.",
  }, [
    "Plants grown under red light were the tallest, averaging 24 cm.",
    "Plants grown under blue light averaged 15 cm in height and 14 leaves, while plants grown under the other colors averaged at least 19 cm and at most 11 leaves.",
    "Plants grown under white light had more leaves on average than plants grown under red light.",
    "Plants grown under blue light were taller on average than plants grown under white light.",
  ], "B", {
    A: "Accurate, but it doesn't describe the blue-light plants the hypothesis is about.",
    C: "Accurate (11 vs 9), but it compares the two non-blue groups.",
    D: "Inaccurate: blue-light plants (15 cm) were shorter than white-light plants (19 cm).",
  }, (d) => {
    const blue = row(d, "light", "Blue"), others = rows(d).filter((r) => r.light !== "Blue");
    check(others.every((r) => n(r.height) > n(blue.height) && n(r.leaves) < n(blue.leaves)), "blue shorter & leafier");
    check(Math.min(...others.map((r) => n(r.height))) === 19 && Math.max(...others.map((r) => n(r.leaves))) === 11, "bounds");
    return "Plants grown under blue light averaged 15 cm in height and 14 leaves, while plants grown under the other colors averaged at least 19 cm and at most 11 leaves.";
  }),

  mc({
    slug: "ant-foraging-temperature", title: "Temperature and ant foraging distance", topic: "hypotheses", skill: "hypothesis-weaken",
    difficulty: 3, type: "passage_graph",
    objective: "Identify data that break the pattern a hypothesis predicts.",
    passage: "Entomologist Carlos Ferreira measured how far worker ants traveled from their nest to find food at five different air temperatures. Ferreira hypothesized that ants forage farther from the nest as the temperature rises.",
    question: "Which choice best describes data from the graph that would most directly weaken Ferreira's hypothesis?",
    datasets: [{
      key: "ants", title: "Average Foraging Distance at Different Temperatures",
      columns: [col("temp", "Air temperature (°C)", "text"), col("distance", "Average distance from nest (m)", "number", "m")],
      rows: [{ temp: "15°C", distance: 3.1 }, { temp: "20°C", distance: 4.6 }, { temp: "25°C", distance: 6.2 }, { temp: "30°C", distance: 7.0 }, { temp: "35°C", distance: 4.1 }],
    }],
    viz: [line("ants", "temp", ["distance"], "Distance from nest (m)", "Air temperature")],
    hints: ["The hypothesis predicts distance keeps rising with temperature. Where does the line go down?"],
    tags: ["line-graph", "hypothesis", "weaken-claim"],
    solution: "Distance rose from 3.1 m at 15°C to 7.0 m at 30°C, which fits the hypothesis — but at 35°C it dropped to 4.1 m. A higher temperature with a shorter distance directly contradicts \"farther as the temperature rises,\" so choice D weakens the hypothesis.",
    passageEvidence: "\"ants forage farther from the nest as the temperature rises\"",
    dataEvidence: "30°C: 7.0 m. 35°C: 4.1 m.",
  }, [
    "At 15°C, ants foraged the shortest average distance of any temperature tested, 3.1 meters.",
    "Average foraging distance increased from 3.1 meters at 15°C to 7.0 meters at 30°C.",
    "Ants foraged an average of at least 3 meters from the nest at every temperature tested.",
    "At 35°C, ants foraged an average of 4.1 meters from the nest, a shorter distance than at 25°C or 30°C.",
  ], "D", {
    A: "Accurate, and consistent with the hypothesis — the coldest temperature had the shortest distance.",
    B: "Accurate, and it supports the hypothesis rather than weakening it.",
    C: "Accurate, but it says nothing about how distance changes with temperature.",
  }, (d) => {
    const v = rows(d).map((r) => n(r.distance));
    check(v.slice(0, 4).every((x, i) => i === 0 || x > v[i - 1]!), "rises to 30");
    check(v[4]! < v[3]! && v[4]! < v[2]!, "drop at 35");
    return "At 35°C, ants foraged an average of 4.1 meters from the nest, a shorter distance than at 25°C or 30°C.";
  }),

  mc({
    slug: "music-lyrics-memory", title: "Background music and word recall", topic: "hypotheses", skill: "hypothesis-support",
    difficulty: 2, type: "passage_graph",
    objective: "Select the comparison that isolates the variable named in a hypothesis.",
    passage: "Cognitive psychologist Amara Nwosu asked four groups of students to memorize a list of 30 words, each group studying under a different sound condition. Nwosu hypothesized that music with lyrics interferes with memorization more than music without lyrics does.",
    question: "Which choice best describes data from the graph that support Nwosu's hypothesis?",
    datasets: [{
      key: "recall", title: "Average Number of Words Recalled (out of 30)",
      columns: [col("condition", "Study condition", "text"), col("words", "Words recalled")],
      rows: [{ condition: "Instrumental music", words: 18 }, { condition: "Music with lyrics", words: 12 }, { condition: "Silence", words: 17 }, { condition: "White noise", words: 16 }],
    }],
    viz: [bar("recall", "condition", ["words"], "Words recalled")],
    hints: ["The hypothesis compares music WITH lyrics to music WITHOUT lyrics."],
    tags: ["bar-graph", "hypothesis"],
    solution: "The hypothesis compares music with lyrics to music without lyrics. The lyrics group recalled 12 words; the instrumental group recalled 18. Choice A makes exactly that comparison.",
    passageEvidence: "\"music with lyrics interferes with memorization more than music without lyrics does\"",
    dataEvidence: "Lyrics 12 vs Instrumental 18.",
  }, [
    "Students who studied with music containing lyrics recalled 12 words on average, compared with 18 words for students who studied with instrumental music.",
    "Students who studied in silence recalled an average of 17 words.",
    "Students who studied with white noise recalled fewer words on average than students who studied with instrumental music.",
    "Students who studied with music containing lyrics recalled more words on average than students who studied in silence.",
  ], "A", {
    B: "Accurate, but silence isn't one of the two conditions the hypothesis compares.",
    C: "Accurate (16 vs 18), but white noise isn't music with lyrics.",
    D: "Inaccurate: the lyrics group recalled 12 words; the silence group recalled 17.",
  }, (d) => {
    const w = (c: string) => n(row(d, "condition", c).words);
    check(w("Music with lyrics") < w("Instrumental music"), "lyrics lower");
    check(w("Music with lyrics") < w("Silence"), "D false");
    return "Students who studied with music containing lyrics recalled 12 words on average, compared with 18 words for students who studied with instrumental music.";
  }),

  // ======================================================== 8. COMBINING TEXT & DATA
  mc({
    slug: "tea-bitterness-panel", title: "Is the tea mild? Applying a definition", topic: "text-and-data", skill: "text-condition",
    difficulty: 3, type: "passage_table",
    objective: "Apply a scale and definition given in the text to table values.",
    passage: "A food-science panel tasted four teas and rated bitterness on a scale from 0 (not bitter) to 10 (extremely bitter). The panel describes a tea as \"mild\" if its average bitterness rating is below 4. Each tea was steeped for a different length of time. According to the table, Ridge tea was steeped longer than any other tea, ______",
    question: PROMPT.completeTable,
    datasets: [{
      key: "teas", title: "Average Bitterness Ratings and Steeping Times",
      columns: [col("tea", "Tea", "text"), col("bitterness", "Average bitterness (0–10)"), col("steep", "Steeping time (minutes)", "number", "min")],
      rows: [{ tea: "Jade", bitterness: 2.8, steep: 2 }, { tea: "Amber", bitterness: 5.6, steep: 4 }, { tea: "Ridge", bitterness: 3.9, steep: 5 }, { tea: "Smoke", bitterness: 7.2, steep: 3 }],
    }],
    viz: [table("teas", "tea")],
    hints: ["What does the passage say \"mild\" means?", "Is 3.9 below 4?"],
    tags: ["table", "definition", "complete-the-text"],
    solution: "Ridge was steeped 5 minutes — the longest — but its average bitterness was 3.9, which is below 4, so it still counts as mild under the panel's definition. Choice C is accurate and fits the contrast signaled by the sentence.",
    passageEvidence: "\"The panel describes a tea as 'mild' if its average bitterness rating is below 4.\"",
    dataEvidence: "Ridge: 5 minutes, bitterness 3.9 (< 4).",
  }, [
    "and it was also the most bitter of the four teas.",
    "but Jade was the only tea that met the panel's definition of a mild tea.",
    "yet it still met the panel's definition of a mild tea.",
    "so it was rated more bitter than Amber tea.",
  ], "C", {
    A: "Inaccurate: Smoke (7.2) was the most bitter; Ridge was 3.9.",
    B: "Inaccurate: Ridge (3.9) is also below 4, so Jade wasn't the only mild tea.",
    D: "Inaccurate: Ridge (3.9) was rated less bitter than Amber (5.6).",
  }, (d) => {
    const ridge = row(d, "tea", "Ridge");
    check([...rows(d)].sort((a, b) => n(b.steep) - n(a.steep))[0]!.tea === "Ridge", "longest steep");
    check(n(ridge.bitterness) < 4, "mild");
    check(rows(d).filter((r) => n(r.bitterness) < 4).length === 2, "B false");
    return "yet it still met the panel's definition of a mild tea.";
  }),

  mc({
    slug: "pottery-layers", title: "Reading time in archaeological layers", topic: "text-and-data", skill: "data-illustrates",
    difficulty: 2, type: "passage_table",
    objective: "Connect information in the text (depth = age) with table data to illustrate a finding.",
    passage: "At an excavation site, archaeologist Leila Haddad sorted 100 pottery fragments from each of four soil layers into decorated and plain pieces. Because soil accumulates over time, deeper layers are older than shallower ones. Haddad concluded that decorated pottery became more common over time at the site.",
    question: "Which choice best describes data from the table that support Haddad's conclusion?",
    datasets: [{
      key: "layers", title: "Pottery Fragments by Soil Layer (100 per layer)",
      columns: [col("layer", "Layer (depth)", "text"), col("decorated", "Decorated fragments"), col("plain", "Plain fragments")],
      rows: [
        { layer: "Layer 1 (0–1 m)", decorated: 64, plain: 36 }, { layer: "Layer 2 (1–2 m)", decorated: 47, plain: 53 },
        { layer: "Layer 3 (2–3 m)", decorated: 30, plain: 70 }, { layer: "Layer 4 (3–4 m)", decorated: 18, plain: 82 },
      ],
    }],
    viz: [table("layers", "layer"), bar("layers", "layer", ["decorated", "plain"], "Fragments")],
    hints: ["Which layer is oldest? Which is most recent?", "\"Over time\" means comparing older (deeper) layers with newer (shallower) ones."],
    tags: ["table", "support-claim", "text-and-data"],
    solution: "The deepest (oldest) layer had 18 decorated fragments out of 100; the shallowest (most recent) had 64. Decorated pottery became more common as time passed — choice B links the data to the text's information about depth and age.",
    passageEvidence: "\"deeper layers are older than shallower ones\"",
    dataEvidence: "Decorated: 18 (Layer 4, oldest) → 30 → 47 → 64 (Layer 1, newest).",
  }, [
    "Plain fragments outnumbered decorated fragments in Layer 2.",
    "Decorated fragments made up 18 of the 100 fragments in the deepest layer but 64 of the 100 fragments in the shallowest layer.",
    "Layer 3 contained more plain fragments than Layer 4 did.",
    "Each layer contained the same total number of fragments, 100.",
  ], "B", {
    A: "Accurate (53 vs 47), but a single layer can't show change over time.",
    C: "Inaccurate: Layer 3 had 70 plain fragments; Layer 4 had 82.",
    D: "Accurate, and it makes the layers comparable, but it doesn't show any change in decorated pottery.",
  }, (d) => {
    const dec = rows(d).map((r) => n(r.decorated));
    check(dec.every((x, i) => i === 0 || x < dec[i - 1]!), "decorated falls with depth");
    check(rows(d).every((r) => n(r.decorated) + n(r.plain) === 100), "100 each");
    check(n(rows(d)[2]!.plain) < n(rows(d)[3]!.plain), "C false");
    return "Decorated fragments made up 18 of the 100 fragments in the deepest layer but 64 of the 100 fragments in the shallowest layer.";
  }),

  mc({
    slug: "recycling-program-districts", title: "Did recycling rise in every district?", topic: "text-and-data", skill: "data-illustrates",
    difficulty: 2, type: "passage_table",
    objective: "Find the data that contradict an \"every\" claim.",
    passage: "In 2024 a town launched a curbside recycling program in all four of its districts. A local journalist claims that the program increased the amount of material recycled in every district compared with 2023.",
    question: PROMPT.weakenTable,
    datasets: [{
      key: "recycling", title: "Material Recycled (tons) by District",
      columns: [col("district", "District", "text"), col("y2023", "2023 (tons)"), col("y2024", "2024 (tons)")],
      rows: [
        { district: "Hillcrest", y2023: 410, y2024: 520 }, { district: "Riverside", y2023: 380, y2024: 455 },
        { district: "Old Town", y2023: 295, y2024: 280 }, { district: "Lakeview", y2023: 350, y2024: 395 },
      ],
    }],
    viz: [table("recycling", "district"), bar("recycling", "district", ["y2023", "y2024"], "Tons recycled")],
    hints: ["An \"every district\" claim is weakened by one district where recycling did NOT increase."],
    tags: ["table", "weaken-claim", "counterexample"],
    solution: "Old Town recycled 295 tons in 2023 and only 280 tons in 2024 — a decrease. One district without an increase directly contradicts \"every district,\" so choice C weakens the claim.",
    passageEvidence: "\"increased the amount of material recycled in every district\"",
    dataEvidence: "Old Town: 295 → 280 tons.",
  }, [
    "Hillcrest recycled 410 tons in 2023 and 520 tons in 2024.",
    "Riverside recycled more material than Lakeview did in both years.",
    "Old Town recycled 295 tons in 2023 but only 280 tons in 2024.",
    "The four districts together recycled more material in 2024 than in 2023.",
  ], "C", {
    A: "Accurate, but an increase in Hillcrest supports the claim.",
    B: "Accurate, but comparing two districts doesn't address change in each district.",
    D: "Accurate (1,650 vs 1,435 tons), but an overall increase is consistent with the claim.",
  }, (d) => {
    const down = rows(d).filter((r) => n(r.y2024) <= n(r.y2023));
    check(down.length === 1 && down[0]!.district === "Old Town", "only Old Town");
    const t = (k: string) => rows(d).reduce((a, r) => a + n(r[k]), 0);
    check(t("y2024") > t("y2023"), "D accurate");
    return "Old Town recycled 295 tons in 2023 but only 280 tons in 2024.";
  }),

  // ======================================================== 9. AVOIDING DATA TRAPS
  mc({
    slug: "dams-fish-diversity", title: "Dams and fish species downstream", topic: "data-traps", skill: "true-but-irrelevant",
    difficulty: 2, type: "passage_table",
    objective: "Reject accurate but irrelevant choices; find the data that bear on the claim.",
    passage: "A team of river ecologists counted fish species upstream and downstream of dams on four rivers. The team claims that on each of the four rivers, fewer fish species were found downstream of the dam than upstream.",
    question: PROMPT.weakenTable,
    datasets: [{
      key: "rivers", title: "Fish Species Found Upstream and Downstream of Dams",
      columns: [col("river", "River", "text"), col("up", "Species upstream"), col("down", "Species downstream")],
      rows: [{ river: "Arlo", up: 24, down: 16 }, { river: "Bexley", up: 19, down: 14 }, { river: "Corran", up: 31, down: 22 }, { river: "Dace", up: 15, down: 15 }],
    }],
    viz: [table("rivers", "river")],
    hints: ["Several choices are true. Which one actually conflicts with \"on each of the four rivers\"?"],
    tags: ["table", "weaken-claim", "trap"],
    solution: "The Dace River had 15 species both upstream and downstream — not fewer downstream. That single river contradicts the claim about each river, so choice D weakens it.",
    passageEvidence: "\"on each of the four rivers, fewer fish species were found downstream\"",
    dataEvidence: "Dace: 15 upstream, 15 downstream.",
  }, [
    "The Corran River had more species upstream of its dam than any other river did.",
    "The Arlo River had 8 fewer species downstream of its dam than upstream.",
    "The Bexley River had fewer species upstream of its dam than the Arlo River did.",
    "The Dace River had 15 species both upstream and downstream of its dam.",
  ], "D", {
    A: "Accurate (31), but comparing rivers' upstream counts doesn't test the upstream-versus-downstream claim.",
    B: "Accurate, but it supports the claim rather than weakening it.",
    C: "Accurate (19 vs 24), but irrelevant to whether each river lost species downstream.",
  }, (d) => {
    const exc = rows(d).filter((r) => n(r.down) >= n(r.up));
    check(exc.length === 1 && exc[0]!.river === "Dace", "only Dace");
    return "The Dace River had 15 species both upstream and downstream of its dam.";
  }),

  mc({
    slug: "study-location-survey", title: "What a single survey can show", topic: "data-traps", skill: "overgeneralization",
    difficulty: 3, type: "passage_graph",
    objective: "Avoid conclusions that go beyond the group the data describe.",
    passage: "Student journalist Maya Chen asked 50 students at her high school where they most often study. Chen reports that, among the students she surveyed, ______",
    question: PROMPT.completeGraph,
    datasets: [{
      key: "study", title: "Most Frequent Study Location (50 students surveyed)",
      columns: [col("place", "Location", "text"), col("students", "Number of students")],
      rows: [{ place: "Home", students: 21 }, { place: "Library", students: 18 }, { place: "Café", students: 7 }, { place: "Other", students: 4 }],
    }],
    viz: [bar("study", "place", ["students"], "Number of students")],
    hints: ["Chen surveyed 50 students at ONE school. Which choice stays within that group?", "Does 21 out of 50 count as a majority?"],
    tags: ["bar-graph", "complete-the-text", "overgeneralization"],
    solution: "Home was chosen by 21 of 50 students — more than any other location, though not a majority. Choice B is accurate and stays within the group surveyed. Choice A goes far beyond the data, and C and D misread the bars.",
    passageEvidence: "\"among the students she surveyed\" limits the conclusion to those 50 students.",
    dataEvidence: "Home 21, Library 18, Café 7, Other 4 (total 50).",
  }, [
    "most high school students in the country prefer to study at home.",
    "home was the most frequently chosen study location, selected by 21 of the 50 students.",
    "a majority chose the library as the place they most often study.",
    "more students chose a café than chose the library.",
  ], "B", {
    A: "Overgeneralization: 50 students at one school can't show what most students nationwide prefer — and 21 of 50 isn't \"most\" even within the survey.",
    C: "Inaccurate: 18 of 50 chose the library, which isn't a majority (and home was chosen more often).",
    D: "Inaccurate: 7 students chose a café and 18 chose the library.",
  }, (d) => {
    check(rows(d).reduce((a, r) => a + n(r.students), 0) === 50, "total 50");
    const top = [...rows(d)].sort((a, b) => n(b.students) - n(a.students))[0]!;
    check(top.place === "Home" && n(top.students) === 21 && n(top.students) <= 25, "home top, not majority");
    return "home was the most frequently chosen study location, selected by 21 of the 50 students.";
  }),

  mc({
    slug: "parks-daily-steps", title: "Parks and walking: what the data suggest", topic: "data-traps", skill: "overgeneralization",
    difficulty: 2, type: "passage_graph",
    objective: "Distinguish an association from a causal claim, and check \"every\" claims against each point.",
    passage: "Health researcher Daniel Kim compared nine cities, plotting each city's number of public parks per 10,000 residents against its residents' average number of steps per day. Because Kim observed the cities as they were rather than conducting an experiment, he presents his finding cautiously: these data suggest that ______",
    question: PROMPT.completeGraph,
    datasets: [{
      key: "cities", title: "Parks per 10,000 Residents and Average Daily Steps",
      columns: [col("city", "City", "text"), col("parks", "Parks per 10,000 residents"), col("steps", "Average daily steps")],
      rows: [
        { city: "City 1", parks: 1.2, steps: 5400 }, { city: "City 2", parks: 1.9, steps: 6100 }, { city: "City 3", parks: 2.5, steps: 6600 },
        { city: "City 4", parks: 3.1, steps: 7200 }, { city: "City 5", parks: 3.8, steps: 7000 }, { city: "City 6", parks: 4.4, steps: 8100 },
        { city: "City 7", parks: 5.0, steps: 8800 }, { city: "City 8", parks: 5.6, steps: 8600 }, { city: "City 9", parks: 6.3, steps: 9500 },
      ],
    }],
    viz: [scatter("cities", "parks", "steps", "Parks per 10,000 residents", "Average daily steps", "city", true)],
    hints: ["\"Cautiously\" and \"rather than conducting an experiment\" — can the data show cause?", "Check any \"every city\" claim against each point."],
    tags: ["scatterplot", "complete-the-text", "correlation-causation"],
    solution: "The points rise from left to right: cities with more parks per resident tended to have residents who walked more. Because this is observational, the data show an association, not that parks cause walking. Choice C is accurate and appropriately cautious.",
    passageEvidence: "\"observed the cities as they were rather than conducting an experiment… presents his finding cautiously\"",
    dataEvidence: "1.2 parks → 5,400 steps … 6.3 parks → 9,500 steps; strong upward trend.",
  }, [
    "building more parks in a city will cause its residents to walk more each day.",
    "residents of every city with more than 4 parks per 10,000 residents averaged more than 9,000 steps per day.",
    "cities with more parks per 10,000 residents tended to have residents who took more steps per day.",
    "there is no clear relationship between the number of parks in a city and how much its residents walk.",
  ], "C", {
    A: "A causal claim; observational data like these can't show that parks cause walking, which is why the passage stresses caution.",
    B: "Inaccurate: cities with 4.4, 5.0 and 5.6 parks averaged 8,100, 8,800 and 8,600 steps.",
    D: "Inaccurate: the points show a clear upward trend.",
  }, (d) => {
    const fit = linearRegression(rows(d).map((r) => ({ x: n(r.parks), y: n(r.steps) })))!;
    check(fit.r > 0.95, "strong positive");
    check(rows(d).some((r) => n(r.parks) > 4 && n(r.steps) <= 9000), "B false");
    return "cities with more parks per 10,000 residents tended to have residents who took more steps per day.";
  }),
];

/**
 * Slugs of the original (math-focused) launch questions, in the same order.
 * The Content Studio "Replace launch content" action edits question i in place
 * (new version, same record) from LEGACY_SLUGS[i] to SEED_QUESTIONS[i].
 */
export const LEGACY_SLUGS = [
  "tomato-leaf-spot-resistance", "study-time-by-grade", "library-checkouts-lowest-months", "bus-route-ridership",
  "recycling-paper-vs-metal", "club-membership-percent-increase", "screen-time-mean-of-groups",
  "reservoir-largest-increase", "two-city-temperatures", "cyclist-average-speed", "strong-quarters-revenue",
  "study-hours-slope", "tree-height-prediction", "car-age-resale-value", "ad-spend-outlier-store",
  "paint-mix-equivalent-ratio", "fuel-for-450-miles", "student-teacher-ratio-rule",
  "town-population-growth", "budget-food-transport-share", "grocery-price-increase", "price-increase-simulation",
  "corrected-low-score", "books-read-spread", "siblings-mean-frequency", "heat-wave-typical-temperature",
  "pet-owners-apartment-probability", "spinner-not-blue", "library-reading-margin-of-error",
  "parks-and-wellbeing", "skate-park-support-claim",
] as const;
