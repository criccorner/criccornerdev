import { rest } from "../cloud/api";

// Rows are private to their owner (row level security). Only extracted numbers are stored, never a file.
export async function listOtherStats() {
  const r = await rest("other_stats?select=id,category,source,kind,stats,created_at&order=created_at.desc&limit=200");
  return Array.isArray(r.json) ? r.json : [];
}

export async function addOtherStats(drafts) {
  const rows = drafts.map((d) => ({ category: d.category, source: String(d.source || "Other app").trim().slice(0, 60) || "Other app", kind: d.kind || "screenshot", stats: d.values }));
  if (!rows.length) return;
  await rest("other_stats", { method: "POST", body: rows, headers: { Prefer: "return=minimal" } });
}

export async function deleteOtherStats(id) {
  await rest(`other_stats?id=eq.${encodeURIComponent(id)}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
}

// Another player's Other Stats, read-only. The server only answers for a player entry that belongs to a registered account
// (confirmed email or mobile number) and returns just the numbers; a placeholder player simply has none.
export async function listPlayerOtherStats(playerId) {
  if (!playerId) return [];
  const r = await rest("rpc/player_other_stats", { method: "POST", body: { p_player: String(playerId) } });
  return Array.isArray(r.json) ? r.json : [];
}
