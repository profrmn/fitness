import { Platform } from "react-native";
import * as Haptics from "expo-haptics";

const native = Platform.OS === "ios" || Platform.OS === "android";

export function tap() {
  if (native) Haptics.selectionAsync().catch(() => {});
}

export function success() {
  if (native) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function impact() {
  if (native) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

export function warn() {
  if (native) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
}
