// src/lib/emoji.ts — split a leading decorative emoji off a label so it can be rendered with
// aria-hidden="true" (screen readers otherwise read e.g. "high voltage" before the text).
// The visible result is unchanged.
const LEADING = /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[✓✔])[️‍\p{Extended_Pictographic}]*)\s+/u;

export function splitEmoji(label: string): { icon: string; text: string } {
  const m = label.match(LEADING);
  return m ? { icon: m[1], text: label.slice(m[0].length) } : { icon: '', text: label };
}
