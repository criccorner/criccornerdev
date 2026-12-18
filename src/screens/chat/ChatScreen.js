import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, TextInput, ScrollView, Pressable, Keyboard, Alert, Platform, StyleSheet } from "react-native";
import { useKeyboardOverlap } from "../../utils/useKeyboardOverlap";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../auth/AuthContext";
import { colors, spacing, typography, radius } from "../../utils/theme";
import { fetchThread, sendMessage, markRead, resolveTarget } from "../../chat/store";
import { myBlocks, blockUser, unblockUser } from "../../chat/moderation";
import { askToReport } from "../../components/ReportSheet";

// One conversation. Open with { otherId, name } or with { kind: "players" | "teams", id, name } (we find who to message).
export default function ChatScreen({ route, navigation }) {
  const { user } = useAuth();
  const p = route.params || {};
  const [otherId, setOtherId] = useState(p.otherId || null);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState(p.otherId ? "ready" : "finding"); // finding | ready | none
  const scroll = useRef(null);
  const insets = useSafeAreaInsets();
  // Lifts the text box above the keyboard by measuring how much of this screen the keyboard covers.
  const { ref: boxRef, pad: kbPad, kbOpen } = useKeyboardOverlap();
  const [blocked, setBlocked] = useState(false); // I have blocked this person
  // The keyboard is handled by react-native-keyboard-controller (KeyboardAvoidingView below), which reads the real keyboard
  // size from Android / iOS itself. We only scroll to the newest message when the keyboard opens.
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => {
      setTimeout(() => scroll.current && scroll.current.scrollToEnd({ animated: true }), 120);
    });
    return () => show.remove();
  }, []);

  useEffect(() => {
    navigation.setOptions({ title: p.name ? `💬 ${p.name}` : "Chat" });
    if (otherId || !p.kind) return;
    let alive = true;
    resolveTarget(p.kind, p.id)
      .then((id) => { if (!alive) return; if (id) { setOtherId(id); setState("ready"); } else setState("none"); })
      .catch(() => { if (alive) setState("none"); });
    return () => { alive = false; };
  }, []);

  // "⋯" menu: report or block this person.
  useEffect(() => {
    if (!otherId) return;
    myBlocks(user.id).then((b) => setBlocked(b.has(otherId))).catch(() => {});
    navigation.setOptions({
      headerRight: () => (
        <Pressable onPress={menu} hitSlop={12} accessibilityRole="button" accessibilityLabel="Report or block" style={{ paddingHorizontal: 12 }}>
          <Text style={{ color: "#fff", fontSize: 24, fontWeight: "800" }}>⋯</Text>
        </Pressable>
      ),
    });
  }, [otherId, blocked, msgs.length]);

  const menu = () => {
    const recent = msgs.slice(-5).map((m) => `${m.from === user.id ? "me" : "them"}: ${m.body}`).join("\n");
    Alert.alert(p.name || "Chat", undefined, [
      { text: "🚩 Report", onPress: () => askToReport({ kind: "chat", targetId: otherId, targetUser: otherId, context: recent }) },
      blocked
        ? { text: "Unblock", onPress: async () => { try { await unblockUser(user.id, otherId); setBlocked(false); } catch (e) { Alert.alert("Couldn't unblock", "Check your connection and try again."); } } }
        : { text: "🚫 Block", style: "destructive", onPress: () => Alert.alert("Block " + (p.name || "this person") + "?", "You won't see their messages and they can't message you. You can unblock them here later.", [{ text: "Cancel", style: "cancel" }, { text: "Block", style: "destructive", onPress: async () => { try { await blockUser(otherId); setBlocked(true); } catch (e) { Alert.alert("Couldn't block", "Check your connection and try again."); } } }]) },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  useFocusEffect(
    useCallback(() => {
      if (!otherId) return undefined;
      let alive = true;
      const load = async () => {
        try {
          const m = await fetchThread(user.id, otherId);
          if (!alive) return;
          setMsgs((cur) => (cur.length === m.length && cur.length && cur[cur.length - 1].id === m[m.length - 1].id ? cur : m));
          if (m.some((x) => x.to === user.id && !x.readAt)) markRead(user.id, otherId).catch(() => {});
        } catch (e) { /* keep what we have; try again on the next tick */ }
      };
      load();
      const t = setInterval(load, 5000);
      return () => { alive = false; clearInterval(t); };
    }, [otherId, user.id])
  );

  const send = async () => {
    if (!text.trim() || busy || !otherId) return;
    setBusy(true);
    try {
      await sendMessage(otherId, text);
      setText("");
      setMsgs(await fetchThread(user.id, otherId));
    } catch (e) {
      Alert.alert("Couldn't send", e && e.message && !/fetch|network/i.test(e.message) ? e.message : "Please check your connection and try again.");
    } finally { setBusy(false); }
  };

  if (state === "finding") return <View style={styles.center}><Text style={typography.muted}>Finding them…</Text></View>;
  if (state === "none") {
    return (
      <View style={styles.center}>
        <Text style={typography.body}>This person can't be messaged here.</Text>
        <Text style={[typography.muted, { textAlign: "center", marginTop: 6 }]}>Chat works with registered CricCorner users only (players who joined with a mobile number or email, and team owners).</Text>
      </View>
    );
  }
  return (
    <View ref={boxRef} collapsable={false} style={{ flex: 1, backgroundColor: colors.background }}>
    <View style={{ flex: 1, paddingBottom: kbPad }}>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: spacing.md }} onContentSizeChange={() => scroll.current && scroll.current.scrollToEnd({ animated: false })} keyboardShouldPersistTaps="handled">
        {blocked ? <Text style={[typography.muted, { textAlign: "center" }]}>You blocked this person, so their messages are hidden. Open ⋯ at the top to unblock.</Text> : null}
        {!blocked && msgs.length === 0 ? <Text style={[typography.muted, { textAlign: "center" }]}>Say hello 👋 - messages here are private between the two of you.</Text> : null}
        {(blocked ? [] : msgs).map((m) => {
          const mine = m.from === user.id;
          return (
            <View key={m.id} style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
              <Text style={{ color: mine ? "#fff" : colors.text }}>{m.body}</Text>
              <Text style={{ color: mine ? "#ffffffb0" : colors.textMuted, fontSize: 10, marginTop: 2, alignSelf: "flex-end" }}>
                {new Date(m.at).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}{mine && m.readAt ? " ✓✓" : ""}
              </Text>
            </View>
          );
        })}
      </ScrollView>
      {blocked ? null : <View style={[styles.composer, { paddingBottom: spacing.sm + (kbOpen ? 0 : Math.max(insets.bottom, 0)) }]}>
        <TextInput value={text} onChangeText={setText} placeholder="Type a message" placeholderTextColor={colors.textMuted} style={styles.input} multiline maxLength={1000} />
        <Pressable onPress={send} disabled={busy || !text.trim()} style={[styles.send, (busy || !text.trim()) && { opacity: 0.5 }]} accessibilityRole="button">
          <Text style={{ color: "#fff", fontWeight: "800" }}>Send</Text>
        </Pressable>
      </View>}
    </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background, padding: spacing.lg },
  bubble: { maxWidth: "80%", paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.lg, marginBottom: 8 },
  mine: { alignSelf: "flex-end", backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  theirs: { alignSelf: "flex-start", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderBottomLeftRadius: 4 },
  composer: { flexDirection: "row", alignItems: "flex-end", padding: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface, gap: spacing.sm },
  input: { flex: 1, maxHeight: 110, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: 8, color: colors.text, backgroundColor: colors.background },
  send: { backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 10 },
});
