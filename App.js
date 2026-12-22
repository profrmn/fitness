import React, { useEffect, useRef, useState } from "react";
import { Animated, KeyboardAvoidingView, Platform, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
import { BarlowCondensed_700Bold } from "@expo-google-fonts/barlow-condensed/700Bold";
import { BarlowCondensed_700Bold_Italic } from "@expo-google-fonts/barlow-condensed/700Bold_Italic";
import { BarlowCondensed_800ExtraBold } from "@expo-google-fonts/barlow-condensed/800ExtraBold";
import { BarlowCondensed_800ExtraBold_Italic } from "@expo-google-fonts/barlow-condensed/800ExtraBold_Italic";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { StoreProvider, useStore } from "./src/state/store";
import { ThemeProvider, useTheme } from "./src/theme";
import TabBar from "./src/components/TabBar";
import TrainScreen from "./src/screens/TrainScreen";
import GenerateScreen from "./src/screens/GenerateScreen";
import CheckinScreen from "./src/screens/CheckinScreen";
import RulesScreen from "./src/screens/RulesScreen";

const TABS = [
  { id: "train", label: "Train", icon: "dumbbell" },
  { id: "generate", label: "Generate", icon: "bolt" },
  { id: "checkin", label: "Check-in", icon: "pulse" },
  { id: "rules", label: "Rules", icon: "book" },
];

function Shell() {
  const { C, scheme } = useTheme();
  const { ready } = useStore();
  const [tab, setTab] = useState("train");
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [tab, fade]);

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Animated.View
          style={{
            flex: 1,
            opacity: fade,
            transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
          }}
        >
          {!ready ? null : tab === "train" ? (
            <TrainScreen />
          ) : tab === "generate" ? (
            <GenerateScreen onOpenTrain={() => setTab("train")} />
          ) : tab === "checkin" ? (
            <CheckinScreen />
          ) : (
            <RulesScreen />
          )}
        </Animated.View>
        <TabBar tabs={TABS} active={tab} onChange={setTab} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Themed() {
  const { state } = useStore();
  return (
    <ThemeProvider pref={state.themePref}>
      <Shell />
    </ThemeProvider>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    BarlowCondensed_700Bold,
    BarlowCondensed_700Bold_Italic,
    BarlowCondensed_800ExtraBold,
    BarlowCondensed_800ExtraBold_Italic,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: "#0A0B0E" }} />;

  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Themed />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
