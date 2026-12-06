import { STATUS_LABELS } from "@satdl/shared";
import type { QuestionStatus } from "@satdl/types";

export function StatusPill({ status }: { status: QuestionStatus }) {
  const cls: Record<QuestionStatus, string> = {
    draft: "bg-surface-alt text-muted",
    pending_review: "bg-hl text-hl-border",
    approved: "bg-sim-bg text-sim",
    published: "bg-ok-bg text-ok",
    archived: "bg-bad-bg text-bad",
  };
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls[status]}`}>{STATUS_LABELS[status]}</span>;
}

