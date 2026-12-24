import { kinds } from './kinds.mjs';
const clamp = (x, min, max) => Math.max(min, Math.min(x, max));
export const epsilon = 1e-8;
// Old painting geometry was scaled as a group, including the wood.
export const photoScale = 0.92;
export const photoBorder = 0.14 * photoScale + 0.06;
// Total trim across both edges. Keep 3 cm of air per side.
export function trim(look) {
  switch (look) {
    case 'gilt': return 0.32;
    case 'black': case 'white': return 0.4;
    case 'oak': return 0.18;
    case 'none': return 0.012;
    default: return photoBorder - 0.06;
  }
}
export function photoBox(kind, content, look) {
  if (kind !== 'painting' && kind !== 'gallery' && kind !== 'video') return;
  const first = kind === 'video' ? content : content?.pictures?.[0];
  const aspect = first?.width && first.height ? first.width / first.height : kind === 'video' ? 16/9 : 4/3;
  const width = Math.min(1.3, 1.15 * aspect) * photoScale;
  const border = trim(look) + 0.06;
  return [width + border, width / aspect + border];
}
function halves(kind, { size, turn }, footprint = kinds[kind].footprint) {
  const dims = footprint.map((v) => (v * size) / 2);
  return turn % 2 ? dims.reverse() : dims;
}

// Inputs in display order. Cell indices here start at the inside of the
// front wall. Door intervals are in metres as seen facing each wall.
export function spaces(rooms) {
  const plan = new Map();
  for (const hall of rooms.filter(r => r.kind === 'hall')) {
    passage(plan, hall, rooms.filter(r => (r.floor ?? 1) === (hall.floor ?? 1)));
  }
  return plan;
}

function passage(plan, hall, rooms) {
  const foyer = hall.depth;
  const cursor = { north: foyer, south: foyer };
  const doors = hall.floor > 1 ? [] : [['front', hall.width * 2 - 2]];
  for (const r of rooms) {
    if (r.kind === 'hall') continue;
    if (r.kind === 'yard') {
      plan.set(r.id, { ...r, doors: [] });
      continue;
    }
    const side = cursor.north <= cursor.south ? 'north' : 'south';
    const start = cursor[side];
    cursor[side] += r.width + 1;
    const cell = Math.floor(r.width / 2);
    const north = side === 'north';
    doors.push(north ? ['left', 2 * (start + cell)] : ['right', 2 * (foyer - start - cell - 1)]);
    plan.set(r.id, { ...r, side, start, doors: [['front', 2 * (north ? r.width - cell - 1 : cell)]] });
  }
  plan.set(hall.id, { ...hall, doors, len: Math.max(foyer + 2, cursor.north - 1, cursor.south - 1) });
}

// Reserve the whole bay (including the room label) and a metre of
// approach on the floor. Right-wall x keeps its original foyer origin.
function openings(room, p, w, h) {
  const width = 2 * room.width;
  const result = [];
  for (const [wall, x] of room.doors ?? []) {
    if (p.surface === wall) result.push([x-w, x+2+w, -h, (room.height ?? 3)+h]);
    if (p.surface !== 'floor') continue;
    if (wall === 'front') result.push([width-x-2-w, width-x+w, -h, 1+h]);
    if (wall === 'left') result.push([-w, 1+w, x-h, x+2+h]);
    if (wall === 'right') result.push([width-1-w, width+w, room.depth*2-x-2-h, room.depth*2-x+h]);
  }
  return result;
}

export function obstruction(room, kind, p) {
  if (room.kind === 'hall' && p.surface === 'back') return 'No wall here';
  if (p.surface === 'end' && room.kind !== 'hall') return 'No wall here';
  const [w,h] = halves(kind,p);
  if (openings(room,p,w,h).some(([a,b,c,d]) => p.x > a+epsilon && p.x < b-epsilon && p.y > c+epsilon && p.y < d-epsilon))
    return p.surface === 'floor' ? 'Keep doorway clear' : 'No wall here';
  return '';
}

