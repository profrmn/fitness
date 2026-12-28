import React, { useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useStore } from "../state/store";
import { BASE_PLAN, switchPlan } from "../state/migrate";
import { movementLibrary } from "../state/movements";
import { useTheme } from "../theme";
import {
  ALL_EQUIPMENT,
  DURATIONS,
  EQUIPMENT,
  FOCI,
  INTENSITIES,
  LEVELS,
  PLAN_LENGTHS,
  PRESETS,
  activePreset,
  applyPreset,
  generatePlan,
  generateWorkout,
  goalInfo,
  newSeed,
  regenerateSection,
} from "../generator";
import Txt from "../components/Txt";
import Icon from "../components/Icon";
import SectionList from "../components/SectionList";
import { ProgressBar } from "../components/Progress";
import { MetaPill } from "../components/SectionCard";
import { GoalPicker, GoalPills } from "../components/Goals";
import { KneeToggle } from "../components/Knee";
import { countKneeSwaps } from "../generator/knee";
import { Card, Chip, GhostButton, GradientButton, ScreenHeader, Segmented, SectionTitle } from "../components/ui";
import WorkoutDetail from "./WorkoutDetail";
import MovementsScreen from "./MovementsScreen";
import { impact } from "../utils/haptics";
import { equipmentSummary, formatDate, labelOf as label, toLibraryEntry } from "../utils/labels";

function PoolSummary({ onOpen }) {
  const { state } = useStore();
  const { C } = useTheme();
  const custom = state.customMovements.length;
  const hidden = state.disabledMovements.length;
  const text =
    custom || hidden
      ? [custom ? `${custom} custom` : null, hidden ? `${hidden} built-in hidden` : null].filter(Boolean).join(" · ")
      : "Built-in list only";
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`Manage movements. ${text}`}>
      {({ pressed }) => (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginTop: 18,
            paddingTop: 14,
            borderTopWidth: 1,
            borderTopColor: C.line,
            opacity: pressed ? 0.7 : 1,
          }}
        >
          <Icon name="list" size={18} color={C.coolInk} />
          <View style={{ flex: 1 }}>
            <Txt v="label" muted>
              Movement pool
            </Txt>
            <Txt v="small">{text}</Txt>
          </View>
          <Txt v="strong" color={C.coolInk}>
            Manage
          </Txt>
          <Icon name="next" size={18} color={C.coolInk} />
        </View>
      )}
    </Pressable>
  );
}

