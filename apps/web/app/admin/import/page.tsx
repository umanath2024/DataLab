"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ColumnType, QuestionDocument } from "@satdl/types";
import { UPLOAD_LIMITS } from "@satdl/shared";
import { parseOcrText, toNumber } from "@satdl/question-engine";
import { activeOcrProvider } from "@/lib/ocr";
import { browserApi, supabaseBrowser } from "@/lib/supabase/client";
import { blankQuestion } from "@/components/admin/QuestionEditor";

type Step = "pick" | "uploading" | "ocr" | "done" | "error";

/**
 * Reference image import: upload → Supabase Storage → OCR → parse → editable
 * draft in the question editor. Nothing is saved until the administrator has
 * verified the content, and OCR output is never published automatically.
 */
export default function ImportPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("pick");
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);

  function choose(f: File | undefined) {
    setError(null);
    if (!f) return;
    if (!UPLOAD_LIMITS.mimeTypes.includes(f.type as never)) return setError("Use a PNG, JPEG or WebP image.");
    if (f.size > UPLOAD_LIMITS.maxBytes) return setError("Images must be 5 MB or smaller.");
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function run() {
    if (!file) return;
    try {
      setStep("uploading");
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `imports/${crypto.randomUUID()}.${ext}`;
      const up = await supabaseBrowser().storage.from("reference-images").upload(path, file, { contentType: file.type });
      if (up.error) throw new Error(`Upload failed: ${up.error.message}`);

      setStep("ocr");
      const ocr = await activeOcrProvider.recognize(file, (p, s) => { setProgress(p); setStatus(s); });
      const parsed = parseOcrText(ocr.text);

      const doc: QuestionDocument = { ...blankQuestion(), referenceImagePath: path, title: "Imported question (verify)", passage: parsed.passage, questionText: parsed.questionText };
      if (parsed.options.length >= 2) {
        doc.options = parsed.options.map((o, i) => ({ label: String.fromCharCode(65 + i), body: o.body }));
        doc.answerKey = { format: "multiple_choice", correctLabel: "A" };
      }
      if (parsed.table) {
        const used = new Set<string>();
        const columns = parsed.table.headers.map((h, i) => {
          const vals = parsed.table!.rows.map((r) => r[i] ?? "");
          const numeric = vals.every((v) => toNumber(v) !== null);
          let key = (h.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || `col${i + 1}`).replace(/^(\d)/, "c$1").slice(0, 40);
          while (used.has(key)) key = `${key}_${i}`;
          used.add(key);
          return { key, label: h, type: (numeric ? "number" : "text") as ColumnType, unit: null };
        });
        doc.datasets = [{
          key: "data", title: "Imported table", caption: "Reconstructed from OCR — verify every value.", columns,
          rows: parsed.table.rows.map((r) => Object.fromEntries(columns.map((c, i) => [c.key, c.type === "text" ? (r[i] ?? "") : toNumber(r[i] ?? "")]))),
        }];
        doc.visualizations = [{ kind: "table", datasetKey: "data", config: { x: columns[0]!.key, y: [] }, interactions: { sort: true, highlight: true, inspect: true } }];
      }
      sessionStorage.setItem("satdl-ocr-draft", JSON.stringify({
        doc,
        ocr: { text: ocr.text, imageUrl: null, warnings: [`OCR confidence ${ocr.confidence}% (${ocr.provider}).`, ...parsed.warnings], checkTokens: parsed.checkTokens },
      }));
      await browserApi().adminLog("ocr.import", null, { path, provider: ocr.provider, confidence: ocr.confidence, chars: ocr.text.length }).catch(() => {});
      setStep("done");
      router.push("/admin/questions/new?from=ocr");
    } catch (e) {
      setError((e as Error).message);
      setStep("error");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Import from a reference image</h1>
        <p className="text-sm text-muted">Upload a screenshot or photo of a question. We extract the text, try to identify the passage, table and answer options, and open an editable <strong>draft</strong>. You must verify everything before saving.</p>
      </div>
      <ol className="grid gap-2 text-xs sm:grid-cols-4">
        {["Upload image", "Store privately", "Extract text (OCR)", "Review draft"].map((s, i) => (
          <li key={s} className={`rounded-lg px-3 py-2 font-semibold ${i <= ["pick", "uploading", "ocr", "done"].indexOf(step) ? "bg-primary text-on-primary" : "bg-surface-alt text-muted"}`}>{i + 1}. {s}</li>
        ))}
      </ol>
      <label className="card flex min-h-48 cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed p-6 text-center hover:border-primary"
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); choose(e.dataTransfer.files[0]); }}>
        {preview ? <img src={preview} alt="Selected reference" className="max-h-80 rounded-lg" /> : (
          <>
            <span className="text-3xl" aria-hidden>🖼️</span>
            <span className="font-semibold">Drop an image here or click to choose</span>
            <span className="text-xs text-muted">PNG, JPEG or WebP · up to 5 MB</span>
          </>
        )}
        <input type="file" accept={UPLOAD_LIMITS.mimeTypes.join(",")} className="sr-only" onChange={(e) => choose(e.target.files?.[0])} />
      </label>
      {error ? <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad">{error}</p> : null}
      {step === "ocr" || step === "uploading" ? (
        <div className="card p-4" role="status">
          <p className="text-sm font-semibold">{step === "uploading" ? "Uploading…" : `Reading text… ${status}`}</p>
          <div className="mt-2 h-2 rounded-full bg-surface-alt"><div className="h-2 rounded-full bg-primary transition-all" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
          <p className="mt-2 text-xs text-muted">The first run downloads the OCR engine (~10 MB) into your browser.</p>
        </div>
      ) : null}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={!file || step === "uploading" || step === "ocr"} onClick={run}>Extract and create draft</button>
        <button className="btn-ghost" onClick={() => router.push("/admin/questions/new")}>Build manually instead</button>
      </div>
      <p className="text-xs text-muted">OCR engine: {activeOcrProvider.name}. Images are stored in a private bucket readable only by staff. OCR never publishes anything.</p>
    </div>
  );
}
