import { corridor, connections, rectangle } from './shared/plan.mjs';
import { spaces } from './shared/space.mjs';

export function geometry(
  rows,
  report = (id, msg) => {
    throw Error('#' + id + ' ' + msg);
  },
) {
  const plans = new Map(),
    prints = [],
    warnings = [],
    floors = [];
  for (const hall of rows.filter((r) => r.kind === 'hall')) {
    const floor = rows.filter((r) => r.floor === hall.floor);
    const indoor = floor.filter((r) => r.kind !== 'yard');
    const explicit = indoor.some((r) => r.at || r.turn || r.openings.length);
    const { rooms, openings } = explicit
      ? {
          rooms: indoor.map((r) => {
            if (!r.at) report(r.id, 'needs at="x,z" on this planned floor');
            const [x, z] = r.at ?? [0, 0];
            return { ...r, x, z };
          }),
          openings: indoor.flatMap((r) => r.openings.map((o) => ({ ...o, from: r.id, x: o.at }))),
        }
      : corridor(indoor);
    if (hall.floor === 1) {
      if (rooms[0].turn !== 1) report(hall.id, 'face west with turn="1" on Floor 1');
      for (const r of rooms) if (r.x < rooms[0].x) report(r.id, 'move east of the hall front wall');
    }
    const links = connections(rooms, openings, report);
    const yards = floor.filter((r) => r.kind === 'yard');
    const all = [...rooms, ...yards];
    for (const [id, p] of spaces(all, links)) plans.set(id, p);
    floors.push({ rooms: all, links });
    for (const r of rooms.slice(1))
      if (!links.some((l) => [l.from, l.to].includes(r.id)))
        warnings.push('#' + r.id + ' is isolated; travel by map or door');
    const rects = rooms.map(rectangle);
    const x0 = Math.min(...rects.map((r) => r.x)),
      z0 = Math.min(...rects.map((r) => r.z));
    const w = Math.max(...rects.map((r) => r.x + r.w)) - x0,
      d = Math.max(...rects.map((r) => r.z + r.d)) - z0;
    if (w > 500 || d > 500) {
      report(hall.id, 'bring rooms within 1000 m');
      continue;
    }
    const grid = Array.from({ length: d + 2 }, () => Array(w + 2).fill('#'));
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
    rects.forEach(({ x, z, w, d }, i) => {
      for (let j = 0; j < d; j++) grid[z - z0 + 1 + j].fill(letters[i], x - x0 + 1, x - x0 + 1 + w);
    });
    for (const { gap, width, x, z, dx, dz } of links)
      if (gap)
        for (let i = 0; i < width; i++)
          grid[Math.floor(z + dz * (i + 0.5) - dx * 0.5) - z0 + 1][
            Math.floor(x + dx * (i + 0.5) + dz * 0.5) - x0 + 1
          ] = '+';
    prints.push(
      [
        'Floor ' + hall.floor + ' ' + rooms.map((r, i) => letters[i] + '=' + r.id).join(' '),
        ...grid.map((row) => row.join('')),
        ...yards.map((r) => `Outside grid: yard #${r.id} (${2 * r.width} × ${2 * r.depth} m), porch to #${hall.id}`),
      ].join('\n'),
    );
  }
  return { plans, print: prints.join('\n\n'), warnings, floors };
}
