"use client";
/**
 * Replaceable OCR service abstraction.
 *
 * Default provider: Tesseract.js running entirely in the administrator's
 * browser (no API key, image never leaves the device for OCR). To switch to a
 * hosted provider (e.g. Google Cloud Vision, AWS Textract, Azure Document
 * Intelligence), implement OcrProvider — typically by calling a Supabase Edge
 * Function that holds the provider key server-side — and change
 * `activeOcrProvider`. See docs/admin-guide.md → "Changing the OCR provider".
 */
export interface OcrResult {
  text: string;
  /** 0–100 */
  confidence: number;
  provider: string;
}

export interface OcrProvider {
  name: string;
  recognize(image: Blob, onProgress?: (fraction: number, status: string) => void): Promise<OcrResult>;
}

export const tesseractProvider: OcrProvider = {
  name: "tesseract.js (in-browser)",
  async recognize(image, onProgress) {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng", 1, {
      logger: (m: { progress: number; status: string }) => onProgress?.(m.progress ?? 0, m.status ?? ""),
    });
    try {
      // preserve spacing so table columns survive as runs of spaces
      await worker.setParameters({ preserve_interword_spaces: "1" });
      const { data } = await worker.recognize(image);
      return { text: data.text, confidence: Math.round(data.confidence), provider: this.name };
    } finally {
      await worker.terminate();
    }
  },
};

/** Example of a server-side provider via a Supabase Edge Function named "ocr". */
export function edgeFunctionProvider(invoke: (body: FormData) => Promise<{ text: string; confidence?: number }>): OcrProvider {
  return {
    name: "edge-function",
    async recognize(image) {
      const fd = new FormData();
      fd.append("image", image);
      const r = await invoke(fd);
      return { text: r.text, confidence: r.confidence ?? 0, provider: "edge-function" };
    },
  };
}

export const activeOcrProvider: OcrProvider = tesseractProvider;
