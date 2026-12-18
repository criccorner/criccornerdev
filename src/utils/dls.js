// Duckworth-Lewis-Stern style calculation for the 2nd innings, and for reducing overs in a match.
//
// IMPORTANT: the official DLS resource table is produced by the ICC's own software. This is an approximation of the
// Standard Edition built from its published shape (resources left for overs-to-go and wickets lost, scaled so that
// 50 overs with 10 wickets in hand = 100%). It follows the same rules (R1, R2, G50, par score, target), so it is
// close to the official figure, and fine for club cricket where both captains agree. It is not an ICC result.
import { computeInningsSummary } from "./cricketEngine";

// Resources left at 50 overs to go, by wickets already lost (0..9). 10 wickets lost = 0.
const R50 = [100, 93.4, 85.1, 74.9, 62.7, 49.0, 34.9, 22.0, 11.9, 4.7];
const K0 = 0.0272; // how fast resources fall as overs run out (no wickets lost)
const KW = 0.0035; // ... and a little faster with every wicket lost
export const G50 = 245; // average first-innings score in a 50-over match (Standard Edition)

// Percentage of a 50-over innings' resources left with `oversLeft` overs to go and `wickets` already lost.
export function resource(oversLeft, wickets) {
  const w = Math.max(0, Math.floor(wickets || 0));
  if (w >= 10) return 0;
  const u = Math.max(0, Math.min(50, oversLeft || 0));
  const k = K0 + KW * w;
  return (R50[w] * (1 - Math.exp(-k * u))) / (1 - Math.exp(-k * 50));
}

const oversLeftOf = (innings, legalBalls) => Math.max(0, (innings.totalOvers * 6 - legalBalls) / 6);
const startOvers = (innings) => (innings.startOvers != null ? innings.startOvers : innings.totalOvers);

// The score that would leave team 2 level with team 1, given the resources team 2 has used so far.
function parScore(s1, r1, used) {
  if (used <= r1) return (s1 * used) / r1;
  return s1 + (G50 * (used - r1)) / 100;
}

// Everything the 2nd innings needs. Returns null until the 2nd innings has started.
// `inn2Overs`: overs team 2 has been given if its innings object does not exist yet.
export function dlsState(match) {
  if (!match || !match.innings1 || !match.innings2) return null;
  const i1 = match.innings1;
  const i2 = match.innings2;
  const sum1 = computeInningsSummary(i1);
  const sum2 = computeInningsSummary(i2);
  const r1 = Math.max(0.1, resource(startOvers(i1), 0) - (i1.resourceLost || 0));
  const r2total = Math.max(0.1, resource(startOvers(i2), 0) - (i2.resourceLost || 0));
  const remaining = resource(oversLeftOf(i2, sum2.legalBallCount), sum2.wickets);
  const used = Math.max(0, Math.min(r2total, r2total - remaining));
  const s1 = sum1.totalRuns;
  const par = Math.floor(parScore(s1, r1, used) + 1e-9);
  const target = Math.floor(parScore(s1, r1, r2total) + 1e-9) + 1;
  const s2 = sum2.totalRuns;
  const ballsLeft = Math.max(0, i2.totalOvers * 6 - sum2.legalBallCount);
  return {
    s1, s2, r1: round1(r1), r2: round1(r2total), used: round1(used),
    par, target, ahead: s2 - par,
    ballsLeft, need: Math.max(0, target - s2),
    revised: Math.abs(r2total - r1) > 0.05, // false = same overs for both: the target is just score + 1
    overs2: i2.totalOvers, balls2: sum2.legalBallCount, wickets2: sum2.wickets,
  };
}

const round1 = (x) => Math.round(x * 10) / 10;

// Result if the match is ended now by the DLS method: { winner: 1|2|0, margin, text(names) }.
export function dlsResult(match) {
  const d = dlsState(match);
  if (!d) return null;
  if (d.s2 > d.par) return { winner: 2, margin: d.s2 - d.par, d };
  if (d.s2 < d.par) return { winner: 1, margin: d.par - d.s2, d };
  return { winner: 0, margin: 0, d };
}

export function dlsResultText(res, name1, name2) {
  if (!res) return "";
  if (res.winner === 0) return "Match tied (DLS)";
  const n = res.margin;
  const who = res.winner === 2 ? name2 : name1;
  return `${who} won by ${n} run${n === 1 ? "" : "s"} (DLS)`;
}

// Resources lost when an innings in progress is cut from `fromOvers` to `toOvers` after `legalBalls` bowled and `wickets` lost.
export function resourceLost(fromOvers, toOvers, legalBalls, wickets) {
  const b = legalBalls / 6;
  return Math.max(0, resource(fromOvers - b, wickets) - resource(toOvers - b, wickets));
}

// Changes (for UPDATE_MATCH) that cut an innings to `newOvers`. `which` is 1 or 2 (the innings object must exist), or
// "next" for an innings that has not started (stored on the match until the innings is created).
// `target` for innings 2 is recomputed so the chase ends at the revised target.
export function reduceOversChanges(match, which, newOvers) {
  const n = Math.max(1, Math.min(50, Math.floor(Number(newOvers) || 0)));
  const changes = {};
  if (which === "next") {
    changes.innings2Overs = n;
    return changes;
  }
  const key = which === 1 ? "innings1" : "innings2";
  const inn = match[key];
  if (!inn) return changes;
  const sum = computeInningsSummary(inn);
  const lost = resourceLost(inn.totalOvers, n, sum.legalBallCount, sum.wickets);
  changes[key] = { ...inn, startOvers: startOvers(inn), totalOvers: n, resourceLost: round1((inn.resourceLost || 0) + lost) };
  if (which === 2) {
    const d = dlsState({ ...match, innings2: changes.innings2 });
    if (d && d.revised) changes.innings2 = { ...changes.innings2, target: d.target };
  }
  return changes;
}

// Target for an innings 2 that is being created with `overs2` overs after team 1 scored in innings1 (null: plain score + 1).
export function targetForNewInnings(match, overs2) {
  if (!match.innings1) return null;
  const i1 = match.innings1;
  const s1 = computeInningsSummary(i1).totalRuns;
  const r1 = Math.max(0.1, resource(startOvers(i1), 0) - (i1.resourceLost || 0));
  const r2 = resource(overs2, 0);
  if (Math.abs(r2 - r1) <= 0.05) return s1 + 1;
  return Math.floor(parScore(s1, r1, r2) + 1e-9) + 1;
}

// DLS only decides a match once the 2nd innings has had enough overs: 5 overs in a game of 20 overs or fewer, 20 overs in a
// game of 21 to 50 overs. Less than that is "No result" (and shared points in a tournament).
export function minOversForDls(match) {
  const full = Number((match && match.overs) || (match && match.innings1 && match.innings1.startOvers) || 20);
  return full <= 20 ? 5 : 20;
}
export function dlsEligible(match) {
  const d = dlsState(match);
  const need = minOversForDls(match);
  if (!d) return { ok: false, need, faced: 0, d: null };
  const faced = Math.floor(d.balls2 / 6) + (d.balls2 % 6) / 10; // 4.3 means 4 overs 3 balls
  return { ok: d.balls2 >= need * 6, need, faced, d };
}
