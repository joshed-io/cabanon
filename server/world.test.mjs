import { retired } from '../scripts/retired-fixture.mjs';
import { resolveSound, soundFile } from '../shared/sounds.mjs';
import { beforeEach, afterEach, it, expect } from 'vitest';
import { createApi } from './api.mjs';
import { openSqlite } from './sqlite.mjs';
import { createStore } from './store.mjs';
import { randomId } from './crypto.mjs';
import { scope } from './world/store.mjs';
import { tools } from './world/schema.mjs';

import { disk } from './disk.mjs';
import { maintain } from './files.mjs';
import { mkdtempSync, rmSync, readdirSync } from 'node:fs';
let folder, files;
let db, api, cookie, base, token;
const host = 'https://game.example';
function request(path, body, headers = {}, method = 'POST') {
  return api(
    new Request(new URL(path, host), {
      method,
      headers: { 'content-type': 'application/json', ...headers },
      body: body === undefined ? undefined : body instanceof Uint8Array ? body : JSON.stringify(body),
    }),
  );
}
async function session(path, body, method = 'POST') {
  const r = await request(path, body, { cookie }, method);
  const data = await r.json();
  expect(r.ok, data.error).toBe(true);
  return data;
}
const play = (name, args) => session(base + '/ops/' + name, args);
const auth = (t) => ({ authorization: 'Bearer ' + t });
const rpc = (method, params = {}, t = token, headers = {}) =>
  request('/mcp', { jsonrpc: '2.0', id: 1, method, params }, { ...auth(t), ...headers });
async function call(name, args = {}, t = token, error) {
  const r = await rpc('tools/call', { name, arguments: args }, t);
  const { result } = await r.json();
  if (error) {
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(error);
    return;
  }
  expect(result.isError, result.content[0].text).toBeFalsy();
  return result.structuredContent;
}
const mint = (name) => session(base + '/tokens', { name });
beforeEach(async () => {
  db = await openSqlite();
  files = disk(folder = mkdtempSync('.check-'));
  api = createApi({ files, store: createStore(db) });
  const r = await request('/api/signup', { email: 'test@example.invalid', password: randomId(32) });
  cookie = r.headers.get('set-cookie').split(';')[0];
  const { worlds } = await session('/api/worlds', undefined, 'GET');
  base = '/api/worlds/' + worlds[0].id;
  token = (await mint('home')).token;
});
afterEach(() => { db.close(); rmSync(folder, { recursive: true, force: true }); });

it('discovers the same tools with current metadata and legacy initialization', async () => {
  expect((await (await rpc('initialize', { protocolVersion: '2025-11-25' })).json()).result.protocolVersion).toBe('2025-11-25');
  const v = '2026-07-28';
  const params = { _meta: { 'io.modelcontextprotocol/protocolVersion': v, 'io.modelcontextprotocol/clientCapabilities': {} } };
  const headers = { 'mcp-protocol-version': v, 'mcp-method': 'server/discover' };
  expect((await (await rpc('server/discover', params, token, headers)).json()).result.supportedVersions).toContain(v);
  expect((await rpc('tools/list', params, token, headers)).status).toBe(400);
  const list = (await (await rpc('tools/list', params, token, { ...headers, 'mcp-method': 'tools/list' })).json()).result;
  expect(list.resultType).toBe('complete');
  expect(list.tools.map((t) => t.name)).toEqual(Object.keys(tools));
  expect((await call('get_guide')).kinds.note.shape).toBe('words');
  expect((await rpc('ping', {}, token, { origin: 'https://elsewhere.test' })).status).toBe(403);
  expect((await request('/mcp', undefined, auth(token), 'GET')).status).toBe(405);
  expect((await request('/mcp', { jsonrpc: '2.0', method: 'notifications/initialized' }, auth(token))).status).toBe(202);
});
it('keeps secrets hashed, refuses other sessions, bad and revoked keys', async () => {
  const b = await mint('other');
  expect((await db.first('SELECT hash FROM tokens WHERE id=?', [b.id])).hash).not.toBe(b.token);
  expect((await rpc('ping', {}, randomId(32))).status).toBe(401);
  await call('get_world', {}, b.token);
  const list = await session(base + '/tokens', undefined, 'GET');
  expect(list.tokens.find((t) => t.id === b.id).last_use).toBeGreaterThan(0);
  expect(JSON.stringify(list)).not.toContain(b.token);
  const other = await request('/api/signup', { email: 'other@example.invalid', password: randomId(32) });
  expect((await request(base + '/tokens', { name: 'oops' }, { cookie: other.headers.get('set-cookie') })).status).toBe(404);
  await session(base + '/tokens/' + b.id, {}, 'DELETE');
  expect((await rpc('ping', {}, b.token)).status).toBe(401);
});
it('lets both doors write the same content and place, recording each actor', async () => {
  const { id, seq } = await call('create_thing', { kind: 'note' });
  const place = { room: 'study', surface: 'left', x: 2, y: 1 };
  await play('move_thing', { id, place });
  await play('set_content', { id, content: { text: 'Read' } });
  expect(await call('get_thing', { id })).toMatchObject({ place, content: { text: 'Read' } });
  const content = { text: 'Walk' };
  await call('set_content', { id, content });
  expect((await play('get_thing', { id })).place).toMatchObject(place);
  await call('move_thing', { id, place: { ...place, x: 4 } });
  const t = await play('get_thing', { id });
  expect(t).toMatchObject({ place: { x: 4 }, content });
  expect(Object.keys(t).sort()).toEqual(['content', 'flag', 'id', 'kind', 'place', 'ref', 'title']);
  const first = await call('list_events', { after: seq, limit: 2 });
  expect(first.events.map((e) => [e.seq, e.type, e.actor])).toEqual([
    [seq + 1, 'thing.moved', 'player'],
    [seq + 2, 'thing.content', 'player'],
  ]);
  const rest = await play('list_events', { after: first.next });
  expect(rest.events.map((e) => [e.seq, e.type, e.actor])).toEqual([
    [seq + 3, 'thing.content', 'home'],
    [seq + 4, 'thing.moved', 'home'],
  ]);
  await play('delete_thing', { id });
  await call('get_thing', { id }, token, /thing id/);
});
it('patches one item in place, adds and removes by id, and whole writes replace ticks', async () => {
  const items = [
    { id: 'one', text: 'Book', detail: 'A' },
    { id: 'two', text: 'Other', done: true },
  ];
  const { id } = await call('create_thing', { kind: 'list', content: { items } });
  const tick = { id, items: [{ id: 'one', done: true }] };
  await play('update_items', tick);
  expect((await call('get_thing', { id })).content.items).toEqual([{ ...items[0], done: true }, items[1]]);
  expect((await call('update_items', tick)).changed).toBe(false);
  await call('update_items', { id, items: [{ id: 'new', done: true }] }, token, /text/);
  await call('update_items', { id, items: [{ id: 'one', done: false }], remove: ['one'] }, token, /remove/);
  await call('update_items', { id, items: [{ id: 'three', text: 'New' }], remove: ['two'] });
  expect((await play('get_thing', { id })).content.items).toEqual([
    { ...items[0], done: true },
    { id: 'three', text: 'New' },
  ]);
  await call('set_content', { id, content: { items } });
  expect((await play('get_thing', { id })).content.items).toEqual(items);
});
it('edits guestbook pages through either door, validating the resulting shape', async () => {
  const first = { id: 'a', title: 'Today', date: '2026-03-01', text: 'Start' };
  const { id } = await play('create_thing', { kind: 'book', content: { pages: [first] } });
  const second = { id: 'b', text: 'Welcome' };
  await call('update_items', { id, items: [second] });
  await play('update_items', { id, items: [{ id: 'a', text: 'End' }] });
  await call('update_items', { id, items: [{ id: 'a', done: true }] }, token, /accepts only/);
  expect((await call('get_thing', { id })).content.pages).toEqual([{ ...first, text: 'End' }, second]);
  await call('update_items', { id, remove: ['a'] });
  expect((await call('get_thing', { id })).content.pages).toEqual([second]);
});

