// The four kinds of "Other Stats" a player can add from another app, and the fields of each.
// `alias` lists the wordings found in screenshots and spreadsheets (matched after tidying, see norm()).
export const CATEGORIES = [
  { key: "batting", label: "Batting" },
  { key: "bowling", label: "Bowling" },
  { key: "fielding", label: "Fielding" },
  { key: "captain", label: "Captain" },
];

const F = (key, label, alias, text = false) => ({ key, label, alias, text });

export const FIELDS = {
  batting: [
    F("mat", "Matches", ["mat", "matches", "match", "m"]),
    F("inns", "Innings", ["inns", "innings", "inn", "i"]),
    F("notOut", "Not out", ["notout", "no", "n o"]),
    F("runs", "Runs", ["runs", "run", "r"]),
    F("highest", "Highest", ["highest", "hs", "highscore", "highestscore", "best"], true),
    F("avg", "Average", ["avg", "average", "ave"]),
    F("sr", "Strike rate", ["sr", "strikerate", "s r"]),
    F("s30", "30s", ["30s", "30", "thirties"]),
    F("s50", "50s", ["50s", "50", "fifties"]),
    F("s100", "100s", ["100s", "100", "hundreds"]),
    F("s200", "200s", ["200s", "200"]),
    F("fours", "4s", ["4s", "fours"]),
    F("sixes", "6s", ["6s", "sixes"]),
    F("ducks", "Ducks", ["ducks", "duck"]),
    F("won", "Won", ["won", "wins", "win"]),
    F("loss", "Lost", ["loss", "lost", "losses"]),
  ],
  bowling: [
    F("mat", "Matches", ["mat", "matches", "match", "m"]),
    F("inns", "Innings", ["inns", "innings", "inn"]),
    F("overs", "Overs", ["overs", "over", "ov", "o"]),
    F("maidens", "Maidens", ["maidens", "maiden", "mdns", "mdn"]),
    F("runs", "Runs", ["runs", "run", "r"]),
    F("wkts", "Wickets", ["wkts", "wickets", "wicket", "wks", "w"]),
    F("best", "Best", ["best", "bbi", "bestbowling"], true),
    F("w3", "3 wkts", ["3wkts", "3w", "3wickets", "3wkt"]),
    F("w5", "5 wkts", ["5wkts", "5w", "5wickets", "5wkt"]),
    F("eco", "Economy", ["eco", "economy", "econ", "er"]),
    F("sr", "Strike rate", ["sr", "strikerate"]),
    F("avg", "Average", ["avg", "average", "ave"]),
    F("wd", "Wides", ["wd", "wides", "wide", "wd"]),
    F("nb", "No balls", ["nb", "noballs", "noball"]),
    F("dots", "Dot balls", ["dots", "dot", "dotballs"]),
    F("fours", "4s given", ["4s", "fours"]),
    F("sixes", "6s given", ["6s", "sixes"]),
  ],
  fielding: [
    F("mat", "Matches", ["mat", "matches", "match", "m"]),
    F("catches", "Catches", ["catches", "catch", "ct"]),
    F("cb", "Caught behind", ["cb", "caughtbehind", "c b"]),
    F("ro", "Run outs", ["ro", "runouts", "runout", "r o"]),
    F("st", "Stumpings", ["st", "stumpings", "stumping"]),
    F("asstRo", "Assisted run outs", ["asstro", "asstrunouts", "assistedrunouts", "assist ro", "asst r o"]),
    F("byes", "Byes", ["byes", "bye"]),
  ],
  captain: [
    F("mat", "Matches", ["mat", "matches", "match", "m"]),
    F("tossWon", "Toss won", ["tosswon", "tosswins", "toss"]),
    F("won", "Won", ["won", "wins", "win"]),
    F("loss", "Lost", ["loss", "lost", "losses"]),
    F("winPct", "Win %", ["win%", "winpct", "winpercent", "win percentage"]),
    F("lossPct", "Loss %", ["loss%", "losspct", "lossperc", "loss percentage"]),
  ],
};

