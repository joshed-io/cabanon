import { epsilon, photoBox } from './space.mjs';

// Maximal empty rectangles may overlap one another. Cut every one on each
// placement, keeping only the maximal strips. Coordinates include trim.
function cut(free, {x,y,width,height}, gap) {
  const l = x-width/2-gap, r = x+width/2+gap;
  const b = y-height/2-gap, t = y+height/2+gap;
  const next = [], strips = [];
  for (const f of free) {
    if (r <= f.l || l >= f.r || t <= f.b || b >= f.t) next.push(f);
    else {
      if (l > f.l) strips.push({...f,r:l});
      if (r < f.r) strips.push({...f,l:r});
      if (b > f.b) strips.push({...f,t:b});
      if (t < f.t) strips.push({...f,b:t});
    }
  }
  // An untouched maximal rectangle cannot be contained by a new strip.
  const candidates = [...strips,...next];
  return next.concat(strips.filter((a,i) => !candidates.some((c,j) =>
    (j<i || c.l<a.l || c.r>a.r || c.t>a.t || c.b<a.b) &&
    c.l<=a.l && c.r>=a.r && c.b<=a.b && c.t>=a.t)));
}

const clamp = (x,l,r) => Math.max(l,Math.min(x,r));
export function hangWall({width,height,left=0,doors=[],pieces=[]}, pictures,
  {density='dense',gap=.05,seed=1,bottom=.6,ordered=false}={}) {
  let clear = [{l:left,r:left+width,b:bottom,t:height}];
  for (const x of doors) clear = cut(clear,{x:x+1,y:height/2,width:2,height},gap);
  for (const p of pieces) clear = cut(clear,p,gap);
  const mid = left+width/2, airy = density==='airy';
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const works = pictures.map(p => {
    const [w,h] = photoBox('painting',{pictures:[p]},p.look);
    return {p,w,h,rank:ordered ? 0 : random()};
  }).sort((a,b)=>a.rank-b.rank);
  const n = works.length;
  const area = works.reduce((sum,{w,h})=>sum+w*h,0);
  const scale = airy ? Math.min(1,(width-gap*(n-1))/works.reduce((s,a)=>s+a.w,0))
    : Math.min(1.7,Math.sqrt(width*(height-bottom)/area));
  const order = works.map(({p,w,h},i)=>({
    id:p.id,w,h, wanted:p.size ?? clamp(scale*(airy ? 1 : 1.45-.95*i/n),.45,6),
    fixed:p.size !== undefined
  })).sort((a,b)=>b.wanted-a.wanted || (airy ? 0 : b.w*b.h-a.w*a.h));

  // Try the same composition at progressively smaller automatic sizes.
  // Never reduce an explicit request. Stop automatic miniatures at 45%.
  let best;
  for (let pass=0; pass<=12; pass++) {
    let free = clear;
    const placed = [], unplaced = [];
    const sizeOf = ({fixed,wanted}) => fixed ? wanted : Math.max(.45,wanted*(1-pass*.055));
    const row = airy && !doors.length && !pieces.length;
    const span = order.reduce((sum,o)=>sum+o.w*sizeOf(o),gap*(n-1));
    let cursor = mid-span/2;
    for (const work of order) {
      const {id,w,h} = work;
      const size = sizeOf(work);
      const a = w*size/2, b = h*size/2;
      let spot, cost = Infinity;
      for (const f of free) {
        if (f.r-f.l+epsilon<2*a || f.t-f.b+epsilon<2*b) continue;
        if (airy && (1.5-b<f.b-epsilon || 1.5+b>f.t+epsilon)) continue;
        const x = clamp(row && span<=width ? cursor+a : mid,f.l+a,f.r-a);
        const y = airy ? 1.5 : clamp(1.5,f.b+b,f.t-b);
        const d = (x-mid)**2 + (y-1.5)**2 * 1.6;
        if (d<cost) {
          cost=d;
          spot={id,x,y,size};
        }
      }
      if (!spot) { unplaced.push(id); continue; }
      cursor=spot.x+a+gap;
      placed.push(spot);
      free=cut(free,{...spot,width:2*a,height:2*b},gap);
    }
    if (!best || placed.length>best.placed.length) best={placed,unplaced};
    if (!unplaced.length || order.every(w=>w.fixed || sizeOf(w)===.45)) break;
  }
  return best;
}
