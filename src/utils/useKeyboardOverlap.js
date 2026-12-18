import { useCallback, useEffect, useRef, useState } from "react";
import { Dimensions, Keyboard, Platform } from "react-native";

// How many pixels of the bottom of a view the on-screen keyboard is covering. Works whether or not the system resizes
// the window (it measures where the view really ends and where the keyboard really starts), so it does not depend on
// any keyboard library.
//   const { ref, pad } = useKeyboardOverlap();
//   <View ref={ref} collapsable={false} style={{ flex: 1 }}><View style={{ flex: 1, paddingBottom: pad }}>...</View></View>
export function useKeyboardOverlap() {
  const ref = useRef(null);
  const kb = useRef(null);
  const [pad, setPad] = useState(0);

  const measure = useCallback(() => {
    const k = kb.current;
    const node = ref.current;
    if (!k || !node || !node.measureInWindow) { setPad(0); return; }
    node.measureInWindow((x, y, w, h) => {
      const top = Number.isFinite(k.screenY) ? k.screenY : Dimensions.get("screen").height - (k.height || 0);
      const over = Math.round(y + h - top);
      setPad(over > 0 ? over : 0);
    });
  }, []);

  useEffect(() => {
    const timers = [];
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", (e) => {
      kb.current = { screenY: e && e.endCoordinates ? e.endCoordinates.screenY : undefined, height: e && e.endCoordinates ? e.endCoordinates.height : 0 };
      measure();
      // the system may resize the window a moment later: measure again
      [120, 400].forEach((ms) => timers.push(setTimeout(measure, ms)));
    });
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => { kb.current = null; setPad(0); });
    return () => { show.remove(); hide.remove(); timers.forEach(clearTimeout); };
  }, [measure]);

  return { ref, pad, kbOpen: pad > 0 };
}
