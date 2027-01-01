import { letter } from '../../game/lettering';
import { printPage, units } from './print';
import { Framed } from '../painting/Framed';
import type { SignBody, SignLook } from './fields';
import { Box, Face, Interactable, useTexture, type LookProps } from '../../game/parts';
import { drawnTexture, grain, inkOn, shade } from '../../game/textures';

const SIGN_FONT: Record<SignLook, string> = {
  label: 'Arial, sans-serif',
  paper: 'Arial, sans-serif',
  lettering: 'Arial, sans-serif',
  framed: 'Georgia, serif',
  banner: 'Georgia, "Times New Roman", serif',
  chalk: '"Chalkboard SE", "Comic Sans MS", "Segoe Print", "Bradley Hand", cursive',
  neon: '"Arial Rounded MT Bold", "Helvetica Neue", Helvetica, Arial, sans-serif',
};

export default function Sign({ p, style, glow }: LookProps<SignBody>) {
  const widget = p.widget;
  const [width, height] = p.footprint ?? [1.4, 1];
  const { look, place: { size }, textSize = 'small' } = widget;
  const W = width - (look === 'banner' ? .2 : look === 'framed' ? .16 : .1);
  const H = height - (look === 'framed' ? .16 : .1);
  const PW = Math.round(W * size * units), PH = Math.round(H * size * units);
  const ground = look === 'neon' ? '#17141c' : widget.colour ??
    (look === 'chalk' ? '#27302c' : look === 'banner' ? '#efe6cf' : '#faf6ea');
  const ink = look === 'neon' ? widget.colour ?? '#ff6fae' :
    inkOn(look === 'lettering' ? style.wallColour : ground);
  const heading = widget.kind !== 'sign' || !widget.text.trim() ? widget.label : '';
  const tex = useTexture(
    () =>
      drawnTexture(PW, PH, `sign:${widget.id}`, (ctx, r, w, h) => {
        if (look !== 'lettering') {
          ctx.fillStyle = ground;
          ctx.fillRect(0, 0, w, h);
        }
        if (look === 'banner') {
          // A hem top and bottom in the room's colour, and the fall of the cloth.
          ctx.fillStyle = style.accent;
          ctx.fillRect(0, 0, w, h * .02);
          ctx.fillRect(0, h - h * .02, w, h * .02);
          for (let x = 0; x < w; x += 24) {
            ctx.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.05})`;
            ctx.fillRect(x, 0, 12, h);
          }
        } else if (look === 'chalk') {
          for (let k = 0; k < 10; k++) {
            ctx.fillStyle = `rgba(230,236,226,${0.03 + r() * 0.04})`;
            ctx.fillRect(Math.floor(r() * w), Math.floor(r() * h), 20 + Math.floor(r() * 50), 2 + Math.floor(r() * 4));
          }
        }
        ctx.fillStyle = ink;
        if (look === 'neon') {
          ctx.shadowColor = ink;
          const em = h * .26;
          ctx.shadowBlur = em * .3 * (ctx.canvas.width / w);
          if (!heading) letter(ctx, widget.text, SIGN_FONT.neon, .1*w, .1*h, .8*w, .8*h, em, em*.45);
        }
        if (look !== 'neon' || heading) {
          printPage(ctx, heading, widget.text, SIGN_FONT[look], w, h, textSize, look === 'neon' ? h*.2 : undefined);
        }
        if (look !== 'neon' && look !== 'lettering') grain(ctx, r, w, h, 0.02);
        if (look === 'framed') {
          const sheen = ctx.createLinearGradient(0, 0, w, h);
          sheen.addColorStop(0, '#ffffff35');
          sheen.addColorStop(.4, '#ffffff08');
          sheen.addColorStop(.401, '#ffffff00');
          ctx.fillStyle = sheen;
          ctx.fillRect(0, 0, w, h);
        }
      }, W * size, true),
    [widget.id, heading, widget.text, look, ground, ink, style.accent, PW, PH, size, textSize],
  );
  const frame = look === 'chalk' ? style.wood : shade(ground, -0.08);
  return (
    <Interactable p={p} box={{ size: [width, height, 0.3], at: [0, 0, 0.15] }}>
      {look === 'lettering' ? (
        <mesh position={[0,0,.009]}>
          <planeGeometry args={[W,H]} />
          <meshBasicMaterial transparent map={tex} depthWrite={false} />
        </mesh>
      ) : look === 'framed' ? (
        <Framed look="black" w={W} h={H} scale={.4}>
          <Face size={[W,H]} at={[0,0,0]} map={tex} glow={.12} />
        </Framed>
      ) : look === 'paper' ? (
        <>
          <Box size={[W,H,.006]} at={[.006,-.007,.003]} color={shade(ground,-.32)} />
          <Face size={[W,H]} at={[0,0,.009]} map={tex} glow={.14} />
          <Box size={[.035,.035,.022]} at={[0,H*.46,.022]} color="#a43923" />
        </>
      ) : look === 'label' ? (
        <>
          <Box size={[W,H,.024]} at={[0,0,.016]} color={frame} />
          <Face size={[W,H]} at={[0,0,.03]} map={tex} glow={.14} />
        </>
      ) : look === 'banner' ? (
        <>
          {/* A rod on two brackets, and the cloth hanging from it. */}
          <Box size={[W + 0.2, 0.04, 0.04]} at={[0, H / 2 + 0.03, 0.06]} color={style.wood} />
          {[-W / 2 - 0.04, W / 2 + 0.04].map((x) => (
            <Box key={x} size={[0.04, 0.04, 0.08]} at={[x, H / 2 + 0.03, 0.04]} color="#2a2520" />
          ))}
          <Face size={[W, H]} at={[0, 0, 0.045]} map={tex} glow={0.14} />
        </>
      ) : look === 'neon' ? (
        <>
          <Box size={[W + 0.06, H + 0.06, 0.04]} at={[0, 0, 0.02]} color="#17141c" />
          <mesh position={[0, 0, 0.042]}>
            <planeGeometry args={[W, H]} />
            {/* Brighter than white where the letters are, which is what the glow picks up. */}
            <meshBasicMaterial map={tex} color={glow ? [2.3, 2.3, 2.3] : '#ffffff'} toneMapped={!glow} />
          </mesh>
        </>
      ) : (
        <>
          <Box size={[W + 0.1, H + 0.1, 0.05]} at={[0, 0, 0.025]} color={frame} />
          <Face size={[W, H]} at={[0, 0, 0.055]} map={tex} glow={0.14} />
        </>
      )}
    </Interactable>
  );
}
