import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useStore } from "../state/store";
import { deleteCustomMovement, upsertCustomMovement } from "../state/movements";
import { useTheme } from "../theme";
import {
  EQUIPMENT,
  LEVELS,
  LOAD_KINDS,
  MODALITIES,
  PACES,
  PATTERNS,
  ROLES,
  UNITS,
  defaultPace,
  draftToRecord,
  emptyDraft,
  formatItem,
  recordToDraft,
  suggestModality,
  toMovement,
  validateDraft,
} from "../generator";
import Txt from "../components/Txt";
import Icon from "../components/Icon";
import { Card, Chip, GhostButton, GradientButton, Field, IconButton, Segmented } from "../components/ui";
import { MetaPill } from "../components/SectionCard";
import { success, warn } from "../utils/haptics";
import { movementSummary } from "../utils/labels";

const SAMPLE_QTY = { reps: 12, cal: 15, sec: 30 };
const PATTERN_IDS = Object.keys(PATTERNS);

function Group({ label, hint, error, children, first }) {
  const { C } = useTheme();
  return (
    <View style={{ marginTop: first ? 0 : 20 }}>
      <Txt v="label" muted>
        {label}
      </Txt>
      {hint ? (
        <Txt v="small" color={C.faint} style={{ marginTop: 2 }}>
          {hint}
        </Txt>
      ) : null}
      <View style={{ marginTop: 10 }}>{children}</View>
      {error ? <ErrorText text={error} /> : null}
    </View>
  );
}

function ErrorText({ text }) {
  const { C } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 }} accessibilityLiveRegion="polite">
      <Icon name="x" size={14} color={C.hotInk} strokeWidth={2.6} />
      <Txt v="small" color={C.hotInk} style={{ flex: 1 }}>
        {text}
      </Txt>
    </View>
  );
}

const Wrap = ({ children }) => <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{children}</View>;

function Preview({ draft }) {
  const { C } = useTheme();
  const m = toMovement(draftToRecord({ ...draft, name: draft.name.trim() || "Your movement" }, { id: "preview", now: 0 }));
  const qty = draft.unit === "m" ? (draft.patterns[0] === "mono" ? 400 : 40) : SAMPLE_QTY[draft.unit];
  return (
    <Card style={{ borderColor: C.coolInk, marginBottom: 14 }}>
      <Txt v="label" color={C.coolInk}>
        Preview in a MetCon
      </Txt>
      {m ? (
        <>
          <Txt v="h2" style={{ marginTop: 4 }}>
            {formatItem({ qty, load: m.load }, m)}
          </Txt>
          <Txt v="small" muted style={{ marginTop: 2 }}>
            {movementSummary(m)}
          </Txt>
        </>
      ) : (
        <Txt v="small" muted style={{ marginTop: 4 }}>
          Pick a pattern and where to use it to see how it will read in a workout.
        </Txt>
      )}
    </Card>
  );
}

