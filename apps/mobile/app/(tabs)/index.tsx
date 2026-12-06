import { useCallback } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { api } from "@/lib/supabase";
import { cacheKey, useAuth } from "@/lib/auth";
import { useCachedQuery } from "@/lib/data";
import { useTheme } from "@/lib/theme";
import { Card, ErrorBox, Loading, OfflineBanner, T } from "@/components/ui";

export default function Dashboard() {
  const { session } = useAuth();
  const { c } = useTheme();
  const q = useCachedQuery(cacheKey(session, "dashboard"), () => api.getDashboard());
  // re-sync whenever the tab regains focus (e.g. after answering on web)
  useFocusEffect(useCallback(() => { q.reload(); }, [q.reload]));

  if (q.loading && !q.data) return <Loading label="Loading your progress…" />;
  if (q.error && !q.data) return <View style={{ padding: 16 }}><ErrorBox message={q.error} onRetry={q.reload} /></View>;
  const d = q.data!;
  const pct = d.totalPublished ? Math.round((d.attemptedQuestions / d.totalPublished) * 100) : 0;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} refreshControl={<RefreshControl refreshing={q.loading} onRefresh={q.reload} tintColor={c.primary} />}>
      <OfflineBanner visible={q.fromCache} />
      <View>
        <T muted size={14}>Welcome back</T>
        <T bold size={28} accessibilityRole="header">{d.displayName ?? "Let's explore some data"}</T>
      </View>
      {d.recommended ? (
        <Pressable onPress={() => router.push(`/q/${d.recommended!.slug}`)} accessibilityRole="button" accessibilityLabel={`Recommended next: ${d.recommended.title}`}>
          <Card style={{ borderColor: c.primary, borderWidth: 2, flexDirection: "row", gap: 12, alignItems: "center" }}>
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" }}><Text style={{ color: c.primaryText, fontSize: 18 }}>▶</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.primary, fontSize: 12, fontWeight: "700" }}>RECOMMENDED · {d.recommended.reason.toUpperCase()}</Text>
              <T bold size={16}>{d.recommended.title}</T>
            </View>
          </Card>
        </Pressable>
      ) : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        <Stat label="Answered" value={`${d.attemptedQuestions}`} sub={`of ${d.totalPublished}`} />
        <Stat label="Mastered" value={`${d.completed}`} sub="correct at least once" />
        <Stat label="Accuracy" value={d.accuracy === null ? "—" : `${d.accuracy}%`} sub="latest attempts" />
        <Stat label="Attempts" value={`${d.attempts}`} sub={`${d.correctAttempts} correct`} />
      </View>
      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}><T bold size={15}>Learning progress</T><T muted size={15}>{pct}%</T></View>
        <View style={{ height: 10, borderRadius: 5, backgroundColor: c.surfaceAlt }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }}>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: c.primary, width: `${pct}%` }} />
        </View>
      </Card>
      <Card style={{ gap: 12 }}>
        <T bold size={17}>Topic performance</T>
        {d.topics.map((t) => (
          <Pressable key={t.slug} onPress={() => router.push({ pathname: "/(tabs)/learn", params: { topic: t.slug } })} style={{ gap: 4, minHeight: 44, justifyContent: "center" }} accessibilityRole="button">
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <T size={14} style={{ flex: 1 }}>{t.name}</T>
              <T muted size={13}>{t.attempted}/{t.total} · {t.accuracy === null ? "—" : `${t.accuracy}%`}</T>
            </View>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surfaceAlt, flexDirection: "row", overflow: "hidden" }}>
              <View style={{ backgroundColor: c.success, width: `${t.total ? (t.correct / t.total) * 100 : 0}%` }} />
              <View style={{ backgroundColor: c.danger, opacity: 0.7, width: `${t.total ? ((t.attempted - t.correct) / t.total) * 100 : 0}%` }} />
            </View>
          </Pressable>
        ))}
      </Card>
      <Card style={{ gap: 8 }}>
        <T bold size={17}>Recently attempted</T>
        {d.recent.length ? d.recent.map((r, i) => (
          <Pressable key={i} onPress={() => router.push(`/q/${r.slug}`)} style={{ flexDirection: "row", gap: 10, alignItems: "center", minHeight: 44 }} accessibilityRole="button">
            <Text style={{ fontWeight: "800", color: r.isCorrect ? c.success : c.danger, width: 18 }}>{r.isCorrect ? "✓" : "✗"}</Text>
            <T size={15} style={{ flex: 1 }} numberOfLines={1}>{r.title}</T>
          </Pressable>
        )) : <T muted size={14}>Nothing yet — open the Learn tab to begin.</T>}
      </Card>
      {d.bookmarks.length ? (
        <Card style={{ gap: 8 }}>
          <T bold size={17}>Bookmarked</T>
          {d.bookmarks.map((b) => (
            <Pressable key={b.questionId} onPress={() => router.push(`/q/${b.slug}`)} style={{ minHeight: 44, justifyContent: "center" }} accessibilityRole="button">
              <Text style={{ color: c.primary, fontSize: 15 }}>★ {b.title}</Text>
            </Pressable>
          ))}
        </Card>
      ) : null}
    </ScrollView>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card style={{ flexBasis: "47%", flexGrow: 1, padding: 14 }}>
      <T muted bold size={11}>{label.toUpperCase()}</T>
      <T bold size={28}>{value}</T>
      <T muted size={12}>{sub}</T>
    </Card>
  );
}
