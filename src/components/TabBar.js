import React, { useEffect, useState } from "react";
import { Animated, Pressable, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme";
import Icon from "./Icon";
import Txt from "./Txt";
import { tap } from "../utils/haptics";

const PAD = 6;

export default function TabBar({ tabs, active, onChange }) {
  const { C } = useTheme();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    tabs.findIndex((t) => t.id === active),
  );
  const x = useState(() => new Animated.Value(0))[0];
  const tabW = width ? (width - PAD * 2) / tabs.length : 0;

  useEffect(() => {
    Animated.spring(x, { toValue: index * tabW, friction: 9, tension: 120, useNativeDriver: true }).start();
  }, [index, tabW, x]);

  return (
    <View style={{ paddingHorizontal: 14, paddingBottom: Math.max(insets.bottom, 10), paddingTop: 6, backgroundColor: "transparent" }}>
      <View
        accessibilityRole="tablist"
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{
          flexDirection: "row",
          backgroundColor: C.tabBar,
          borderRadius: 26,
          borderWidth: 1,
          borderColor: C.line,
          padding: PAD,
          shadowColor: "#000",
          shadowOpacity: C.dark ? 0.5 : 0.12,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
          elevation: 12,
        }}
      >
        {tabW ? (
          <Animated.View
            pointerEvents="none"
            style={{ position: "absolute", top: PAD, left: PAD, bottom: PAD, width: tabW, transform: [{ translateX: x }] }}
          >
            <LinearGradient colors={C.hot} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, borderRadius: 20 }} />
          </Animated.View>
        ) : null}
        {tabs.map((t) => {
          const sel = t.id === active;
          return (
            <Pressable
              key={t.id}
              onPress={() => {
                if (!sel) tap();
                onChange(t.id);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: sel }}
              accessibilityLabel={t.label}
              style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 9, gap: 3, minHeight: 54 }}
            >
              <Icon name={t.icon} size={22} color={sel ? C.onHot : C.muted} strokeWidth={sel ? 2.4 : 2} />
              <Txt v="label" color={sel ? C.onHot : C.muted} style={{ fontSize: 11, letterSpacing: 0.8 }}>
                {t.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
