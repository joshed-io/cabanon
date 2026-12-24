import {expect,it} from 'vitest';
import {hangWall} from './hang.mjs';
import {photoBox} from './space.mjs';

it('keeps clear of doors, edges, other works and the bottom band on a signed wall',()=>{
  const wall={width:12,left:-8,height:6,doors:[-4]};
  const works=Array.from({length:22},(_,id)=>({id,width:id+8,height:16,look:id%2?'gilt':'black'}));
  const result=hangWall(wall,works);
  expect(result).toEqual(hangWall(wall,works));
  expect(result).not.toEqual(hangWall(wall,works,{seed:12}));
  expect(result.unplaced).toEqual([]);
  const obstacles=[{x:-3,y:3,a:1,b:3}];
  for(const {id,x,y,size} of result.placed) {
    const [a,b]=photoBox('painting',{pictures:[works[id]]},works[id].look).map(d=>d*size/2);
    expect(x-a).toBeGreaterThan(-8.00001);
    expect(x+a).toBeLessThan(4.00001);
    expect(y-b).toBeGreaterThan(.59999);
    expect(y+b).toBeLessThan(6.00001);
    for(const p of obstacles) expect(Math.max(Math.abs(x-p.x)-a-p.a,Math.abs(y-p.y)-b-p.b)).toBeGreaterThan(.04999);
    obstacles.push({x,y,a,b});
  }
});
it('returns oversized works and respects explicit sizes',()=>{
  const {placed,unplaced}=hangWall({width:4,height:3},[{id:'big',size:5},{id:'small',size:.7}]);
  expect(unplaced).toEqual(['big']);
  expect(placed).toEqual([{id:'small',size:.7,x:2,y:1.5}]);
});
