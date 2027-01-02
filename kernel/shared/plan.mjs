// The only placement policy. Once a floor has coordinates, order is immaterial.
export function corridor(rows) {
  const rooms = rows.map((r) => ({ ...r }));
  const openings = [];
  for (const hall of rooms.filter((r) => r.kind === 'hall')) {
    const lanes = [4, 4];
    for (const r of rooms) {
      if (['yard', 'hall'].includes(r.kind) || (r.floor ?? 1) !== (hall.floor ?? 1)) continue;
      const south = lanes[0] > lanes[1] ? 1 : 0;
      Object.assign(r, { x: lanes[south], z: south ? hall.width + 1 : -1 - r.depth, turn: south * 2 });
      lanes[south] += r.width + 1;
      const mid = Math.floor(r.width / 2);
      openings.push({
        id: r.id,
        from: r.id,
        wall: 'front',
        x: 2 * (south ? mid : r.width - 1 - mid),
        width: 1,
        height: 2.3,
      });
    }
    Object.assign(hall, { x: 0, z: 0, turn: 1, depth: Math.max(hall.depth, ...lanes.map((n) => n - 1)) });
  }
  return { rooms, openings };
}

// Walk each rectangle clockwise. Its room-local wall rulers run in this
// same direction, so the far face of a cut always reads in reverse.
const walls = ['back', 'right', 'front', 'left'];
export function rectangle(r) {
  return { x: r.x, z: r.z, w: r.turn % 2 ? r.depth : r.width, d: r.turn % 2 ? r.width : r.depth };
}
export function edges(r) {
  const { x, z, w, d } = rectangle(r);
  return [
    [x, z, 1, 0, w],
    [x + w, z, 0, 1, d],
    [x + w, z + d, -1, 0, w],
    [x, z + d, 0, -1, d],
  ].map(([x, z, dx, dz, length], i) => ({ x, z, dx, dz, length, wall: walls[(i + 4 - (r.turn ?? 0)) % 4] }));
}

export function connections(
  rooms,
  openings,
  report = (id, msg) => {
    throw Error('#' + id + ' ' + msg);
  },
) {
  const cells = new Map(),
    cuts = new Set(),
    boundaries = new Map(),
    links = [];
  const key = (x, z) => x + ',' + z;
  for (const r of rooms) {
    const { x, z, w, d } = rectangle(r);
    if (![x, z, w, d].every(Number.isInteger) || w < 1 || d < 1 || ![0, 1, 2, 3].includes(r.turn ?? 0))
      throw Error('Invalid rectangle ' + r.id);
    const overlap = new Set();
    for (let i = x; i < x + w; i++)
      for (let j = z; j < z + d; j++) {
        const other = cells.get(key(i, j));
        if (other) {
          overlap.add(other.id);
          continue;
        }
        cells.set(key(i, j), r);
      }
    for (const id of overlap) report(r.id, 'overlaps #' + id + '; move the room to free cells');
    boundaries.set(r, edges(r));
  }
  // Outward normal (dz,-dx). A touch crosses no solid cell.
  function across(e, i, gap) {
    return cells.get(
      key(
        Math.floor(e.x + e.dx * (i + 0.5) + e.dz * (gap + 0.5)),
        Math.floor(e.z + e.dz * (i + 0.5) - e.dx * (gap + 0.5)),
      ),
    );
  }
  function link(a, b, e, i, width, height, gap) {
    const x = e.x + e.dx * i,
      z = e.z + e.dz * i;
    const f = boundaries.get(b).find((f) => f.dx === -e.dx && f.dz === -e.dz);
    const j = (f.x - x) * e.dx + (f.z - z) * e.dz - width;
    links.push({
      from: a.id,
      to: b.id,
      x,
      z,
      dx: e.dx,
      dz: e.dz,
      width,
      height,
      gap,
      near: [e.wall, i * 2, width * 2, !gap],
      far: [f.wall, j * 2, width * 2, !gap],
    });
  }
  const ceiling = (a, b) => Math.min(a.height ?? 3, b.height ?? 3) + 0.2;
  for (const o of openings) {
    const a = rooms.find((r) => r.id === o.from);
    if (!a) continue; // another floor
    const e = boundaries.get(a).find((e) => e.wall === o.wall),
      i = o.x / 2;
    if (
      !e ||
      !Number.isInteger(i) ||
      i < 0 ||
      !Number.isInteger(o.width) ||
      o.width < 1 ||
      i + o.width > e.length
    ) {
      report(o.id, 'fit the opening within the ' + o.wall + ' wall');
      continue;
    }
    const b = across(e, i, 1);
    if (!b) {
      report(o.id, 'has no facing room; align the rooms across a 2 m wall');
      continue;
    }
    if (o.height > Math.min(a.height, b.height))
      report(o.id, 'must fit below both ceilings; use height="2.3"');
    const proposed = [];
    for (let k = i; k < i + o.width; k++) {
      const cell = key(
        Math.floor(e.x + e.dx * (k + 0.5) + e.dz * 0.5),
        Math.floor(e.z + e.dz * (k + 0.5) - e.dx * 0.5),
      );
      if (cells.has(cell) || cuts.has(cell) || across(e, k, 1) !== b) {
        report(
          o.id,
          'overlaps a room or cut or has no facing room across its width; leave 2 m of solid wall',
        );
        break;
      }
      proposed.push(cell);
    }
    if (proposed.length !== o.width) continue;
    for (const c of proposed) cuts.add(c);
    link(a, b, e, i, o.width, o.height, 1);
  }
  for (const a of rooms)
    for (const e of boundaries.get(a)) {
      for (let i = 0; i < e.length;) {
        const b = across(e, i, 0);
        let j = i + 1;
        while (j < e.length && across(e, j, 0) === b) j++;
        if (b && a.id < b.id) link(a, b, e, i, j - i, ceiling(a, b), 0);
        i = j;
      }
    }
  return links;
}
