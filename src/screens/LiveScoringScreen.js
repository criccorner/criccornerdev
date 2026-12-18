import React, { useMemo, useRef, useState } from "react";
import TransferScoring from "../components/TransferScoring";
import MatchTools from "../components/MatchTools";
import DlsStrip from "../components/DlsStrip";
import { useViews } from "../views/useViews";
import { targetForNewInnings, dlsState } from "../utils/dls";
import { withScorerGate } from "../components/ScorerGate";
import { squadIds, keeperOf } from "../utils/squads";
import FlashPressable from "../components/FlashPressable";
import { View, Text, TextInput, StyleSheet, ScrollView, Pressable, Modal, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { useAppState, useAppDispatch, useAccess } from "../context/AppContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, spacing, typography, radius } from "../utils/theme";
import Button from "../components/Button";
import Card from "../components/Card";
import SponsorBanner from "../components/SponsorBanner";
import { matchPlace } from "../geo/cities";
import ShotPicker from "../components/ShotPicker";
import { recentOvers } from "../utils/overLine";
import { useRenamePlayer } from "../components/RenamePlayer";
import { shotLabel, OUT_ZONES } from "../utils/shots";
import {
  computeInningsSummary,
  recordBall,
  undoLastBall,
  createInnings,
  setBowler,
  setKeeper,
  bowlerOptions,
  swapStrike,
  changeBatter,
  needsNewBowler,
  describeEntry,
  DISMISSAL_TYPES,
} from "../utils/cricketEngine";

const EXTRA_INFO = {
  wide: { title: "Wide", penalty: 1, hint: "1 penalty run is added automatically. How many MORE runs were scored? (+4 if it went to the boundary)" },
  noball: { title: "No Ball", penalty: 1, hint: "1 penalty run is added automatically. Where did the other runs come from, and how many?" },
  bye: { title: "Byes", penalty: 0, hint: "How many byes were run?" },
  legbye: { title: "Leg Byes", penalty: 0, hint: "How many leg byes were run?" },
};

// Quick reasons for a manual strike change. All optional.
const STRIKE_REASONS = ["Wrong batter on strike", "Run entered incorrectly", "Batters crossed", "Mix-up after undo"];

// Who took the catch / stumping / run-out (all optional).
const FIELDER_PROMPT = { Caught: "Caught by (optional)", Stumped: "Stumped by (optional)", "Run Out": "Run out by (optional)" };

const NB_TYPES = [
  { value: "bat", label: "Off the bat" },
  { value: "bye", label: "Byes" },
  { value: "legbye", label: "Leg byes" },
];

function extraOptions(type, nbRunType) {
  if (type === "wide") return [0, 1, 2, 3, 4, 5];
  if (type === "noball") return nbRunType === "bat" ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5];
  return [1, 2, 3, 4, 5];
}

