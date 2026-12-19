import { Alert } from "react-native";
import { deleteWarning } from "./deleteWarning";

// Asks before a match is deleted. A completed match gets a second, "last check" box.
export function confirmDeleteMatch(match, teams, onDelete) {
  const w = deleteWarning(match, teams);
  Alert.alert(w.title, w.message, [
    { text: "Cancel", style: "cancel" },
    {
      text: "Delete",
      style: "destructive",
      onPress: () => {
        if (!w.strong) { onDelete(); return; }
        Alert.alert(w.confirmTitle, w.confirmMessage, [
          { text: "Cancel", style: "cancel" },
          { text: w.confirmButton, style: "destructive", onPress: onDelete },
        ]);
      },
    },
  ]);
}
