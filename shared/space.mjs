import { corridor, connections } from './plan.mjs';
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

// Convert the plan to room-local intervals. The unpositioned service still
// speaks its old wire coordinates. Only that boundary needs a ruler offset.
export function spaces(rows, openings) {
  const plan = new Map();
  for (const hall of rows.filter(r=>r.kind==='hall')) {
    const floor=rows.filter(r=>(r.floor??1)===(hall.floor??1));
    const {rooms, openings:cuts}=hall.x===undefined ? corridor(floor) : {rooms:floor, openings:openings??[]};
    for(const r of rooms) plan.set(r.id,{...r, doors:[]});
    const landing=plan.get(hall.id);
    if(!(hall.floor>1)) landing.doors.push(['front',hall.width*2-2]);
    for(const link of connections(rooms.filter(r=>r.kind!=='yard'),cuts)){
      plan.get(link.from).doors.push(link.near);
      plan.get(link.to).doors.push(link.far);
    }
    if(hall.x===undefined){
      const offset=2*(hall.depth-landing.depth);
      Object.assign(landing,{len:landing.depth,depth:hall.depth,offset});
      for(const gap of landing.doors) if(gap[0]==='right') gap[1]+=offset;
    }
  }
  return plan;
}

function openings(room, p, w, h) {
  const width = 2 * room.width, depth=2*room.depth;
  const result = [];
  for (const [wall, x, span=2, touch=false] of room.doors ?? []) {
    if (p.surface === wall) result.push([x-w, x+span+w, -h, (room.height ?? 3)+h]);
    if (p.surface !== 'floor' || touch) continue;
    if (wall === 'front') result.push([width-x-span-w, width-x+w, -h, 1+h]);
    if (wall === 'back') result.push([x-w,x+span+w,depth-1-h,depth+h]);
    if (wall === 'left') result.push([-w, 1+w, x-h, x+span+h]);
    if (wall === 'right') result.push([width-1-w, width+w, depth-x-span-h, depth-x+h]);
  }
  return result;
}

function missing(room,surface) {
  return surface === (room.offset===undefined ? 'end':'back');
}

export function obstruction(room, kind, p) {
  if(missing(room,p.surface)) return 'No wall here';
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
  if (missing(room,p.surface)) return;
  const depth = room.len ?? room.depth;
  const min = p.surface === 'right' ? room.offset ?? 0 : 0;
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

const clips = [[1.5, 1.3], [1.7, 1.55], [1.9, 1.85], [2.1, 2.1]];
// The clipboard and the plain list both grow with their rows.
export const sheet = (kind) => kind === 'list';
export function clipTier(count) {
  return count > 6 ? 3 : count > 4 ? 2 : count > 2 ? 1 : 0;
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
    if (fits(full) || missing(room,t.place.surface)) {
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
    if (!sheet(t.kind)) continue;
    const steps = clips;
    const p = t.place;
    for (let i = clipTier(t.itemCount ?? t.content?.items?.length); i > 0; i--) {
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
export function faceTier(text = '') {
  const lines = text.slice(0, 512).split(/\r?\n/);
  const score = lines.reduce((n, line) => n + Math.max(line.length, 16) + (/^#/.test(line) ? 12 : 0), 0);
  return score <= 44 && lines.length <= 2 ? 0 : score <= 80 ? 1 : score <= 145 ? 2 : 3;
}
