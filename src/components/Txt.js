import React from "react";
import { Text } from "react-native";
import { FONTS, useTheme } from "../theme";

const VARIANTS = {
  hero: { fontFamily: FONTS.display, fontSize: 46, lineHeight: 48, letterSpacing: -0.5, textTransform: "uppercase" },
  h1: { fontFamily: FONTS.display, fontSize: 34, lineHeight: 38, textTransform: "uppercase" },
  h2: { fontFamily: FONTS.heading, fontSize: 26, lineHeight: 30 },
  h3: { fontFamily: FONTS.heading, fontSize: 21, lineHeight: 25 },
  num: { fontFamily: FONTS.number, fontSize: 28, lineHeight: 32 },
  body: { fontFamily: FONTS.body, fontSize: 16, lineHeight: 23 },
  strong: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: FONTS.bold, fontSize: 12, lineHeight: 16, letterSpacing: 1.4, textTransform: "uppercase" },
};

export default function Txt({ v = "body", color, muted, style, children, ...rest }) {
  const { C } = useTheme();
  return (
    <Text style={[VARIANTS[v], { color: color || (muted ? C.muted : C.ink) }, style]} {...rest}>
      {children}
    </Text>
  );
}
