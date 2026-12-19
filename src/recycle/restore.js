// Can this deleted record be put back right now? Returns a plain sentence when not, otherwise null.
// A match needs both of its teams; everything else can come back (links to things that are gone are dropped).
export function restoreProblem(kind, data, all) {
  if (kind === "matches") {
    const gone = [data.teamAId, data.teamBId].filter((id) => !(all.teams || []).some((t) => t.id === id));
    if (gone.length) return "One of this match's teams has been deleted, and a scorecard needs both teams. Restore the team first (it's in the same list, or ask an admin), then restore the match.";
  }
  return null;
}
