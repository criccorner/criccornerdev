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
