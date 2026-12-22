import React, { createContext, useContext, useMemo } from "react";
import { useColorScheme } from "react-native";

export const DARK = {
  dark: true,
  bg: "#0A0B0E",
  surface: "#14161B",
  surface2: "#1C1F26",
  line: "#2A2E37",
  ink: "#F5F7FA",
  muted: "#A0A8B4",
  faint: "#6B7280",
  done: "#C6FF3D",
  onDone: "#0A0B0E",
  hot: ["#FF7A1A", "#FF2E63"],
  hotInk: "#FF5A3C",
  cool: ["#6D5CFF", "#00C6FF"],
  coolInk: "#5ED3FF",
  onHot: "#FFFFFF",
  tabBar: "rgba(20,22,27,0.96)",
  inputBg: "#0F1115",
};

export const LIGHT = {
  dark: false,
  bg: "#F2F3F6",
  surface: "#FFFFFF",
  surface2: "#ECEEF2",
  line: "#DCE0E7",
  ink: "#0B0D12",
  muted: "#545C69",
  faint: "#8A919D",
  done: "#22A04B",
  onDone: "#FFFFFF",
  hot: ["#FF6A00", "#F0185A"],
  hotInk: "#D9381E",
  cool: ["#5B4BF0", "#0096D6"],
  coolInk: "#0070B8",
  onHot: "#FFFFFF",
  tabBar: "rgba(255,255,255,0.97)",
  inputBg: "#F6F7F9",
};

export const FONTS = {
  display: "BarlowCondensed_800ExtraBold_Italic",
  heading: "BarlowCondensed_700Bold",
  headingItalic: "BarlowCondensed_700Bold_Italic",
  number: "BarlowCondensed_800ExtraBold",
  body: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
};

const ThemeContext = createContext({ C: DARK, scheme: "dark" });

export function ThemeProvider({ pref = "dark", children }) {
  const system = useColorScheme();
  const scheme = pref === "system" ? (system === "light" ? "light" : "dark") : pref;
  const value = useMemo(() => ({ C: scheme === "light" ? LIGHT : DARK, scheme }), [scheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
