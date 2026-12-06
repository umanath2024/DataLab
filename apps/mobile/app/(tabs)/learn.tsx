import { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { DIFFICULTY_LABELS, QUESTION_TYPE_LABELS } from "@satdl/shared";
import { api } from "@/lib/supabase";
import { cacheKey, useAuth } from "@/lib/auth";
import { useCachedQuery } from "@/lib/data";
import { useTheme } from "@/lib/theme";
import { Card, Chip, ErrorBox, Loading, OfflineBanner, T } from "@/components/ui";

export default function Learn() {
  const { session } = useAuth();
  const { c } = useTheme();
  const params = useLocalSearchParams<{ topic?: string }>();
  const [topic, setTopic] = useState<string | null>(params.topic ?? null);
  const topics = useCachedQuery(cacheKey(session, "topics"), () => api.listTopics());
  const qs = useCachedQuery(cacheKey(session, "questions"), () => api.listQuestions(null));
  useFocusEffect(useCallback(() => { qs.reload(); if (params.topic) setTopic(params.topic); }, [qs.reload, params.topic]));
  const list = useMemo(() => (qs.data ?? []).filter((q) => !topic || q.topicSlug === topic), [qs.data, topic]);

  if ((topics.loading && !topics.data) || (qs.loading && !qs.data)) return <Loading />;
  if (!qs.data) return <View style={{ padding: 16 }}><ErrorBox message={qs.error ?? "Could not load questions."} onRetry={qs.reload} /></View>;

  return (
    <FlatList
      data={list}
      keyExtractor={(q) => q.id}
      contentContainerStyle={{ padding: 16, gap: 10 }}
      refreshControl={<RefreshControl refreshing={qs.loading} onRefresh={qs.reload} tintColor={c.primary} />}
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 4 }}>
          <OfflineBanner visible={qs.fromCache} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label={`All (${qs.data.length})`} active={!topic} onPress={() => setTopic(null)} />
            {(topics.data ?? []).map((t) => <Chip key={t.slug} label={t.name} active={topic === t.slug} onPress={() => setTopic(t.slug)} />)}
          </ScrollView>
        </View>
      }
      ListEmptyComponent={<T muted>No questions in this topic yet.</T>}
      renderItem={({ item: q }) => (
        <Pressable disabled={q.locked} onPress={() => router.push(`/q/${q.slug}`)} accessibilityRole="button" accessibilityLabel={`${q.title}, ${DIFFICULTY_LABELS[q.difficulty]}${q.attempted ? (q.lastCorrect ? ", answered correctly" : ", missed last time") : ", not attempted"}`}>
          <Card style={{ gap: 8, opacity: q.locked ? 0.55 : 1 }}>
            <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
              <T bold size={16} style={{ flex: 1 }}>{q.title}</T>
              <T bold size={13} style={{ color: q.locked ? c.textMuted : !q.attempted ? c.textMuted : q.lastCorrect ? c.success : c.danger }}>
                {q.locked ? "🔒" : !q.attempted ? "New" : q.lastCorrect ? "✓" : "Retry"}
              </T>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              <Chip label={q.topicName} /><Chip label={QUESTION_TYPE_LABELS[q.questionType]} /><Chip label={DIFFICULTY_LABELS[q.difficulty]} />
              {q.bookmarked ? <Chip label="★" /> : null}
            </View>
          </Card>
        </Pressable>
      )}
    />
  );
}