// A tidy form of a label for matching: lower case, no spaces, dots or colons ("Asst. R/O" -> "asstro", "Win %" -> "win%").
export const norm = (s) => String(s || "").toLowerCase().replace(/[\s.:_\-\/]/g, "").trim();

export function findField(category, label) {
  const n = norm(label);
  if (!n) return null;
  return (FIELDS[category] || []).find((f) => f.alias.some((a) => norm(a) === n)) || null;
}

export const fieldLabel = (category, key) => ((FIELDS[category] || []).find((f) => f.key === key) || {}).label || key;

// Words that give a kind away.
const HINTS = {
  batting: ["notout", "highest", "hs", "ducks", "100s", "50s", "30s", "200s", "batting", "sr"],
  bowling: ["maidens", "wkts", "wickets", "eco", "economy", "overs", "dots", "wides", "wd", "nb", "bowling", "3wkts", "5wkts"],
  fielding: ["catches", "cb", "ro", "st", "stumpings", "asstro", "byes", "fielding", "runouts"],
  captain: ["tosswon", "win%", "loss%", "captain", "captaincy", "toss"],
};
export function detectCategory(labels) {
  const set = labels.map(norm);
  let best = null; let top = 0;
  for (const c of CATEGORIES) {
    const score = HINTS[c.key].reduce((n, h) => n + (set.includes(h) ? (h === "sr" || h === "toss" ? 0.5 : 1) : 0), 0);
    if (score > top) { top = score; best = c.key; }
  }
  return best;
}

// Matches won / lost worked out from the win % and loss % (captain tab). The two percentages are shares of the matches that had a
// result, so they add up to 100 and won + lost can never be more than the total matches.
// 171 matches, 58.82% / 41.18%  ->  100 won, 70 lost (170 had a result).
export function winLossFromPct(mat, winPct, lossPct) {
  const M = Math.floor(Number(mat));
  const w = Number(winPct); const l = Number(lossPct);
  if (!(M > 0) || !Number.isFinite(w) || !Number.isFinite(l)) return null;
  const close = (a, b) => Math.abs(a - b) < 0.0051;
  for (let D = M; D >= 1; D--) {
    const won = Math.round((w * D) / 100);
    const loss = D - won;
    if (won >= 0 && loss >= 0 && close((won / D) * 100, w) && close((loss / D) * 100, l)) return { won, loss };
  }
  // percentages that don't divide cleanly: round, then keep inside the total
  let won = Math.min(M, Math.round((w * M) / 100));
  let loss = Math.min(M - won, Math.round((l * M) / 100));
  return { won, loss };
}

// Fill in Won / Lost for a captain record when only the percentages are known; never above the number of matches.
export function withDerivedWinLoss(category, values) {
  const v = { ...(values || {}) };
  if (category !== "captain") return v;
  const has = (k) => v[k] !== undefined && v[k] !== "" && v[k] !== null;
  if (has("mat") && (has("winPct") || has("lossPct")) && !has("won") && !has("loss")) {
    const wp = has("winPct") ? Number(v.winPct) : 100 - Number(v.lossPct);
    const lp = has("lossPct") ? Number(v.lossPct) : 100 - Number(v.winPct);
    const r = winLossFromPct(v.mat, wp, lp);
    if (r) { v.won = r.won; v.loss = r.loss; }
  }
  return v;
}
// "Won + Lost is more than the matches played" style problems, in words ("" when fine).
export function winLossProblem(category, values) {
  const v = values || {};
  const n = (k) => (v[k] === undefined || v[k] === "" ? null : Number(v[k]));
  const mat = n("mat"); const won = n("won"); const loss = n("loss");
  if (mat == null) return "";
  if (won != null && won > mat) return `Won (${won}) is more than the matches played (${mat}).`;
  if (loss != null && loss > mat) return `Lost (${loss}) is more than the matches played (${mat}).`;
  if (won != null && loss != null && won + loss > mat) return `Won + Lost (${won + loss}) is more than the matches played (${mat}).`;
  return "";
}
