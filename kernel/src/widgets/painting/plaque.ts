// Logical canvas units are millimetres. Keep the text at one size until
// the gap or even the space for an ellipsis forces a smaller plate.
export function plaque(label: string, width: number, clearance: number, measure: (s: string) => number) {
  const scale = Math.max(0, Math.min(1, clearance / .060, width / .080));
  const cap = Math.min(420, Math.floor(1000 * width / (scale || 1)));
  const line = label.trim().replace(/\s+/gu, ' ');
  let text = line;
  if (measure(line) > cap - 32) {
    const chars = Array.from(line);
    let lo = 0, hi = chars.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (measure(chars.slice(0, mid).join('') + '…') <= cap - 32) lo = mid;
      else hi = mid;
    }
    text = chars.slice(0, lo).join('').trimEnd() + '…';
  }
  const mm = Math.ceil(measure(text)) + 32;
  const height = .042 * scale;
  const gap = Math.min(.050, (clearance - height) / 2);
  return { text, mm, width: mm * scale / 1000, height, gap };
}
