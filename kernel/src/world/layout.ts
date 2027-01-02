import { rectangle } from '../../shared/plan.mjs';
import { spaces, wallBoxes, type Dimensions, type Space } from '../../shared/space.mjs';
import { kinds } from '../../shared/kinds.mjs';
import type { Decor, Place, Room, Widget, World } from './schema';
import type { Outside, OutsideStyle, SkyName, YardPlace } from './outside';
import type { Style } from './style';
export const CELL = 2;
export const WALL_H = 3.2;
export const DOOR_H = 2.3;
export const EYE_H = 1.6;
export const PLAYER_R = 0.32;
/** The top of the house's outer walls, where the roof starts: a little above the ceilings inside. */
const EAVE_MARGIN = 0.4;
/** The underside of the porch roof at its outer edge. */
export const PORCH_H = 2.7;
/** A tabletop in metres, scaled with the thing it carries. */
export const TABLE = { top: 0.76, w: 1, d: 0.8 };
export type Dir = 'N' | 'S' | 'E' | 'W';

export type Placement = {
  widget: Widget;
  footprint?: Dimensions;
  /** Height of the nearest lower wall piece's top edge, or the floor. */
  below?: number;
  /** Zone the widget is in: a room's index + 1, or 0 for the hall. */
  zone: number;
  /** On a wall, on the floor, or on a table's top (then `y` is the top's height). */
  mount: 'wall' | 'floor' | 'table';
  x: number;
  y: number;
  z: number;
  /** Rotation about the vertical axis. A widget's front faces +z before it's turned. */
  rotY: number;
  /** How many wall faces it was given: a large widget asks for two, and gets one when no two are free side by side. */
  span: 1 | 2;
};

/** A piece of decor, placed. */
export type Prop = {
  size: number;
  y: number;
  key: string;
  decor: Decor;
  zone: number;
  x: number;
  z: number;
  rotY: number;
  /** A rug's size on the floor, in metres. */
  w?: number;
  d?: number;
};

export type RoomPlan = {
  room: Room;
  /** Zone id in `Layout.zone`: the room's index + 1. */
  zone: number;
  side: 'north' | 'south';
  /** Interior, in cells. */
  x0: number;
  z0: number;
  w: number;
  d: number;
  /** A spot just inside the door, looking in. */
  entry: { x: number; z: number; yaw: number };
};

export type Obstacle = { x: number; z: number; r: number };

/** A table the game put in a room for the things that sit on one. Its front faces the door, like anything on the floor. */
export type Table = {
  key: string;
  zone: number;
  x: number;
  z: number;
  rotY: number;
  size: number;
  wide: boolean;
};
export type Frame = { boxes?: Map<string, Dimensions>; room: Space; x0: number; z0: number; angle: number };
// Mouth centre, unit normal pointing to the neighbour, all lengths in metres.
export type Portal = {
  from: number;
  to: number;
  x: number;
  z: number;
  nx: number;
  nz: number;
  width: number;
  height: number;
  gap: number;
};
export function reverse(p: Portal): Portal {
  return { ...p, from: p.to, to: p.from, x: p.x + p.nx * p.gap, z: p.z + p.nz * p.gap, nx: -p.nx, nz: -p.nz };
}
export function approach(p: Portal) {
  return { x: p.x - p.nx, z: p.z - p.nz, yaw: Math.atan2(p.nx, p.nz) };
}
export type Layout = {
  portals: Portal[];
  ceilings: number[];
  frames: Frame[];
  cols: number;
  rows: number;
  /** 1 where a cell is floor, 0 where it's solid. Index is `cz * cols + cx`. */
  floor: Uint8Array;
  /** -1 solid, 0 the hall, n the room `plans[n - 1]`. Door cells belong to their room. */
  zone: Int16Array;
  /** Clear height in metres, zero outside a cut. */
  door: Float64Array;
  plans: RoomPlan[];
  placements: Placement[];
  props: Prop[];
  /** Tables, with the things on them among `placements`. */
  tables: Table[];
  obstacles: Obstacle[];
  /** How each zone looks: `styles[0]` is the hall's, `styles[n]` the room `plans[n - 1]`'s. */
  styles: Style[];
  spawn: { x: number; z: number; yaw: number };

  /** The hall's cells: from `cx0`, `len` long, and `rows` wide from `cz0`. */
  hallId: string;
  hallName: string;
  yardName: string;
  hall: { cx0: number; cz0: number; len: number; rows: number };
  /** The yard, when enabled. */
  yard?: Yard;
};