it('advertises undated pages and only cards on decks', async () => {
  const { shapes } = await call('get_guide');
  expect(Object.keys(shapes.pages.properties.pages.items.properties)).toEqual(['id','title','text']);
  expect(Object.keys(shapes.question.properties)).toEqual(['cards']);
  expect(Object.keys(shapes)).toHaveLength(8);
  const cards = [{id:'a', front:'Hello', back:'Bonjour'}];
  const {id} = await call('create_thing', {kind:'flashcards',content:{cards}});
  expect((await play('get_thing',{id})).content).toEqual({cards});
});

it('upserts atomically by world-wide ref and stays silent on replay', async () => {
  const b = (await mint('other')).token;
  const item = { kind: 'note', ref: 'r', content: { text: 'Hello' } };
  const batch = { things: [item] };
  const { made, seq } = await call('upsert_things', batch);
  expect(made).toEqual(['r']);
  await call('create_thing', item, b, /already used/);
  expect((await call('upsert_things', batch, b)).untouched).toEqual(['r']);
  expect((await call('list_events', { after: seq })).events).toEqual([]);
  const t = (await call('get_world')).things.find((t) => t.ref === 'r');
  item.content.text = 'Changed';
  await call('upsert_things', { things: [item, { ...item, ref: 'bad', content: { value: 1 } }] }, token, /words/);
  expect((await call('get_thing', { id: t.id })).content.text).toBe('Hello');
  expect((await call('upsert_things', batch, b)).changed).toEqual(['r']);
  expect(await call('get_thing', { id: t.id })).toMatchObject({ place: t.place, content: item.content });
});
it('exposes just the shared tools and rejects retired fields', async () => {
  const list = (await (await rpc('tools/list')).json()).result.tools;
  expect(list.map((t) => t.name)).toEqual([
    'get_guide',
    'get_world',
    'get_thing',
    'create_room',
    'update_room',
    'delete_room',
    'create_thing',
    'set_content',
    'update_items',
    'update_thing',
    'move_thing',
    'hang_wall',
    'delete_thing',
    'upsert_things',
    'list_events',
    'start_upload',
  ]);
  expect((await db.first("SELECT count(*) n FROM sqlite_master WHERE name='marks'")).n).toBe(0);
  await call('move_thing', { id: 'x', put_away: true }, token, /accepts only/);
  await call('get_world', { mine: true }, token, /accepts only/);
  await call('update_room', { id: 'study', note: 'Books' });
  expect((await play('update_room', { id: 'study', note: 'Art' })).note).toBe('Art');
});
it('checks bounds, collisions, compatible swaps and empty rooms', async () => {
  const room = await call('create_room', { name: 'Reading' });
  await call('update_room', { id: room.id, width: 3 });
  const place = { room: room.id, surface: 'back', x: 5, y: 1 };
  const { id } = await call('create_thing', { kind: 'note', place });
  for (const x of [5, 7]) await call('create_thing', { kind: 'note', place: { ...place, x } }, token, /Try place .*"x"/);
  const second = await call('create_thing', { kind: 'note', place: { room: room.id, surface: 'back' } });
  expect(second.place.x).not.toBe(5);
  await call('update_room', { id: room.id, width: 2 }, token, /Try place/);
  await call('update_thing', { id, kind: 'book' }, token, /Choose another/);
  await call('update_thing', { id, kind: 'sign', flag: true });
  await call('delete_room', { id: room.id }, token, /empty/);
  await call('delete_thing', { id });
  await call('delete_thing', { id: second.id });
  await call('delete_room', { id: room.id });
});
const png = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='),
  (c) => c.charCodeAt(0),
);

const upload = (url, body = png, headers = {}) => request(url, body, { 'content-type': 'image/png', ...headers }, 'PUT');

