import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useStore } from "../state/store";
import { useTheme } from "../theme";
import Txt from "../components/Txt";
import { ProgressRing } from "../components/Progress";
import { Card, Field, GlowCard, ScreenHeader, SectionTitle } from "../components/ui";
import { useActivePlan } from "./TrainScreen";
import { tap } from "../utils/haptics";

const num = (v) => {
  const n = parseFloat(String(v || "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

export function readiness(energy, sleep, sore) {
  const parts = [];
  if (energy !== null) parts.push((energy - 1) / 4);
  if (sleep !== null) parts.push(Math.max(0, Math.min(1, (sleep - 4) / 4)));
  if (sore !== null) parts.push((5 - sore) / 4);
  if (!parts.length) return null;
  return Math.round((100 * parts.reduce((a, b) => a + b, 0)) / parts.length);
}

function Rating({ label, value, onChange, low, high, invert }) {
  const { C } = useTheme();
  return (
    <View style={{ marginTop: 16 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
        <Txt v="label" muted>
          {label}
        </Txt>
        <Txt v="small" muted>
          {low} → {high}
        </Txt>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[1, 2, 3, 4, 5].map((n) => {
          const sel = String(n) === String(value);
          const good = invert ? 6 - n : n;
          const color = good >= 4 ? C.done : good === 3 ? C.coolInk : C.hotInk;
          return (
            <Pressable
              key={n}
              onPress={() => {
                tap();
                onChange(sel ? "" : String(n));
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: sel }}
              accessibilityLabel={`${label} ${n} of 5`}
              style={{
                flex: 1,
                height: 54,
                borderRadius: 16,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: sel ? color : C.surface2,
                borderWidth: 1.5,
                borderColor: sel ? color : C.line,
              }}
            >
              <Txt v="num" color={sel ? (C.dark ? C.bg : "#fff") : C.ink} style={{ fontSize: 24 }}>
                {n}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function TrendBars({ weeks, values, selected, color, unit }) {
  const { C } = useTheme();
  const nums = values.filter((v) => v !== null);
  const lo = nums.length ? Math.min(...nums) : 0;
  const hi = nums.length ? Math.max(...nums) : 1;
  const span = hi - lo || 1;
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6, height: 132, marginTop: 8 }}>
      {weeks.map((w, i) => {
        const v = values[i];
        const h = v === null ? 6 : 24 + ((v - lo) / span) * 60;
        const sel = w === selected;
        return (
          <View key={w} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 4 }}>
            <Txt v="small" color={sel ? C.ink : C.faint} style={{ fontSize: 11 }} numberOfLines={1}>
              {v === null ? "" : `${v}${unit || ""}`}
            </Txt>
            <View
              style={{
                width: "100%",
                height: h,
                borderRadius: 8,
                backgroundColor: v === null ? C.surface2 : color,
                opacity: sel || v === null ? 1 : 0.55,
              }}
            />
            <Txt v="label" color={sel ? C.ink : C.faint} style={{ fontSize: 10 }}>
              W{w}
            </Txt>
          </View>
        );
      })}
    </View>
  );
}

export default function CheckinScreen() {
  const { state, setState } = useStore();
  const { C } = useTheme();
  const { plan } = useActivePlan();
  const weeks = plan.weeks.map((x) => x.week);
  const w = Math.min(state.week, weeks.length);
  const val = (wk, f) => state.checkin[`w${wk}:${f}`] || "";
  const put = (f, v) => setState((s) => ({ ...s, checkin: { ...s.checkin, [`w${w}:${f}`]: v } }));
  const score = readiness(num(val(w, "energy")), num(val(w, "sleep")), num(val(w, "sore")));
  const advice =
    score === null
      ? "Rate energy, sleep and soreness to see this week's readiness."
      : score >= 75
        ? "Green light. Train as planned and chase the numbers."
        : score >= 50
          ? "Train, but keep MetCons at Moderate and stop sets a rep early."
          : "Go Easy this week, or swap MetCons for 20 min of zone 2.";
  const block = plan.blocks[(plan.weeks[w - 1] || {}).block] || {};

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <ScreenHeader kicker={`Week ${w}${block.n ? ` · ${block.n}` : ""}`} title="Check-in" />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 14 }}>
        {weeks.map((wk) => {
          const sel = wk === w;
          const filled = ["bw", "energy", "sleep", "sore"].some((f) => val(wk, f));
          return (
            <Pressable
              key={wk}
              onPress={() => {
                tap();
                setState((s) => ({ ...s, week: wk }));
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: sel }}
              accessibilityLabel={`Week ${wk}`}
              style={{
                minWidth: 52,
                height: 44,
                paddingHorizontal: 12,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: sel ? C.ink : C.surface,
                borderWidth: 1.5,
                borderColor: sel ? C.ink : filled ? C.done : C.line,
              }}
            >
              <Txt v="num" color={sel ? C.bg : C.ink} style={{ fontSize: 20 }}>
                W{wk}
              </Txt>
            </Pressable>
          );
        })}
      </ScrollView>

      <GlowCard colors={C.cool}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <ProgressRing
            value={(score || 0) / 100}
            size={100}
            stroke={11}
            colors={score !== null && score < 50 ? C.hot : [C.done, C.cool[1]]}
          >
            <Txt v="num" style={{ fontSize: 32 }}>
              {score === null ? "–" : score}
            </Txt>
          </ProgressRing>
          <View style={{ flex: 1 }}>
            <Txt v="label" color={C.coolInk}>
              Readiness
            </Txt>
            <Txt v="strong" style={{ marginTop: 4 }}>
              {advice}
            </Txt>
          </View>
        </View>
      </GlowCard>

      <Card style={{ marginTop: 14 }}>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Field
            label="Bodyweight (kg)"
            value={val(w, "bw")}
            onChangeText={(v) => put("bw", v)}
            keyboardType="decimal-pad"
            placeholder="–"
            big
          />
          <Field
            label="Avg sleep (h)"
            value={val(w, "sleep")}
            onChangeText={(v) => put("sleep", v)}
            keyboardType="decimal-pad"
            placeholder="–"
            big
          />
        </View>
        <Rating label="Energy" value={val(w, "energy")} onChange={(v) => put("energy", v)} low="Drained" high="Flying" />
        <Rating label="Soreness" value={val(w, "sore")} onChange={(v) => put("sore", v)} low="Fresh" high="Wrecked" invert />
        <Field
          label="Notes: what felt good, what to change"
          value={val(w, "notes")}
          onChangeText={(v) => put("notes", v)}
          multiline
          style={{ marginTop: 16 }}
          placeholder="Squats felt strong, left shoulder tight on presses…"
        />
      </Card>

      <SectionTitle>Trends</SectionTitle>
      <Card>
        <Txt v="h3">Bodyweight</Txt>
        <TrendBars weeks={weeks} values={weeks.map((wk) => num(val(wk, "bw")))} selected={w} color={C.coolInk} />
        <Txt v="h3" style={{ marginTop: 18 }}>
          Readiness
        </Txt>
        <TrendBars
          weeks={weeks}
          values={weeks.map((wk) => readiness(num(val(wk, "energy")), num(val(wk, "sleep")), num(val(wk, "sore"))))}
          selected={w}
          color={C.done}
        />
      </Card>
    </ScrollView>
  );
}
