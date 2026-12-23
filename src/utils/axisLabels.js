export const AXIS_LABEL_SIZE = 11;
export const AXIS_LABEL_PROPS = {
  textAnchor: 'middle',
  fontFamily: 'DMSans_500Medium',
  fontSize: AXIS_LABEL_SIZE,
  fill: '#A0654A',
};

// Approximate DM Sans character width, as a fraction of the font size.
const CHAR_WIDTH = 0.68;
const MIN_GAP = 2;

function halfWidth(text) {
  return (text.length * AXIS_LABEL_SIZE * CHAR_WIDTH) / 2;
}

// Takes labels ({ text, x }) ordered left to right, where x is the ideal centre.
// Returns them moved just enough to stay inside 0..width without touching.
export function placeAxisLabels(labels, width) {
  const placed = labels.map((l) => ({ ...l, half: halfWidth(l.text) }));
  let edge = 0;
  for (const l of placed) {
    l.x = Math.max(l.x, edge + l.half);
    edge = l.x + l.half + MIN_GAP;
  }
  edge = width;
  for (const l of [...placed].reverse()) {
    l.x = Math.min(l.x, edge - l.half);
    edge = l.x - l.half - MIN_GAP;
  }
  return placed.map(({ text, x }) => ({ text, x }));
}
