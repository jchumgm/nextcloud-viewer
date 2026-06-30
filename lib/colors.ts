// Deterministic, harmonious color theming derived from event identity.

const EVENT_PALETTE = [
  "#9750A4", // purple (calendar brand)
  "#1F6FEB", // blue
  "#0A8A5F", // green
  "#C2410C", // orange
  "#B91C1C", // red
  "#7C3AED", // violet
  "#0E7490", // teal
  "#B45309", // amber
  "#4338CA", // indigo
  "#9D174D", // pink
];

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function colorForEvent(seed: string): string {
  return EVENT_PALETTE[hashString(seed) % EVENT_PALETTE.length];
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = hex.replace("#", "");
  const v = h.length === 3
    ? h.split("").map((c) => c + c).join("")
    : h;
  return {
    r: parseInt(v.slice(0, 2), 16),
    g: parseInt(v.slice(2, 4), 16),
    b: parseInt(v.slice(4, 6), 16),
  };
}

export function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Relative luminance → readable text color over a given background hex. */
export function readableText(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return l > 0.6 ? "#1f2430" : "#ffffff";
}
