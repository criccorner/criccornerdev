import React, { useMemo } from "react";
import { View, Text, ScrollView, StyleSheet } from "react-native";
import { useAllState } from "../context/AppContext";
import StatsTabs from "../components/StatsTabs";
import Card from "../components/Card";
import { colors, spacing, typography } from "../utils/theme";

// CricCorner-wide leaderboard: every player's batting, bowling and fielding across all scored matches in the app.
export default function LeaderboardScreen({ navigation }) {
  const everything = useAllState();
  const matches = everything.matches || [];
  const players = everything.players || [];
  const names = useMemo(() => new Map(players.map((p) => [p.id, p.name])), [players]);
  const nameOf = (id) => names.get(id) || "Player";
  const done = matches.filter((m) => m.status === "completed" || m.status === "live").length;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xl * 2 }}>
      <Card>
        <Text style={typography.h3}>🏅 CricCorner Leaderboard</Text>
        <Text style={[typography.muted, { marginTop: spacing.xs }]}>
          The best performers across every match scored on CricCorner ({done} match{done === 1 ? "" : "es"}). Pick Batting, Bowling or Fielding, then
          change "Arrange by". Tap a player to see his full stats.
        </Text>
      </Card>
      <StatsTabs
        matches={matches}
        teamId={null}
        nameOf={nameOf}
        ranked
        onPlayerPress={(playerId) => navigation.navigate("Players", { screen: "PlayerStats", params: { playerId } })}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
});