it('accepts just the address once, scopes the write and keeps reads private', async () => {
  const { url, picture } = await call('start_upload');
  const args = { kind: 'frame', content: { pictures: [{ picture }] } };
  await call('create_thing', args, token, /uploaded picture/);
  const other = await session('/api/worlds', { name: 'Other' });
  const wrongWorld = url.replace(base, '/api/worlds/' + other.id);
  const refused = async (target) => {
    const response = await upload(target);
    expect(response.status).toBe(404);
    return response.text();
  };
  const missing = await refused(url.replace(picture, randomId()));
  expect(await refused(wrongWorld)).toBe(missing);
  expect((await upload(url, png, { origin: 'https://other.example' })).status).toBe(403);
  expect((await upload(url, png, { 'content-type': 'image/jpeg' })).status).toBe(415);
  expect((await upload(url, new Uint8Array(25_000_001))).status).toBe(413);
  const results = await Promise.all([upload(url), upload(url)]);
  expect(results.map(r => r.status).sort()).toEqual([201, 404]);
  expect(await refused(url)).toBe(missing);
  await call('create_thing', args);
  expect((await request(url, undefined, {}, 'GET')).status).toBe(401);
  expect((await request(wrongWorld, undefined, { cookie }, 'GET')).status).toBe(404);
  const expired = await call('start_upload');
  api = createApi({ store: createStore(db), now: () => expired.expires });
  expect(await refused(expired.url)).toBe(missing);
});

it('accepts a session upload at the size limit and caps reservations at 300', async () => {
  const { url, max_bytes } = await play('start_upload', {});
  expect(max_bytes).toBe(25_000_000);
  const bytes = new Uint8Array(max_bytes);
  bytes.set(png);
  expect((await upload(url, bytes, { cookie })).status).toBe(201);
  for (let i = 1; i < 299; i++) await call('start_upload');
  const reserve = () => rpc('tools/call', { name: 'start_upload', arguments: {} });
  const results = await Promise.all([reserve(), reserve()]);
  const replies = await Promise.all(results.map(r => r.json()));
  expect(replies.filter(r => r.result.isError)).toHaveLength(1);
  await call('start_upload', {}, token, /Picture limit/);
});
it('scopes single-use uploads, image reads and content references to a world', async () => {
  const { url, picture } = await call('start_upload');
  const other = await session('/api/worlds', { name: 'Other' });
  const b = await session('/api/worlds/' + other.id + '/tokens', { name: 'other' });
  const card = { kind: 'card', content: { text: 'Mix', picture } };
  await call('create_thing', card, token, /uploaded picture/);
  const bytes = png;
  const put = (t, body) => request(url, body, { ...auth(t), 'content-type': 'image/png' }, 'PUT');
  expect((await put(b.token, bytes)).status).toBe(404);
  const over = await put(token, new Uint8Array(25_000_001));
  expect(over.status).toBe(413);
  expect(await over.text()).toContain('25,000,000 bytes');
  expect((await put(token, bytes)).status).toBe(201);
  expect((await put(token, bytes)).status).toBe(404);
  expect((await request(url, undefined, auth(b.token), 'GET')).status).toBe(404);
  for (const headers of [{ cookie }, auth(token)]) {
    const r = await request(url, undefined, headers, 'GET');
    expect(r.headers.get('content-security-policy')).toContain('sandbox');
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(bytes);
  }
  const args = { kind: 'frame', content: { pictures: [{ picture }] } };
  const { id } = await call('create_thing', args);
  await call('create_thing', args, b.token, /uploaded picture/);
  await call('create_thing', card, b.token, /uploaded picture/);
  const saved = await play('create_thing', card);
  const image = 'https://example.org/photo.jpg';
  await call('set_content', { id: saved.id, content: { ...card.content, url: image } }, token, /exactly one/);
  await call('set_content', { id: saved.id, content: { text: '', url: 'http://example.org' } }, token, /HTTPS/);
  await call('upsert_things', { things: [{ ref: 'dish', kind: 'card', content: { text: '', url: image } }] });
  await call('create_thing', { ...card, kind: 'sign' });
  await call('get_thing', { id }, b.token, /thing id/);
});
it('rolls back a stale write with its event', async () => {
  const w = await db.first('SELECT * FROM worlds');
  const scoped = scope(db, w.owner, w.id);
  await call('create_room', { name: 'First' });
  await expect(scoped.commit(w.seq, [{ statement: ['DELETE FROM rooms'], event: {} }])).rejects.toThrow(/concurrently/);
  expect((await call('get_world')).rooms).toHaveLength(4);
});

it('scopes batched reads, settings and resume to the owner, preserving independent updates', async () => {
  const w = await play('get_world', {});
  const ids = w.things.map((t) => t.id);
  const rows = await session(base + '/things', { ids });
  expect(rows).toEqual([await call('get_thing', { id: ids[0] })]);
  const prefs = { name: 'Alpine', time: 'dusk', yard: false, pixels: 'retro' };
  const state = { room: 'study', x: 10, z: 11, yaw: 0.7, pitch: -0.5 };
  await session(base + '/state', state, 'PUT');
  await session(base + '/settings', prefs, 'PATCH');
  await session(base + '/settings', prefs, 'PATCH');
  const data = await call('get_world');
  expect(data.name).toBe('Alpine');
  expect(data.settings).toMatchObject({ time: 'dusk', yard: false, pixels: 'retro', last_place: state });
  expect(data.seq).toBe(w.seq + 1);
  const other = await request('/api/signup', { email: 'other@example.invalid', password: randomId(32) });
  const headers = { cookie: other.headers.get('set-cookie').split(';')[0] };
  for (const [path, args, method] of [
    ['things', { ids }, 'POST'],
    ['state', state, 'PUT'],
    ['settings', prefs, 'PATCH'],
  ]) {
    expect((await request(base + '/' + path, args, headers, method)).status).toBe(404);
  }
  expect(await db.all("SELECT name FROM sqlite_master WHERE name IN ('games','game_memory','game_state')")).toEqual([]);
});

it('identifies only confirmed rollbacks as stale after server retries run out', async () => {
  const batch = db.batch;
  let attempts = 0;
  db.batch = async () => {
    attempts++;
    throw Error('world_conflict');
  };
  try {
    const r = await request(base + '/ops/create_room', { name: 'Garden' }, { cookie });
    expect(r.status).toBe(409);
    expect((await r.json()).stale).toBe(true);
    expect(attempts).toBe(3);
  } finally {
    db.batch = batch;
  }
});

