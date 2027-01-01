import { fixture } from './fixture.test-support';
import { expect, test } from 'vitest';
import { project } from './schema';
import { libraryWorld, sampleWorld, sampleEdit } from './samples';
import { buildLayout, poseAt } from './layout';
import { preview, aimPlace } from './build';

const layout = buildLayout(project(fixture()));
for (const zone of [0, 1, 2, 4]) {
  const f = layout.frames[zone]!;
  for (const surface of ['left', 'right', zone === 0 ? 'end' : 'back', 'front', 'floor']) {
    test(f.room.name + ' ' + surface + ' maps aim to stored metres', () => {
      const floor = surface === 'floor';
      const hand = { kind: floor ? 'bench' : 'sign', size: 0.75, turn: floor ? 1 : 0 };
      const place = { room: f.room.id, surface, x: 2.33, y: floor ? 5.61 : 1.6, size: hand.size, turn: hand.turn };
      const pos = poseAt(f, place);
      const start = poseAt(f, { ...place, surface: 'floor', x: 4, y: 4 });
      const hit = preview(f, { ...start, y: 1.6 }, { x: pos.x - start.x, z: pos.z - start.z, y: floor ? -1.6 : 0 }, hand);
      expect(hit?.place).toEqual({ ...place, x: 2.3, y: floor ? 5.6 : 1.6 });
    });
  }
}
test('block overlap, wrong surface, bounds and player, ignoring the original when moving', () => {
  const f = layout.frames[1]!;
  const start = { ...poseAt(f, { room: f.room.id, surface: 'floor', x: 1, y: 5, size: 1, turn: 0 }), y: 1.6 };
  const aim = (kind: string, x = 0, y = 0, id?: string) => preview(f, start, { x, y, z: -3 }, { kind, id, size: 1, turn: 0 })?.reason;
  expect(aim('board')).toBeTruthy();
  expect(aim('board', 0, 0, 'board')).toBe('');
  expect(aim('board', -0.9)).toBeTruthy();
  expect(aim('bench')).toBe('Aim at the floor');
  expect(aim('bench', 0, -20)).toBe('Step back');
});

for (const sample of ['demo', 'library']) {
  test(sample + ' preserves content across moves and kind changes without changing the source', () => {
    const s = sampleWorld(sample);
    const original = s.things.find((t) => t.kind === 'list')!;
    const place = { ...original.place, surface: 'front', x: 1.2, y: 1.5, size: 0.75 };
    const moved = sampleEdit(s, 'move_thing', { id: original.id, place });
    const swapped = sampleEdit(moved, 'update_thing', { id: original.id, kind: 'board' });
    expect(swapped.things.find((t) => t.id === original.id)).toEqual({ ...original, kind: 'board', place });
    expect(original.kind).toBe('list');
    const removed = sampleEdit(swapped, 'delete_thing', { id: original.id });
    expect(removed.things.some((t) => t.id === original.id)).toBe(false);
    const created = sampleEdit(removed, 'create_thing', { kind: 'list', place });
    expect(created.things.at(-1)).toMatchObject({ kind: 'list', place, content: null });
  });
}

test('the threshold sees into either zone but the jamb is not a mounting plane', () => {
  const door = layout.plans[0]!.door;
  const from = { x: 2 * door.cx + 1, z: 2 * door.cz + 1, y: 1.6 };
  const hand = { kind: 'note', size: 1, turn: 0 };
  const aim = (x: number, z: number) => aimPlace(layout, from, {x, y:0, z}, hand);
  expect(aim(0,-1)?.place.room).toBe('Study');
  expect(aim(0,1)?.place.room).toBe('hall');
  expect(aim(1,0)).toBeNull();
});

test('passage pieces keep their metres and end follows the longer hall', () => {
  const s = fixture();
  const hall = layout.frames[0]!;
  const place = { room:'hall', surface:'left', x:10, y:1.6, turn:0, size:1 };
  const left = poseAt(hall,place);
  const right = poseAt(hall,{ ...place, surface:'right', x:-2 });
  const end = poseAt(hall,{ ...place, surface:'end', x:4 });
  expect(left.x).toBeCloseTo(right.x);
  const hit = preview(hall,{ x:left.x, y:1.6, z:left.z+2 },{ x:0, y:0, z:1 },{ kind:'note', size:1, turn:0 });
  expect(hit?.place.x).toBe(-2);
  s.rooms.push({ ...s.rooms.at(-1)!, id:'new', width:10 });
  const next = buildLayout(project(s)).frames[0]!;
  expect(poseAt(next, place).x).toBeCloseTo(left.x);
  expect(poseAt(next, { ...place, surface:'right', x:-2 }).x).toBeCloseTo(right.x);
  expect(poseAt(next,{ ...place, surface:'end', x:4 }).x).toBeGreaterThan(end.x);
  expect(poseAt(next,{ ...place, surface:'back', x:4 }).x).toBeCloseTo(next.x0+7.97);
});

