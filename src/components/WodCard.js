import React from "react";
import { Animated, View } from "react-native";
import { FONTS, useTheme } from "../theme";
import Txt from "./Txt";
import Check from "./Check";
import { Field, GlowCard, IconButton } from "./ui";
import { MetaPill, useDoneFade } from "./SectionCard";
import { KneeSub } from "./Knee";

const isHeader = (t) => /:$/.test(t) || /^\d+(-\d+)+$/.test(t);

export default function WodCard({ sec, done, onToggle, getLog, setLog, onRegenerate, subFor }) {
  const { C } = useTheme();
  const opacity = useDoneFade(done);
  const colors = done ? [C.done, C.done] : C.hot;

  return (
    <View style={{ marginBottom: 12 }}>
      <GlowCard colors={colors}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <Txt v="label" color={C.hotInk}>
              MetCon
            </Txt>
            <MetaPill text={sec.meta} />
            {done ? (
              <View style={{ backgroundColor: C.done, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                <Txt v="label" color={C.onDone}>
                  Done
                </Txt>
              </View>
            ) : null}
          </View>
          {onRegenerate ? <IconButton icon="refresh" label="New MetCon" onPress={onRegenerate} /> : null}
          {onToggle ? <Check checked={done} onPress={onToggle} label="MetCon done" size={38} /> : null}
        </View>

        <Animated.View style={{ opacity }}>
          <Txt v="hero" color={C.hotInk} style={{ fontSize: 58, lineHeight: 60, marginTop: 6 }} accessibilityRole="header">
            {sec.format}
          </Txt>
          <Txt v="h2" style={{ fontFamily: FONTS.headingItalic }} muted>
            “{sec.name}”
          </Txt>

          <View style={{ marginTop: 14, gap: 8 }}>
            {sec.lines.map((t, i) =>
              isHeader(t) ? (
                <Txt key={i} v="label" color={C.coolInk} style={{ fontSize: 14, marginTop: i ? 6 : 0 }}>
                  {t}
                </Txt>
              ) : (
                <View key={i} style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                  <View style={{ width: 4, alignSelf: "stretch", borderRadius: 2, backgroundColor: C.hotInk, opacity: 0.8 }} />
                  <View style={{ flex: 1 }}>
                    <Txt v="strong" style={{ fontSize: 22, lineHeight: 29 }}>
                      {t}
                    </Txt>
                    {subFor ? <KneeSub subs={subFor(t)} /> : null}
                  </View>
                </View>
              ),
            )}
          </View>

          {sec.cue ? (
            <Txt v="small" muted style={{ marginTop: 14 }}>
              {sec.cue}
            </Txt>
          ) : null}

          {sec.scale ? (
            <View style={{ marginTop: 14, backgroundColor: C.surface2, borderRadius: 14, padding: 12 }}>
              <Txt v="label" muted style={{ marginBottom: 4 }}>
                Scale
              </Txt>
              <Txt v="small">{sec.scale}</Txt>
            </View>
          ) : null}
        </Animated.View>

        {setLog ? (
          <View style={{ gap: 12, marginTop: 14 }}>
            <Field
              label={sec.score ? `Result · ${sec.score}` : "Result · time or rounds + reps"}
              value={getLog("result") || ""}
              onChangeText={(v) => setLog("result", v)}
              placeholder="–"
              big
            />
            <Field
              label="Loads & scaling used"
              value={getLog("loads") || ""}
              onChangeText={(v) => setLog("loads", v)}
              placeholder="e.g. 40 kg, banded"
            />
          </View>
        ) : null}
      </GlowCard>
    </View>
  );
}
