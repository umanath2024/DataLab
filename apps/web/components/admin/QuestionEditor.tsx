"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { AnswerResult, AppRole, Dataset, QuestionDocument, QuestionStatus, Topic, Visualization, VisualizationKind } from "@satdl/types";
import { QUESTION_TYPE_LABELS, STATUS_TRANSITIONS, STATUS_LABELS, UPLOAD_LIMITS, SAT_DOMAIN_PSDA, canTransition } from "@satdl/shared";
import { validateQuestion } from "@satdl/validation";
import { gradeResponse } from "@satdl/question-engine";
import { browserApi, supabaseBrowser } from "@/lib/supabase/client";
import { QuestionPlayer } from "@/components/question/QuestionPlayer";
import { DataEditor } from "./DataEditor";
import { StatusPill } from "./StatusPill";

export function blankQuestion(): QuestionDocument {
  return {
    slug: "", title: "", satDomain: SAT_DOMAIN_PSDA, topicSlug: "tables", skillSlug: "read-tables", difficulty: 2,
    questionType: "passage_table", accessTier: "free", learningObjective: "", passage: "", questionText: "",
    answerFormat: "multiple_choice",
    options: ["A", "B", "C", "D"].map((label) => ({ label, body: "" })),
    answerKey: { format: "multiple_choice", correctLabel: "A" },
    explanations: { solution: "", passageEvidence: "", dataEvidence: "", options: {} },
    hints: [], tags: [],
    datasets: [{ key: "data", title: "Data", caption: "", columns: [{ key: "category", label: "Category", type: "text" }, { key: "value", label: "Value", type: "number" }], rows: [{ category: "", value: null }] }],
    visualizations: [{ kind: "table", datasetKey: "data", config: { x: "category", y: [] }, interactions: { sort: true, highlight: true, inspect: true } }],
    referenceImagePath: null,
  };
}

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

/** Local grading for preview only — mirrors the server (submit_answer). */
export function previewGrade(doc: QuestionDocument, a: { selectedLabel: string | null; numericResponse: string | null }): AnswerResult {
  const k = doc.answerKey;
  return {
    attemptId: null,
    isCorrect: gradeResponse(k, a),
    correctLabel: k.format === "multiple_choice" ? k.correctLabel : null,
    correctValue: k.format === "numeric" ? k.value : null,
    explanations: doc.explanations,
    skillName: doc.skillSlug,
  };
}

type Tab = "edit" | "preview" | "history";

