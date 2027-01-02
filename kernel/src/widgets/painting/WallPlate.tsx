import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Mesh } from 'three';
import type { Placement } from '../../world/layout';
import { player } from '../../game/store';
import { REACH } from '../../game/picking';
import { useTexture } from '../../game/parts';
import { drawnTexture } from '../../game/textures';
import { plaque } from './plaque';

const engraving = 'bold 24px Arial, sans-serif';

// The bevel and engraving share one unbaked face and one visibility check.
export function WallPlate({ p, y, width, clearance, rail }: {
  p: Placement; y: number; width: number; clearance: number; rail: boolean;
}) {
  const ref = useRef<Mesh>(null);
  const { widget } = p;
  const size = widget.place.size;
  const empty = widget.shape === 'pictures' && !widget.content?.pictures?.length;
  const label = empty ? 'No pictures yet · ' + widget.label : widget.label;
  const plate = useMemo(() => {
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = engraving;
    return plaque(label, width * size, clearance, s => ctx.measureText(s).width);
  }, [label, width, size, clearance]);
  const tex = useTexture(() => drawnTexture(plate.mm, 42, widget.id, (ctx, _r, w, h) => {
    const brass = ctx.createLinearGradient(0, 0, 0, h);
    brass.addColorStop(0, '#e3ca91');
    brass.addColorStop(.4, '#ceb27a');
    brass.addColorStop(1, '#ac8d55');
    ctx.fillStyle = '#715731';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = brass;
    ctx.fillRect(1, 1, w - 2, h - 3);
    ctx.font = engraving;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ead49a';
    ctx.fillText(plate.text, w / 2, 30);
    ctx.fillStyle = '#302515';
    ctx.fillText(plate.text, w / 2, 29);
  }, plate.width), [plate, widget.id]);
  useFrame(() => {
    const dx = player.x - p.x, dz = player.z - p.z;
    ref.current!.visible = plate.height > 0 && dx * dx + dz * dz <= REACH * REACH;
  });
  return (
    <mesh ref={ref} name="wall-plate" userData={{ aim: false }}
      position={[0, rail ? y : y - (plate.gap + plate.height / 2) / size, rail ? 0 : .002 / size]}>
      <planeGeometry args={[plate.width / size, plate.height / size]} />
      <meshBasicMaterial map={tex} />
    </mesh>
  );
}
