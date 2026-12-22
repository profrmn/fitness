import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import { useStore } from "../state/store";
import { restoreBuiltins, setBuiltinEnabled } from "../state/movements";
import { FONTS, useTheme } from "../theme";
import { EQUIPMENT_FILTERS, MOVEMENTS, PATTERNS, ROLES, filterMovements, toMovement } from "../generator";
import Txt from "../components/Txt";
import Icon from "../components/Icon";
import { Card, Chip, GhostButton, GradientButton, IconButton, ScreenHeader, Segmented } from "../components/ui";
import { MetaPill } from "../components/SectionCard";
import MovementForm from "./MovementForm";
import { tap } from "../utils/haptics";
import { labelOf, movementSummary } from "../utils/labels";

function SearchBox({ value, onChange }) {
  const { C } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        backgroundColor: C.inputBg,
        borderColor: C.line,
        borderWidth: 1.5,
        borderRadius: 14,
        paddingHorizontal: 14,
        minHeight: 50,
      }}
    >
      <Icon name="search" size={18} color={C.muted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={`Search ${MOVEMENTS.length} built-in movements`}
        placeholderTextColor={C.faint}
        accessibilityLabel="Search built-in movements"
        autoCorrect={false}
        style={{ flex: 1, color: C.ink, fontSize: 16, fontFamily: FONTS.medium, paddingVertical: 12 }}
      />
      {value ? <IconButton icon="x" size={30} label="Clear search" onPress={() => onChange("")} /> : null}
    </View>
  );
}

