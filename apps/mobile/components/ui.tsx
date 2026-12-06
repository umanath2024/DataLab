import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { logoMark } from "@satdl/design-system";
import { useTheme } from "@/lib/theme";

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c, radius } = useTheme();
  return <View style={[{ backgroundColor: c.surface, borderColor: c.border, borderWidth: 1, borderRadius: radius.lg, padding: 16 }, style]}>{children}</View>;
}

export function T({ children, style, muted, bold, size, ...rest }: { children: ReactNode; style?: StyleProp<TextStyle>; muted?: boolean; bold?: boolean; size?: number; numberOfLines?: number; accessibilityRole?: "header" }) {
  const { c } = useTheme();
  return <Text {...rest} style={[{ color: muted ? c.textMuted : c.text, fontSize: size ?? 16, fontWeight: bold ? "700" : "400", lineHeight: (size ?? 16) * 1.45 }, style]}>{children}</Text>;
}

export function Button({ title, onPress, variant = "primary", disabled, loading, style, ...rest }: PressableProps & { title: string; variant?: "primary" | "ghost" | "danger"; loading?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c, minTouch, radius } = useTheme();
  const bg = variant === "primary" ? c.primary : variant === "danger" ? c.danger : c.surface;
  const fg = variant === "primary" ? c.primaryText : variant === "danger" ? "#fff" : c.text;
  return (
    <Pressable {...rest} onPress={onPress} disabled={disabled || loading} accessibilityRole="button" accessibilityState={{ disabled: !!(disabled || loading) }}
      style={({ pressed }) => [{ minHeight: minTouch + 4, borderRadius: radius.md, backgroundColor: bg, borderWidth: variant === "ghost" ? 1 : 0, borderColor: c.border, alignItems: "center", justifyContent: "center", paddingHorizontal: 18, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={{ color: fg, fontWeight: "700", fontSize: 16 }}>{title}</Text>}
    </Pressable>
  );
}

export function Chip({ label, active, onPress, color }: { label: string; active?: boolean; onPress?: () => void; color?: string }) {
  const { c } = useTheme();
  const body = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, minHeight: onPress ? 40 : 28, borderRadius: 999, borderWidth: 1, borderColor: active ? c.primary : c.border, backgroundColor: active ? c.primary : c.surfaceAlt }}>
      {color ? <View style={{ width: 12, height: 4, borderRadius: 2, backgroundColor: color }} /> : null}
      <Text style={{ color: active ? c.primaryText : c.textMuted, fontSize: 13, fontWeight: "600" }}>{label}</Text>
    </View>
  );
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!active }} hitSlop={4}>{body}</Pressable> : body;
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  const { c } = useTheme();
  return <View style={styles.center}><ActivityIndicator color={c.primary} size="large" /><T muted style={{ marginTop: 12 }}>{label}</T></View>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: c.dangerBg, borderRadius: 12, padding: 14, gap: 10 }} accessibilityRole="alert">
      <Text style={{ color: c.danger, fontWeight: "600" }}>{message}</Text>
      {onRetry ? <Button title="Try again" variant="ghost" onPress={onRetry} /> : null}
    </View>
  );
}

export function OfflineBanner({ visible }: { visible: boolean }) {
  const { c } = useTheme();
  if (!visible) return null;
  return <View style={{ backgroundColor: c.highlight, padding: 8, borderRadius: 10 }}><Text style={{ color: c.highlightBorder, fontSize: 13, fontWeight: "600", textAlign: "center" }}>Offline — showing your last synced data</Text></View>;
}

export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox={logoMark.viewBox}>
      <Rect width={32} height={32} rx={8} fill="#0F1B3D" />
      <Path d={logoMark.flask} fill="none" stroke="#2DD4BF" strokeWidth={1.8} strokeLinejoin="round" />
      {logoMark.bars.map((b, i) => <Rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx={0.8} fill={i === 1 ? "#F59E0B" : "#2DD4BF"} />)}
    </Svg>
  );
}

const styles = StyleSheet.create({ center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 } });
