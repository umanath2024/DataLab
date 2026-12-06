import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { api } from "@/lib/supabase";
import { cacheKey, useAuth } from "@/lib/auth";
import { useCachedQuery, useOnline } from "@/lib/data";
import { useTheme } from "@/lib/theme";
import { ErrorBox, Loading, OfflineBanner } from "@/components/ui";
import { MobileQuestionPlayer } from "@/components/MobileQuestionPlayer";

export default function QuestionScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { session } = useAuth();
  const { c } = useTheme();
  const online = useOnline();
  const q = useCachedQuery(cacheKey(session, `q:${slug}`), () => api.getQuestion(slug));
  const list = useCachedQuery(cacheKey(session, "questions"), () => api.listQuestions(null));
  const [bm, setBm] = useState<boolean | null>(null);

  if (q.loading && !q.data) return <Loading label="Loading question…" />;
  if (!q.data) return <View style={{ padding: 16 }}><ErrorBox message={q.error ?? "Question not found."} onRetry={q.reload} /></View>;
  const question = q.data;
  const bookmarked = bm ?? question.bookmarked;
  const open = (list.data ?? []).filter((x) => !x.locked);
  const idx = open.findIndex((x) => x.slug === slug);
  const next = idx >= 0 ? open.slice(idx + 1).find((x) => x.topicSlug === question.topicSlug) ?? open[idx + 1] : undefined;

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{
        title: question.topicName,
        headerRight: () => (
          <Pressable hitSlop={12} accessibilityRole="button" accessibilityLabel={bookmarked ? "Remove bookmark" : "Bookmark"} style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
            onPress={async () => { if (online) setBm(await api.toggleBookmark(question.id)); }}>
            <Text style={{ fontSize: 24, color: bookmarked ? c.highlightBorder : c.textMuted }}>{bookmarked ? "★" : "☆"}</Text>
          </Pressable>
        ),
      }} />
      {!online || q.fromCache ? <View style={{ paddingHorizontal: 16, paddingTop: 8 }}><OfflineBanner visible /></View> : null}
      <MobileQuestionPlayer question={question} online={online}
        onSubmit={(a) => api.submitAnswer({ questionId: question.id, ...a })}
        onNext={next ? () => router.replace(`/q/${next.slug}`) : undefined} />
    </View>
  );
}