// Expand obstacles by the new footprint. The closest legal centre is
// either at the requested x or along a vertical edge of one of these
// rectangles. At each x sweep the blocked y intervals in sorted order.
export function nearest(room, things, kind, p, skip, boxes, dims, content, look) {
  const floor = p.surface === 'floor';
  if (kind === 'door' && room.kind === 'yard') return;
  if ((room.kind === 'hall' && p.surface === 'back') || (p.surface === 'end' && room.kind !== 'hall')) return;
  const depth = room.len ?? room.depth;
  const min = p.surface === 'right' ? 2 * (room.depth - depth) : 0;
  const width = 2 * (['left', 'right'].includes(p.surface) ? depth : room.width);
  const wall = room.height ?? 3;
  const height = floor ? 2 * depth : kind === 'door' ? Math.min(wall, 2.3 * p.size) : wall;
  const [w, h] = halves(kind, p, dims ?? photoBox(kind, content, look));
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
  // Growth only asks whether the exact centre is free. Skip the search
  // for alternative positions, including on crowded walls during a carry.
  if (dims) {
    if (x0 < min + w - epsilon || x0 > min + width - w + epsilon || y0 < h - epsilon || y0 > height - h + epsilon) return;
    if (blocks.some(([a,b,c,d]) => x0 > a+epsilon && x0 < b-epsilon && y0 > c+epsilon && y0 < d-epsilon)) return;
    return p;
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

// A face can spend spare wall space, never a neighbour's base footprint.
// Score a bounded prefix identically without a browser font on the server.
const boards = [[1.4, 1], [2, 1.2], [2.6, 1.6], [3.2, 2.1]];
const paper = [[1.4, 1], [1.4, 1.35], [1.55, 1.7], [1.8, 2.1]];
const clips = [[1.5, 1.3], [1.7, 1.55], [1.9, 1.85], [2.1, 2.1]];
// The clipboard and the plain list both grow with their rows.
export const sheet = (kind) => kind === 'checklist' || kind === 'list';
export function clipTier(count) {
  return count > 6 ? 3 : count > 4 ? 2 : count > 2 ? 1 : 0;
}
export function faceTier(text = '') {
  const lines = text.slice(0, 512).split(/\r?\n/);
  const score = lines.reduce((n, line) => n + Math.max(line.length, 16) + (/^#/.test(line) ? 12 : 0), 0);
  return score <= 44 && lines.length <= 2 ? 0 : score <= 80 ? 1 : score <= 145 ? 2 : 3;
}

// Resolve competing claims in stable id order, independent of fetch order.
// Derived dimensions stay out of both the place and the stored thing.
export function wallBoxes(room, things) {
  const local = things.filter(t => t.place.room === room.id && t.place.surface !== 'floor');
  const boxes = new Map();
  // Protect every centre before growing frames. A replacement yields to
  // earlier pictures. Normal placements have already passed full-size fit.
  const photos = local.filter(t => photoBox(t.kind, t.content, t.look));
  for (const t of photos) boxes.set(t.id, [0.06, 0.06]);
  photos.sort((a,b) => (a.photoOrder ?? 0) - (b.photoOrder ?? 0) || (a.id < b.id ? -1 : 1));
  for (const t of photos) {
    const full = photoBox(t.kind, t.content, t.look);
    const fits = dims => nearest(room, local, t.kind, t.place, t.id, boxes, dims);
    if (fits(full) || (room.kind === 'hall' && t.place.surface === 'back')) {
      boxes.set(t.id, full);
      continue;
    }
    // Only constrained swaps and legacy placements need the search.
    // Preserve legacy wood on constrained swaps where its trim still fits.
    const base = (!t.look || t.look === 'wood') && fits([photoBorder, photoBorder]) ? photoBorder : 0.06;
    const scaled = k => full.map(v => base + (v - base) * k);
    let lo = 0, hi = 1;
    for (let i = 0; i < 28; i++) {
      const mid = (lo + hi) / 2;
      if (fits(scaled(mid))) lo = mid;
      else hi = mid;
    }
    boxes.set(t.id, scaled(lo));
  }
  for (const t of local.sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) {
    const clip = sheet(t.kind);
    if (t.kind === 'card' || (!clip && kinds[t.kind].shape !== 'words')) continue;
    const steps = clip ? clips : t.kind === 'note' ? paper : boards;
    const p = t.place;
    for (let i = clip ? clipTier(t.itemCount ?? t.content?.items?.length) : faceTier(t.content?.text); i > 0; i--) {
      const dims = steps[i];
      const spot = nearest(room, local, t.kind, p, t.id, boxes, dims);
      if (spot && Math.hypot(spot.x - p.x, spot.y - p.y) <= epsilon) {
        boxes.set(t.id, dims);
        break;
      }
    }
  }
  return boxes;
}
