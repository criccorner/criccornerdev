import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import CopyrightFooter from "../components/CopyrightFooter";
import { useAppState, useAllState, useAccess } from "../context/AppContext";
import { colors, spacing, typography, radius } from "../utils/theme";
import Card from "../components/Card";
import GlobalSearch from "../components/GlobalSearch";
import NotificationBell from "../components/NotificationBell";

function StatBox({ label, value, onPress }) {
  const body = (
    <Card style={styles.statBox}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={typography.muted}>{label}</Text>
    </Card>
  );
  if (!onPress) return <View style={{ flex: 1 }}>{body}</View>;
  return (
    <Pressable onPress={onPress} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`${label}: ${value}. Open ${label}`}>
      {body}
    </Pressable>
  );
}

export default function HomeScreen({ navigation }) {
  const { teams: allTeams } = useAppState();
  const { mine, canEdit, createdByMe } = useAccess();
  const all = useAllState();
  const { matches } = mine;
  const [searching, setSearching] = useState(false);
  const myTeams = createdByMe.teams || [];
  const myMatches = createdByMe.matches || [];
  const steps = [
    { label: "Add players", hint: "Add the people who play with you", done: (createdByMe.players || []).length > 1, go: () => navigation.navigate("Players", { screen: "AddPlayer" }) },
    { label: "Create a team", hint: "Name your team and add a logo", done: myTeams.length > 0, go: () => navigation.navigate("Teams", { screen: "CreateTeam" }) },
    { label: "Add players to your team", hint: "Pick them from your list or invite them", done: myTeams.some((t) => (t.playerIds || []).length >= 2), go: () => navigation.navigate("Teams") },
    { label: "Schedule a match", hint: "Choose teams, squads, date and venue", done: myMatches.length > 0, go: () => navigation.navigate("Matches", { screen: "ScheduleMatch" }) },
    { label: "Start scoring", hint: "Do the toss and score ball by ball", done: myMatches.some((m) => m.status === "live" || m.status === "completed"), go: () => navigation.navigate("Matches") },
  ];
  const liveMatches = matches.filter((m) => m.status === "live");

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>🏏 CricCorner</Text>
            <Text style={styles.subtitle}>Everything you need to run match day</Text>
          </View>
          <NotificationBell navigation={navigation} />
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <GlobalSearch navigation={navigation} onActive={setSearching} />
        {searching ? null : (
        <>
        <Text style={styles.sectionLabel}>ON CRICCORNER</Text>
        <View style={styles.statsRow}>
          <StatBox label="Players" value={all.players.length} />
          <StatBox label="Teams" value={all.teams.length} />
          <StatBox label="Tournaments" value={all.tournaments.length} />
        </View>

        {liveMatches.length > 0 && (
          <Card>
            <Text style={typography.h3}>🔴 Live now</Text>
            {liveMatches.map((m) => {
              const teamA = allTeams.find((t) => t.id === m.teamAId);
              const teamB = allTeams.find((t) => t.id === m.teamBId);
              return (
                <Pressable
                  key={m.id}
                  onPress={() => navigation.navigate("Matches", { screen: canEdit("matches", m.id) ? "LiveScoring" : "Scorecard", params: { matchId: m.id } })}
                  style={styles.liveRow}
                >
                  <Text style={typography.body}>
                    {teamA?.name} vs {teamB?.name}
                  </Text>
                  <Text style={{ color: colors.danger, fontWeight: "700" }}>LIVE ›</Text>
                </Pressable>
              );
            })}
          </Card>
        )}

        <Card>
          <Text style={typography.h3}>Get started in 5 steps</Text>
          <Text style={[typography.muted, { marginBottom: spacing.sm }]}>From zero to scoring your first match.</Text>
          {steps.map((st, i) => (
            <Pressable key={st.label} onPress={st.go} style={styles.quickAction} accessibilityRole="button">
              <View style={[styles.stepDot, st.done && styles.stepDone]}>
                <Text style={{ color: st.done ? "#fff" : colors.primary, fontWeight: "800" }}>{st.done ? "✓" : i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[typography.body, { fontWeight: "700" }, st.done && { color: colors.textMuted }]}>{st.label}</Text>
                <Text style={typography.muted}>{st.hint}</Text>
              </View>
              <Text style={{ color: colors.textMuted }}>›</Text>
            </Pressable>
          ))}
          <QuickAction label="🏅 Leaderboard (best players on CricCorner)" onPress={() => navigation.navigate("Leaderboard")} />
        </Card>
        <CopyrightFooter onOpenTerms={() => navigation.navigate("Profile", { screen: "Legal" })} />
        </>
        )}
      </ScrollView>
    </View>
  );
}

function QuickAction({ label, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.quickAction}>
      <Text style={typography.body}>{label}</Text>
      <Text style={{ color: colors.textMuted }}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { backgroundColor: colors.primary, paddingTop: 60, paddingBottom: spacing.lg, paddingHorizontal: spacing.lg },
  title: { fontSize: 24, fontWeight: "800", color: "#fff" },
  subtitle: { color: "#CFE3D8", marginTop: spacing.xs },
  body: { padding: spacing.md },
  sectionLabel: { color: colors.textMuted, fontWeight: "800", fontSize: 11, letterSpacing: 0.8, marginTop: spacing.sm, marginBottom: spacing.xs },
  statsRow: { flexDirection: "row", gap: spacing.sm },
  statBox: { flex: 1, alignItems: "center" },
  statValue: { fontSize: 22, fontWeight: "800", color: colors.primary },
  liveRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginTop: spacing.sm,
  },
  stepDot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.primary, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  stepDone: { backgroundColor: colors.primary },
  quickAction: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
});