test('legacy signs stay at base size through text, neighbour and place changes', () => {
  const s = sampleWorld('library');
  const sign = s.things.find(t => t.kind === 'sign' && t.place.room !== 'hall')!;
  sign.look = 'plaque';
  s.things = [sign];
  expect(buildLayout(project(s)).placements[0]!.widget.look).toBe('label');
  sign.place.x = 3;
  const face = () => buildLayout(project(s)).placements[0]!.footprint;
  expect(face()).toEqual([1.4, 1]);
  sign.content = { text: 'Long paragraph. '.repeat(30) };
  expect(face()).toEqual([1.4, 1]);
  s.things.push({ ...sign, kind: 'clock', id: 'clock', content: null, place: { ...sign.place, x: 4.5 } });
  expect(face()).toEqual([1.4, 1]);
  sign.place.x = 0.8;
  expect(face()).toEqual([1.4, 1]);
  sign.place.surface = 'front';
  sign.place.x = 1;
  expect(face()).toEqual([1.4, 1]);
  sign.place.size = 0.5;
  expect(face()).toEqual([1.4, 1]);
});

test('list grows with entries, but a clock keeps its space', () => {
  const s = libraryWorld('full');
  const clip = s.things.find(t=>t.id==='list')!;
  s.things=[clip];
  clip.place.x=4;
  const face=()=>buildLayout(project(s)).placements[0]!.footprint;
  expect(face()).toEqual([2.1,2.1]);
  clip.content!.items!.splice(6);
  expect(face()).toEqual([1.9,1.85]);
  s.things.push({...clip,kind:'clock',id:'clock',content:null,place:{...clip.place,x:5.1}});
  expect(face()).toEqual([1.5,1.3]);
});

test('both sides of a low threshold close and the carry ghost reaches a tall wall', () => {
  const s = fixture();
  s.rooms.find(r => r.kind === 'hall')!.height = 2.6;
  s.rooms.find(r => r.name === 'Study')!.height = 8;
  const l = buildLayout(project(s));
  expect(l.ceilings[0]).toBeCloseTo(2.8);
  expect(l.ceilings[1]).toBeCloseTo(8.2);
  expect(l.yard!.eave).toBeCloseTo(8.6);
  expect(l.plans[0]!.sign.y).toBeCloseTo(2.55);
  const f = l.frames[1]!;
  const hand = { kind: 'sign', size: 1, turn: 0 };
  const at = (y: number) => preview(f, { x: f.x0 + 4, z: f.z0 - 5, y: 1.6 }, { x: 0, z: -3, y: y - 1.6 }, hand);
  expect(at(7.5)?.reason).toBe('');
  expect(at(7.6)?.place.y).toBeCloseTo(7.5);
  expect(at(7.9)?.reason).toBeTruthy();
});

test('pictures slide to an exact edge, refuse deep overlap and shrink on replacement', () => {
  const s = sampleWorld('stressGallery');
  const [a,b] = s.things;
  s.things = [a!, b!];
  const portrait = {pictures:[{width:1,height:2}]};
  const square = {pictures:[{width:1,height:1}]};
  Object.assign(a!, {content:portrait,place:{...a!.place,x:2,y:1.5,size:1}});
  Object.assign(b!, {look:"wood",content:square,place:{...b!.place,x:5,y:1.5,size:1}});
  const f = buildLayout(project(s)).frames[1]!;
  const aim = (x:number) => preview(f,{x:f.x0+x,y:1.5,z:f.z0-4},{x:0,y:0,z:-1},
      {kind:'painting',id:b!.id,size:1,turn:0,content:square})!;
  expect(aim(2.6).reason).toBeTruthy();
  const flush = aim(2.7);
  expect(flush.reason).toBe('');
  expect(flush.place.x).toBeCloseTo(2.9823,8);
  b!.place = flush.place;
  a!.content = {pictures:[{width:2,height:1}]};
  a!.photoOrder = 5;
  const boxes = buildLayout(project(s)).frames[1]!.boxes!;
  expect(boxes.get(a!.id)![0]).toBeCloseTo(0.7178);
  expect(boxes.get(b!.id)![0]).toBeCloseTo(1.2468);
});

test('a wider frame yields to its neighbour without changing the saved centre or scale', () => {
  const s = sampleWorld('stressGallery');
  const [a,b] = s.things;
  s.things = [a!, b!];
  for (const [i,t] of s.things.entries()) {
    t.look = 'none';
    t.content = { pictures: [{width:1, height:1}] };
    Object.assign(t.place, {x: 2 + i * 1.13, y: 1.5, size: 1});
  }
  const changed = sampleEdit(s, 'update_thing', {id:a!.id, look:'gilt'});
  expect(changed.things[0]!.place).toEqual(a!.place);
  const boxes = buildLayout(project(changed)).frames[1]!.boxes!;
  expect(boxes.get(a!.id)![0]).toBeCloseTo(1.13, 6);
  expect(boxes.get(b!.id)![0]).toBeCloseTo(1.13, 6);
  const alone = buildLayout(project({...changed, things: changed.things.slice(0,1)}));
  expect(alone.frames[1]!.boxes!.get(a!.id)![0]).toBeCloseTo(1.438, 6);
});

test('old gallery links enter the same museum',()=>{
  expect(sampleWorld('gallery')).toEqual(sampleWorld('demo'));
});

test('renaming a Library sign keeps its finish and leaves the original example alone', () => {
  const s = libraryWorld('full');
  const sign = s.things.find(t => t.id === 'sign-neon')!;
  const changed = sampleEdit(s, 'update_thing', {id:sign.id, title:'After dark'});
  expect(changed.things.find(t => t.id === sign.id)).toEqual({...sign, title:'After dark', look:'neon'});
  expect(sign.title).not.toBe('After dark');
});