it('rings once per world per five minutes after player commits only, even after rotation or failure', async () => {
  const { createHmac } = await import('node:crypto');
  const sent = [];
  let time = Date.now();
  const options = {
    store: createStore(db),
    now: () => time,
    send(url, init) {
      sent.push({ url, ...init });
      throw Error('offline');
    },
  };
  api = createApi(options);
  const path = base + '/doorbell';
  const url = 'https://receiver.example/hook';
  const enable = () => session(path, { url }, 'PUT');
  for (const bad of [
    'http://example.org',
    'https://127.1',
    'https://[::1]',
    'https://user@example.com',
    'https://test.localhost',
  ])
    expect((await request(path, { url: bad }, { cookie }, 'PUT')).status).toBe(400);
  const other = await request('/api/signup', { email: 'two@example.invalid', password: randomId(32) });
  expect((await request(path, { url }, { cookie: other.headers.get('set-cookie') }, 'PUT')).status).toBe(404);
  expect((await request(path, { url }, auth(token), 'PUT')).status).toBe(401);
  const { secret } = await enable();
  expect(await session(path, undefined, 'GET')).toEqual({ url });
  const w = await call('get_world');
  expect(JSON.stringify(w)).not.toContain(secret);
  expect(JSON.stringify(w)).not.toContain(url);
  const { id } = await call('create_thing', { kind: 'note', content: { text: 'private' } });
  await play('set_content', { id, content: { text: 'private' } });
  expect(sent).toHaveLength(0);
  const { seq } = await play('set_content', { id, content: { text: 'new' } });
  function verify(index, key, seq) {
    const body = JSON.stringify({ world: w.id, seq });
    expect(sent[index]).toMatchObject({
      url,
      method: 'POST',
      body,
      headers: { 'X-Cabanon-Signature': 'sha256=' + createHmac('sha256', key).update(body).digest('hex') },
    });
  }
  verify(0, secret, seq);
  api = createApi(options);
  const rotated = await enable();
  expect(rotated.secret).not.toBe(secret);
  time += 299999;
  await play('update_thing', { id, title: 'Before' });
  expect(sent).toHaveLength(1);
  time++;
  await call('update_thing', { id, title: 'Silent' });
  expect(sent).toHaveLength(1);
  await session(base + '/settings', { name: 'After', time: 'day', yard: true, pixels: 'smooth' }, 'PATCH');
  verify(1, rotated.secret, seq + 3);
  await session(path, {}, 'DELETE');
  time += 300000;
  await play('delete_thing', { id });
  expect(sent).toHaveLength(2);
});

it('allows just one simultaneous claim and ignores edits before setup', async () => {
  const { ring } = await import('./world/doorbell.mjs');
  const { id, seq } = await call('get_world');
  const { owner } = await db.first('SELECT owner FROM worlds WHERE id=?', [id]);
  const scoped = scope(db, owner, id);
  await session(base + '/doorbell', { url: 'https://receiver.example/' }, 'PUT');
  let count = 0;
  const claim = (s) => ring(scoped, s, Date.now(), () => count++);
  await claim(seq);
  expect(count).toBe(0);
  await play('create_thing', { kind: 'note' });
  await Promise.all([claim(seq + 1), claim(seq + 1)]);
  expect(count).toBe(1);
});

it('checks resolved Node destinations before connecting', async () => {
  const { publicAddress } = await import('./send.mjs');
  for (const ip of ['10.0.0.1', '127.0.0.1', '169.254.169.254', '::1', '::ffff:127.0.0.1', 'fc00::1', 'fe80::1'])
    expect(publicAddress(ip)).toBe(false);
  expect(publicAddress('1.1.1.1')).toBe(true);
});

it('retains the original on failed verification and removes files after cascading deletes', async () => {
  const { picture, url } = await call('start_upload');
  await db.run("UPDATE pictures SET bytes=?,mime='image/png' WHERE id=?", [png, picture]);
  await expect(maintain(db, { ...files, get: async () => new Response('bad') })).rejects.toThrow(/verification/);
  const read = async () => new Uint8Array(await (await request(url, undefined, { cookie }, 'GET')).arrayBuffer());
  expect(await read()).toEqual(png);
  await maintain(db, files);
  expect(await db.first('SELECT bytes,size FROM pictures')).toEqual({ bytes: null, size: png.length });
  expect(await read()).toEqual(png);
  await db.run('DELETE FROM worlds');
  await db.run('UPDATE file_cleanup SET due=0');
  await maintain(db, files);
  expect(readdirSync(folder)).toEqual([]);
});

it.each([['room', 'keys'], ['hall', 'piano'], ['yard', 'birds']])(
  'keeps %s as a hidden alias for %s', async (alias, name) => {
    const { sounds } = await call('get_guide');
    expect(Object.keys(sounds)).toHaveLength(8);
    expect(sounds[alias]).toBeUndefined();
    expect(tools.update_room.description).not.toContain(alias + ' —');
    const stored = await call('update_room', { id: 'study', sound: alias });
    expect(resolveSound(stored.sound)).toBe(name);
    expect(resolveSound(name)).toBe(name);
    expect(soundFile(name)).toBe(alias);
    await call('update_room', { id: 'study', sound: 'rain' }, token, new RegExp(name + ' —'));
  },
);

it('offers the same named sounds for ordinary rooms, hall and yard', async () => {
  const { sounds } = await call('get_guide');
  expect(Object.keys(sounds)).toContain('harp');
  for (const [sound, description] of Object.entries(sounds)) {
    expect(tools.update_room.description).toContain(sound + ' — ' + description);
    await call('update_room', { id: 'study', sound });
  }
  for (const id of ['hall', 'yard']) {
    await call('update_room', { id, sound: 'harp' });
    await call('update_room', { id, sound: 'constructor' }, token, /keys .*harp .*none/);
    expect((await play('get_world', {})).rooms.find(r => r.id === id).sound).toBe('harp');
  }
});