function LiveScoringScreen({ route, navigation }) {
  const { matchId } = route.params;
  const { matches, teams, players, tournaments } = useAppState();
  const access = useAccess();
  const dispatch = useAppDispatch();

  const [wicketModal, setWicketModal] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [dismissalType, setDismissalType] = useState(null);
  const insets = useSafeAreaInsets();
  const [newBatsmanId, setNewBatsmanId] = useState(null);
  const [fielderId, setFielderId] = useState(null);
  const [outZone, setOutZone] = useState(null); // where the catch / run-out happened (optional)
  const [fielder2Id, setFielder2Id] = useState(null); // second player in a run-out (optional)
  const [dismissedWho, setDismissedWho] = useState("striker"); // run-out: "striker" or "nonStriker"
  const [roRuns, setRoRuns] = useState(0); // runs completed before the run-out
  const [batterOpen, setBatterOpen] = useState(false);
  const [cbRole, setCbRole] = useState("striker");
  const [cbNew, setCbNew] = useState(null);
  const [keeperModal, setKeeperModal] = useState(false);
  const [changeBowlerOpen, setChangeBowlerOpen] = useState(false);
  const [pendingBowlerId, setPendingBowlerId] = useState(null);
  const [undoNote, setUndoNote] = useState(null);
  const [strikeModal, setStrikeModal] = useState(false);
  const [strikeChip, setStrikeChip] = useState(null);
  const [strikeNote, setStrikeNote] = useState("");
  const [extraPicker, setExtraPicker] = useState(null); // "wide" | "noball" | "bye" | "legbye" | null
  const [nbRunType, setNbRunType] = useState("bat"); // where a no-ball's runs came from
  const [shotSheet, setShotSheet] = useState(null); // { runs } while the scorer is choosing a shot / direction
  const [shotSel, setShotSel] = useState({ shot: null, zone: null });
  const [otOpen, setOtOpen] = useState(false); // overthrow entry
  const [otType, setOtType] = useState("bat"); // bat | bye | legbye
  const [otBase, setOtBase] = useState(0);
  const [otRuns, setOtRuns] = useState(null);
  const [ni2Striker, setNi2Striker] = useState(null);
  const [ni2NonStriker, setNi2NonStriker] = useState(null);
  const [ni2Bowler, setNi2Bowler] = useState(null);

  const match = matches.find((m) => m.id === matchId);
  const tournament = tournaments.find((t) => t.id === match?.tournamentId);

  const inningsKey = match?.currentInnings === 1 ? "innings1" : "innings2";
  const innings = match?.[inningsKey];
  const summary = useMemo(() => (innings ? computeInningsSummary(innings) : null), [innings]);

  // Fast taps: several taps can arrive before the screen has redrawn, and each would start from the same OLD innings
  // (the later tap overwrites the earlier one, or scores a ball into an over that has already ended). So every change
  // starts from the newest innings we have produced, and a quick second tap on the same button is ignored.
  const latestRef = useRef({ inn: null, at: 0 });
  const lastTapRef = useRef(0);
  if (latestRef.current.inn && innings === latestRef.current.inn) latestRef.current = { inn: null, at: 0 }; // the screen has caught up
  const baseInnings = () => (latestRef.current.inn && Date.now() - latestRef.current.at < 1500 ? latestRef.current.inn : innings);

  const { nameProps, modal: renameModal } = useRenamePlayer();
  const views = useViews(route && route.params && route.params.matchId, { count: false, live: true });
  if (!match || !innings || !summary) return null;

  const battingTeam = teams.find((t) => t.id === innings.battingTeamId);
  const bowlingTeam = teams.find((t) => t.id === innings.bowlingTeamId);
  const battingSquad = squadIds(match, teams, innings.battingTeamId);
  const bowlingSquad = squadIds(match, teams, innings.bowlingTeamId);
  const battingRoster = players.filter((p) => battingSquad.includes(p.id));
  const rosterOf = (squad) => players.filter((p) => squad.includes(p.id));
  // If a side has no players listed (a team without squad, e.g. a tournament fixture), fall back to everyone
  // who is not on the other side, so scoring can never dead-end on an empty list.
  const poolOf = (squad, otherSquad) => {
    const roster = rosterOf(squad);
    return roster.length ? roster : players.filter((p) => !otherSquad.includes(p.id));
  };
  const bowlingRoster = poolOf(bowlingSquad, battingSquad);
  const bowlingListMissing = rosterOf(bowlingSquad).length === 0;

  const nameOf = (id) => players.find((p) => p.id === id)?.name || "-";
  const strikerName = nameOf(summary.striker);
  const nonStrikerName = nameOf(summary.nonStriker);
  const bowlerName = nameOf(summary.currentBowlerId);

  const strikerStats = summary.batsmenStats[summary.striker] || { runs: 0, balls: 0 };
  const nonStrikerStats = summary.batsmenStats[summary.nonStriker] || { runs: 0, balls: 0 };
  const bowlerStats = summary.bowlerStats[summary.currentBowlerId] || { balls: 0, runs: 0, wickets: 0 };

  const availableNewBatsmen = battingRoster.filter(
    (p) => !summary.batsmenStats[p.id]?.out && p.id !== summary.striker && p.id !== summary.nonStriker
  );

  // These two are DERIVED from the ball log (not remembered flags), so they stay
  // correct after Undo, after a restart, and when the screen is re-opened.
  const mustPickBowler = needsNewBowler(innings); // an over just ended
  const inningsBreak = match.currentInnings === 1 && summary.isInningsOver;
  const bowlerModalOpen = mustPickBowler || changeBowlerOpen;
  const bowlerOpts = bowlerOptions(innings, bowlingRoster.map((p) => p.id));
  const overLines = recentOvers(innings, 1); // just the current over, or the last one if it has just finished
  const MAX_TOKENS = 12;
  const lastEntry = innings.balls[innings.balls.length - 1];
  const lastStrikeChange = lastEntry && lastEntry.type === "swap" ? lastEntry : null;

  const updateInnings = (updater) => {
    const updated = updater(baseInnings());
    latestRef.current = { inn: updated, at: Date.now() };
    dispatch({ type: "UPDATE_MATCH", payload: { matchId, changes: { [inningsKey]: updated } } });
    return updated;
  };

  const finishMatch = (finishedSummary) => {
    const team1Runs = computeInningsSummary(match.innings1).totalRuns;
    const team2Runs = finishedSummary.totalRuns;
    const d = dlsState(match);
    const revised = !!(d && d.revised); // overs were reduced during the match: the target came from the DLS method
    const target = match.innings2 && match.innings2.target != null ? match.innings2.target : team1Runs + 1;
    let resultText;
    let winnerId = null;
    if (team2Runs >= target) {
      const wicketsLeft = Math.max(0, Math.min(10, battingRoster.length > 1 ? battingRoster.length - 1 : 10) - finishedSummary.wickets);
      resultText = `${battingTeam.name} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}`;
      winnerId = battingTeam.id;
    } else if (team2Runs === target - 1) {
      resultText = "Match tied";
    } else {
      const margin = target - 1 - team2Runs;
      resultText = `${bowlingTeam.name} won by ${margin} run${margin === 1 ? "" : "s"}`;
      winnerId = bowlingTeam.id;
    }
    if (revised) resultText += " (DLS)";
    const changes = { status: "completed", result: resultText };
    if (revised) { changes.endType = "dls"; changes.dlsWinnerId = winnerId; }
    dispatch({ type: "UPDATE_MATCH", payload: { matchId, changes } });
    navigation.replace("Scorecard", { matchId });
  };

  // Innings 1 ending is detected from state (inningsBreak). Only the end of
  // the match needs to be handled here.
  const afterBall = (updatedInnings) => {
    const s = computeInningsSummary(updatedInnings);
    if (s.isInningsOver && match.currentInnings === 2) finishMatch(s);
  };

  // Shot type + wagon wheel can be switched off by the scorer to save time.
  // Modes: "all" runs, "boundaries" (4 and 6 only), "off". (Matches saved with the old "except" mode count as "all".)
  const savedMode = match.wagonMode === "except" ? "all" : match.wagonMode;
  const wheelMode = savedMode || (match.wagonWheel === false ? "off" : "all");
  const wheelOn = wheelMode !== "off";
  const wantsShot = (runs) =>
    runs > 0 && (wheelMode === "all" || (wheelMode === "boundaries" && (runs === 4 || runs === 6)));
  const hand = (match.batterHand || {})[summary.striker] === "L" ? "L" : "R";
  const setWheelMode = (mode) => dispatch({ type: "UPDATE_MATCH", payload: { matchId, changes: { wagonMode: mode, wagonWheel: mode !== "off" } } });
  const setWheelOn = (on) => setWheelMode(on ? "all" : "off");
  const setHand = (h) =>
    dispatch({ type: "UPDATE_MATCH", payload: { matchId, changes: { batterHand: { ...(match.batterHand || {}), [summary.striker]: h } } } });

  // May a ball be scored right now? Not while the new bowler is still to be chosen, not after the innings has ended,
  // and not for a second tap that follows the first within a fraction of a second.
  const canScore = () => {
    const base = baseInnings();
    if (needsNewBowler(base) || computeInningsSummary(base).isInningsOver) return false;
    const now = Date.now();
    if (now - lastTapRef.current < 350) return false;
    lastTapRef.current = now;
    return true;
  };

  const record = (input) => {
    if (!canScore()) return;
    setUndoNote(null);
    afterBall(updateInnings((inn) => recordBall(inn, input)));
  };

  // Runs off the bat: with the wheel on, ask where the ball went first.
  const score = (runs) => {
    if (needsNewBowler(baseInnings())) return; // an over has just ended: choose the bowler first
    if (wantsShot(runs)) {
      setShotSel({ shot: null, zone: null });
      setShotSheet({ runs });
      return;
    }
    record({ runs });
  };

  const commitShot = (sel) => {
    const runs = shotSheet.runs;
    setShotSheet(null);
    record({ runs, shot: sel.shot, zone: sel.zone });
  };

  // ---- Overthrow ----
  const openOverthrow = () => {
    setOtType("bat");
    setOtBase(0);
    setOtRuns(null);
    setShotSel({ shot: null, zone: null });
    setOtOpen(true);
  };
  const commitOverthrow = () => {
    if (!otRuns) {
      Alert.alert("Choose the overthrow runs");
      return;
    }
    setOtOpen(false);
    record({
      runs: otBase,
      extraType: otType === "bat" ? null : otType,
      overthrow: otRuns,
      overthrowType: otType,
      ...(otType === "bat" && wheelOn ? { shot: shotSel.shot, zone: shotSel.zone } : {}),
    });
  };

  // Extras can carry more than 1 run: tap the extra, then choose how many runs.
  const openExtra = (type) => {
    setNbRunType("bat");
    setExtraPicker(type);
  };

  const commitExtra = (n) => {
    const type = extraPicker;
    if (!type) return;
    setExtraPicker(null);
    const input = type === "noball" ? { runs: n, extraType: "noball", noBallRunType: nbRunType } : { runs: n, extraType: type };
    record(input);
  };

  const openWicketModal = () => {
    setDismissalType(null);
    setNewBatsmanId(null);
    setFielderId(null);
    setOutZone(null);
    setFielder2Id(null);
    setDismissedWho("striker");
    setRoRuns(0);
    setWicketModal(true);
  };

  // Choosing "Stumped" pre-selects the wicketkeeper (if one is set).
  const chooseDismissal = (d) => {
    setDismissalType(d);
    setFielder2Id(null);
    setFielderId(d === "Stumped" && innings.keeperId ? innings.keeperId : null);
  };

  const confirmWicket = () => {
    if (!dismissalType) {
      Alert.alert("Select how the batsman was dismissed");
      return;
    }
    // Nobody left to come in (10th wicket, or a short-handed side): the innings simply ends.
    const needsNewBatsman = summary.wickets < 9 && availableNewBatsmen.length > 0;
    if (needsNewBatsman && !newBatsmanId) {
      Alert.alert("Select the incoming batsman");
      return;
    }
    if (!canScore()) { setWicketModal(false); return; }
    setUndoNote(null);
    const runOut = dismissalType === "Run Out";
    const updated = updateInnings((inn) =>
      recordBall(inn, {
        runs: runOut ? roRuns : 0,
        isWicket: true,
        dismissalType,
        dismissedId: runOut ? (dismissedWho === "nonStriker" ? summary.nonStriker : summary.striker) : null,
        fielderId: FIELDER_PROMPT[dismissalType] ? fielderId : null,
        fielder2Id: runOut && fielderId && fielder2Id && fielder2Id !== fielderId ? fielder2Id : null,
        outZone: dismissalType === "Caught" || runOut ? outZone : null,
        newBatsmanId: needsNewBatsman ? newBatsmanId : null,
        lastWicket: !needsNewBatsman,
      })
    );
    setWicketModal(false);
    afterBall(updated);
  };

  // ---- Bowler: pick after an over, or change at any time ----
  const openChangeBowler = () => {
    setPendingBowlerId(null);
    setChangeBowlerOpen(true);
  };
  const closeChangeBowler = () => {
    setPendingBowlerId(null);
    setChangeBowlerOpen(false);
  };
  const confirmBowler = () => {
    if (!pendingBowlerId) {
      Alert.alert("Select a bowler");
      return;
    }
    // The bowler of the last over can't bowl the next one (unless he is the only bowler).
    if (mustPickBowler && bowlerOpts[pendingBowlerId] && bowlerOpts[pendingBowlerId].blocked) {
      Alert.alert("Choose another bowler", "The bowler of the last over can't bowl the next one.");
      return;
    }
    // Choosing the bowler already bowling (when changing) does nothing.
    if (mustPickBowler || pendingBowlerId !== summary.currentBowlerId) {
      if (mustPickBowler && !needsNewBowler(baseInnings())) { closeChangeBowler(); return; } // already chosen (double tap)
      setUndoNote(null);
      updateInnings((inn) => setBowler(inn, pendingBowlerId));
    }
    closeChangeBowler();
  };

  // ---- Strike ----
  // The scorer can change strike at any time. A reason is optional.
  const openChangeStrike = () => {
    setStrikeChip(null);
    setStrikeNote("");
    setStrikeModal(true);
  };
  const confirmStrike = () => {
    const reason = [strikeChip, strikeNote.trim()].filter(Boolean).join(": ");
    setStrikeModal(false);
    setUndoNote(null);
    updateInnings((inn) => swapStrike(inn, reason));
  };

  // ---- Batter: put a different batter at the crease (wrong batter picked) ----
  const openChangeBatter = () => {
    setCbRole("striker");
    setCbNew(null);
    setBatterOpen(true);
  };
  const confirmBatter = () => {
    if (!cbNew) {
      Alert.alert("Select the batter who should be at the crease");
      return;
    }
    setBatterOpen(false);
    setUndoNote(null);
    updateInnings((inn) => changeBatter(inn, cbRole, cbNew, ""));
  };
  // anyone in the batting squad who is not out and not at the other end
  const batterChoices = battingRoster.filter(
    (p) => !summary.batsmenStats[p.id]?.out && p.id !== (cbRole === "striker" ? summary.nonStriker : summary.striker) && p.id !== (cbRole === "striker" ? summary.striker : summary.nonStriker)
  );

  // ---- Undo ----
  const undo = () => {
    const last = innings.balls[innings.balls.length - 1];
    if (!last && match.currentInnings === 2) {
      // nothing bowled yet in innings 2: go back to the end of innings 1 (where Undo can take its last ball back)
      dispatch({ type: "UPDATE_MATCH", payload: { matchId, changes: { currentInnings: 1, innings2: null } } });
      setUndoNote("start of innings 2");
      return;
    }
    if (!last) {
      Alert.alert("Nothing to undo");
      return;
    }
    setUndoNote(describeEntry(last, nameOf));
    updateInnings((inn) => undoLastBall(inn));
  };

  const startSecondInnings = () => {
    if (!ni2Striker || !ni2NonStriker || ni2Striker === ni2NonStriker || !ni2Bowler) {
      Alert.alert("Pick two openers and a bowler");
      return;
    }
    const innings2 = createInnings({
      battingTeamId: innings.bowlingTeamId,
      bowlingTeamId: innings.battingTeamId,
      strikerId: ni2Striker,
      nonStrikerId: ni2NonStriker,
      bowlerId: ni2Bowler,
      totalOvers: match.innings2Overs || match.overs,
      target: targetForNewInnings(match, match.innings2Overs || match.overs),
      keeperId: keeperOf(match, innings.battingTeamId),
    });
    dispatch({ type: "UPDATE_MATCH", payload: { matchId, changes: { currentInnings: 2, innings2 } } });
    setNi2Striker(null);
    setNi2NonStriker(null);
    setNi2Bowler(null);
  };

  const inn2BattingSquad = squadIds(match, teams, innings.bowlingTeamId);
  const inn2BowlingSquad = squadIds(match, teams, innings.battingTeamId);
  const inn2BattingRoster = poolOf(inn2BattingSquad, inn2BowlingSquad);
  const inn2BowlingRoster = poolOf(inn2BowlingSquad, inn2BattingSquad);

  return (
    <View style={styles.container}>
      <SponsorBanner tournament={tournament} place={matchPlace(match, tournament)} />

      <ScrollView contentContainerStyle={{ padding: spacing.sm }}>
        <Card style={[styles.scoreCard, styles.tight]}>
          <Text style={styles.matchLabel}>
            {battingTeam?.name} vs {bowlingTeam?.name} · {innings.totalOvers} overs{innings.totalOvers !== match.overs ? ` (reduced from ${match.overs})` : ""}
          </Text>
          <Text style={styles.bigScore}>
            {summary.totalRuns}/{summary.wickets} <Text style={styles.oversText}>({summary.oversDisplay} ov)</Text>
          </Text>
          {innings.target != null && (
            <Text style={styles.target}>
              Target {innings.target} · Need {Math.max(innings.target - summary.totalRuns, 0)} runs from{" "}
              {Math.max(innings.totalOvers * 6 - summary.legalBallCount, 0)} balls
            </Text>
          )}
          {match.currentInnings === 2 ? <DlsStrip match={match} /> : null}
          {views != null ? <Text style={styles.views}>👁 {views} {views === 1 ? "view" : "views"}</Text> : null}
        </Card>

        <Card style={styles.tight}>
          <Row label="🏏 Striker" textProps={nameProps(summary.striker)} name={`${strikerName} *`} extra={`${strikerStats.runs} (${strikerStats.balls})`} />
          <Row label="Non-striker" textProps={nameProps(summary.nonStriker)} name={nonStrikerName} extra={`${nonStrikerStats.runs} (${nonStrikerStats.balls})`} />
          <Row
            label="🎯 Bowler"
            textProps={nameProps(summary.currentBowlerId)}
            name={bowlerName}
            extra={`${bowlerStats.wickets}/${bowlerStats.runs} (${Math.floor(bowlerStats.balls / 6)}.${bowlerStats.balls % 6})`}
          />
          <View style={styles.quickRow}>
            <QuickButton label="⇄ Change Strike" onPress={openChangeStrike} />
            <QuickButton label="🎯 Change Bowler" onPress={openChangeBowler} />
            <QuickButton label="🏏 Change Batter" onPress={openChangeBatter} />
            <QuickButton label="🛠 Match tools" onPress={() => setToolsOpen(true)} />
            {access.correctionSides(match).length ? (
              <QuickButton label="🛠 Fix an over" onPress={() => navigation.navigate("Corrections", { matchId, tab: "bowler", innings: match.currentInnings })} />
            ) : null}
          </View>
          {lastStrikeChange ? (
            <Text style={styles.strikeLine}>
              ⇄ Strike changed by scorer{lastStrikeChange.reason ? `: ${lastStrikeChange.reason}` : ""}
            </Text>
          ) : null}
        </Card>

        {undoNote ? (
          <View style={[styles.undoNote, { flexDirection: "row", alignItems: "center" }]}>
            <Text style={[styles.undoNoteText, { flex: 1 }]}>↩️ Undid: {undoNote}. Check striker and bowler above.</Text>
            <Pressable onPress={() => setUndoNote(null)} hitSlop={8}>
              <Text style={{ color: colors.textMuted, fontWeight: "700" }}>Dismiss</Text>
            </Pressable>
          </View>
        ) : null}

        <Card style={styles.tight}>
          <Text style={styles.overLine} numberOfLines={1}>
            {overLines.length ? (
              <>
                <Text style={styles.overNo}>Ov {overLines[0].over}: </Text>
                {overLines[0].tokens.length > MAX_TOKENS ? "… " : ""}
                {overLines[0].tokens.slice(-MAX_TOKENS).map((t, j, arr) => (
                  <Text key={j} style={j === arr.length - 1 ? styles.lastBall : undefined}>
                    {t}{j < arr.length - 1 ? ", " : ""}
                  </Text>
                ))}
              </>
            ) : (
              <Text style={styles.overNo}>Ov 1: no balls yet</Text>
            )}
          </Text>
        </Card>

        <Card style={styles.tight}>
          <View style={styles.modeRow}>
            <Text style={styles.wheelToggleText}>🎯 Shots:</Text>
            {[["all", "All"], ["boundaries", "4 & 6"], ["off", "Off"]].map(([k, label]) => (
              <Pressable key={k} onPress={() => setWheelMode(k)} style={[styles.wheelToggle, wheelMode === k && styles.wheelToggleOn]}>
                <Text style={[styles.wheelToggleText, wheelMode === k && { color: "#fff" }]}>{label}</Text>
              </Pressable>
            ))}
            <View style={{ marginLeft: "auto" }}>
              <TransferScoring match={match} compact onTransferred={() => navigation.replace("Scorecard", { matchId })} />
            </View>
          </View>
          <View style={styles.runBlock}>
            {[[0, 1, 2], [3, 4, 6]].map((row) => (
              <View key={row.join("")} style={styles.runRow}>
                {row.map((r) => (
                  <FlashPressable key={r} onPress={() => score(r)} style={[styles.runButtonBig, (r === 4 || r === 6) && styles.boundaryButton]}>
                    {(lit) => <Text style={[styles.runButtonBigText, ((r === 4 || r === 6) || lit) && { color: "#fff" }]}>{r}</Text>}
                  </FlashPressable>
                ))}
              </View>
            ))}
          </View>

          <View style={styles.extrasRow}>
            <ExtraButton label="Wide" onPress={() => openExtra("wide")} />
            <ExtraButton label="No Ball" onPress={() => openExtra("noball")} />
            <ExtraButton label="Bye" onPress={() => openExtra("bye")} />
            <ExtraButton label="Leg Bye" onPress={() => openExtra("legbye")} />
            <ExtraButton label="Overthrow" onPress={openOverthrow} />
          </View>

          <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm }}>
            <Button title="🔴 Wicket" variant="danger" onPress={openWicketModal} style={{ flex: 1, paddingVertical: 12 }} />
            <Button title="↩️ Undo" variant="outline" onPress={undo} style={{ flex: 1, paddingVertical: 12 }} />
          </View>
        </Card>
      </ScrollView>

      {renameModal}
      <MatchTools visible={toolsOpen} onClose={() => setToolsOpen(false)} match={match} onEnded={() => navigation.replace("Scorecard", { matchId })} />

      <Modal visible={wicketModal} transparent animationType="slide" onRequestClose={() => setWicketModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { paddingBottom: spacing.lg + insets.bottom }]}>
            <ScrollView>
              <Text style={typography.h3}>{dismissalType === "Run Out" ? "Run out" : `How was ${strikerName} out?`}</Text>
              <View style={styles.chipRow}>
                {DISMISSAL_TYPES.map((d) => (
                  <Pressable key={d} onPress={() => chooseDismissal(d)} style={[styles.chip, dismissalType === d && styles.chipActive]}>
                    <Text style={[styles.chipText, dismissalType === d && { color: "#fff" }]}>{d}</Text>
                  </Pressable>
                ))}
              </View>

              {dismissalType === "Run Out" ? (
                <>
                  <Text style={[typography.h3, { marginTop: spacing.md }]}>Who was run out?</Text>
                  <View style={styles.chipRow}>
                    {[["striker", `${strikerName} (striker)`], ["nonStriker", `${nonStrikerName} (non-striker)`]].map(([k, label]) => (
                      <Pressable key={k} onPress={() => setDismissedWho(k)} style={[styles.chip, dismissedWho === k && styles.chipActive]}>
                        <Text style={[styles.chipText, dismissedWho === k && { color: "#fff" }]}>{label}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <Text style={[typography.h3, { marginTop: spacing.md }]}>Runs completed before the run out</Text>
                  <View style={styles.chipRow}>
                    {[0, 1, 2, 3].map((n) => (
                      <Pressable key={n} onPress={() => setRoRuns(n)} style={[styles.chip, roRuns === n && styles.chipActive]}>
                        <Text style={[styles.chipText, roRuns === n && { color: "#fff" }]}>{n}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <Text style={[typography.h3, { marginTop: spacing.md }]}>Run out by: Player 1 (optional)</Text>
                  <View style={styles.chipRow}>
                    {bowlingRoster.map((p) => (
                      <Pressable key={p.id} onPress={() => { setFielderId(fielderId === p.id ? null : p.id); if (fielder2Id === p.id) setFielder2Id(null); }} style={[styles.chip, fielderId === p.id && styles.chipActive]}>
                        <Text style={[styles.chipText, fielderId === p.id && { color: "#fff" }]}>{p.name}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <Text style={[typography.h3, { marginTop: spacing.md }]}>Player 2 (optional)</Text>
                  <View style={styles.chipRow}>
                    {bowlingRoster.filter((p) => p.id !== fielderId).map((p) => (
                      <Pressable key={p.id} disabled={!fielderId} onPress={() => setFielder2Id(fielder2Id === p.id ? null : p.id)} style={[styles.chip, fielder2Id === p.id && styles.chipActive, !fielderId && styles.chipDisabled]}>
                        <Text style={[styles.chipText, fielder2Id === p.id && { color: "#fff" }]}>{p.name}</Text>
                      </Pressable>
                    ))}
                  </View>
                  {!fielderId ? <Text style={[typography.muted, { marginTop: spacing.xs }]}>Choose Player 1 first to add a second player.</Text> : null}
                </>
              ) : FIELDER_PROMPT[dismissalType] ? (
                <>
                  <Text style={[typography.h3, { marginTop: spacing.md }]}>{FIELDER_PROMPT[dismissalType]}</Text>
                  <View style={styles.chipRow}>
                    {bowlingRoster.map((p) => (
                      <Pressable key={p.id} onPress={() => setFielderId(fielderId === p.id ? null : p.id)} style={[styles.chip, fielderId === p.id && styles.chipActive]}>
                        <Text style={[styles.chipText, fielderId === p.id && { color: "#fff" }]}>{p.name}</Text>
                      </Pressable>
                    ))}
                  </View>
                  {dismissalType === "Caught" && fielderId && fielderId === summary.currentBowlerId ? (
                    <Text style={[typography.muted, { marginTop: spacing.xs }]}>Caught and bowled</Text>
                  ) : null}
                </>
              ) : null}

              {dismissalType === "Caught" || dismissalType === "Run Out" ? (
                <>
                  <Text style={[typography.h3, { marginTop: spacing.md }]}>{dismissalType === "Caught" ? "Where was the catch taken? (optional)" : "Where did the run out happen? (optional)"}</Text>
                  <View style={styles.chipRow}>
                    {OUT_ZONES.map((z) => (
                      <Pressable key={z.key} onPress={() => setOutZone(outZone === z.key ? null : z.key)} style={[styles.chip, outZone === z.key && styles.chipActive]}>
                        <Text style={[styles.chipText, outZone === z.key && { color: "#fff" }]}>{z.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              ) : null}

              {summary.wickets < 9 && availableNewBatsmen.length === 0 && (
                <Text style={[typography.muted, { marginTop: spacing.md }]}>No batters left to come in - the innings will end after this wicket.</Text>
              )}
              {summary.wickets < 9 && availableNewBatsmen.length > 0 && (
                <>
                  <Text style={[typography.h3, { marginTop: spacing.md }]}>Incoming batsman</Text>
                  <View style={styles.chipRow}>
                    {availableNewBatsmen.map((p) => (
                      <Pressable key={p.id} onPress={() => setNewBatsmanId(p.id)} style={[styles.chip, newBatsmanId === p.id && styles.chipActive]}>
                        <Text style={[styles.chipText, newBatsmanId === p.id && { color: "#fff" }]}>{p.name}</Text>
                      </Pressable>
                    ))}
                    {availableNewBatsmen.length === 0 && <Text style={typography.muted}>No more players available on roster.</Text>}
                  </View>
                </>
              )}

            </ScrollView>
              <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.md }}>
                <Button title="Cancel" variant="outline" onPress={() => setWicketModal(false)} style={{ flex: 1 }} />
                <Button title="Confirm Out" variant="danger" onPress={confirmWicket} style={{ flex: 1 }} />
              </View>
          </View>
        </View>
      </Modal>

      {/* Change batter */}
      <Modal visible={batterOpen} transparent animationType="slide" onRequestClose={() => setBatterOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { paddingBottom: spacing.lg + insets.bottom }]}>
            <ScrollView>
              <Text style={typography.h3}>Change batter</Text>
              <Text style={typography.muted}>Use this when the wrong batter was picked. The batter you replace is not out and keeps his runs.</Text>

              <Text style={[typography.label, { marginTop: spacing.md }]}>WHO IS BEING REPLACED?</Text>
              <View style={styles.chipRow}>
                {[["striker", `${strikerName} (striker)`], ["nonStriker", `${nonStrikerName} (non-striker)`]].map(([k, label]) => (
                  <Pressable key={k} onPress={() => { setCbRole(k); setCbNew(null); }} style={[styles.chip, cbRole === k && styles.chipActive]}>
                    <Text style={[styles.chipText, cbRole === k && { color: "#fff" }]}>{label}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[typography.label, { marginTop: spacing.md }]}>NEW BATTER</Text>
              <View style={styles.chipRow}>
                {batterChoices.map((p) => (
                  <Pressable key={p.id} onPress={() => setCbNew(p.id)} style={[styles.chip, cbNew === p.id && styles.chipActive]}>
                    <Text style={[styles.chipText, cbNew === p.id && { color: "#fff" }]}>{p.name}</Text>
                  </Pressable>
                ))}
                {batterChoices.length === 0 ? <Text style={typography.muted}>No other batter is available.</Text> : null}
              </View>

              <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.md }}>
                <Button title="Cancel" variant="outline" onPress={() => setBatterOpen(false)} style={{ flex: 1 }} />
                <Button title="Change batter" onPress={confirmBatter} style={{ flex: 1 }} />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Wicketkeeper */}
      <Modal visible={keeperModal} transparent animationType="slide" onRequestClose={() => setKeeperModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { paddingBottom: spacing.lg + insets.bottom }]}>
            <Text style={typography.h3}>Who is the wicketkeeper?</Text>
            <Text style={typography.muted}>Used for stumpings and keeping stats. You can change it any time.</Text>
            <View style={styles.chipRow}>
              {bowlingRoster.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => {
                    updateInnings((inn) => setKeeper(inn, p.id));
                    setKeeperModal(false);
                  }}
                  style={[styles.chip, innings.keeperId === p.id && styles.chipActive]}
                >
                  <Text style={[styles.chipText, innings.keeperId === p.id && { color: "#fff" }]}>{p.name}</Text>
                </Pressable>
              ))}
            </View>
            <View style={{ height: spacing.md }} />
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <Button
                title="No keeper"
                variant="outline"
                onPress={() => {
                  updateInnings((inn) => setKeeper(inn, null));
                  setKeeperModal(false);
                }}
                style={{ flex: 1 }}
              />
              <Button title="Close" onPress={() => setKeeperModal(false)} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Change strike: reason is optional */}
      <Modal visible={strikeModal} transparent animationType="slide" onRequestClose={() => setStrikeModal(false)}>
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <View style={[styles.modalSheet, { paddingBottom: spacing.lg + insets.bottom }]}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={typography.h3}>Change strike</Text>
              <Text style={[typography.body, { marginTop: spacing.xs }]}>
                {strikerName} <Text style={typography.muted}>(on strike)</Text>  →  {nonStrikerName}
              </Text>

              <Text style={[typography.label, { marginTop: spacing.md }]}>REASON (OPTIONAL)</Text>
              <View style={styles.chipRow}>
                {STRIKE_REASONS.map((r) => (
                  <Pressable key={r} onPress={() => setStrikeChip(strikeChip === r ? null : r)} style={[styles.chip, strikeChip === r && styles.chipActive]}>
                    <Text style={[styles.chipText, strikeChip === r && { color: "#fff" }]}>{r}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                style={styles.noteInput}
                value={strikeNote}
                onChangeText={setStrikeNote}
                maxLength={90}
                placeholder="Add a note (optional)"
                placeholderTextColor={colors.textMuted}
              />

              <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.md }}>
                <Button title="Cancel" variant="outline" onPress={() => setStrikeModal(false)} style={{ flex: 1 }} />
                <Button title="Change Strike" onPress={confirmStrike} style={{ flex: 1 }} />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Shot + direction for runs off the bat (scorer can skip, or switch this off) */}
      <Modal visible={!!shotSheet} transparent animationType="slide" onRequestClose={() => setShotSheet(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { paddingBottom: spacing.lg + insets.bottom }]}>
            <ScrollView>
              <Text style={typography.h3}>{shotSheet ? `${shotSheet.runs} run${shotSheet.runs === 1 ? "" : "s"}` : ""} · {strikerName}</Text>
              <Text style={[typography.muted, { marginBottom: spacing.sm }]}>
                Tap a direction to save. Pick the shot first if you want it recorded too.{shotSel.shot || shotSel.zone ? `  ${shotLabel(shotSel.shot, shotSel.zone)}` : ""}
              </Text>
              <ShotPicker value={shotSel} onChange={setShotSel} hand={hand} onHand={setHand} onZonePress={(zone) => commitShot({ shot: shotSel.shot, zone })} />
              <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.md }}>
                <Button title="Skip" variant="outline" onPress={() => commitShot({ shot: null, zone: null })} style={{ flex: 1 }} />
                <Button title="Save shot only" onPress={() => commitShot(shotSel)} disabled={!shotSel.shot} style={{ flex: 1 }} />
              </View>
              <Pressable onPress={() => { setWheelMode("off"); commitShot({ shot: null, zone: null }); }} style={{ alignItems: "center", paddingVertical: spacing.md }}>
                <Text style={{ color: colors.textMuted, fontWeight: "700" }}>Turn off for the rest of the match (save time)</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Overthrow: runs run before it, the overthrow runs, and how they are credited */}
      <Modal visible={otOpen} transparent animationType="slide" onRequestClose={() => setOtOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { paddingBottom: spacing.lg + insets.bottom }]}>
            <ScrollView>
              <Text style={typography.h3}>Overthrow</Text>
              <Text style={typography.muted}>The runs after a misfield or bad throw are added to the runs already run. Choose how they are credited.</Text>

              <Text style={[typography.label, { marginTop: spacing.md }]}>OVERTHROW RUNS COME FROM</Text>
              <View style={styles.chipRow}>
                {[["bat", "Off the bat"], ["bye", "Byes"], ["legbye", "Leg byes"]].map(([k, label]) => (
                  <Pressable key={k} onPress={() => setOtType(k)} style={[styles.chip, otType === k && styles.chipActive]}>
                    <Text style={[styles.chipText, otType === k && { color: "#fff" }]}>{label}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[typography.label, { marginTop: spacing.md }]}>RUNS RUN BEFORE THE OVERTHROW</Text>
              <View style={styles.chipRow}>
                {[0, 1, 2, 3, 4].map((n) => (
                  <Pressable key={n} onPress={() => setOtBase(n)} style={[styles.chip, otBase === n && styles.chipActive]}>
                    <Text style={[styles.chipText, otBase === n && { color: "#fff" }]}>{n}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[typography.label, { marginTop: spacing.md }]}>OVERTHROW RUNS</Text>
              <View style={styles.chipRow}>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <Pressable key={n} onPress={() => setOtRuns(n)} style={[styles.chip, otRuns === n && styles.chipActive]}>
                    <Text style={[styles.chipText, otRuns === n && { color: "#fff" }]}>+{n}</Text>
                  </Pressable>
                ))}
              </View>
              {otRuns ? (
                <Text style={[typography.body, { marginTop: spacing.md, fontWeight: "700" }]}>
                  {otBase + otRuns} runs in total ({otType === "bat" ? "to the batter" : otType === "bye" ? "byes" : "leg byes"})
                </Text>
              ) : null}

              {otType === "bat" && wheelOn ? (
                <View style={{ marginTop: spacing.md }}>
                  <ShotPicker value={shotSel} onChange={setShotSel} hand={hand} onHand={setHand} />
                </View>
              ) : null}

              <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.md }}>
                <Button title="Cancel" variant="outline" onPress={() => setOtOpen(false)} style={{ flex: 1 }} />
                <Button title="Add runs" onPress={commitOverthrow} style={{ flex: 1 }} />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Extras: choose how many runs */}
      <Modal visible={!!extraPicker} transparent animationType="slide" onRequestClose={() => setExtraPicker(null)}>
        <View style={styles.modalBackdrop}>
          <ScrollView style={styles.modalSheet} contentContainerStyle={{ paddingBottom: spacing.md }} keyboardShouldPersistTaps="handled">
            {extraPicker ? (
              <>
                <Text style={typography.h3}>{EXTRA_INFO[extraPicker].title}</Text>
                <Text style={typography.muted}>{EXTRA_INFO[extraPicker].hint}</Text>

                {extraPicker === "noball" ? (
                  <View style={[styles.chipRow, { marginTop: spacing.md }]}>
                    {NB_TYPES.map((o) => (
                      <Pressable key={o.value} onPress={() => setNbRunType(o.value)} style={[styles.chip, nbRunType === o.value && styles.chipActive]}>
                        <Text style={[styles.chipText, nbRunType === o.value && { color: "#fff" }]}>{o.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                <View style={[styles.runGrid, { marginTop: spacing.md }]}>
                  {extraOptions(extraPicker, nbRunType).map((n) => {
                    const penalty = EXTRA_INFO[extraPicker].penalty;
                    return (
                      <FlashPressable key={n} onPress={() => commitExtra(n)} style={styles.extraChoice}>
                        {(lit) => (
                          <>
                            <Text style={[styles.runButtonText, lit && { color: "#fff" }]}>{penalty ? `+${n}` : n}</Text>
                            <Text style={[styles.chipSub, lit && { color: "#fff" }]}>
                              {n + penalty} {n + penalty === 1 ? "run" : "runs"} total
                            </Text>
                          </>
                        )}
                      </FlashPressable>
                    );
                  })}
                </View>
              </>
            ) : null}
            <View style={{ height: spacing.md }} />
            <Button title="Cancel" variant="outline" onPress={() => setExtraPicker(null)} />
          </ScrollView>
        </View>
      </Modal>

      {/* Bowler: required after every over, optional "change" any other time */}
      <Modal visible={bowlerModalOpen} transparent animationType="slide" onRequestClose={() => !mustPickBowler && closeChangeBowler()}>
        <View style={styles.modalBackdrop}>
          <ScrollView style={styles.modalSheet} contentContainerStyle={{ paddingBottom: spacing.md }}>
            {mustPickBowler ? (
              <>
                <Text style={typography.h3}>Over {summary.currentOverIndex} complete: who bowls next?</Text>
                <Text style={typography.muted}>
                  {summary.totalRuns}/{summary.wickets} after {summary.oversDisplay} overs
                </Text>
              </>
            ) : (
              <>
                <Text style={typography.h3}>Change bowler</Text>
                <Text style={typography.muted}>
                  Currently {bowlerName}. The new bowler takes the remaining balls of this over; balls already bowled stay with the original bowler.
                </Text>
              </>
            )}

            {bowlingListMissing ? (
              <Text style={[styles.undoNoteText, { marginTop: spacing.sm }]}>
                No players are listed for {bowlingTeam?.name || "the bowling side"} in this match, so everyone else is shown. Pick the bowler, or add the squad later with Edit match details.
              </Text>
            ) : null}
            <View style={styles.chipRow}>
              {bowlingRoster.map((p) => {
                const blocked = bowlerOpts[p.id].blocked;
                const st = summary.bowlerStats[p.id];
                const ov = st ? `${Math.floor(st.balls / 6)}.${st.balls % 6} ov` : "0 ov";
                const active = pendingBowlerId === p.id;
                return (
                  <Pressable
                    key={p.id}
                    disabled={blocked}
                    onPress={() => setPendingBowlerId(p.id)}
                    style={[styles.bowlerChip, active && styles.chipActive, blocked && styles.chipDisabled]}
                  >
                    <Text style={[styles.chipText, active && { color: "#fff" }]}>{p.name}</Text>
                    <Text style={[styles.chipSub, active && { color: "#E3F1E9" }]}>{blocked ? bowlerOpts[p.id].why : ov}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={{ height: spacing.md }} />
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              {!mustPickBowler && <Button title="Cancel" variant="outline" onPress={closeChangeBowler} style={{ flex: 1 }} />}
              <Button title="Confirm Bowler" onPress={confirmBowler} style={{ flex: 1 }} />
            </View>
            {mustPickBowler && (
              <Pressable onPress={undo} style={{ alignItems: "center", marginTop: spacing.md }}>
                <Text style={{ color: colors.primary, fontWeight: "700" }}>↩️ Undo last ball instead</Text>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* Innings break: shown whenever innings 1 is over */}
      <Modal visible={inningsBreak} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <ScrollView style={styles.modalSheet}>
            <Text style={typography.h3}>Innings 1 complete: set up innings 2</Text>
            <Text style={typography.muted}>Target: {computeInningsSummary(match.innings1).totalRuns + 1} runs</Text>

            <Text style={[typography.h3, { marginTop: spacing.md }]}>Opening striker</Text>
            <View style={styles.chipRow}>
              {inn2BattingRoster.map((p) => (
                <Pressable key={p.id} disabled={p.id === ni2NonStriker} onPress={() => setNi2Striker(p.id)} style={[styles.chip, ni2Striker === p.id && styles.chipActive, p.id === ni2NonStriker && styles.chipDisabled]}>
                  <Text style={[styles.chipText, ni2Striker === p.id && { color: "#fff" }]}>{p.name}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={[typography.h3, { marginTop: spacing.md }]}>Non-striker</Text>
            <View style={styles.chipRow}>
              {inn2BattingRoster.map((p) => (
                <Pressable key={p.id} disabled={p.id === ni2Striker} onPress={() => setNi2NonStriker(p.id)} style={[styles.chip, ni2NonStriker === p.id && styles.chipActive, p.id === ni2Striker && styles.chipDisabled]}>
                  <Text style={[styles.chipText, ni2NonStriker === p.id && { color: "#fff" }]}>{p.name}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={[typography.h3, { marginTop: spacing.md }]}>Opening bowler</Text>
            <View style={styles.chipRow}>
              {inn2BowlingRoster.map((p) => (
                <Pressable key={p.id} onPress={() => setNi2Bowler(p.id)} style={[styles.chip, ni2Bowler === p.id && styles.chipActive]}>
                  <Text style={[styles.chipText, ni2Bowler === p.id && { color: "#fff" }]}>{p.name}</Text>
                </Pressable>
              ))}
            </View>

            <View style={{ height: spacing.md }} />
            <Button title="Start Innings 2" onPress={startSecondInnings} />
            <Pressable onPress={undo} style={{ alignItems: "center", marginTop: spacing.md, marginBottom: spacing.md }}>
              <Text style={{ color: colors.primary, fontWeight: "700" }}>↩️ Undo last ball instead</Text>
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function Row({ label, name, extra, textProps }) {
  return (
    <View style={styles.statRow}>
      <Text style={[typography.muted, { width: 96 }]} numberOfLines={1}>{label}</Text>
      <Text style={[typography.body, { flex: 1, textAlign: "left" }]} numberOfLines={1} {...(textProps || {})}>{name}</Text>
      <Text style={[typography.body, { fontWeight: "700" }]}>{extra}</Text>
    </View>
  );
}

function ExtraButton({ label, onPress }) {
  return (
    <FlashPressable onPress={onPress} style={styles.extraButton}>
      {(lit) => <Text style={[styles.extraButtonText, lit && { color: "#fff" }]} numberOfLines={1} adjustsFontSizeToFit>{label}</Text>}
    </FlashPressable>
  );
}

function QuickButton({ label, onPress }) {
  return (
    <FlashPressable onPress={onPress} style={styles.quickBtn}>
      {(lit) => <Text style={[styles.quickBtnText, lit && { color: "#fff" }]}>{label}</Text>}
    </FlashPressable>
  );
}

const styles = StyleSheet.create({
  modeRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs, marginBottom: spacing.xs },
  overLine: { fontSize: 14, color: colors.text, lineHeight: 20, height: 20, letterSpacing: 0.2 },
  overNo: { fontWeight: "800", color: colors.textMuted },
  lastBall: { fontWeight: "900", color: colors.primary, textDecorationLine: "underline" },
  container: { flex: 1, backgroundColor: colors.background },
  scoreCard: { alignItems: "center", backgroundColor: colors.primary },
  matchLabel: { color: "rgba(255,255,255,0.78)", fontSize: 13, fontWeight: "600", letterSpacing: 0.3 },
  bigScore: { color: "#fff", fontSize: 32, fontWeight: "800", letterSpacing: 0.5 },
  oversText: { fontSize: 16, fontWeight: "600" },
  target: { color: "#fff", fontSize: 12 },
  views: { color: colors.textMuted, fontSize: 12, fontWeight: "700", marginTop: 2 },
  statRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 2 },
  tight: { padding: spacing.sm, marginBottom: spacing.xs },
  quickRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border },
  quickBtn: { flex: 1, borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.primary + "12", borderRadius: radius.pill, paddingVertical: 4, paddingHorizontal: spacing.sm, alignItems: "center" },
  quickBtnText: { color: colors.primary, fontWeight: "700", fontSize: 12 },
  keeperRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  strikeLine: { marginTop: spacing.sm, color: colors.textMuted, fontSize: 12, fontStyle: "italic" },
  noteInput: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 2, fontSize: 15, color: colors.text, marginTop: spacing.md },
  undoNote: { backgroundColor: "#FFF8E1", borderColor: colors.accent, borderWidth: 1, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.xs },
  undoNoteText: { color: colors.text, fontSize: 13 },
  headRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: spacing.xs },
  wheelToggle: { borderWidth: 1, borderColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  wheelToggleOn: { backgroundColor: colors.primary },
  wheelToggleText: { color: colors.primary, fontWeight: "700", fontSize: 11 },
  runBlock: { gap: spacing.xs },
  runRow: { flexDirection: "row", gap: spacing.xs },
  runButtonBig: { flex: 1, height: 58, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.07, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  runButtonBigText: { fontSize: 26, fontWeight: "800", color: colors.text },
  runGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  runButton: { flex: 1, height: 52, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.07, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  boundaryButton: { backgroundColor: colors.accent, borderColor: colors.accent, shadowColor: colors.accent, shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  runButtonText: { fontSize: 22, fontWeight: "800", color: colors.text },
  extraChoice: { width: "31%", minWidth: 84, paddingVertical: spacing.md, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  extrasRow: { flexDirection: "row", gap: spacing.xs, marginTop: spacing.sm },
  extraButton: { flex: 1, borderWidth: 1, borderColor: colors.info, backgroundColor: colors.info + "10", borderRadius: radius.pill, paddingHorizontal: 2, paddingVertical: 9, alignItems: "center", justifyContent: "center" },
  extraButtonText: { color: colors.info, fontWeight: "700", fontSize: 12 },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(8,20,30,0.5)", justifyContent: "flex-end" },
  modalSheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.lg + 6, borderTopRightRadius: radius.lg + 6, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: -3 }, elevation: 12, padding: spacing.lg, maxHeight: "85%" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  bowlerChip: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, alignItems: "center", minWidth: 96 },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipDisabled: { opacity: 0.35 },
  chipText: { color: colors.text, fontWeight: "600" },
  chipSub: { color: colors.textMuted, fontSize: 11, marginTop: 1 },
});

export default withScorerGate(LiveScoringScreen);