/** What the ground of a yard cell is. */
export const GROUND = { none: 0, grass: 1, path: 2, porch: 3 } as const;

export type Yard = {
  /** The yard's zone: one past the last room. */
  zone: number;
  eave: number;
  style: OutsideStyle;
  sky: SkyName;
  /** For each cell, `GROUND`: 0 where it isn't outside. */
  ground: Uint8Array;
  /** The house's rectangle, in cells: `x1` and `z1` are one past its last. */
  house: { x0: number; z0: number; x1: number; z1: number };
  /** The front door's cell: the west end of the hall, in the house's wall. */
  door: { cx: number; cz: number };
  /** The porch, in cells. */
  porch: { x0: number; z0: number; w: number; d: number };
  /** The gate's cell, at the west edge. */
  gate: { cx: number; cz: number };
  /** Where the map puts someone who goes outside: on the path, facing the house. */
  entry: { x: number; z: number; yaw: number };
  /** Lamps the layout adds so the yard isn't dark: one under the porch roof, posts along the path. */
  lamps: Array<{ key: string; x: number; z: number; kind: 'porch' | 'post' }>;
  /** The porch roof's two posts. */
  posts: Array<{ x: number; z: number }>;
  /** Where each widget outside ended up, by its id. */
  placed: Record<string, YardPlace>;
  /** A stand for each wall widget that hangs anywhere but on the house: two legs and a board behind it, keyed by the widget's id. */
  stands: Array<{
    key: string;
    x: number;
    z: number;
    rotY: number;
    y: number;
    width: number;
    height: number;
  }>;
  /** A window on the house's outside for each room, on its side, in line with its door: lit when something in the room needs attention. `cx`, `cz` is the yard cell in front of it. */
  windows: Array<{ zone: number; cx: number; cz: number; x: number; z: number; rotY: number; lit: boolean }>;
  /** The lantern by the front door: lit when anything inside needs attention. */
  lantern: boolean;
};

/** The centre of a cell, in metres. */
export const cellCentre = (c: number) => (c + 0.5) * CELL;

/** A wall face: the cell the player stands in, and which side of it the wall is. Outside, `off` is how far from that side it hangs, and `stand` that it needs one. */
type Face = { cx: number; cz: number; dir: Dir; off?: number; stand?: boolean };
type Pose = { x: number; y: number; z: number; rotY: number };

/** A point on a wall face, a little off the wall, and the turn that faces it into the room. */
export function facePose(face: Face, y: number, off = 0.04): Pose {
  const cx = cellCentre(face.cx);
  const cz = cellCentre(face.cz);
  switch (face.dir) {
    case 'N':
      return { x: cx, y, z: face.cz * CELL + off, rotY: 0 };
    case 'S':
      return { x: cx, y, z: (face.cz + 1) * CELL - off, rotY: Math.PI };
    case 'W':
      return { x: face.cx * CELL + off, y, z: cz, rotY: Math.PI / 2 };
    case 'E':
      return { x: (face.cx + 1) * CELL - off, y, z: cz, rotY: -Math.PI / 2 };
  }
}

