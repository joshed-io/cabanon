import { corridor } from '../../shared/plan.mjs';
import { clipTier, sheet } from '../../shared/space.mjs';
import { framed, kinds, type Shape } from '../../shared/kinds.mjs';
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
};
export type Content = {
  to?: string;
  minutes?: number;
  text?: string;
  link?: string;
  items?: Entry[];
  pages?: Entry[];
  video?: string;
  mode?: 'loop' | 'play';
  poster?: string;
  width?: number;
  height?: number;
  caption?: string;
  picture?: string;
  url?: string;
  pictures?: { width?: number; height?: number; url?: string; picture?: string; caption?: string; text?: string }[];
  cards?: { id: string; front: string; back: string }[];
};
export type Place = { room: string; surface: string; x: number; y: number; size: number; turn: number };
export type Thing = { doorColour?: string; colour?: string; textSize?: (typeof import('../../shared/kinds.mjs').textSizes)[number]; photoOrder?: number; look?: string; id: string; kind: string; place: Place; title: string; flag: boolean; content: Content | null };
export type RoomRow = { x?: number; z?: number; turn?: number; minLength?: number; finishes?: Finishes; height?: number; floor?: number; sound?: string; volume?: number; id: string; name: string; kind: string; style: string; width: number; depth: number; order: number; note: string };
export type Opening = { from:string; wall:'front'|'back'|'left'|'right'; x:number; width:number; height:number };
export type Snapshot = {
  openings?: Opening[];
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
export type World = { openings: Opening[]; destinations: RoomRow[][]; things: Thing[]; name: string; hall: Room; rooms: Room[]; outside?: Outside; structure: string; architecture: string };
export const attentionOf = (w: Widget) => (w.flag ? true : null);
export function imageUrl(id: string, p: { picture?: string; url?: string }) {
  return p.picture ? '/api/worlds/' + id + '/pictures/' + encodeURIComponent(p.picture) : p.url;
}
// Project the content shapes onto the lettering and materials of each look.
export function asWidget(t: Thing, id: string): Widget {
  const type = t.kind,
    shape = kinds[type]!.shape;
  const c = t.content ?? {},
    items = c.items ?? [];
  const label = t.title.trim() || (type === 'book' ? 'Guestbook' : type);
  const images = c.pictures?.map((p) => ({ image: imageUrl(id, p) })) ?? [];
  const body = {
    text: c.text ?? '',
    items,
    pins: items.map((i, n) => ({ ...i, kind: i.done === undefined ? 'notice' : 'todo', colour: ['yellow', 'green', 'pink', 'blue'][n % 4] })),
    movie: type === 'video' ? imageUrl(id, {picture:c.video,url:c.url}) : undefined,
    image: type === 'video' ? imageUrl(id, {picture:c.poster}) : shape === 'words' ? imageUrl(id, c) : images[0]?.image,
    cover: images[0]?.image,
    leaves: images,
    minutes: c.minutes ?? 5,
  };
  return {
    ...body,
    ...t,
    look: type === 'door' ? t.look ?? 'auto' : framed(type) ? t.look ?? 'wood' : type === 'slate' ? 'chalk' :
      t.look === 'plaque' ? 'label' : t.look ?? (type === 'note' ? 'paper' : 'label'),
    textSize: t.textSize ?? (type === 'sign' ? 'medium' : 'small'),
    label,
    type,
    shape,
    decor: !shape && !['clock', 'timer', 'table'].includes(type) ? (type as DecorType) : undefined,
  };
}
// Until the service stores positions, translate at the wire boundary only.
export function hallPlace(p:Place, extension:number, writing=false):Place {
  if(p.surface==='right') return {...p,x:p.x+(writing?-extension:extension)};
  if(p.surface===(writing?'back':'end')) return {...p,surface:writing?'end':'back'};
  return p;
}
export function project(s: Snapshot, cache: WeakMap<Thing, Widget> = new WeakMap(), floor = 1): World {
  const destinations = s.rooms.filter(r => r.kind === 'hall')
    .sort((a,b) => (a.floor ?? 1) - (b.floor ?? 1))
    .map(h => [h, ...s.rooms.filter(r => r.kind !== 'hall' && r.kind !== 'yard' && (r.floor ?? 1) === (h.floor ?? 1))]);
  const input = s.rooms.filter(r => (r.floor ?? 1) === floor);
  const saved = input.find(r => r.kind === 'hall')!.x === undefined;
  const {rooms:rows, openings} = saved ? corridor(input) : {rooms:input, openings:(s.openings ?? []).filter(o=>input.some(r=>r.id===o.from))};
  const landing=rows.find(r=>r.kind==='hall')!;
  const extension=2*(landing.depth-input.find(r=>r.id===landing.id)!.depth);
  const things = s.things.filter(t => rows.some(r => r.id === t.place.room))
    .map(t=>saved && t.place.room===landing.id ? {...t,place:hallPlace(t.place,extension)}:t);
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
    destinations, openings,
    things: s.things,
    hall,
    outside,
    rooms: rooms.filter((r) => r !== hall && r !== yard),
    // A sound edit should never rebuild the floor, geometry and lighting.
    architecture: JSON.stringify([openings, rows.map(({ sound, volume, ...physical }) => physical), s.settings.yard, s.settings.time]),
    structure: JSON.stringify([things.map((t) => [t.id, t.kind, t.place, t.look, t.doorColour, t.photoOrder, t.content?.width, t.content?.height, t.content?.pictures?.[0]?.width, t.content?.pictures?.[0]?.height, sheet(t.kind) ? clipTier(t.content?.items?.length) : 0])]),
  };
}
