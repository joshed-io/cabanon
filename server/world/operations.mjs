import { hangWall } from '../../shared/hang.mjs';
import { measured, pictureSizes } from '../dimensions.mjs';
import { resolveSound, sounds, soundChoices } from '../../shared/sounds.mjs';
import { photoBox, spaces, nearest, epsilon, wallBoxes } from '../../shared/space.mjs';
import { randomId } from '../crypto.mjs';
import { entryDate } from '../../shared/dates.mjs';
import { framed, frameLooks, signLooks, kinds, shapeOf } from '../../shared/kinds.mjs';
import { check, parse, tools, guide, shapes } from './schema.mjs';
import { locate } from './place.mjs';
import { reserve } from './pictures.mjs';

function validateLook(kind, look, moving = false) {
  if (look === undefined) return;
  const choices = framed(kind) ? frameLooks : kind === 'sign' && !moving ? signLooks : [];
  check(choices.includes(look), choices.length ? 'For ' + kind + ' choose ' + choices.join(', ') : 'No look available here for ' + kind);
}
const json = JSON.stringify;
// Upload dimensions belong to the file. Strip the read projection when
// comparing and storing content so backfilled images stay silent on replay.
function storedContent(content) {
  if (!content?.pictures) return json(content);
  return json({ pictures: content.pictures.map(item => {
    if (!item.picture) return item;
    const { width, height, ...reference } = item;
    return reference;
  }) });
}
const equal = (a, b) => json(a) === json(b);
const decode = (row) => JSON.parse(row.data);
// Mirror the rooms primary key for ties, including a proposed insert.
const roomOrder = (a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const special = (r) => ['hall', 'yard'].includes(r.kind);
function page(rows, limit, key) {
  const more = rows.length > limit;
  if (more) rows.pop();
  return { more, next: rows.at(-1)?.[key] ?? null };
}

async function validated(db, kind, value) {
  const shape = shapeOf(kind, value);
  check(shape, kind + ' takes no content');
  const data = parse(shapes[shape], value, shape);
  if (kinds[kind].requires?.includes('date')) {
    for (const entry of data.items ?? []) {
      const date = entryDate(entry);
      check(date && (kind === 'timeline' || date.length === 10), kind + ' entry ' + entry.id + ' needs a valid date (YYYY-MM-DD)');
    }
  }
  if (shape === 'video') {
    check(!!data.video !== !!data.url, 'Give exactly one of video or url');
    check((data.width == null) === (data.height == null), 'Supply width and height together');
    if (data.video) check(await db.first("SELECT id FROM pictures WHERE @scope AND id=? AND mime LIKE 'video/%'", data.video),
      'Use an uploaded video from this world', 404);
    if (data.poster) check(await db.first("SELECT id FROM pictures WHERE @scope AND id=? AND mime LIKE 'image/%'", data.poster),
      'Use an uploaded picture for the poster', 404);
    data.mode ??= 'loop';
  }
  if (shape === 'pictures' || (shape === 'words' && (data.picture || data.url))) {
    const ids = [];
    for (const item of data.pictures ?? [data]) {
      check(!!item.picture !== !!item.url, 'Give each picture exactly one of picture or url');
      check((item.width == null) === (item.height == null), 'Supply width and height together');
      if (item.picture) {
        ids.push(item.picture);
        delete item.width;
        delete item.height;
      }
    }
    if (ids.length) {
      const rows = await db.all(
        'SELECT id,width,height FROM pictures WHERE @scope AND mime LIKE \'image/%\' AND id IN (SELECT value FROM json_each(?))',
        json(ids),
      );
      if (shape === 'pictures') measured(data, new Map(rows.filter(r => r.width).map(({id,width,height}) => [id,{width,height}])));
      check(rows.length === new Set(ids).size, 'Use uploaded picture ids from this world', 404);
    }
  }
  check(new TextEncoder().encode(storedContent(data)).length <= 49152, 'Shorten content to 48 KiB');
  return data;
}

// Reapply a patch to fresh content if another writer committed while
// we were reading. The store still commits each batch and its events together.
export async function operate(...args) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run(...args);
    } catch (e) {
      if (!e.stale || attempt >= 2) throw e;
    }
  }
}
async function run(db, actor, name, args, origin, now) {
  const def = Object.hasOwn(tools, name) ? tools[name] : null;
  check(def, 'Choose a listed operation', 404);
  const a = parse(def.inputSchema, args);
  if (name === 'get_guide') return guide;
  const w = await db.world();
  check(w, 'World not found', 404);
  if (name === 'start_upload') return reserve(db, origin, now, a.type);
  if (a.sound && a.sound !== 'none' && !Object.hasOwn(sounds, resolveSound(a.sound))) {
    check(await db.first("SELECT id FROM pictures WHERE @scope AND id=? AND mime='audio/mpeg'", a.sound),
      'Use ' + soundChoices);
  }
  const { id, after = 0, limit = 50 } = a;
  if (name === 'list_events') {
    const reset = after < w.seq - 1000 || after > w.seq;
    const events = reset
      ? []
      : (
          await db.all(
            'SELECT seq,data FROM events WHERE @scope AND seq>? AND seq<=? ORDER BY seq LIMIT ?',
            after,
            w.seq,
            limit + 1,
          )
        ).map((r) => ({ seq: r.seq, ...decode(r) }));
    return { events, reset, latest: w.seq, ...page(events, limit, 'seq') };
  }
  const read = async (id) => db.first('SELECT data,content FROM things WHERE @scope AND id=?', id);
  if (name === 'get_thing') {
    const row = await read(id);
    check(row, 'Use a thing id from get_world', 404);
    const content = JSON.parse(row.content);
    return { ...decode(row), content: content?.pictures ? measured(content, await pictureSizes(db)) : content };
  }
  const changes = [];
  function change(type, target, fields, sql, ...params) {
    changes.push({ event: { type, at: now, actor, ...target, fields }, statement: [sql, params] });
  }
  async function finish(result) {
    await db.commit(w.seq, changes);
    return { ...result, seq: w.seq + changes.length };
  }
  const rooms = (await db.all('SELECT data FROM rooms WHERE @scope')).map(row => {
    const room = { floor: 1, ...decode(row) };
    if (room.kind !== 'yard') room.height ??= 3;
    return room;
  }).sort(roomOrder);
  const things = (await db.all('SELECT data FROM things WHERE @scope')).map(decode);
  const roomFor = (id) => rooms.find((r) => r.id === id);

  let plan = spaces(rooms);
  // Only placement needs the short text samples. Keep get_world and stored
  // metadata free of content, including during a batch of upserts.
  const samples = new Map();
  if (['get_world', 'create_room', 'update_room', 'create_thing', 'move_thing', 'hang_wall', 'update_thing', 'upsert_things'].includes(name)) {
    const rows = await db.all("SELECT id, coalesce(json_extract(content, '$.pictures[0]'), CASE WHEN json_extract(content,'$.width') IS NOT NULL THEN json_object('width',json_extract(content,'$.width'),'height',json_extract(content,'$.height')) END) AS photo, substr(json_extract(content, '$.text'), 1, 512) AS sample, json_array_length(content, '$.items') AS itemCount FROM things WHERE @scope AND content IS NOT NULL");
    const sizes = rows.some(r => r.photo) ? await pictureSizes(db) : new Map();
    for (const row of rows) {
      const photo = JSON.parse(row.photo);
      if (photo?.picture) Object.assign(photo, sizes.get(photo.picture));
      samples.set(row.id, { ...row, photo });
    }
  }
  if (name === 'get_world') {
    for (const t of things) {
      const photo = samples.get(t.id)?.photo;
      if (photo?.width) t.photo = { width: photo.width, height: photo.height };
    }
    return { ...w, settings: JSON.parse(w.settings), rooms, things };
  }
  const occupied = () => things.map(t => {
    const row = samples.get(t.id);
    if (!row) return t;
    return { ...t, itemCount: row.itemCount, content: t.kind === 'video' ? row.photo : { pictures: [row.photo], text: row.sample ?? '' } };
  });
  // A pre-existing unsupported piece can stay until its owner lifts it.
  // Don't let a new door or a shorter passage strand another one.
  function checkPlan(next) {
    const after = spaces(next.sort(roomOrder));
    const all = occupied();
    for (const { id, kind, place, content, look } of all) {
      const fits = room => {
        const spot = nearest(room, [], kind, place, id, undefined, undefined, content, look);
        return spot && Math.hypot(spot.x - place.x, spot.y - place.y) <= epsilon;
      };
      if (fits(plan.get(place.room)) && !fits(after.get(place.room))) {
        const spot = nearest(after.get(place.room), all, kind, place, id, wallBoxes(after.get(place.room), all), undefined, content, look);
        check(false, 'Move thing ' + id + ' clear of the new wall or doorway first.' + (spot ? ' Try place ' + json(spot) : ''), 409);
      }
    }
  }
  // Reserve ids before validation so reciprocal refs work in a single batch.
  const pending = new Map();
  if (name === 'upsert_things') {
    for (const { ref, kind } of a.things)
      if (!things.some(t => t.ref === ref)) pending.set(ref, { id: randomId(), kind });
  }
  async function contentFor(kind, id, value) {
    const data = await validated(db, kind, value);
    if (kind === 'door' && data.to) {
      const other = things.find(t => t.id === data.to) ?? things.find(t => t.ref === data.to) ?? pending.get(data.to);
      check(other?.kind === 'door' && other.id !== id, 'Choose another door in this world by id or ref');
      data.to = other.id;
    }
    return data;
  }
  async function linkFloor(landing, next) {
    if (!landing) return;
    plan = spaces(next.sort(roomOrder));
    const lower = rooms.find(r => r.kind === 'hall' && r.floor === landing.floor - 1);
    const ids = [randomId(), randomId()];
    for (const [i, hall] of [lower, landing].entries()) {
      const room = plan.get(hall.id);
      const local = occupied();
      const boxes = wallBoxes(room, local);
      let place;
      for (const surface of ['left', 'right', 'front']) {
        const x = surface === 'right' ? hall.depth * 2 - 1 : surface === 'front' ? hall.width * 2 - 1 : 1;
        const spot = nearest(room, local, 'door', { room: hall.id, surface, x, y: 1.15, size: 1, turn: 0 }, undefined, boxes);
        if (!spot || (surface === 'left' && spot.x > hall.depth * 2 - .6) || (surface === 'right' && spot.x < .6)) continue;
        place = spot;
        break;
      }
      check(place, 'Clear a foyer wall on Floor ' + hall.floor + ' for a door', 409);
      await create({ kind: 'door', place }, ids[i], { to: ids[1-i] });
    }
  }
  const top = Math.max(...rooms.map(r => r.floor));
  function insert(room) {
    change('room.created', { room: room.id }, Object.keys(room), 'INSERT INTO rooms VALUES(?,?,?)', w.id, room.id, json(room));
  }
  function destination(floor, adding) {
    check(floor <= top + 1, 'Create Floor ' + (top + 1) + ' first');
    check(rooms.length + Number(adding) + Number(floor > top) <= 50, 'Remove an empty room first (50 maximum)');
    if (floor <= top) return {};
    const landing = { id: randomId(), name: 'Floor ' + floor, floor, kind: 'hall', style: 'cabin', finishes: {}, order: 0, width: 4, depth: 4, height: 3, note: '' };
    rooms.push(landing);
    insert(landing);
    return { landing };
  }
  const appendOrder = floor => 1 + Math.max(0, ...rooms.filter(r => r.floor === floor).map(r => r.order));
  if (name === 'create_room') {
    const floor = a.floor ?? 1;
    const added = destination(floor, true);
    const room = { id: randomId(), kind: 'room', style: 'cabin', finishes: {}, floor, order: appendOrder(floor), width: 4, depth: 4, height: 3, note: '', ...a };
    checkPlan([...rooms, room]);
    insert(room);
    await linkFloor(added.landing, [...rooms, room]);
    return finish({ ...room, ...added });
  }
  if (['delete_room', 'update_room'].includes(name)) {
    const old = roomFor(id);
    check(old, 'Use a room id from get_world', 404);
    const inside = things.filter((t) => t.place?.room === id);
    if (name === 'delete_room') {
      const removable = old.kind === 'hall' && old.floor > 1 && old.floor === top &&
        !rooms.some(r => r !== old && r.floor === top);
      check((!special(old) || removable) && !inside.length, 'Only empty ordinary rooms or an empty top landing without rooms can be removed' + (inside.length ? '. Move or delete first: ' + inside.map(t => t.kind + ' ' + t.id).join(', ') : ''));
      checkPlan(rooms.filter(r => r !== old));
      change('room.deleted', { room: id }, [], 'DELETE FROM rooms WHERE world=? AND id=?', w.id, id);
      return finish({ id });
    }
    check(!special(old) || !a.kind, 'Keep the hall and yard kinds');
    check(!special(old) || a.floor === undefined, 'Keep halls and yard on their floor');
    check(old.kind !== 'yard' || a.height === undefined, 'The yard has no wall height');
    check(old.kind !== 'yard' || !a.finishes, 'The yard has no indoor finishes');
    const r = { ...old, ...a };
    if (a.finishes && json(a.finishes) === json(old.finishes ?? {})) r.finishes = old.finishes;
    const moving = r.floor !== old.floor;
    const added = moving ? destination(r.floor, false) : {};
    if (moving) r.order = appendOrder(r.floor);
    if (moving || r.height !== old.height || r.width !== old.width || r.depth !== old.depth || r.order !== old.order) checkPlan(rooms.map(row => row === old ? r : row));
    const keys = Object.keys(r).filter((k) => old[k] !== r[k]);
    if (keys.length)
      change('room.updated', { room: id }, keys, 'UPDATE rooms SET data=? WHERE world=? AND id=?', json(r), w.id, id);
    await linkFloor(added.landing, rooms.map(row => row === old ? r : row));
    return finish({ ...r, ...added });
  }

  function unique(ref, id) {
    check(
      !ref || !things.some((t) => t.id !== id && t.ref === ref),
      'Ref already used in this world. Use upsert_things instead',
      409,
    );
  }
  async function create(item, id = pending.get(item.ref)?.id ?? randomId(), linked) {
    check(things.length < 400, 'Remove a thing first (400 maximum)');
    const { kind, title = '', flag = false, ref = null, place } = item;
    validateLook(kind, item.look);
    check(kind, 'Send kind when creating a new ref');
    unique(ref);
    const content = linked ?? (item.content ? await contentFor(kind, id, item.content) : null);
    const t = {
      id,
      kind,
      ...(item.look ? { look: item.look } : {}),
      title,
      flag,
      ref,
      place: locate(place ? plan.get(place.room) : (plan.get('study') ?? plan.get('hall')), occupied(), kind, place ?? {}, undefined, content, item.look),
    };
    things.push(t);
    if (content) samples.set(t.id, {photo:t.kind === 'video' ? content : content.pictures?.[0], sample:content.text, itemCount:content.items?.length});
    change(
      'thing.created',
      { thing: t.id, room: t.place.room },
      Object.keys(t),
      'INSERT INTO things VALUES(?,?,?,?)',
      w.id,
      t.id,
      json(t),
      content ? storedContent(content) : null,
    );
    return t;
  }
  async function replace(t, value, row) {
    const content = await contentFor(t.kind, t.id, value);
    const old = row ?? (await read(t.id));
    check(old, 'Read the world again', 409);
    samples.set(t.id, {photo:t.kind === 'video' ? content : content.pictures?.[0], sample:content.text, itemCount:content.items?.length});
    const stored = storedContent(content);
    if (stored === old.content) return false;
    if (content.pictures || t.kind === 'video') {
      const previous = JSON.parse(old.content);
      const prior = t.kind === 'video' ? previous : previous?.pictures?.[0];
      const first = t.kind === 'video' ? content : JSON.parse(stored).pictures[0];
      if (prior?.picture !== first?.picture || prior?.url !== first?.url ||
          prior?.width !== first?.width || prior?.height !== first?.height) {
        t.photoOrder = w.seq + changes.length + 1;
        change('thing.content', { thing: t.id }, ['content'],
          'UPDATE things SET data=?,content=? WHERE world=? AND id=?', json(t), stored, w.id, t.id);
        return true;
      }
    }
    change(
      'thing.content',
      { thing: t.id },
      ['content'],
      'UPDATE things SET content=? WHERE world=? AND id=?',
      stored,
      w.id,
      t.id,
    );
    return true;
  }
  if (name === 'upsert_things') {
    const result = { made: [], changed: [], untouched: [] };
    const seen = new Set();
    for (const item of a.things) {
      const { ref } = item;
      check(!seen.has(ref), 'Send each ref once');
      seen.add(ref);
      const t = things.find((t) => t.ref === ref);
      if (!t) {
        await create(item);
        result.made.push(ref);
      } else result[(await replace(t, item.content)) ? 'changed' : 'untouched'].push(ref);
    }
    return finish(result);
  }
  if (name === 'hang_wall') {
    const { surface } = a;
    const room = plan.get(a.room);
    check(room && room.kind !== 'yard' && (room.kind === 'hall' ? surface !== 'back' : surface !== 'end'),
      'Choose an indoor wall in this world');
    const ids = new Set(a.things);
    check(ids.size === a.things.length, 'Send distinct ids');
    const pictures = a.things.map(id => {
      const t = things.find(t => t.id === id);
      check(t && ['painting','gallery'].includes(t.kind), 'Choose painting or gallery ids in this world');
      return {id, look:t.look, ...samples.get(id)?.photo};
    });
    const fixed = occupied().filter(t => !ids.has(t.id) && t.place.room === room.id && t.place.surface === surface);
    const boxes = wallBoxes(room,fixed);
    const depth = room.len ?? room.depth;
    const wall = {
      left: surface === 'right' ? 2*(room.depth-depth) : 0,
      width: 2*(['left','right'].includes(surface) ? depth : room.width),
      height: room.height ?? 3,
      doors: room.doors.filter(([side])=>side===surface).map(([,x])=>x),
      pieces: fixed.map(t => {
        const [width,height] = boxes.get(t.id) ?? kinds[t.kind].footprint;
        return {...t.place,width:width*t.place.size,height:height*t.place.size};
      })
    };
    const {placed,unplaced} = hangWall(wall,pictures,a);
    check(!unplaced.length, 'No space for ' + unplaced.join(', '), 409);
    // Check exact centres with the same collision test as move_thing.
    // Reuse measured boxes and include each new piece in the next check.
    const moved = [];
    for (const {id,x,y,size} of placed) {
      const t = things.find(t => t.id === id);
      const place = {room:room.id,surface,x,y,size,turn:0};
      const dims = photoBox(t.kind,{pictures:[samples.get(id)?.photo]},t.look);
      check(nearest(room,fixed,t.kind,place,undefined,boxes,dims),'No space for '+id,409);
      fixed.push({...t,place});
      boxes.set(id,dims);
      if (equal(t.place,place)) continue;
      moved.push(id);
      change('thing.moved',{thing:id},['place'],'UPDATE things SET data=? WHERE world=? AND id=?',
        json({...t,place}),w.id,id);
    }
    return finish({moved});
  }
  if (name === 'create_thing') return finish(await create(a));
  const old = things.find((t) => t.id === id);
  check(old, 'Use a thing id from get_world', 404);
  if (name === 'delete_thing') {
    change('thing.deleted', { thing: id }, [], 'DELETE FROM things WHERE world=? AND id=?', w.id, id);
    return finish({ id });
  }
  if (name === 'update_items') {
    const field = { list: 'items', pages: 'pages', feed: 'lines' }[kinds[old.kind].shape];
    check(field, 'Choose a list, pages or feed thing');
    check(a.items || a.remove, 'Send items to add or change, or remove with ids');
    const row = await read(id);
    check(row, 'Read the world again', 409);
    const stored = JSON.parse(row.content);
    check(!stored?.points, 'Replace the legacy month series with dated items first');
    const entries = stored?.[field] ?? [];
    const removed = new Set(a.remove);
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    for (const key of removed) byId.delete(key);
    for (const patch of a.items ?? []) {
      check(!removed.has(patch.id), 'Do not change and remove the same id');
      byId.set(patch.id, { ...byId.get(patch.id), ...patch });
    }
    if (!row.content && !byId.size) return finish({ id, changed: false });
    const values = [...byId.values()];
    const value = { [field]: field === 'lines' ? values.slice(-100) : values };
    return finish({ id, changed: await replace(old, value, row) });
  }
  if (name === 'set_content' || name === 'add_lines') {
    let value = a.content,
      row;
    if (a.pair) {
      check(old.kind === 'door' && value.to, 'Choose a destination door');
      const target = await contentFor('door', id, value);
      const back = await replace(things.find(t => t.id === target.to), { to: id });
      return finish({ id, changed: await replace(old, target) || back });
    }
    if (name === 'add_lines') {
      check(kinds[old.kind].shape === 'feed', 'Choose a feed kind for add_lines');
      row = await read(id);
      check(row, 'Read the world again', 409);
      const lines = JSON.parse(row.content)?.lines ?? [];
      for (const line of a.lines) {
        const prior = lines.find((l) => l.id === line.id);
        check(!prior || equal(prior, line), 'Use a new line id or replace the feed with set_content');
        if (!prior) lines.push(line);
      }
      value = { lines: lines.slice(-100) };
    }
    return finish({ id, changed: await replace(old, value, row) });
  }
  let type = 'thing.updated',
    t = { ...old };
  switch (name) {
    case 'update_thing': {
      unique(a.ref, id);
      Object.assign(t, a);
      validateLook(t.kind, a.look);
      if (!framed(t.kind) && t.kind !== 'sign') delete t.look;
      const content = JSON.parse((await read(id)).content);
      const shape = shapeOf(old.kind, content);
      // Preserve swaps between empty legacy timers and furniture.
      const emptySwap = !content && [null, 'duration'].includes(shape) && [null, 'duration'].includes(kinds[t.kind].shape);
      check(emptySwap || shapeOf(t.kind, content) === shape, 'Choose another of ' +
        Object.keys(kinds).filter(k => shapeOf(k, content) === shape).join(', '));
      // Only a change of look re-checks stored entries: an old thing with an entry
      // this kind can't date still takes a new title, flag or ref.
      if (content && t.kind !== old.kind && kinds[t.kind].requires) await validated(db, t.kind, content);
      const remount = kinds[old.kind].requires && kinds[t.kind].requires && (old.kind === 'calendar') !== (t.kind === 'calendar');
      check(!remount || a.place, 'Include place when switching between desk and wall dates');
      if (a.place) {
        check(remount,
          'Only include place when switching between desk and wall dates');
        t.place = locate(plan.get(a.place.room), occupied(), t.kind, a.place, id);
      } else if (t.kind !== old.kind) locate(plan.get(t.place.room), occupied(), t.kind, t.place, id, undefined, t.look);
      break;
    }
    case 'move_thing': {
      validateLook(t.kind, a.look, true);
      if (a.look) t.look = a.look;
      t.place = locate(plan.get(a.place.room), occupied(), t.kind, a.place, id, undefined, t.look);
      type = 'thing.moved';
      break;
    }
    default:
      check(false, 'Unknown operation');
  }
  if (['painting','gallery','video'].includes(t.kind) && (old.look ?? 'wood') !== (t.look ?? 'wood'))
    t.photoOrder = w.seq + changes.length + 1;
  const fields = Object.keys({ ...old, ...t }).filter((k) => !equal(t[k], old[k]));
  if (fields.length) change(type, { thing: id }, fields, 'UPDATE things SET data=? WHERE world=? AND id=?', json(t), w.id, id);
  return finish(t);
}
