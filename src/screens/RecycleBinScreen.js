import React, { useCallback, useState } from "react";
import { View, Text, FlatList, Pressable, Alert, Linking, StyleSheet } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useAllState, useAppDispatch } from "../context/AppContext";
import { useAuth } from "../auth/AuthContext";
import { colors, spacing, typography, radius } from "../utils/theme";
import ShowMore, { usePaged } from "../components/ShowMore";
import { listMyDeleted, recordTitle, KEEP_DAYS, KIND_ICON, KIND_LABEL } from "../recycle/store";
import { restoreProblem } from "../recycle/restore";
import { SUPPORT_EMAIL } from "../legal/config";

// Profile > Recycle Bin (30 days): what you deleted in the last 30 days (players, teams, tournaments, matches), each with a
// Restore button. After 30 days a record leaves this list; CricCorner Support can still bring it back.
export default function RecycleBinScreen({ navigation }) {
  const all = useAllState();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const [rows, setRows] = useState(null); // null = loading
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    listMyDeleted({ uid: user && user.id })
      .then(setRows)
      .catch(() => { setError("Couldn't load the Recycle Bin. Check your internet connection."); setRows((r) => r || []); });
  }, [user && user.id]);
  useFocusEffect(load);

  const list = (rows || []).filter((r) => !(all[r.kind] || []).some((x) => x.id === r.data.id)); // already back: not listed
  const { rows: page, hasMore, more, left } = usePaged(list, "bin");

  const restore = (r) => {
    const problem = restoreProblem(r.kind, r.data, all);
    if (problem) { Alert.alert("Can't restore this yet", problem); return; }
    const title = recordTitle(r.kind, r.data, all.teams);
    Alert.alert(`Restore this ${KIND_LABEL[r.kind].toLowerCase()}?`, title, [
      { text: "Cancel", style: "cancel" },
      { text: "Restore", onPress: () => {
        dispatch({ type: "RESTORE_ITEM", payload: { kind: r.kind, item: r.data } });
        setRows((cur) => (cur || []).filter((x) => !(x.kind === r.kind && x.id === r.id)));
        Alert.alert("Restored", `${title} is back.`);
      } },
    ]);
  };

  const daysLeft = (iso) => Math.max(0, KEEP_DAYS - Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));
  return (
    <View style={styles.container}>
      <FlatList
        data={page}
        keyExtractor={(r) => r.kind + r.id}
        contentContainerStyle={{ padding: spacing.md }}
        ListHeaderComponent={
          <View>
            <Text style={typography.h2}>Recycle Bin (30 days)</Text>
            <Text style={[typography.muted, { marginBottom: spacing.md }]}>
              Players, teams, tournaments and matches you deleted in the last {KEEP_DAYS} days. After that they leave this list. To bring back something deleted more than {KEEP_DAYS} days ago, contact CricCorner Support.
            </Text>
            {error ? <Text style={{ color: colors.danger, marginBottom: spacing.sm }}>{error}</Text> : null}
            {rows === null ? <Text style={typography.muted}>Loading…</Text> : null}
            {list.length ? (
              <View style={[styles.tr, styles.th]}>
                <Text style={[styles.thText, { flex: 1 }]}>NAME</Text>
                <Text style={[styles.thText, { width: 92, textAlign: "center" }]}> </Text>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={rows !== null ? <Text style={[typography.muted, { textAlign: "center", marginTop: spacing.xl }]}>Nothing deleted in the last {KEEP_DAYS} days.</Text> : null}
        ListFooterComponent={
          <View>
            <ShowMore hasMore={hasMore} left={left} onPress={more} />
            <Pressable onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Please restore a deleted record")}`).catch(() => {})} style={{ marginTop: spacing.lg, alignItems: "center" }}>
              <Text style={{ color: colors.primary, fontWeight: "700", textDecorationLine: "underline" }}>Deleted more than {KEEP_DAYS} days ago? Contact {SUPPORT_EMAIL}</Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.tr}>
            <View style={{ flex: 1, paddingRight: spacing.sm }}>
              <Text style={styles.name} numberOfLines={2}>{KIND_ICON[item.kind]} {recordTitle(item.kind, item.data, all.teams)}</Text>
              <Text style={typography.muted}>{KIND_LABEL[item.kind]} · deleted {String(item.updated_at || "").slice(0, 10)} · {daysLeft(item.updated_at)} days left</Text>
            </View>
            <Pressable onPress={() => restore(item)} style={styles.btn} accessibilityRole="button"><Text style={styles.btnText}>Restore</Text></Pressable>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  tr: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm },
  th: { backgroundColor: "transparent", paddingVertical: 4 },
  thText: { color: colors.textMuted, fontWeight: "800", fontSize: 12 },
  name: { fontWeight: "800", color: colors.text, fontSize: 15 },
  btn: { backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, minWidth: 84, alignItems: "center" },
  btnText: { color: "#fff", fontWeight: "800" },
});
