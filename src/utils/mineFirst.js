// Lists show what you created first, then everything else. Players and teams: A to Z inside each group.
export const nameCmp = (a, b) => String((a && a.name) || "").localeCompare(String((b && b.name) || ""), undefined, { sensitivity: "base" });

// isMine: (item) => boolean. cmp: order inside a group (defaults to A-Z by name).
export function mineFirst(list, isMine, cmp = nameCmp) {
  return [...(list || [])].sort((a, b) => (isMine(a) ? 0 : 1) - (isMine(b) ? 0 : 1) || cmp(a, b));
}
export const idSet = (items) => new Set((items || []).map((x) => x.id));
