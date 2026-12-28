import React from "react";
import { Pressable, View } from "react-native";
import { useTheme } from "../theme";
import { BALANCED_LABEL, GOALS, MAX_TARGETS, TARGETS, goalInfo, normalizeTargets, toggleTarget } from "../generator/goals";
import Txt from "./Txt";
import Icon from "./Icon";
import { Chip } from "./ui";
import { MetaPill } from "./SectionCard";
import { tap } from "../utils/haptics";

// Primary goal (single select, each with a one-line description) and optional target
// areas (multi select, up to MAX_TARGETS). Edits the same prefs the generator reads.
export function GoalPicker({ prefs, setPrefs }) {
  const { C } = useTheme();
  const targets = normalizeTargets(prefs.targets);
  return (
    <View>
      <Txt v="label" muted>
        Primary goal
      </Txt>
      <View style={{ gap: 8, marginTop: 8 }}>
        {GOALS.map((g) => {
          const sel = prefs.goal === g.id;
          return (
            <Pressable
              key={g.id}
              onPress={() => {
                tap();
                setPrefs({ goal: g.id });
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: sel }}
              accessibilityLabel={`${g.label}. ${g.hint}`}
              style={({ pressed }) => ({
                minHeight: 52,
                borderRadius: 16,
                borderWidth: 1.5,
                borderColor: sel ? C.ink : C.line,
                backgroundColor: sel ? C.ink : C.surface,
                paddingHorizontal: 14,
                paddingVertical: 9,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <View style={{ flex: 1 }}>
                <Txt v="strong" color={sel ? C.bg : C.ink} style={{ fontSize: 15, lineHeight: 20 }}>
                  {g.label}
                </Txt>
                <Txt v="small" color={sel ? C.bg : C.muted} style={{ fontSize: 12, lineHeight: 16 }}>
                  {g.hint}
                </Txt>
              </View>
              {sel ? <Icon name="check" size={18} color={C.bg} strokeWidth={2.8} /> : null}
            </Pressable>
          );
        })}
      </View>

      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 18 }}>
        <Txt v="label" muted>
          Target focus areas
        </Txt>
        <Txt v="small" muted style={{ fontSize: 12 }}>
          {targets.length ? `${targets.length}/${MAX_TARGETS} picked` : `Optional · up to ${MAX_TARGETS}`}
        </Txt>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
        <Chip
          label={BALANCED_LABEL}
          icon={targets.length ? "plus" : "check"}
          selected={!targets.length}
          onPress={() => setPrefs({ targets: [] })}
        />
        {TARGETS.map((t) => {
          const sel = targets.includes(t.id);
          return (
            <Chip
              key={t.id}
              label={t.label}
              icon={sel ? "check" : "plus"}
              selected={sel}
              onPress={() => setPrefs({ targets: toggleTarget(targets, t.id) })}
            />
          );
        })}
      </View>
      <Txt v="small" muted style={{ marginTop: 8 }}>
        Targets add lifts, accessory work and MetCon movements for those areas. Pattern balance and your equipment still apply.
      </Txt>
    </View>
  );
}

// What a plan or workout is built for: goal plus target areas, as small pills.
export function GoalPills({ options, style }) {
  const { C } = useTheme();
  const info = goalInfo({ options });
  return (
    <View
      style={[{ flexDirection: "row", flexWrap: "wrap", gap: 6 }, style]}
      accessibilityLabel={`Built for ${info.goalLabel}. Focus: ${info.targetsText}`}
    >
      <MetaPill text={info.goalLabel} icon="target" color={C.hotInk} />
      {info.targets.length ? (
        info.targetLabels.map((t) => <MetaPill key={t} text={t} icon="flame" />)
      ) : (
        <MetaPill text={BALANCED_LABEL} icon="layers" />
      )}
    </View>
  );
}
