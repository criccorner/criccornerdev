import React, { useCallback, useState } from "react";
import PagedFlatList from "../../components/PagedFlatList";
import { View, Text, FlatList, Pressable, Alert, StyleSheet } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import AdminGuard from "./AdminGuard";
import Card from "../../components/Card";
import { colors, spacing, typography } from "../../utils/theme";
import { fetchReports, setReportStatus } from "../../chat/moderation";

// Reports from users (chat people and marketplace listings). Handle each one, then mark it handled.
export default function AdminReportsScreen() {
  const [tab, setTab] = useState("open");
  const [rows, setRows] = useState(null);
  const load = useCallback(() => { fetchReports(tab).then(setRows).catch(() => setRows([])); }, [tab]);
  useFocusEffect(useCallback(() => { setRows(null); load(); }, [load]));
  const mark = async (r) => {
    try { await setReportStatus(r.id, r.status === "open" ? "handled" : "open"); load(); } catch (e) { Alert.alert("Couldn't update", "Try again."); }
  };
  return (
    <AdminGuard>
      <View style={styles.container}>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          {["open", "handled"].map((t) => (
            <Pressable key={t} onPress={() => setTab(t)} style={[styles.chip, tab === t && { backgroundColor: colors.primary }]}>
              <Text style={{ color: tab === t ? "#fff" : colors.text, fontWeight: "700" }}>{t === "open" ? "Open" : "Handled"}</Text>
            </Pressable>
          ))}
        </View>
        {rows === null ? <Text style={[typography.muted, { marginTop: spacing.md }]}>Loading…</Text> : null}
        {rows && rows.length === 0 ? <Text style={[typography.muted, { marginTop: spacing.md }]}>Nothing here.</Text> : null}
        <PagedFlatList
          data={rows || []}
          keyExtractor={(r) => r.id}
          renderItem={({ item: r }) => (
            <Card style={{ marginTop: spacing.sm }}>
              <Text style={typography.h3}>{r.kind === "chat" ? "💬 Chat" : "🛍️ Marketplace"} · {r.reason}</Text>
              <Text style={typography.muted}>{new Date(r.created_at).toLocaleString()}</Text>
              {r.kind === "marketplace" ? <Text style={typography.body}>Listing id: {r.target_id}{r.details ? `\n"${r.details}"` : ""}</Text> : <Text style={typography.body}>Reported person (user id): {r.target_user || r.target_id}</Text>}
              {r.context ? <Text style={[typography.body, { marginTop: 4 }]}>Recent messages:{"\n"}{r.context}</Text> : null}
              <Text style={typography.muted}>Reported by user id {r.reporter}</Text>
              <Pressable onPress={() => mark(r)} style={{ marginTop: spacing.sm }}>
                <Text style={{ color: colors.primary, fontWeight: "800" }}>{r.status === "open" ? "✓ Mark handled" : "Re-open"}</Text>
              </Pressable>
            </Card>
          )}
        />
      </View>
    </AdminGuard>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.md, backgroundColor: colors.background },
  chip: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
});
