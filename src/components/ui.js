import React, { useState } from "react";
import { Animated, Pressable, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { FONTS, useTheme } from "../theme";
import Txt from "./Txt";
import Icon from "./Icon";
import { KneeSub } from "./Knee";
import { tap } from "../utils/haptics";

export function Card({ style, children, ...rest }) {
  const { C } = useTheme();
  return (
    <View style={[{ backgroundColor: C.surface, borderRadius: 22, borderWidth: 1, borderColor: C.line, padding: 16 }, style]} {...rest}>
      {children}
    </View>
  );
}

// Card with a 2px gradient border.
export function GlowCard({ colors, style, innerStyle, children }) {
  const { C } = useTheme();
  return (
    <LinearGradient colors={colors || C.hot} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ borderRadius: 26, padding: 2 }, style]}>
      <View style={[{ backgroundColor: C.surface, borderRadius: 24, padding: 18 }, innerStyle]}>{children}</View>
    </LinearGradient>
  );
}

export function PressScale({ onPress, style, children, disabled, ...rest }) {
  const scale = useState(() => new Animated.Value(1))[0];
  const to = (v) => Animated.spring(scale, { toValue: v, friction: 6, tension: 300, useNativeDriver: true }).start();
  return (
    <Pressable onPress={onPress} onPressIn={() => to(0.96)} onPressOut={() => to(1)} disabled={disabled} {...rest}>
      <Animated.View style={[style, { transform: [{ scale }] }, disabled ? { opacity: 0.5 } : null]}>{children}</Animated.View>
    </Pressable>
  );
}

export function GradientButton({ label, icon, onPress, colors, small, style, accessibilityLabel }) {
  const { C } = useTheme();
  return (
    <PressScale
      onPress={() => {
        tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      style={style}
    >
      <LinearGradient
        colors={colors || C.hot}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: small ? 14 : 18,
          paddingVertical: small ? 11 : 17,
          paddingHorizontal: small ? 14 : 20,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
        }}
      >
        {icon ? <Icon name={icon} size={small ? 18 : 22} color={C.onHot} strokeWidth={2.4} /> : null}
        <Txt
          v={small ? "strong" : "h3"}
          color={C.onHot}
          style={small ? null : { fontSize: 22, letterSpacing: 0.5, textTransform: "uppercase" }}
        >
          {label}
        </Txt>
      </LinearGradient>
    </PressScale>
  );
}

export function GhostButton({ label, icon, onPress, style, color, accessibilityLabel }) {
  const { C } = useTheme();
  return (
    <PressScale
      onPress={() => {
        tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      style={[
        {
          borderRadius: 14,
          paddingVertical: 11,
          paddingHorizontal: 14,
          backgroundColor: C.surface2,
          borderWidth: 1,
          borderColor: C.line,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={18} color={color || C.ink} /> : null}
      {label ? (
        <Txt v="strong" color={color || C.ink}>
          {label}
        </Txt>
      ) : null}
    </PressScale>
  );
}

export function IconButton({ icon, onPress, label, color, size = 40 }) {
  const { C } = useTheme();
  return (
    <PressScale
      onPress={() => {
        tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: C.surface2,
        borderWidth: 1,
        borderColor: C.line,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name={icon} size={size * 0.48} color={color || C.ink} />
    </PressScale>
  );
}

export function Chip({ label, selected, onPress, icon, style, accessibilityLabel }) {
  const { C } = useTheme();
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={accessibilityLabel || label}
      style={({ pressed }) => [
        {
          minHeight: 44,
          paddingHorizontal: 16,
          borderRadius: 999,
          borderWidth: 1.5,
          borderColor: selected ? C.ink : C.line,
          backgroundColor: selected ? C.ink : C.surface,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          opacity: pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={16} color={selected ? C.bg : C.muted} strokeWidth={2.6} /> : null}
      <Txt v="strong" color={selected ? C.bg : C.ink} style={{ fontSize: 15 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function Segmented({ options, value, onChange, renderSub }) {
  const { C } = useTheme();
  return (
    <View style={{ flexDirection: "row", backgroundColor: C.surface2, borderRadius: 16, padding: 4, gap: 4 }}>
      {options.map((o) => {
        const sel = o.id === value;
        return (
          <Pressable
            key={String(o.id)}
            onPress={() => {
              tap();
              onChange(o.id);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: sel }}
            accessibilityLabel={o.label}
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
              paddingVertical: 8,
              paddingHorizontal: 4,
              backgroundColor: sel ? C.surface : "transparent",
              borderWidth: sel ? 1 : 0,
              borderColor: C.line,
            }}
          >
            <Txt v="strong" color={sel ? C.ink : C.muted} style={{ fontSize: 15 }} numberOfLines={1}>
              {o.label}
            </Txt>
            {renderSub ? renderSub(o, sel) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function Field({ label, value, onChangeText, keyboardType, multiline, placeholder, big, style }) {
  const { C } = useTheme();
  return (
    <View style={[{ flex: 1, minWidth: 140 }, style]}>
      <Txt v="label" muted style={{ marginBottom: 6 }}>
        {label}
      </Txt>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        multiline={multiline}
        placeholder={placeholder}
        placeholderTextColor={C.faint}
        accessibilityLabel={label}
        style={{
          color: C.ink,
          backgroundColor: C.inputBg,
          borderColor: C.line,
          borderWidth: 1.5,
          borderRadius: 14,
          paddingHorizontal: 14,
          paddingVertical: big ? 10 : 12,
          fontSize: big ? 26 : 16,
          fontFamily: big ? FONTS.number : FONTS.medium,
          minHeight: multiline ? 96 : 50,
          textAlignVertical: multiline ? "top" : "center",
        }}
      />
    </View>
  );
}

export function Bullets({ items, subFor }) {
  const { C } = useTheme();
  return (
    <View style={{ marginTop: 6, gap: 6 }}>
      {items.map((t, i) => (
        <View key={i} style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.faint, marginTop: 9 }} />
          <View style={{ flex: 1 }}>
            <Txt>{t}</Txt>
            {subFor ? <KneeSub subs={subFor(t)} /> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

export function ScreenHeader({ kicker, title, right }) {
  const { C } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 16, gap: 12 }}>
      <View style={{ flex: 1 }}>
        {kicker ? (
          <Txt v="label" color={C.hotInk} style={{ marginBottom: 2 }}>
            {kicker}
          </Txt>
        ) : null}
        <Txt v="hero" accessibilityRole="header">
          {title}
        </Txt>
      </View>
      {right}
    </View>
  );
}

export function SectionTitle({ children, right, style }) {
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 22, marginBottom: 10 }, style]}>
      <Txt v="label" muted>
        {children}
      </Txt>
      {right}
    </View>
  );
}