// A frame starts at the left corner by the door. Rotate its local
// right and forward axes into world space once, including south rooms.
function furnish(l: Layout, room: Space, zone: number, x0: number, z0: number, angle: number) {
  const frame = { room, x0, z0, angle, boxes: wallBoxes(room, room.widgets) };
  l.frames[zone] = frame;
  for (const widget of room.widgets) {
    const { surface, size, y } = widget.place;
    const pos = { ...poseAt(frame, widget.place), zone };
    const key = widget.id;
    const footprint = frame.boxes.get(key) ?? kinds[widget.type]!.footprint;
    const wall = surface !== 'floor';
    const table = widget.type === 'table';
    const desk = !wall && !table && widget.type !== 'easel' && (widget.shape || widget.type === 'timer');
    if (table || desk) l.tables.push({ ...pos, key, size, wide: table });
    if (!wall && widget.type !== 'rug' && widget.type !== 'flowers')
      l.obstacles.push({ x: pos.x, z: pos.z, r: 0.4 * size });
    if (wall && zone === l.yard?.zone) {
      const [w, h] = footprint;
      l.yard.stands.push({ ...pos, key, y, width: w * size, height: h * size });
    }

    if (widget.decor) {
      l.props.push({
        ...pos,
        decor: { type: widget.decor },
        key,
        size,
        y: wall ? y - size * (widget.type === 'window' ? 1.7 : 1.05) : 0,
        w: 2,
        d: 1.4,
      });
    }
    // Read the resolved boxes without reserving any new space for labels.
    let below = 0;
    if (wall && (widget.kind === 'painting' || widget.kind === 'gallery' || widget.kind === 'video')) {
      for (const other of room.widgets) {
        const q = other.place;
        if (q.surface !== surface || q.y >= y) continue;
        const [w, h] = frame.boxes.get(other.id) ?? kinds[other.type]!.footprint;
        if (Math.abs(q.x - widget.place.x) < (w * q.size + footprint[0] * size) / 2)
          below = Math.max(below, q.y + (h * q.size) / 2);
      }
    }
    l.placements.push({
      below,
      ...pos,
      widget,
      footprint,
      span: 1,
      mount: wall ? 'wall' : desk ? 'table' : 'floor',
      y: wall ? y : desk ? TABLE.top * size : 0,
    });
  }
}
export function poseAt({ room, x0, z0, angle }: Frame, place: Place) {
  const width = room.width * CELL,
    depth = room.depth * CELL;

  const { surface, x, y, turn } = place;
  let u = x,
    v = y,
    rotY = angle - (turn * Math.PI) / 2;
  switch (surface) {
    case 'back':
      v = depth - 0.03;
      break;
    case 'front':
      u = width - x;
      v = 0.03;
      rotY += Math.PI;
      break;
    case 'left':
      u = 0.03;
      v = x;
      rotY += Math.PI / 2;
      break;
    case 'right':
      u = width - 0.03;
      v = depth - x;
      rotY -= Math.PI / 2;
      break;
  }
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  return { x: x0 + u * cos - v * sin, z: z0 - u * sin - v * cos, rotY };
}
export function planHouse(world: World): Layout {
  const house = buildHouse(world);
  const outside = world.outside;
  return outside
    ? yardGrid(house, outside, {
        ...YARD,
        front: outside.room.depth + 3,
        side: Math.max(YARD.side, outside.room.width),
      })
    : house;
}
export function buildLayout(world: World, plan = planHouse(world)): Layout {
  const outside = world.outside;
  const l: Layout = {
    ...plan,
    frames: [],
    placements: [],
    props: [],
    tables: [],
    obstacles: [...plan.obstacles],
    yard: plan.yard ? { ...plan.yard, stands: [] } : undefined,
    plans: plan.plans.map((p, i) => ({ ...p, room: world.rooms[i]! })),
  };
  const planRooms = spaces([world.hall, ...world.rooms, ...(outside ? [outside.room] : [])], world.links);
  for (const [zone, room] of [world.hall, ...world.rooms].entries()) {
    const p = l.plans[zone - 1];
    const x = p?.x0 ?? l.hall.cx0,
      z = p?.z0 ?? l.hall.cz0;
    const turn = room.turn ?? 0;
    const { w, d } = rectangle(room);
    furnish(
      l,
      planRooms.get(room.id)!,
      zone,
      (x + (turn >= 2 ? w : 0)) * CELL,
      (z + (turn === 0 || turn === 3 ? d : 0)) * CELL,
      [0, -Math.PI / 2, Math.PI, Math.PI / 2][turn]!,
    );
  }
  if (outside && l.yard)
    furnish(
      l,
      planRooms.get(outside.room.id)!,
      l.yard.zone,
      (1 + outside.room.depth) * CELL,
      cellCentre(l.yard.door.cz) + outside.room.width,
      Math.PI / 2,
    );
  // Unreserved shared edges and room centres can contain furniture.
  function clear(zone: number, entry: Layout['spawn']) {
    if (!blocked(l, entry.x, entry.z)) return entry;
    for (let i = 1; i <= 100; i++)
      for (let j = 0; j < 16 * i; j++) {
        const a = (j * Math.PI) / (8 * i),
          x = entry.x + Math.sin(a) * i * 0.25,
          z = entry.z + Math.cos(a) * i * 0.25;
        if (zoneAt(l, x, z) === zone && !blocked(l, x, z)) return { ...entry, x, z };
      }
    return entry;
  }
  l.spawn = clear(0, l.spawn);
  for (const plan of l.plans) plan.entry = clear(plan.zone, plan.entry);
  return l;
}
function buildHouse(world: World): Layout {
  const ceilings = [world.hall, ...world.rooms].map((r) => (r.height ?? 3) + 0.2);
  const rooms = [world.hall, ...world.rooms];
  const rects = rooms.map(rectangle);
  const ox = 1 - Math.min(...rects.map((r) => r.x)),
    oz = 1 - Math.min(...rects.map((r) => r.z));
  const cols = ox + 1 + Math.max(...rects.map((r) => r.x + r.w));
  const rows = oz + 1 + Math.max(...rects.map((r) => r.z + r.d));
  const h = rects[0]!;
  if (world.outside && (world.hall.turn !== 1 || h.x + ox !== 1))
    throw Error('Entrance must face west on the exterior');
  const hall = { cx0: h.x + ox, cz0: h.z + oz, len: h.w, rows: h.d };
  const floor = new Uint8Array(cols * rows);
  const zone = new Int16Array(cols * rows).fill(-1);
  const door = new Float64Array(cols * rows);
  function set(x: number, z: number, id: number, height = 0) {
    const i = (z + oz) * cols + x + ox;
    floor[i] = 1;
    zone[i] = id;
    door[i] = height;
  }
  rects.forEach(({ x, z, w, d }, i) => {
    for (let u = 0; u < w; u++) for (let v = 0; v < d; v++) set(x + u, z + v, i);
  });
  const ids = new Map(rooms.map((r, i) => [r.id, i]));
  const portals: Portal[] = [];
  for (const cut of world.links) {
    const { dx, dz, width, height, gap } = cut;
    const from = ids.get(cut.from)!,
      to = ids.get(cut.to)!;
    const p = {
      from,
      to,
      x: (ox + cut.x + (dx * width) / 2) * CELL,
      z: (oz + cut.z + (dz * width) / 2) * CELL,
      nx: dz,
      nz: -dx,
      width: width * CELL,
      height,
      gap: gap * CELL,
    };
    portals.push(p, reverse(p));
    if (gap)
      for (let j = 0; j < width; j++)
        set(
          Math.floor(cut.x + dx * (j + 0.5) + dz * 0.5),
          Math.floor(cut.z + dz * (j + 0.5) - dx * 0.5),
          from,
          height,
        );
  }
  const plans: RoomPlan[] = world.rooms.map((room, i) => {
    const zone = i + 1,
      { x, z, w, d } = rects[zone]!,
      x0 = x + ox,
      z0 = z + oz;
    const p = portals.find((p) => p.from === zone);
    const entry = p ? approach(p) : { x: (x0 + w / 2) * CELL, z: (z0 + d / 2) * CELL, yaw: 0 };
    return { room, zone, x0, z0, w, d, entry, side: room.turn === 2 ? 'south' : 'north' };
  });
  return {
    frames: [],
    ceilings,
    cols,
    rows,
    floor,
    zone,
    door,
    plans,
    portals,
    placements: [],
    props: [],
    tables: [],
    obstacles: [],
    styles: rooms.map((r) => r.style),
    spawn:
      world.hall.floor === 1
        ? { x: cellCentre(hall.cx0), z: cellCentre(hall.cz0), yaw: -Math.PI / 2 }
        : portals.some((p) => p.from === 0)
          ? approach(portals.find((p) => p.from === 0)!)
          : { x: (hall.cx0 + hall.len / 2) * CELL, z: (hall.cz0 + hall.rows / 2) * CELL, yaw: 0 },
    hallId: world.hall.id,
    hallName: world.hall.name,
    yardName: world.outside?.room.name ?? 'Yard',
    hall,
  };
}

