import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { colors, spacing, typography, radius } from "../utils/theme";
import { BALL_TYPES, PITCH_TYPES } from "../utils/matchConditions";

// Ball type (always one chosen) and pitch type (optional, tap again to clear).
export default function MatchConditionFields({ ballType, onBall, pitchType, onPitch }) {
  return (
    <View style={{ marginBottom: spacing.sm }}>
      <Text style={typography.label}>BALL TYPE</Text>
      <View style={styles.row}>
        {BALL_TYPES.map((b) => (
          <Pressable key={b.key} onPress={() => onBall(b.key)} style={[styles.chip, ballType === b.key && styles.on]}>
            <Text style={[styles.text, ballType === b.key && { color: "#fff" }]}>{b.label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={[typography.label, { marginTop: spacing.md }]}>PITCH TYPE (OPTIONAL)</Text>
      <View style={styles.row}>
        {PITCH_TYPES.map((p) => (
          <Pressable key={p.key} onPress={() => onPitch(pitchType === p.key ? null : p.key)} style={[styles.chip, pitchType === p.key && styles.on]}>
            <Text style={[styles.text, pitchType === p.key && { color: "#fff" }]}>{p.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.xs },
  chip: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  on: { backgroundColor: colors.primary, borderColor: colors.primary },
  text: { color: colors.text, fontWeight: "600" },
});
