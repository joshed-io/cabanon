import { Screen } from '../video/Screen';
import type { PaintingBody } from './fields';
import { Interactable, Plate, usePicture, type LookProps } from '../../game/parts';
import { shade } from '../../game/textures';
import { photoBox, trim } from '../../../shared/space.mjs';
import { Framed } from './Framed';

export default function Painting({ p, style, source }: LookProps<PaintingBody>) {
  const widget = p.widget;
  const full = photoBox(widget.kind, widget.content, widget.look)!;
  const [width, height] = p.footprint ?? full;
  const edge = trim(widget.look);
  // Keep the legacy fixed-width wood unless even the trim cannot fit.
  const scale = widget.look === 'wood' && Math.min(width,height) >= edge + .06
    ? 1 : (width - .06) / (full[0] - .06);
  const border = edge * scale;
  const maxW = Math.max(.001, width - .06 - border);
  const maxH = Math.max(.001, height - .06 - border);
  const side = Math.max(maxW, maxH) * widget.place.size * 400;
  const { pic, failed } = usePicture(source, widget.image, p.zone, side);
  const video = widget.kind === 'video';
  const aspect = video ? maxW / maxH : pic?.aspect ?? maxW / maxH;
  const w = Math.min(maxW, maxH * aspect);
  const h = w / aspect;
  const plate = Math.max(.001, Math.min(.86, w + border - .02, (h + border) * 2));
  return (
    <Interactable p={p}>
      <Framed look={widget.look} wood={shade(style.wood, -.04)} scale={scale} w={w} h={h}>
        {video ? <Screen p={p} w={w} h={h} url={widget.movie} poster={pic?.texture}/> :
        <mesh name={pic ? 'wall-photo' : 'empty-photo'}>
          <planeGeometry args={[w, h]} />
          {pic ? <meshBasicMaterial map={pic.texture} color="#d9d4cc" /> : <meshLambertMaterial color={failed ? '#6d5f55' : '#b9ae99'} />}
        </mesh>}
        {source.id !== 'gallery' && <group position={[0, -(h + border) / 2 + plate * .085, .007]} scale={plate / .94}>
          <Plate widget={widget} at={[.94, 0, 0]} />
        </group>}
      </Framed>
    </Interactable>
  );
}
