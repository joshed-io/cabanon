import { spaces } from '../shared/space.mjs';

// A boundary cell knows its outward normal and its local wall coordinate.
// Indexing the reverse face also handles rotated neighbours.
export function geometry(rooms) {
  const plans = spaces(rooms),
    prints = [];
  for (const hall of rooms.filter((r) => r.kind === 'hall')) {
    const floor = rooms.filter((r) => r.floor === hall.floor && r.kind !== 'yard');
    const explicit = floor.some((r) => r.at || r.turn || r.openings.length);
    const cells = new Map(),
      edges = new Map();
    const key = (x, z) => x + ',' + z;
    const symbols = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
    let xmin = Infinity,
      xmax = -Infinity,
      zmin = Infinity,
      zmax = -Infinity;
    function put(x, z, c, id) {
      const k = key(x, z);
      if (cells.has(k))
        throw Error('#' + id + ' overlaps ' + cells.get(k).id + '; move the room or cut to a free cell');
      cells.set(k, { c, id });
      xmin = Math.min(xmin, x);
      xmax = Math.max(xmax, x);
      zmin = Math.min(zmin, z);
      zmax = Math.max(zmax, z);
    }
    for (const [i, r] of floor.entries()) {
      const p = plans.get(r.id);
      if (explicit && !r.at) throw Error('#' + r.id + ' needs at="x,z" on this planned floor');
      const north = p.side === 'north';
      const [x, z] = r.at ?? (r === hall ? [0, 0] : [p.start, north ? -r.depth - 1 : hall.width + 1]);
      const turn = explicit ? r.turn : r === hall ? 1 : north ? 0 : 2;
      const w = r.width,
        d = explicit ? r.depth : (p.len ?? r.depth);
      if (explicit) plans.set(r.id, { ...r, doors: [] });
      function point(u, v) {
        const [a, b] = [
          [u, v],
          [d - 1 - v, u],
          [w - 1 - u, d - 1 - v],
          [v, w - 1 - u],
        ][turn];
        return [x + a, z + b];
      }
      for (let u = 0; u < w; u++) for (let v = 0; v < d; v++) put(...point(u, v), symbols[i], r.id);
      if (!explicit) continue;
      function face(wall, j, u, v, a, b) {
        const [X, Z] = point(u, v),
          [xx, zz] = point(u + a, v + b);
        edges.set([X, Z, xx - X, zz - Z].join(), { r, wall, j, X, Z, dx: xx - X, dz: zz - Z });
      }
      for (let j = 0; j < w; j++) {
        face('front', j, w - 1 - j, d - 1, 0, 1);
        face(r === hall ? 'end' : 'back', j, j, 0, 0, -1);
      }
      for (let j = 0; j < d; j++) {
        face('left', j, 0, d - 1 - j, -1, 0);
        face('right', j, w - 1, j, 1, 0);
      }
    }
    const reserve = (e) => plans.get(e.r.id).doors.push([e.wall, 2 * e.j]);
    for (const e of edges.values()) if (cells.has(key(e.X + e.dx, e.Z + e.dz))) reserve(e);
    for (const r of floor)
      for (const o of r.openings) {
        let other;
        for (let j = o.at / 2; j < o.at / 2 + o.width; j++) {
          const e = [...edges.values()].find((e) => e.r === r && e.wall === o.wall && e.j === j);
          const target = e && edges.get([e.X + 2 * e.dx, e.Z + 2 * e.dz, -e.dx, -e.dz].join());
          if (!target || (other && target.r !== other))
            throw Error(
              '#' +
                o.id +
                ' has no facing room across the whole opening; leave one wall cell and align both rooms',
            );
          other = target.r;
          if (o.height > Math.min(r.height, other.height))
            throw Error('#' + o.id + ' must fit below both ceilings; use height="2.3"');
          put(e.X + e.dx, e.Z + e.dz, '+', o.id);
          reserve(e);
          reserve(target);
        }
      }
    if (!explicit)
      for (const r of floor.slice(1)) {
        const p = plans.get(r.id);
        put(p.start + Math.floor(r.width / 2), p.side === 'north' ? -1 : hall.width, '+', r.id);
      }
    if (xmax - xmin > 500 || zmax - zmin > 500) throw Error('#' + hall.id + ' bring rooms within 500 cells');
    const lines = ['Floor ' + hall.floor + ' ' + floor.map((r, i) => symbols[i] + '=' + r.id).join(' ')];
    for (let z = zmin - 1; z <= zmax + 1; z++) {
      let row = '';
      for (let x = xmin - 1; x <= xmax + 1; x++) row += cells.get(key(x, z))?.c ?? '#';
      lines.push(row);
    }
    prints.push(lines.join('\n'));
  }
  return { plans, print: prints.join('\n\n') };
}
