import { entryDate, eventText } from '../../shared/dates.mjs';
import { faceTier, clipTier, sheet } from '../../shared/space.mjs';
import { framed, shapeOf, type Shape } from '../../shared/kinds.mjs';
import { resolveStyle, type Finishes, type Style } from './style';
import { resolveOutsideStyle, type Outside } from './outside';
import type { SavedState } from '../account/api';
import type { PixelMode } from '../game/Game';
export type Entry = {
  id: string;
  text: string;
  done?: boolean;
  detail?: string;
  link?: string;
  title?: string;
  date?: string;
  who?: string;
  at?: string;
};
export type Content = {
  to?: string;
  minutes?: number;
  text?: string;
  link?: string;
  items?: Entry[];
  pages?: Entry[];
  lines?: Entry[];
  label?: string;
  value?: number;
  max?: number;
  unit?: string;
  points?: { t: string; v: number; label?: string }[];
  video?: string;
  mode?: 'loop' | 'play';
  poster?: string;
  width?: number;
  height?: number;
  caption?: string;
  picture?: string;
  url?: string;
  pictures?: { width?: number; height?: number; url?: string; picture?: string; caption?: string }[];
  prompt?: string;
  answer?: string;
  options?: Entry[];
  cards?: { id: string; front: string; back: string }[];
};
export type Place = { room: string; surface: string; x: number; y: number; size: number; turn: number };
export type Thing = { photoOrder?: number; look?: string; id: string; kind: string; place: Place; title: string; flag: boolean; content: Content | null };
export type RoomRow = { finishes?: Finishes; height?: number; floor?: number; sound?: string; volume?: number; id: string; name: string; kind: string; style: string; width: number; depth: number; order: number; note: string };
export type Snapshot = {
  name: string;
  id: string;
  seq: number;
  settings: { time: 'auto' | 'day' | 'dusk' | 'night'; yard: boolean; pixels?: PixelMode; last_place: SavedState | null };
  rooms: RoomRow[];
  things: Thing[];
};
export type DecorType = 'window' | 'bookshelf' | 'bench' | 'tree' | 'rock' | 'flowers' | 'hedge' | 'lamppost' | 'lamp' | 'plant' | 'rug';
export type Decor = { type: DecorType; colour?: string };
export type Widget<B extends object = object> = Thing & { route?: { id: string; landing: string; room: string; label: string; direction: number }; label: string; type: string; shape: Shape | null; decor?: DecorType } & B;
export type Room = Omit<RoomRow, 'style'> & { style: Style; widgets: Widget[] };
export type World = { destinations: RoomRow[][]; things: Thing[]; name: string; hall: Room; rooms: Room[]; outside?: Outside; structure: string; architecture: string };
export const attentionOf = (w: Widget) => (w.flag ? true : null);
export function imageUrl(id: string, p: { picture?: string; url?: string }) {
  return p.picture ? '/api/worlds/' + id + '/pictures/' + encodeURIComponent(p.picture) : p.url;
}
// Project the content shapes onto the lettering and materials of each look.
export function asWidget(t: Thing, id: string): Widget {
  const type = t.kind,
    shape = shapeOf(type, t.content);
  const c = t.content ?? {},
    items = c.items ?? [],
    points = c.points ?? [];
  const label = t.title.trim() || c.label?.trim() || type;
  const images = c.pictures?.map((p) => ({ image: imageUrl(id, p) })) ?? [];
  const dates = items.map((i) => ({ ...i, text: eventText(i), date: entryDate(i) }));
  const max = c.max && c.max > 0 ? c.max : 100;
  const body = {
    text: c.text ?? '',
    items,
    pins: items.map((i, n) => ({ ...i, kind: i.done === undefined ? 'notice' : 'todo', colour: ['yellow', 'green', 'pink', 'blue'][n % 4] })),
    events: dates,
    dates,
    value: c.value ?? 0,
    max,
    goal: type === 'progress' ? max : undefined,
    unit: c.unit,
    values: points.map((p) => p.v),
    draw: 'line',
    figures: points.map((p) => ({ value: String(p.v), label: p.label || p.t })),
    month: points.at(-1)?.t.slice(0, 7),
    days: c.items ? dates : points.map((p) => ({ date: p.t, text: p.label ?? String(p.v) })),
    movie: type === 'video' ? imageUrl(id, {picture:c.video,url:c.url}) : undefined,
    image: type === 'video' ? imageUrl(id, {picture:c.poster}) : shape === 'words' ? imageUrl(id, c) : images[0]?.image,
    cover: images[0]?.image,
    leaves: images,
    count: (c.lines ?? c.pages ?? []).length,
    files: c.pages ?? [],
    prompt: label,
    minutes: c.minutes ?? 5,
    question: c.prompt ?? '',
    options: c.options?.map((o) => o.text) ?? [],
  };
  return {
    ...body,
    ...t,
    look: framed(type) ? t.look ?? 'wood' : type === 'sign' ? t.look ?? 'plaque' : type === 'slate' ? 'chalk' : 'plaque',
    label,
    type,
    shape,
    decor: !shape && !['clock', 'timer', 'table'].includes(type) ? (type as DecorType) : undefined,
  };
}
export function project(s: Snapshot, cache: WeakMap<Thing, Widget> = new WeakMap(), floor = 1): World {
  const destinations = s.rooms.filter(r => r.kind === 'hall')
    .sort((a,b) => (a.floor ?? 1) - (b.floor ?? 1))
    .map(h => [h, ...s.rooms.filter(r => r.kind !== 'hall' && r.kind !== 'yard' && (r.floor ?? 1) === (h.floor ?? 1))]);
  const rows = s.rooms.filter(r => (r.floor ?? 1) === floor);
  const things = s.things.filter(t => rows.some(r => r.id === t.place.room));
  const rooms = rows.map((row) => ({
    ...row,
    style: resolveStyle({ base: row.style, ...row.finishes }, 'cabin'),
    widgets: things
      .filter((t) => t.place.room === row.id)
      .map((t) => {
        if (t.kind === 'door') {
          const widget = asWidget(t, s.id);
          const other = s.things.find(d => d.kind === 'door' && d.id === t.content?.to);
          const group = destinations.find(group => group.some(r => r.id === other?.place.room));
          const room = group?.find(r => r.id === other?.place.room);
          if (other && group && room) {
            const number = room.floor ?? 1;
            widget.route = { id: other.id, landing: group[0]!.id, room: room.id,
              label: number === floor ? room.name : 'Floor ' + number, direction: number - floor };
          }
          return widget;
        }
        if (!cache.has(t)) cache.set(t, asWidget(t, s.id));
        return cache.get(t)!;
      }),
  }));
  const hall = rooms.find((r) => r.kind === 'hall')!,
    yard = rooms.find((r) => r.kind === 'yard');
  const outside: Outside | undefined =
    s.settings.yard && yard
      ? { room: yard, style: resolveOutsideStyle({}, hall.style), sky: s.settings.time === 'auto' ? 'clock' : s.settings.time }
      : undefined;
  if (s.settings.yard) {
    const garden = s.rooms.find(r => r.kind === 'yard');
    if (garden) destinations[0]!.push(garden);
  }
  return {
    name: s.name,
    destinations,
    things: s.things,
    hall,
    outside,
    rooms: rooms.filter((r) => r !== hall && r !== yard),
    // A sound edit should never rebuild the floor, geometry and lighting.
    architecture: JSON.stringify([rows.map(({ sound, volume, ...physical }) => physical), s.settings.yard, s.settings.time]),
    structure: JSON.stringify([things.map((t) => [t.id, t.kind, t.place, t.look, t.photoOrder, t.content?.width, t.content?.height, t.content?.pictures?.[0]?.width, t.content?.pictures?.[0]?.height, sheet(t.kind) ? clipTier(t.content?.items?.length) : faceTier(t.content?.text)])]),
  };
}
