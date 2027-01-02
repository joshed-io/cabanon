import { kinds } from './kinds.mjs';
const clamp = (x, min, max) => Math.max(min, Math.min(x, max));
export const epsilon = 1e-8;
// Old painting geometry was scaled as a group, including the wood.
export const photoScale = 0.92;
export const photoBorder = 0.14 * photoScale + 0.06;
// Total trim across both edges. Keep 3 cm of air per side.
export function trim(look) {
  switch (look) {
    case 'gilt':
      return 0.32;
    case 'black':
    case 'white':
      return 0.4;
    case 'oak':
      return 0.18;
    case 'none':
      return 0.012;
    default:
      return photoBorder - 0.06;
  }
}
export function photoBox(kind, content, look) {
  if (kind !== 'painting' && kind !== 'gallery' && kind !== 'video') return;
  const first = kind === 'video' ? content : content?.pictures?.[0];
  const aspect =
    first?.width && first.height ? first.width / first.height : kind === 'video' ? 16 / 9 : 4 / 3;
  const width = Math.min(1.3, 1.15 * aspect) * photoScale;
  const border = trim(look) + 0.06;
  return [width + border, width / aspect + border];
}
function halves(kind, { size, turn }, footprint = kinds[kind].footprint) {
  const dims = footprint.map((v) => (v * size) / 2);
  return turn % 2 ? dims.reverse() : dims;
}

export function spaces(rows, links) {
  const plan = new Map(rows.map((r) => [r.id, { ...r, doors: [] }]));
  for (const r of plan.values())
    if (r.kind === 'hall' && r.floor === 1) r.doors.push(['front', r.width * 2 - 2]);
  for (const link of links) {
    plan.get(link.from).doors.push(link.near);
    plan.get(link.to).doors.push(link.far);
  }
  return plan;
}

function openings(room, p, w, h) {
  const width = 2 * room.width,
    depth = 2 * room.depth;
  const result = [];
  for (const [wall, x, span = 2, touch = false] of room.doors ?? []) {
    if (p.surface === wall) result.push([x - w, x + span + w, -h, (room.height ?? 3) + h]);
    if (p.surface !== 'floor' || touch) continue;
    if (wall === 'front') result.push([width - x - span - w, width - x + w, -h, 1 + h]);
    if (wall === 'back') result.push([x - w, x + span + w, depth - 1 - h, depth + h]);
    if (wall === 'left') result.push([-w, 1 + w, x - h, x + span + h]);
    if (wall === 'right') result.push([width - 1 - w, width + w, depth - x - span - h, depth - x + h]);
  }
  return result;
}

// Expand obstacles by the new footprint. The closest legal centre is
// either at the requested x or along a vertical edge of one of these
// rectangles. At each x sweep the blocked y intervals in sorted order.
export function nearest(room, things, kind, p, skip, boxes, content, look) {
  const floor = p.surface === 'floor';
  if (kind === 'door' && room.kind === 'yard') return;

  const depth = room.depth;
  const min = 0;
  const width = 2 * (['left', 'right'].includes(p.surface) ? depth : room.width);
  const wall = room.height ?? 3;
  const height = floor ? 2 * depth : kind === 'door' ? Math.min(wall, 2.3 * p.size) : wall;
  const [w, h] = halves(kind, p, photoBox(kind, content, look));
  if (w * 2 > width + epsilon || h * 2 > height + epsilon) return;
  const x0 = p.x ?? min + width / 2,
    y0 = p.y ?? (floor ? height / 2 : 1.5);
  const blocks = openings(room, p, w, h);
  for (const t of things) {
    const q = t.place;
    if (t.id === skip || q?.room !== room.id || q.surface !== p.surface) continue;
    const [a, b] = halves(t.kind, q, boxes?.get(t.id));
    blocks.push([q.x - a - w, q.x + a + w, q.y - b - h, q.y + b + h]);
  }
  blocks.sort((a, b) => a[2] - b[2]);
  let best,
    distance = Infinity;
  for (const x of new Set([clamp(x0, min + w, min + width - w), ...blocks.flatMap((b) => b.slice(0, 2))])) {
    if (x < min + w - epsilon || x > min + width - w + epsilon || Math.abs(x - x0) > distance) continue;
    let low = h;
    function gap(high) {
      if (low > high + epsilon) return;
      const y = clamp(y0, low, high);
      const d = Math.hypot(x - x0, y - y0);
      if (d < distance) {
        best = { ...p, x, y };
        distance = d;
      }
    }
    for (const [left, right, bottom, top] of blocks) {
      if (x <= left + epsilon || x >= right - epsilon) continue;
      gap(Math.min(bottom, height - h));
      low = Math.max(low, top);
    }
    gap(height - h);
    if (distance < epsilon) break;
  }
  return best;
}

// The checker has already reserved exact, fixed footprints. The reader
// never resizes a list or shrinks a frame after the document is accepted.
export function wallBoxes(room, things) {
  const boxes = new Map();
  for (const t of things) {
    const box = photoBox(t.kind, t.content, t.look);
    if (box) boxes.set(t.id, box);
  }
  return boxes;
}
export function faceTier(text = '') {
  const lines = text.slice(0, 512).split(/\r?\n/);
  const score = lines.reduce((n, line) => n + Math.max(line.length, 16) + (/^#/.test(line) ? 12 : 0), 0);
  return score <= 44 && lines.length <= 2 ? 0 : score <= 80 ? 1 : score <= 145 ? 2 : 3;
}