export function QuestionEditor({ initial, roles, ocr }: {
  initial: QuestionDocument; roles: AppRole[];
  ocr?: { text: string; imageUrl: string | null; warnings: string[]; checkTokens: string[] } | null;
}) {
  const router = useRouter();
  const api = browserApi();
  const [doc, setDoc] = useState<QuestionDocument>(initial);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [tab, setTab] = useState<Tab>("edit");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const [comment, setComment] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(ocr?.imageUrl ?? null);
  const [history, setHistory] = useState<Awaited<ReturnType<typeof api.adminHistory>> | null>(null);
  const [previewKey, setPreviewKey] = useState(0);
  const [numbersChecked, setNumbersChecked] = useState(!ocr);

  const status: QuestionStatus = doc.status ?? "draft";
  const editable = !doc.id || status === "draft" || status === "pending_review";
  const isAdmin = roles.includes("admin");

  useEffect(() => { api.listTopics().then(setTopics).catch(() => {}); }, [api]);
  useEffect(() => {
    if (doc.referenceImagePath && !imageUrl) {
      supabaseBrowser().storage.from("reference-images").createSignedUrl(doc.referenceImagePath, 3600).then(({ data }) => setImageUrl(data?.signedUrl ?? null));
    }
  }, [doc.referenceImagePath, imageUrl]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const validation = useMemo(() => validateQuestion(doc), [doc]);
  const issues = validation.success ? [] : validation.error.issues.map((i) => `${i.path.join(" › ") || "question"}: ${i.message}`);

  const update = (patch: Partial<QuestionDocument>) => { setDoc((d) => ({ ...d, ...patch })); setDirty(true); };
  const topic = topics.find((t) => t.slug === doc.topicSlug);

  async function save() {
    setMsg(null);
    if (!validation.success) { setMsg({ ok: false, text: `Fix ${issues.length} issue(s) before saving.` }); return; }
    if (!numbersChecked) { setMsg({ ok: false, text: "Confirm that you checked all OCR-extracted numbers, units and symbols." }); return; }
    setSaving(true);
    try {
      const r = await api.adminSaveQuestion(validation.data as QuestionDocument);
      setDirty(false);
      setMsg({ ok: true, text: `Saved as draft (version ${r.version}).` });
      if (!doc.id) router.replace(`/admin/questions/${r.id}`);
      else { const fresh = await api.adminGetQuestion(r.id); setDoc(fresh); }
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setSaving(false);
    }
  }

  async function transition(to: QuestionStatus) {
    if (!doc.id) return;
    if (dirty) { setMsg({ ok: false, text: "Save your changes first." }); return; }
    if (to === "published" && !confirm("Publish this question? Students will see it immediately.")) return;
    try {
      await api.adminTransition(doc.id, to, comment);
      setComment("");
      setDoc(await api.adminGetQuestion(doc.id));
      setMsg({ ok: true, text: `Status changed to ${STATUS_LABELS[to]}.` });
      if (history) setHistory(await api.adminHistory(doc.id));
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  }

  async function uploadImage(file: File) {
    if (!UPLOAD_LIMITS.mimeTypes.includes(file.type as never)) return setMsg({ ok: false, text: "Use a PNG, JPEG or WebP image." });
    if (file.size > UPLOAD_LIMITS.maxBytes) return setMsg({ ok: false, text: "Images must be 5 MB or smaller." });
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabaseBrowser().storage.from("reference-images").upload(path, file, { contentType: file.type, upsert: false });
    if (error) return setMsg({ ok: false, text: error.message });
    update({ referenceImagePath: path });
    setImageUrl(URL.createObjectURL(file));
  }

  const setOptions = (n: number) => {
    const options = Array.from({ length: n }, (_, i) => doc.options[i] ?? { label: String.fromCharCode(65 + i), body: "" });
    const k = doc.answerKey;
    const key = k.format === "multiple_choice" && options.some((o) => o.label === k.correctLabel) ? k : { format: "multiple_choice" as const, correctLabel: "A" };
    update({ options, answerKey: key });
  };

  const transitions = doc.id ? STATUS_TRANSITIONS[status].filter((t) => canTransition(status, t.to, roles)) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-2xl font-extrabold">{doc.id ? doc.title || "Untitled" : "New question"}</h1>
        {doc.id ? <StatusPill status={status} /> : <span className="chip">Unsaved</span>}
        {doc.version ? <span className="chip">v{doc.version}</span> : null}
        {editable ? <button className="btn-primary" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save draft"}</button> : null}
      </div>
      {msg ? <p role="status" className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-ok-bg text-ok" : "bg-bad-bg text-bad"}`}>{msg.text}</p> : null}
      {!editable ? (
        <p className="rounded-lg bg-hl px-3 py-2 text-sm text-hl-border">
          This question is <strong>{STATUS_LABELS[status]}</strong> and locked. {isAdmin ? "Move it back to Draft (below) to edit — it will be hidden from students until re-published." : "An administrator can move it back to Draft for editing."}
        </p>
      ) : null}

      <div className="flex gap-1 border-b border-line" role="tablist">
        {(["edit", "preview", "history"] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} disabled={t === "history" && !doc.id}
            onClick={async () => { setTab(t); if (t === "history" && doc.id) setHistory(await api.adminHistory(doc.id)); if (t === "preview") setPreviewKey((k) => k + 1); }}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold capitalize disabled:opacity-40 ${tab === t ? "border-primary text-primary" : "border-transparent text-muted"}`}>
            {t === "edit" ? "Edit" : t === "preview" ? "Student preview" : "History"}
          </button>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          {tab === "edit" ? (
            <fieldset disabled={!editable} className="space-y-6 disabled:opacity-70">
              {ocr ? (
                <section className="card space-y-3 border-hl-border p-4">
                  <h2 className="font-bold">Imported from image — verify before saving</h2>
                  <div className="grid gap-4 md:grid-cols-2">
                    {imageUrl ? <img src={imageUrl} alt="Reference question" className="max-h-96 w-full rounded-lg border border-line object-contain" /> : null}
                    <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-surface-alt p-3 font-mono text-xs">{ocr.text}</pre>
                  </div>
                  <ul className="list-disc space-y-1 pl-5 text-sm text-hl-border">{ocr.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
                  {ocr.checkTokens.length ? <p className="text-xs text-muted">Values to double-check: {ocr.checkTokens.map((t) => <code key={t} className="mr-1 rounded bg-hl px-1">{t}</code>)}</p> : null}
                  <label className="flex items-center gap-2 text-sm font-semibold">
                    <input type="checkbox" className="h-5 w-5" checked={numbersChecked} onChange={(e) => setNumbersChecked(e.target.checked)} />
                    I have checked every number, unit, scientific name and symbol against the image.
                  </label>
                </section>
              ) : null}

              <Section title="Basics">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Question title"><input className="input" value={doc.title} onChange={(e) => update({ title: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })} /></Field>
                  <Field label="Slug (URL)"><input className="input font-mono" value={doc.slug} onChange={(e) => { setSlugTouched(true); update({ slug: slugify(e.target.value) }); }} /></Field>
                  <Field label="SAT domain"><input className="input" value={doc.satDomain} onChange={(e) => update({ satDomain: e.target.value })} /></Field>
                  <Field label="Question type">
                    <select className="input" value={doc.questionType} onChange={(e) => update({ questionType: e.target.value as QuestionDocument["questionType"] })}>
                      {Object.entries(QUESTION_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </Field>
                  <Field label="Topic">
                    <select className="input" value={doc.topicSlug} onChange={(e) => { const t = topics.find((x) => x.slug === e.target.value); update({ topicSlug: e.target.value, skillSlug: t?.skills[0]?.slug ?? "" }); }}>
                      {topics.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
                    </select>
                  </Field>
                  <Field label="Skill">
                    <select className="input" value={doc.skillSlug} onChange={(e) => update({ skillSlug: e.target.value })}>
                      {(topic?.skills ?? []).map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
                    </select>
                  </Field>
                  <Field label="Difficulty">
                    <select className="input" value={doc.difficulty} onChange={(e) => update({ difficulty: Number(e.target.value) as 1 | 2 | 3 })}>
                      <option value={1}>Easy</option><option value={2}>Medium</option><option value={3}>Hard</option>
                    </select>
                  </Field>
                  <Field label="Access">
                    <select className="input" value={doc.accessTier} onChange={(e) => update({ accessTier: e.target.value as "free" | "premium" })}>
                      <option value="free">Free</option><option value="premium">Premium</option>
                    </select>
                  </Field>
                  <Field label="Learning objective" wide><input className="input" value={doc.learningObjective} onChange={(e) => update({ learningObjective: e.target.value })} /></Field>
                  <Field label="Tags (comma-separated)" wide><input className="input" value={doc.tags.join(", ")} onChange={(e) => update({ tags: e.target.value.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean) })} /></Field>
                </div>
              </Section>

              <Section title="Passage / context">
                <textarea className="input min-h-32 py-2 leading-6" value={doc.passage ?? ""} onChange={(e) => update({ passage: e.target.value })} placeholder="Optional for table/chart-only questions. Inline math: \( \frac{a}{b} \)" />
              </Section>

              <Section title="Data tables" action={<button type="button" className="btn-ghost min-h-9 text-xs" onClick={() => update({ datasets: [...doc.datasets, { key: `data${doc.datasets.length + 1}`, title: "New table", columns: [{ key: "label", label: "Label", type: "text" }, { key: "value", label: "Value", type: "number" }], rows: [{ label: "", value: null }] }] })}>+ Table</button>}>
                <div className="space-y-4">
                  {doc.datasets.map((ds, i) => (
                    <DataEditor key={i} ds={ds}
                      onChange={(d) => update({ datasets: doc.datasets.map((x, j) => (j === i ? d : x)), visualizations: doc.visualizations.map((v) => (v.datasetKey === ds.key ? { ...v, datasetKey: d.key } : v)) })}
                      onRemove={() => update({ datasets: doc.datasets.filter((_, j) => j !== i), visualizations: doc.visualizations.filter((v) => v.datasetKey !== ds.key) })} />
                  ))}
                </div>
              </Section>

              <Section title="Visualizations" action={doc.datasets[0] ? <button type="button" className="btn-ghost min-h-9 text-xs" onClick={() => update({ visualizations: [...doc.visualizations, { kind: "bar", datasetKey: doc.datasets[0]!.key, config: { x: doc.datasets[0]!.columns[0]!.key, y: doc.datasets[0]!.columns.filter((c) => c.type !== "text").slice(0, 1).map((c) => c.key) }, interactions: { inspect: true } }] })}>+ Visualization</button> : null}>
                <div className="space-y-3">
                  {doc.visualizations.map((v, i) => (
                    <VizEditor key={i} viz={v} datasets={doc.datasets}
                      onChange={(nv) => update({ visualizations: doc.visualizations.map((x, j) => (j === i ? nv : x)) })}
                      onRemove={() => update({ visualizations: doc.visualizations.filter((_, j) => j !== i) })} />
                  ))}
                </div>
              </Section>

              <Section title="Question and answer">
                <Field label="Question text"><textarea className="input min-h-20 py-2" value={doc.questionText} onChange={(e) => update({ questionText: e.target.value })} /></Field>
                <div className="mt-3 flex flex-wrap gap-4 text-sm">
                  <label className="flex items-center gap-2"><input type="radio" checked={doc.answerFormat === "multiple_choice"} onChange={() => update({ answerFormat: "multiple_choice", options: doc.options.length ? doc.options : blankQuestion().options, answerKey: { format: "multiple_choice", correctLabel: "A" } })} /> Multiple choice</label>
                  <label className="flex items-center gap-2"><input type="radio" checked={doc.answerFormat === "numeric"} onChange={() => update({ answerFormat: "numeric", options: [], answerKey: { format: "numeric", value: 0, tolerance: 0, acceptedForms: [] }, explanations: { ...doc.explanations, options: {} } })} /> Numeric entry</label>
                </div>
                {doc.answerFormat === "multiple_choice" ? (
                  <div className="mt-3 space-y-2">
                    {doc.options.map((o, i) => (
                      <div key={o.label} className="grid gap-2 rounded-xl border border-line p-2 sm:grid-cols-[auto_1fr]">
                        <label className="flex items-center gap-2 text-sm font-bold">
                          <input type="radio" name="correct" checked={doc.answerKey.format === "multiple_choice" && doc.answerKey.correctLabel === o.label} onChange={() => update({ answerKey: { format: "multiple_choice", correctLabel: o.label } })} aria-label={`Mark ${o.label} correct`} />
                          {o.label}
                        </label>
                        <div className="space-y-1.5">
                          <input className="input" placeholder={`Option ${o.label}`} value={o.body} onChange={(e) => update({ options: doc.options.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)) })} />
                          {!(doc.answerKey.format === "multiple_choice" && doc.answerKey.correctLabel === o.label) ? (
                            <input className="input text-xs" placeholder={`Why ${o.label} is incorrect`} value={doc.explanations.options[o.label] ?? ""} onChange={(e) => update({ explanations: { ...doc.explanations, options: { ...doc.explanations.options, [o.label]: e.target.value } } })} />
                          ) : <p className="text-xs font-semibold text-ok">✓ Correct answer</p>}
                        </div>
                      </div>
                    ))}
                    <div className="flex gap-2 text-xs">
                      {doc.options.length < 6 ? <button type="button" className="btn-ghost min-h-9" onClick={() => setOptions(doc.options.length + 1)}>+ Option</button> : null}
                      {doc.options.length > 2 ? <button type="button" className="btn-ghost min-h-9" onClick={() => setOptions(doc.options.length - 1)}>− Remove last</button> : null}
                    </div>
                  </div>
                ) : doc.answerKey.format === "numeric" ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <Field label="Correct value"><input className="input tabular" type="number" step="any" value={doc.answerKey.value} onChange={(e) => update({ answerKey: { ...(doc.answerKey as Extract<QuestionDocument["answerKey"], { format: "numeric" }>), value: Number(e.target.value) } })} /></Field>
                    <Field label="Tolerance (±)"><input className="input tabular" type="number" step="any" min={0} value={doc.answerKey.tolerance} onChange={(e) => update({ answerKey: { ...(doc.answerKey as Extract<QuestionDocument["answerKey"], { format: "numeric" }>), tolerance: Number(e.target.value) } })} /></Field>
                    <Field label="Also accept (e.g. 7/2)"><input className="input" value={(doc.answerKey.acceptedForms ?? []).join(", ")} onChange={(e) => update({ answerKey: { ...(doc.answerKey as Extract<QuestionDocument["answerKey"], { format: "numeric" }>), acceptedForms: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) } })} /></Field>
                  </div>
                ) : null}
              </Section>

              <Section title="Explanation">
                <Field label="Step-by-step solution"><textarea className="input min-h-28 py-2" value={doc.explanations.solution} onChange={(e) => update({ explanations: { ...doc.explanations, solution: e.target.value } })} /></Field>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <Field label="Evidence from the passage"><textarea className="input min-h-20 py-2" value={doc.explanations.passageEvidence ?? ""} onChange={(e) => update({ explanations: { ...doc.explanations, passageEvidence: e.target.value } })} /></Field>
                  <Field label="Evidence from the table / graph"><textarea className="input min-h-20 py-2" value={doc.explanations.dataEvidence ?? ""} onChange={(e) => update({ explanations: { ...doc.explanations, dataEvidence: e.target.value } })} /></Field>
                </div>
              </Section>

              <Section title="Hints (optional)" action={doc.hints.length < 5 ? <button type="button" className="btn-ghost min-h-9 text-xs" onClick={() => update({ hints: [...doc.hints, ""] })}>+ Hint</button> : null}>
                <div className="space-y-2">
                  {doc.hints.map((h, i) => (
                    <div key={i} className="flex gap-2">
                      <input className="input" value={h} placeholder={`Hint ${i + 1}`} onChange={(e) => update({ hints: doc.hints.map((x, j) => (j === i ? e.target.value : x)) })} />
                      <button type="button" className="btn-ghost text-bad" onClick={() => update({ hints: doc.hints.filter((_, j) => j !== i) })} aria-label={`Remove hint ${i + 1}`}>×</button>
                    </div>
                  ))}
                  {!doc.hints.length ? <p className="text-sm text-muted">No hints yet.</p> : null}
                </div>
              </Section>

              <Section title="Reference image">
                <div className="flex flex-wrap items-start gap-4">
                  {imageUrl ? <img src={imageUrl} alt="Reference" className="max-h-48 rounded-lg border border-line" /> : <p className="text-sm text-muted">No reference image.</p>}
                  <label className="btn-ghost cursor-pointer">
                    Upload image
                    <input type="file" accept={UPLOAD_LIMITS.mimeTypes.join(",")} className="sr-only" onChange={(e) => e.target.files?.[0] && uploadImage(e.target.files[0])} />
                  </label>
                </div>
                <p className="mt-1 text-xs text-muted">PNG, JPEG or WebP, up to 5 MB. Stored privately; visible to staff only.</p>
              </Section>
            </fieldset>
          ) : tab === "preview" ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted">Exactly what students see. Answers are graded locally and not recorded.</span>
                <div className="ml-auto flex rounded-xl border border-line p-1">
                  {(["desktop", "mobile"] as const).map((d) => (
                    <button key={d} className={`rounded-lg px-3 py-1.5 text-sm font-semibold capitalize ${device === d ? "bg-primary text-on-primary" : ""}`} onClick={() => { setDevice(d); setPreviewKey((k) => k + 1); }}>{d}</button>
                  ))}
                </div>
              </div>
              {!validation.success ? <p className="rounded-lg bg-hl px-3 py-2 text-sm text-hl-border">The question has validation issues; the preview may be incomplete.</p> : null}
              <div className={device === "mobile" ? "mx-auto w-[390px] max-w-full rounded-[2rem] border-8 border-brand-ink bg-bg p-3 shadow-2xl" : "card p-4"}>
                <QuestionPlayer key={previewKey} question={{ ...doc, topicName: topic?.name }} forceMobile={device === "mobile"}
                  onSubmit={async (a) => ({ ...previewGrade(doc, a), skillName: topic?.skills.find((s) => s.slug === doc.skillSlug)?.name ?? doc.skillSlug })} />
              </div>
            </div>
          ) : (
            <HistoryPanel history={history} canRestore={editable} onRestore={async (v) => {
              if (!doc.id || !confirm(`Restore version ${v}? This creates a new version with that content.`)) return;
              try { await api.adminRestoreVersion(doc.id, v); setDoc(await api.adminGetQuestion(doc.id)); setHistory(await api.adminHistory(doc.id)); setMsg({ ok: true, text: `Restored version ${v}.` }); }
              catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
            }} />
          )}
        </div>

        <aside className="space-y-4 xl:sticky xl:top-4 xl:self-start">
          <section className="card p-4">
            <h2 className="mb-2 font-bold">Validation</h2>
            {issues.length === 0 ? <p className="text-sm text-ok">✓ Question is complete and consistent.</p> : (
              <ul className="max-h-72 space-y-1 overflow-auto text-xs text-bad">{issues.slice(0, 30).map((s, i) => <li key={i}>• {s}</li>)}</ul>
            )}
          </section>
          {doc.id ? (
            <section className="card space-y-3 p-4">
              <h2 className="font-bold">Publishing workflow</h2>
              <ol className="flex flex-wrap gap-1 text-[11px]">
                {(["draft", "pending_review", "approved", "published"] as QuestionStatus[]).map((s) => (
                  <li key={s} className={`rounded-full px-2 py-0.5 font-semibold ${s === status ? "bg-primary text-on-primary" : "bg-surface-alt text-muted"}`}>{STATUS_LABELS[s]}</li>
                ))}
              </ol>
              {transitions.length ? (
                <>
                  <textarea className="input min-h-16 py-2 text-sm" placeholder="Review comment (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
                  <div className="flex flex-wrap gap-2">
                    {transitions.map((t) => (
                      <button key={t.to} className={t.to === "published" ? "btn-primary" : t.to === "archived" ? "btn-danger" : "btn-ghost"} onClick={() => transition(t.to)}>
                        {{ draft: "Back to draft", pending_review: "Submit for review", approved: "Approve", published: "Publish", archived: "Archive" }[t.to]}
                      </button>
                    ))}
                  </div>
                </>
              ) : <p className="text-sm text-muted">No actions available for your role at this stage.</p>}
              <p className="text-xs text-muted">Only Published questions are visible to students. Questions are never deleted once students have attempted them — archive instead.</p>
            </section>
          ) : <p className="card p-4 text-sm text-muted">Save the draft to start the review workflow.</p>}
        </aside>
      </div>
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between"><h2 className="font-bold">{title}</h2>{action}</div>
      {children}
    </section>
  );
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return <label className={`block ${wide ? "sm:col-span-2" : ""}`}><span className="label">{label}</span>{children}</label>;
}

function VizEditor({ viz, datasets, onChange, onRemove }: { viz: Visualization; datasets: Dataset[]; onChange: (v: Visualization) => void; onRemove: () => void }) {
  const ds = datasets.find((d) => d.key === viz.datasetKey) ?? datasets[0];
  const numeric = ds?.columns.filter((c) => c.type !== "text") ?? [];
  const set = (p: Partial<Visualization>) => onChange({ ...viz, ...p });
  const setCfg = (p: Partial<Visualization["config"]>) => set({ config: { ...viz.config, ...p } });
  const setInt = (p: Partial<Visualization["interactions"]>) => set({ interactions: { ...viz.interactions, ...p } });
  const toggles: [keyof Visualization["interactions"], string, VisualizationKind[]][] = [
    ["sort", "Sort", ["table"]], ["filter", "Filter", ["table"]], ["highlight", "Highlight", ["table", "bar", "line", "scatter"]],
    ["inspect", "Inspect values", ["table", "bar", "line", "scatter"]], ["toggleSeries", "Toggle series", ["bar", "line"]], ["trendLine", "Best-fit line", ["scatter"]],
  ];
  return (
    <div className="space-y-3 rounded-xl border border-line p-3">
      <div className="grid gap-2 sm:grid-cols-4">
        <Field label="Type">
          <select className="input" value={viz.kind} onChange={(e) => set({ kind: e.target.value as VisualizationKind })}>
            <option value="table">Interactive table</option><option value="bar">Bar chart</option><option value="line">Line graph</option><option value="scatter">Scatterplot</option>
          </select>
        </Field>
        <Field label="Data table">
          <select className="input" value={viz.datasetKey} onChange={(e) => set({ datasetKey: e.target.value })}>
            {datasets.map((d) => <option key={d.key} value={d.key}>{d.title}</option>)}
          </select>
        </Field>
        <Field label={viz.kind === "table" ? "Label column" : "X axis"}>
          <select className="input" value={viz.config.x} onChange={(e) => setCfg({ x: e.target.value })}>
            {ds?.columns.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        </Field>
        <Field label="Title (optional)"><input className="input" value={viz.title ?? ""} onChange={(e) => set({ title: e.target.value || null })} /></Field>
      </div>
      {viz.kind !== "table" ? (
        <div className="grid gap-2 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <span className="label">Y series</span>
            <div className="flex flex-wrap gap-2">
              {numeric.map((c) => (
                <label key={c.key} className="chip min-h-9 cursor-pointer">
                  <input type="checkbox" checked={viz.config.y.includes(c.key)} onChange={(e) => setCfg({ y: e.target.checked ? [...viz.config.y, c.key] : viz.config.y.filter((k) => k !== c.key) })} /> {c.label}
                </label>
              ))}
            </div>
          </div>
          <Field label="X label"><input className="input" value={viz.config.xLabel ?? ""} onChange={(e) => setCfg({ xLabel: e.target.value || undefined })} /></Field>
          <Field label="Y label"><input className="input" value={viz.config.yLabel ?? ""} onChange={(e) => setCfg({ yLabel: e.target.value || undefined })} /></Field>
        </div>
      ) : null}
      <div>
        <span className="label">Student interactions (enable only what serves the objective)</span>
        <div className="flex flex-wrap gap-2">
          {toggles.filter((t) => t[2].includes(viz.kind)).map(([k, label]) => (
            <label key={k} className="chip min-h-9 cursor-pointer"><input type="checkbox" checked={!!viz.interactions[k]} onChange={(e) => setInt({ [k]: e.target.checked })} /> {label}</label>
          ))}
          <label className="chip min-h-9 cursor-pointer">
            <input type="checkbox" checked={!!viz.interactions.whatIf} onChange={(e) => setInt({ whatIf: e.target.checked && numeric[0] ? { column: numeric[0].key, label: "What if", min: 0.5, max: 1.5, step: 0.01, mode: "scale" } : null })} /> What-if slider
          </label>
        </div>
      </div>
      {viz.interactions.whatIf ? (
        <div className="grid gap-2 rounded-lg bg-sim-bg p-2 sm:grid-cols-6">
          <Field label="Column"><select className="input" value={viz.interactions.whatIf.column} onChange={(e) => setInt({ whatIf: { ...viz.interactions.whatIf!, column: e.target.value } })}>{numeric.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select></Field>
          <Field label="Label"><input className="input" value={viz.interactions.whatIf.label} onChange={(e) => setInt({ whatIf: { ...viz.interactions.whatIf!, label: e.target.value } })} /></Field>
          <Field label="Mode"><select className="input" value={viz.interactions.whatIf.mode} onChange={(e) => setInt({ whatIf: { ...viz.interactions.whatIf!, mode: e.target.value as "scale" | "offset" } })}><option value="scale">Multiply (×)</option><option value="offset">Add (+)</option></select></Field>
          {(["min", "max", "step"] as const).map((k) => (
            <Field key={k} label={k}><input className="input tabular" type="number" step="any" value={viz.interactions.whatIf![k]} onChange={(e) => setInt({ whatIf: { ...viz.interactions.whatIf!, [k]: Number(e.target.value) } })} /></Field>
          ))}
        </div>
      ) : null}
      <button type="button" className="text-xs text-bad underline" onClick={onRemove}>Remove visualization</button>
    </div>
  );
}

function HistoryPanel({ history, canRestore, onRestore }: { history: Awaited<ReturnType<ReturnType<typeof browserApi>["adminHistory"]>> | null; canRestore: boolean; onRestore: (v: number) => void }) {
  if (!history) return <p className="text-sm text-muted">Loading history…</p>;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="card p-4">
        <h2 className="mb-2 font-bold">Versions</h2>
        <ul className="divide-y divide-line text-sm">
          {history.versions.map((v) => (
            <li key={v.version} className="flex items-center gap-2 py-2">
              <span className="chip">v{v.version}</span>
              <span className="flex-1 text-xs text-muted">{v.createdBy ?? "system"} · {new Date(v.createdAt).toLocaleString()}</span>
              {canRestore ? <button className="text-xs text-primary underline" onClick={() => onRestore(v.version)}>Restore</button> : null}
            </li>
          ))}
        </ul>
      </section>
      <section className="card p-4">
        <h2 className="mb-2 font-bold">Review log</h2>
        {history.reviews.length ? (
          <ul className="space-y-2 text-sm">
            {history.reviews.map((r, i) => (
              <li key={i}>
                <span className="font-semibold">{STATUS_LABELS[r.fromStatus as QuestionStatus]} → {STATUS_LABELS[r.toStatus as QuestionStatus]}</span>
                <span className="text-xs text-muted"> · {r.reviewer ?? "system"} · {new Date(r.createdAt).toLocaleString()}</span>
                {r.comment ? <p className="text-xs text-muted">“{r.comment}”</p> : null}
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted">No reviews yet.</p>}
      </section>
    </div>
  );
}
