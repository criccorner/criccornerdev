// Ball type and pitch type of a match. Matches saved before these existed count as a tennis ball.
export const BALL_TYPES = [
  { key: "tennis", label: "Tennis" },
  { key: "leather", label: "Leather" },
  { key: "tape", label: "Tape ball" },
  { key: "plastic", label: "Plastic" },
  { key: "rubber", label: "Rubber" },
];
export const PITCH_TYPES = [
  { key: "mat", label: "Mat" },
  { key: "turf", label: "Turf" },
  { key: "indoor", label: "Indoor Turf" },
  { key: "backyard", label: "Backyard" },
];
export const DEFAULT_BALL = "tennis";
export const ballTypeOf = (m) => (m && BALL_TYPES.some((b) => b.key === m.ballType) ? m.ballType : DEFAULT_BALL);
export const pitchTypeOf = (m) => (m && PITCH_TYPES.some((p) => p.key === m.pitchType) ? m.pitchType : null);
export const ballLabel = (key) => (BALL_TYPES.find((b) => b.key === key) || BALL_TYPES[0]).label;
export const pitchLabel = (key) => (PITCH_TYPES.find((p) => p.key === key) || {}).label || null;
// "Tennis ball · Turf pitch" (pitch only when set)
export const conditionsText = (m) => {
  const p = pitchLabel(pitchTypeOf(m));
  return `${ballLabel(ballTypeOf(m))} ball${p ? ` · ${p} pitch` : ""}`;
};
