// Reads the text in a screenshot on the phone itself (Google ML Kit). Nothing is uploaded and the image is not kept.
// Needs the native library:  npx expo install @react-native-ml-kit/text-recognition   (then a new build)
// Returns every line of text with where it sits on the screenshot, so a number can be matched with the label under it.
export async function recognizeItems(uri) {
  let mod;
  try {
    mod = require("@react-native-ml-kit/text-recognition");
  } catch (e) {
    throw new Error("Reading screenshots needs the latest version of the app. Update CricCorner, or use a CSV file instead.");
  }
  const TextRecognition = mod.default || mod;
  const res = await TextRecognition.recognize(uri);
  const items = [];
  for (const b of res.blocks || []) {
    for (const l of b.lines || []) {
      const f = l.frame || (l.cornerPoints && l.cornerPoints.length ? boxOf(l.cornerPoints) : null);
      items.push(f ? { text: l.text, x: f.left, y: f.top, w: f.width, h: f.height } : { text: l.text });
    }
  }
  return items;
}
const boxOf = (pts) => {
  const xs = pts.map((p) => p.x); const ys = pts.map((p) => p.y);
  return { left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
};
