import { createHash } from 'node:crypto';
import { it, expect, vi } from 'vitest';
import { sampleWorld } from './samples';
import { project } from './schema';
import { ascii, blocked, doorArrival, buildLayout, carryOver, zoneAt } from './layout';
import { follow } from './live';
import { kinds } from '../../shared/kinds.mjs';
it('builds every kind and a stress world with 300 independently placed objects', () => {
  const lib = sampleWorld('library');
  expect(new Set(lib.things.map((t) => t.kind))).toEqual(new Set(Object.keys(kinds)));
  const l = buildLayout(project(lib));
  expect(l.plans).toHaveLength(Object.keys(kinds).length);
  expect(buildLayout(project(sampleWorld('stress'))).placements).toHaveLength(300);
});
it('uses the stored dimensions and metres from the door on both sides of the hall', () => {
  const s = sampleWorld('demo');
  s.rooms[2]!.width = 7;
  s.rooms[2]!.depth = 6;
  for (const t of s.things) {
    if (t.kind === 'board' || t.kind === 'painting') Object.assign(t.place, { x: 2.1, y: 2.2, surface: 'back', size: 1.3 });
    if (t.kind === 'jar') Object.assign(t.place, { x: 1.25, y: 4, turn: 1 });
  }
  const l = buildLayout(project(s));
  const [n, b] = l.plans;
  expect([n!.w, n!.d]).toEqual([7, 6]);
  const get = (k: string) => l.placements.find((p) => p.widget.type === k)!;
  expect(get('board')).toMatchObject({ x: n!.x0 * 2 + 2.1, y: 2.2, z: n!.z0 * 2 + 0.03 });
  expect(get('painting').x).toBeCloseTo((b!.x0 + b!.w) * 2 - 2.1);
  expect(get('painting').rotY).toBe(Math.PI);
  expect(get('jar')).toMatchObject({ x: n!.x0 * 2 + 1.25, z: (n!.z0 + n!.d) * 2 - 4, rotY: -Math.PI / 2 });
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

it('projects date fields before legacy prefixes and keeps notices distinct from tasks',async()=>{
  const {asWidget}=await import('./schema');
  const t=sampleWorld('library').things.find(t=>t.kind==='timeline')!;
  const items=[
    {id:'a',text:'2027-03-10. Event',detail:'2027-01-10. Orsay',date:'2027-05-01',done:false},
    {id:'b',text:'2027-03-10. Event',detail:'2027-01-10. Orsay'},
    {id:'c',text:'2027-03-10, Event',detail:'Other'},
  ];
  expect(asWidget({...t,content:{items}},'test')).toMatchObject({
    dates:[{date:'2027-05-01'},{date:'2027-01-10'},{date:'2027-03-10',text:"Event"}],
    pins:[{kind:'todo'},{kind:'notice'},{kind:'notice'}]
  });
});

// Digests of ascii(buildLayout(...)) at 1895630, before floors, except Library with the Door and Video rooms.
it.each([
  ['demo', 'd068b747fcee9c9ddceaaa6c31c43be8b77b3d4cb98b782835b1ea64776021b2'],
  ['library', '40a582ac7a464c26e497566c9596c2c2bce497598e099bc67206e6d6d7edf8c9'],
  ['stress', '7905e9c4fee19298f46d9822e68c812c31bc535cece68b95478357e5914e7fd2'],
])('preserves the single-floor %s grid', (id, digest) => {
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
