import { useMemo, useRef, useState } from "react";
import { PanResponder, Pressable, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import type { Dataset, Visualization, WhatIfConfig } from "@satdl/types";
import { applyWhatIf, isIdentityWhatIf } from "@satdl/question-engine";
import { useTheme } from "@/lib/theme";
import { NativeChart } from "./NativeChart";
import { NativeTable } from "./NativeTable";
import { T } from "./ui";

/** One visualization + its tools. What-if changes act on a SIMULATED copy. */
export function Explorer({ viz, dataset, onInteract }: { viz: Visualization; dataset: Dataset; onInteract?: (k: string) => void }) {
  const w = viz.interactions.whatIf ?? null;
  const identity = w?.mode === "scale" ? 1 : 0;
  const [value, setValue] = useState(identity);
  const [resetKey, setResetKey] = useState(0);
  const simulated = !!w && !isIdentityWhatIf(w, value);
  const shown = useMemo(() => (w && simulated ? applyWhatIf(dataset, w, value) : dataset), [dataset, w, value, simulated]);
  const { c } = useTheme();

  return (
    <View style={{ gap: 10 }}>
      {viz.kind === "table"
        ? <NativeTable key={resetKey} dataset={shown} interactions={viz.interactions} simulated={simulated} changedColumns={simulated && w ? [w.column] : []} onInteract={onInteract} />
        : <NativeChart key={resetKey} viz={viz} dataset={shown} simulated={simulated} onInteract={onInteract} />}
      {w ? <WhatIfSlider w={w} value={value} identity={identity} onChange={(v) => { setValue(v); onInteract?.("simulate"); }} /> : null}
      <Pressable onPress={() => { setValue(identity); setResetKey((k) => k + 1); onInteract?.("reset"); }} accessibilityRole="button"
        style={{ alignSelf: "flex-start", minHeight: 44, justifyContent: "center", paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: c.border }}>
        <Text style={{ color: c.text, fontWeight: "600" }}>↺ Reset view</Text>
      </Pressable>
    </View>
  );
}

/** Thumb-draggable slider with ± steppers (accessible "adjustable" control). */
export function WhatIfSlider({ w, value, identity, onChange }: { w: WhatIfConfig; value: number; identity: number; onChange: (v: number) => void }) {
  const { c } = useTheme();
  const [trackW, setTrackW] = useState(1);
  const startVal = useRef(value);
  const snap = (v: number) => Math.min(w.max, Math.max(w.min, Math.round(v / w.step) * w.step));
  const decimals = Math.max(0, -Math.floor(Math.log10(w.step)));
  const frac = (value - w.min) / (w.max - w.min || 1);
  const last = useRef(value);
  const emit = (v: number) => {
    const s = Number(snap(v).toFixed(decimals));
    if (s !== last.current) { last.current = s; Haptics.selectionAsync().catch(() => {}); onChange(s); }
  };
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { startVal.current = last.current; },
    onPanResponderMove: (_e, g) => emit(startVal.current + (g.dx / trackW) * (w.max - w.min)),
    onPanResponderTerminationRequest: () => false,
  }), [trackW, w]); // eslint-disable-line react-hooks/exhaustive-deps
  const step = (d: number) => emit(last.current + d * w.step);
  const changed = value !== identity;
  const pct = w.mode === "scale" ? ` (${value >= 1 ? "+" : "−"}${Math.abs(Math.round((value - 1) * 1000) / 10)}%)` : "";

  return (
    <View style={{ borderWidth: 1, borderColor: changed ? c.simulated : c.border, backgroundColor: changed ? c.simulatedBg : c.surface, borderRadius: 16, padding: 12, gap: 10 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <T bold size={15}>{w.label}</T>
        <T bold size={15} style={{ color: changed ? c.simulated : c.text }}>{w.mode === "scale" ? "×" : "+"}{value.toFixed(decimals)}{pct}</T>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Stepper label="−" onPress={() => step(-1)} a11y={`Decrease ${w.label}`} />
        <View
          style={{ flex: 1, height: 44, justifyContent: "center" }}
          onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}
          accessible accessibilityRole="adjustable" accessibilityLabel={w.label} accessibilityValue={{ text: `${value.toFixed(decimals)}` }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={(e) => step(e.nativeEvent.actionName === "increment" ? 1 : -1)}
          {...pan.panHandlers}
        >
          <View style={{ height: 6, borderRadius: 3, backgroundColor: c.border }} />
          <View style={{ position: "absolute", height: 6, borderRadius: 3, width: `${frac * 100}%`, backgroundColor: c.simulated }} />
          <View style={{ position: "absolute", left: Math.max(0, frac * trackW - 14), width: 28, height: 28, borderRadius: 14, backgroundColor: c.simulated, borderWidth: 3, borderColor: c.surface }} />
        </View>
        <Stepper label="+" onPress={() => step(1)} a11y={`Increase ${w.label}`} />
      </View>
      <T muted size={12}>Simulation only — the original question data never changes.</T>
    </View>
  );
}

function Stepper({ label, onPress, a11y }: { label: string; onPress: () => void; a11y: string }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y}
      style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center", backgroundColor: c.surface }}>
      <Text style={{ color: c.text, fontSize: 22, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}