// ---- the yard -----------------------------------------------------------------------

/** Which of the hall's two rows the front door opens from: the first, on the north. */
const FRONT_DOOR_LANE = 0;

/** The yard's margins round the house, in cells: the front (west) is where the porch and the path are. The stored yard dimensions set the usable plot. */
export const YARD = { front: 6, side: 3, back: 3 } as const;
type Margins = { front: number; side: number; back: number };
const PORCH = { w: 3, d: 2 } as const;

/** Moves everything in a layout by whole cells. */
function shifted(l: Layout, dx: number, dz: number): Layout {
  const mx = dx * CELL;
  const mz = dz * CELL;
  const at = <T extends { x: number; z: number }>(o: T): T => ({ ...o, x: o.x + mx, z: o.z + mz });
  return {
    ...l,
    portals: l.portals.map(at),
    plans: l.plans.map((p) => ({
      ...p,
      x0: p.x0 + dx,
      z0: p.z0 + dz,
      entry: at(p.entry),
    })),
    placements: l.placements.map(at),
    props: l.props.map(at),
    tables: l.tables.map(at),
    obstacles: l.obstacles.map(at),
    spawn: at(l.spawn),
    hall: { ...l.hall, cx0: l.hall.cx0 + dx, cz0: l.hall.cz0 + dz },
  };
}
/** The grid of a house in a yard of given margins: no widgets or decor outside yet. */
function yardGrid(house: Layout, outside: Outside, m: Margins): Layout {
  const l = shifted(house, m.front, m.side);
  const cols = house.cols + m.front + m.back;
  const rows = house.rows + 2 * m.side;
  const floor = new Uint8Array(cols * rows);
  const zone = new Int16Array(cols * rows);
  const door = new Float64Array(cols * rows);
  const ground = new Uint8Array(cols * rows);
  const hx0 = m.front;
  const hz0 = m.side;
  const yardZone = house.plans.length + 1;
  for (let cz = 0; cz < rows; cz++) {
    for (let cx = 0; cx < cols; cx++) {
      const i = cz * cols + cx;
      const inHouse = cx >= hx0 && cx < hx0 + house.cols && cz >= hz0 && cz < hz0 + house.rows;
      if (inHouse) {
        const j = (cz - hz0) * house.cols + (cx - hx0);
        floor[i] = house.floor[j]!;
        zone[i] = house.zone[j]!;
        door[i] = house.door[j]!;
      } else {
        floor[i] = 1;
        zone[i] = yardZone;
        ground[i] = GROUND.grass;
      }
    }
  }
  // The front door: the house's west wall, at the end of the hall's first row. It belongs to the hall.
  const dz = l.hall.cz0 + FRONT_DOOR_LANE;
  const dcx = hx0;
  floor[dz * cols + dcx] = 1;
  zone[dz * cols + dcx] = 0;
  door[dz * cols + dcx] = DOOR_H;
  const front = {
    from: 0,
    to: yardZone,
    x: (dcx + 1) * CELL,
    z: cellCentre(dz),
    nx: -1,
    nz: 0,
    width: CELL,
    height: DOOR_H,
    gap: CELL,
  };
  l.portals.push(front, reverse(front));
  // The porch before it, centred on the door, and the path from there to the gate.
  const porch = { x0: hx0 - PORCH.d, z0: dz - Math.floor(PORCH.w / 2), w: PORCH.w, d: PORCH.d };
  for (let cz = porch.z0; cz < porch.z0 + porch.w; cz++)
    for (let cx = porch.x0; cx < porch.x0 + porch.d; cx++) ground[cz * cols + cx] = GROUND.porch;
  for (let cx = 0; cx < porch.x0; cx++) ground[dz * cols + cx] = GROUND.path;

  const lamps: Yard['lamps'] = [
    { key: 'porch', x: hx0 * CELL - PORCH.d * CELL * 0.5, z: cellCentre(dz), kind: 'porch' },
  ];
  // A lamp post every three cells along the path, on alternate sides, just off its edge.
  for (let cx = porch.x0 - 2, k = 0; cx >= 1; cx -= 3, k++)
    lamps.push({
      key: `post-${cx}`,
      x: cellCentre(cx),
      z: cellCentre(dz) + (k % 2 ? 1 : -1) * (CELL / 2 + 0.05),
      kind: 'post',
    });
  const posts = [porch.z0 * CELL + 0.15, (porch.z0 + porch.w) * CELL - 0.15].map((z) => ({
    x: porch.x0 * CELL + 0.15,
    z,
  }));
  const obstacles = [
    ...l.obstacles,
    ...posts.map((p) => ({ ...p, r: 0.14 })),
    ...lamps.filter((p) => p.kind === 'post').map((p) => ({ x: p.x, z: p.z, r: 0.14 })),
  ];

  // The outside remains one box. Only rooms against its skin get a pane.
  const hz1 = hz0 + house.rows,
    hx1 = hx0 + house.cols;
  const windows: Yard['windows'] = [];
  for (const { zone, x0, z0, w, d } of l.plans) {
    const x = (x0 + w / 2) * CELL,
      z = (z0 + d / 2) * CELL;
    const pane = { zone, x, z, cx: Math.floor(x / CELL), cz: Math.floor(z / CELL), lit: false };
    if (z0 === hz0 + 1) windows.push({ ...pane, z: hz0 * CELL, cz: hz0 - 1, rotY: Math.PI });
    else if (z0 + d === hz1 - 1) windows.push({ ...pane, z: hz1 * CELL, cz: hz1, rotY: 0 });
    else if (x0 === hx0 + 1) windows.push({ ...pane, x: hx0 * CELL, cx: hx0 - 1, rotY: -Math.PI / 2 });
    else if (x0 + w === hx1 - 1) windows.push({ ...pane, x: hx1 * CELL, cx: hx1, rotY: Math.PI / 2 });
  }
  const yardStyle: Style = { ...l.styles[0]!, accent: outside.style.groundColour };
  const yard: Yard = {
    zone: yardZone,
    eave: Math.max(...house.ceilings) + EAVE_MARGIN,
    style: outside.style,
    sky: outside.sky,
    ground,
    house: { x0: hx0, z0: hz0, x1: hx0 + house.cols, z1: hz1 },
    door: { cx: dcx, cz: dz },
    porch,
    gate: { cx: 0, cz: dz },
    // On the path, a few steps out from the porch, looking at the house.
    entry: { x: cellCentre(Math.max(0, porch.x0 - 2)), z: cellCentre(dz), yaw: -Math.PI / 2 },
    lamps,
    posts,
    placed: {},
    stands: [],
    windows,
    lantern: false,
  };
  return { ...l, cols, rows, floor, zone, door, obstacles, styles: [...l.styles, yardStyle], yard };
}
/**
 * How far outside the player is, from 0 (inside) to 1 (in the yard): it rises
 * across the front door to its outer edge. Light reaches another 1.5 m
 * into the hall. Fog can finish its transition at the inner edge instead.
 */
