// What the "delete this match?" box says: the teams, the date and the status, and a much stronger warning for a
// completed match. Pure text, no React, so it can be tested.
const nameOf = (teams, id, fallback) => ((teams || []).find((t) => t.id === id) || {}).name || fallback;

export function matchFacts(match, teams) {
  const a = nameOf(teams, match.teamAId, "Team A");
  const b = nameOf(teams, match.teamBId, "Team B");
  const status = match.status === "completed" ? "Completed" : match.status === "live" ? "Live (being scored now)" : "Scheduled";
  const when = [match.date, match.time].filter(Boolean).join(" at ") || "date not set";
  return { a, b, status, when, completed: match.status === "completed", live: match.status === "live" };
}

export function deleteWarning(match, teams) {
  const f = matchFacts(match, teams);
  const head = `${f.a} vs ${f.b}\nDate: ${f.when}\nStatus: ${f.status}` + (f.completed && match.result ? `\nResult: ${match.result}` : "");
  if (f.completed) {
    return {
      strong: true,
      title: "Delete a COMPLETED match?",
      message: `${head}\n\nThis removes the scorecard, every ball and each player's stats from this match, for everyone. Check the teams and date above are the match you mean.\n\nIf you delete it by mistake, it can be restored within 30 days from Profile > Recycle Bin (30 days).`,
      confirmTitle: "Last check",
      confirmMessage: `Delete the completed match ${f.a} vs ${f.b} (${f.when})?`,
      confirmButton: "Yes, delete it",
    };
  }
  return {
    strong: false,
    title: f.live ? "Delete this live match?" : "Delete this match?",
    message: `${head}\n\n${f.live ? "Scoring so far will be lost. " : ""}It will be removed for everyone. You can restore it within 30 days from Profile > Recycle Bin (30 days).`,
  };
}
