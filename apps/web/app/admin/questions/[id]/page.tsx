"use client";
import { use } from "react";
import { useAuth } from "@/components/AuthProvider";
import { QuestionEditor } from "@/components/admin/QuestionEditor";
import { browserApi } from "@/lib/supabase/client";
import { useAsync } from "@/lib/useAsync";
import { Loading, ErrorState } from "@/components/ui/States";

export default function EditQuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { roles, loading } = useAuth();
  const q = useAsync(() => browserApi().adminGetQuestion(id), [id]);
  if (loading || q.loading) return <Loading />;
  if (q.error || !q.data) return <ErrorState message={q.error ?? "Not found"} onRetry={q.reload} />;
  return <QuestionEditor key={`${q.data.id}-${q.data.version}`} initial={q.data} roles={roles} />;
}
