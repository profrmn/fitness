import React from "react";
import { ScrollView, View } from "react-native";
import { RULES, SCALING } from "../data/info";
import { useStore } from "../state/store";
import { useTheme } from "../theme";
import Txt from "../components/Txt";
import { Card, ScreenHeader, Segmented, SectionTitle } from "../components/ui";

export default function RulesScreen() {
  const { state, setState } = useStore();
  const { C } = useTheme();

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
      <ScreenHeader kicker="How to progress" title="Rules" />

      <Card style={{ gap: 14 }}>
        {RULES.map((r, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 14 }}>
            <Txt v="num" color={C.hotInk} style={{ width: 28, fontSize: 26 }}>
              {String(i + 1).padStart(2, "0")}
            </Txt>
            <Txt style={{ flex: 1 }}>{r}</Txt>
          </View>
        ))}
      </Card>

      <SectionTitle>Scaling reference</SectionTitle>
      <Txt v="small" muted style={{ marginBottom: 10 }}>
        Reference loads are typical (men/women). Pick a weight you can move well while breathing hard. Form breakdown means scale.
      </Txt>
      <Card style={{ paddingVertical: 4 }}>
        {SCALING.map(([m, rx, sc], i) => (
          <View key={i} style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
              <Txt v="h3" style={{ flex: 1 }}>
                {m}
              </Txt>
              <Txt v="strong" color={C.coolInk}>
                {rx}
              </Txt>
            </View>
            <Txt v="small" muted style={{ marginTop: 2 }}>
              Scale: {sc}
            </Txt>
          </View>
        ))}
      </Card>

      <SectionTitle>Appearance</SectionTitle>
      <Segmented
        options={[
          { id: "dark", label: "Dark" },
          { id: "light", label: "Light" },
          { id: "system", label: "System" },
        ]}
        value={state.themePref}
        onChange={(v) => setState((s) => ({ ...s, themePref: v }))}
      />

      <Txt v="small" muted style={{ marginTop: 22, textAlign: "center" }}>
        All data stays on this phone.
        {state.migratedFrom ? " Your v5.1 ticks, logs and check-ins were imported." : ""}
      </Txt>
    </ScrollView>
  );
}
