import React, { useMemo } from "react";
import { Pressable, ScrollView, View } from "react-native";
import basePlan from "../data/plan.json";
import { useStore } from "../state/store";
import { BASE_PLAN, progressKey, switchPlan } from "../state/migrate";
import { useTheme } from "../theme";
import Txt from "../components/Txt";
import Icon from "../components/Icon";
import SectionList from "../components/SectionList";
import { ProgressBar, ProgressRing } from "../components/Progress";
import { Chip, GlowCard, ScreenHeader, SectionTitle } from "../components/ui";
import { GoalPills } from "../components/Goals";
import { KneeToggle } from "../components/Knee";
import { countKneeSwaps } from "../generator/knee";
import { tap } from "../utils/haptics";

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export function useActivePlan() {
  const { state } = useStore();
  const rec = state.activePlan !== BASE_PLAN ? state.plans[state.activePlan] : null;
  return rec
    ? { id: rec.id, name: rec.name, plan: rec.plan, options: rec.options || null }
    : { id: BASE_PLAN, name: "8-week plan v5.1", plan: basePlan, options: null };
}

export default function TrainScreen() {
  const { state, setState } = useStore();
  const { C } = useTheme();
  const { id: planId, name: planName, plan, options } = useActivePlan();
  const mains = plan.mainSessions || ["S1", "S2", "S3"];
  const sessionKeys = Object.keys(plan.sessionNames);
  const week = clamp(state.week, 1, plan.weeks.length);
  const session = sessionKeys.includes(state.session) ? state.session : sessionKeys[0];
  const wk = plan.weeks.find((x) => x.week === week) || plan.weeks[0];
  const secs = wk.sessions[session] || [];
  const block = plan.blocks[wk.block] || { n: "", d: "" };
  const kneeGear = options ? options.equipment : null;
  const key = (w, s, id) => progressKey(planId, w, s, id);

  const set = (patch) => setState((s) => ({ ...s, ...patch }));
  const toggle = (id) =>
    setState((s) => {
      const k = key(week, session, id);
      const done = { ...s.done };
      if (done[k]) delete done[k];
      else done[k] = true;
      return { ...s, done };
    });
  const setLog = (id, field, v) => setState((s) => ({ ...s, logs: { ...s.logs, [`${key(week, session, id)}:${field}`]: v } }));
  const getLog = (id, field) => state.logs[`${key(week, session, id)}:${field}`];

  const sessionProgress = (w, s) => {
    const ww = plan.weeks.find((x) => x.week === w);
    const list = (ww && ww.sessions[s]) || [];
    return { n: list.filter((sec) => state.done[key(w, s, sec.id)]).length, t: list.length };
  };
  const weekProgress = (w) =>
    mains.reduce(
      (acc, s) => {
        const p = sessionProgress(w, s);
        return { n: acc.n + p.n, t: acc.t + p.t };
      },
      { n: 0, t: 0 },
    );

  const total = useMemo(() => {
    let n = 0;
    let t = 0;
    plan.weeks.forEach((w) => {
      const p = weekProgress(w.week);
      n += p.n;
      t += p.t;
    });
    return { n, t };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.done, plan, planId]);

  const wp = weekProgress(week);
  const sp = sessionProgress(week, session);
  const nextUp = mains.find((s) => {
    const p = sessionProgress(week, s);
    return p.n < p.t;
  });
  const pct = total.t ? total.n / total.t : 0;
  const plans = Object.values(state.plans);

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <ScreenHeader kicker={planName} title="Train" />
      <GoalPills options={options} style={{ marginTop: -6, marginBottom: 14 }} />

      {plans.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 14 }}>
          <Chip label="Base plan" icon="layers" selected={planId === BASE_PLAN} onPress={() => setState((s) => switchPlan(s, BASE_PLAN))} />
          {plans.map((p) => (
            <Chip key={p.id} label={p.name} icon="bolt" selected={planId === p.id} onPress={() => setState((s) => switchPlan(s, p.id))} />
          ))}
        </ScrollView>
      ) : null}

      <GlowCard colors={C.cool}>
        <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
          <ProgressRing value={pct} size={108} stroke={11} colors={[C.done, C.cool[1]]}>
            <Txt v="num" style={{ fontSize: 30 }}>
              {Math.round(pct * 100)}%
            </Txt>
            <Txt v="label" muted style={{ fontSize: 10 }}>
              Plan
            </Txt>
          </ProgressRing>
          <View style={{ flex: 1 }}>
            <Txt v="label" color={C.coolInk}>
              Week {week} of {plan.weeks.length}
            </Txt>
            <Txt v="h2" numberOfLines={1}>
              {block.n}
            </Txt>
            <ProgressBar value={wp.t ? wp.n / wp.t : 0} style={{ marginTop: 8 }} colors={[C.done, C.cool[1]]} />
            <Txt v="small" muted style={{ marginTop: 6 }}>
              {wp.n}/{wp.t} blocks this week · {total.n}/{total.t} total
            </Txt>
          </View>
        </View>
        {block.d ? (
          <Txt v="small" muted style={{ marginTop: 12 }}>
            {block.d}
          </Txt>
        ) : null}
        {nextUp ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 }}>
            <Icon name="flame" size={16} color={C.hotInk} />
            <Txt v="small" color={C.hotInk}>
              Up next: {plan.sessionNames[nextUp]}
            </Txt>
          </View>
        ) : null}
      </GlowCard>

      <SectionTitle>Week</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {plan.weeks.map((x) => {
          const sel = x.week === week;
          const p = weekProgress(x.week);
          const complete = p.t > 0 && p.n === p.t;
          return (
            <Pressable
              key={x.week}
              onPress={() => {
                tap();
                set({ week: x.week });
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: sel }}
              accessibilityLabel={`Week ${x.week}${complete ? ", complete" : ""}`}
              style={{
                width: 62,
                paddingVertical: 10,
                borderRadius: 18,
                alignItems: "center",
                backgroundColor: sel ? C.ink : C.surface,
                borderWidth: 1.5,
                borderColor: complete ? C.done : sel ? C.ink : C.line,
                gap: 6,
              }}
            >
              <Txt v="label" color={sel ? C.bg : C.muted} style={{ fontSize: 10 }}>
                Wk
              </Txt>
              <Txt v="num" color={sel ? C.bg : C.ink} style={{ fontSize: 26, lineHeight: 28 }}>
                {complete ? "✓" : x.week}
              </Txt>
              <ProgressBar value={p.t ? p.n / p.t : 0} height={4} style={{ width: 36 }} track={sel ? C.faint : C.surface2} />
            </Pressable>
          );
        })}
      </ScrollView>

      <SectionTitle>Session</SectionTitle>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {sessionKeys.map((s) => {
          const sel = s === session;
          const p = sessionProgress(week, s);
          const optional = !mains.includes(s);
          return (
            <Pressable
              key={s}
              onPress={() => {
                tap();
                set({ session: s });
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: sel }}
              accessibilityLabel={`${plan.sessionNames[s]}, ${p.n} of ${p.t} done`}
              style={{
                flexGrow: 1,
                flexBasis: "45%",
                padding: 12,
                borderRadius: 18,
                backgroundColor: sel ? C.ink : C.surface,
                borderWidth: 1.5,
                borderColor: sel ? C.ink : p.n === p.t && p.t ? C.done : C.line,
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Txt v="label" color={sel ? C.bg : optional ? C.coolInk : C.hotInk} style={{ fontSize: 11 }}>
                  {optional ? "Optional" : s}
                </Txt>
                <Txt v="small" color={sel ? C.bg : C.muted} style={{ fontSize: 13 }}>
                  {p.n}/{p.t}
                </Txt>
              </View>
              <Txt v="h3" color={sel ? C.bg : C.ink} numberOfLines={1} style={{ marginTop: 2 }}>
                {plan.sessionNames[s].replace(/^S\d\s*·?\s*/, "")}
              </Txt>
              <ProgressBar value={p.t ? p.n / p.t : 0} height={4} style={{ marginTop: 8 }} track={sel ? C.faint : C.surface2} />
            </Pressable>
          );
        })}
      </View>

      <View style={{ height: 16 }} />
      <KneeToggle
        on={state.kneeSubs}
        onChange={(v) => setState((s) => ({ ...s, kneeSubs: v }))}
        count={state.kneeSubs ? countKneeSwaps(secs, { equipment: kneeGear, custom: state.customMovements }) : null}
        style={{ marginBottom: 14 }}
      />
      <SectionList
        equipment={kneeGear}
        sections={secs}
        isDone={(id) => !!state.done[key(week, session, id)]}
        onToggle={toggle}
        getLog={getLog}
        setLog={setLog}
      />

      {sp.t > 0 && sp.n === sp.t ? (
        <GlowCard colors={[C.done, C.cool[1]]} innerStyle={{ alignItems: "center", paddingVertical: 22 }}>
          <Icon name="flame" size={30} color={C.hotInk} />
          <Txt v="h1" style={{ marginTop: 6 }}>
            Session complete
          </Txt>
          <Txt v="small" muted>
            Logged and locked in. Recover well.
          </Txt>
        </GlowCard>
      ) : null}
    </ScrollView>
  );
}
