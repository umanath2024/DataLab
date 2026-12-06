/**
 * Original SAT DataLab launch content (31 questions). None of these are
 * College Board items; all data is invented and internally consistent.
 *
 * Every question carries a `verify` function that RECOMPUTES the answer from
 * the question's own dataset using the shared question engine. The seed
 * pipeline (verify-questions.ts / questions.test.ts) refuses to emit SQL if
 * any computed answer disagrees with the answer key or the option text.
 */
import type {
  AnswerOption, Dataset, DatasetColumn, Difficulty, QuestionDocument, QuestionType, Visualization,
} from "@satdl/types";
import { mean, median, stdDev, linearRegression, percentChange } from "@satdl/question-engine";

export interface SeedQuestion {
  doc: QuestionDocument;
  /** returns the correct option BODY (multiple choice) or numeric value */
  verify: (doc: QuestionDocument) => string | number;
}

const PSDA = "Problem-Solving and Data Analysis";
const col = (key: string, label: string, type: DatasetColumn["type"] = "number", unit?: string): DatasetColumn => ({ key, label, type, unit: unit ?? null });
const opts = (...bodies: string[]): AnswerOption[] => bodies.map((body, i) => ({ label: String.fromCharCode(65 + i), body }));
const rows = (d: QuestionDocument, i = 0) => d.datasets[i]!.rows;
const num = (v: unknown) => v as number;

interface Base {
  slug: string; title: string; topic: string; skill: string; difficulty: Difficulty; type: QuestionType;
  objective: string; passage?: string; question: string; datasets: Dataset[]; viz: Visualization[];
  hints: string[]; tags: string[];
  solution: string; passageEvidence?: string; dataEvidence: string;
}

function mc(b: Base, options: string[], correct: string, why: Record<string, string>, verify: SeedQuestion["verify"]): SeedQuestion {
  return {
    verify,
    doc: {
      slug: b.slug, title: b.title, satDomain: PSDA, topicSlug: b.topic, skillSlug: b.skill, difficulty: b.difficulty,
      questionType: b.type, accessTier: "free", learningObjective: b.objective, passage: b.passage ?? null,
      questionText: b.question, answerFormat: "multiple_choice", options: opts(...options),
      answerKey: { format: "multiple_choice", correctLabel: correct },
      explanations: { solution: b.solution, passageEvidence: b.passageEvidence ?? null, dataEvidence: b.dataEvidence, options: why },
      hints: b.hints, tags: b.tags, datasets: b.datasets, visualizations: b.viz,
    },
  };
}

function numeric(b: Base, value: number, tolerance: number, acceptedForms: string[], verify: SeedQuestion["verify"]): SeedQuestion {
  return {
    verify,
    doc: {
      slug: b.slug, title: b.title, satDomain: PSDA, topicSlug: b.topic, skillSlug: b.skill, difficulty: b.difficulty,
      questionType: b.type, accessTier: "free", learningObjective: b.objective, passage: b.passage ?? null,
      questionText: b.question, answerFormat: "numeric", options: [],
      answerKey: { format: "numeric", value, tolerance, acceptedForms },
      explanations: { solution: b.solution, passageEvidence: b.passageEvidence ?? null, dataEvidence: b.dataEvidence, options: {} },
      hints: b.hints, tags: b.tags, datasets: b.datasets, visualizations: b.viz,
    },
  };
}

const tableViz = (datasetKey: string, x: string, extra: Partial<Visualization["interactions"]> = {}): Visualization => ({
  kind: "table", datasetKey, config: { x, y: [] }, interactions: { sort: true, highlight: true, inspect: true, ...extra },
});

