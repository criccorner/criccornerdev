import { rest } from "../cloud/api";

// Counts this visit to a match scorecard (every visit counts, the same person again too) and returns the total.
// If the counting function isn't there yet, falls back to just reading the total. Returns null when offline.
export async function recordAndCountViews(matchId) {
  if (!matchId) return null;
  const num = (r) => (r && typeof r.json === "number" ? r.json : r && r.json != null && !isNaN(Number(r.json)) ? Number(r.json) : null);
  try {
    const n = num(await rest("rpc/record_match_view", { method: "POST", body: { m: String(matchId) } }));
    if (n != null) return n;
  } catch (e) { /* fall through */ }
  try {
    return num(await rest("rpc/match_view_count", { method: "POST", body: { m: String(matchId) } }));
  } catch (e) {
    return null;
  }
}

// Just the total, without counting a visit (used by the scoring screen and for refreshing while a match is live).
export async function readViews(matchId) {
  if (!matchId) return null;
  try {
    const r = await rest("rpc/match_view_count", { method: "POST", body: { m: String(matchId) } });
    const n = r && r.json != null ? Number(r.json) : NaN;
    return Number.isFinite(n) ? n : null;
  } catch (e) { return null; }
}
