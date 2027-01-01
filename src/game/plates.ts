import type { Style } from '../world/style';
import { fitText, inkOn, shade } from './textures';
import { mitred } from './mitred';

export function rim(s: Style) {
  switch (s.plate) {
    case 'brass': return '#bb9354';
    case 'board': return s.trim;
    case 'enamel': return '#596366';
    case 'card': return '#957552';
  }
}

export function plateFront(style: Style) {
  return style.plate === 'card' ? .028 : .039;
}

// Recessed lip around the paper, chamfered edge on a solid plate.
export function plateBody(style: Style, width: number, height: number, scale = 1) {
  const edge = rim(style);
  return mitred([
    [.05, 0, style.wood], [.05, .024, shade(edge,-.24)],
    [.031, .035, edge], [.018, .035, shade(edge,.16)],
    [0, plateFront(style) - .001, shade(edge,-.16)],
  ], width, height, scale).geometry;
}

// Paint in face coordinates, including when a rectangular atlas cell is stretched.
export function paintPlate(ctx: CanvasRenderingContext2D, s: Style, text: string, w: number, h: number, detail = '') {
  const {plate, trim, accent} = s;
  const brass = plate === 'brass', paper = plate === 'card', enamel = plate === 'enamel';
  const base = brass ? '#d2b579' : paper ? '#f2ead5' : enamel ? '#193f50' : trim;
  const ink = inkOn(base, '#201b16', '#fff8e2');
  const unit = Math.min(h, w / 4);
  const grad = ctx.createLinearGradient(0,0,brass ? h * .25 : 0,h);
  grad.addColorStop(0, shade(base, enamel ? .17 : .06));
  grad.addColorStop(.38, base);
  grad.addColorStop(1, shade(base, brass ? -.16 : -.05));
  ctx.fillStyle = grad;
  ctx.fillRect(0,0,w,h);
  ctx.strokeStyle = enamel ? ink : accent;
  ctx.lineWidth = unit * .025;
  const inset = unit * .075;
  ctx.beginPath();
  ctx.roundRect(inset,inset,w-2*inset,h-2*inset,enamel ? unit*.18 : 0);
  ctx.stroke();
  if (!paper) {
    for (const x of [unit*.26,w-unit*.26]) {
      ctx.fillStyle = shade(base,-.21);
      ctx.beginPath();
      ctx.arc(x,h/2,unit*.057,0,Math.PI*2);
      ctx.fill();
      ctx.fillStyle = shade(base,.19);
      ctx.fillRect(x-unit*.04,h/2,unit*.08,unit*.02);
    }
  }
  const max = w - unit;
  const font = (px:number) => 'bold '+px+'px '+(enamel || paper ? 'Arial, sans-serif' : 'Georgia, serif');
  const available = detail ? h*.46 : h*.78;
  const {lines,lh} = fitText(ctx,text,max,available,[.62,.52,.44,.36,.29].map(n=>n*unit),font);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line,i) => {
    const y = (detail ? .35 : .51)*h + (i-(lines.length-1)/2)*lh;
    if (brass) {
      ctx.fillStyle = '#f9dfaa';
      ctx.fillText(line,w/2,y+unit*.025,max);
    }
    ctx.fillStyle = ink;
    ctx.fillText(line,w/2,y,max);
  });
  if (detail) {
    ctx.fillStyle = ink;
    ctx.font = font(Math.min(unit*.4,h*.23));
    ctx.fillText(detail,w/2,h*.74,max);
  }
}
