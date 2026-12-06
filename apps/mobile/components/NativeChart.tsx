import { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions, type GestureResponderEvent } from "react-native";
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from "react-native-svg";
import * as Haptics from "expo-haptics";
import type { Dataset, Visualization } from "@satdl/types";
import { buildChartModel, nearestPoint, visibleTickEvery, formatCell, round, type BarMark, type PointMark } from "@satdl/question-engine";
import { seriesDash } from "@satdl/design-system";
import { useTheme } from "@/lib/theme";
import { Chip, T } from "./ui";

/**
 * Touch-first chart drawn with react-native-svg from the SAME chart model as
 * the web (@satdl/question-engine). Drag a finger across the chart to inspect
 * values; tap series chips to toggle; "Expand" opens a full-screen view.
 */
export function NativeChart({ viz, dataset, simulated, onInteract }: { viz: Visualization; dataset: Dataset; simulated?: boolean; onInteract?: (k: string) => void }) {
  const { c, series } = useTheme();
  const { width: screenW } = useWindowDimensions();
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [showTrend, setShowTrend] = useState(true);
  const [expanded, setExpanded] = useState(false);

  const toolbar = (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
      {viz.config.y.length > 1 || viz.interactions.toggleSeries
        ? viz.config.y.map((k, i) => {
          const col = dataset.columns.find((x) => x.key === k);
          return (
            <Chip key={k} label={col?.label ?? k} color={series[i % series.length]} active={!hidden.has(k)}
              onPress={viz.interactions.toggleSeries ? () => {
                onInteract?.("toggle");
                setHidden((h) => {
                  const n = new Set(h);
                  if (n.has(k)) n.delete(k);
                  else if (viz.config.y.length - n.size > 1) n.add(k);
                  return n;
                });
              } : undefined} />
          );
        })
        : null}
      {viz.interactions.trendLine ? <Chip label="Best-fit line" active={showTrend} onPress={() => { setShowTrend((v) => !v); onInteract?.("toggle"); }} /> : null}
      <Chip label="⤢ Expand" onPress={() => { setExpanded(true); onInteract?.("inspect"); }} />
    </View>
  );

  return (
    <View style={{ borderWidth: simulated ? 2 : 1, borderColor: simulated ? c.simulated : c.border, borderRadius: 16, backgroundColor: c.surface, padding: 12, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <T bold size={15} style={{ flex: 1 }}>{viz.title ?? dataset.title}</T>
        {simulated ? <Text style={{ color: c.simulated, fontWeight: "700", fontSize: 12 }}>SIMULATED</Text> : null}
      </View>
      {toolbar}
      <ChartCanvas viz={viz} dataset={dataset} hidden={hidden} showTrend={showTrend} width={screenW - 58} height={240} onInteract={onInteract} />
      <Modal visible={expanded} animationType="slide" onRequestClose={() => setExpanded(false)} supportedOrientations={["portrait", "landscape"]}>
        <ExpandedChart viz={viz} dataset={dataset} hidden={hidden} showTrend={showTrend} onClose={() => setExpanded(false)} />
      </Modal>
    </View>
  );
}

function ExpandedChart({ viz, dataset, hidden, showTrend, onClose }: { viz: Visualization; dataset: Dataset; hidden: Set<string>; showTrend: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const { width, height } = useWindowDimensions();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: 56, paddingHorizontal: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
        <T bold style={{ flex: 1 }}>{viz.title ?? dataset.title}</T>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close expanded chart" hitSlop={12} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 12 }}>
          <Text style={{ color: c.primary, fontWeight: "700", fontSize: 16 }}>Done</Text>
        </Pressable>
      </View>
      <ChartCanvas viz={viz} dataset={dataset} hidden={hidden} showTrend={showTrend} width={width - 24} height={Math.min(height - 180, 520)} />
      <T muted size={13} style={{ marginTop: 8 }}>Rotate your phone for a wider view. Drag across the chart to read values.</T>
    </View>
  );
}

function ChartCanvas({ viz, dataset, hidden, showTrend, width, height, onInteract }: {
  viz: Visualization; dataset: Dataset; hidden: Set<string>; showTrend: boolean; width: number; height: number; onInteract?: (k: string) => void;
}) {
  const { c, series } = useTheme();
  const [active, setActive] = useState<PointMark | BarMark | null>(null);
  const model = useMemo(() => buildChartModel(
    { ...viz, interactions: { ...viz.interactions, trendLine: viz.interactions.trendLine && showTrend } },
    dataset, { width, height, hiddenSeries: hidden, compact: true }), [viz, dataset, width, height, hidden, showTrend]);
  const every = visibleTickEvery(model.xTicks.length, model.plot.right - model.plot.left, 40);
  const col = (k: string) => dataset.columns.find((x) => x.key === k);
  const color = (i: number) => series[i % series.length]!;

  const touch = (e: GestureResponderEvent) => {
    const { locationX: x, locationY: y } = e.nativeEvent;
    let hit: PointMark | BarMark | null = null;
    if (model.kind === "bar") {
      hit = model.bars.reduce<BarMark | null>((best, b) => {
        const d = Math.abs(b.x + b.w / 2 - x);
        return !best || d < Math.abs(best.x + best.w / 2 - x) ? b : best;
      }, null);
    } else {
      hit = nearestPoint(model.points, x, model.kind === "scatter" ? y : undefined);
    }
    if (hit && (!active || hit.rowIndex !== active.rowIndex || hit.series !== active.series)) Haptics.selectionAsync().catch(() => {});
    setActive(hit);
  };

  const row = active ? dataset.rows[active.rowIndex]! : null;
  return (
    <View>
      <View
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => { touch(e); onInteract?.("inspect"); }}
        onResponderMove={touch}
        onResponderTerminationRequest={() => false}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${model.kind} chart of ${dataset.title}. ${model.series.map((s) => s.label).join(", ")} by ${model.xLabel}. Use the data table below for exact values.`}
      >
        <Svg width={width} height={height}>
          {model.yTicks.map((t) => (
            <G key={`y${t.label}`}>
              <Line x1={model.plot.left} x2={model.plot.right} y1={t.pos} y2={t.pos} stroke={c.border} strokeDasharray={t.value === 0 ? undefined : "3 4"} />
              <SvgText x={model.plot.left - 6} y={t.pos + 4} fontSize={11} fill={c.textMuted} textAnchor="end">{t.label}</SvgText>
            </G>
          ))}
          <Line x1={model.plot.left} x2={model.plot.right} y1={model.plot.bottom} y2={model.plot.bottom} stroke={c.textMuted} />
          {model.xTicks.map((t, i) => (i % every === 0 ? <SvgText key={`x${i}`} x={t.pos} y={model.plot.bottom + 16} fontSize={11} fill={c.textMuted} textAnchor="middle">{t.label}</SvgText> : null))}
          <SvgText x={(model.plot.left + model.plot.right) / 2} y={height - 4} fontSize={12} fontWeight="600" fill={c.text} textAnchor="middle">{model.xLabel}</SvgText>
          {model.bars.map((b) => {
            const s = model.series.find((x) => x.key === b.series)!;
            const on = active && active.rowIndex === b.rowIndex && active.series === b.series;
            return <Rect key={`${b.series}${b.rowIndex}`} x={b.x} y={b.y} width={b.w} height={Math.max(b.h, 0.5)} rx={3} fill={color(s.colorIndex)} stroke={on ? c.highlightBorder : undefined} strokeWidth={on ? 3 : 0} />;
          })}
          {model.lines.map((l) => {
            const s = model.series.find((x) => x.key === l.series)!;
            return <Polyline key={l.series} points={l.points.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke={color(s.colorIndex)} strokeWidth={2.5} strokeDasharray={seriesDash[s.colorIndex % 6] || undefined} />;
          })}
          {model.trend ? <Line x1={model.trend.x1} y1={model.trend.y1} x2={model.trend.x2} y2={model.trend.y2} stroke={c.highlightBorder} strokeWidth={2} strokeDasharray="8 5" /> : null}
          {model.points.map((p) => {
            const s = model.series.find((x) => x.key === p.series)!;
            const on = active && active.rowIndex === p.rowIndex && active.series === p.series;
            return <Circle key={`${p.series}${p.rowIndex}`} cx={p.x} cy={p.y} r={on ? 7 : model.kind === "scatter" ? 5.5 : 4} fill={color(s.colorIndex)} stroke={on ? c.highlightBorder : c.surface} strokeWidth={on ? 3 : 1.5} />;
          })}
          {active && model.kind !== "bar" ? <Line x1={active.x} x2={active.x} y1={model.plot.top} y2={model.plot.bottom} stroke={c.textMuted} strokeDasharray="2 3" /> : null}
        </Svg>
      </View>
      <View style={{ minHeight: 44, justifyContent: "center", borderTopWidth: 1, borderColor: c.border, marginTop: 4, paddingTop: 6 }}>
        {active && row ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <T size={14} bold>
              {formatCell(col(viz.config.x), row[viz.config.x])} · {col(active.series)?.label}: {formatCell(col(active.series), active.value)}
              {viz.config.pointLabel ? `  (${String(row[viz.config.pointLabel] ?? "")})` : ""}
            </T>
          </ScrollView>
        ) : model.trend ? (
          <T size={13} muted>Best fit: y ≈ {round(model.trend.fit.slope, 3)}x {model.trend.fit.intercept >= 0 ? "+" : "−"} {Math.abs(round(model.trend.fit.intercept, 2))} · r = {round(model.trend.fit.r, 3)}</T>
        ) : <T size={13} muted>Touch and drag across the chart to read values.</T>}
      </View>
    </View>
  );
}
