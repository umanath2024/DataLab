import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import type { AnswerResult, StudentQuestion } from "@satdl/types";
import { api } from "@/lib/supabase";
import { cacheKey, useAuth } from "@/lib/auth";
import { useCachedQuery } from "@/lib/data";
import { useTheme } from "@/lib/theme";
import { Button, Card, ErrorBox, Loading, OfflineBanner, T } from "@/components/ui";
import { Explanation } from "@/components/MobileQuestionPlayer";

export default function Review() {
  const { session } = useAuth();
  const { c } = useTheme();
  const qs = useCachedQuery(cacheKey(session, "questions"), () => api.listQuestions(null));
  const [open, setOpen] = useState<string | null>(null);
  useFocusEffect(useCallback(() => { qs.reload(); }, [qs.reload]));
  if (qs.loading && !qs.data) return <Loading />;
  if (!qs.data) return <View style={{ padding: 16 }}><ErrorBox message={qs.error ?? "Could not load."} onRetry={qs.reload} /></View>;
  const attempted = qs.data.filter((q) => q.attempted);

  return (
    <FlatList
      data={attempted}
      keyExtractor={(q) => q.id}
      contentContainerStyle={{ padding: 16, gap: 10 }}
      refreshControl={<RefreshControl refreshing={qs.loading} onRefresh={qs.reload} tintColor={c.primary} />}
      ListHeaderComponent={<View style={{ gap: 8 }}><OfflineBanner visible={qs.fromCache} /><T muted size={14}>Questions you've answered, with full explanations. Synced with your account on every device.</T></View>}
      ListEmptyComponent={<Card><T>Nothing to review yet. Answer a question in the Learn tab.</T></Card>}
      renderItem={({ item: q }) => (
        <Card style={{ gap: 10 }}>
          <Pressable onPress={() => setOpen(open === q.id ? null : q.id)} style={{ flexDirection: "row", gap: 10, minHeight: 44, alignItems: "center" }} accessibilityRole="button" accessibilityState={{ expanded: open === q.id }}>
            <T bold style={{ color: q.lastCorrect ? c.success : c.danger }}>{q.lastCorrect ? "✓" : "✗"}</T>
            <T bold size={15} style={{ flex: 1 }}>{q.title}</T>
            <T muted>{open === q.id ? "▲" : "▼"}</T>
          </Pressable>
          {open === q.id ? <Detail id={q.id} slug={q.slug} /> : null}
        </Card>
      )}
    />
  );
}

function Detail({ id, slug }: { id: string; slug: string }) {
  const { session } = useAuth();
  const r = useCachedQuery(cacheKey(session, `review:${id}`), async () => {
    const [review, question] = await Promise.all([api.getReview(id), api.getQuestion(slug)]);
    return { review, question };
  });
  if (r.loading && !r.data) return <Loading />;
  if (!r.data?.review) return <ErrorBox message={r.error ?? "No attempts found."} />;
  return (
    <View style={{ gap: 10 }}>
      <T size={15}>{r.data.question.questionText}</T>
      <Explanation result={r.data.review.result as AnswerResult} question={r.data.question as StudentQuestion} />
      <T muted size={13}>Attempts: {r.data.review.attempts.map((a) => (a.isCorrect ? "✓" : "✗")).join(" ")}</T>
      <Button title="Try it again" variant="ghost" onPress={() => router.push(`/q/${slug}`)} />
    </View>
  );
}
