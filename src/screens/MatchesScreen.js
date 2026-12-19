import React, { useState } from "react";
import { matchWhen } from "../utils/datetime";
import { View, Text, FlatList, StyleSheet, Pressable, Alert } from "react-native";
import { useAppState, useAppDispatch, useAccess } from "../context/AppContext";
import { newId } from "../utils/id";
import { colors, spacing, typography, radius } from "../utils/theme";
import { stageTag } from "../utils/stages";
import Button from "../components/Button";
import Card from "../components/Card";
import SegmentedTabs from "../components/SegmentedTabs";
import ShareButton from "../share/ShareButton";
import ShowMore, { usePaged } from "../components/ShowMore";
import { byPlayed, bySchedule, byLive } from "../utils/matchOrder";
import { idSet } from "../utils/mineFirst";
import { conditionsText } from "../utils/matchConditions";
import { confirmDeleteMatch } from "../utils/confirmDeleteMatch";

const STATUS_COLORS = {
  scheduled: colors.info,
  live: colors.danger,
  completed: colors.success,
};

export default function MatchesScreen({ navigation }) {
  const { teams } = useAppState();
  const { mine, canEdit, mayDelete, mayClone, mayScore, createdByMe } = useAccess();
  const myIds = idSet(createdByMe.matches);
  const mineThen = (cmp) => (a, b) => (myIds.has(a.id) ? 0 : 1) - (myIds.has(b.id) ? 0 : 1) || cmp(a, b); // yours first, then by date
  const dispatch = useAppDispatch();
  const live = mine.matches.filter((m) => m.status === "live").sort(mineThen(byLive));
  const scheduled = mine.matches.filter((m) => m.status !== "live" && m.status !== "completed").sort(mineThen(bySchedule));
  const completed = mine.matches.filter((m) => m.status === "completed").sort(mineThen(byPlayed));
  // Open on Live when something is being scored right now, otherwise on Scheduled.
  const [tab, setTab] = useState(() => (live.length ? "live" : "scheduled"));
  const sorted = tab === "live" ? live : tab === "scheduled" ? scheduled : completed;
  const { rows, hasMore, more, left } = usePaged(sorted, tab);
  const matchName = (m) => `${(teams.find((t) => t.id === m.teamAId) || {}).name || "Team A"} vs ${(teams.find((t) => t.id === m.teamBId) || {}).name || "Team B"}`;

  const openMatch = (m) => {
    // Only the people who may change a match open its scoring / setup screens; everyone else watches the scorecard.
    if (m.status === "completed" || !mayScore(m)) navigation.navigate("Scorecard", { matchId: m.id });
    else if (m.status === "live") navigation.navigate("LiveScoring", { matchId: m.id });
    else navigation.navigate("MatchSetup", { matchId: m.id });
  };

  // A completed match is deleted only from its own scorecard (so it is never a mis-tap on the list).
  const confirmDelete = (m) => confirmDeleteMatch(m, teams, () => dispatch({ type: "DELETE_MATCH", payload: { matchId: m.id } }));
  const clone = (m) => {
    const id = newId("match");
    dispatch({ type: "CLONE_MATCH", payload: { matchId: m.id, newId: id } });
    navigation.navigate("EditMatch", { matchId: id });
  };

  return (
    <View style={styles.container}>
      <View style={styles.top}>
        <Button title="+ Schedule Match" onPress={() => navigation.navigate("ScheduleMatch")} />
      </View>
      <SegmentedTabs
        options={[["live", `Live (${live.length})`], ["scheduled", `Scheduled (${scheduled.length})`], ["completed", `Completed (${completed.length})`]]}
        value={tab}
        onChange={setTab}
      />
      <FlatList
        data={rows}
        ListHeaderComponent={tab === "completed" && completed.length ? <Text style={[typography.muted, { marginBottom: spacing.sm }]}>To delete a completed match, open its scorecard.</Text> : null}
        ListFooterComponent={<ShowMore hasMore={hasMore} left={left} onPress={more} />}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: spacing.md }}
        ListEmptyComponent={
          <Text style={[typography.muted, { textAlign: "center", marginTop: spacing.xl }]}>
            {tab === "live" ? "No match is being scored right now." : tab === "scheduled" ? "No scheduled matches. Tap Schedule Match to add one." : "No completed matches yet."}
          </Text>
        }
        renderItem={({ item }) => {
          const teamA = teams.find((t) => t.id === item.teamAId);
          const teamB = teams.find((t) => t.id === item.teamBId);
          return (
            <Pressable onPress={() => openMatch(item)}>
              <Card>
                <View style={styles.rowTop}>
                  <Text style={[typography.h3, { flex: 1, marginRight: spacing.sm }]}>
                    {teamA?.name} vs {teamB?.name}
                  </Text>
                  <Text style={[styles.badge, { backgroundColor: STATUS_COLORS[item.status] }]}>
                    {item.status.toUpperCase()}
                  </Text>
                </View>
                {stageTag(item) ? <Text style={{ color: colors.accent, fontWeight: "800", fontSize: 12 }}>{stageTag(item).toUpperCase()}</Text> : null}
                <Text style={typography.muted}>
                  {item.overs} overs · {item.venue || "Venue TBD"} · {matchWhen(item)}
                </Text>
                <Text style={typography.muted}>{conditionsText(item)}</Text>
                {item.status === "completed" && item.result ? <Text style={styles.result}>🏆 {item.result}</Text> : null}
                <View style={styles.links}>
                  {mayClone(item.id) || canEdit("matches", item.id) ? (
                    <Pressable onPress={() => navigation.navigate("EditMatch", { matchId: item.id })} hitSlop={8}>
                      <Text style={styles.link}>✏️ Edit match details</Text>
                    </Pressable>
                  ) : null}
                  {mayClone(item.id) ? (
                    <Pressable onPress={() => clone(item)} hitSlop={8}>
                      <Text style={styles.link}>⧉ Clone</Text>
                    </Pressable>
                  ) : null}
                  <ShareButton kind="match" id={item.id} name={matchName(item)} label="🔗 Share" />
                  {item.status !== "completed" && mayDelete("matches", item.id) ? (
                    <Pressable onPress={() => confirmDelete(item)} hitSlop={8}>
                      <Text style={[styles.link, { color: colors.danger }]}>🗑 Delete</Text>
                    </Pressable>
                  ) : null}
                </View>
              </Card>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  top: { padding: spacing.md, paddingBottom: 0 },
  rowTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 },
  links: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg, marginTop: spacing.sm },
  link: { color: colors.primary, fontWeight: "700" },
  result: { color: colors.success, fontWeight: "800", marginTop: 4 },
  badge: { flexShrink: 0, color: "#fff", fontSize: 10, fontWeight: "800", paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, overflow: "hidden" },
});
