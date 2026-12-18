import { CATEGORIES, FIELDS, findField, norm, detectCategory, withDerivedWinLoss } from "./schema";

const ALL_ALIASES = new Set(Object.values(FIELDS).flat().flatMap((f) => f.alias.map(norm)));
// "100s 200s 4s" / "Not out Runs" -> ["100s","200s","4s"]; null unless every word is a known label.
function labelWords(line) {
  const w = line.split(/\s+/); const out = [];
  for (let i = 0; i < w.length; i++) {
    if (i + 1 < w.length && ALL_ALIASES.has(norm(w[i] + w[i + 1])) && !ALL_ALIASES.has(norm(w[i]))) { out.push(w[i] + " " + w[i + 1]); i++; }
    else if (ALL_ALIASES.has(norm(w[i]))) out.push(w[i]);
    else return null;
  }
  return out;
}

// ---------- values ----------
// A number ("3070", "22.57", "58.82%"), a high score ("101*") or a best-bowling figure ("4/14").
const NUM = /^[+-]?\d+(\.\d+)?%?$/;
const HIGH = /^\d{1,3}\*?$/;
const BEST = /^\d{1,2}\s*[\/-]\s*\d{1,3}$/;
export function isValue(tok) {
  const t = String(tok).trim();
  return NUM.test(t) || BEST.test(t) || /^\d+\*$/.test(t);
}
const tidyValue = (tok, field) => {
  let t = String(tok).trim().replace(/\s+/g, "");
  if (field && field.text) return t.replace("-", "/");
  if (/^[+-]?\d+(\.\d+)?%$/.test(t)) t = t.slice(0, -1);
  const n = Number(t);
  return Number.isFinite(n) && /^[+-]?\d+(\.\d+)?$/.test(t) ? n : t;
};

// ---------- OCR text ----------
// Text from a screenshot arrives as lines such as "Runs", "3070", or "Runs 3070". Labels are matched to the number that
// sits next to them; the order (number above the label, or below) is worked out from the whole screenshot.
export function parseOcrText(text, forcedCategory) {
  const raw = String(text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const all = [];
  for (const l of raw) all.push(...splitInline(l));
  const words = all.map((t) => (t.kind === "pair" ? t.label : t.text));
  const category = forcedCategory || detectCategory([...words, ...raw]);
  if (!category) return { category: null, values: {}, unmatched: [] };

  // tag each token as label of this category / value / noise
  const toks = all.map((t) => {
    if (t.kind === "pair") return t;
    if (isValue(t.text)) return { kind: "value", text: t.text };
    const f = findField(category, t.text);
    if (f) return { kind: "label", text: t.text, field: f };
    return { kind: "noise", text: t.text };
  });
  const values = {};
  const used = new Set();
  const put = (field, tok) => { if (field && !(field.key in values)) values[field.key] = tidyValue(tok, field); };

  // "Runs 3070" on one line
  for (const t of toks) if (t.kind === "pair") { const f = findField(category, t.label); if (f) put(f, t.value); }

  // runs of labels / values (noise is skipped)
  const seq = toks.filter((t) => t.kind === "label" || t.kind === "value");
  const runs = [];
  for (const t of seq) {
    const last = runs[runs.length - 1];
    if (last && last.kind === t.kind) last.items.push(t); else runs.push({ kind: t.kind, items: [t] });
  }
  // orientation: do labels come before their values, or after?
  let before = 0; let after = 0;
  for (let i = 0; i + 1 < runs.length; i++) {
    if (runs[i].kind === runs[i + 1].kind || runs[i].items.length !== runs[i + 1].items.length) continue;
    if (runs[i].kind === "label") before++; else after++;
  }
  const labelsFirst = before >= after;
  for (let i = 0; i < runs.length; i++) {
    if (runs[i].kind !== "label") continue;
    const next = runs[i + 1] && runs[i + 1].kind === "value" ? i + 1 : -1;
    const prev = runs[i - 1] && runs[i - 1].kind === "value" ? i - 1 : -1;
    const order = labelsFirst ? [next, prev] : [prev, next];
    let pick = order.find((j) => j >= 0 && !used.has(j) && runs[j].items.length === runs[i].items.length);
    if (pick === undefined) pick = order.find((j) => j >= 0 && !used.has(j));
    if (pick === undefined) continue;
    used.add(pick);
    runs[i].items.forEach((l, k) => { const v = runs[pick].items[k]; if (v) put(l.field, v.text); });
  }
  const final = withDerivedWinLoss(category, values);
  const unmatched = (FIELDS[category] || []).filter((f) => !(f.key in final)).map((f) => f.key);
  return { category, values: final, unmatched };
}

function splitInline(line) {
  // "Runs 3070" / "Runs: 3070" / "3070 Runs" -> pair;  "Mat Inns Not out" etc. stay as separate tokens
  const bits = line.split(/\s+/);
  if (bits.length > 1 && bits.every((b) => isValue(b))) return bits.map((b) => ({ kind: "text", text: b }));
  const m1 = /^([A-Za-z][A-Za-z0-9 .\/%]*?)\s*[:=]?\s+(\d+(?:\.\d+)?%?\*?|\d{1,2}\s*[\/-]\s*\d{1,3})$/.exec(line);
  if (m1 && !isValue(m1[1])) return [{ kind: "pair", label: m1[1].trim(), value: m1[2] }];
  const m2 = /^(\d+(?:\.\d+)?%?\*?|\d{1,2}\s*[\/-]\s*\d{1,3})\s+([A-Za-z][A-Za-z0-9 .\/%]*)$/.exec(line);
  // "3 Wkts" / "5 Wkts" is the name of a column, not "3 wickets"
  if (m2 && !/^w(i?c)?k(e?t)?s?$/i.test(m2[2].trim())) return [{ kind: "pair", label: m2[2].trim(), value: m2[1] }];
  // several things on one line separated by wide gaps: split on 2+ spaces or tabs
  const parts = line.split(/\t|\s{2,}/).map((x) => x.trim()).filter(Boolean);
  if (parts.length > 1) return parts.flatMap(splitInline);
  const lw = labelWords(line);
  if (lw && lw.length > 1) return lw.map((t) => ({ kind: "text", text: t }));
  return [{ kind: "text", text: line }];
}

// ---------- CSV ----------
function splitCsvLine(line) {
  const out = []; let cur = ""; let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === "," || c === ";" || c === "\t") { out.push(cur.trim()); cur = ""; }
    else cur += c;
  }
  out.push(cur.trim());
  return out;
}

