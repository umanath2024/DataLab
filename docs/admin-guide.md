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
**Launch content** loads the 31 verified original questions through the normal workflow (≈2 s per question to respect the rate limit). Already-present slugs are skipped.

## Team & roles
Grant/remove **Reviewer** or **Administrator** by email (the person must have signed up). You cannot remove your own admin role. All changes are audit-logged.

## Usage & users (administrators)
**Usage & users** shows sign-ups (total, today, last 7 days, selected period), how many accounts have tried at least one question, active students (answered ≥ 1 question today / 7 / 30 days), answers and accuracy, practice time, daily charts of sign-ups and activity, where answers come from (web, iPhone/iPad, Android), usage and accuracy by topic, the most-answered and hardest questions, and the 100 most recent sign-ups with a CSV download. Choose 7/30/90 days; test accounts (`@satdatalab.test`) are excluded unless you tick **Include test accounts**. Days are counted in your browser's time zone. The data comes from the admin-only `admin_usage_stats` database function. Answers submitted before platform tracking was added appear as "Before tracking".