function PresetStrip({ prefs, onPick, hint }) {
  const { C } = useTheme();
  const active = activePreset(prefs);
  return (
    <View style={{ marginBottom: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Txt v="label" color={C.hotInk}>
          Where are you training?
        </Txt>
        {active.id === "custom" ? (
          <Txt v="label" muted accessibilityLabel="Custom equipment settings">
            Custom
          </Txt>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 8 }}>
        {PRESETS.map((p) => {
          const sel = active.id === p.id;
          return (
            <Pressable
              key={p.id}
              onPress={() => {
                impact();
                onPick(p.id);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: sel }}
              accessibilityLabel={`${p.label}. ${p.hint}`}
              style={({ pressed }) => ({
                flexGrow: 1,
                flexBasis: "46%",
                minHeight: 72,
                borderRadius: 16,
                borderWidth: 1.5,
                borderColor: sel ? C.ink : C.line,
                backgroundColor: sel ? C.ink : C.surface,
                paddingHorizontal: 14,
                paddingVertical: 12,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Icon name={p.icon} size={24} color={sel ? C.bg : C.hotInk} />
              <View style={{ flex: 1 }}>
                <Txt v="strong" color={sel ? C.bg : C.ink} numberOfLines={1}>
                  {p.label}
                </Txt>
                <Txt v="small" color={sel ? C.bg : C.muted} numberOfLines={2} style={{ fontSize: 12, lineHeight: 15 }}>
                  {p.hint}
                </Txt>
              </View>
            </Pressable>
          );
        })}
      </View>
      {hint ? (
        <Txt v="small" muted style={{ marginTop: 8 }}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

function Controls({ prefs, setPrefs, onOpenMovements }) {
  const { C } = useTheme();
  const toggleEquip = (id) =>
    setPrefs({ equipment: prefs.equipment.includes(id) ? prefs.equipment.filter((e) => e !== id) : [...prefs.equipment, id] });
  return (
    <Card>
      <Txt v="label" muted>
        Duration
      </Txt>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
        {DURATIONS.map((d) => (
          <Chip
            key={d}
            label={`${d} min`}
            selected={prefs.duration === d}
            onPress={() => setPrefs({ duration: d })}
            style={{ flex: 1, justifyContent: "center" }}
          />
        ))}
      </View>

      <Txt v="label" muted style={{ marginTop: 18 }}>
        Focus
      </Txt>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
        {FOCI.map((f) => (
          <Chip key={f.id} label={f.label} selected={prefs.focus === f.id} onPress={() => setPrefs({ focus: f.id })} />
        ))}
      </View>

      <Txt v="label" muted style={{ marginTop: 18, marginBottom: 8 }}>
        Intensity
      </Txt>
      <Segmented
        options={INTENSITIES}
        value={prefs.intensity}
        onChange={(v) => setPrefs({ intensity: v })}
        renderSub={(o, sel) => (
          <Txt v="small" color={sel ? C.hotInk : C.faint} style={{ fontSize: 11, lineHeight: 14 }} numberOfLines={1}>
            {o.hint}
          </Txt>
        )}
      />

      <Txt v="label" muted style={{ marginTop: 18, marginBottom: 8 }}>
        Skill level
      </Txt>
      <Segmented options={LEVELS} value={prefs.level} onChange={(v) => setPrefs({ level: v })} />

      <View style={{ height: 1, backgroundColor: C.line, marginTop: 18, marginBottom: 16 }} />
      <GoalPicker prefs={prefs} setPrefs={setPrefs} />
      <View style={{ height: 1, backgroundColor: C.line, marginTop: 18 }} />

      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 18 }}>
        <Txt v="label" muted>
          Equipment
        </Txt>
        <Txt
          v="small"
          color={C.coolInk}
          onPress={() => setPrefs({ equipment: prefs.equipment.length ? [] : ALL_EQUIPMENT })}
          accessibilityRole="button"
        >
          {prefs.equipment.length ? "Clear" : "Select all"}
        </Txt>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
        <Chip
          label="Bodyweight only"
          icon={!prefs.equipment.length ? "check" : "plus"}
          selected={!prefs.equipment.length}
          onPress={() => setPrefs({ equipment: [] })}
        />
        {EQUIPMENT.map((e) => {
          const sel = prefs.equipment.includes(e.id);
          return <Chip key={e.id} label={e.label} icon={sel ? "check" : "plus"} selected={sel} onPress={() => toggleEquip(e.id)} />;
        })}
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 }}>
        <Chip
          label="Small space (hotel-friendly)"
          icon={prefs.smallSpace ? "check" : "plus"}
          selected={prefs.smallSpace}
          onPress={() => setPrefs({ smallSpace: !prefs.smallSpace })}
        />
      </View>
      <Txt v="small" muted style={{ marginTop: 6 }}>
        Small space skips runs, shuttles, walking lunges and big jumps.
      </Txt>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 18 }}>
        <Chip
          label={prefs.cooldown ? "Cooldown included" : "No cooldown"}
          icon={prefs.cooldown ? "check" : "x"}
          selected={prefs.cooldown}
          onPress={() => setPrefs({ cooldown: !prefs.cooldown })}
        />
      </View>
      <PoolSummary onOpen={onOpenMovements} />
    </Card>
  );
}

function BuildView({ onSaved, onOpenMovements }) {
  const { state, setState } = useStore();
  const { C } = useTheme();
  const prefs = state.genPrefs;
  const draft = state.draft;
  const scroll = useRef(null);
  const [editing, setEditing] = useState(!draft);

  const setPrefs = (patch) => setState((s) => ({ ...s, genPrefs: { ...s.genPrefs, ...patch } }));
  const setDraft = (d) => setState((s) => ({ ...s, draft: d }));
  const generate = (p = prefs) => {
    impact();
    setDraft(generateWorkout({ ...p, ...movementLibrary(state) }, newSeed()));
    setEditing(false);
    if (scroll.current) scroll.current.scrollTo({ y: 0, animated: true });
  };
  const pickPreset = (id) => {
    const next = applyPreset(prefs, id);
    setState((s) => ({ ...s, genPrefs: next }));
    generate(next);
  };
  const preset = activePreset(prefs);
  const save = () => {
    const item = toLibraryEntry(draft);
    setState((s) => ({ ...s, draft: null, library: [item, ...s.library] }));
    onSaved(item.id);
  };

  return (
    <ScrollView ref={scroll} contentContainerStyle={{ padding: 18, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <PresetStrip prefs={prefs} onPick={pickPreset} hint={editing || !draft ? "Tap one to generate right away, then adjust below and generate again." : null} />
      {editing || !draft ? (
        <Controls prefs={prefs} setPrefs={setPrefs} onOpenMovements={onOpenMovements} />
      ) : (
        <Card style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 }}>
          <View style={{ flex: 1 }}>
            <Txt v="strong">
              {prefs.duration} min · {label(FOCI, prefs.focus)} · {label(INTENSITIES, prefs.intensity)}
            </Txt>
            <Txt v="small" muted numberOfLines={1}>
              {goalInfo({ options: prefs }).goalLabel} · {goalInfo({ options: prefs }).targetsText}
            </Txt>
            <Txt v="small" muted numberOfLines={1}>
              {label(LEVELS, prefs.level)} · {equipmentSummary(prefs.equipment, prefs.smallSpace)}
            </Txt>
          </View>
          <GhostButton label="Edit" icon="list" onPress={() => setEditing(true)} accessibilityLabel="Edit settings" />
        </Card>
      )}
      <GradientButton
        label={draft ? "Generate new" : preset.id === "custom" ? "Generate workout" : `Generate ${preset.label} workout`}
        icon="bolt"
        onPress={() => generate()}
        style={{ marginTop: 14 }}
      />

      {draft ? (
        <View style={{ marginTop: 26 }}>
          <Txt v="label" color={C.hotInk}>
            Fresh session · {draft.minutes} min
          </Txt>
          <Txt v="hero" style={{ fontSize: 42, lineHeight: 44 }}>
            {draft.title}
          </Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
            <MetaPill text={draft.subtitle} icon="bolt" />
            <MetaPill text={equipmentSummary(draft.options.equipment, draft.options.smallSpace)} icon="dumbbell" />
          </View>
          {draft.options.goal !== "fitness" || draft.options.targets.length ? <GoalPills options={draft.options} style={{ marginTop: 6 }} /> : null}
          <View style={{ flexDirection: "row", gap: 10, marginTop: 14, marginBottom: 14 }}>
            <GhostButton label="Shuffle all" icon="shuffle" onPress={() => generate()} style={{ flex: 1 }} />
            <GradientButton label="Save & start" icon="bookmark" small onPress={save} style={{ flex: 1 }} />
          </View>
          <Txt v="small" muted style={{ marginBottom: 12 }}>
            Tap the refresh icon on any block to reroll just that block. Warm-up and cooldown adapt to the new movements.
          </Txt>
          <KneeToggle
            on={state.kneeSubs}
            onChange={(v) => setState((s) => ({ ...s, kneeSubs: v }))}
            count={state.kneeSubs ? countKneeSwaps(draft.sections, { equipment: draft.options.equipment, custom: state.customMovements }) : null}
            style={{ marginBottom: 14 }}
          />
          <SectionList equipment={draft.options.equipment} sections={draft.sections} onRegenerate={(id) => setDraft(regenerateSection(draft, id, newSeed(), movementLibrary(state)))} />
          <GradientButton label="Save & start" icon="bookmark" onPress={save} style={{ marginTop: 4 }} />
        </View>
      ) : (
        <View style={{ alignItems: "center", paddingVertical: 28, gap: 6 }}>
          <Icon name="bolt" size={28} color={C.faint} />
          <Txt v="small" muted style={{ textAlign: "center" }}>
            Pick your settings and hit Generate.{"\n"}Everything is built on your phone, no internet needed.
          </Txt>
        </View>
      )}
    </ScrollView>
  );
}

function LibraryView({ onOpen, onBuild }) {
  const { state } = useStore();
  const { C } = useTheme();
  if (!state.library.length) {
    return (
      <View style={{ alignItems: "center", padding: 40, gap: 10 }}>
        <Icon name="bookmark" size={34} color={C.faint} />
        <Txt v="h3">No saved workouts yet</Txt>
        <Txt v="small" muted style={{ textAlign: "center" }}>
          Generate a session and tap Save & start. Your results live here.
        </Txt>
        <GradientButton label="Generate one" icon="bolt" small onPress={onBuild} style={{ marginTop: 8 }} />
      </View>
    );
  }
  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40, gap: 12 }}>
      {state.library.map((w) => {
        const wod = w.sections.find((s) => s.kind === "wod");
        const n = w.sections.filter((s) => w.done[s.id]).length;
        const complete = n === w.sections.length;
        const result = w.logs["wod:result"];
        return (
          <Pressable
            key={w.id}
            onPress={() => onOpen(w.id)}
            accessibilityRole="button"
            accessibilityLabel={`${w.title}, ${formatDate(w.createdAt)}`}
          >
            {({ pressed }) => (
              <Card style={{ opacity: pressed ? 0.85 : 1, borderColor: complete ? C.done : C.line }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <Txt v="label" color={C.hotInk}>
                    {formatDate(w.createdAt)}
                  </Txt>
                  {complete ? (
                    <Txt v="label" color={C.done}>
                      Completed
                    </Txt>
                  ) : null}
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 2 }}>
                  <View style={{ flex: 1 }}>
                    <Txt v="h2">{w.title}</Txt>
                    <Txt v="small" muted>
                      {w.subtitle}
                    </Txt>
                  </View>
                  {wod ? (
                    <Txt v="num" color={C.hotInk} style={{ fontSize: 24 }}>
                      {wod.format}
                    </Txt>
                  ) : null}
                  <Icon name="next" size={20} color={C.faint} />
                </View>
                <ProgressBar value={n / w.sections.length} height={5} style={{ marginTop: 12 }} />
                {result ? (
                  <Txt v="strong" style={{ marginTop: 8 }}>
                    Result: {result}
                  </Txt>
                ) : null}
              </Card>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function PlansView({ onOpenTrain }) {
  const { state, setState } = useStore();
  const { C } = useTheme();
  const prefs = state.genPrefs;
  const setPrefs = (patch) => setState((s) => ({ ...s, genPrefs: { ...s.genPrefs, ...patch } }));
  const [confirm, setConfirm] = useState(null);

  const create = () => {
    impact();
    const rec = {
      ...generatePlan({ weeks: prefs.planWeeks, options: { ...prefs, ...movementLibrary(state) }, seed: newSeed(), cardio: prefs.planCardio }),
      createdAt: Date.now(),
    };
    setState((s) => switchPlan({ ...s, plans: { ...s.plans, [rec.id]: rec } }, rec.id));
    onOpenTrain();
  };
  const use = (id) => {
    setState((s) => switchPlan(s, id));
    onOpenTrain();
  };
  const remove = (id) => {
    if (confirm !== id) {
      setConfirm(id);
      return;
    }
    setConfirm(null);
    setState((s) => {
      const plans = { ...s.plans };
      delete plans[id];
      const strip = (obj) => Object.fromEntries(Object.entries(obj).filter(([k]) => !k.startsWith(`${id}|`)));
      const positions = { ...s.positions };
      delete positions[id];
      const next = { ...s, plans, positions, done: strip(s.done), logs: strip(s.logs) };
      if (s.activePlan !== id) return next;
      const pos = positions[BASE_PLAN] || { week: 1, session: "S1" };
      return { ...next, activePlan: BASE_PLAN, week: pos.week, session: pos.session };
    });
  };

  const rows = [{ id: BASE_PLAN, name: "8-week plan v5.1", sub: "The original plan: 3 sessions + optional cardio" }].concat(
    Object.values(state.plans)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((p) => ({
        id: p.id,
        name: p.name,
        sub: `${formatDate(p.createdAt)} · ${p.options.duration} min · ${label(INTENSITIES, p.options.intensity)} · ${equipmentSummary(p.options.equipment, p.options.smallSpace)}`,
        options: p.options,
      })),
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
      <PresetStrip
        prefs={prefs}
        onPick={(id) => setState((s) => ({ ...s, genPrefs: applyPreset(s.genPrefs, id) }))}
        hint="The plan is built for this setup. Travelling? Pick Travel / Hotel for a bodyweight, small-space plan."
      />
      <Card>
        <Txt v="h2">Generate a multi-week plan</Txt>
        <Txt v="small" muted style={{ marginTop: 4 }}>
          Pick a goal and where to focus, then generate. Also uses your Build settings (focus, intensity, equipment, duration, level). Three sessions a week (lower, upper,{" "}
          {prefs.focus === "gymnastics" ? "gymnastics" : "full body"}) plus optional cardio. Lifts stay the same through a block and get
          heavier each week, with a deload week built in. It sits beside the base plan; switch plans on the Train tab.
        </Txt>
        <View style={{ marginTop: 16 }}>
          <GoalPicker prefs={prefs} setPrefs={setPrefs} />
        </View>
        <Txt v="label" muted style={{ marginTop: 18, marginBottom: 8 }}>
          Length
        </Txt>
        <Segmented
          options={PLAN_LENGTHS.map((n) => ({ id: n, label: `${n} weeks` }))}
          value={prefs.planWeeks}
          onChange={(v) => setPrefs({ planWeeks: v })}
        />
        <View style={{ flexDirection: "row", marginTop: 12 }}>
          <Chip
            label={prefs.planCardio ? "Cardio day included" : "No cardio day"}
            icon={prefs.planCardio ? "check" : "x"}
            selected={prefs.planCardio}
            onPress={() => setPrefs({ planCardio: !prefs.planCardio })}
          />
        </View>
        <GradientButton label="Generate plan" icon="layers" onPress={create} style={{ marginTop: 16 }} colors={C.cool} />
      </Card>

      <SectionTitle>Your plans</SectionTitle>
      <View style={{ gap: 10 }}>
        {rows.map((r) => {
          const active = state.activePlan === r.id;
          return (
            <Card key={r.id} style={{ borderColor: active ? C.coolInk : C.line }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  {active ? (
                    <Txt v="label" color={C.coolInk}>
                      Active
                    </Txt>
                  ) : null}
                  <Txt v="h3">{r.name}</Txt>
                  <Txt v="small" muted>
                    {r.sub}
                  </Txt>
                  <GoalPills options={r.options} style={{ marginTop: 8 }} />
                </View>
              </View>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
                <GhostButton label={active ? "Open" : "Use this plan"} icon="calendar" onPress={() => use(r.id)} style={{ flex: 1 }} />
                {r.id !== BASE_PLAN ? (
                  <GhostButton
                    label={confirm === r.id ? "Tap to confirm" : "Delete"}
                    icon="trash"
                    color={C.hotInk}
                    onPress={() => remove(r.id)}
                    style={{ flex: confirm === r.id ? 1 : 0 }}
                  />
                ) : null}
              </View>
            </Card>
          );
        })}
      </View>
    </ScrollView>
  );
}

export default function GenerateScreen({ onOpenTrain }) {
  const { state } = useStore();
  const [view, setView] = useState("build");
  const [openId, setOpenId] = useState(null);
  const [movesOpen, setMovesOpen] = useState(false);

  if (movesOpen) return <MovementsScreen onBack={() => setMovesOpen(false)} />;
  if (openId && state.library.find((w) => w.id === openId)) {
    return <WorkoutDetail id={openId} onBack={() => setOpenId(null)} onOpen={setOpenId} />;
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 18, paddingTop: 18 }}>
        <ScreenHeader
          kicker="On-device · works offline"
          title="Generate"
          right={<GhostButton label="Movements" icon="list" onPress={() => setMovesOpen(true)} style={{ marginBottom: 6 }} />}
        />
        <Segmented
          options={[
            { id: "build", label: "Build" },
            { id: "library", label: `Library${state.library.length ? ` · ${state.library.length}` : ""}` },
            { id: "plans", label: "Plans" },
          ]}
          value={view}
          onChange={setView}
        />
      </View>
      <View style={{ flex: 1 }}>
        {view === "build" ? <BuildView onSaved={setOpenId} onOpenMovements={() => setMovesOpen(true)} /> : null}
        {view === "library" ? <LibraryView onOpen={setOpenId} onBuild={() => setView("build")} /> : null}
        {view === "plans" ? <PlansView onOpenTrain={onOpenTrain} /> : null}
      </View>
    </View>
  );
}