const catOf = (s) => {
  const n = norm(s);
  return (CATEGORIES.find((c) => norm(c.label) === n || norm(c.key) === n) || {}).key || null;
};

// Returns [{ category, values }] (one per kind found). Understands:
//   1) a header row of labels + a row of numbers          Mat,Inns,Runs / 174,170,3070
//   2) label,value rows                                    Runs,3070
//   3) category,label,value rows                           Batting,Runs,3070
//   plus "category" as the first column of shape 1.
export function parseCsv(text, forcedCategory) {
  const rows = String(text || "").replace(/^﻿/, "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map(splitCsvLine);
  if (!rows.length) return [];
  const results = {};
  const add = (cat, label, val, f0) => {
    const field = f0 || findField(cat, label);
    if (!field) return;
    results[cat] = results[cat] || { category: cat, values: {} };
    if (!(field.key in results[cat].values)) results[cat].values[field.key] = tidyValue(val, field);
  };
  const head = rows[0];
  const headCat = catOf(head[0]);
  // shape 3
  if (rows.every((r) => r.length >= 3) && rows.some((r) => catOf(r[0]))) {
    for (const r of rows) { const c = catOf(r[0]); if (c) add(c, r[1], r[2]); }
    return Object.values(results).map((r) => ({ ...r, values: withDerivedWinLoss(r.category, r.values) }));
  }
  // shape 1: header row of labels, values underneath
  const hits = (cells, cat) => cells.filter((c) => findField(cat, c)).length;
  const guess = (cells) => forcedCategory || detectCategory(cells);
  if (rows.length >= 2 && head.length >= 2) {
    const cat = headCat ? guess(head.slice(1)) && headCat : guess(head);
    const cells = headCat ? head.slice(1) : head;
    if (cat && hits(cells, cat) >= 2 && rows.slice(1).some((r) => r.some((x) => isValue(x)))) {
      const vals = headCat ? rows[1].slice(1) : rows[1];
      cells.forEach((lab, i) => { if (vals[i] !== undefined && vals[i] !== "") add(cat, lab, vals[i]); });
      return Object.values(results).map((r) => ({ ...r, values: withDerivedWinLoss(r.category, r.values) }));
    }
    // wide table with a "category" first column: first cell of each data row names the kind
    const catHeads = rows.slice(1).filter((r) => catOf(r[0]));
    if (catHeads.length) {
      const labs = head.slice(1);
      for (const r of catHeads) labs.forEach((lab, i) => { if (r[i + 1] !== undefined && r[i + 1] !== "") add(catOf(r[0]), lab, r[i + 1]); });
      return Object.values(results).map((r) => ({ ...r, values: withDerivedWinLoss(r.category, r.values) }));
    }
  }
  // shape 2: label,value rows
  const pairs = rows.filter((r) => r.length >= 2 && isValue(r[1]));
  if (pairs.length) {
    const cat = guess(pairs.map((r) => r[0]));
    if (cat) for (const r of pairs) add(cat, r[0], r[1]);
  }
  return Object.values(results).map((r) => ({ ...r, values: withDerivedWinLoss(r.category, r.values) }));
}

// ---------- OCR with positions ----------
// items: [{ text, x, y, w, h }]  (x, y = top-left of the line on the screenshot). In a tile layout each label has its number
// directly above (or below) it, in the same column. Matching by position avoids mixing up numbers when the text comes back in a
// different order from the way it is laid out.
export function parseOcrBoxes(items, forcedCategory) {
  const its = (items || []).filter((i) => i && i.text && Number.isFinite(i.x) && Number.isFinite(i.y)).map((i) => ({
    text: String(i.text).trim(), cx: i.x + (i.w || 0) / 2, cy: i.y + (i.h || 0) / 2, w: i.w || 1, h: i.h || 1,
  })).filter((i) => i.text);
  const fallback = parseOcrText(its.map((i) => i.text).join("\n"), forcedCategory);
  const category = fallback.category;
  if (!category) return fallback;

  const labels = []; const vals = [];
  for (const t of its) {
    const f = findField(category, t.text);
    if (isValue(t.text) && !f) vals.push(t);
    else if (f) labels.push({ ...t, field: f });
    else {
      // "174 Mat" in one box
      const m = /^(\S+)\s+(.+)$/.exec(t.text);
      const f2 = m && isValue(m[1]) ? findField(category, m[2]) : null;
      if (f2) labels.push({ ...t, field: f2, inline: m[1] });
    }
  }
  const values = {};
  // size of one tile cell: the typical gap between neighbouring labels in a row / the label height
  const place = (dir) => {
    const taken = new Set(); const out = {};
    const pairs = [];
    for (const l of labels) {
      if (l.inline) continue;
      for (let j = 0; j < vals.length; j++) {
        const v = vals[j];
        const dy = dir === "above" ? l.cy - v.cy : v.cy - l.cy;
        if (dy <= 0) continue;
        const dx = Math.abs(v.cx - l.cx);
        const colTol = Math.max(l.w, v.w) * 0.9;
        if (dx > colTol) continue;
        if (dy > Math.max(l.h, v.h) * 4) continue;
        pairs.push({ l, j, score: dy + dx * 2 });
      }
    }
    pairs.sort((a, b) => a.score - b.score);
    const usedL = new Set();
    for (const p of pairs) {
      if (usedL.has(p.l) || taken.has(p.j)) continue;
      usedL.add(p.l); taken.add(p.j);
      if (!(p.l.field.key in out)) out[p.l.field.key] = tidyValue(vals[p.j].text, p.l.field);
    }
    return out;
  };
  const above = place("above"); const below = place("below");
  const best = Object.keys(above).length >= Object.keys(below).length ? above : below;
  Object.assign(values, best);
  for (const l of labels) if (l.inline && !(l.field.key in values)) values[l.field.key] = tidyValue(l.inline, l.field);
  // anything not found by position falls back to the reading-order parser
  for (const k of Object.keys(fallback.values)) if (!(k in values) && Object.keys(best).length < 2) values[k] = fallback.values[k];
  const final = withDerivedWinLoss(category, values);
  const unmatched = (FIELDS[category] || []).filter((f) => !(f.key in final)).map((f) => f.key);
  return { category, values: final, unmatched };
}