function Toggle({ on, onPress, name }) {
  const { C } = useTheme();
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${name}: ${on ? "used by the generator" : "hidden"}`}
      hitSlop={6}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        minHeight: 40,
        paddingHorizontal: 12,
        borderRadius: 999,
        borderWidth: 1.5,
        borderColor: on ? C.done : C.line,
        backgroundColor: on ? `${C.done}1F` : C.surface2,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Icon name={on ? "eye" : "eye-off"} size={16} color={on ? C.done : C.faint} strokeWidth={2.4} />
      <Txt v="strong" color={on ? C.done : C.faint} style={{ fontSize: 14 }}>
        {on ? "On" : "Hidden"}
      </Txt>
    </Pressable>
  );
}

function MineView({ onEdit }) {
  const { state } = useStore();
  const { C } = useTheme();
  const items = state.customMovements.map((r) => ({ rec: r, m: toMovement(r) })).filter((x) => x.m);
  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40, gap: 12 }} keyboardShouldPersistTaps="handled">
      <GradientButton label="Add movement" icon="plus" onPress={() => onEdit("new")} />
      {!items.length ? (
        <View style={{ alignItems: "center", paddingVertical: 28, gap: 8 }}>
          <Icon name="dumbbell" size={32} color={C.faint} />
          <Txt v="h3">No custom movements yet</Txt>
          <Txt v="small" muted style={{ textAlign: "center" }}>
            {
              "Add the movements your gym uses that the generator doesn't know: sandbag work, sled pushes, your favourite drills. Tag them like the built-ins and they show up in generated workouts and plans."
            }
          </Txt>
        </View>
      ) : (
        items.map(({ rec, m }) => (
          <Pressable key={rec.id} onPress={() => onEdit(rec.id)} accessibilityRole="button" accessibilityLabel={`Edit ${m.name}`}>
            {({ pressed }) => (
              <Card style={{ opacity: pressed ? 0.85 : 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Txt v="h3" style={{ flexShrink: 1 }}>
                        {m.name}
                      </Txt>
                      {rec.favorite ? <Icon name="star" size={16} color={C.hot[0]} fill={C.hot[0]} /> : null}
                    </View>
                    <Txt v="small" muted>
                      {movementSummary(m)}
                    </Txt>
                  </View>
                  <Icon name="edit" size={20} color={C.faint} />
                </View>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                  {m.roles.map((r) => (
                    <MetaPill key={r} icon="bolt" text={labelOf(ROLES, r)} color={C.coolInk} />
                  ))}
                  {m.load ? <MetaPill icon="dumbbell" text={`Rx ${m.load.kg[0]}/${m.load.kg[1]} kg`} /> : null}
                </View>
              </Card>
            )}
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

function BuiltInView() {
  const { state, setState } = useStore();
  const { C } = useTheme();
  const [query, setQuery] = useState("");
  const [pattern, setPattern] = useState(null);
  const [equipment, setEquipment] = useState(null);
  const [hiddenOnly, setHiddenOnly] = useState(false);
  const off = useMemo(() => new Set(state.disabledMovements), [state.disabledMovements]);

  const rows = filterMovements(MOVEMENTS, { query, pattern, equipment }).filter((m) => !hiddenOnly || off.has(m.id));

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <SearchBox value={query} onChange={setQuery} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 12, paddingBottom: 8 }}>
        <Chip label="All equipment" selected={!equipment} onPress={() => setEquipment(null)} />
        {EQUIPMENT_FILTERS.map(({ id, label }) => (
          <Chip key={id} label={label} selected={equipment === id} onPress={() => setEquipment(equipment === id ? null : id)} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
        <Chip label="All patterns" selected={!pattern} onPress={() => setPattern(null)} />
        {Object.entries(PATTERNS).map(([id, label]) => (
          <Chip key={id} label={label} selected={pattern === id} onPress={() => setPattern(pattern === id ? null : id)} />
        ))}
      </ScrollView>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <Chip
          label={`Hidden only${off.size ? ` · ${off.size}` : ""}`}
          icon="eye-off"
          selected={hiddenOnly}
          onPress={() => setHiddenOnly(!hiddenOnly)}
        />
        <View style={{ flex: 1 }} />
        {off.size ? <GhostButton label="Show all" icon="eye" onPress={() => setState(restoreBuiltins)} /> : null}
      </View>
      <Txt v="small" muted style={{ marginBottom: 10 }}>
        {rows.length === MOVEMENTS.length ? `${MOVEMENTS.length} movements` : `${rows.length} of ${MOVEMENTS.length} movements`} · Hidden
        movements are never picked by the generator.
      </Txt>
      <Card style={{ paddingVertical: 4 }}>
        {rows.length ? (
          rows.map((m, i) => {
            const on = !off.has(m.id);
            return (
              <View
                key={m.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingVertical: 12,
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: C.line,
                }}
              >
                <View style={{ flex: 1, opacity: on ? 1 : 0.5 }}>
                  <Txt v="strong" style={{ textDecorationLine: on ? "none" : "line-through" }}>
                    {m.name}
                  </Txt>
                  <Txt v="small" muted numberOfLines={2}>
                    {movementSummary(m)}
                  </Txt>
                </View>
                <Toggle on={on} name={m.name} onPress={() => setState((s) => setBuiltinEnabled(s, m.id, !on))} />
              </View>
            );
          })
        ) : (
          <Txt v="small" muted style={{ paddingVertical: 18, textAlign: "center" }}>
            No movements match.
          </Txt>
        )}
      </Card>
    </ScrollView>
  );
}

export default function MovementsScreen({ onBack }) {
  const { state } = useStore();
  const { C } = useTheme();
  const [tab, setTab] = useState("mine");
  const [editing, setEditing] = useState(null);

  if (editing) {
    return <MovementForm id={editing === "new" ? null : editing} onDone={() => setEditing(null)} />;
  }

  const on = MOVEMENTS.length - state.disabledMovements.length;
  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 18, paddingTop: 18 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <IconButton icon="back" label="Back to Generate" onPress={onBack} />
          <Txt v="strong" muted>
            Generate
          </Txt>
        </View>
        <ScreenHeader kicker="Generator database" title="Movements" />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: -6, marginBottom: 14 }}>
          <MetaPill icon="plus" text={`${state.customMovements.length} custom`} color={C.coolInk} />
          <MetaPill icon="eye" text={`${on} of ${MOVEMENTS.length} built-ins on`} />
        </View>
        <Segmented
          options={[
            { id: "mine", label: `My movements${state.customMovements.length ? ` · ${state.customMovements.length}` : ""}` },
            { id: "builtin", label: "Built-in" },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>
      <View style={{ flex: 1 }}>{tab === "mine" ? <MineView onEdit={setEditing} /> : <BuiltInView />}</View>
    </View>
  );
}
