import { Interactable, Face, useTexture, type LookProps } from '../../game/parts';
import { drawnTexture, FONT } from '../../game/textures';
import { DOOR_H } from '../../world/layout';

export default function Door({ p }: LookProps) {
  const route = p.widget.route;
  const label = route?.label ?? 'Closed';
  const direction = Math.sign(route?.direction ?? 0);
  const open = !!route;
  const tex = useTexture(() => drawnTexture(120,230,label,ctx => {
    function rect(x:number,y:number,w:number,h:number,ink:string) {
      ctx.fillStyle = ink;
      ctx.fillRect(x,y,w,h);
    }
    rect(0,0,120,230,'#37221d');
    for (const x of [3,110]) {
      rect(x,2,7,228,'#a56b40');
      rect(x,3,2,227,'#edbb73');
      rect(x-2,211,11,19,'#75452d');
    }
    rect(2,2,116,29,'#c38b50');
    rect(4,4,112,25,'#253932');
    ctx.fillStyle = '#ffdf95';
    ctx.textAlign = 'center';
    ctx.font = 'bold 19px ' + FONT;
    ctx.fillText(label,60,23,104);
    rect(11,32,98,198,'#100f17');
    if (!open) {
      for (let x=13;x<106;x+=16) rect(x,35,15,193,'#895237');
      for (const y of [51,182]) rect(13,y,94,12,'#603828');
      rect(89,123,9,10,'#ffc269');
      return;
    }
    // Perspective jambs and a pool of warm light at the threshold.
    for (let i=0;i<24;i++) {
      ctx.globalAlpha = 1-i/24;
      for (const x of [11+i,108-i]) rect(x,33+i*2,1,197-i*4,'#71452c');
    }
    ctx.globalAlpha = 1;
    if (!direction) {
      for (let i=0;i<52;i++) rect(36-i/2,178+i,48+i,1,'hsl(32 38% '+(9+i*.7)+'%)');
      return;
    }
    for (let i=0;i<7;i++) {
      const inset = i*5;
      const y = direction > 0 ? 210-i*19 : 210-i*9;
      const light = 68-i*8;
      rect(11+inset,y,98-inset*2,direction>0?20:10,'hsl(23 36% '+light*.52+'%)');
      rect(11+inset,y,98-inset*2,direction>0?5:8,'hsl(33 53% '+light+'%)');
      rect(11+inset,y,98-inset*2,1,'hsl(41 70% '+(light+12)+'%)');
    }
    if (direction < 0) rect(11,220,98,10,'#dca763');
  },1.2), [label,direction,open]);
  return <Interactable p={p}><Face size={[1.2,DOOR_H]} at={[0,0,.025]} map={tex} /></Interactable>;
}
