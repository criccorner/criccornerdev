import React, { useEffect, useMemo, useState } from "react";
import { View, Text, TextInput, ScrollView, Pressable, Modal, Alert, KeyboardAvoidingView, Platform, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeyboardOverlap } from "../utils/useKeyboardOverlap";
import { useAppDispatch, useAppState } from "../context/AppContext";
import { colors, spacing, typography, radius } from "../utils/theme";
import { addPenalty, computeInningsSummary } from "../utils/cricketEngine";
import { dlsState, dlsResult, dlsResultText, reduceOversChanges, dlsEligible } from "../utils/dls";

const END_REASONS = ["Rain", "Bad light", "Ground not available", "Not enough time", "A team could not play", "Teams could not agree"];
const PENALTY_REASONS = ["Late arrival", "Slow over rate", "Breach of the Laws", "Pitch damage", "Other"];

// Penalties, shorter innings and ending the match early. Opened from Live scoring and from the scorecard.
// `onEnded()` is called after the match has been ended, so the caller can show the scorecard.
export default function MatchTools({ visible, onClose, match, onEnded }) {
  const dispatch = useAppDispatch();
  const { teams } = useAppState();
  const insets = useSafeAreaInsets();
  const { ref: boxRef, pad: kbPad } = useKeyboardOverlap();
  const [screen, setScreen] = useState("menu"); // menu | penalty | overs | end
  const nameOfTeam = (id) => (teams.find((t) => t.id === id) || {}).name || "Team";

  const live = match && match.status === "live";
  const scheduled = match && match.status === "scheduled";
  const hasInn1 = !!(match && match.innings1);
  const hasInn2 = !!(match && match.innings2);
  const curInn = match ? (hasInn2 ? 2 : 1) : 1;
  const innKey = curInn === 2 ? "innings2" : "innings1";
  const cur = match && match[innKey];
  const curSum = useMemo(() => (cur ? computeInningsSummary(cur) : null), [cur]);
  const inn1Over = hasInn1 && computeInningsSummary(match.innings1).isInningsOver;

  // --- penalty
  const [penTeam, setPenTeam] = useState(null);
  const [penRuns, setPenRuns] = useState(5);
  const [penReason, setPenReason] = useState("");
  // --- overs
  const [newOvers, setNewOvers] = useState("");
  const [nextOvers, setNextOvers] = useState("");
  // --- end
  const [endKind, setEndKind] = useState(null); // abandoned | dls
  const [endReason, setEndReason] = useState("");
  const [confirmEnd, setConfirmEnd] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setScreen("menu"); setPenRuns(5); setPenReason(""); setNewOvers(""); setNextOvers(""); setEndKind(null); setEndReason(""); setConfirmEnd(false);
    setPenTeam(cur ? cur.battingTeamId : null);
  }, [visible]);

  if (!match) return null;

  const close = () => onClose && onClose();
  const back = () => { setConfirmEnd(false); setScreen("menu"); };

  const submitPenalty = () => {
    const teamInn = match.innings1 && match.innings1.battingTeamId === penTeam ? "innings1" : match.innings2 && match.innings2.battingTeamId === penTeam ? "innings2" : null;
    if (!teamInn) { Alert.alert("That team has not started batting", "Add the penalty once that team's innings has started."); return; }
    const runs = Math.floor(Number(penRuns) || 0);
    if (runs < 1 || runs > 50) { Alert.alert("Penalty runs", "Enter between 1 and 50 runs."); return; }
    const reason = penReason.trim();
    if (!reason) { Alert.alert("Add a reason", "Write why the penalty was given, for example Slow over rate."); return; }
    const changes = { [teamInn]: addPenalty(match[teamInn], runs, reason) };
    if (teamInn === "innings1" && match.innings2) {
      // the 2nd innings is chasing a bigger score now
      const d = dlsState({ ...match, ...changes });
      if (d) changes.innings2 = { ...match.innings2, target: d.target };
    }
    dispatch({ type: "UPDATE_MATCH", payload: { matchId: match.id, changes } });
    Alert.alert("Penalty added", `${runs} penalty run${runs === 1 ? "" : "s"} to ${nameOfTeam(penTeam)}.`);
    close();
  };

  const oversNow = scheduled || !hasInn1 ? match.overs : cur ? cur.totalOvers : match.overs;
  const submitOvers = () => {
    const n = parseInt(newOvers, 10);
    if (!Number.isInteger(n) || n < 1) { Alert.alert("Overs", "Enter the new number of overs."); return; }
    if (n >= oversNow) { Alert.alert("Overs", `The new overs must be fewer than ${oversNow}.`); return; }
    let changes = {};
    if (scheduled || !hasInn1) {
      changes = { overs: n };
    } else if (curInn === 2) {
      const bowled = Math.ceil(curSum.legalBallCount / 6);
      if (n < Math.max(1, bowled)) { Alert.alert("Overs", `${bowled} overs have already been bowled in this innings.`); return; }
      changes = reduceOversChanges(match, 2, n);
    } else if (!inn1Over) {
      const bowled = Math.ceil(curSum.legalBallCount / 6);
      if (n < Math.max(1, bowled)) { Alert.alert("Overs", `${bowled} overs have already been bowled in this innings.`); return; }
      const n2 = parseInt(nextOvers, 10);
      changes = { ...reduceOversChanges(match, 1, n), innings2Overs: Number.isInteger(n2) && n2 >= 1 && n2 <= 50 ? n2 : n };
    } else {
      changes = reduceOversChanges(match, "next", n);
    }
    dispatch({ type: "UPDATE_MATCH", payload: { matchId: match.id, changes } });
    Alert.alert("Overs reduced", curInn === 2 && !scheduled ? "The target has been revised (DLS)." : "Done.");
    close();
  };

  // --- ending the match
  const elig = hasInn2 && live ? dlsEligible(match) : null;
  const dlsRes = elig && elig.ok ? dlsResult(match) : null; // DLS only counts once the 2nd innings had enough overs
  const tooEarly = !!(elig && !elig.ok);
  const t1Name = hasInn1 ? nameOfTeam(match.innings1.battingTeamId) : "";
  const t2Name = hasInn2 ? nameOfTeam(match.innings2.battingTeamId) : "";
  const dlsText = dlsRes ? dlsResultText(dlsRes, t1Name, t2Name) : "";
  const reasonOk = endReason.trim().length >= 3;

  const doEnd = () => {
    const reason = endReason.trim();
    let changes;
    if (endKind === "dls" && dlsRes) {
      const winnerId = dlsRes.winner === 2 ? match.innings2.battingTeamId : dlsRes.winner === 1 ? match.innings1.battingTeamId : null;
      const d = dlsRes.d;
      changes = {
        status: "completed", result: dlsText, endType: "dls", endReason: reason, endedAt: new Date().toISOString(), dlsWinnerId: winnerId,
        dls: { par: d.par, target: d.target, s1: d.s1, s2: d.s2, r1: d.r1, r2: d.r2, overs2: d.overs2, balls2: d.balls2, wickets2: d.wickets2 },
      };
    } else {
      changes = { status: "completed", result: tooEarly ? "No result" : "Abandoned", endType: "abandoned", endReason: reason, endedAt: new Date().toISOString(), dlsWinnerId: null };
    }
    dispatch({ type: "UPDATE_MATCH", payload: { matchId: match.id, changes } });
    close();
    if (onEnded) onEnded();
  };
  const submitEnd = () => {
    if (!endKind) { Alert.alert("Choose how to end the match"); return; }
    if (!reasonOk) { Alert.alert("Add a reason", "Write why the match is ending, or tap one of the reasons."); return; }
    setConfirmEnd(true);
  };

  const Chip = ({ label, on, onPress }) => (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && { color: "#fff" }]}>{label}</Text>
    </Pressable>
  );
  const Row = ({ icon, title, sub, onPress, disabled }) => (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.row, disabled && { opacity: 0.4 }]}>
      <Text style={{ fontSize: 22, marginRight: spacing.md }}>{icon}</Text>
      <View style={{ flex: 1 }}>
        <Text style={[typography.body, { fontWeight: "700" }]}>{title}</Text>
        <Text style={typography.muted}>{sub}</Text>
      </View>
      <Text style={{ color: colors.textMuted, fontSize: 18 }}>›</Text>
    </Pressable>
  );

  const battingTeams = [match.innings1 && match.innings1.battingTeamId, match.innings2 && match.innings2.battingTeamId].filter(Boolean);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <View ref={boxRef} collapsable={false} style={[styles.backdrop, { paddingBottom: kbPad }]}>
        <View style={[styles.sheet, { paddingBottom: spacing.lg + insets.bottom }]}>
          <ScrollView keyboardShouldPersistTaps="handled">
            {screen === "menu" ? (
              <>
                <Text style={typography.h3}>Match tools</Text>
                <Text style={[typography.muted, { marginBottom: spacing.sm }]}>{nameOfTeam(match.teamAId)} vs {nameOfTeam(match.teamBId)}</Text>
                <Row icon="⚠️" title="Penalty runs" sub="Add runs to a team's total, for example 5 for a breach of the Laws" onPress={() => setScreen("penalty")} disabled={!hasInn1 || match.status === "completed"} />
                <Row icon="⏱️" title="Reduce overs" sub="Late start, rain or late arrival: fewer overs, with the DLS target revised" onPress={() => setScreen("overs")} disabled={match.status === "completed"} />
                <Row icon="🏁" title="End match…" sub="Abandon (rain, ground, no time) or end with a DLS result" onPress={() => setScreen("end")} disabled={match.status === "completed"} />
                <Pressable onPress={close} style={[styles.btn, styles.btnGhost, { marginTop: spacing.md }]}><Text style={styles.btnGhostText}>Close</Text></Pressable>
              </>
            ) : null}

            {screen === "penalty" ? (
              <>
                <Text style={typography.h3}>Penalty runs</Text>
                <Text style={typography.muted}>The runs are added to the team's total and shown as "pen" in the extras.</Text>
                <Text style={[typography.label, { marginTop: spacing.md }]}>RUNS GO TO</Text>
                <View style={styles.chipRow}>
                  {battingTeams.map((id) => <Chip key={id} label={nameOfTeam(id)} on={penTeam === id} onPress={() => setPenTeam(id)} />)}
                </View>
                {!battingTeams.includes(penTeam) ? <Text style={typography.muted}>The other team can get penalty runs once it has started batting.</Text> : null}
                <Text style={[typography.label, { marginTop: spacing.md }]}>RUNS</Text>
                <View style={styles.chipRow}>
                  {[1, 2, 5, 10].map((n) => <Chip key={n} label={String(n)} on={Number(penRuns) === n} onPress={() => setPenRuns(n)} />)}
                </View>
                <TextInput value={String(penRuns)} onChangeText={(t) => setPenRuns(t.replace(/[^0-9]/g, ""))} keyboardType="number-pad" style={styles.input} placeholder="Runs" placeholderTextColor={colors.textMuted} />
                <Text style={[typography.label, { marginTop: spacing.md }]}>REASON</Text>
                <View style={styles.chipRow}>
                  {PENALTY_REASONS.map((r) => <Chip key={r} label={r} on={penReason === r} onPress={() => setPenReason(r === "Other" ? "" : r)} />)}
                </View>
                <TextInput value={penReason} onChangeText={setPenReason} style={styles.input} placeholder="Why was the penalty given?" placeholderTextColor={colors.textMuted} maxLength={120} />
                <View style={styles.btnRow}>
                  <Pressable onPress={back} style={[styles.btn, styles.btnGhost]}><Text style={styles.btnGhostText}>Back</Text></Pressable>
                  <Pressable onPress={submitPenalty} style={[styles.btn, styles.btnPrimary]}><Text style={styles.btnPrimaryText}>Add penalty</Text></Pressable>
                </View>
              </>
            ) : null}

            {screen === "overs" ? (
              <>
                <Text style={typography.h3}>Reduce overs</Text>
                <Text style={typography.muted}>
                  {scheduled || !hasInn1
                    ? `The match is ${match.overs} overs now.`
                    : curInn === 2
                      ? `Team 2's innings is ${oversNow} overs now. Cutting it revises the target by the DLS method.`
                      : !inn1Over
                        ? `The 1st innings is ${oversNow} overs now.`
                        : `Team 2 will bat ${match.innings2Overs || match.overs} overs. Cutting it revises the target by the DLS method.`}
                </Text>
                <Text style={[typography.label, { marginTop: spacing.md }]}>{!scheduled && hasInn1 && curInn === 1 && !inn1Over ? "NEW OVERS FOR THE 1ST INNINGS" : "NEW NUMBER OF OVERS"}</Text>
                <TextInput value={newOvers} onChangeText={(t) => setNewOvers(t.replace(/[^0-9]/g, ""))} keyboardType="number-pad" style={styles.input} placeholder={`Fewer than ${oversNow}`} placeholderTextColor={colors.textMuted} />
                {!scheduled && hasInn1 && curInn === 1 && !inn1Over ? (
                  <>
                    <Text style={[typography.label, { marginTop: spacing.md }]}>OVERS FOR THE 2ND INNINGS (OPTIONAL)</Text>
                    <TextInput value={nextOvers} onChangeText={(t) => setNextOvers(t.replace(/[^0-9]/g, ""))} keyboardType="number-pad" style={styles.input} placeholder="Same as above if empty" placeholderTextColor={colors.textMuted} />
                  </>
                ) : null}
                <View style={styles.btnRow}>
                  <Pressable onPress={back} style={[styles.btn, styles.btnGhost]}><Text style={styles.btnGhostText}>Back</Text></Pressable>
                  <Pressable onPress={submitOvers} style={[styles.btn, styles.btnPrimary]}><Text style={styles.btnPrimaryText}>Reduce overs</Text></Pressable>
                </View>
              </>
            ) : null}

            {screen === "end" ? (
              confirmEnd ? (
                <>
                  <Text style={typography.h3}>End this match?</Text>
                  <Text style={[typography.body, { marginTop: spacing.sm }]}>
                    {endKind === "dls" ? dlsText : `The match will be recorded as ${tooEarly ? "No result" : "Abandoned"}. No one wins, and in a tournament both teams share the points.`}
                  </Text>
                  <Text style={[typography.muted, { marginTop: spacing.sm }]}>Reason: {endReason.trim()}</Text>
                  <Text style={[typography.muted, { marginTop: spacing.sm }]}>The result can be changed later from Edit match.</Text>
                  <View style={styles.btnRow}>
                    <Pressable onPress={() => setConfirmEnd(false)} style={[styles.btn, styles.btnGhost]}><Text style={styles.btnGhostText}>Go back</Text></Pressable>
                    <Pressable onPress={doEnd} style={[styles.btn, styles.btnDanger]}><Text style={styles.btnPrimaryText}>End match</Text></Pressable>
                  </View>
                </>
              ) : (
                <>
                  <Text style={typography.h3}>End match</Text>
                  <Text style={[typography.label, { marginTop: spacing.sm }]}>HOW DOES IT END?</Text>
                  <Pressable onPress={() => setEndKind("abandoned")} style={[styles.choice, endKind === "abandoned" && styles.choiceOn]}>
                    <Text style={typography.body}>{endKind === "abandoned" ? "● " : "○ "}<Text style={{ fontWeight: "700" }}>{tooEarly ? "No result" : "Abandoned (no result)"}</Text></Text>
                    <Text style={typography.muted}>{live ? "Not enough play, or the teams are not happy with a DLS result. " : "The match could not be played. "}In a tournament both teams get the shared points.</Text>
                  </Pressable>
                  <Pressable onPress={() => dlsRes && setEndKind("dls")} disabled={!dlsRes} style={[styles.choice, endKind === "dls" && styles.choiceOn, !dlsRes && { opacity: 0.45 }]}>
                    <Text style={typography.body}>{endKind === "dls" ? "● " : "○ "}<Text style={{ fontWeight: "700" }}>Result by DLS</Text></Text>
                    <Text style={typography.muted}>
                      {dlsRes
                        ? `${dlsText}. Use it only if both teams are happy with it.`
                        : tooEarly
                          ? `Not available: DLS needs at least ${elig.need} overs in the 2nd innings (${elig.faced} so far). Before that the match is a No result.`
                          : "Available once the 2nd innings has started and the match is live."}
                    </Text>
                  </Pressable>
                  <Text style={[typography.label, { marginTop: spacing.md }]}>REASON (REQUIRED)</Text>
                  <View style={styles.chipRow}>
                    {END_REASONS.map((r) => <Chip key={r} label={r} on={endReason === r} onPress={() => setEndReason(r)} />)}
                  </View>
                  <TextInput value={endReason} onChangeText={setEndReason} style={styles.input} placeholder="Why is the match ending?" placeholderTextColor={colors.textMuted} maxLength={120} />
                  <View style={styles.btnRow}>
                    <Pressable onPress={back} style={[styles.btn, styles.btnGhost]}><Text style={styles.btnGhostText}>Back</Text></Pressable>
                    <Pressable onPress={submitEnd} style={[styles.btn, styles.btnPrimary]}><Text style={styles.btnPrimaryText}>Continue</Text></Pressable>
                  </View>
                </>
              )
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(8,20,30,0.5)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.lg + 6, borderTopRightRadius: radius.lg + 6, padding: spacing.lg, maxHeight: "88%" },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.xs },
  chip: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontWeight: "600" },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 10, color: colors.text, backgroundColor: colors.background, marginTop: spacing.sm },
  choice: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.sm },
  choiceOn: { borderColor: colors.primary, backgroundColor: colors.primary + "12" },
  btnRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg },
  btn: { flex: 1, borderRadius: radius.pill, paddingVertical: 12, alignItems: "center" },
  btnPrimary: { backgroundColor: colors.primary },
  btnDanger: { backgroundColor: colors.danger || "#b3261e" },
  btnPrimaryText: { color: "#fff", fontWeight: "800" },
  btnGhost: { borderWidth: 1, borderColor: colors.border },
  btnGhostText: { color: colors.text, fontWeight: "700" },
});
