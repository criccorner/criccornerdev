import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, Pressable, Alert, StyleSheet } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { colors, spacing, typography, radius } from "../../utils/theme";
import Card from "../../components/Card";
import Button from "../../components/Button";
import ShowMore, { usePaged } from "../../components/ShowMore";
import { CATEGORIES, FIELDS, withDerivedWinLoss } from "../../otherstats/schema";
import { listOtherStats, deleteOtherStats } from "../../otherstats/store";

const show = (v) => (v === undefined || v === null || v === "" ? "-" : String(v));

export default function OtherStatsScreen({ navigation }) {
  const [rows, setRows] = useState(null); // null = loading
  const [error, setError] = useState("");
  const [cat, setCat] = useState("batting");
  const [picked, setPicked] = useState(null); // an upload the person tapped; otherwise the newest of this kind

  const load = useCallback(() => {
    setError("");
    listOtherStats().then(setRows).catch(() => { setError("Couldn't load your uploads. Check your internet connection."); setRows((r) => r || []); });
  }, []);
  useFocusEffect(load);

  const ofCat = (rows || []).filter((r) => r.category === cat);
  const shown0 = (picked && ofCat.find((r) => r.id === picked)) || ofCat[0] || null;
  const shown = shown0 ? { ...shown0, stats: withDerivedWinLoss(shown0.category, shown0.stats) } : null; // Won / Lost from the percentages if missing
  const { rows: page, hasMore, more, left } = usePaged(rows || [], "all");

  const remove = (r) =>
    Alert.alert("Delete this upload?", `${r.source} · ${labelOf(r.category)}. The stats you added from it will be removed.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => {
        try { await deleteOtherStats(r.id); setRows((cur) => (cur || []).filter((x) => x.id !== r.id)); if (picked === r.id) setPicked(null); }
        catch (e) { Alert.alert("Couldn't delete", "Check your internet connection and try again."); }
      } },
    ]);

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md }}>
      <Text style={typography.h2}>Other Stats</Text>
      <Text style={[typography.muted, { marginBottom: spacing.md }]}>
        Career numbers from other apps, shown separately from the stats CricCorner works out from your matches here. Only the numbers are saved, never the screenshot or file.
      </Text>
      <Button title="＋ Upload stats" onPress={() => navigation.navigate("UploadOtherStats")} />

      <View style={styles.tabs}>
        {CATEGORIES.map((c) => (
          <Pressable key={c.key} onPress={() => { setCat(c.key); setPicked(null); }} style={[styles.tab, cat === c.key && styles.tabOn]}>
            <Text style={[styles.tabText, cat === c.key && { color: "#fff" }]}>{c.label}</Text>
          </Pressable>
        ))}
      </View>

      {error ? <Text style={{ color: colors.danger, marginBottom: spacing.sm }}>{error}</Text> : null}
      {rows === null ? <Text style={typography.muted}>Loading…</Text> : null}
      {rows !== null && !shown ? (
        <Card><Text style={typography.muted}>No {cat} stats uploaded yet. Tap “Upload stats” to add them from a screenshot or a CSV file.</Text></Card>
      ) : null}
      {shown ? (
        <>
          <Text style={styles.career}>Career stats · {shown.source}</Text>
          <View style={styles.grid}>
            {FIELDS[cat].filter((f) => shown.stats && shown.stats[f.key] !== undefined && shown.stats[f.key] !== "").map((f) => (
              <View key={f.key} style={styles.tile}>
                <Text style={styles.tileValue}>{show(shown.stats[f.key])}{f.key.endsWith("Pct") ? "%" : ""}</Text>
                <Text style={styles.tileLabel}>{f.label}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}

      <Text style={[typography.label, { marginTop: spacing.lg, marginBottom: spacing.sm }]}>YOUR UPLOADS</Text>
      {rows && rows.length === 0 ? <Text style={typography.muted}>Nothing uploaded yet.</Text> : null}
      {page.map((r) => (
        <View key={r.id} style={[styles.row, shown && shown.id === r.id && styles.rowOn]}>
          <Pressable style={{ flex: 1 }} onPress={() => { setCat(r.category); setPicked(r.id); }}>
            <Text style={{ fontWeight: "700", color: colors.text }}>{r.source}</Text>
            <Text style={typography.muted}>{labelOf(r.category)} · {r.kind === "csv" ? "CSV" : r.kind === "manual" ? "typed in" : "screenshot"} · {String(r.created_at || "").slice(0, 10)}</Text>
          </Pressable>
          <Pressable onPress={() => remove(r)} hitSlop={10} accessibilityLabel="Delete this upload"><Text style={{ color: colors.danger, fontWeight: "800", fontSize: 18 }}>🗑</Text></Pressable>
        </View>
      ))}
      <ShowMore hasMore={hasMore} left={left} onPress={more} />
    </ScrollView>
  );
}

const labelOf = (k) => (CATEGORIES.find((c) => c.key === k) || {}).label || k;

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", gap: spacing.sm, marginVertical: spacing.md, flexWrap: "wrap" },
  tab: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  tabOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { fontWeight: "700", color: colors.text },
  career: { fontWeight: "800", fontSize: 16, color: colors.text, marginBottom: spacing.sm },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tile: { width: "31%", flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: "center" },
  tileValue: { fontSize: 20, fontWeight: "800", color: colors.primary },
  tileLabel: { color: colors.textMuted, fontSize: 12, marginTop: 2, textAlign: "center" },
  row: { flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
  rowOn: { backgroundColor: colors.primary + "12" },
});
