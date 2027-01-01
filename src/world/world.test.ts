import { fixture } from './fixture.test-support';
import { createHash } from 'node:crypto';
import { it, expect, vi } from 'vitest';
import { nearest, spaces, wallBoxes } from '../../shared/space.mjs';
import { libraryWorld, sampleWorld } from './samples';
import { project } from './schema';
import { ascii, blocked, enteringDoor, doorArrival, buildLayout, carryOver, zoneAt } from './layout';
import { follow } from './live';
import { kinds } from '../../shared/kinds.mjs';
it('builds every kind and a stress world with 300 independently placed objects', () => {
  const lib = sampleWorld('library');
  expect(new Set(lib.things.map((t) => t.kind))).toEqual(new Set(Object.keys(kinds)));
  const l = buildLayout(project(lib));
  expect(l.plans).toHaveLength(1);
  expect(buildLayout(project(sampleWorld('stress'))).placements).toHaveLength(300);
});
it.each(['typical','full','empty'] as const)('fits every Library box in %s', state => {
  const {rooms,things} = libraryWorld(state);
  const showroom = things.filter(t=>t.place.room==='showroom');
  expect(new Set(showroom.map(t=>t.kind))).toEqual(new Set(Object.keys(kinds)));
  expect(showroom.filter(t=>t.kind==='sign').map(t=>t.look ?? 'plaque')).toEqual(['plaque','banner','chalk','neon']);
  for (const room of spaces(rooms).values()) {
    const boxes = wallBoxes(room,things);
    for (const t of things.filter(t=>t.place.room===room.id)) {
      const dims = boxes.get(t.id) ?? kinds[t.kind]!.footprint;
      expect(nearest(room,things,t.kind,t.place,t.id,boxes,dims),t.id).toEqual(t.place);
    }
    if (state==='full' && room.id==='showroom') {
      for (const id of ['sign','sign-banner','sign-chalk','sign-neon','slate']) expect(boxes.get(id),id).toEqual([3.2,2.1]);
      expect(boxes.get('note')).toEqual([1.8,2.1]);
    }
  }
});

