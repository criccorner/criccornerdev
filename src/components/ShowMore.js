import React, { useCallback, useEffect, useState } from "react";
import { Pressable, Text, StyleSheet } from "react-native";
import { colors, spacing, radius } from "../utils/theme";

export const PAGE = 10;

// Show a long list 10 rows at a time. `resetKey` (a filter, a tab, a search text) puts it back to the first 10.
//   const { rows, hasMore, more, left } = usePaged(items, resetKey);
export function usePaged(items, resetKey, step = PAGE) {
  const [count, setCount] = useState(step);
  useEffect(() => { setCount(step); }, [resetKey, step]);
  const more = useCallback(() => setCount((c) => c + step), [step]);
  const list = items || [];
  return { rows: list.slice(0, count), hasMore: list.length > count, left: Math.max(0, list.length - count), more, total: list.length };
}

export default function ShowMore({ hasMore, left, onPress, step = PAGE }) {
  if (!hasMore) return null;
  return (
    <Pressable onPress={onPress} style={styles.btn} accessibilityRole="button">
      <Text style={styles.text}>Show {Math.min(step, left)} more ({left} left)</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { alignSelf: "center", marginVertical: spacing.md, borderWidth: 1, borderColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  text: { color: colors.primary, fontWeight: "800" },
});
