import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EYE_H, zoneAt, type Layout, type Portal } from '../world/layout';
import { player } from './store';

// Shells include the cut cells owned by a room. Through a grazing cut
// we may see only that shell. Contents require a ray through both mouths.
// Each path keeps its own angular window, including alternate paths in loops.
/** How much wider than the doorway an opening is taken to be, in metres: a line grazing its edge still counts. */
const SLACK = 0.05;
/** How far past the fog's far end a doorway must be before it's left out, in metres: the head's bob and a frame's lag. */
const FOG_SLACK = 0.25;

/** Off draws every room and everything in it, for comparing the picture with and without culling (`__wc.cull`). */
export const culling = { on: true, outside: false, depth: 0, peak: 0, ms: 0, frames: 0 };

/** Set when something comes into view: what was hidden cast no shadow, so `Lamps` (Scene.tsx) draws the shadows again soon. */
export const shadowsStale = { pending: false };

type ItemRec = { obj: THREE.Object3D; x: number; z: number; r: number };
type ZoneRec = {
  id: string;
  zone: number;
  group: THREE.Group | null;
  items: Set<ItemRec>;
  inside: Set<THREE.Object3D>;
  shell: boolean;
  windows: Array<[number, number]>;
};

const ZoneCtx = createContext<ZoneRec | null>(null);

/** A group that, hidden, isn't visited for its matrices either: three.js would walk it all every frame. */
export function culled(g: THREE.Object3D | null): void {
  if (!g || g.userData.culls) return;
  g.userData.culls = true;
  const update = g.updateMatrixWorld.bind(g);
  g.updateMatrixWorld = (force?: boolean) => {
    if (g.visible) update(force);
  };
}

/**
 * One thing in a room, culled by itself when the room is seen through its door:
 * `x`, `z` and `r` are a circle on the floor that holds all of it. In the yard it's always drawn.
 */
export function Item({ x, z, r, children }: { x: number; z: number; r: number; children: ReactNode }) {
  const zone = useContext(ZoneCtx);
  const ref = useRef<THREE.Group>(null);
  useEffect(() => {
    const obj = ref.current;
    if (!zone || !obj) return;
    culled(obj);
    const rec = { obj, x, z, r };
    zone.items.add(rec);
    return () => {
      zone.items.delete(rec);
    };
  }, [zone, x, z, r]);
  return <group ref={ref}>{children}</group>;
}

/** What's in a room that isn't an item (tables, decor): drawn only when the room's inside can be seen. In the yard, always. */
export function Inside({ children }: { children: ReactNode }) {
  const zone = useContext(ZoneCtx);
  const ref = useRef<THREE.Group>(null);
  useEffect(() => {
    const obj = ref.current;
    if (!zone || !obj) return;
    culled(obj);
    zone.inside.add(obj);
    return () => {
      zone.inside.delete(obj);
    };
  }, [zone]);
  return <group ref={ref}>{children}</group>;
}

function gate(p: Portal, owner: number) {
  const box = new THREE.Box3();
  for (const t of [0, p.gap])
    for (const u of [-p.width / 2, p.width / 2])
      box.expandByPoint(
        new THREE.Vector3(p.x + t * p.nx - u * p.nz, t ? 0 : p.height, p.z + t * p.nz + u * p.nx),
      );
  box.min.y = 0;
  return { p, owner, box: box.expandByScalar(0.2) };
}

const eye = new THREE.Vector3();
const look = new THREE.Quaternion();
const turn = new THREE.Euler();
const one = new THREE.Vector3(1, 1, 1);
const view = new THREE.Matrix4();
const frustum = new THREE.Frustum();

const ahead = new THREE.Vector3();
const tau = Math.PI * 2;
// atan2 wraps at west. Unwrap relative to the preceding window, keeping
// even the first mouth (which may straddle west) a single interval.
function narrow(p: Portal, t: number, lo: number, hi: number): [number, number] {
  const x = p.x + p.nx * t - eye.x,
    z = p.z + p.nz * t - eye.z;
  const d = x * p.nx + z * p.nz,
    side = z * p.nx - x * p.nz,
    half = p.width / 2 + SLACK;
  if (d < -0.001) return [1, 0];
  if (d <= 0.001 && Math.abs(side) <= half) return [lo, hi];
  const base = Math.atan2(p.nz, p.nx);
  const a = base + Math.atan2(side - half, Math.max(d, 0.0001));
  const b = base + Math.atan2(side + half, Math.max(d, 0.0001));
  if (!Number.isFinite(lo)) return [a, b];
  const shift = tau * Math.round((lo + hi - a - b) / (2 * tau));
  return [Math.max(lo, a + shift), Math.min(hi, b + shift)];
}

function inView(it: ItemRec, windows: ZoneRec['windows']) {
  if (!windows.length) return false;
  const x = it.x - eye.x,
    z = it.z - eye.z,
    d = Math.hypot(x, z);
  if (d <= it.r) return true;
  const a = Math.atan2(z, x),
    half = Math.asin(it.r / d);
  return windows.some(([lo, hi]) => {
    if (!Number.isFinite(lo)) return true;
    const centre = a + tau * Math.round(((lo + hi) / 2 - a) / tau);
    return centre + half >= lo && centre - half <= hi;
  });
}

