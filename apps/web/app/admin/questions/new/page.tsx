"use client";
import { useEffect, useState } from "react";
import type { QuestionDocument } from "@satdl/types";
import { useAuth } from "@/components/AuthProvider";
import { QuestionEditor, blankQuestion } from "@/components/admin/QuestionEditor";
import { Loading } from "@/components/ui/States";

/** New question. If arriving from "Import from image", loads the OCR draft from sessionStorage. */
export default function NewQuestionPage() {
  const { roles, loading } = useAuth();
  const [state, setState] = useState<{ doc: QuestionDocument; ocr: { text: string; imageUrl: string | null; warnings: string[]; checkTokens: string[] } | null } | null>(null);
  useEffect(() => {
    let ocr = null, doc = blankQuestion();
    try {
      const raw = sessionStorage.getItem("satdl-ocr-draft");
      if (raw && new URLSearchParams(location.search).get("from") === "ocr") {
        const parsed = JSON.parse(raw);
        doc = parsed.doc;
        ocr = parsed.ocr;
      }
    } catch {}
    setState({ doc, ocr });
  }, []);
  if (loading || !state) return <Loading />;
  return <QuestionEditor initial={state.doc} roles={roles} ocr={state.ocr} />;
}
