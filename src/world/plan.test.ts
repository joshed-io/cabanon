import {expect, test} from 'vitest';
import {fixture} from './fixture.test-support';
import {project, hallPlace} from './schema';
import {buildLayout, slide, zoneAt, poseAt} from './layout';
import {buildSurfaces} from '../game/geometry';
import {obstruction} from '../../shared/space.mjs';

function chain(){
  const s=fixture();
  s.things=[];
  s.settings.yard=false;
  s.rooms=[{...s.rooms[0]!,x:0,z:0,turn:1,height:5},
    {...s.rooms[2]!,x:5,z:0,turn:3,height:4},
    {...s.rooms[3]!,x:9,z:1,turn:2,height:6}];
  s.openings=[{from:'hall',wall:'back',x:0,width:3,height:3.8}];
  return s;
}

test('wide cut, reversed gap, touching edge and high wall above a low neighbour',()=>{
  const l=buildLayout(project(chain()));
  expect([...l.door].filter(Boolean)).toEqual([3.8,3.8,3.8]);
  const start={x:9,z:6};
  const end=slide(l,start.x,start.z,14,0); expect(zoneAt(l,end.x,end.z)).toBe(2);
  expect(slide(l,9,9,3,0).x).toBeLessThan(10);
  const p={room:'hall',surface:'back',x:1,y:2,size:1,turn:0};
  expect(obstruction(l.frames[0]!.room,'note',p)).toBe('No wall here');
  expect(obstruction(l.frames[0]!.room,'bench',{...p,surface:'floor',y:7.7})).toBe('Keep doorway clear');
  expect(obstruction(l.frames[1]!.room,'bench',{...p,surface:'floor',x:4,y:.3})).toBe('');
  expect(poseAt(l.frames[1]!,p).x).toBeCloseTo(12.03);
  const wall=buildSurfaces(l).find(m=>m.zone===2&&m.kind==='wall')!;
  expect(wall.style).toBe(l.styles[2]);
  expect(wall.positions.some((n,i,a)=>i%3===0 && n===20 && a[i+1]===4.2)).toBe(true);
});

test('reject overlap, overheight, misalignment and a missing far face',()=>{
  for(const key of ['overlap','height','alignment','far']){
    const s=chain();
    if(key==='overlap') s.rooms[1]!.x=3;
    if(key==='height') s.openings![0]!.height=4.3;
    if(key==='alignment') s.openings![0]!.x=1;
    if(key==='far') s.rooms[1]!.z=1;
    expect(()=>buildLayout(project(s))).toThrow();
  }
});

test('saved hall wire places round-trip at the boundary',()=>{
  for(const surface of ['right','end']){
    const p={surface,x:-2,room:'hall',size:1,turn:0,y:1};
    expect(hallPlace(hallPlace(p,10),10,true)).toEqual(p);
  }
});