it('uses the stored dimensions and metres from the door on both sides of the hall', () => {
  const s = fixture();
  s.rooms[2]!.width = 7;
  s.rooms[2]!.depth = 6;
  for (const t of s.things) {
    if (t.kind === 'board' || t.kind === 'painting') Object.assign(t.place, { x: 2.1, y: 2.2, surface: 'back', size: 1.3 });
    if (t.kind === 'book') Object.assign(t.place, { x: 1.25, y: 4, turn: 1 });
  }
  const l = buildLayout(project(s));
  const [n, b] = l.plans;
  expect([n!.w, n!.d]).toEqual([7, 6]);
  const get = (k: string) => l.placements.find((p) => p.widget.type === k)!;
  expect(get('board')).toMatchObject({ x: n!.x0 * 2 + 2.1, y: 2.2, z: n!.z0 * 2 + 0.03 });
  expect(get('painting').x).toBeCloseTo((b!.x0 + b!.w) * 2 - 2.1);
  expect(get('painting').rotY).toBe(Math.PI);
  expect(get('book')).toMatchObject({ x: n!.x0 * 2 + 1.25, z: (n!.z0 + n!.d) * 2 - 4, rotY: -Math.PI / 2 });
  s.rooms.splice(2, 0, { ...s.rooms[2]!, id: 'new' });
  const next = buildLayout(project(s));
  const at = carryOver(l, next, n!.entry)!;
  expect(zoneAt(next, at.x, at.z)).toBe(2);
});
it('reads only affected ids, keeps other references and removes deleted things', async () => {
  const s = sampleWorld('demo');
  const [a, b, c] = s.things;
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ events: [{ thing: a!.id }, { thing: b!.id }], next: 2 }))
    .mockResolvedValueOnce(Response.json([{ ...a, title: 'Fresh' }]));
  vi.stubGlobal('fetch', fetch);
  try {
    const next = await follow(s);
    expect(next.seq).toBe(2);
    expect(next.things[0]?.title).toBe('Fresh');
    expect(next.things[1]).toBe(c);
    expect(JSON.parse(fetch.mock.calls[1]![1].body).ids).toEqual([a!.id, b!.id]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('keeps notices distinct from tasks',async()=>{
  const {asWidget}=await import('./schema');
  const t=sampleWorld('library').things.find(t=>t.kind==='board')!;
  const items=[
    {id:'a',text:'2027-03-10. Event',detail:'2027-01-10. Orsay',date:'2027-05-01',done:false},
    {id:'b',text:'2027-03-10. Event',detail:'2027-01-10. Orsay'},
    {id:'c',text:'2027-03-10, Event',detail:'Other'},
  ];
  expect(asWidget({...t,content:{items}},'test')).toMatchObject({
    pins:[{kind:'todo'},{kind:'notice'},{kind:'notice'}]
  });
});

// Ground grids, including the museum foyer.
it.each([
  ['demo', '8002f3ce079186c06d578ea3bc721ee71752fbbd6a9a24d3e4680931b2c80f69'],
  ['library', '1ae1f141f20e1011a69d50dc6d846620aa795ca3465d75b7b0c22a34f2b5dcdf'],
  ['stress', '7905e9c4fee19298f46d9822e68c812c31bc535cece68b95478357e5914e7fd2'],
])('preserves the ground-floor %s grid', (id, digest) => {
  const grid = ascii(buildLayout(project(sampleWorld(id))));
  expect(createHash('sha256').update(grid).digest('hex')).toBe(digest);
});

it('isolates the landing, objects, collisions and map destinations', () => {
  const s = sampleWorld('stressFloors');
  const ground = project(s);
  const old = project(sampleWorld('stress'));
  expect(ground.architecture).toEqual(old.architecture);
  expect(ground.hall.widgets[0]?.route?.label).toBe('Floor 2');
  const upper = project(s, new WeakMap(), 2);
  expect(upper.destinations.map(group => group.length)).toEqual([32, 11]);
  const l = buildLayout(upper);
  const down = l.placements.find(p => p.widget.kind === 'door')!;
  const pose = doorArrival(l, down);
  expect(Math.hypot(pose.x-down.x, pose.z-down.z)).toBeCloseTo(1);
  l.obstacles.push({...pose,r:.4});
  const free = doorArrival(l,down);
  expect(blocked(l,free.x,free.z)).toBe(false);
  expect(zoneAt(l,free.x,free.z)).toBe(0);
  expect(Math.hypot(free.x-pose.x,free.z-pose.z)).toBeCloseTo(.75);
  expect(l.hallId).toBe('landing');
  expect(l.yard).toBeUndefined();
  expect(l.plans).toHaveLength(10);
  expect(l.placements).toHaveLength(100);
  expect(l.frames.every(f => f.room.floor === 2)).toBe(true);
});

it('refreshes an aimed door when only the other side changes', () => {
  const snapshot = sampleWorld('stressFloors');
  const cache = new WeakMap();
  const route = () => project(snapshot,cache).hall.widgets[0]!.route;
  expect(route()?.direction).toBe(1);
  const target = snapshot.things.find(t=>t.id==='stress-down')!;
  target.place = {...target.place,room:'room-0'};
  expect(route()).toMatchObject({label:'Room 1',direction:0,landing:'hall'});
  snapshot.things = snapshot.things.filter(t=>t!==target);
  expect(route()).toBeUndefined();
});

it.each([true, false])('selects both Library sunsets with WebM support set to %s', async supported => {
  const canPlayType = (type: string) => supported || type.startsWith('video/mp4') ? 'probably' : '';
  vi.stubGlobal('document', { createElement: () => ({ canPlayType }) });
  try {
    vi.resetModules();
    const { sampleWorld } = await import('./samples');
    const videos = sampleWorld('library').things.filter(t => t.kind === 'video');
    const url = '/demo/sunset.' + (supported ? 'webm' : 'mp4');
    expect(videos.find(t => t.id === 'video-empty')?.content?.url).toBe('data:video/webm;base64,AAAA');
    expect(videos.filter(t => t.id !== 'video-empty').map(t => t.content?.url)).toEqual([url, url]);
  } finally {
    vi.unstubAllGlobals();
    vi.resetModules();
  }
});

it('requires a close head-on approach inside the leaf on each wall', () => {
  const door = buildLayout(project(sampleWorld('demo'))).placements.find(p => p.widget.id === 'up')!;
  for (const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
    const wall = {...door, rotY:yaw};
    const test = (depth:number, lateral:number, turn:number) => enteringDoor(wall, {
      x:door.x+depth*Math.sin(yaw)+lateral*Math.cos(yaw),
      z:door.z+depth*Math.cos(yaw)-lateral*Math.sin(yaw), yaw:yaw+turn,
    });
    expect(test(.4,.1,.4)).toBe(true);
    expect(test(.4,0,.7)).toBe(false);
    expect(test(.4,.55,0)).toBe(false);
    expect(test(.7,0,0)).toBe(false);
    expect(test(-.4,0,0)).toBe(false);
  }
});

it('extends only the far wall and keeps the entrance and side doors anchored', () => {
  const s = fixture();
  const hall = s.rooms[0]!;
  const plan = () => spaces(s.rooms).get('hall')!;
  const original = plan();
  expect(original.len).toBe(13);
  hall.minLength = 8;
  expect(plan().len).toBe(13);
  hall.minLength = 30;
  expect(plan()).toMatchObject({len:30, doors:original.doors});
  const first = buildLayout(project(s));
  for (const width of [2,3,4,20]) {
    hall.width = width;
    const next = buildLayout(project(s));
    expect(next.hall).toMatchObject({rows:width, len:30});
    expect(next.yard!.door).toEqual(first.yard!.door);
    expect(blocked(next, next.spawn.x, next.spawn.z)).toBe(false);
    expect(carryOver(first, next, first.spawn)).toEqual(width === 2 ? next.spawn : first.spawn);
  }
  hall.minLength = 0;
  expect(plan().len).toBe(original.len);
});
