// Report and block (see supabase/v36_moderation.sql). Apple requires both for apps with chat and user-posted content.
import { rest } from "../cloud/api";

const enc = encodeURIComponent;

// -> Set of user ids I have blocked
export async function myBlocks(me) {
  const r = await rest(`user_blocks?select=blocked&blocker=eq.${enc(me)}`);
  return new Set((Array.isArray(r.json) ? r.json : []).map((x) => x.blocked));
}
export async function blockUser(other) {
  await rest("user_blocks", { method: "POST", body: { blocked: other }, headers: { Prefer: "resolution=ignore-duplicates,return=minimal" } });
}
export async function unblockUser(me, other) {
  await rest(`user_blocks?blocker=eq.${enc(me)}&blocked=eq.${enc(other)}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
}

export const REASONS = ["Spam or scam", "Abusive or offensive", "Inappropriate content", "Wrong or misleading", "Something else"];

// kind: "chat" (targetId = the other person's user id) | "marketplace" (targetId = listing id)
export async function reportContent({ kind, targetId, targetUser, reason, details, context }) {
  await rest("content_reports", {
    method: "POST",
    body: { kind, target_id: String(targetId), target_user: targetUser || null, reason, details: details || null, context: context ? String(context).slice(0, 1500) : null },
    headers: { Prefer: "return=minimal" },
  });
}

// Admin: open reports first
export async function fetchReports(status = "open") {
  const r = await rest(`content_reports?select=*&status=eq.${enc(status)}&order=created_at.desc&limit=200`);
  return Array.isArray(r.json) ? r.json : [];
}
export async function setReportStatus(id, status) {
  await rest(`content_reports?id=eq.${enc(id)}`, { method: "PATCH", body: { status }, headers: { Prefer: "return=minimal" } });
}
