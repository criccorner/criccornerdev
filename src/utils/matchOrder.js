// How lists of matches are ordered.
const whenKey = (m) => `${String(m.date || "").slice(0, 10)} ${m.time || "00:00"}`;
const today = () => new Date().toISOString().slice(0, 10);

// Played matches: the one played most recently first.
export const byPlayed = (a, b) => whenKey(b).localeCompare(whenKey(a)) || String(b.completedAt || "").localeCompare(String(a.completedAt || ""));

// Matches still to be played ("scheduled"): the next one first; anything whose date has already passed goes after them.
export function bySchedule(a, b) {
  const t = today();
  const pa = String(a.date || "").slice(0, 10) < t;
  const pb = String(b.date || "").slice(0, 10) < t;
  if (pa !== pb) return pa ? 1 : -1;
  return pa ? whenKey(b).localeCompare(whenKey(a)) : whenKey(a).localeCompare(whenKey(b));
}
// Live matches: the latest start first.
export const byLive = (a, b) => whenKey(b).localeCompare(whenKey(a));
