import React, { useEffect, useState } from "react";
import { Animated, View } from "react-native";
import { useTheme } from "../theme";
import Txt from "./Txt";
import Check from "./Check";
import Icon from "./Icon";
import { Bullets, Card, Field, IconButton } from "./ui";
import { KneeSub } from "./Knee";

const TAGS = {
  warm: { label: "Warm-up", tone: "cool" },
  str: { label: "Strength", tone: "hot" },
  skill: { label: "Skill", tone: "hot" },
  acc: { label: "Accessory", tone: "hot" },
  main: { label: "Cardio", tone: "cool" },
  cool: { label: "Cooldown", tone: "cool" },
};

export function useDoneFade(done) {
  const v = useState(() => new Animated.Value(done ? 1 : 0))[0];
  useEffect(() => {
    Animated.timing(v, { toValue: done ? 1 : 0, duration: 250, useNativeDriver: true }).start();
  }, [done, v]);
  return v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] });
}

export function MetaPill({ text, icon = "timer", color }) {
  const { C } = useTheme();
  if (!text) return null;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: C.surface2,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 5,
      }}
    >
      <Icon name={icon} size={14} color={color || C.muted} />
      <Txt v="small" color={color || C.muted} style={{ fontSize: 13 }}>
        {text}
      </Txt>
    </View>
  );
}

export default function SectionCard({ sec, done, onToggle, getLog, setLog, onRegenerate, subFor }) {
  const { C } = useTheme();
  const opacity = useDoneFade(done);
  const tag = TAGS[sec.id] || { label: sec.kind === "lifts" ? "Strength" : "Block", tone: "cool" };
  const tone = tag.tone === "hot" ? C.hotInk : C.coolInk;
  const log = sec.log || (sec.id === "str" ? { field: "anchor", label: "Anchor weights used (all sets)" } : null);

  return (
    <View style={{ marginBottom: 12 }}>
      <Card style={{ borderColor: done ? C.done : C.line, paddingTop: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Animated.View style={{ flex: 1, opacity }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 2 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tone }} />
              <Txt v="label" color={tone}>
                {tag.label}
              </Txt>
              <MetaPill text={sec.meta} />
            </View>
            <Txt v="h2">{sec.title}</Txt>
          </Animated.View>
          {onRegenerate ? <IconButton icon="refresh" label={`New ${sec.title.toLowerCase()}`} onPress={onRegenerate} /> : null}
          {onToggle ? <Check checked={done} onPress={onToggle} label={`${sec.title} done`} /> : null}
        </View>

        <Animated.View style={{ opacity }}>
          {sec.cue ? (
            <Txt v="small" muted style={{ marginTop: 6 }}>
              {sec.cue}
            </Txt>
          ) : null}

          {sec.kind === "list" ? <Bullets items={sec.items} subFor={subFor} /> : null}

          {sec.kind === "lifts"
            ? sec.lifts.map((l, i) => (
                <View key={i} style={{ marginTop: 12, paddingTop: i ? 12 : 0, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                  <Txt v="h3">{l.name}</Txt>
                  {subFor ? <KneeSub subs={subFor(l.name)} /> : null}
                  {l.text ? (
                    <Txt v="strong" style={{ fontSize: 18, lineHeight: 25, marginTop: 2 }}>
                      {l.text}
                    </Txt>
                  ) : null}
                  {l.items ? <Bullets items={l.items} subFor={subFor} /> : null}
                  {l.cue ? (
                    <Txt v="small" muted style={{ marginTop: 4 }}>
                      {l.cue}
                    </Txt>
                  ) : null}
                </View>
              ))
            : null}

          {log && setLog ? (
            <Field
              label={log.label}
              value={getLog(log.field) || ""}
              onChangeText={(v) => setLog(log.field, v)}
              placeholder="e.g. 80 · 85 · 90 · 90 · 90 kg"
              style={{ marginTop: 14 }}
            />
          ) : null}
        </Animated.View>
      </Card>
    </View>
  );
}
