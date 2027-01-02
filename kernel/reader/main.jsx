import { createRoot } from 'react-dom/client';
import { useEffect, useMemo, useState } from 'react';
import '../src/styles.css';
import { Game, isPixelMode } from '../src/game/Game';
import { game, player } from '../src/game/store';
import { blocked, zoneAt } from '../src/world/layout';
import { project } from '../src/world/schema';
import { parse } from '../parse.mjs';
import { prune, snapshot } from './state.mjs';

const address = new URL(__PUBLISHED__ ? './world.html' : './document/world.txt', location.href);
const key = 'cabanon:' + address.href;
const query = new URLSearchParams(location.search);
let state = {};
try {
  state = JSON.parse(localStorage.getItem(key)) || {};
} catch {}
let resetting = false;
function save(changes) {
  if (resetting) return;
  Object.assign(state, changes);
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {}
}
function reset() {
  if (!confirm('Clear your position, ticks, pages, cards and timers for this document?')) return;
  resetting = true;
  try {
    localStorage.removeItem(key);
  } catch {}
  history.replaceState(null, '', location.pathname + location.search);
  location.reload();
}
const source = {
  id: 'reader',
  get state() {
    return state;
  },
  choose(patch) {
    save(patch);
    window.dispatchEvent(new Event('choice'));
  },
  async imageBlob(path) {
    return (await fetch(path)).blob();
  },
};
function destination(m, id) {
  const t = m.things.find((t) => t.id === id);
  const r = m.rooms.find((r) => r.id === (t?.place.room ?? id));
  if (!r) return;
  return {
    room: r.id,
    landing: m.rooms.find((h) => h.kind === 'hall' && h.floor === r.floor).id,
    id: t?.id,
    kind: r.kind,
    label: r.name,
    floor: r.floor,
  };
}
function Reader({ model }) {
  const [version, redraw] = useState(0);
  const [trip, travel] = useState(
    () =>
      destination(model, location.hash.slice(1)) ??
      destination(model, state.pose?.room) ?? { room: model.rooms[0].id },
  );
  const floor = model.rooms.find((r) => r.id === trip.room)?.floor ?? 1;
  const world = useMemo(() => {
    const data = snapshot(model, state, address);
    const w = project(data, new WeakMap(), floor);
    for (const room of [w.hall, ...w.rooms, ...(w.outside ? [w.outside.room] : [])])
      for (const widget of room.widgets) {
        if (widget.kind !== 'door' || widget.route || !widget.content?.to) continue;
        const d = destination(model, widget.content.to);
        if (d) widget.route = { ...d, direction: d.floor - floor, custom: true };
      }
    return w;
  }, [model, version, floor]);
  useEffect(() => {
    const change = () => redraw((v) => v + 1);
    const jump = () => {
      const d = destination(model, location.hash.slice(1));
      if (d) travel(d);
    };
    const store = () => {
      if (!window.__wc?.scene() || game.get().crossing) return;
      const zone = game.get().zone;
      const room = zone === 0 ? world.hall : (world.rooms[zone - 1] ?? world.outside?.room);
      if (room && player.x) {
        const pose = { ...player, room: room.id };
        if (JSON.stringify(state.pose) !== JSON.stringify(pose)) save({ pose });
      }
    };
    const timer = setInterval(store, 400);
    window.addEventListener('choice', change);
    window.addEventListener('hashchange', jump);
    window.addEventListener('pagehide', store);
    window.addEventListener('reader-clear', reset);
    return () => {
      clearInterval(timer);
      window.removeEventListener('choice', change);
      window.removeEventListener('hashchange', jump);
      window.removeEventListener('pagehide', store);
      window.removeEventListener('reader-clear', reset);
    };
  }, [world, model]);
  useEffect(() => {
    if (
      !trip.landing ||
      (!trip.custom && game.get().crossing) ||
      (!location.hash && !trip.custom && !trip.id)
    )
      return;
    let attempts = 0;
    const timer = setInterval(() => {
      const wc = window.__wc;
      if (!wc?.scene() || wc.state().floor !== floor) return;
      if (trip.id) {
        const place = wc.writing(trip.id)?.place;
        wc.face(trip.id, place?.surface === 'floor' ? 1 : 1.8);
        // On entry the room can still be culled. Aim again after the first
        // visible frame, once the table or wall mesh has a world transform.
        if (wc.state().target !== trip.id && ++attempts < 8) return;
      } else wc.goto(trip.kind === 'yard' ? 'outside' : trip.room);
      clearInterval(timer);
    }, 50);
    return () => clearInterval(timer);
  }, [trip]);
  const asked = query.get('pixels');
  return (
    <Game
      source={source}
      world={world}
      pixels={isPixelMode(asked) ? asked : model.settings.pixels}
      start={(layout) => {
        if (location.hash || !state.pose) return null;
        const { x, z, yaw, pitch, room } = state.pose;
        const zone = zoneAt(layout, x, z);
        const here = zone === 0 ? world.hall : (world.rooms[zone - 1] ?? world.outside?.room);
        if (here?.id !== room || blocked(layout, x, z))
          return layout.plans.find((p) => p.room.id === room)?.entry ?? null;
        return { x, z, yaw, pitch };
      }}
      destination={trip.room}
      travel={travel}
      steady={query.has('steady')}
      onExit={() => {}}
    />
  );
}
const root = createRoot(document.getElementById('root'));
let previous, model, etag;
async function refresh() {
  try {
    if (__PUBLISHED__ && model && document.hidden) return;
    const headers = etag ? { 'If-None-Match': etag } : {};
    const response = await fetch(address, { cache: 'no-store', headers });
    if (response.status === 304) return;
    if (__PUBLISHED__ && !response.ok) throw Error('World unavailable (' + response.status + ')');
    const source = await response.text();
    if (!response.ok) throw Error(source);
    if (__PUBLISHED__) etag = response.headers.get('etag');
    if (source === previous) return;
    const next = parse(source);
    if (Array.isArray(next))
      throw Error(next[0] + (next.length > 1 ? ' (+' + (next.length - 1) + ' more)' : ''));
    state = prune(next, state);
    save({});
    previous = source;
    model = next;
    document.title = next.name;
    root.render(<Reader model={model} />);
  } catch (e) {
    console.warn(e.message);
    etag = previous = null;
    root.render(
      <>
        {model && <Reader model={model} />}
        <p role="alert" className="toast">
          {e.message}
        </p>
      </>,
    );
  } finally {
    if (__LIVE__) setTimeout(refresh, __PUBLISHED__ ? 5000 : 800);
  }
}
refresh();