export function outdoorness(layout: Layout, x: number, z: number, hallReach = 1.5): number {
  const yard = layout.yard;
  if (!yard) return 0;
  const zone = zoneAt(layout, x, z);
  if (zone === yard.zone) return 1;
  if (zone !== 0) return 0;
  const outer = yard.door.cx * CELL;
  const inner = outer + CELL + hallReach;
  if (x > inner || Math.abs(z - cellCentre(yard.door.cz)) > CELL * 1.5) return 0;
  return Math.max(0, Math.min(1, (inner - x) / (inner - outer)));
}

/** True when a zone is the yard. */
export const isYard = (layout: Layout, zone: number): boolean =>
  layout.yard !== undefined && zone === layout.yard.zone;

export function zoneAt(layout: Layout, x: number, z: number): number {
  const cx = Math.floor(x / CELL);
  const cz = Math.floor(z / CELL);
  if (cx < 0 || cz < 0 || cx >= layout.cols || cz >= layout.rows) return -1;
  return layout.zone[cz * layout.cols + cx]!;
}

/** True when a circle of radius `r` at (x, z) overlaps a wall or a piece of furniture. */
export function blocked(layout: Layout, x: number, z: number, r = PLAYER_R): boolean {
  const { cols, rows, floor } = layout;
  const x0 = Math.floor((x - r) / CELL);
  const x1 = Math.floor((x + r) / CELL);
  const z0 = Math.floor((z - r) / CELL);
  const z1 = Math.floor((z + r) / CELL);
  for (let cz = z0; cz <= z1; cz++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (cx >= 0 && cz >= 0 && cx < cols && cz < rows && floor[cz * cols + cx]) continue;
      // Nearest point of the solid cell to the circle's centre.
      const nx = Math.max(cx * CELL, Math.min(x, (cx + 1) * CELL));
      const nz = Math.max(cz * CELL, Math.min(z, (cz + 1) * CELL));
      if ((x - nx) ** 2 + (z - nz) ** 2 < r * r) return true;
    }
  }
  for (const o of layout.obstacles) if ((x - o.x) ** 2 + (z - o.z) ** 2 < (r + o.r) ** 2) return true;
  return false;
}

