import { useColorScheme } from "react-native";
import { palette, seriesColors, radius, space, font, minTouch } from "@satdl/design-system";

export function useTheme() {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  return { scheme, c: palette[scheme], series: seriesColors[scheme], radius, space, font, minTouch } as const;
}

export type Theme = ReturnType<typeof useTheme>;
