import { memo, useEffect, useMemo, type ComponentType } from 'react';
import * as THREE from 'three';
const folderOf = (key: string) => key.split('/').at(-2)!;
import { attentionOf } from '../world/schema';
import type { Layout } from '../world/layout';
import { Mesher, type V3 } from './mesher';
import { Bake, Box, Moulding, Marker, type LookProps } from './parts';
import { paintPlate, plateBody, plateFront, rim } from './plates';
import { textAtlas } from './textures';

// What each widget looks like is in its own folder, src/widgets/<type>/look.tsx,
// found here by itself. This file draws whichever one a placement names, and
// over it what every widget can have: the marker for something that needs attention.

const looks = import.meta.glob<{ default: ComponentType<LookProps<any>> }>('../widgets/*/look.tsx', {
  eager: true,
});
const LOOK = new Map(Object.entries(looks).map(([key, mod]) => [folderOf(key), mod.default]));

/** The colour of the marker over anything that needs attention, and of a lit lantern's glow. */
export const ATTENTION = '#ff8a5c';

function ViewOf(props: LookProps) {
  const { p } = props;
  const View = LOOK.get(p.widget.type);
  const flagged = attentionOf(p.widget) !== null;
  return (
    <>
      {View && <View {...props} />}
      {flagged && (
        <group position={[p.x, p.y, p.z]} rotation={[0, p.rotY, 0]}>
          <Marker
            y={
              (p.mount === 'wall' ? Math.max(0.8, (p.footprint?.[1] ?? 1) / 2 + 0.2) : 0.65) *
              p.widget.place.size
            }
            color={ATTENTION}
          />
        </group>
      )}
    </>
  );
}

/** How many door signs share one lettered texture: 8 rows of 4, which stays within 4096 pixels in Smooth. */
const SIGNS_PER_ATLAS = 32;
const WIDTH = 1.2,
  HEIGHT = 0.24;

type Sign = {
  room: Layout['plans'][number]['room'];
  sign: { x: number; y: number; z: number; rotY: number; scale: number };
};
function DoorPlate({ plan }: { plan: Sign }) {
  const { style } = plan.room;
  const body = useMemo(() => plateBody(style, WIDTH, HEIGHT), [style]);
  return (
    <group position={[0, 0, -0.03]}>
      <Moulding geometry={body} />
    </group>
  );
}

/**
 * Each room's name above its door, and a lantern beside it that's lit when
 * something in the room needs attention. However many rooms there are, the
 * boards, brackets and lanterns are one bake and the names one lettered texture
 * for every 32 rooms: a long hall is a handful of draws.
 */
export function DoorSigns({
  layout,
  lit,
  glow = false,
}: {
  layout: Layout;
  lit: (plan: Sign) => boolean;
  glow?: boolean;
}) {
  const plans: Sign[] = useMemo(
    () =>
      layout.portals
        .filter((p) => p.gap && p.from !== layout.yard?.zone && p.to !== layout.yard?.zone)
        .map((p) => {
          const clearance = layout.ceilings[p.from]! - p.height;
          return {
            room: layout.frames[p.to]!.room,
            sign: {
              x: p.x - p.nx * 0.03,
              z: p.z - p.nz * 0.03,
              rotY: Math.atan2(-p.nx, -p.nz),
              y: p.height + Math.min(0.45, clearance / 2),
              scale: Math.min(1, clearance / 0.36),
            },
          };
        }),
    [layout],
  );
  return (
    <>
      <Bake>
        {plans.map((plan, i) => {
          const pose = plan.sign;
          const on = lit(plan);
          return (
            <group
              key={i}
              position={[pose.x, pose.y, pose.z]}
              scale={pose.scale}
              rotation={[0, pose.rotY, 0]}
            >
              <DoorPlate plan={plan} />
              <group position={[-0.45, -1.9, 0]}>
                <Box size={[0.105, 0.31, 0.045]} at={[1.22, 1.9, 0]} color={plan.room.style.trim} />
                <Box size={[0.055, 0.045, 0.15]} at={[1.22, 1.78, 0.075]} color={rim(plan.room.style)} />
                <Box size={[0.14, 0.026, 0.14]} at={[1.22, 1.79, 0.15]} color={rim(plan.room.style)} />
                <Box
                  size={[0.11, 0.22, 0.11]}
                  at={[1.22, 1.91, 0.15]}
                  unlit={on}
                  color={on && glow ? [2, 1.35, 0.3] : on ? '#ffd24a' : '#998d73'}
                />
                <Box size={[0.14, 0.022, 0.14]} at={[1.22, 2.03, 0.15]} color={rim(plan.room.style)} />
                <Box size={[0.07, 0.024, 0.07]} at={[1.22, 2.052, 0.15]} color={plan.room.style.trim} />
              </group>
            </group>
          );
        })}
      </Bake>
      {Array.from({ length: Math.ceil(plans.length / SIGNS_PER_ATLAS) }, (_, k) => (
        <SignNames key={k} plans={plans.slice(k * SIGNS_PER_ATLAS, (k + 1) * SIGNS_PER_ATLAS)} />
      ))}
    </>
  );
}

/** Up to 32 rooms' names: one texture, one mesh of quads. */
function SignNames({ plans }: { plans: Sign[] }) {
  const key = JSON.stringify(
    plans.map(({ room: { name, style } }) => [name, style.plate, style.trim, style.accent]),
  );
  const atlas = useMemo(
    () =>
      textAtlas(
        plans.map(({ room }) => ({ text: room.name, style: room.style })),
        paintPlate,
        240,
        48,
      ),
    [key],
  );
  useEffect(() => () => atlas.tex.dispose(), [atlas]);
  const geometry = useMemo(() => {
    const m = new Mesher();
    plans.forEach((plan, i) => {
      const { x, y, z, rotY, scale } = plan.sign;
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      const depth = plateFront(plan.room.style) - 0.03;
      const at = (u: number, v: number): V3 => [
        x + scale * (u * cos + depth * sin),
        y + scale * v,
        z + scale * (-u * sin + depth * cos),
      ];
      const [u0, v0, u1, v1] = atlas.cells[i]!;
      m.quad(
        [
          at(-WIDTH / 2, -HEIGHT / 2),
          at(WIDTH / 2, -HEIGHT / 2),
          at(WIDTH / 2, HEIGHT / 2),
          at(-WIDTH / 2, HEIGHT / 2),
        ],
        [sin, 0, cos],
        [
          [u0, v0],
          [u1, v0],
          [u1, v1],
          [u0, v1],
        ],
      );
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(m.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(m.normals, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(m.uvs, 2));
    g.setIndex(m.indices);
    return g;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plans, atlas]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} receiveShadow>
      {/* The names sit a millimetre proud of their plates: the offset keeps them steady far down a hall. */}
      <meshLambertMaterial
        map={atlas.tex}
        emissive="#ffffff"
        emissiveMap={atlas.tex}
        emissiveIntensity={0.3}
        polygonOffset
        polygonOffsetFactor={-1}
        polygonOffsetUnits={-4}
      />
    </mesh>
  );
}
export const WidgetView = memo(
  ViewOf,
  (a, b) =>
    a.p.widget === b.p.widget &&
    a.p.footprint === b.p.footprint &&
    a.p.x === b.p.x &&
    a.p.z === b.p.z &&
    a.p.rotY === b.p.rotY &&
    a.p.zone === b.p.zone &&
    a.style.plate === b.style.plate &&
    a.style.accent === b.style.accent &&
    a.style.key === b.style.key &&
    a.glow === b.glow,
);
