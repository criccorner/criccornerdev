import { Alert } from "react-native";
import { REASONS, reportContent } from "../chat/moderation";

// Ask for a reason (a simple list), then send the report. Works for chat people and marketplace listings.
export function askToReport(info, then) {
  const send = async (reason) => {
    try {
      await reportContent({ ...info, reason });
      Alert.alert("Thank you", "We've received your report and will review it.");
      if (then) then();
    } catch (e) {
      Alert.alert("Couldn't send the report", "Please check your connection and try again.");
    }
  };
  Alert.alert("Report", "What is wrong?", [
    ...REASONS.slice(0, 3).map((r) => ({ text: r, onPress: () => send(r) })),
    { text: "More…", onPress: () => Alert.alert("Report", "What is wrong?", [...REASONS.slice(3).map((r) => ({ text: r, onPress: () => send(r) })), { text: "Cancel", style: "cancel" }]) },
    { text: "Cancel", style: "cancel" },
  ]);
}
