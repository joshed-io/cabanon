import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse} from './parse.mjs';
import {project} from './src/world/schema.ts';
import {buildLayout,slide,zoneAt} from './src/world/layout.ts';
import {buildSurfaces} from './src/game/geometry.ts';
const tour=readFileSync(new URL('./worlds/tour.html',import.meta.url),'utf8');
test('the drawn grid crosses a cut and a touch, stops at solid and keeps the taller wall',()=>{
 const l=buildLayout(project(parse(tour)));
 const {cx0,cz0}=l.hall;
 const x=cx0*2,z=cz0*2;
 assert.deepEqual([...l.door].filter(h=>h===3),[3,3,3]);
 const walk=(a,b,u,v)=>{
 const end=slide(l,x+a,z+b,u,v);
 return zoneAt(l,end.x,end.z);
 };
 assert.equal(walk(5,1,0,-5),1);
 assert.equal(walk(11,1,0,-5),0);
 assert.equal(walk(33,4,3,0),4);
 const wall=buildSurfaces(l).find(m=>m.zone===4&&m.kind==='wall');
 assert.equal(wall.style,l.styles[4]);
 assert.ok(wall.positions.some((n,i,a)=>i%3===0&&n===x+34&&a[i+1]===5.2));
 assert.deepEqual(l.portals.filter(p=>p.from===0).map(p=>p.width),[6,2,8,2]);
});