export const SEED_QUESTIONS: SeedQuestion[] = [
  // ===================================================================== TABLES
  mc({
    slug: "tomato-leaf-spot-resistance", title: "Leaf-spot resistance in tomato varieties", topic: "tables", skill: "combine-passage-table",
    difficulty: 3, type: "passage_table",
    objective: "Combine a condition stated in a passage with table values to identify qualifying rows.",
    passage: "A plant scientist tested five tomato varieties for resistance to a leaf-spot fungus. Each plant was exposed to the fungus for three weeks. The scientist classifies a variety as resistant only if fewer than 15% of its tested plants developed leaf spots.",
    question: "Based on the passage and the table, which variety meets the scientist's resistance standard and also had the greatest number of plants tested?",
    datasets: [{
      key: "trial", title: "Leaf-spot trial results", caption: "Number of plants tested and number that developed leaf spots",
      columns: [col("variety", "Variety", "text"), col("tested", "Plants tested"), col("spotted", "Plants with leaf spots")],
      rows: [
        { variety: "Aurora", tested: 80, spotted: 10 },
        { variety: "Brightstar", tested: 120, spotted: 21 },
        { variety: "Crimson", tested: 150, spotted: 18 },
        { variety: "Delta", tested: 60, spotted: 6 },
        { variety: "Ember", tested: 200, spotted: 34 },
      ],
    }],
    viz: [tableViz("trial", "variety", { filter: true })],
    hints: ["For each variety, divide plants with leaf spots by plants tested.", "Keep only varieties below 15%, then compare how many plants were tested."],
    tags: ["passage-table", "percent", "biology"],
    solution: "Compute each variety's leaf-spot rate: Aurora 10/80 = 12.5%, Brightstar 21/120 = 17.5%, Crimson 18/150 = 12%, Delta 6/60 = 10%, Ember 34/200 = 17%. Only Aurora, Crimson and Delta are below 15%. Of those, Crimson had the most plants tested (150).",
    passageEvidence: "\"…resistant only if fewer than 15% of its tested plants developed leaf spots.\" The condition is a rate, not a count.",
    dataEvidence: "Crimson: 18 of 150 plants (12%) — resistant, and 150 is the largest number tested among resistant varieties.",
  }, ["Aurora", "Brightstar", "Crimson", "Ember"], "C", {
    A: "Aurora is resistant (12.5%), but only 80 plants were tested — fewer than Crimson's 150.",
    B: "Brightstar's rate is 21/120 = 17.5%, which is not below 15%.",
    D: "Ember had the most plants tested overall, but 34/200 = 17% fails the resistance standard.",
  }, (d) => {
    const ok = rows(d).filter((r) => num(r.spotted) / num(r.tested) < 0.15);
    return String(ok.sort((a, b) => num(b.tested) - num(a.tested))[0]!.variety);
  }),

  mc({
    slug: "study-time-by-grade", title: "Morning vs evening study by grade", topic: "tables", skill: "read-tables",
    difficulty: 2, type: "table",
    objective: "Compare proportions (not raw counts) across groups of different sizes in a two-way table.",
    question: "A school surveyed students about when they prefer to study. Which grade has the greatest proportion of its surveyed students preferring to study in the morning?",
    datasets: [{
      key: "survey", title: "Preferred study time by grade",
      columns: [col("grade", "Grade", "text"), col("morning", "Morning"), col("evening", "Evening")],
      rows: [
        { grade: "Grade 10", morning: 42, evening: 78 },
        { grade: "Grade 11", morning: 54, evening: 66 },
        { grade: "Grade 12", morning: 60, evening: 90 },
      ],
    }],
    viz: [tableViz("survey", "grade")],
    hints: ["Find each grade's total first.", "A proportion is part ÷ whole."],
    tags: ["two-way-table", "proportion"],
    solution: "Grade 10: 42/(42+78) = 42/120 = 35%. Grade 11: 54/(54+66) = 54/120 = 45%. Grade 12: 60/(60+90) = 60/150 = 40%. Grade 11 has the greatest proportion.",
    dataEvidence: "Grade 11's 54 morning students out of 120 total (45%) is the highest rate, even though Grade 12 has more morning students in total.",
  }, ["Grade 10", "Grade 11", "Grade 12", "All three grades have the same proportion"], "B", {
    A: "Grade 10's proportion is 42/120 = 35%, the lowest of the three.",
    C: "Grade 12 has the most morning students (60), but 60/150 = 40% is less than Grade 11's 45%.",
    D: "The proportions are 35%, 45% and 40% — they are not equal.",
  }, (d) => {
    const best = [...rows(d)].sort((a, b) => num(b.morning) / (num(b.morning) + num(b.evening)) - num(a.morning) / (num(a.morning) + num(a.evening)))[0]!;
    return String(best.grade);
  }),

  numeric({
    slug: "library-checkouts-lowest-months", title: "Library checkouts in the slowest months", topic: "tables", skill: "read-tables",
    difficulty: 1, type: "numeric_entry",
    objective: "Sort a table to locate the smallest values and combine them.",
    question: "The table shows the number of books checked out from a library each month. What is the total number of books checked out in the three months with the fewest checkouts?",
    datasets: [{
      key: "checkouts", title: "Monthly library checkouts",
      columns: [col("month", "Month", "text"), col("books", "Books checked out")],
      rows: [
        { month: "January", books: 412 }, { month: "February", books: 386 }, { month: "March", books: 455 },
        { month: "April", books: 398 }, { month: "May", books: 501 }, { month: "June", books: 344 },
      ],
    }],
    viz: [tableViz("checkouts", "month")],
    hints: ["Sort the table by books checked out, smallest first."],
    tags: ["sorting", "sum"],
    solution: "Sorted from least: June 344, February 386, April 398. Total = 344 + 386 + 398 = 1,128.",
    dataEvidence: "June (344), February (386) and April (398) are the three smallest values.",
  }, 1128, 0, ["1,128"], (d) => [...rows(d)].map((r) => num(r.books)).sort((a, b) => a - b).slice(0, 3).reduce((a, b) => a + b, 0)),

  mc({
    slug: "bus-route-ridership", title: "High-ridership bus routes", topic: "tables", skill: "combine-passage-table",
    difficulty: 2, type: "passage_table",
    objective: "Derive a rate from two table columns and apply a threshold defined in the passage.",
    passage: "A city transit agency labels a bus route \"high-ridership\" if its average number of riders per trip on a weekday is greater than 40. Average riders per trip equals total weekday riders divided by the number of weekday trips.",
    question: "Based on the passage and the table, how many of the five routes are high-ridership routes?",
    datasets: [{
      key: "routes", title: "Weekday ridership by route",
      columns: [col("route", "Route", "text"), col("riders", "Total weekday riders"), col("trips", "Weekday trips")],
      rows: [
        { route: "Route 1", riders: 3360, trips: 80 }, { route: "Route 2", riders: 2700, trips: 75 },
        { route: "Route 3", riders: 4100, trips: 100 }, { route: "Route 4", riders: 1560, trips: 40 },
        { route: "Route 5", riders: 2940, trips: 70 },
      ],
    }],
    viz: [tableViz("routes", "route")],
    hints: ["Compute riders ÷ trips for every route.", "\"Greater than 40\" means 40 itself does not count."],
    tags: ["passage-table", "rate"],
    solution: "Riders per trip: Route 1 = 3,360/80 = 42; Route 2 = 2,700/75 = 36; Route 3 = 4,100/100 = 41; Route 4 = 1,560/40 = 39; Route 5 = 2,940/70 = 42. Routes 1, 3 and 5 exceed 40, so 3 routes qualify.",
    passageEvidence: "\"…greater than 40\" — the rate must exceed 40, and the passage defines the rate as riders ÷ trips.",
    dataEvidence: "Routes 1 (42), 3 (41) and 5 (42) are above 40; Routes 2 (36) and 4 (39) are not.",
  }, ["1", "2", "3", "4"], "C", {
    A: "Only counting the route with the most riders (Route 3) ignores the per-trip rate.",
    B: "Routes 1 and 5 both average 42 riders per trip; Route 3 (41) also qualifies.",
    D: "Route 4 averages 39 riders per trip, which is not greater than 40.",
  }, (d) => String(rows(d).filter((r) => num(r.riders) / num(r.trips) > 40).length)),

  // ===================================================================== BAR CHARTS
  mc({
    slug: "recycling-paper-vs-metal", title: "Recycling: paper vs metal", topic: "bar-charts", skill: "compare-bars",
    difficulty: 1, type: "bar_chart",
    objective: "Use a multiplicative comparison between two bars.",
    question: "The bar chart shows the tons of material a town recycled last year. The amount of paper recycled is how many times the amount of metal recycled?",
    datasets: [{
      key: "recycling", title: "Material recycled last year",
      columns: [col("material", "Material", "text"), col("tons", "Tons recycled", "number", "tons")],
      rows: [
        { material: "Paper", tons: 120 }, { material: "Plastic", tons: 45 }, { material: "Glass", tons: 60 },
        { material: "Metal", tons: 30 }, { material: "Organic", tons: 95 },
      ],
    }],
    viz: [{ kind: "bar", datasetKey: "recycling", config: { x: "material", y: ["tons"], yLabel: "Tons" }, interactions: { inspect: true, highlight: true, sort: true } }],
    hints: ["\"How many times\" means divide, not subtract."],
    tags: ["bar-chart", "ratio"],
    solution: "Paper = 120 tons and metal = 30 tons. 120 ÷ 30 = 4, so paper is 4 times metal.",
    dataEvidence: "Paper bar: 120 tons. Metal bar: 30 tons.",
  }, ["2", "3", "4", "90"], "C", {
    A: "2 would compare paper with glass (120 ÷ 60), not metal.",
    B: "3 is not the quotient of any paper/metal reading; 120 ÷ 30 = 4.",
    D: "90 is the difference 120 − 30, not how many times larger paper is.",
  }, (d) => String(num(rows(d)[0]!.tons) / num(rows(d)[3]!.tons))),

  mc({
    slug: "club-membership-percent-increase", title: "Club membership growth", topic: "bar-charts", skill: "grouped-bars",
    difficulty: 3, type: "bar_chart",
    objective: "Distinguish the greatest absolute increase from the greatest percent increase in grouped bars.",
    question: "The grouped bar chart shows the number of members in five school clubs in 2024 and 2025. Which club had the greatest percent increase in membership from 2024 to 2025?",
    datasets: [{
      key: "clubs", title: "Club membership, 2024 and 2025",
      columns: [col("club", "Club", "text"), col("y2024", "2024 members"), col("y2025", "2025 members")],
      rows: [
        { club: "Robotics", y2024: 24, y2025: 36 }, { club: "Chess", y2024: 30, y2025: 27 }, { club: "Drama", y2024: 40, y2025: 44 },
        { club: "Debate", y2024: 18, y2025: 28 }, { club: "Art", y2024: 35, y2025: 35 },
      ],
    }],
    viz: [{ kind: "bar", datasetKey: "clubs", config: { x: "club", y: ["y2024", "y2025"], yLabel: "Members" }, interactions: { toggleSeries: true, inspect: true } }],
    hints: ["Percent increase = (new − old) ÷ old × 100.", "A big jump from a small starting value can be a large percent."],
    tags: ["grouped-bars", "percent-change"],
    solution: "Robotics: (36 − 24)/24 = 50%. Chess: −10%. Drama: (44 − 40)/40 = 10%. Debate: (28 − 18)/18 ≈ 55.6%. Art: 0%. Debate has the greatest percent increase.",
    dataEvidence: "Debate grew from 18 to 28 members (+10, ≈55.6%); Robotics grew by more members (+12) but from a larger base (50%).",
  }, ["Robotics", "Drama", "Debate", "Art"], "C", {
    A: "Robotics had the largest increase in members (+12), but its percent increase is 50%, less than Debate's ≈55.6%.",
    B: "Drama grew by only 4 members out of 40, a 10% increase.",
    D: "Art's membership did not change (0%).",
  }, (d) => String([...rows(d)].sort((a, b) => percentChange(num(b.y2024), num(b.y2025))! - percentChange(num(a.y2024), num(a.y2025))!)[0]!.club)),

  numeric({
    slug: "screen-time-mean-of-groups", title: "Average screen time across age groups", topic: "bar-charts", skill: "compare-bars",
    difficulty: 1, type: "numeric_entry",
    objective: "Read values from a bar chart and compute their mean.",
    question: "The bar chart shows the average daily screen time, in hours, for four age groups. What is the mean of the four values shown?",
    datasets: [{
      key: "screen", title: "Average daily screen time",
      columns: [col("group", "Age group", "text"), col("hours", "Hours per day", "number", "h")],
      rows: [{ group: "13–14", hours: 5.5 }, { group: "15–16", hours: 6.5 }, { group: "17–18", hours: 7 }, { group: "19–20", hours: 6 }],
    }],
    viz: [{ kind: "bar", datasetKey: "screen", config: { x: "group", y: ["hours"], yLabel: "Hours per day", yMin: 0, yMax: 8 }, interactions: { inspect: true } }],
    hints: ["Add the four bar heights, then divide by 4."],
    tags: ["mean", "bar-chart"],
    solution: "(5.5 + 6.5 + 7 + 6) ÷ 4 = 25 ÷ 4 = 6.25 hours.",
    dataEvidence: "The bars read 5.5, 6.5, 7 and 6 hours.",
  }, 6.25, 0.001, ["25/4"], (d) => mean(rows(d).map((r) => num(r.hours)))!),

  // ===================================================================== LINE GRAPHS
  mc({
    slug: "reservoir-largest-increase", title: "Reservoir water level", topic: "line-graphs", skill: "rate-of-change",
    difficulty: 1, type: "line_graph",
    objective: "Identify the interval with the greatest increase on a line graph.",
    question: "The line graph shows the water level of a reservoir at the start of each month. Between which two consecutive months did the water level increase the most?",
    datasets: [{
      key: "level", title: "Reservoir water level",
      columns: [col("month", "Month", "text"), col("level", "Water level (m)", "number", "m")],
      rows: [
        { month: "Jan", level: 42 }, { month: "Feb", level: 40 }, { month: "Mar", level: 41.5 },
        { month: "Apr", level: 39 }, { month: "May", level: 38.5 }, { month: "Jun", level: 41 },
      ],
    }],
    viz: [{ kind: "line", datasetKey: "level", config: { x: "month", y: ["level"], yLabel: "Water level (m)" }, interactions: { inspect: true } }],
    hints: ["Look for the steepest segment that goes UP from left to right."],
    tags: ["line-graph", "change"],
    solution: "Month-to-month changes: Jan→Feb −2, Feb→Mar +1.5, Mar→Apr −2.5, Apr→May −0.5, May→Jun +2.5. The greatest increase is +2.5 m, from May to June.",
    dataEvidence: "The level rises from 38.5 m in May to 41 m in June.",
  }, ["January to February", "February to March", "March to April", "May to June"], "D", {
    A: "From January to February the level fell by 2 m.",
    B: "February to March is an increase, but only 1.5 m.",
    C: "March to April is the largest DECREASE (−2.5 m), not an increase.",
  }, (d) => {
    const r = rows(d);
    let best = 1;
    for (let i = 1; i < r.length; i++) if (num(r[i]!.level) - num(r[i - 1]!.level) > num(r[best]!.level) - num(r[best - 1]!.level)) best = i;
    const name: Record<string, string> = { Jan: "January", Feb: "February", Mar: "March", Apr: "April", May: "May", Jun: "June" };
    return `${name[String(r[best - 1]!.month)]} to ${name[String(r[best]!.month)]}`;
  }),

  mc({
    slug: "two-city-temperatures", title: "Comparing two cities' temperatures", topic: "line-graphs", skill: "trend-reading",
    difficulty: 2, type: "line_graph",
    objective: "Compare two series point by point on a multi-line graph.",
    question: "The graph shows the average monthly temperature, in °C, of City A and City B. In how many of the six months was City A warmer than City B?",
    datasets: [{
      key: "temps", title: "Average monthly temperature",
      columns: [col("month", "Month", "text"), col("cityA", "City A (°C)", "number", "°C"), col("cityB", "City B (°C)", "number", "°C")],
      rows: [
        { month: "Jan", cityA: 4, cityB: 6 }, { month: "Feb", cityA: 7, cityB: 8 }, { month: "Mar", cityA: 12, cityB: 11 },
        { month: "Apr", cityA: 17, cityB: 15 }, { month: "May", cityA: 21, cityB: 22 }, { month: "Jun", cityA: 25, cityB: 24 },
      ],
    }],
    viz: [{ kind: "line", datasetKey: "temps", config: { x: "month", y: ["cityA", "cityB"], yLabel: "Temperature (°C)" }, interactions: { toggleSeries: true, inspect: true } }],
    hints: ["For each month, check which line is higher.", "Inspecting a month shows both values at once."],
    tags: ["multi-series", "comparison"],
    solution: "City A is warmer in March (12 > 11), April (17 > 15) and June (25 > 24). In January, February and May City B is warmer. Answer: 3 months.",
    dataEvidence: "Mar 12 vs 11, Apr 17 vs 15, Jun 25 vs 24.",
  }, ["2", "3", "4", "6"], "B", {
    A: "Two misses one of March, April or June, where City A's line is above City B's.",
    C: "In May City B (22 °C) was warmer than City A (21 °C), so 4 is too many.",
    D: "City A is not warmer every month; it is cooler in January, February and May.",
  }, (d) => String(rows(d).filter((r) => num(r.cityA) > num(r.cityB)).length)),

  numeric({
    slug: "cyclist-average-speed", title: "A cyclist's average speed", topic: "line-graphs", skill: "rate-of-change",
    difficulty: 2, type: "numeric_entry",
    objective: "Compute an average rate of change between two points on a line graph.",
    question: "The graph shows the total distance a cyclist had traveled at the end of each hour of a ride. What was the cyclist's average speed, in kilometers per hour, from the end of hour 1 to the end of hour 4? (Round to the nearest hundredth if needed.)",
    datasets: [{
      key: "ride", title: "Total distance traveled",
      columns: [col("hour", "Hour", "number"), col("km", "Distance (km)", "number", "km")],
      rows: [{ hour: 0, km: 0 }, { hour: 1, km: 18 }, { hour: 2, km: 34 }, { hour: 3, km: 50 }, { hour: 4, km: 62 }, { hour: 5, km: 80 }],
    }],
    viz: [{ kind: "line", datasetKey: "ride", config: { x: "hour", y: ["km"], xLabel: "Hour", yLabel: "Distance (km)" }, interactions: { inspect: true } }],
    hints: ["Average speed = change in distance ÷ change in time."],
    tags: ["rate", "slope"],
    solution: "Distance changes from 18 km to 62 km, a change of 44 km, over 4 − 1 = 3 hours. 44 ÷ 3 ≈ 14.67 km/h.",
    dataEvidence: "At hour 1: 18 km. At hour 4: 62 km.",
  }, 44 / 3, 0.01, ["44/3"], (d) => (num(rows(d)[4]!.km) - num(rows(d)[1]!.km)) / 3),

  mc({
    slug: "strong-quarters-revenue", title: "Strong revenue quarters", topic: "line-graphs", skill: "trend-reading",
    difficulty: 3, type: "passage_graph",
    objective: "Apply a percent-growth definition from a passage to successive points on a graph.",
    passage: "A company's analysts call a quarter \"strong\" if its revenue is more than 10% greater than the revenue of the quarter immediately before it.",
    question: "The graph shows the company's revenue, in thousands of dollars, for six consecutive quarters. Based on the passage and the graph, how many of the quarters Q2 through Q6 were strong?",
    datasets: [{
      key: "revenue", title: "Quarterly revenue",
      columns: [col("quarter", "Quarter", "text"), col("revenue", "Revenue ($ thousands)", "number", "$")],
      rows: [
        { quarter: "Q1", revenue: 200 }, { quarter: "Q2", revenue: 230 }, { quarter: "Q3", revenue: 240 },
        { quarter: "Q4", revenue: 270 }, { quarter: "Q5", revenue: 290 }, { quarter: "Q6", revenue: 330 },
      ],
    }],
    viz: [{ kind: "line", datasetKey: "revenue", config: { x: "quarter", y: ["revenue"], yLabel: "Revenue ($ thousands)" }, interactions: { inspect: true } }],
    hints: ["Compute (this quarter − previous) ÷ previous for each quarter.", "A larger dollar increase is not always a larger percent increase."],
    tags: ["passage-graph", "percent-change"],
    solution: "Q2: 30/200 = 15% (strong). Q3: 10/230 ≈ 4.3%. Q4: 30/240 = 12.5% (strong). Q5: 20/270 ≈ 7.4%. Q6: 40/290 ≈ 13.8% (strong). Three quarters are strong.",
    passageEvidence: "\"…more than 10% greater than the revenue of the quarter immediately before it.\"",
    dataEvidence: "Q2 (+15%), Q4 (+12.5%) and Q6 (≈+13.8%) exceed 10%.",
  }, ["2", "3", "4", "5"], "B", {
    A: "Two misses one strong quarter — check Q6: 40/290 ≈ 13.8%.",
    C: "Four would count Q3 or Q5, but Q3 grew only ≈4.3% and Q5 only ≈7.4%.",
    D: "Revenue rose every quarter, but not every increase exceeds 10%; Q3 and Q5 do not.",
  }, (d) => {
    const r = rows(d);
    let n = 0;
    for (let i = 1; i < r.length; i++) if (percentChange(num(r[i - 1]!.revenue), num(r[i]!.revenue))! > 10) n++;
    return String(n);
  }),

  // ===================================================================== SCATTERPLOTS
  mc({
    slug: "study-hours-slope", title: "Interpreting the slope of a best-fit line", topic: "scatterplots", skill: "line-of-best-fit",
    difficulty: 2, type: "scatterplot",
    objective: "Interpret the slope of a line of best fit in context.",
    question: "The scatterplot shows the number of hours eight students studied and their scores on a quiz, along with a line of best fit. Which statement best interprets the slope of the line of best fit?",
    datasets: [{
      key: "study", title: "Study time and quiz score",
      columns: [col("hours", "Hours studied", "number", "h"), col("score", "Quiz score"), col("student", "Student", "text")],
      rows: [
        { hours: 1, score: 54, student: "S1" }, { hours: 2, score: 61, student: "S2" }, { hours: 3, score: 63, student: "S3" },
        { hours: 4, score: 71, student: "S4" }, { hours: 5, score: 74, student: "S5" }, { hours: 6, score: 79, student: "S6" },
        { hours: 7, score: 86, student: "S7" }, { hours: 8, score: 89, student: "S8" },
      ],
    }],
    viz: [{ kind: "scatter", datasetKey: "study", config: { x: "hours", y: ["score"], xLabel: "Hours studied", yLabel: "Quiz score", pointLabel: "student" }, interactions: { trendLine: true, inspect: true } }],
    hints: ["Slope = change in y per 1-unit change in x.", "Use the trend-line readout to see the slope."],
    tags: ["slope", "interpretation"],
    solution: "The line of best fit is about y = 5x + 49.6. A slope of about 5 means each additional hour studied is associated with a quiz score about 5 points higher.",
    dataEvidence: "Over 7 hours (1 → 8) the scores rise from 54 to 89, about 35 points ≈ 5 points per hour.",
  }, [
    "Each additional hour studied is associated with an increase of about 5 points in quiz score.",
    "Each additional hour studied is associated with an increase of about 50 points in quiz score.",
    "A student who studies 0 hours is predicted to score about 5 points.",
    "Each additional quiz point requires about 5 more hours of study.",
  ], "A", {
    B: "About 50 is the y-intercept (predicted score at 0 hours), not the slope.",
    C: "The predicted score at 0 hours is the y-intercept, about 50, not 5.",
    D: "This reverses the variables; the slope is points per hour, not hours per point.",
  }, (d) => {
    const fit = linearRegression(rows(d).map((r) => ({ x: num(r.hours), y: num(r.score) })))!;
    if (Math.round(fit.slope) !== 5) throw new Error(`slope ${fit.slope}`);
    return "Each additional hour studied is associated with an increase of about 5 points in quiz score.";
  }),

  numeric({
    slug: "tree-height-prediction", title: "Predicting tree height", topic: "scatterplots", skill: "line-of-best-fit",
    difficulty: 2, type: "numeric_entry",
    objective: "Use a line of best fit to make a prediction.",
    question: "The scatterplot shows trunk diameter, in centimeters, and height, in meters, for eight trees of the same species. A line of best fit is y = 0.5x + 3, where x is diameter and y is height. Using this line, what is the predicted height, in meters, of a tree with a diameter of 30 cm?",
    datasets: [{
      key: "trees", title: "Tree diameter and height",
      columns: [col("diameter", "Diameter (cm)", "number", "cm"), col("height", "Height (m)", "number", "m")],
      rows: [
        { diameter: 10, height: 8.5 }, { diameter: 14, height: 9.5 }, { diameter: 18, height: 12.3 }, { diameter: 22, height: 13.7 },
        { diameter: 26, height: 16.4 }, { diameter: 32, height: 18.6 }, { diameter: 36, height: 21.2 }, { diameter: 40, height: 22.8 },
      ],
    }],
    viz: [{ kind: "scatter", datasetKey: "trees", config: { x: "diameter", y: ["height"], xLabel: "Diameter (cm)", yLabel: "Height (m)" }, interactions: { trendLine: true, inspect: true } }],
    hints: ["Substitute x = 30 into y = 0.5x + 3."],
    tags: ["prediction", "linear-model"],
    solution: "y = 0.5(30) + 3 = 15 + 3 = 18 meters.",
    dataEvidence: "The data cluster closely around the line; there is no tree with diameter exactly 30 cm, so the model is used to predict.",
  }, 18, 0.001, [], (d) => {
    const fit = linearRegression(rows(d).map((r) => ({ x: num(r.diameter), y: num(r.height) })))!;
    if (Math.abs(fit.slope - 0.5) > 0.05 || Math.abs(fit.intercept - 3) > 0.6) throw new Error(`fit ${fit.slope} ${fit.intercept}`);
    return 0.5 * 30 + 3;
  }),

  mc({
    slug: "car-age-resale-value", title: "Car age and resale value", topic: "scatterplots", skill: "association",
    difficulty: 1, type: "scatterplot",
    objective: "Describe the direction and strength of an association.",
    question: "The scatterplot shows the age, in years, and resale value, in thousands of dollars, of ten used cars of the same model. Which statement best describes the association between age and resale value?",
    datasets: [{
      key: "cars", title: "Car age and resale value",
      columns: [col("age", "Age (years)"), col("value", "Resale value ($ thousands)", "number", "$")],
      rows: [
        { age: 1, value: 28 }, { age: 2, value: 25 }, { age: 3, value: 23 }, { age: 4, value: 20 }, { age: 5, value: 18 },
        { age: 6, value: 15 }, { age: 7, value: 13 }, { age: 8, value: 11 }, { age: 9, value: 8 }, { age: 10, value: 6 },
      ],
    }],
    viz: [{ kind: "scatter", datasetKey: "cars", config: { x: "age", y: ["value"], xLabel: "Age (years)", yLabel: "Value ($ thousands)" }, interactions: { trendLine: true, inspect: true } }],
    hints: ["As age increases, what happens to value?", "Are the points close to a straight line?"],
    tags: ["association", "correlation"],
    solution: "As age increases, value decreases steadily and the points lie close to a line: a strong negative linear association (r ≈ −1).",
    dataEvidence: "Value falls from 28 at 1 year to 6 at 10 years, by about 2–3 thousand each year.",
  }, ["A strong negative linear association", "A strong positive linear association", "A weak positive association", "No association"], "A", {
    B: "Positive would mean value rises with age; here value falls.",
    C: "Value decreases with age, and the points are tightly clustered, so it is neither weak nor positive.",
    D: "There is a clear pattern: older cars are worth less.",
  }, (d) => {
    const fit = linearRegression(rows(d).map((r) => ({ x: num(r.age), y: num(r.value) })))!;
    if (fit.r > -0.9) throw new Error("not strong negative");
    return "A strong negative linear association";
  }),

  mc({
    slug: "ad-spend-outlier-store", title: "Finding the outlier store", topic: "scatterplots", skill: "association",
    difficulty: 2, type: "scatterplot",
    objective: "Identify an outlier relative to the overall trend.",
    question: "The scatterplot shows monthly advertising spending and monthly sales, both in thousands of dollars, for eight stores. Which store's data point is an outlier compared with the trend of the other stores?",
    datasets: [{
      key: "stores", title: "Advertising and sales",
      columns: [col("store", "Store", "text"), col("ads", "Ad spending ($ thousands)", "number", "$"), col("sales", "Sales ($ thousands)", "number", "$")],
      rows: [
        { store: "Store A", ads: 2, sales: 20 }, { store: "Store B", ads: 3, sales: 26 }, { store: "Store C", ads: 4, sales: 31 },
        { store: "Store D", ads: 5, sales: 35 }, { store: "Store E", ads: 6, sales: 40 }, { store: "Store F", ads: 7, sales: 22 },
        { store: "Store G", ads: 8, sales: 51 }, { store: "Store H", ads: 9, sales: 55 },
      ],
    }],
    viz: [{ kind: "scatter", datasetKey: "stores", config: { x: "ads", y: ["sales"], xLabel: "Ad spending ($ thousands)", yLabel: "Sales ($ thousands)", pointLabel: "store" }, interactions: { inspect: true } }],
    hints: ["Most points follow a rising pattern — which one doesn't?"],
    tags: ["outlier"],
    solution: "Sales rise by about 5 thousand for each additional thousand spent on ads, except Store F: with $7 thousand in ads, the trend predicts about $45 thousand in sales, but Store F had only $22 thousand.",
    dataEvidence: "Store F (7, 22) lies far below the neighbouring points E (6, 40) and G (8, 51).",
  }, ["Store A", "Store D", "Store F", "Store H"], "C", {
    A: "Store A has the lowest sales, but it also has the lowest ad spending, so it fits the trend.",
    B: "Store D (5, 35) sits right on the rising pattern.",
    D: "Store H has the highest sales, consistent with having the highest ad spending.",
  }, (d) => {
    // the point with the largest residual from a fit of the OTHER points
    const r = rows(d);
    let best = "", bestRes = -1;
    r.forEach((p, i) => {
      const fit = linearRegression(r.filter((_, j) => j !== i).map((q) => ({ x: num(q.ads), y: num(q.sales) })))!;
      const res = Math.abs(num(p.sales) - (fit.intercept + fit.slope * num(p.ads)));
      if (res > bestRes) { bestRes = res; best = String(p.store); }
    });
    return best;
  }),

  // ===================================================================== RATIOS
  mc({
    slug: "paint-mix-equivalent-ratio", title: "Matching paint ratios", topic: "ratios", skill: "ratios",
    difficulty: 1, type: "percent_ratio",
    objective: "Identify equivalent ratios.",
    question: "The table shows the amounts of blue and yellow paint, in milliliters, in five mixtures. Which mixture has the same ratio of blue paint to yellow paint as Mix P?",
    datasets: [{
      key: "mixes", title: "Paint mixtures",
      columns: [col("mix", "Mixture", "text"), col("blue", "Blue (mL)", "number", "mL"), col("yellow", "Yellow (mL)", "number", "mL")],
      rows: [
        { mix: "Mix P", blue: 30, yellow: 45 }, { mix: "Mix Q", blue: 40, yellow: 60 }, { mix: "Mix R", blue: 45, yellow: 60 },
        { mix: "Mix S", blue: 20, yellow: 25 }, { mix: "Mix T", blue: 50, yellow: 70 },
      ],
    }],
    viz: [tableViz("mixes", "mix")],
    hints: ["Simplify each blue : yellow ratio."],
    tags: ["equivalent-ratios"],
    solution: "Mix P is 30 : 45 = 2 : 3. Mix Q is 40 : 60 = 2 : 3. Mix R = 3 : 4, Mix S = 4 : 5, Mix T = 5 : 7.",
    dataEvidence: "30/45 = 40/60 = 2/3.",
  }, ["Mix Q", "Mix R", "Mix S", "Mix T"], "A", {
    B: "Mix R is 45 : 60 = 3 : 4. It has the same 15 mL gap as Mix P but a different ratio.",
    C: "Mix S is 20 : 25 = 4 : 5.",
    D: "Mix T is 50 : 70 = 5 : 7.",
  }, (d) => {
    const r = rows(d), p = num(r[0]!.blue) / num(r[0]!.yellow);
    const m = r.slice(1).filter((x) => Math.abs(num(x.blue) / num(x.yellow) - p) < 1e-9);
    if (m.length !== 1) throw new Error("not unique");
    return String(m[0]!.mix);
  }),

  numeric({
    slug: "fuel-for-450-miles", title: "Fuel needed for a trip", topic: "ratios", skill: "unit-conversion",
    difficulty: 2, type: "numeric_entry",
    objective: "Find a unit rate from a table and scale it.",
    question: "The table shows the distance three vehicles traveled and the fuel each used. If Vehicle B continues to use fuel at the same rate, how many gallons will it need to travel 450 miles?",
    datasets: [{
      key: "fuel", title: "Distance and fuel used",
      columns: [col("vehicle", "Vehicle", "text"), col("miles", "Distance (miles)", "number", "mi"), col("gallons", "Fuel used (gallons)", "number", "gal")],
      rows: [{ vehicle: "Vehicle A", miles: 240, gallons: 10 }, { vehicle: "Vehicle B", miles: 270, gallons: 9 }, { vehicle: "Vehicle C", miles: 300, gallons: 12 }],
    }],
    viz: [tableViz("fuel", "vehicle")],
    hints: ["Find Vehicle B's miles per gallon first."],
    tags: ["unit-rate", "proportion"],
    solution: "Vehicle B: 270 ÷ 9 = 30 miles per gallon. 450 ÷ 30 = 15 gallons.",
    dataEvidence: "Vehicle B traveled 270 miles on 9 gallons.",
  }, 15, 0.001, [], (d) => 450 / (num(rows(d)[1]!.miles) / num(rows(d)[1]!.gallons))),

  mc({
    slug: "student-teacher-ratio-rule", title: "Student-to-teacher ratio requirement", topic: "ratios", skill: "ratios",
    difficulty: 2, type: "passage_table",
    objective: "Test ratios against an inclusive threshold from a passage.",
    passage: "A school district requires that, in every department, the ratio of students to teachers be no greater than 18 to 1.",
    question: "Based on the passage and the table, which department does NOT meet the district's requirement?",
    datasets: [{
      key: "depts", title: "Department enrollment and staffing",
      columns: [col("dept", "Department", "text"), col("students", "Students"), col("teachers", "Teachers")],
      rows: [
        { dept: "Mathematics", students: 340, teachers: 20 }, { dept: "Science", students: 300, teachers: 16 },
        { dept: "English", students: 350, teachers: 20 }, { dept: "Arts", students: 126, teachers: 7 },
      ],
    }],
    viz: [tableViz("depts", "dept")],
    hints: ["Divide students by teachers for each department.", "\"No greater than 18\" includes exactly 18."],
    tags: ["passage-table", "ratio", "threshold"],
    solution: "Mathematics 340/20 = 17, Science 300/16 = 18.75, English 350/20 = 17.5, Arts 126/7 = 18. Only Science exceeds 18 students per teacher.",
    passageEvidence: "\"…no greater than 18 to 1\" — a ratio of exactly 18 : 1 is allowed.",
    dataEvidence: "Science: 300 students ÷ 16 teachers = 18.75 > 18.",
  }, ["Mathematics", "Science", "English", "Arts"], "B", {
    A: "Mathematics has 17 students per teacher, within the limit.",
    C: "English has 17.5 students per teacher, within the limit.",
    D: "Arts is exactly 18 : 1, which is allowed because the rule says \"no greater than.\"",
  }, (d) => String(rows(d).find((r) => num(r.students) / num(r.teachers) > 18)!.dept)),

  // ===================================================================== PERCENTAGES
  numeric({
    slug: "town-population-growth", title: "A decade of population growth", topic: "percentages", skill: "percent-change",
    difficulty: 2, type: "numeric_entry",
    objective: "Compute overall percent change across successive changes.",
    question: "The table shows the population of a town in 2015, 2020 and 2025. By what percent did the population increase from 2015 to 2025? (Enter your answer as a number without the % sign.)",
    datasets: [{
      key: "pop", title: "Town population",
      columns: [col("year", "Year", "text"), col("population", "Population")],
      rows: [{ year: "2015", population: 12000 }, { year: "2020", population: 13800 }, { year: "2025", population: 16560 }],
    }],
    viz: [{ kind: "bar", datasetKey: "pop", config: { x: "year", y: ["population"], yLabel: "Population" }, interactions: { inspect: true } }, tableViz("pop", "year")],
    hints: ["Use only the 2015 and 2025 values.", "Percent changes do not simply add: +15% then +20% is not +35%."],
    tags: ["percent-change", "compound"],
    solution: "(16,560 − 12,000) ÷ 12,000 = 4,560 ÷ 12,000 = 0.38, a 38% increase. (Check: +15% then +20% gives 1.15 × 1.20 = 1.38.)",
    dataEvidence: "2015: 12,000. 2025: 16,560.",
  }, 38, 0.01, ["38%"], (d) => percentChange(num(rows(d)[0]!.population), num(rows(d)[2]!.population))!),

  mc({
    slug: "budget-food-transport-share", title: "Share of a monthly budget", topic: "percentages", skill: "percent-of-total",
    difficulty: 1, type: "bar_chart",
    objective: "Find what percent of a total several categories represent.",
    question: "The bar chart shows how a household's monthly budget is divided. What percent of the total budget is spent on food and transportation combined?",
    datasets: [{
      key: "budget", title: "Monthly household budget",
      columns: [col("category", "Category", "text"), col("amount", "Amount ($)", "number", "$")],
      rows: [
        { category: "Housing", amount: 1200 }, { category: "Food", amount: 450 }, { category: "Transportation", amount: 150 },
        { category: "Savings", amount: 300 }, { category: "Other", amount: 900 },
      ],
    }],
    viz: [{ kind: "bar", datasetKey: "budget", config: { x: "category", y: ["amount"], yLabel: "Dollars" }, interactions: { inspect: true, sort: true } }],
    hints: ["Find the total of all categories first."],
    tags: ["percent-of-total"],
    solution: "Total = 1,200 + 450 + 150 + 300 + 900 = 3,000. Food + transportation = 600. 600 ÷ 3,000 = 20%.",
    dataEvidence: "Food $450 and transportation $150; all five bars total $3,000.",
  }, ["15%", "20%", "25%", "60%"], "B", {
    A: "15% is food alone (450 ÷ 3,000).",
    C: "25% would be $750; food and transportation total $600.",
    D: "60% confuses the dollar amount (600) with a percent.",
  }, (d) => {
    const total = rows(d).reduce((a, r) => a + num(r.amount), 0);
    return `${Math.round(((num(rows(d)[1]!.amount) + num(rows(d)[2]!.amount)) / total) * 1000) / 10}%`;
  }),

  mc({
    slug: "grocery-price-increase", title: "Which price rose the most?", topic: "percentages", skill: "percent-change",
    difficulty: 2, type: "table",
    objective: "Compare percent changes rather than dollar changes.",
    question: "The table shows the prices of five grocery items in 2024 and 2025. Which item had the greatest percent increase in price?",
    datasets: [{
      key: "prices", title: "Grocery prices",
      columns: [col("item", "Item", "text"), col("p2024", "2024 price ($)", "number", "$"), col("p2025", "2025 price ($)", "number", "$")],
      rows: [
        { item: "Milk", p2024: 3.2, p2025: 3.6 }, { item: "Bread", p2024: 2.5, p2025: 2.9 }, { item: "Eggs", p2024: 4, p2025: 4.5 },
        { item: "Coffee", p2024: 8, p2025: 8.8 }, { item: "Rice", p2024: 5, p2025: 5.7 },
      ],
    }],
    viz: [tableViz("prices", "item")],
    hints: ["Percent increase = (2025 − 2024) ÷ 2024."],
    tags: ["percent-change", "comparison"],
    solution: "Milk 0.40/3.20 = 12.5%, Bread 0.40/2.50 = 16%, Eggs 0.50/4.00 = 12.5%, Coffee 0.80/8.00 = 10%, Rice 0.70/5.00 = 14%. Bread has the greatest percent increase.",
    dataEvidence: "Bread rose $0.40 from a base of only $2.50.",
  }, ["Milk", "Bread", "Coffee", "Rice"], "B", {
    A: "Milk rose 12.5%, less than Bread's 16%.",
    C: "Coffee had the largest DOLLAR increase ($0.80) but only a 10% increase.",
    D: "Rice rose 14%, less than Bread's 16%.",
  }, (d) => String([...rows(d)].sort((a, b) => percentChange(num(b.p2024), num(b.p2025))! - percentChange(num(a.p2024), num(a.p2025))!)[0]!.item)),

  mc({
    slug: "price-increase-simulation", title: "Simulating an 8% price increase", topic: "percentages", skill: "percent-change",
    difficulty: 1, type: "percent_ratio",
    objective: "Apply a percent increase as a multiplier and check the result with a simulation.",
    question: "A store plans to raise every price in the table by 8%. After the increase, which item's new price will be exactly $27.00? (Use the slider to simulate the change — the original prices stay unchanged.)",
    datasets: [{
      key: "items", title: "Current prices",
      columns: [col("item", "Item", "text"), col("price", "Price ($)", "number", "$")],
      rows: [{ item: "Kettle", price: 24 }, { item: "Lamp", price: 25 }, { item: "Clock", price: 26 }, { item: "Mirror", price: 23.5 }],
    }],
    viz: [{
      kind: "table", datasetKey: "items", config: { x: "item", y: ["price"] },
      interactions: { sort: true, highlight: true, whatIf: { column: "price", label: "Price multiplier", min: 0.8, max: 1.2, step: 0.01, mode: "scale" } },
    }],
    hints: ["An 8% increase multiplies each price by 1.08.", "Set the slider to 1.08."],
    tags: ["percent", "simulation", "multiplier"],
    solution: "Multiply each price by 1.08: Kettle 25.92, Lamp 27.00, Clock 28.08, Mirror 25.38. The Lamp becomes exactly $27.00.",
    dataEvidence: "Lamp: $25 × 1.08 = $27.00.",
  }, ["Kettle", "Lamp", "Clock", "Mirror"], "B", {
    A: "Kettle: 24 × 1.08 = $25.92.",
    C: "Clock: 26 × 1.08 = $28.08. Adding $1 instead of 8% would wrongly give $27.",
    D: "Mirror: 23.50 × 1.08 = $25.38.",
  }, (d) => String(rows(d).find((r) => Math.abs(num(r.price) * 1.08 - 27) < 1e-9)!.item)),

  // ===================================================================== STATISTICS
  mc({
    slug: "corrected-low-score", title: "Correcting a recorded score", topic: "statistics", skill: "center-spread",
    difficulty: 2, type: "statistical_reasoning",
    objective: "Predict how changing an extreme value affects the mean and median.",
    question: "The table shows nine students' test scores. The lowest score was recorded incorrectly: it should be 32, not 62. When the error is corrected, how do the mean and median change?",
    datasets: [{
      key: "scores", title: "Test scores (as recorded)",
      columns: [col("student", "Student", "text"), col("score", "Score")],
      rows: ["A", "B", "C", "D", "E", "F", "G", "H", "I"].map((s, i) => ({ student: `Student ${s}`, score: [62, 70, 74, 78, 81, 84, 88, 90, 99][i]! })),
    }],
    viz: [tableViz("scores", "student", { whatIf: null })],
    hints: ["The median is the middle (5th) value of 9 sorted scores.", "Lowering one score lowers the total."],
    tags: ["mean", "median", "outlier"],
    solution: "Original mean = 726 ÷ 9 ≈ 80.67; corrected mean = 696 ÷ 9 ≈ 77.33, so the mean decreases. The median is the 5th sorted score, 81, both before and after (the changed value stays the lowest), so the median is unchanged.",
    dataEvidence: "Sorted scores: 62, 70, 74, 78, 81, 84, 88, 90, 99 — the middle value is 81.",
  }, [
    "The mean decreases and the median stays the same.",
    "The mean and the median both decrease.",
    "The mean stays the same and the median decreases.",
    "Neither the mean nor the median changes.",
  ], "A", {
    B: "The 5th sorted value is still 81, so the median does not change.",
    C: "Changing any value changes the total, so the mean must change.",
    D: "The total drops by 30, so the mean drops by 30 ÷ 9 ≈ 3.33.",
  }, (d) => {
    const before = rows(d).map((r) => num(r.score));
    const after = before.map((s) => (s === 62 ? 32 : s));
    const meanDown = mean(after)! < mean(before)!, medianSame = median(after) === median(before);
    if (!(meanDown && medianSame)) throw new Error("unexpected");
    return "The mean decreases and the median stays the same.";
  }),

  mc({
    slug: "books-read-spread", title: "Comparing spread of two classes", topic: "statistics", skill: "distributions",
    difficulty: 3, type: "statistical_reasoning",
    objective: "Compare standard deviations of two distributions from frequency data.",
    question: "The grouped bar chart shows how many books each of 20 students in Class X and 20 students in Class Y read last month. Which statement about the standard deviations of the two distributions is true?",
    datasets: [{
      key: "books", title: "Books read last month",
      columns: [col("books", "Books read", "text"), col("classX", "Class X students"), col("classY", "Class Y students")],
      rows: [
        { books: "0", classX: 2, classY: 6 }, { books: "1", classX: 4, classY: 4 }, { books: "2", classX: 8, classY: 2 },
        { books: "3", classX: 4, classY: 4 }, { books: "4", classX: 2, classY: 4 },
      ],
    }],
    viz: [{ kind: "bar", datasetKey: "books", config: { x: "books", y: ["classX", "classY"], xLabel: "Books read", yLabel: "Students" }, interactions: { toggleSeries: true, inspect: true } }],
    hints: ["Standard deviation measures how far values typically are from the mean.", "Which class has more students at the extremes (0 and 4)?"],
    tags: ["standard-deviation", "distribution"],
    solution: "Class X is clustered at 2 (mean 2, SD ≈ 1.10). Class Y has many students at 0 and 4 and few in the middle (mean 1.8, SD ≈ 1.54). Values in Class Y are more spread out, so Class Y has the larger standard deviation.",
    dataEvidence: "Class X: 8 of 20 students read exactly 2 books. Class Y: 10 of 20 students read 0 or 4 books.",
  }, [
    "Class X has the larger standard deviation.",
    "Class Y has the larger standard deviation.",
    "The standard deviations are equal because both classes have 20 students.",
    "The standard deviations are equal because both classes have the same range.",
  ], "B", {
    A: "Class X's values are concentrated near the center, which makes its standard deviation smaller.",
    C: "Sample size alone does not determine spread.",
    D: "Both ranges are 4, but range ignores how values are distributed between the extremes.",
  }, (d) => {
    const expand = (k: string) => rows(d).flatMap((r) => Array<number>(num(r[k])).fill(Number(r.books)));
    return stdDev(expand("classY"))! > stdDev(expand("classX"))! ? "Class Y has the larger standard deviation." : "Class X has the larger standard deviation.";
  }),

  numeric({
    slug: "siblings-mean-frequency", title: "Mean from a frequency table", topic: "statistics", skill: "center-spread",
    difficulty: 3, type: "numeric_entry",
    objective: "Compute a mean from a frequency table.",
    question: "A class of 25 students reported how many siblings they have. Based on the frequency table, what is the mean number of siblings per student?",
    datasets: [{
      key: "siblings", title: "Number of siblings",
      columns: [col("siblings", "Number of siblings"), col("students", "Number of students")],
      rows: [
        { siblings: 0, students: 5 }, { siblings: 1, students: 9 }, { siblings: 2, students: 7 },
        { siblings: 3, students: 3 }, { siblings: 4, students: 1 },
      ],
    }],
    viz: [{ kind: "bar", datasetKey: "siblings", config: { x: "siblings", y: ["students"], xLabel: "Number of siblings", yLabel: "Students" }, interactions: { inspect: true } }, tableViz("siblings", "siblings")],
    hints: ["Multiply each number of siblings by its frequency, then add.", "Divide by the number of students, not the number of rows."],
    tags: ["mean", "frequency-table"],
    solution: "Total siblings = 0(5) + 1(9) + 2(7) + 3(3) + 4(1) = 0 + 9 + 14 + 9 + 4 = 36. Mean = 36 ÷ 25 = 1.44.",
    dataEvidence: "Frequencies 5, 9, 7, 3, 1 sum to 25 students.",
  }, 1.44, 0.001, ["36/25"], (d) => rows(d).reduce((a, r) => a + num(r.siblings) * num(r.students), 0) / rows(d).reduce((a, r) => a + num(r.students), 0)),

  mc({
    slug: "heat-wave-typical-temperature", title: "Typical temperature in a week with a heat spike", topic: "statistics", skill: "center-spread",
    difficulty: 2, type: "statistical_reasoning",
    objective: "Choose the measure of center that best resists an outlier.",
    question: "The line graph shows the daily high temperature, in °F, for one week. One day had an unusual heat spike. Which measure best represents a typical daily high for this week?",
    datasets: [{
      key: "week", title: "Daily high temperature",
      columns: [col("day", "Day", "text"), col("temp", "High (°F)", "number", "°F")],
      rows: [
        { day: "Mon", temp: 68 }, { day: "Tue", temp: 72 }, { day: "Wed", temp: 75 }, { day: "Thu", temp: 71 },
        { day: "Fri", temp: 69 }, { day: "Sat", temp: 90 }, { day: "Sun", temp: 73 },
      ],
    }],
    viz: [{ kind: "line", datasetKey: "week", config: { x: "day", y: ["temp"], yLabel: "High (°F)" }, interactions: { inspect: true } }, tableViz("week", "day")],
    hints: ["Find both the mean and the median.", "Which one is pulled toward the unusual value?"],
    tags: ["median", "mean", "outlier"],
    solution: "Sorted: 68, 69, 71, 72, 73, 75, 90. Median = 72 °F. Mean = 518 ÷ 7 = 74 °F, pulled upward by Saturday's 90 °F. The median, 72 °F, better represents a typical day.",
    dataEvidence: "Six of the seven highs are between 68 and 75 °F; Saturday is 90 °F.",
  }, [
    "The median, 72 °F, because it is not affected much by the 90 °F day",
    "The mean, 74 °F, because it uses every day's temperature",
    "The mean, 72 °F, because it is in the middle of the data",
    "The range, 22 °F, because it shows the full week",
  ], "A", {
    B: "The mean is 74 °F, but it is pulled upward by the 90 °F outlier, so it overstates a typical day.",
    C: "72 °F is the median, not the mean (the mean is 74 °F).",
    D: "Range measures spread, not a typical value.",
  }, (d) => {
    const t = rows(d).map((r) => num(r.temp));
    if (median(t) !== 72 || mean(t) !== 74) throw new Error("center");
    return "The median, 72 °F, because it is not affected much by the 90 °F day";
  }),

  // ===================================================================== PROBABILITY
  mc({
    slug: "pet-owners-apartment-probability", title: "Pet owners and housing", topic: "probability", skill: "conditional-probability",
    difficulty: 3, type: "data_mcq",
    objective: "Compute a conditional probability using the correct denominator from a two-way table.",
    question: "The table summarizes a survey of 280 residents. If a respondent who owns a pet is selected at random, what is the probability that the respondent lives in an apartment?",
    datasets: [{
      key: "pets", title: "Pet ownership by housing type",
      columns: [col("housing", "Housing", "text"), col("pet", "Owns a pet"), col("noPet", "No pet")],
      rows: [{ housing: "Apartment", pet: 36, noPet: 84 }, { housing: "House", pet: 96, noPet: 64 }],
    }],
    viz: [tableViz("pets", "housing")],
    hints: ["The condition is \"owns a pet\" — that group is the denominator.", "How many respondents own a pet in total?"],
    tags: ["conditional-probability", "two-way-table"],
    solution: "Pet owners = 36 + 96 = 132. Of these, 36 live in apartments. P(apartment | pet) = 36/132 = 3/11.",
    dataEvidence: "Owns a pet column: Apartment 36, House 96 (total 132).",
  }, ["3/10", "3/11", "9/70", "33/70"], "B", {
    A: "3/10 = 36/120 is the probability that an apartment resident owns a pet — the condition is reversed.",
    C: "9/70 = 36/280 uses all respondents as the denominator instead of only pet owners.",
    D: "33/70 = 132/280 is the probability that any respondent owns a pet.",
  }, (d) => {
    const apt = num(rows(d)[0]!.pet), total = apt + num(rows(d)[1]!.pet);
    const g = (a: number, b: number): number => (b ? g(b, a % b) : a);
    return `${apt / g(apt, total)}/${total / g(apt, total)}`;
  }),

  numeric({
    slug: "spinner-not-blue", title: "Experimental probability from spins", topic: "probability", skill: "conditional-probability",
    difficulty: 1, type: "numeric_entry",
    objective: "Compute an experimental probability of a complement.",
    question: "A spinner was spun 60 times. Based on the results shown, what is the experimental probability that a spin does NOT land on blue? Enter your answer as a decimal or fraction.",
    datasets: [{
      key: "spins", title: "Spinner results",
      columns: [col("color", "Color", "text"), col("count", "Times landed")],
      rows: [{ color: "Red", count: 18 }, { color: "Blue", count: 27 }, { color: "Green", count: 15 }],
    }],
    viz: [{ kind: "bar", datasetKey: "spins", config: { x: "color", y: ["count"], yLabel: "Times landed" }, interactions: { inspect: true } }],
    hints: ["Not blue = red or green."],
    tags: ["probability", "complement"],
    solution: "Not blue = 18 + 15 = 33 spins out of 60. 33/60 = 11/20 = 0.55.",
    dataEvidence: "Red 18 and Green 15 out of 60 total spins.",
  }, 0.55, 0.001, ["11/20", "33/60"], (d) => (num(rows(d)[0]!.count) + num(rows(d)[2]!.count)) / rows(d).reduce((a, r) => a + num(r.count), 0)),

  mc({
    slug: "library-reading-margin-of-error", title: "What a sample can tell us", topic: "probability", skill: "sampling",
    difficulty: 3, type: "passage_table",
    objective: "Draw an appropriate inference from a random sample with a margin of error.",
    passage: "A researcher selected 200 members of a city's public library at random and asked each one how many hours they spend reading in a typical week. The table summarizes the results. The margin of error describes a range of plausible values for the mean of the population the sample was drawn from.",
    question: "Based on the passage and the table, which conclusion is most appropriate?",
    datasets: [{
      key: "sample", title: "Weekly reading time — sample summary",
      columns: [col("stat", "Statistic", "text"), col("value", "Value")],
      rows: [{ stat: "Sample size", value: 200 }, { stat: "Sample mean (hours per week)", value: 5.2 }, { stat: "Margin of error (hours)", value: 0.6 }],
    }],
    viz: [tableViz("sample", "stat", { sort: false })],
    hints: ["Who was sampled: library members or all city residents?", "Plausible range = mean ± margin of error."],
    tags: ["sampling", "inference", "margin-of-error"],
    solution: "The sample was random from library members, so the inference applies to library members. The plausible range for their mean is 5.2 ± 0.6, from 4.6 to 5.8 hours per week.",
    passageEvidence: "\"…selected 200 members of a city's public library at random\" — the population is library members, not all residents.",
    dataEvidence: "Mean 5.2 hours, margin of error 0.6 hours → 4.6 to 5.8 hours.",
  }, [
    "It is plausible that the mean weekly reading time of all members of the library is between 4.6 and 5.8 hours.",
    "It is plausible that the mean weekly reading time of all residents of the city is between 4.6 and 5.8 hours.",
    "The mean weekly reading time of all members of the library is exactly 5.2 hours.",
    "Every member of the library reads between 4.6 and 5.8 hours per week.",
  ], "A", {
    B: "Only library members were sampled, so the result cannot be generalized to all city residents.",
    C: "A sample mean estimates the population mean; it does not determine it exactly.",
    D: "The margin of error is about the population MEAN, not about every individual.",
  }, (d) => {
    const m = num(rows(d)[1]!.value), e = num(rows(d)[2]!.value);
    return `It is plausible that the mean weekly reading time of all members of the library is between ${+(m - e).toFixed(1)} and ${+(m + e).toFixed(1)} hours.`;
  }),

  // ===================================================================== CLAIMS & EVIDENCE
  mc({
    slug: "parks-and-wellbeing", title: "Parks and well-being: what can we conclude?", topic: "claims-evidence", skill: "causation",
    difficulty: 2, type: "scatterplot",
    objective: "Distinguish association from causation in an observational study.",
    passage: "Researchers collected data from nine cities on the number of public parks per 10,000 residents and the average score residents gave on a well-being survey (0–100). The researchers did not assign parks to cities; they only observed existing conditions.",
    question: "Based on the passage and the scatterplot, which conclusion is best supported?",
    datasets: [{
      key: "cities", title: "Parks and well-being by city",
      columns: [col("city", "City", "text"), col("parks", "Parks per 10,000 residents"), col("wellbeing", "Well-being score")],
      rows: [
        { city: "City 1", parks: 1.2, wellbeing: 58 }, { city: "City 2", parks: 1.8, wellbeing: 61 }, { city: "City 3", parks: 2.5, wellbeing: 63 },
        { city: "City 4", parks: 3.1, wellbeing: 67 }, { city: "City 5", parks: 3.6, wellbeing: 66 }, { city: "City 6", parks: 4.2, wellbeing: 71 },
        { city: "City 7", parks: 4.9, wellbeing: 72 }, { city: "City 8", parks: 5.5, wellbeing: 76 }, { city: "City 9", parks: 6.3, wellbeing: 77 },
      ],
    }],
    viz: [{ kind: "scatter", datasetKey: "cities", config: { x: "parks", y: ["wellbeing"], xLabel: "Parks per 10,000 residents", yLabel: "Well-being score", pointLabel: "city" }, interactions: { trendLine: true, inspect: true } }],
    hints: ["Was this an experiment with random assignment?", "A strong pattern shows association, not necessarily cause."],
    tags: ["causation", "observational-study"],
    solution: "The points show a strong positive association (r ≈ 0.99): cities with more parks tend to have higher well-being scores. Because this is an observational study with no random assignment, other factors (such as income or climate) could explain the pattern, so we cannot conclude that parks cause higher well-being.",
    passageEvidence: "\"The researchers did not assign parks to cities; they only observed existing conditions.\"",
    dataEvidence: "Well-being rises from 58 (1.2 parks) to 77 (6.3 parks) with points close to a rising line.",
  }, [
    "Cities with more parks per resident tend to have higher well-being scores, but the data do not show that parks cause higher well-being.",
    "Building more parks in a city will cause residents' well-being scores to increase.",
    "There is no relationship between the number of parks and well-being scores.",
    "Higher well-being scores cause cities to build more parks.",
  ], "A", {
    B: "A causal claim requires an experiment with random assignment; this study only observed cities.",
    C: "The scatterplot shows a clear positive association.",
    D: "This is also a causal claim (in the reverse direction), which observational data cannot establish.",
  }, (d) => {
    const fit = linearRegression(rows(d).map((r) => ({ x: num(r.parks), y: num(r.wellbeing) })))!;
    if (fit.r < 0.9) throw new Error("weak");
    return "Cities with more parks per resident tend to have higher well-being scores, but the data do not show that parks cause higher well-being.";
  }),

  mc({
    slug: "skate-park-support-claim", title: "Evaluating a council member's claim", topic: "claims-evidence", skill: "evaluate-claims",
    difficulty: 2, type: "data_mcq",
    objective: "Test a numerical claim against pooled survey data, avoiding the average-of-percents trap.",
    passage: "A town surveyed residents in four neighborhoods about a proposed skate park. A council member claims that \"more than 60% of the residents surveyed support the skate park.\"",
    question: "Based on the table, is the council member's claim supported?",
    datasets: [{
      key: "survey", title: "Skate park survey",
      columns: [col("area", "Neighborhood", "text"), col("surveyed", "Residents surveyed"), col("support", "Residents in support")],
      rows: [
        { area: "North", surveyed: 50, support: 41 }, { area: "East", surveyed: 40, support: 30 },
        { area: "South", surveyed: 30, support: 9 }, { area: "West", surveyed: 80, support: 32 },
      ],
    }],
    viz: [
      tableViz("survey", "area"),
      { kind: "bar", datasetKey: "survey", config: { x: "area", y: ["surveyed", "support"], yLabel: "Residents" }, interactions: { toggleSeries: true, inspect: true } },
    ],
    hints: ["Add up all residents in support and all residents surveyed.", "Averaging the four neighborhood percents weights small and large neighborhoods equally."],
    tags: ["claims", "pooled-percent"],
    solution: "Total surveyed = 50 + 40 + 30 + 80 = 200. Total in support = 41 + 30 + 9 + 32 = 112. 112 ÷ 200 = 56%, which is not more than 60%, so the claim is not supported.",
    passageEvidence: "The claim is about all residents surveyed — a single pooled percentage.",
    dataEvidence: "112 of 200 surveyed residents support the park (56%).",
  }, [
    "Yes, because 41 of the 50 North residents (82%) support it.",
    "Yes, because more residents support the park than oppose it.",
    "No, because 112 of the 200 residents surveyed (56%) support it.",
    "No, because fewer than half of the West residents support it.",
  ], "C", {
    A: "North is only one neighborhood; the claim is about everyone surveyed.",
    B: "A majority (56%) supports it, but the claim is \"more than 60%.\"",
    D: "West alone does not determine the overall percent; the pooled result (56%) is what refutes the claim.",
  }, (d) => {
    const s = rows(d).reduce((a, r) => a + num(r.support), 0), t = rows(d).reduce((a, r) => a + num(r.surveyed), 0);
    return `No, because ${s} of the ${t} residents surveyed (${Math.round((s / t) * 1000) / 10}%) support it.`;
  }),
];