it('accepts private MP3s only for sound and shares room changes across both doors', async () => {
  const { sound, url, max_bytes } = await call('start_upload', { type: 'sound' });
  expect(max_bytes).toBe(5000000);
  const patch = { id: 'study', sound, volume: 0.4 };
  await call('update_room', patch, token, /uploaded sound/);
  const headers = { 'content-type': 'audio/mpeg' };
  expect((await upload(url, png, headers)).status).toBe(415);
  expect((await upload(url, new Uint8Array(max_bytes + 1), headers)).status).toBe(413);
  const body = new Uint8Array(max_bytes);
  body.set([255,251,144,0]);
  expect((await upload(url, body, headers)).status).toBe(201);
  expect((await request(url, undefined, { cookie }, 'GET')).headers.get('content-type')).toBe('audio/mpeg');
  await call('create_thing', { kind: 'frame', content: { pictures: [{ picture: sound }] } }, token, /uploaded picture/);
  await call('update_room', patch);
  expect(await play('update_room', patch)).toMatchObject(patch);
  await call('update_room', { ...patch, volume: 2 }, token, /between/);
  await play('update_room', { id: 'study', sound: 'none' });
  expect((await call('get_world')).rooms.find(r => r.id === 'study').sound).toBe('none');
  const other = await session('/api/worlds', { name: 'Other' });
  const b = await session('/api/worlds/' + other.id + '/tokens', { name: 'other' });
  await call('update_room', patch, b.token, /uploaded sound/);
});
it('keeps listening preferences with the account and out of MCP', async () => {
  const path = '/api/worlds/audio';
  const audio = { muted: true, volume: 0.24 };
  await session(path, audio, 'PUT');
  expect(await session(path, undefined, 'GET')).toEqual(audio);
  expect((await request(path, undefined, auth(token), 'GET')).status).toBe(401);
  expect((await request(path, { ...audio, volume: -1 }, { cookie }, 'PUT')).status).toBe(400);
});

it('reserves the real doorways for both writers and for the automatic search', async () => {
  const spot = (room, surface, x, y = 1.5) => ({ room, surface, x, y });
  const { id } = await call('create_thing', { kind: 'note', place: spot('hall', 'left', 10) });
  const south = await call('create_room', { name: 'South' });
  for (const place of [
    spot('study', 'front', 3), spot('study', 'front', 4.6), spot(south.id, 'front', 5),
    spot('hall', 'left', 13), spot('hall', 'right', -5), spot('hall', 'front', 7),
    spot('hall', 'back', 3), spot('study', 'end', 2),
  ]) {
    await call('create_thing', { kind: 'note', place }, token, /No wall here/);
    await call('move_thing', { id, place }, token, /No wall here/);
    expect((await request(base + '/ops/move_thing', { id, place }, { cookie })).status).toBe(409);
  }
  for (const place of [spot('study','floor',5,0.8), spot('hall','floor',0.9,13), spot('hall','floor',7,13), spot('hall','floor',1,1)])
    await call('create_thing', { kind: 'table', place }, token, /Keep doorway clear/);
  const auto = await call('create_thing', { kind: 'note', place: { room: 'study', surface: 'front' } });
  expect(auto.place.x).toBeCloseTo(4.7);
  for (const place of [spot('hall','right',-2),spot('hall','end',4),spot('hall','left',10)])
    expect((await call('move_thing', { id, place })).place).toMatchObject(place);
  await call('update_room', { id: 'study', width: 3 }, token, /Move thing/);
  await call('create_room', { name: 'Extension' });
  expect((await call('get_thing', { id })).place).toMatchObject(spot('hall','left',10));
});

it('keeps a legacy doorway piece readable and movable without silently repairing it', async () => {
  const { things } = await call('get_world');
  const { id } = things[0];
  const old = { room:'study', surface:'front', x:3, y:1.5, size:1, turn:0 };
  await db.run("UPDATE things SET data=json_set(data,'$.place',json(?)) WHERE id=?", [JSON.stringify(old), id]);
  await call('create_room', { name: 'Annex' });
  expect((await call('get_thing',{ id })).place).toEqual(old);
  await play('move_thing',{ id, place:{ ...old, x:1 } });
  expect((await call('get_thing',{ id })).place.x).toBe(1);
});

it('keeps long cards at their catalogue footprint and preserves an upload on a player edit', async () => {
  const { url, picture } = await call('start_upload');
  expect((await upload(url)).status).toBe(201);
  const place = { room: 'study', surface: 'back', x: 4, y: 1.5 };
  const { id } = await call('create_thing', { kind: 'card', place, content: { text: '', picture } });
  const content = { text: 'A new paragraph. '.repeat(1000), picture, link: 'https://example.org/' };
  await play('set_content', { id, content });
  expect((await call('get_thing', { id })).content).toEqual(content);
  await call('create_thing', { kind: 'card', place: { ...place, x: 5.3 } });
});

it('keeps the original sign footprint without moving it or exposing content in metadata', async () => {
  const place = { room: 'study', surface: 'back', x: 4, y: 1.5 };
  const { id } = await call('create_thing', { kind: 'sign', place, content: { text: 'Play' } });
  const clock = { kind: 'clock', place: { ...place, x: 5.5 } };
  const content = { text: 'A new paragraph. '.repeat(30) };
  await play('set_content', { id, content });
  await call('create_thing', clock);
  await call('set_content', { id, content });
  expect((await call('get_thing', { id })).place).toMatchObject(place);
  expect((await call('get_world')).things.find(t => t.id === id)).not.toHaveProperty('content');
});

