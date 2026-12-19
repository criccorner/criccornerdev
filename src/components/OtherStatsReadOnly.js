import React, { useEffect, useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { colors, spacing, typography, radius } from "../utils/theme";
import Card from "./Card";
import { CATEGORIES, FIELDS, withDerivedWinLoss } from "../otherstats/schema";
import { listPlayerOtherStats } from "../otherstats/store";

const show = (v) => (v === undefined || v === null || v === "" ? "-" : String(v));

// A player's Other Stats on his profile. Read-only: nothing here can be uploaded, changed or deleted; the player does that
// himself under My Stats > Other Stats.
export default function OtherStatsReadOnly({ playerId, name }) {
  const [rows, setRows] = useState(null); // null = loading
  const [error, setError] = useState("");
  const [cat, setCat] = useState("batting");
  const [picked, setPicked] = useState(null);

  useEffect(() => {
    let live = true;
    setRows(null); setError("");
    listPlayerOtherStats(playerId)
      .then((r) => { if (live) setRows(r); })
      .catch(() => { if (live) { setError("Couldn't load these stats. Check your internet connection."); setRows([]); } });
    return () => { live = false; };
  }, [playerId]);

  if (rows === null) return <Text style={typography.muted}>Loading…</Text>;
  if (error) return <Text style={{ color: colors.danger }}>{error}</Text>;
  if (!rows.length) {
    return <Card><Text style={typography.muted}>{name || "This player"} hasn't added any stats from other apps.</Text></Card>;
  }
  const ofCat = rows.filter((r) => r.category === cat);
  const shown0 = (picked && ofCat.find((r) => r.id === picked)) || ofCat[0] || null;
  const shown = shown0 ? { ...shown0, stats: withDerivedWinLoss(shown0.category, shown0.stats) } : null;
  return (
    <View>
      <Text style={[typography.muted, { marginBottom: spacing.sm }]}>Career numbers {name ? `${name} added` : "added"} from other apps. They are separate from the stats CricCorner works out from matches played here.</Text>
      <View style={styles.tabs}>
        {CATEGORIES.map((c) => (
          <Pressable key={c.key} onPress={() => { setCat(c.key); setPicked(null); }} style={[styles.tab, cat === c.key && styles.tabOn]}>
            <Text style={[styles.tabText, cat === c.key && { color: "#fff" }]}>{c.label}</Text>
          </Pressable>
        ))}
      </View>
      {!shown ? <Card><Text style={typography.muted}>No {cat} stats added.</Text></Card> : (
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
          {ofCat.length > 1 ? (
            <View style={[styles.tabs, { marginTop: spacing.md }]}>
              {ofCat.map((r) => (
                <Pressable key={r.id} onPress={() => setPicked(r.id)} style={[styles.tab, shown.id === r.id && styles.tabOn]}>
                  <Text style={[styles.tabText, shown.id === r.id && { color: "#fff" }]}>{r.source} · {String(r.created_at || "").slice(0, 10)}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", gap: spacing.sm, marginVertical: spacing.sm, flexWrap: "wrap" },
  tab: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  tabOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { fontWeight: "700", color: colors.text },
  career: { fontWeight: "800", fontSize: 16, color: colors.text, marginBottom: spacing.sm },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tile: { width: "31%", flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: "center" },
  tileValue: { fontSize: 20, fontWeight: "800", color: colors.primary },
  tileLabel: { color: colors.textMuted, fontSize: 12, marginTop: 2, textAlign: "center" },
});
