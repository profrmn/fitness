import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, View } from "react-native";
import { useTheme } from "../theme";
import Icon from "./Icon";
import { success, tap } from "../utils/haptics";

// Checkbox with a spring "pop" and an expanding ring when it gets ticked.
export default function Check({ checked, onPress, label, size = 34 }) {
  const { C } = useTheme();
  const scale = useState(() => new Animated.Value(1))[0];
  const ring = useState(() => new Animated.Value(checked ? 1 : 0))[0];
  const fill = useState(() => new Animated.Value(checked ? 1 : 0))[0];
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    Animated.timing(fill, { toValue: checked ? 1 : 0, duration: 160, useNativeDriver: false }).start();
    if (checked) {
      ring.setValue(0);
      Animated.parallel([
        Animated.sequence([
          Animated.timing(scale, { toValue: 0.82, duration: 70, useNativeDriver: true }),
          Animated.spring(scale, { toValue: 1, friction: 3.5, tension: 220, useNativeDriver: true }),
        ]),
        Animated.timing(ring, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]).start();
    }
  }, [checked, fill, ring, scale]);

  const bg = fill.interpolate({ inputRange: [0, 1], outputRange: ["rgba(0,0,0,0)", C.done] });
  const border = fill.interpolate({ inputRange: [0, 1], outputRange: [C.faint, C.done] });

  return (
    <Pressable
      onPress={() => {
        if (checked) tap();
        else success();
        onPress();
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      hitSlop={10}
      style={{ width: size + 10, height: size + 10, alignItems: "center", justifyContent: "center" }}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          width: size,
          height: size,
          borderRadius: size / 3.2,
          borderWidth: 2,
          borderColor: C.done,
          opacity: ring.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.9, 0] }),
          transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }],
        }}
      />
      <Animated.View style={{ transform: [{ scale }] }}>
        <Animated.View
          style={{
            width: size,
            height: size,
            borderRadius: size / 3.2,
            borderWidth: 2.5,
            borderColor: border,
            backgroundColor: bg,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {checked ? <Icon name="check" size={size * 0.62} color={C.onDone} strokeWidth={3.2} /> : <View />}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}