it('keeps sign finishes apart from writing and rejects retired kinds', async () => {
  const guide = await call('get_guide');
  expect(guide.catalogue).toHaveLength(29);
  expect(guide.textSizes).toEqual(['small','medium','large']);
  const note = await call('create_thing', {kind:'note', textSize:'large', look:'framed', colour:'#112233'});
  await play('update_thing', {id:note.id, textSize:'small', look:'paper'});
  expect(await call('get_thing',{id:note.id})).toMatchObject({textSize:'small', look:'paper', colour:'#112233'});
  await call('create_thing', {kind:'easel',textSize:'small'},token,/wall writing/);
  await call('create_thing', {kind:'card',textSize:'tiny'},token,/small|textSize/);
  const content = { text: 'Read me' };
  const { id } = await call('create_thing', { kind: 'sign', look: 'banner', content });
  await play('set_content', { id, content: { text: 'New words' } });
  expect((await call('get_thing', { id })).look).toBe('banner');
  expect(Object.keys(guide.kinds)).toEqual(guide.catalogue);
  const hints = new Map([
    ['poster', /Use sign with look banner/], ['chalkboard', /Use sign with look chalk/],
    ['journal', /Use book/], ['diary', /Use book/], ['documents', /Use book/],
    ['checklist', /Use board or list/],
  ]);
  for (const kind of ['poster','chalkboard','journal',...retired]) {
    const hint = hints.get(kind) ?? /was removed/;
    await call('create_thing', {kind}, token, hint);
    await call('update_thing', {id,kind}, token, hint);
    await call('upsert_things', {things:[{ref:'retired',kind,content}]}, token, hint);
    expect((await call('get_thing', { id })).content.text).toBe('New words');
  }
  expect((await play('update_thing', { id, look: 'neon' })).look).toBe('neon');
});
it('stores timer minutes through both doors and refuses invalid durations', async () => {
  const { id } = await call('create_thing', { kind: 'timer' });
  for (const minutes of [0, 1.5, 1441]) await call('set_content', { id, content: { minutes } }, token, /minutes/);
  await play('set_content', { id, content: { minutes: 12 } });
  expect((await call('get_thing', { id })).content).toEqual({ minutes: 12 });
});

it('creates and removes contiguous floors atomically for both writers', async () => {
  await db.run("UPDATE rooms SET data=json_remove(data,'$.floor')", []);
  const before = await call('get_world');
  expect(before.rooms.every(r => r.floor === 1)).toBe(true);
  for (const floor of [0, 1.5, 3, 11]) await call('create_room', { name: 'Gap', floor }, token, /floor|Floor/);
  const loft = await call('create_room', { name: 'Loft', floor: 2 });
  const hall = loft.landing;
  expect(hall).toMatchObject({ name: 'Floor 2', kind: 'hall', floor: 2, width: 4, depth: 4 });
  const { events } = await play('list_events', { after: before.seq });
  expect(events.map(e => [e.actor, e.type, e.room])).toEqual([
    ['home','room.created',hall.id], ['home','room.created',loft.id],
    ['home','thing.created','hall'], ['home','thing.created',hall.id],
  ]);
  const [up,down] = events.slice(2).map(e => e.thing);
  expect(await call('get_thing',{id:up})).toMatchObject({content:{to:down}});
  expect(await call('get_thing',{id:down})).toMatchObject({content:{to:up}});
  for (const id of ['yard', 'hall', hall.id]) await call('update_room', { id, floor: 1 }, token, /floor/);
  await call('delete_room', { id: hall.id }, token, /empty/);
  const moved = await play('update_room', { id: 'study', floor: 2, order: 0 });
  expect(moved.order).toBeGreaterThan(loft.order);
  const upper = await play('update_room', { id: 'study', floor: 3 });
  await call('delete_room', { id: loft.id });
  await call('delete_room', { id: hall.id }, token, /top/);
  await call('update_room', { id: 'study', floor: 1 });
  await call('delete_room', { id: upper.landing.id }, token, /door/);
  for (const t of (await call('get_world')).things.filter(t => t.kind === 'door'))
    await call('delete_thing', {id:t.id});
  await call('delete_room', { id: upper.landing.id });
  const note = await call('create_thing', { kind: 'note', place: { room: hall.id } });
  await call('delete_room', { id: hall.id }, token, /empty/);
  await call('delete_thing', { id: note.id });
  await call('delete_room', { id: hall.id });
  expect((await call('get_world')).rooms).toHaveLength(3);
});

it('checks both passages for shortening and new doorways when moving rooms', async () => {
  const { id, landing } = await call('create_room', { name: 'Loft', floor: 2 });
  const hang = (surface, x) => call('create_thing', { kind: 'note', place: { room: landing.id, surface, x, y: 1.5 } });
  await expect(hang('left', 13)).rejects.toThrow(/doorway|overlapping/);
  const far = await hang('left', 15);
  await call('update_room', { id, floor: 1 }, token, /Move thing/);
  await call('delete_thing', { id: far.id });
  await hang('right', -5);
  await call('update_room', { id: 'study', floor: 2 }, token, /Move thing/);
  expect((await call('get_world')).rooms.find(r => r.id === 'study').floor).toBe(1);
});

it('counts the landing toward the world cap and never leaves half a floor', async () => {
  for (let n = 0; n < 46; n++) await call('create_room', { name: 'Room ' + n });
  await call('create_room', { name: 'Extra', floor: 2 }, token, /50 maximum/);
  expect((await call('get_world')).rooms).toHaveLength(49);
  await call('update_room', { id: 'study', floor: 2 });
  await call('update_room', { id: 'study', floor: 3 }, token, /50 maximum/);
  expect((await call('get_world')).rooms).toHaveLength(50);
});

it('resolves forward door refs atomically and validates the destination for both writers', async () => {
  const things = ['a','b'].map((ref,i) => ({ kind:'door', ref, content:{to:i?'a':'b'}, place:{room:'study'} }));
  expect((await call('upsert_things',{things})).made).toEqual(['a','b']);
  expect((await call('upsert_things',{things})).untouched).toEqual(['a','b']);
  const rows = (await call('get_world')).things;
  const id = rows.find(t=>t.ref==='a').id;
  const other = rows.find(t=>t.ref==='b').id;
  const {doorLooks} = await call('get_guide');
  for (const look of doorLooks) await call('update_thing',{id,look});
  await call('update_thing',{id,look:'oak'},token,/choose/);
  await play('update_thing',{id,look:'painted',doorColour:'#558899'});
  expect(await call('get_thing',{id})).toMatchObject({look:'painted',doorColour:'#558899',content:{to:other}});
  for (const to of ['a',id,'missing',rows.find(t=>t.kind==='sign').id])
    await call('set_content',{id,content:{to}},token,/another door/);
  await play('set_content',{id:other,content:{}});
  await play('set_content',{id,content:{to:'b'},pair:true});
  expect((await call('get_thing',{id:other})).content.to).toBe(id);
  await call('move_thing',{id,place:{room:'yard'}},token,/No space/);
  await call('delete_thing',{id:other});
  await call('set_content',{id,content:{to:other}},token,/another door/);
});

