import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors, spacing, radius } from "../utils/theme";
import { dlsState, dlsEligible } from "../utils/dls";

// While the 2nd innings is in progress: the DLS par score right now, how far ahead or behind the batting side is,
// and the DLS target. The numbers follow the Duckworth-Lewis-Stern method (approximated, see utils/dls.js).
export default function DlsStrip({ match, compact }) {
  if (!match || match.status === "completed" || !match.innings1 || !match.innings2) return null;
  const d = dlsState(match);
  if (!d) return null;
  const ahead = d.ahead;
  const el = dlsEligible(match);
  const tone = ahead > 0 ? colors.success : ahead < 0 ? colors.danger || "#b3261e" : colors.text;
  const need = d.need > 0 ? `need ${d.need} from ${d.ballsLeft}b` : "target reached";
  return (
    <View style={styles.box}>
      <Text style={styles.line} numberOfLines={1} adjustsFontSizeToFit>
        <Text style={styles.title}> DLS </Text>
        {"  "}Par <Text style={styles.bold}>{d.par}</Text>
        {"  ·  "}
        <Text style={[styles.bold, { color: tone }]}>{ahead === 0 ? "level" : ahead > 0 ? `${ahead} ahead` : `${-ahead} behind`}</Text>
      </Text>
      <Text style={styles.sub} numberOfLines={1} adjustsFontSizeToFit>
        {d.revised ? `Target ${d.target} (${d.overs2} ov)` : `Target ${d.target}`}
        {compact ? "" : ` · ${need}`}
        {!el.ok ? ` · result only after ${el.need} ov` : ""}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: "#ffffff", borderColor: colors.primary + "55", borderWidth: 1, borderRadius: radius.md, paddingVertical: 6, paddingHorizontal: spacing.sm, marginTop: spacing.xs },
  title: { backgroundColor: colors.primary, color: "#fff", fontWeight: "800", fontSize: 11 },
  line: { color: colors.text, fontSize: 13 },
  sub: { color: colors.textMuted, fontSize: 11, marginTop: 1 },
  bold: { fontWeight: "800" },
});
