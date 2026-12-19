import React, { useState } from "react";
import PagedFlatList from "../../components/PagedFlatList";
import { View, Text, TextInput, FlatList, Pressable, Alert, StyleSheet } from "react-native";
import AdminGuard from "./AdminGuard";
import Card from "../../components/Card";
import Button from "../../components/Button";
import { useAllState, useAppDispatch } from "../../context/AppContext";
import { searchDeleted, matchesWords, recordTitle } from "../../recycle/store";
import { restoreProblem } from "../../recycle/restore";
import { TYPES, KIND_OF, searchRecords, openRecord } from "../../admin/records";
import { colors, spacing, typography, radius } from "../../utils/theme";

const ICON = { Player: "🧑", Team: "👥", Tournament: "🏆", Match: "🏏" };
const STATUS = ["All", "Active", "Deleted"];
const TYPE_OF = { players: "Player", teams: "Team", tournaments: "Tournament", matches: "Match" };
const MAX = 200;

// Admin: find any player, team, tournament or match in the system, then open it to edit or delete it. Deleted records are searched
// too (no time limit): they show a red "Deleted" tag, and tapping one offers Restore.
export default function AdminRecordsScreen({ navigation }) {
  const state = useAllState();
  const [text, setText] = useState("");
  const [type, setType] = useState("All");
  const [status, setStatus] = useState("All");
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const dispatch = useAppDispatch();

  const search = async () => {
    setNote("");
    const active = status === "Deleted" ? [] : searchRecords(state, text, type);
    setResults(active);
    if (status === "Active") return;
    setBusy(true);
    try {
      const kinds = type === "All" ? null : [KIND_OF[type]];
      const have = (r) => (state[r.kind] || []).some((x) => x.id === r.data.id); // already back in the app
      const del = (await searchDeleted({ text, kinds }))
        .filter((r) => !have(r) && matchesWords(r, text, state.teams))
        .map((r) => ({ type: TYPE_OF[r.kind], kind: r.kind, id: r.id, title: recordTitle(r.kind, r.data, state.teams), sub: [r.data.phone, r.data.email, r.data.date, r.data.cityLabel || r.data.city].filter(Boolean).join(" · "), deleted: true, deletedAt: String(r.updated_at || "").slice(0, 10), data: r.data }));
      setResults([...active, ...del].sort((a, b) => a.title.localeCompare(b.title)));
    } catch (e) {
      setNote("Couldn't search deleted records. Check the internet connection.");
    } finally {
      setBusy(false);
    }
  };

  const onRow = (item) => {
    if (!item.deleted) { openRecord(navigation, item); return; }
    const problem = restoreProblem(item.kind, item.data, state);
    if (problem) { Alert.alert("Can't restore this yet", problem); return; }
    Alert.alert(`Restore this ${item.type.toLowerCase()}?`, `${item.title}\nDeleted ${item.deletedAt}`, [
      { text: "Cancel", style: "cancel" },
      { text: "Restore", onPress: () => {
        dispatch({ type: "RESTORE_ITEM", payload: { kind: item.kind, item: item.data } });
        setResults((cur) => (cur || []).filter((x) => !(x.deleted && x.kind === item.kind && x.id === item.id)).concat([{ type: item.type, id: item.id, title: item.title, sub: item.sub }]).sort((a, b) => a.title.localeCompare(b.title)));
        Alert.alert("Restored", `${item.title} is back.`);
      } },
    ]);
  };

  return (
    <AdminGuard>
      <View style={styles.container}>
        <Card>
          <Text style={typography.label}>SEARCH TEXT</Text>
          <TextInput style={styles.input} value={text} onChangeText={setText} placeholder="Name, mobile, email or city" placeholderTextColor={colors.textMuted} autoCapitalize="none" onSubmitEditing={search} returnKeyType="search" />
          <Text style={[typography.label, { marginTop: spacing.md }]}>TYPE</Text>
          <View style={styles.chips}>
            {TYPES.map((t) => (
              <Pressable key={t} onPress={() => setType(t)} style={[styles.chip, type === t && styles.chipOn]}>
                <Text style={[styles.chipText, type === t && { color: "#fff" }]}>{t}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[typography.label, { marginTop: spacing.xs }]}>SHOW</Text>
          <View style={styles.chips}>
            {STATUS.map((t) => (
              <Pressable key={t} onPress={() => setStatus(t)} style={[styles.chip, status === t && styles.chipOn]}>
                <Text style={[styles.chipText, status === t && { color: "#fff" }]}>{t === "All" ? "Active + deleted" : t}</Text>
              </Pressable>
            ))}
          </View>
          <Button title={busy ? "Searching…" : "🔍 Search"} onPress={search} />
        </Card>
        {results ? (
          <>
            <Text style={[typography.muted, { marginVertical: spacing.sm }]}>
              {results.length} record{results.length === 1 ? "" : "s"} found
            </Text>
            {note ? <Text style={{ color: colors.danger, marginBottom: spacing.sm }}>{note}</Text> : null}
            <PagedFlatList
              data={results}
              keyExtractor={(r) => (r.deleted ? "d" : "a") + r.type + r.id}
              contentContainerStyle={{ paddingBottom: spacing.xl }}
              ListEmptyComponent={<Text style={[typography.muted, { textAlign: "center", marginTop: spacing.lg }]}>Nothing matches.</Text>}
              renderItem={({ item }) => (
                <Pressable onPress={() => onRow(item)}>
                  <Card>
                    <View style={styles.row}>
                      <Text style={{ fontSize: 22, marginRight: spacing.sm }}>{ICON[item.type]}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={typography.h3}>{item.title}</Text>
                        <Text style={typography.muted}>{item.type}{item.sub ? ` · ${item.sub}` : ""}</Text>
                        {item.deleted ? <Text style={styles.deleted}>Deleted {item.deletedAt} · tap to restore</Text> : null}
                      </View>
                      <Text style={{ color: colors.textMuted }}>›</Text>
                    </View>
                  </Card>
                </Pressable>
              )}
            />
          </>
        ) : null}
      </View>
    </AdminGuard>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.md },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, color: colors.text, backgroundColor: colors.surface, marginTop: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginVertical: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center" },
  deleted: { color: colors.danger, fontWeight: "800", marginTop: 2 },
});
