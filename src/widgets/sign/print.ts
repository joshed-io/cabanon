import { letter, title } from '../../game/lettering';

export const units = 200;
export const em = { small: .055, medium: .12, large: .24 };

export function printPage(ctx: CanvasRenderingContext2D, heading: string, text: string, family: string,
  w: number, h: number, size: keyof typeof em, px = units * em[size]) {
  const margin = Math.min(w,h) * .12;
  const width = w - 2*margin, height = h - 2*margin;
  const written = !!text.trim();
  ctx.save();
  ctx.beginPath();
  ctx.rect(margin,margin,width,height);
  ctx.clip();
  let top = margin;
  if (heading) {
    const font = px * 1.15;
    const head = written ? Math.min(height*.35, font*2.35) : height;
    if (written && head < font*1.14) {
      title(ctx, '…', margin, margin, width, height, px, px);
      ctx.restore();
      return;
    }
    title(ctx, heading, margin, top, width, head, font, font, true);
    top += head + px*.35;
  }
  if (written) letter(ctx, text, family, margin, top, width, h-margin-top, px, px, !!heading, true);
  ctx.restore();
}
