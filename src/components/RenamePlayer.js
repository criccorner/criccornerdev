import React, { useCallback, useRef, useState } from "react";
import { Modal, View, Text, TextInput, Pressable, StyleSheet } from "react-native";
import { useAppDispatch, useAppState, useAccess } from "../context/AppContext";
import { colors, spacing, typography, radius } from "../utils/theme";

// Double-tap a player's name to name it (before, during or after the match). One tap still does what it did.
// Only for the placeholders Quick Match made ("A Player 1") that have no mobile number or email: a registered person's
// name never opens the editor, a double tap on it just counts as taps.
//   const { nameProps, modal } = useRenamePlayer();
//   <Text {...nameProps(playerId, () => openProfile(playerId))}>{name}</Text>   ...   {modal}
export function useRenamePlayer() {
  const dispatch = useAppDispatch();
  const { players } = useAppState();
  const { mayRenamePlayer } = useAccess();
  const [target, setTarget] = useState(null);
  const [text, setText] = useState("");
  const timers = useRef({});

  const nameProps = useCallback((playerId, onSingle) => ({
    onPress: () => {
      if (!mayRenamePlayer(playerId)) { if (onSingle) onSingle(); return; }
      if (timers.current[playerId]) {
        clearTimeout(timers.current[playerId]);
        timers.current[playerId] = null;
        const p = players.find((x) => x.id === playerId);
        setText(p ? p.name : "");
        setTarget(playerId);
        return;
      }
      timers.current[playerId] = setTimeout(() => {
        timers.current[playerId] = null;
        if (onSingle) onSingle();
      }, 280);
    },
  }), [players, mayRenamePlayer]);

  const save = () => {
    const name = text.trim().replace(/\s+/g, " ");
    if (name) dispatch({ type: "RENAME_PLAYER", payload: { playerId: target, name } });
    setTarget(null);
  };

  const modal = (
    <Modal visible={!!target} transparent animationType="fade" onRequestClose={() => setTarget(null)}>
      <View style={styles.backdrop}>
        <View style={styles.box}>
          <Text style={typography.h3}>Edit player name</Text>
          <TextInput value={text} onChangeText={setText} autoFocus style={styles.input} placeholder="Player name" placeholderTextColor={colors.textMuted} maxLength={60} />
          <View style={styles.row}>
            <Pressable onPress={() => setTarget(null)} style={styles.btn}><Text style={styles.cancel}>Cancel</Text></Pressable>
            <Pressable onPress={save} style={[styles.btn, styles.save]}><Text style={{ color: "#fff", fontWeight: "800" }}>Save</Text></Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
  return { nameProps, modal };
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", padding: spacing.lg },
  box: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.md, color: colors.text, fontSize: 16 },
  row: { flexDirection: "row", justifyContent: "flex-end", gap: spacing.md, marginTop: spacing.md },
  btn: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.pill },
  save: { backgroundColor: colors.primary },
  cancel: { color: colors.textMuted, fontWeight: "700" },
});