/** Where a move ends up: the whole step when it's free, else whatever slides along the wall. */
export function slide(
  layout: Layout,
  x: number,
  z: number,
  dx: number,
  dz: number,
  r = PLAYER_R,
): { x: number; z: number } {
  // Steps shorter than the radius, so a fast frame can't jump a wall.
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.5)));
  for (let i = 0; i < n; i++) {
    const sx = dx / n;
    const sz = dz / n;
    if (!blocked(layout, x + sx, z + sz, r)) {
      x += sx;
      z += sz;
    } else if (!blocked(layout, x + sx, z, r)) {
      x += sx;
    } else if (!blocked(layout, x, z + sz, r)) {
      z += sz;
    } else break;
  }
  return { x, z };
}

/**
 * Where the player stands once the plan has changed under them: in the same
 * room, as far from its door as they were, so a level redrawn mid-walk doesn't
 * throw them back to the start. Null when they were nowhere that still exists.
 */
export function carryOver(
  prev: Layout,
  next: Layout,
  at: { x: number; z: number; yaw: number },
): { x: number; z: number; yaw: number } | null {
  const z = zoneAt(prev, at.x, at.z);
  if (z < 0) return null;
  // In the yard: as far from the front door as before, when there is still a yard.
  if (isYard(prev, z)) {
    if (!next.yard) return null;
    const want = {
      x: next.yard.entry.x + (at.x - prev.yard!.entry.x),
      z: next.yard.entry.z + (at.z - prev.yard!.entry.z),
      yaw: at.yaw,
    };
    if (zoneAt(next, want.x, want.z) === next.yard.zone && !blocked(next, want.x, want.z)) return want;
    return { ...next.yard.entry };
  }
  const from = prev.frames[z]!;
  const zone = next.frames.findIndex((f) => f.room.id === from.room.id);
  if (zone < 0) return null;
  const to = next.frames[zone]!;
  const a = to.angle - from.angle,
    dx = at.x - from.x0,
    dz = at.z - from.z0;
  const want = {
    x: to.x0 + dx * Math.cos(a) + dz * Math.sin(a),
    z: to.z0 + dz * Math.cos(a) - dx * Math.sin(a),
    yaw: at.yaw + a,
  };
  if (zoneAt(next, want.x, want.z) === zone && !blocked(next, want.x, want.z)) return want;
  return { ...(next.plans[zone - 1]?.entry ?? next.spawn) };
}

