import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useStore } from "../state/store";
import { useTheme } from "../theme";
import Txt from "../components/Txt";
import SectionList from "../components/SectionList";
import { ProgressRing } from "../components/Progress";
import { MetaPill } from "../components/SectionCard";
import { GhostButton, IconButton } from "../components/ui";
import { GoalPills } from "../components/Goals";
import { KneeToggle } from "../components/Knee";
import { countKneeSwaps } from "../generator/knee";
import { equipmentSummary, formatDate, toLibraryEntry } from "../utils/labels";

export default function WorkoutDetail({ id, onBack, onOpen }) {
  const { state, setState } = useStore();
  const { C } = useTheme();
  const [confirm, setConfirm] = useState(false);
  const w = state.library.find((x) => x.id === id);
  if (!w) return null;

  const update = (fn) => setState((s) => ({ ...s, library: s.library.map((x) => (x.id === id ? fn(x) : x)) }));
  const toggle = (secId) =>
    update((x) => {
      const done = { ...x.done };
      if (done[secId]) delete done[secId];
      else done[secId] = true;
      return { ...x, done };
    });
  const setLog = (secId, field, v) => update((x) => ({ ...x, logs: { ...x.logs, [`${secId}:${field}`]: v } }));
  const getLog = (secId, field) => w.logs[`${secId}:${field}`];
  const remove = () => {
    if (!confirm) {
      setConfirm(true);
      return;
    }
    setState((s) => ({ ...s, library: s.library.filter((x) => x.id !== id) }));
    onBack();
  };
  const again = () => {
    const copy = toLibraryEntry(w);
    setState((s) => ({ ...s, library: [copy, ...s.library] }));
    onOpen(copy.id);
  };

  const n = w.sections.filter((s) => w.done[s.id]).length;

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <IconButton icon="back" label="Back to library" onPress={onBack} />
          <Txt v="strong" muted>
            Library
          </Txt>
        </View>
        <GhostButton
          label={confirm ? "Tap to delete" : null}
          icon="trash"
          color={C.hotInk}
          onPress={remove}
          accessibilityLabel="Delete workout"
        />
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View style={{ flex: 1 }}>
          <Txt v="label" color={C.hotInk}>
            {formatDate(w.createdAt)} · {w.minutes} min
          </Txt>
          <Txt v="hero" style={{ fontSize: 42, lineHeight: 44 }}>
            {w.title}
          </Txt>
        </View>
        <ProgressRing value={n / w.sections.length} size={72} stroke={8} colors={[C.done, C.cool[1]]}>
          <Txt v="num" style={{ fontSize: 20 }}>
            {n}/{w.sections.length}
          </Txt>
        </ProgressRing>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8, marginBottom: 16 }}>
        <MetaPill text={w.subtitle} icon="bolt" />
        <MetaPill text={equipmentSummary(w.options.equipment, w.options.smallSpace)} icon="dumbbell" />
      </View>

      {w.options.goal && (w.options.goal !== "fitness" || (w.options.targets || []).length) ? (
        <GoalPills options={w.options} style={{ marginTop: -8, marginBottom: 16 }} />
      ) : null}
      <KneeToggle
        on={state.kneeSubs}
        onChange={(v) => setState((s) => ({ ...s, kneeSubs: v }))}
        count={state.kneeSubs ? countKneeSwaps(w.sections, { equipment: w.options.equipment, custom: state.customMovements }) : null}
        style={{ marginBottom: 14 }}
      />
      <SectionList
        equipment={w.options.equipment}
        sections={w.sections}
        isDone={(sid) => !!w.done[sid]}
        onToggle={toggle}
        getLog={getLog}
        setLog={setLog}
      />
      <GhostButton label="Do it again (new log)" icon="refresh" onPress={again} style={{ marginTop: 4 }} />
    </ScrollView>
  );
}