/** Shows or hides, and says whether it has just come into view. */
function show(o: THREE.Object3D, on: boolean): boolean {
  if (o.visible === on) return false;
  o.visible = on;
  return on;
}

export function visibility(layout: Layout) {
  const zones: ZoneRec[] = [layout.hallId, ...layout.plans.map((p) => p.room.id)].map((id, zone) => ({
    id,
    zone,
    group: null,
    items: new Set(),
    inside: new Set(),
    windows: [],
    shell: false,
  }));
  const graph = Array.from({ length: zones.length + 1 }, () => [] as ReturnType<typeof gate>[]);
  layout.portals.forEach((p, i) => graph[p.from]!.push(gate(p, layout.portals[i - (i % 2)]!.from)));
  function trace(
    player: { x: number; z: number; yaw: number; pitch: number },
    projection: THREE.Matrix4,
    range: number,
  ) {
    const here = zoneAt(layout, player.x, player.z);
    // The view from where the player is now, not from the last frame's camera: the player's frame may run after this one.
    eye.set(player.x, EYE_H, player.z);
    look.setFromEuler(turn.set(player.pitch, player.yaw, 0, 'YXZ'));
    view.compose(eye, look, one).invert().premultiply(projection);
    frustum.setFromProjectionMatrix(view);
    ahead.set(0, 0, -1).applyQuaternion(look);
    const far = range + FOG_SLACK;
    for (const z of zones) {
      z.shell = false;
      z.windows.length = 0;
    }
    const path = new Set<number>();
    let deepest = 0,
      outside = false;
    function visit(id: number, lo: number, hi: number) {
      const zone = zones[id];
      if (zone) {
        if (zone.windows.some(([a, b]) => a <= lo && hi <= b)) return;
        zone.shell = true;
        zone.windows.push([lo, hi]);
      }
      if (id === layout.yard?.zone) outside = true;
      path.add(id);
      deepest = Math.max(deepest, path.size);
      for (const { p, box, owner } of graph[id] ?? []) {
        if (path.has(p.to)) continue;
        const x = p.x - eye.x,
          z = p.z - eye.z;
        const distance = x * p.nx + z * p.nz;
        // The eye may be in the tunnel itself. Start at its exit in that case.
        const inside =
          distance < 0 && distance >= -p.gap && Math.abs(z * p.nx - x * p.nz) <= p.width / 2 + SLACK;
        if (!inside && (distance < 0 || !frustum.intersectsBox(box))) continue;
        const depth =
          x * ahead.x +
          z * ahead.z -
          eye.y * ahead.y +
          Math.min(0, p.height * ahead.y) -
          (Math.abs(p.nx * ahead.z - p.nz * ahead.x) * p.width) / 2;
        if (depth + Math.min(0, p.gap * (p.nx * ahead.x + p.nz * ahead.z)) > far) continue;
        let [a, b] = inside ? [lo, hi] : narrow(p, 0, lo, hi);
        if (a > b) continue;
        if (p.gap) {
          zones[owner]!.shell = true;
          [a, b] = narrow(p, p.gap, a, b);
        }
        if (a <= b) visit(p.to, a, b);
      }
      path.delete(id);
    }
    visit(here, -Infinity, Infinity);
    return { deepest, outside };
  }
  return { zones, trace };
}

/** Every room, each in a group of its own, shown only when it can be seen. `children` draws one room's things, by zone. */
export function Rooms({ layout, children }: { layout: Layout; children: (zone: number) => ReactNode }) {
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const { zones, trace } = useMemo(() => visibility(layout), [layout.floor]);
  useFrame(() => {
    const start = performance.now();
    const { deepest, outside } = trace(
      player,
      camera.projectionMatrix,
      (scene.fog as THREE.Fog | null)?.far ?? Infinity,
    );
    culling.outside = outside;
    let came = false;
    for (const z of zones) {
      const visible = !culling.on || z.shell;
      if (z.group) came = show(z.group, visible) || came;
      if (!visible) continue;
      for (const obj of z.inside) came = show(obj, !culling.on || !!z.windows.length) || came;
      for (const it of z.items) came = show(it.obj, !culling.on || inView(it, z.windows)) || came;
    }
    if (came) shadowsStale.pending = true;
    culling.depth = deepest;
    culling.peak = Math.max(culling.peak, deepest);
    culling.ms += performance.now() - start;
    culling.frames++;
  }, -0.1);

  return (
    <>
      {zones.map((zr) => (
        <group
          key={zr.id}
          ref={(g) => {
            zr.group = g;
            culled(g);
          }}
        >
          <ZoneCtx.Provider value={zr}>{children(zr.zone)}</ZoneCtx.Provider>
        </group>
      ))}
    </>
  );
}

/** True when `o` and everything above it is shown: a `useFrame` for something nobody can see can stop there. */
export function shown(o: THREE.Object3D | null): boolean {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
}