it('adds distinct foyer routes for the next floor, without filling existing floors again', async () => {
  const two = await call('create_room',{name:'Second',floor:2});
  const three = await call('create_room',{name:'Third',floor:3});
  await call('create_room',{name:'Also third',floor:3});
  const doors = (await call('get_world')).things.filter(t=>t.kind==='door');
  expect(doors).toHaveLength(4);
  const middle = doors.filter(t=>t.place.room===two.landing.id);
  expect(middle).toHaveLength(2);
  expect(Math.abs(middle[0].place.x-middle[1].place.x)).toBeCloseTo(1.2);
  const ends = await Promise.all(middle.map(t=>call('get_thing',{id:t.id})));
  expect(ends.map(t=>doors.find(d=>d.id===t.content.to).place.room).sort()).toEqual(['hall',three.landing.id].sort());
});

it('uses indoor wall metres for both writers and refuses to strand a high piece', async () => {
  const { rooms } = await call('get_world');
  expect(rooms.find(r => r.id === 'study').height).toBe(3);
  for (const height of [2.5, 3.01, 8.1]) await call('create_room', {name:'Bad', height}, token, /height/);
  await call('update_room', {id:'yard', height:4}, token, /yard/);
  await play('update_room', {id:'hall', height:2.6});
  const {id, landing} = await call('create_room', {name:'Salon', floor:2, height:8});
  await call('update_room', {id:landing.id, height:5.7});
  const low = await call('create_thing', {kind:'sign', place:{room:id, surface:'back'}});
  expect(low.place.y).toBe(1.5);
  const high = await play('create_thing', {kind:'sign', place:{room:id, surface:'back', x:4, y:7.5}});
  await call('update_room', {id, height:7.9}, token, new RegExp(high.id));
  expect((await call('get_world')).rooms.find(r => r.id === id).height).toBe(8);
});

it('fits 30 described uploads, preserves player text and enforces the per-picture limit', async () => {
  const { url, picture } = await call('start_upload');
  await upload(url);
  const entry = { picture, caption:'a'.repeat(500), text:'b'.repeat(960) };
  const pictures = Array(30).fill(entry);
  const {id} = await call('create_thing',{kind:'gallery',content:{pictures}});
  const content = (await call('get_thing',{id})).content;
  expect(content.pictures[29].text).toBe(entry.text);
  content.pictures[0].text = '**First**';
  await play('set_content',{id,content});
  expect((await call('get_thing',{id})).content).toEqual(content);
  content.pictures[1].text += '!';
  await call('set_content',{id,content},token,/960/);
});

it('measures uploads, backfills old files and exposes identical dimensions to both readers', async () => {
  const { url, picture } = await call('start_upload');
  expect(await (await upload(url)).json()).toEqual({picture,width:1,height:1});
  await db.run('UPDATE pictures SET width=NULL,height=NULL WHERE id=?',[picture]);
  const {id} = await call('create_thing',{kind:'painting',content:{pictures:[{picture}]}});
  await maintain(db,files);
  const t = await call('get_thing',{id});
  expect(t.content.pictures[0]).toEqual({picture,width:1,height:1});
  expect((await call('set_content',{id,content:t.content})).changed).toBe(false);
  expect((await call('get_world')).things.find(t => t.id === id).photo).toEqual({width:1,height:1});
  expect((await session(base+'/things',{ids:[id]}))[0]).toEqual(t);
});

it('packs a mixed batch at exact metres and accepts a wider replacement in place', async () => {
  const make = (ref,x,width,height) => ({ref,kind:'painting',place:{room:'study',surface:'back',x,y:1.5},
    content:{pictures:[{url:'https://example.org/'+ref,width,height}]}});
  const things = [make('portrait',2,1,2),make('square',2.9823,1,1),make('wide',4.2981,2,1)];
  expect((await call('upsert_things',{things})).made).toHaveLength(3);
  const {id,place} = (await call('get_world')).things.find(t => t.ref==='portrait');
  await call('set_content',{id,content:things[2].content});
  expect((await call('move_thing',{id,place})).place).toEqual(place);
  await call('move_thing',{id,place:{...place,x:2.1}},token,/overlapping/);
  const {id:room} = await call('create_room',{name:'Large',width:10,depth:10});
  await call('create_thing',{kind:'frame',place:{room,surface:'floor',size:6}});
  await call('create_thing',{kind:'frame',place:{room,surface:'floor',size:6.1}},token,/6/);
});

it('validates frames per kind and commits carry and finish in one operation', async () => {
  const guide = await call('get_guide');
  expect(guide.frameLooks).toEqual(['wood','gilt','black','white','oak','none']);
  for (const kind of ['card','photobook','sign']) await call('create_thing',{kind,look:'oak'},token,/look|label/);
  for (const kind of ['painting','gallery','frame']) {
    const {id,place} = await call('create_thing',{kind,look:'none'});
    await call('update_thing',{id,look:'neon'},token,/wood, gilt, black, white, oak, none/);
    const changed = await play('update_thing',{id,look:'gilt'});
    expect(changed.place).toEqual(place);
    const move = {id,place:{...place,size:.5},look:'black'};
    await play('move_thing',move);
    const saved = await call('get_thing',{id});
    expect(saved).toMatchObject(move);
    await play('move_thing',move);
    expect(await call('get_thing',{id})).toEqual(saved);
  }
});

