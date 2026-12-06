# Administrator guide

Content Studio lives at `/admin` (dark navy sidebar with the amber **STUDIO** badge). Reviewers can create, edit and approve; administrators can also publish, archive, load launch content and manage roles.

## Creating a question
**Questions → + New question.**
1. **Basics** — title (slug fills in automatically), SAT domain, question type, topic, skill, difficulty, Free/Premium access, learning objective, tags.
2. **Passage / context** — optional for table/chart-only questions; required for "Passage + table/graph". Inline math: `\( \frac{a}{b} \)` (dollar signs are plain text so prices work).
3. **Data tables** — the structured editor: rename columns, set key/type (text, number, percent)/unit, add/remove rows and columns, or **Paste CSV / spreadsheet** to replace the table. Number cells turn red if they aren't numbers.
4. **Visualizations** — table, bar, line or scatter on any dataset; choose X and Y series; enable only the interactions that serve the learning goal: sort, filter, highlight, inspect values, toggle series, best-fit line, and a **what-if slider** (multiply or add to one column; students see a clearly labelled simulated copy).
5. **Question and answer** — multiple choice (2–6 options; pick the correct one with the radio button; explain each wrong option) or numeric entry (value, ± tolerance, extra accepted forms like `7/2`).
6. **Explanation** — step-by-step solution, passage evidence, data evidence.
7. **Hints** — optional, up to 5.
8. **Reference image** — optional PNG/JPEG/WebP ≤ 5 MB, stored privately.

The **Validation** panel lists every problem (missing explanation for a wrong option, text in a number column, a chart on a missing column…). Save is blocked until it's clean. The server re-validates on save.

## Preview
**Student preview** tab renders the exact student player in **Desktop** or **Mobile** frame. Try the interactions and submit answers — grading is local and nothing is recorded.

## Publishing workflow
`Draft → Submit for review → Approve → Publish` (publish is admin-only), with an optional comment at each step. Only **Published** questions are visible to students. Published/approved questions are locked: move back to **Draft** to edit (it disappears for students until re-published). **Archive** retires a question; questions with student attempts can never be deleted. Every save creates a version — see **History** to view versions/review log or **Restore** an earlier version (creates a new version).

## Importing from a reference image (OCR)
**Import from image** → drop a screenshot → **Extract and create draft**. The image is uploaded to private storage, text is extracted in your browser (Tesseract.js; first run downloads ~10 MB), and the parser proposes the passage, question, A–D options and a table. The editor opens with the image and raw OCR text side by side, warnings, and the list of numbers/symbols to double-check. You must tick **"I have checked every number, unit, scientific name and symbol"** before saving. OCR never sets the correct answer and never publishes. Only import material you have the rights to use; write original questions for publication.

### Changing the OCR provider
`apps/web/lib/ocr.ts` defines the `OcrProvider` interface. To use a hosted service (Google Vision, AWS Textract, Azure), deploy a Supabase Edge Function that holds the provider key as a function secret, wrap it with `edgeFunctionProvider(...)`, and set `activeOcrProvider`. Never put OCR API keys in the web app.

## Launch content
The launch set is 31 original SAT Reading & Writing questions on quantitative evidence (Command of Evidence: Quantitative): a short passage with a claim or a blank, a table or graph, and four statement choices. The correct choice must be accurate to the data **and** do what the text requires; distractors are inaccurate, or accurate but irrelevant or incomplete. Each question's correct choice is re-derived from its own data by the content verifier before it can be loaded.

- **Replace and publish** edits the original launch questions in place (same records, new versions) — use this after the content is revised. Earlier versions remain in each question's History.
- **Load and publish / Load as drafts** creates only launch questions that don't exist yet.

### Writing a quantitative-evidence question
1. Passage (2–5 sentences): context, then a claim, hypothesis, or a sentence ending in a blank (\_\_\_\_\_\_).
2. Data: one table or graph; invent realistic, internally consistent numbers.
3. Prompt: e.g. "Which choice most effectively uses data from the table to complete the statement?" or "Which choice best describes data from the graph that support/weaken the claim?"
4. Choices: one accurate *and* relevant; typically one or two accurate-but-irrelevant (or incomplete); one or two inaccurate.
5. Explain why each wrong choice fails (inaccurate vs. irrelevant).

## Team & roles
Grant/remove **Reviewer** or **Administrator** by email (the person must have signed up). You cannot remove your own admin role. All changes are audit-logged.

## Usage & users (administrators)
**Usage & users** shows sign-ups (total, today, last 7 days, selected period), how many accounts have tried at least one question, active students (answered ≥ 1 question today / 7 / 30 days), answers and accuracy, practice time, daily charts of sign-ups and activity, where answers come from (web, iPhone/iPad, Android), usage and accuracy by topic, the most-answered and hardest questions, and the 100 most recent sign-ups with a CSV download. Choose 7/30/90 days; test accounts (`@satdatalab.test`) are excluded unless you tick **Include test accounts**. Days are counted in your browser's time zone. The data comes from the admin-only `admin_usage_stats` database function. Answers submitted before platform tracking was added appear as "Before tracking".
