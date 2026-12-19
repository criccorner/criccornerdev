import { rest } from "../cloud/api";

export const KEEP_DAYS = 30; // what a person sees in Profile > Recycle Bin (30 days)
export const KINDS = ["players", "teams", "tournaments", "matches"];
export const KIND_LABEL = { players: "Player", teams: "Team", tournaments: "Tournament", matches: "Match" };
export const KIND_ICON = { players: "🧑", teams: "👥", tournaments: "🏆", matches: "🏏" };

const teamName = (teams, id) => ((teams || []).find((t) => t.id === id) || {}).name;

// The name to show for a deleted record.
export function recordTitle(kind, data, teams) {
  if (kind === "matches") return `${teamName(teams, data.teamAId) || "Team A"} vs ${teamName(teams, data.teamBId) || "Team B"}`;
  return data.name || "(no name)";
}

const clean = (s) => String(s || "").replace(/[^\p{L}\p{N}@._+\- ]/gu, "").trim();
const rows = (r) => (Array.isArray(r.json) ? r.json : []).filter((x) => x && x.data && x.data.id && KINDS.includes(x.kind));

// A person's own deleted records of the last 30 days (soft-deleted on the server, so they can come back). Older ones are not
// listed: they have to ask CricCorner Support.
export async function listMyDeleted({ uid }) {
  if (!uid) return [];
  const since = new Date(Date.now() - KEEP_DAYS * 86400000).toISOString();
  const r = await rest(`docs?select=kind,id,data,owner,updated_at&kind=in.(${KINDS.join(",")})&deleted=eq.true&owner=eq.${encodeURIComponent(uid)}&updated_at=gte.${encodeURIComponent(since)}&order=updated_at.desc&limit=200`);
  return rows(r);
}

// Admin only (the Admin Panel > All records search): every deleted record, however long ago, narrowed by the words typed.
// `kinds` limits the types. Players/teams/tournaments are searched on the server by the first word; every word is then checked here.
export async function searchDeleted({ text, kinds }) {
  const want = (kinds && kinds.length ? kinds : KINDS).filter((k) => KINDS.includes(k));
  const words = clean(text).toLowerCase().split(/\s+/).filter(Boolean);
  const out = [];
  const named = want.filter((k) => k !== "matches");
  if (named.length) {
    const w = words[0];
    const or = w ? `&or=(${["name", "email", "phone", "city", "cityLabel"].map((f) => `data->>${f}.ilike.*${w}*`).join(",")})` : "";
    const r = await rest(`docs?select=kind,id,data,owner,updated_at&kind=in.(${named.join(",")})&deleted=eq.true${or}&order=updated_at.desc&limit=200`);
    out.push(...rows(r));
  }
  if (want.includes("matches")) {
    const r = await rest(`docs?select=kind,id,data,owner,updated_at&kind=eq.matches&deleted=eq.true&order=updated_at.desc&limit=200`);
    out.push(...rows(r));
  }
  return out;
}

// Every typed word must appear in the record's text (names, contact details, city, and for matches the two team names).
export function matchesWords(row, text, teams) {
  const words = clean(text).toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const d = row.data;
  const hay = [recordTitle(row.kind, d, teams), d.name, d.email, d.phone, d.city, d.cityLabel, d.venue, d.date].filter(Boolean).join(" ").toLowerCase();
  return words.every((w) => hay.includes(w));
}