it('hangs one wall atomically and leaves the fixed sign and other worlds alone', async () => {
  const sign = await call('create_thing',{kind:'sign',place:{room:'study',surface:'back',x:4,y:1.5}});
  const things = Array.from({length:8},(_,i)=>({ref:'print-'+i,kind:i?'painting':'gallery',
    look:i%2?'wood':'oak',content:{pictures:[{url:'https://example.org/a.jpg',width:200+i*50,height:500}]}}));
  await call('upsert_things',{things});
  const before = await call('get_world');
  const ids = before.things.filter(t=>t.ref).map(t=>t.id);
  const a = {room:'study',surface:'back',things:ids};
  const other = await session('/api/worlds',{name:'Other'});
  const b = await session('/api/worlds/'+other.id+'/tokens',{name:'b'});
  await call('hang_wall',a,b.token,/in this world/);
  await call('hang_wall',{...a,things:[...ids,sign.id]},token,/painting/);
  await call('hang_wall',{...a,surface:'end'},token,/indoor/);
  await call('hang_wall',{...a,room:'yard'},token,/indoor/);
  await call('hang_wall',{...a,gap:20},token,/No space/);
  expect(await call('get_world')).toEqual(before);
  const {moved,seq} = await call('hang_wall',a);
  expect(moved).toHaveLength(8);
  expect(await play('hang_wall',a)).toEqual({moved:[],seq});
  expect((await call('list_events',{after:before.seq})).events.map(e=>[e.type,e.thing,e.actor]))
    .toEqual(moved.map(id=>['thing.moved',id,'home']));
  await call('hang_wall',{...a,density:'airy'});
  expect((await call('get_thing',{id:sign.id})).place).toEqual(sign.place);
  for(const t of (await call('get_world')).things.filter(t=>t.ref))
    expect(t.place).toMatchObject({room:'study',surface:'back',y:1.5});
});

it.each(['mp4','webm'])('keeps %s private, streams ranges and validates wall content', async format => {
  const {video,url,max_bytes} = await call('start_upload',{type:'video'});
  expect(max_bytes).toBe(25000000);
  const bytes = new Uint8Array(24);
  bytes.set(format === 'mp4' ? [0,0,0,24,102,116,121,112] : [26,69,223,163]);
  const headers = {'content-type':'video/'+format,'content-length':'24'};
  expect((await upload(url,png,headers)).status).toBe(415);
  expect((await upload(url,bytes,{...headers,'content-length':'25000001'})).status).toBe(413);
  expect((await upload(url,bytes,headers)).status).toBe(201);
  expect((await request(url,undefined,{range:'bytes=0-1'},'GET')).ok).toBe(false);
  for (const [range,start,end] of [['0-1',0,1],['4-',4,23],['-5',19,23],['0-99',0,23]]) {
    const r = await request(url,undefined,{cookie,range:'bytes='+range},'GET');
    expect(r.status).toBe(206);
    expect(r.headers.get('content-range')).toBe('bytes '+start+'-'+end+'/24');
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(bytes.slice(start,end+1));
  }
  expect((await request(url,undefined,{cookie,range:'bytes=24-'},'GET')).status).toBe(416);
  const {id} = await call('create_thing',{kind:'video',look:'oak',content:{video,width:9,height:16}});
  expect((await play('get_thing',{id})).content.mode).toBe('loop');
  expect((await call('get_world')).things.find(t=>t.id===id).photo).toEqual({width:9,height:16});
  await call('set_content',{id,content:{video,poster:video}},token,/poster/);
  await call('set_content',{id,content:{video,url}},token,/exactly/);
  await play('set_content',{id,content:{video,mode:'play'}});
});

it('shares indoor finishes and resets overrides without changing the preset', async () => {
  expect((await call('get_guide')).finishes.wall).toContain('fabric');
  expect((await call('get_guide')).finishes.plate).toEqual(['brass','board','enamel','card']);
  const finishes = {wall:'fabric', trim:'#654321', floor:'wide', plate:'card'};
  const {id,seq} = await call('create_room',{name:'West', style:'modern', finishes});
  await play('update_room',{id, finishes:{plate:'card', floor:'wide', trim:'#654321', wall:'fabric'}});
  expect((await call('get_world')).seq).toBe(seq);
  for (const bad of [{plate:'gilt'}, {floor:'logs'}, {trim:'red'}, {wallColour:'#1234567'}, {base:'salon'}])
    await call('update_room',{id, finishes:bad},token,/finishes/);
  await call('update_room',{id:'yard', finishes},token,/yard/);
  await play('update_room',{id, finishes:{plate:'board'}});
  expect((await call('get_world')).rooms.find(r=>r.id===id).finishes).toEqual({plate:'board'});
  await play('update_room',{id, finishes:{}});
  expect((await call('get_world')).rooms.find(r=>r.id===id)).toMatchObject({style:'modern', finishes:{}});
});

it('resizes halls independently and refuses to strand named pieces', async () => {
  const id = 'hall';
  await call('update_room', { id: 'study', minLength: 10 }, token, /Only halls/);
  await call('update_room', { id, width: 1 }, token, /width/);
  await call('update_room', { id, minLength: 101 }, token, /minLength/);
  await call('update_room', { id, width: 6, minLength: 20 });
  const put = (title, surface, x) => call('create_thing', { title, kind:'note', place:{ room:id, surface, x, y:1.5 } });
  const right = await put('Distant', 'right', -25);
  await put('Edge', 'end', 10);
  await put('Entrance', 'front', 7);
  await call('update_room', { id, width: 4 }, token, /Edge.*Entrance|Entrance.*Edge/);
  await call('update_room', { id, minLength: 0 }, token, /Distant/);
  const { landing } = await call('create_room', { name:'Above', floor:2 });
  await call('update_room', { id:landing.id, minLength:12, width:2, height:8 });
  await call('update_room', { id, minLength:25 });
  expect((await call('get_thing', { id:right.id })).place).toEqual(right.place);
  const { rooms } = await call('get_world');
  expect(rooms.find(r => r.id === id)).toMatchObject({width:6, minLength:25, depth:4});
  expect(rooms.find(r => r.id === landing.id)).toMatchObject({width:2, minLength:12, height:8});
});
