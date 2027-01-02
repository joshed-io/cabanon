import { parse as html, serializeOuter } from 'parse5';
import {
  kinds,
  styles,
  rooms,
  finishes,
  framed,
  frameLooks,
  signLooks,
  doorLooks,
  textSizes,
} from './shared/kinds.mjs';
import { sounds } from './shared/sounds.mjs';
import { nearest, photoBox, epsilon } from './shared/space.mjs';
import { geometry } from './plan.mjs';

const children = (n, tag) => n.childNodes.filter((c) => c.tagName && (!tag || c.tagName === tag));
const one = (n, tag) => children(n, tag)[0];
const text = (n) => n?.childNodes?.map((c) => c.value ?? (c.tagName === 'br' ? '\n' : '')).join('') ?? '';
const paragraphs = (n) =>
  children(n)
    .filter((c) => ['p', 'ul', 'ol'].includes(c.tagName))
    .map(serializeOuter)
    .join('');
const inline = 'text br strong em a';
const tags = {
  html: ['lang', 'head body'],
  head: ['', 'meta title'],
  meta: ['charset'],
  title: ['', 'text'],
  body: ['', 'w-world'],
  'w-world': ['time pixels', 'h1 w-floor'],
  'w-floor': ['n', 'w-room'],
  'w-room': [
    'id kind width depth height look sound volume at turn wall-colour floor-colour ceiling-colour trim ' +
      Object.keys(finishes).join(' '),
    'h2 p w-opening w-piece',
  ],
  'w-opening': ['id wall at width height'],
  'w-piece': ['id kind wall at turn width look colour text-size flag', 'h3'],
  h1: ['', 'text'],
  h2: ['', 'text'],
  h3: ['', 'text'],
  h4: ['', 'text'],
  p: ['', inline],
  em: ['', inline],
  strong: ['', inline],
  ol: ['', 'li'],
  br: [''],
  img: ['src alt width height'],
  figure: ['', 'img figcaption p ul ol'],
  figcaption: ['', 'text'],
  a: ['href', 'text'],
  ul: ['', 'li'],
  li: ['id data-done data-task', 'text small'],
  small: ['', 'text'],
  article: ['id', 'h4 p ul ol'],
  details: ['id', 'summary p ul ol'],
  summary: ['', 'text'],
  time: ['datetime', 'text'],
  video: ['src width height controls loop'],
};
const shapes = {
  words: 'p img a ul ol',
  list: 'ul',
  pictures: 'figure',
  pages: 'article',
  question: 'details',
  door: 'a',
  duration: 'time',
  video: 'video p ul ol',
};
const colour = /^#[0-9a-f]{6}$/i;
function check(n, ok, msg) {
  if (!ok) n.report(n, msg);
}
function choice(n, key, values, fallback) {
  const v = n.a[key] ?? fallback;
  check(n, values.includes(v), 'use ' + key + '="' + values.join('" or "') + '"');
  return values.includes(v) ? v : values[0];
}
function number(n, key, lo, hi, fallback, integer = true) {
  const raw = n.a[key] ?? fallback;
  const v = Number(raw);
  check(
    n,
    /^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) &&
      v >= lo &&
      v <= hi &&
      (!integer || Number.isInteger(v)),
    'set ' + key + ' between ' + lo + ' and ' + hi,
  );
  return Number.isFinite(v) && v >= lo && v <= hi && (!integer || Number.isInteger(v)) ? v : (fallback ?? lo);
}
function gridValue(n, k, v) {
  if (v % 2)
    check(
      n,
      false,
      k +
        ' ' +
        v +
        ' must be a multiple of 2 m; use ' +
        2 * Math.floor(v / 2) +
        ' or ' +
        2 * Math.ceil(v / 2),
    );
  return Math.round(v / 2);
}
function point(n, grid = false) {
  if (n.a.at === undefined) return;
  const p = n.a.at.split(',').map((x) => (x.trim() ? Number(x) : NaN));
  check(
    n,
    p.length === 2 && p.every((x) => Math.abs(x) <= 20000 && (grid || x >= 0)),
    'write at="x,' + (grid ? 'z" in metres' : 'y" in metres'),
  );
  if (p.length !== 2 || !p.every(Number.isFinite)) return;
  return grid ? p.map((x) => gridValue(n, 'at', x)) : p;
}
function address(n, url, local = true) {
  let ok = false;
  try {
    ok = /^https:\/\//.test(url) && new URL(url).protocol === 'https:';
  } catch {}
  if (local && typeof url === 'string')
    ok ||= /^(?:\.\/)?(?:[\w-][\w.-]*\/)*[\w-][\w.-]*(?:#[\w.-]+)?$/.test(url) && !url.startsWith('api/');
  check(n, ok, local ? 'use a relative file or an HTTPS address' : 'use an HTTPS href');
}
function structure(n, ids, parent = 'world') {
  const t = n.tagName;
  n.a = Object.fromEntries(n.attrs.map((a) => [a.name, a.value]));
  n.owner = n.a.id || parent;
  n.report = n.parentNode.report;
  if (!Object.hasOwn(tags, t)) return;
  const prose = t === 'li' && !['list', 'board'].includes(n.parentNode.parentNode?.a?.kind);
  const link = t === 'a' && n.parentNode.tagName !== 'w-piece';
  if (link) address(n, n.a.href, false);
  const [attrs, allowed = ''] = prose
    ? ['', inline + ' ul ol']
    : link
      ? ['href', 'text strong em br']
      : tags[t];
  if (t.startsWith('w-')) check(n, n.sourceCodeLocation?.endTag, 'close </' + t + '> explicitly');
  for (const k in n.a) check(n, attrs.split(' ').includes(k), 'remove ' + k + ' from ' + t);
  if (attrs.split(' ').includes('id')) {
    check(n, n.a.id && /^[\w.-]+$/.test(n.a.id) && !ids.has(n.a.id), 'give ' + t + ' a unique id');
    ids.set(n.a.id, t);
  }
  let content = allowed;
  if (t === 'w-piece') {
    check(
      n,
      Object.hasOwn(kinds, n.a.kind),
      'unknown kind "' + (n.a.kind ?? '') + '". Use a catalogue kind such as sign or painting',
    );
    if (!Object.hasOwn(kinds, n.a.kind)) return;
    content += ' ' + (shapes[kinds[n.a.kind].shape] ?? '');
    if (one(n, 'h3')) check(n, children(n)[0].tagName === 'h3', 'put h3 before the content');
  }
  const names = content.split(' ');
  for (const c of n.childNodes) {
    if (c.nodeName === '#text')
      check(n, !c.value.trim() || names.includes('text'), 'wrap text in ' + content);
    if (!c.tagName) continue;
    check(
      n,
      Object.hasOwn(tags, c.tagName) && names.includes(c.tagName),
      'replace <' + c.tagName + '> with ' + content,
    );
    structure(c, ids, n.owner);
  }
  for (const name of names)
    if (
      ![
        'em',
        'strong',
        'ol',
        ...(t === 'w-piece' && ['board', 'list'].includes(n.a.kind) ? [] : ['ul']),
        ...(t === 'w-piece' ? [] : ['a']),
        'w-room',
        'w-floor',
        'w-opening',
        'w-piece',
        'li',
        'article',
        'details',
        'figure',
        'br',
        'p',
      ].includes(name)
    )
      check(n, children(n, name).length <= 1, 'keep only one ' + name);
  if (t === 'li' && one(n, 'small'))
    check(
      n,
      n.childNodes.at(-1).tagName === 'small' || !n.childNodes.at(-1).value?.trim(),
      'put small at the end of li',
    );
  if (t === 'meta') choice(n, 'charset', ['utf-8', 'UTF-8']);
  if (t === 'img' || t === 'video') {
    address(n, n.a.src);
    check(n, !n.a.src?.includes('#'), 'omit media fragments');
    if (t === 'img') check(n, n.a.alt?.trim(), 'supply descriptive alt on img');
    if ('width' in n.a || 'height' in n.a) for (const k of ['width', 'height']) number(n, k, 1, 100000);
  }
  if (t === 'figure')
    check(
      n,
      one(n, 'img') && (!one(n, 'figcaption') || children(n).at(-1).tagName === 'figcaption'),
      'use img followed by optional text and figcaption',
    );
  if (t === 'details')
    check(
      n,
      children(n)[0]?.tagName === 'summary' &&
        paragraphs(n)
          .replace(/<[^>]*>/g, '')
          .trim(),
      'start with summary and give a nonempty answer in p',
    );
}
function content(n, shape) {
  const a = one(n, 'a')?.a,
    video = one(n, 'video'),
    img = one(n, 'img');
  const image = (i) => ({
    url: i.a.src,
    alt: i.a.alt,
    ...(i.a.width ? { width: +i.a.width, height: +i.a.height } : {}),
  });
  switch (shape) {
    case 'words':
      if (a) address(n, a.href, false);
      return {
        text: paragraphs(n),
        ...(img ? image(img) : {}),
        ...(a ? { link: a.href, label: text(one(n, 'a')) } : {}),
      };
    case 'door':
      if (!a) return {};
      if (a.href?.startsWith('#')) return { to: a.href.slice(1), label: text(one(n, 'a')) };
      address(n, a.href);
      return { href: a.href, label: text(one(n, 'a')) };
    case 'duration': {
      const m = /^PT(\d+)M$/.exec(one(n, 'time')?.a.datetime ?? (one(n, 'time') ? '' : 'PT5M'));
      check(n, m && +m[1] >= 1 && +m[1] <= 120, 'use datetime="PT5M" (1–120 minutes)');
      return { minutes: +(m?.[1] ?? 5), label: text(one(n, 'time')) || m?.[1] + ' minutes' };
    }
    case 'pictures':
      return {
        pictures: children(n, 'figure').map((f) => ({
          ...(one(f, 'img') ? image(one(f, 'img')) : {}),
          caption: text(one(f, 'figcaption')),
          text: paragraphs(f),
        })),
      };
    case 'list':
      return {
        items: children(one(n, 'ul') ?? n, 'li').map((i) => ({
          id: i.a.id,
          text: text(i),
          detail: text(one(i, 'small')),
          ...(n.a.kind === 'list' || 'data-task' in i.a || 'data-done' in i.a
            ? { done: 'data-done' in i.a }
            : {}),
        })),
      };
    case 'pages':
      return {
        pages: children(n, 'article').map((i) => ({
          id: i.a.id,
          title: text(one(i, 'h4')),
          text: paragraphs(i),
        })),
      };
    case 'question':
      return {
        cards: children(n, 'details').map((i) => ({
          id: i.a.id,
          front: text(one(i, 'summary')),
          back: paragraphs(i),
        })),
      };
    case 'video':
      check(n, video, 'add a video with src');
      return {
        url: video?.a.src,
        ...(video?.a.width ? { width: +video.a.width, height: +video.a.height } : {}),
        mode: 'loop' in (video?.a ?? {}) ? 'loop' : 'play',
        caption: paragraphs(n),
      };
    default:
      return null;
  }
}
function heading(n, tag) {
  const h = children(n)[0];
  check(n, h?.tagName === tag && text(h).trim(), 'start with a ' + tag + ' heading');
  return text(h);
}
const walls = (r) => ['left', 'right', 'front', 'back'];
export function baseWidth(kind, body, look) {
  const box = photoBox(kind, body, look);
  return box ? box[0] - 0.06 : kinds[kind].footprint[0];
}
function piece(n, r) {
  const { id, kind, look, colour: paint } = n.a;
  const floor = kinds[kind].surfaces[0] === 'floor';
  const surface = floor ? 'floor' : choice(n, 'wall', walls(r));
  check(n, !floor || !('wall' in n.a), 'omit wall for floor pieces');
  check(n, floor || !('turn' in n.a), 'turn only floor pieces');
  if (look !== undefined)
    choice(
      n,
      'look',
      framed(kind)
        ? frameLooks
        : kind === 'door'
          ? doorLooks
          : ['sign', 'note'].includes(kind)
            ? signLooks
            : [],
    );
  if (paint !== undefined)
    check(
      n,
      ['door', 'sign', 'note'].includes(kind) && colour.test(paint),
      'use colour="#336699" on a door, note or sign',
    );
  if ('text-size' in n.a)
    choice(n, 'text-size', ['sign', 'note', 'slate', 'card'].includes(kind) ? textSizes : []);
  const [x, y] = point(n) ?? [];
  const body = content(n, kinds[kind].shape);
  const width = baseWidth(kind, body, look);
  return {
    id,
    kind,
    title: text(one(n, 'h3')),
    flag: 'flag' in n.a,
    look,
    colour: kind === 'door' ? undefined : paint,
    doorColour: kind === 'door' ? paint : undefined,
    textSize: n.a['text-size'],
    content: body,
    place: {
      room: r.id,
      surface,
      x,
      y,
      size: number(n, 'width', width * 0.25, width * 6, width, false) / width,
      turn: number(n, 'turn', 0, 3, 0),
    },
  };
}
function room(n, floor, order) {
  const r = {
    id: n.a.id,
    name: heading(n, 'h2'),
    floor,
    order,
    note: children(n, 'p').map(text).join('\n\n'),
    kind: choice(n, 'kind', [...rooms, 'hall', 'yard'], 'room'),
    style: choice(n, 'look', styles, 'cabin'),
    width: gridValue(n, 'width', number(n, 'width', 4, 40, 8, false)),
    depth: gridValue(n, 'depth', number(n, 'depth', 4, n.a.kind === 'hall' ? 1000 : 40, 8, false)),
    height: number(n, 'height', 2.6, 8, 3, false),
    at: point(n, true),
    turn: number(n, 'turn', 0, 3, 0),
    volume: number(n, 'volume', 0, 1, 1, false),
    finishes: {},
  };
  if ('turn' in n.a && !r.at) check(n, false, 'give the room at="x,z" when setting turn');
  for (const p of children(n, 'p'))
    check(
      p,
      children(p).every((c) => c.tagName === 'br'),
      'keep room notes plain',
    );
  if ('sound' in n.a) r.sound = choice(n, 'sound', [...Object.keys(sounds), 'none']);
  for (const [k, v] of Object.entries(finishes)) if (k in n.a) r.finishes[k] = choice(n, k, v);
  for (const k of ['wall-colour', 'floor-colour', 'ceiling-colour', 'trim'])
    if (k in n.a) {
      check(n, colour.test(n.a[k]), 'use ' + k + '="#336699"');
      r.finishes[k.replace('-c', 'C')] = n.a[k];
    }
  r.openings = children(n, 'w-opening').map((o) => {
    const at = 2 * gridValue(o, 'at', number(o, 'at', 0, 1000, undefined, false));
    check(o, r.at && at % 2 === 0, 'position the room and start the opening at an even metre');
    return {
      id: o.a.id,
      wall: choice(o, 'wall', walls(r)),
      at,
      width: gridValue(o, 'width', number(o, 'width', 2, 1000, 2, false)),
      height: number(o, 'height', 2.3, 8, 2.3, false),
    };
  });
  check(
    n,
    r.kind !== 'yard' || (!r.at && !r.turn && floor === 1),
    'put the yard outside Floor 1 without coordinates',
  );
  return r;
}
// Keep genuinely sub-centimetre constraints in suggestions and tight fits.
function clean(v) {
  const cm = Math.round(v * 100) / 100;
  return Math.abs(cm - v) < 1e-12 ? cm : v;
}
const coords = (p) => [clean(p.x), clean(p.y)].join(',');
function place(model, nodes, report) {
  const { plans } = geometry(model.rooms, report);
  const edits = [],
    done = [],
    boxes = new Map();
  for (const t of model.things
    .slice()
    .sort((a, b) => Number(a.place.x == null) - Number(b.place.x == null))) {
    const p = t.place,
      r = plans.get(p.room),
      n = nodes.get(t.id);
    if (!r) continue;
    if (r.kind === 'yard' && t.kind === 'door') {
      check(n, false, 'doors go indoors only. Walk through the porch to return to the hall');
      continue;
    }
    const find = (others) => nearest(r, others, t.kind, p, t.id, boxes, t.content, t.look);
    const q = find(done);
    check(n, q, 'no space here; reduce width or change wall');
    if (!q) continue;
    if (p.x == null) {
      p.x = q.x;
      p.y = q.y;
      edits.push({ offset: n.sourceCodeLocation.startTag.endOffset - 1, room: r, thing: t });
    } else if (Math.hypot(p.x - q.x, p.y - q.y) > epsilon) {
      const base = find([]);
      const hit =
        base &&
        Math.hypot(p.x - base.x, p.y - base.y) <= epsilon &&
        done.find((other) => {
          const s = find([other]);
          return !s || Math.hypot(p.x - s.x, p.y - s.y) > epsilon;
        });
      check(
        n,
        false,
        (hit ? 'overlaps #' + hit.id : 'outside wall or across opening') +
          '; nearest free spot is ' +
          coords(q),
      );
    }
    done.push(t);
    const box = photoBox(t.kind, t.content, t.look);
    if (box) boxes.set(t.id, box);
  }
  return { edits, boxes };
}
function read(source) {
  const ids = new Map(),
    nodes = new Map();
  const doc = html(source, {
    sourceCodeLocationInfo: true,
    onParseError: (e) => {
      if (e.code !== 'missing-doctype') throw Error('#world repair ' + e.code + ' on line ' + e.startLine);
    },
  });
  const root = one(doc, 'html');
  const faults = [];
  doc.report = (n, msg) => faults.push([n.sourceCodeLocation?.startOffset ?? 0, '#' + n.owner + ' ' + msg]);
  structure(root, ids);
  const w = one(one(root, 'body'), 'w-world');
  if (!w) throw Error('#world add w-world');
  const m = {
    name: heading(w, 'h1'),
    rooms: [],
    things: [],
    settings: {
      time: choice(w, 'time', ['auto', 'day', 'dusk', 'night'], 'auto'),
      pixels: choice(w, 'pixels', ['smooth', 'sharp', 'retro', 'chunky'], 'smooth'),
    },
  };
  const floors = children(w, 'w-floor');
  check(w, floors.length && floors.length <= 10, 'use 1–10 floors');
  for (const [i, f] of floors.entries()) {
    number(f, 'n', i + 1, i + 1);
    const rows = children(f, 'w-room');
    check(f, rows.length, 'add a hall');
    for (const [j, n] of rows.entries()) {
      const r = room(n, i + 1, m.rooms.length);
      check(n, (r.kind === 'hall') === (j === 0), 'put exactly one hall first');
      check(n, r.kind !== 'yard' || !m.rooms.some((s) => s.kind === 'yard'), 'keep only one yard');
      nodes.set(r.id, n);
      for (const o of children(n, 'w-opening')) nodes.set(o.a.id, o);
      m.rooms.push(r);
      for (const el of children(n, 'w-piece')) {
        if (!Object.hasOwn(kinds, el.a.kind)) continue;
        const t = piece(el, r);
        if (t.content?.to !== undefined)
          check(
            el,
            ['w-piece', 'w-room'].includes(ids.get(t.content.to)) && t.content.to !== t.id,
            'link to another room or piece with href="#id"',
          );
        nodes.set(t.id, el);
        m.things.push(t);
      }
    }
  }
  check(w, m.rooms.length <= 50, 'use at most 50 rooms');
  m.settings.yard = m.rooms.some((r) => r.kind === 'yard');
  const { edits, boxes } = place(m, nodes, (id, msg) => doc.report(nodes.get(id) ?? w, msg));
  if (faults.length)
    throw Error(
      faults
        .sort((a, b) => a[0] - b[0])
        .map((f) => f[1])
        .join('\n'),
    );
  return { model: m, edits, boxes };
}
export function parse(source) {
  try {
    return read(source).model;
  } catch (e) {
    return e.message.split('\n');
  }
}
// Try the nearest centimetre on either side. Check against all pieces,
// including later ones. A scaled door may need its exact sill height.
function centimetres(v) {
  const lo = Math.floor(v * 100) / 100, hi = Math.ceil(v * 100) / 100;
  return lo === hi ? [lo] : [lo, hi];
}
export function fix(source) {
  const { model, edits, boxes } = read(source);
  for (const { room, thing: t } of edits) {
    const p = t.place;
    if (Number.isInteger(p.x * 100) && Number.isInteger(p.y * 100)) continue;
    const candidates = centimetres(p.x).flatMap((x) => centimetres(p.y).map((y) => ({ ...p, x, y })));
    const distance = (q) => Math.hypot(q.x - p.x, q.y - p.y);
    for (const c of candidates.sort((a, b) => distance(a) - distance(b))) {
      const q = nearest(room, model.things, t.kind, c, t.id, boxes, t.content, t.look);
      if (q && Math.hypot(q.x - c.x, q.y - c.y) <= epsilon) {
        t.place = c;
        break;
      }
    }
  }
  for (const { offset, thing } of edits.sort((a, b) => b.offset - a.offset))
    source = source.slice(0, offset) + ' at="' + coords(thing.place) + '"' + source.slice(offset);
  return source;
}
