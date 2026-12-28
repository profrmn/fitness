import React from "react";
import { Pressable, View } from "react-native";
import { useTheme } from "../theme";
import Txt from "./Txt";
import Icon from "./Icon";
import { tap } from "../utils/haptics";

// Colours for the knee-friendly badge. Dark mode uses a lime tint, light mode a deeper green
// so the text keeps its contrast on a white card.
function useKneeColors() {
  const { C } = useTheme();
  return C.dark
    ? { ink: "#C6FF3D", bg: "rgba(198,255,61,0.10)", line: "rgba(198,255,61,0.45)" }
    : { ink: "#14702F", bg: "rgba(34,160,75,0.10)", line: "rgba(34,160,75,0.55)" };
}

// The swap shown right under a movement: "Knee-friendly: High Box Squat · vertical shins".
// When one line names several knee-stressing movements, each swap says which it replaces.
export function KneeSub({ subs }) {
  const { C } = useTheme();
  const K = useKneeColors();
  if (!subs || !subs.length) return null;
  const many = subs.length > 1;
  return (
    <View style={{ marginTop: 6, gap: 6 }}>
      {subs.map((s) => {
        const note = s.sub.note ? ` · ${s.sub.note}` : "";
        return (
          <View
            key={s.family}
            accessibilityLabel={`Knee-friendly substitute: ${s.sub.name}${s.sub.note ? `, ${s.sub.note}` : ""}${many ? ` for ${s.label}` : ""}`}
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              gap: 8,
              backgroundColor: K.bg,
              borderColor: K.line,
              borderWidth: 1,
              borderRadius: 12,
              paddingHorizontal: 10,
              paddingVertical: 7,
            }}
          >
            <View style={{ marginTop: 2 }}>
              <Icon name="heart" size={16} color={K.ink} strokeWidth={2.4} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt v="small" style={{ fontSize: 15, lineHeight: 21 }} color={C.ink}>
                <Txt v="label" color={K.ink} style={{ fontSize: 11 }}>
                  {many ? `${s.label} → ` : "Knee-friendly: "}
                </Txt>
                <Txt v="strong" style={{ fontSize: 15, lineHeight: 21 }}>
                  {s.sub.name}
                </Txt>
                {note ? (
                  <Txt v="small" muted style={{ fontSize: 13, lineHeight: 21 }}>
                    {note}
                  </Txt>
                ) : null}
              </Txt>
            </View>
          </View>
        );
      })}
    </View>
  );
}

// "Partner: Knee-friendly subs" switch. `count` is how many lines in the workout on screen have a
// swap (null hides the hint).
export function KneeToggle({ on, onChange, count = null, style }) {
  const { C } = useTheme();
  const K = useKneeColors();
  const hint = !on
    ? "Swaps for squats, lunges and jumps"
    : count === 0
      ? "Nothing in this workout to swap"
      : count
        ? `${count} swap${count === 1 ? "" : "s"} shown`
        : "Swaps shown";
  return (
    <Pressable
      onPress={() => {
        tap();
        onChange(!on);
      }}
      accessibilityRole="switch"
      aria-checked={on}
      accessibilityLabel="Partner: knee-friendly subs"
      style={({ pressed }) => [
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          minHeight: 52,
          paddingHorizontal: 14,
          paddingVertical: 8,
          borderRadius: 18,
          borderWidth: 1.5,
          borderColor: on ? K.line : C.line,
          backgroundColor: on ? K.bg : C.surface,
          opacity: pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      <Icon name="heart" size={20} color={on ? K.ink : C.muted} strokeWidth={2.4} />
      <View style={{ flex: 1 }}>
        <Txt v="strong" style={{ fontSize: 15, lineHeight: 20 }}>
          Partner: Knee-friendly subs
        </Txt>
        <Txt v="small" muted style={{ fontSize: 12, lineHeight: 16 }} numberOfLines={1}>
          {hint}
        </Txt>
      </View>
      <View
        style={{
          width: 46,
          height: 28,
          borderRadius: 14,
          padding: 3,
          backgroundColor: on ? K.ink : C.surface2,
          borderWidth: 1,
          borderColor: on ? K.ink : C.line,
          justifyContent: "center",
          alignItems: on ? "flex-end" : "flex-start",
        }}
      >
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: on ? (C.dark ? "#0A0B0E" : "#FFFFFF") : C.faint }} />
      </View>
    </Pressable>
  );
}