export function wallOf(layout: Layout, p: Placement) {
  if (isYard(layout, p.zone) || p.mount !== 'wall') return null;
  return p.widget.place.surface;
}

/** The plan as text, for tests and for reading a layout in a terminal. */
export function ascii(layout: Layout): string {
  const lines: string[] = [];
  for (let cz = 0; cz < layout.rows; cz++) {
    let line = '';
    for (let cx = 0; cx < layout.cols; cx++) {
      const i = cz * layout.cols + cx;
      const g = layout.yard?.ground[i] ?? 0;
      line += !layout.floor[i]
        ? '#'
        : g
          ? ' ,=_'[g]!
          : layout.door[i]
            ? '+'
            : layout.zone[i] === 0
              ? '.'
              : String.fromCharCode(96 + (layout.zone[i]! % 26 || 26));
    }
    lines.push(line);
  }
  return lines.join('\n');
}

// Search outward in 5 cm rings, staying inside the destination zone.
export function doorArrival(layout: Layout, door: Placement) {
  const yaw = door.rotY + Math.PI;
  const x = door.x + Math.sin(door.rotY),
    z = door.z + Math.cos(door.rotY);
  const reach = Math.hypot(layout.cols, layout.rows) * CELL;
  for (let i = 0; i <= reach * 20; i++) {
    const n = Math.max(1, Math.ceil(2 * Math.PI * i));
    for (let j = 0; j < n; j++) {
      const a = yaw + (j * 2 * Math.PI) / n;
      const u = x - i * 0.05 * Math.sin(a),
        v = z - i * 0.05 * Math.cos(a);
      if (zoneAt(layout, u, v) === door.zone && !blocked(layout, u, v)) return { x: u, z: v, yaw, pitch: 0 };
    }
  }
  return { ...layout.spawn, pitch: 0 };
}

// Test the player's feet in wall coordinates. A fast frame can slide to
// the collision radius in one step, so use a band, not a crossing plane.
export function enteringDoor(door: Placement, pose: { x: number; z: number; yaw: number }) {
  const x = pose.x - door.x,
    z = pose.z - door.z;
  const sin = Math.sin(door.rotY),
    cos = Math.cos(door.rotY);
  const depth = x * sin + z * cos;
  return (
    depth > 0 &&
    depth <= 0.55 &&
    Math.abs(x * cos - z * sin) <= 0.49 * door.widget.place.size &&
    Math.cos(pose.yaw - door.rotY) >= Math.cos(Math.PI / 5)
  );
}
