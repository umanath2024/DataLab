import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import * as Haptics from "expo-haptics";
import type { AnswerResult, StudentQuestion } from "@satdl/types";
import { DIFFICULTY_LABELS, LEARNING_STEPS } from "@satdl/shared";
import { numericResponseSchema } from "@satdl/validation";
import { useTheme } from "@/lib/theme";
import { Explorer } from "./Explorer";
import { Button, Card, Chip, ErrorBox, T } from "./ui";

type Submit = (a: { selectedLabel: string | null; numericResponse: string | null; timeSpentMs: number; interactions: Record<string, number> }) => Promise<AnswerResult>;

/** Vertical, thumb-friendly question flow: passage → data → question → answer → explanation. */
export function MobileQuestionPlayer({ question, onSubmit, online, onNext }: { question: StudentQuestion; onSubmit: Submit; online: boolean; onNext?: () => void }) {
  const { c } = useTheme();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [numeric, setNumeric] = useState("");
  const [hints, setHints] = useState(0);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [marked, setMarked] = useState<Set<number>>(new Set());
  const [resultY, setResultY] = useState(0);
  const started = useRef(Date.now());

  useEffect(() => { started.current = Date.now(); setSelected(null); setNumeric(""); setHints(0); setResult(null); setCounts({}); setMarked(new Set()); }, [question.id]);
  const interact = useCallback((k: string) => setCounts((m) => ({ ...m, [k]: (m[k] ?? 0) + 1 })), []);
  const sentences = useMemo(() => question.passage?.match(/[^.!?]+[.!?]+["”)]*\s*|[^.!?]+$/g) ?? [], [question.passage]);

  const hasAnswer = question.answerFormat === "multiple_choice" ? !!selected : numeric.trim() !== "";
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const step = result ? 4 : hasAnswer ? 3 : hints > 0 || total > 2 ? 2 : total > 0 ? 1 : 0;

  async function submit() {
    setError(null);
    if (!online) return setError("You're offline. Reconnect to check your answer — your work on this screen is kept.");
    if (question.answerFormat === "numeric") {
      const v = numericResponseSchema.safeParse(numeric);
      if (!v.success) return setError(v.error.issues[0]!.message);
    }
    setBusy(true);
    try {
      const r = await onSubmit({
        selectedLabel: question.answerFormat === "multiple_choice" ? selected : null,
        numericResponse: question.answerFormat === "numeric" ? numeric.trim() : null,
        timeSpentMs: Date.now() - started.current,
        interactions: { ...counts, hints },
      });
      setResult(r);
      Haptics.notificationAsync(r.isCorrect ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
      setTimeout(() => scroll.current?.scrollTo({ y: resultY - 12, animated: true }), 150);
    } catch (e) {
      setError((e as Error).message || "Could not submit. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Chip label={question.topicName} /><Chip label={DIFFICULTY_LABELS[question.difficulty]} />
      </View>
      <T bold size={22} accessibilityRole="header">{question.title}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {LEARNING_STEPS.map((s, i) => (
          <View key={s} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: i < step ? c.successBg : i === step ? c.primary : c.surfaceAlt }}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: i < step ? c.success : i === step ? c.primaryText : c.textMuted }}>{i + 1}. {s}</Text>
          </View>
        ))}
      </ScrollView>

      {question.passage ? (
        <Card>
          <T muted bold size={12} style={{ marginBottom: 6, letterSpacing: 0.6 }}>PASSAGE</T>
          <Text style={{ fontSize: 16, lineHeight: 26, color: c.text }}>
            {sentences.map((s, i) => (
              <Text key={i} onPress={() => { interact("evidence"); setMarked((m) => { const n = new Set(m); if (n.has(i)) n.delete(i); else n.add(i); return n; }); }}
                style={marked.has(i) ? { backgroundColor: c.highlight, textDecorationLine: "underline", textDecorationColor: c.highlightBorder } : undefined}>{s}</Text>
            ))}
          </Text>
          <T muted size={12} style={{ marginTop: 6 }}>Tap a sentence to mark it as evidence.</T>
        </Card>
      ) : null}

      {question.visualizations.map((v, i) => (
        <Explorer key={`${question.id}-${i}`} viz={v} dataset={question.datasets.find((d) => d.key === v.datasetKey)!} onInteract={interact} />
      ))}

      <Card style={{ gap: 12 }}>
        <T muted bold size={12} style={{ letterSpacing: 0.6 }}>QUESTION</T>
        <T size={17} style={{ fontWeight: "600" }}>{question.questionText}</T>
        {question.answerFormat === "multiple_choice" ? (
          <View style={{ gap: 8 }} accessibilityRole="radiogroup">
            {question.options.map((o) => {
              const isSel = selected === o.label;
              const correct = result?.correctLabel === o.label;
              const wrong = result && isSel && !result.isCorrect;
              return (
                <Pressable key={o.label} disabled={!!result} onPress={() => { setSelected(o.label); Haptics.selectionAsync().catch(() => {}); }}
                  accessibilityRole="radio" accessibilityState={{ checked: isSel }} accessibilityLabel={`${o.label}. ${o.body}`}
                  style={{ flexDirection: "row", gap: 12, alignItems: "flex-start", minHeight: 52, padding: 12, borderRadius: 14, borderWidth: 2,
                    borderColor: correct ? c.success : wrong ? c.danger : isSel ? c.primary : c.border, backgroundColor: correct ? c.successBg : wrong ? c.dangerBg : c.surface }}>
                  <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: isSel ? c.primary : c.surfaceAlt }}>
                    <Text style={{ fontWeight: "800", color: isSel ? c.primaryText : c.text }}>{o.label}</Text>
                  </View>
                  <T size={16} style={{ flex: 1, paddingTop: 3 }}>{o.body}</T>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={{ gap: 6 }}>
            <TextInput value={numeric} onChangeText={setNumeric} editable={!result} keyboardType="numbers-and-punctuation" placeholder="e.g. 12, 0.4, 7/2"
              placeholderTextColor={c.textMuted} accessibilityLabel="Your answer"
              style={{ borderWidth: 2, borderColor: c.border, borderRadius: 12, minHeight: 52, paddingHorizontal: 14, fontSize: 20, color: c.text, backgroundColor: c.surface }} />
            {result ? <T bold style={{ color: result.isCorrect ? c.success : c.danger }}>Correct answer: {result.correctValue !== null ? +Number(result.correctValue).toFixed(4) : "—"}</T> : null}
          </View>
        )}
        {error ? <ErrorBox message={error} /> : null}
        {!result ? <Button title={busy ? "Checking…" : "Submit answer"} onPress={submit} disabled={!hasAnswer} loading={busy} />
          : <View style={{ gap: 8 }}>
              {onNext ? <Button title="Next question →" onPress={onNext} /> : null}
              <Button title="Try again" variant="ghost" onPress={() => { setResult(null); setSelected(null); setNumeric(""); started.current = Date.now(); }} />
            </View>}
      </Card>

      {question.hints.length && !result ? (
        <Card style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <T bold size={14}>Hints (optional)</T>
            {hints < question.hints.length ? <Chip label={`Show hint ${hints + 1}/${question.hints.length}`} onPress={() => setHints((h) => h + 1)} /> : null}
          </View>
          {question.hints.slice(0, hints).map((h, i) => <T key={i} size={15}>{i + 1}. {h}</T>)}
        </Card>
      ) : null}

      {result ? (
        <View onLayout={(e) => setResultY(e.nativeEvent.layout.y)}>
          <Explanation result={result} question={question} />
        </View>
      ) : null}
    </ScrollView>
  );
}

export function Explanation({ result, question }: { result: AnswerResult; question: StudentQuestion }) {
  const { c } = useTheme();
  const e = result.explanations;
  return (
    <View style={{ borderWidth: 2, borderColor: result.isCorrect ? c.success : c.danger, borderRadius: 16, overflow: "hidden", backgroundColor: c.surface }} accessibilityLiveRegion="polite">
      <View style={{ padding: 14, backgroundColor: result.isCorrect ? c.successBg : c.dangerBg }}>
        <Text style={{ fontSize: 20, fontWeight: "800", color: result.isCorrect ? c.success : c.danger }}>{result.isCorrect ? "✓ Correct" : "✗ Not quite"}</Text>
        <Text style={{ color: result.isCorrect ? c.success : c.danger, marginTop: 2 }}>
          Correct answer: {result.correctLabel ?? (result.correctValue !== null ? +Number(result.correctValue).toFixed(4) : "")}
          {result.correctLabel ? ` — ${question.options.find((o) => o.label === result.correctLabel)?.body ?? ""}` : ""}
        </Text>
      </View>
      <View style={{ padding: 14, gap: 12 }}>
        <Section title="STEP-BY-STEP SOLUTION">{e.solution}</Section>
        {e.passageEvidence ? <Section title="EVIDENCE FROM THE PASSAGE" accent={c.highlightBorder}>{e.passageEvidence}</Section> : null}
        {e.dataEvidence ? <Section title="EVIDENCE FROM THE DATA" accent={c.primary}>{e.dataEvidence}</Section> : null}
        {Object.keys(e.options).length ? (
          <View style={{ gap: 4 }}>
            <T muted bold size={12}>WHY THE OTHER CHOICES ARE INCORRECT</T>
            {question.options.filter((o) => o.label !== result.correctLabel && e.options[o.label]).map((o) => <T key={o.label} size={15}><Text style={{ fontWeight: "800" }}>{o.label}. </Text>{e.options[o.label]}</T>)}
          </View>
        ) : null}
        <T muted size={13}>Skill tested: <Text style={{ fontWeight: "700", color: c.text }}>{result.skillName}</Text></T>
      </View>
    </View>
  );
}

function Section({ title, accent, children }: { title: string; accent?: string; children: string }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 4, borderLeftWidth: accent ? 4 : 0, borderColor: accent, paddingLeft: accent ? 10 : 0 }}>
      <T muted bold size={12}>{title}</T>
      <T size={15} style={{ color: c.text }}>{children}</T>
    </View>
  );
}
