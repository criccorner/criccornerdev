// One place that decides how a finished match turned out, so the scorecard, player stats, team records and the
// tournament table always agree.
//   { kind: "nr" }                         no result / abandoned (no winner, points shared)
//   { kind: "tied" }
//   { kind: "won", winnerId, byDls }
import { computeInningsSummary } from "./cricketEngine";

export const isAbandoned = (match) => !!match && (match.endType === "abandoned" || /^(no result|abandon)/i.test(match.result || ""));

export function resultOf(match) {
  if (!match || match.status !== "completed") return null;
  if (isAbandoned(match)) return { kind: "nr" };
  if (!match.innings1 || !match.innings2) return { kind: "nr" };
  if (match.endType === "dls") {
    // decided by the DLS par score, recorded when the match was ended (dlsWinnerId null = tie)
    return match.dlsWinnerId ? { kind: "won", winnerId: match.dlsWinnerId, byDls: true } : { kind: "tied", byDls: true };
  }
  const t1 = computeInningsSummary(match.innings1).totalRuns;
  const t2 = computeInningsSummary(match.innings2).totalRuns;
  if (t1 === t2) return { kind: "tied" };
  return { kind: "won", winnerId: t2 > t1 ? match.innings2.battingTeamId : match.innings1.battingTeamId };
}
