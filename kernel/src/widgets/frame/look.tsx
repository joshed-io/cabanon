import { Framed } from '../painting/Framed';
import { trim } from '../../../shared/space.mjs';
import type { FrameBody } from './fields';
import { Box, Interactable, usePicture, type LookProps } from '../../game/parts';
import { shade } from '../../game/textures';

/** How far back the frame leans on its stand. */
const LEAN = 0.2;

/** A photo frame standing on the table, leaning back on its stand, fitted to the picture's shape. */
export default function Frame({ p, style, source }: LookProps<FrameBody>) {
  const widget = p.widget;
  const { pic, failed } = usePicture(source, widget.image, p.zone);
  const aspect = pic?.aspect ?? 4 / 3;
  // Fit the picture in 0.3 m by 0.26 m, whatever its shape.
  const w = Math.min(0.3, 0.26 * aspect);
  const h = w / aspect;
  const height = h + (widget.look === 'wood' ? .05 : trim(widget.look) * .25);
  // Put the tip against the back even on tall prints with a wide mount.
  const tipY = height * .75 * Math.cos(LEAN);
  const tipZ = .03 - height * .75 * Math.sin(LEAN) - .015;
  const blank = failed ? '#6d5f55' : '#b9ae99';
  const wood = shade(style.wood, -0.06);
  return (
    <Interactable p={p} plateStyle={style} box={{ size: [0.42, 0.38, 0.4], at: [0, 0.17, 0] }}>
      <group position={[0, 0, 0.03]} rotation={[-LEAN, 0, 0]}>
        <group position={[0, height / 2, -.01]}>
          <Framed look={widget.look} desk scale={.25} w={w} h={h}>
            <mesh>
              <planeGeometry args={[w, h]} />
              {pic ? <meshBasicMaterial map={pic.texture} color="#d9d4cc" /> : <meshLambertMaterial color={blank} />}
            </mesh>
          </Framed>
        </group>
      </group>
      {/* The stand behind it. */}
      <Box size={[0.03, tipY / Math.cos(.35), 0.012]} at={[0, tipY / 2, tipZ - tipY * Math.tan(.35) / 2]} rot={[0.35, 0, 0]} color={wood} />
    </Interactable>
  );
}
