import { Tabs } from "expo-router";
import type { ColorValue } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useTheme } from "@/lib/theme";

const icon = (d: string) => ({ color }: { color: ColorValue }) => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Path d={d} /></Svg>
);

export default function TabsLayout() {
  const { c } = useTheme();
  return (
    <Tabs screenOptions={{
      tabBarActiveTintColor: c.primary, tabBarInactiveTintColor: c.textMuted,
      tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border, minHeight: 60 },
      tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
      headerStyle: { backgroundColor: c.surface }, headerTintColor: c.text, headerTitleStyle: { fontWeight: "800" },
      sceneStyle: { backgroundColor: c.bg },
    }}>
      <Tabs.Screen name="index" options={{ title: "Home", headerTitle: "SAT DataLab", tabBarIcon: icon("M3 13h8V3H3zm0 8h8v-6H3zm10 0h8V11h-8zm0-18v6h8V3z") }} />
      <Tabs.Screen name="learn" options={{ title: "Learn", tabBarIcon: icon("M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5") }} />
      <Tabs.Screen name="review" options={{ title: "Review", tabBarIcon: icon("M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5") }} />
      <Tabs.Screen name="account" options={{ title: "Account", tabBarIcon: icon("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0") }} />
    </Tabs>
  );
}
