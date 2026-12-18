import React, { useRef, useState } from "react";
import { View, Text, ScrollView, Pressable, Alert, StyleSheet } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAppDispatch } from "../context/AppContext";
import { colors, spacing, typography, radius } from "../utils/theme";
import FormField from "./FormField";
import Button from "./Button";
import { newId } from "../utils/id";
import { todayIso } from "../utils/datetime";
import { squadFields } from "../utils/squads";

const LAST_CITY_KEY = "@criccorner_last_match_city_v1";
const pad = (n) => String(n).padStart(2, "0");

// Everything a Quick Match needs: Team A + Team B, "A Player 1..N" / "B Player 1..N" (named later by
// double-tapping a name), tennis ball, today, now, the last city used. Returns the new match id.
export function buildQuickMatch({ overs, perSide, city, now = new Date() }) {
  const mk = (tag) => Array.from({ length: perSide }, (_, i) => ({ id: newId("player"), name: `${tag} Player ${i + 1}`, role: "Player", quick: true }));
  const pa = mk("A");
  const pb = mk("B");
  const teamA = { id: newId("team"), name: "Team A", ownerId: null, playerIds: pa.map((p) => p.id), quick: true };
  const teamB = { id: newId("team"), name: "Team B", ownerId: null, playerIds: pb.map((p) => p.id), quick: true };
  const sideA = { ids: teamA.playerIds, captainId: pa[0].id, keeperId: perSide > 1 ? pa[1].id : null };
  const sideB = { ids: teamB.playerIds, captainId: pb[0].id, keeperId: perSide > 1 ? pb[1].id : null };
  const matchId = newId("match");
  const match = {
    id: matchId, name: null, teamAId: teamA.id, teamBId: teamB.id, overs,
    venue: null, date: todayIso(), time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    tournamentId: null, stage: null, ballType: "tennis", pitchType: null, quick: true,
    ...(city ? { city: city.name, cityLat: Number.isFinite(city.lat) ? city.lat : null, cityLng: Number.isFinite(city.lng) ? city.lng : null } : {}),
    ...squadFields(sideA, sideB),
  };
  return { players: [...pa, ...pb], teams: [teamA, teamB], match };
}

export default function QuickMatch({ mode, onMode, onSchedule, onDone }) {
  const dispatch = useAppDispatch();
  const [overs, setOvers] = useState("10");
  const [perSide, setPerSide] = useState("11");
  const busy = useRef(false);

  const create = async () => {
    if (busy.current) return;
    const o = parseInt(overs, 10);
    const n = parseInt(perSide, 10);
    if (!Number.isInteger(o) || o < 1 || o > 50) { Alert.alert("Invalid overs", "Overs must be a whole number between 1 and 50."); return; }
    if (!Number.isInteger(n) || n < 2 || n > 15) { Alert.alert("Players per team", "Enter a number between 2 and 15."); return; }
    busy.current = true;
    let city = null;
    try { const raw = await AsyncStorage.getItem(LAST_CITY_KEY); if (raw) city = JSON.parse(raw); } catch (e) {}
    const q = buildQuickMatch({ overs: o, perSide: n, city });
    for (const p of q.players) dispatch({ type: "ADD_PLAYER", payload: p });
    for (const t of q.teams) dispatch({ type: "ADD_TEAM", payload: t });
    dispatch({ type: "SCHEDULE_MATCH", payload: q.match });
    onDone(q.match.id);
  };

  if (mode !== "quick") {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={typography.h2}>How do you want to start?</Text>
        <Pressable onPress={onSchedule} style={styles.card}>
          <Text style={styles.cardTitle}>🗓️ Schedule Match</Text>
          <Text style={typography.muted}>Create your teams and players, pick the date, venue and squads. Best for regular teams and tournaments.</Text>
        </Pressable>
        <Pressable onPress={() => onMode("quick")} style={styles.card}>
          <Text style={styles.cardTitle}>⚡ Quick Match</Text>
          <Text style={typography.muted}>Just pick the overs and players per team. We set up Team A, Team B and placeholder players so you can start scoring right away.</Text>
        </Pressable>
      </ScrollView>
    );
  }
  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={typography.h2}>⚡ Quick Match</Text>
      <FormField label="Overs (1-50)" value={overs} onChangeText={setOvers} keyboardType="number-pad" />
      <FormField label="Players per team (2-15)" value={perSide} onChangeText={setPerSide} keyboardType="number-pad" />
      <Text style={[typography.muted, { marginBottom: spacing.md }]}>
        Tennis ball, today's date and time and your last city are filled in for you. The players are called "A Player 1", "B Player 1" and so on: double-tap a name any time (before, during or after the match) to change it. The teams and players appear in your Teams and Players tabs.
      </Text>
      <Button title="Create and start" onPress={create} />
      <Pressable onPress={() => onMode(null)} style={{ alignSelf: "center", marginTop: spacing.md }}><Text style={{ color: colors.primary, fontWeight: "700" }}>‹ Back</Text></Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md, backgroundColor: colors.background, flexGrow: 1 },
  card: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginTop: spacing.md },
  cardTitle: { fontSize: 18, fontWeight: "800", color: colors.text, marginBottom: 4 },
});
