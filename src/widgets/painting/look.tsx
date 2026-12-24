import type { PaintingBody } from './fields';
import { Box, Interactable, Plate, usePicture, type LookProps } from '../../game/parts';
import { shade } from '../../game/textures';
import { photoBox, photoBorder, photoScale } from '../../../shared/space.mjs';

/** The whole picture, within the same frame the placement preview reserved. */
export default function Painting({ p, style, source }: LookProps<PaintingBody>) {
  const widget = p.widget;
  const [width, height] = p.footprint ?? photoBox(widget.kind, widget.content)!;
  const maxW = Math.max(0.001, width - photoBorder);
  const maxH = Math.max(0.001, height - photoBorder);
  const side = Math.max(maxW, maxH) * widget.place.size * 400;
  const { pic, failed } = usePicture(source, widget.image, p.zone, side);
  const aspect = pic?.aspect ?? maxW / maxH;
  const w = Math.min(maxW, maxH * aspect);
  const h = w / aspect;
  const wood = 0.14 * photoScale;
  const plate = Math.min(0.86, w + wood - 0.02, (h + wood) * 2);
  return (
    <Interactable p={p}>
      <Box size={[w + wood, h + wood, 0.046]} at={[0, 0, 0.023]} color={shade(style.wood, -0.04)} />
      <Box size={[w + 0.055, h + 0.055, 0.018]} at={[0, 0, 0.048]} color="#b8944a" />
      <mesh position={[0, 0, 0.061]} name={pic ? 'wall-photo' : 'empty-photo'}>
        <planeGeometry args={[w, h]} />
        {pic ? <meshBasicMaterial map={pic.texture} color="#d9d4cc" /> : <meshLambertMaterial color={failed ? '#6d5f55' : '#b9ae99'} />}
      </mesh>
      <group position={[0, -(h + wood) / 2 + plate * 0.085, 0.068]} scale={plate / 0.94}>
        <Plate widget={widget} at={[0.94, 0, 0]} />
      </group>
    </Interactable>
  );
}