export default function MovementForm({ id, onDone }) {
  const { state, setState } = useStore();
  const { C } = useTheme();
  const existing = id ? state.customMovements.find((r) => r.id === id) : null;
  const [draft, setDraft] = useState(() => (existing ? recordToDraft(existing) : emptyDraft()));
  const [submitted, setSubmitted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { ok, errors } = validateDraft(draft, state.customMovements, existing ? existing.id : null);
  const show = (field) => (submitted || (field === "name" && draft.name.trim()) ? errors[field] : null);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const toggleIn = (key, value) =>
    setDraft((d) => ({ ...d, [key]: d[key].includes(value) ? d[key].filter((x) => x !== value) : [...d[key], value] }));
  const togglePattern = (p) =>
    setDraft((d) => {
      if (d.patterns.includes(p)) return { ...d, patterns: d.patterns.filter((x) => x !== p) };
      return { ...d, patterns: d.patterns.length >= 2 ? [d.patterns[0], p] : [...d.patterns, p] };
    });
  const setUnit = (unit) =>
    setDraft((d) => ({
      ...d,
      unit,
      pace: PACES[unit].some((x) => x.sec === d.pace) ? d.pace : defaultPace(unit),
      perSide: unit === "reps" || unit === "sec" ? d.perSide : false,
    }));

  const save = () => {
    if (!ok) {
      setSubmitted(true);
      warn();
      return;
    }
    const rec = draftToRecord(draft, { id: existing ? existing.id : null, now: Date.now() });
    setState((s) => upsertCustomMovement(s, rec));
    success();
    onDone(rec.id);
  };
  const remove = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setState((s) => deleteCustomMovement(s, existing.id));
    onDone(null);
  };

  const modality = draft.modality || suggestModality(draft);
  const paces = PACES[draft.unit];
  const pace = paces.find((x) => x.sec === draft.pace);
  const errorCount = submitted ? Object.keys(errors).length : 0;

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <IconButton icon="back" label="Back to movements" onPress={() => onDone(null)} />
          <Txt v="strong" muted>
            Movements
          </Txt>
        </View>
        {existing ? (
          <GhostButton
            label={confirmDelete ? "Tap to delete" : "Delete"}
            icon="trash"
            color={C.hotInk}
            onPress={remove}
            accessibilityLabel={confirmDelete ? "Confirm delete movement" : "Delete movement"}
          />
        ) : null}
      </View>

      <Txt v="label" color={C.hotInk}>
        Custom movement
      </Txt>
      <Txt v="hero" accessibilityRole="header" style={{ marginBottom: 14 }}>
        {existing ? "Edit movement" : "Add movement"}
      </Txt>

      <Preview draft={draft} />

      <Card>
        <Field
          label="Name"
          value={draft.name}
          onChangeText={(name) => set({ name })}
          placeholder="e.g. Sandbag Clean"
          style={{ minWidth: 0 }}
        />
        {show("name") ? <ErrorText text={show("name")} /> : null}

        <Group label="Equipment needed" hint="It's only picked when everything here is in your Build equipment.">
          <Wrap>
            <Chip
              label="None (bodyweight)"
              icon={!draft.equipment.length ? "check" : "plus"}
              selected={!draft.equipment.length}
              onPress={() => set({ equipment: [] })}
            />
            {EQUIPMENT.map((e) => {
              const sel = draft.equipment.includes(e.id);
              return <Chip key={e.id} label={e.label} icon={sel ? "check" : "plus"} selected={sel} onPress={() => toggleIn("equipment", e.id)} />;
            })}
          </Wrap>
        </Group>

        <Group
          label="Movement pattern"
          hint="Pick 1–2. The first is the main pattern; the generator won't repeat it within a MetCon or right after the lift."
          error={show("patterns")}
        >
          <Wrap>
            {PATTERN_IDS.map((p) => {
              const idx = draft.patterns.indexOf(p);
              return (
                <Chip
                  key={p}
                  label={idx === 0 ? `${PATTERNS[p]} · main` : PATTERNS[p]}
                  icon={idx >= 0 ? "check" : null}
                  selected={idx >= 0}
                  onPress={() => togglePattern(p)}
                />
              );
            })}
          </Wrap>
        </Group>

        <Group label="Type" hint={draft.modality ? null : "Suggested from the pattern and equipment. Tap to change."}>
          <Segmented options={MODALITIES} value={modality} onChange={(v) => set({ modality: v })} />
        </Group>

        <Group label="Skill level" hint="Hidden from workouts when your Build skill level is lower.">
          <Segmented options={LEVELS} value={draft.skill} onChange={(v) => set({ skill: v })} />
        </Group>

        <Group label="Use it in" hint="Blocks the generator may put it in." error={show("roles")}>
          <Wrap>
            {ROLES.map((r) => {
              const sel = draft.roles.includes(r.id);
              return (
                <Chip
                  key={r.id}
                  label={r.label}
                  icon={sel ? "check" : "plus"}
                  selected={sel}
                  onPress={() => toggleIn("roles", r.id)}
                  accessibilityLabel={`${r.label}: ${r.hint}`}
                />
              );
            })}
          </Wrap>
        </Group>

        <Group label="Measured in">
          <Segmented options={UNITS} value={draft.unit} onChange={setUnit} />
          {draft.unit === "reps" || draft.unit === "sec" ? (
            <View style={{ flexDirection: "row", marginTop: 10 }}>
              <Chip
                label={draft.perSide ? "Per side" : "Not per side"}
                icon={draft.perSide ? "check" : "plus"}
                selected={draft.perSide}
                onPress={() => set({ perSide: !draft.perSide })}
              />
            </View>
          ) : null}
        </Group>

        <Group label="Pace" hint="How quickly you get through it mid-workout. Sets the rep counts and time caps." error={show("pace")}>
          <Wrap>
            {paces.map((p) => (
              <Chip key={p.id} label={p.label} selected={draft.pace === p.sec} onPress={() => set({ pace: p.sec })} />
            ))}
          </Wrap>
          {pace ? (
            <Txt v="small" muted style={{ marginTop: 8 }}>
              {pace.hint}
            </Txt>
          ) : null}
        </Group>

        <Group label="Reference load (optional)" hint="Your Rx weight. Easy and Moderate days scale it to about 70% and 85%." error={show("load")}>
          <Wrap>
            <Chip label="No load" selected={!draft.loadKind} onPress={() => set({ loadKind: null })} />
            {LOAD_KINDS.map((k) => (
              <Chip key={k.id} label={k.label} selected={draft.loadKind === k.id} onPress={() => set({ loadKind: k.id })} />
            ))}
          </Wrap>
          {draft.loadKind ? (
            <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
              <Field
                label="Rx kg (men)"
                value={draft.loadMen}
                onChangeText={(loadMen) => set({ loadMen })}
                keyboardType="decimal-pad"
                placeholder="e.g. 24"
                big
                style={{ minWidth: 0 }}
              />
              <Field
                label="Rx kg (women)"
                value={draft.loadWomen}
                onChangeText={(loadWomen) => set({ loadWomen })}
                keyboardType="decimal-pad"
                placeholder="same"
                big
                style={{ minWidth: 0 }}
              />
            </View>
          ) : null}
        </Group>

        <Group label="Notes (optional)">
          <View style={{ gap: 12 }}>
            <Field
              label="Scaling option"
              value={draft.scale}
              onChangeText={(scale) => set({ scale })}
              placeholder="e.g. lighter bag or air squats"
              style={{ minWidth: 0 }}
            />
            <Field
              label="Coaching cue"
              value={draft.cue}
              onChangeText={(cue) => set({ cue })}
              placeholder="e.g. Hips back, bag tight to the chest"
              style={{ minWidth: 0 }}
            />
          </View>
        </Group>

        <Group label="Frequency">
          <View style={{ flexDirection: "row" }}>
            <Chip
              label={draft.favorite ? "Favourite: picked more often" : "Normal frequency"}
              icon="star"
              selected={draft.favorite}
              onPress={() => set({ favorite: !draft.favorite })}
            />
          </View>
        </Group>
      </Card>

      {errorCount ? <ErrorText text={`Fix ${errorCount === 1 ? "1 field" : `${errorCount} fields`} above to save.`} /> : null}
      <GradientButton label={existing ? "Save changes" : "Save movement"} icon="check" onPress={save} style={{ marginTop: 16 }} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12, justifyContent: "center" }}>
        <MetaPill icon="bolt" text="Used by Generate, Shuffle, block rerolls and plans" />
      </View>
    </ScrollView>
  );
}
