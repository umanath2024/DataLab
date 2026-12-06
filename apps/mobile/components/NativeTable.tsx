import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import type { Dataset, InteractionConfig } from "@satdl/types";
import { indexRows, sortRows, formatCell, summarize, compareValues, round, type SortDirection } from "@satdl/question-engine";
import { useTheme } from "@/lib/theme";
import { T } from "./ui";

/**
 * Touch-friendly interactive table: tap a header to sort, tap a row to
 * highlight it (two highlighted rows → comparison), long-press a column header
 * for its statistical summary. Wide tables scroll horizontally; the first
 * column is wide enough to read and all targets are ≥ 44 pt.
 */
export function NativeTable({ dataset, interactions, simulated, changedColumns = [], onInteract }: {
  dataset: Dataset; interactions: InteractionConfig; simulated?: boolean; changedColumns?: string[]; onInteract?: (k: string) => void;
}) {
  const { c } = useTheme();
  const [sort, setSort] = useState<{ col: string; dir: SortDirection } | null>(null);
  const [hl, setHl] = useState<number[]>([]);
  const [stats, setStats] = useState<string | null>(null);
  const rows = useMemo(() => (sort ? sortRows(indexRows(dataset), sort.col, sort.dir) : indexRows(dataset)), [dataset, sort]);
  const label = dataset.columns.find((x) => x.type === "text");
  const colW = (type: string) => (type === "text" ? 132 : 104);

  return (
    <View style={{ borderWidth: simulated ? 2 : 1, borderColor: simulated ? c.simulated : c.border, borderRadius: 16, backgroundColor: c.surface, overflow: "hidden" }}>
      <View style={{ padding: 12, backgroundColor: c.surfaceAlt, flexDirection: "row", alignItems: "center", gap: 8 }}>
        <T bold size={15} style={{ flex: 1 }}>{dataset.title}</T>
        {simulated ? <Text style={{ color: c.simulated, fontWeight: "700", fontSize: 12 }}>SIMULATED</Text> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View>
          <View style={{ flexDirection: "row", borderBottomWidth: 1, borderColor: c.border }}>
            {dataset.columns.map((col) => {
              const active = sort?.col === col.key;
              return (
                <Pressable key={col.key} style={{ width: colW(col.type), minHeight: 48, justifyContent: "center", paddingHorizontal: 10 }}
                  accessibilityRole="button" accessibilityLabel={`Sort by ${col.label}${active ? `, currently ${sort!.dir === "asc" ? "ascending" : "descending"}` : ""}`}
                  disabled={!interactions.sort && col.type === "text"}
                  onPress={() => {
                    if (!interactions.sort) return;
                    onInteract?.("sort");
                    setSort((s) => (!s || s.col !== col.key ? { col: col.key, dir: "asc" } : s.dir === "asc" ? { col: col.key, dir: "desc" } : null));
                  }}
                  onLongPress={() => { if (col.type !== "text") { setStats(stats === col.key ? null : col.key); onInteract?.("inspect"); } }}>
                  <Text style={{ color: changedColumns.includes(col.key) ? c.simulated : c.text, fontWeight: "700", fontSize: 13, textAlign: col.type === "text" ? "left" : "right" }}>
                    {col.label}{col.unit && col.type !== "percent" ? ` (${col.unit})` : ""}{interactions.sort ? (active ? (sort!.dir === "asc" ? " ▲" : " ▼") : " ↕") : ""}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {rows.map(({ index, row }) => {
            const on = hl.includes(index);
            return (
              <Pressable key={index} disabled={!interactions.highlight}
                accessibilityRole="button" accessibilityState={{ selected: on }}
                accessibilityLabel={`${label ? String(row[label.key]) : `Row ${index + 1}`}: ${dataset.columns.filter((x) => x.type !== "text").map((x) => `${x.label} ${formatCell(x, row[x.key])}`).join(", ")}`}
                onPress={() => {
                  onInteract?.("highlight");
                  setHl((h) => (h.includes(index) ? h.filter((x) => x !== index) : [...h, index].slice(-2)));
                }}
                style={{ flexDirection: "row", minHeight: 48, alignItems: "center", backgroundColor: on ? c.highlight : undefined, borderBottomWidth: 1, borderColor: c.border }}>
                {dataset.columns.map((col) => (
                  <Text key={col.key} style={{ width: colW(col.type), paddingHorizontal: 10, color: changedColumns.includes(col.key) ? c.simulated : c.text, fontWeight: col.type === "text" || changedColumns.includes(col.key) ? "600" : "400", fontSize: 15, textAlign: col.type === "text" ? "left" : "right", fontVariant: ["tabular-nums"] }}>
                    {formatCell(col, row[col.key])}
                  </Text>
                ))}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View style={{ padding: 10, gap: 6 }}>
        {stats ? <Stats dataset={dataset} col={stats} /> : null}
        {hl.length === 2 ? <Compare dataset={dataset} a={hl[0]!} b={hl[1]!} labelKey={label?.key} /> : null}
        <T muted size={12}>
          {interactions.sort ? "Tap a header to sort. " : ""}{interactions.highlight ? "Tap rows to highlight (two to compare). " : ""}Long-press a number column for its statistics.
        </T>
      </View>
    </View>
  );
}

function Stats({ dataset, col }: { dataset: Dataset; col: string }) {
  const s = summarize(dataset.rows.map((r) => r[col] as number));
  const f = (v: number | null) => (v === null ? "—" : String(round(v, 3)));
  const label = dataset.columns.find((x) => x.key === col)?.label;
  return <T size={13}>📊 {label}: mean {f(s.mean)} · median {f(s.median)} · min {f(s.min)} · max {f(s.max)} · sum {f(s.sum)}</T>;
}

function Compare({ dataset, a, b, labelKey }: { dataset: Dataset; a: number; b: number; labelKey?: string }) {
  const ra = dataset.rows[a]!, rb = dataset.rows[b]!;
  const name = (r: typeof ra, i: number) => (labelKey ? String(r[labelKey]) : `Row ${i + 1}`);
  return (
    <View style={{ gap: 2 }}>
      <T size={13} bold>Compare {name(ra, a)} vs {name(rb, b)}</T>
      {dataset.columns.filter((x) => x.type !== "text" && typeof ra[x.key] === "number" && typeof rb[x.key] === "number").map((x) => {
        const cmp = compareValues(ra[x.key] as number, rb[x.key] as number);
        return <T key={x.key} size={13}>{x.label}: difference {round(cmp.difference, 3)} · ratio {cmp.ratio === null ? "—" : round(cmp.ratio, 3)}</T>;
      })}
    </View>
  );
}
