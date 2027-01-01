import { finishes, styles } from '../../shared/kinds.mjs';
import { resolveStyle, type Finishes } from '../world/style';
import type { Room } from '../world/schema';
import { useState } from 'react';
import { sounds } from '../../shared/sounds.mjs';
import { roomAt, roomSound } from './audio';
import { useGameContext } from './context';
import { useGame } from './store';

export function RoomSound({ saved }: { saved: boolean }) {
  const { source, world, layout } = useGameContext();
  const room = roomAt(world, layout, useGame(s => s.zone));
  const [saving, save] = useState(false);
  const [error, fail] = useState('');
  if (!room) return null;
  const current = roomSound(room);
  const uploaded = current !== 'none' && !Object.hasOwn(sounds, current);
  async function choose(id: string, fields: { sound: string } | { height: number } | { style: string; finishes: Finishes }) {
    save(true);
    fail('');
    try {
      await source.write('update_room', { id, ...fields });
    } catch (e) {
      // The server's refusal names an id and a place for agents. Say it in a player's words.
      const blocked = 'height' in fields && e instanceof Error && e.message.startsWith('Move thing');
      fail(blocked ? 'A piece on these walls reaches above ' + fields.height.toFixed(1) + ' m. Move it lower first.' : 'Couldn’t change the room. Try again.');
    } finally {
      save(false);
    }
  }
  return (
    <>
      <label htmlFor="room-sound">Music · {room.name}</label>
      <select id="room-sound" value={current} disabled={saving}
        onChange={e => void choose(room.id, { sound: e.currentTarget.value })}>
        {uploaded && <option value={current}>Uploaded MP3</option>}
        {Object.keys(sounds).map(id => <option key={id} value={id}>{id}</option>)}
        <option value="none">none</option>
      </select>
      <small className="muted">{uploaded ? 'Changing this replaces the assigned MP3.' : sounds[current] ?? 'Silence'}</small>
      {saved && room.kind !== 'yard' && <>
        <label htmlFor="room-height">Wall height · {room.name}</label>
        <select id="room-height" value={room.height ?? 3} disabled={saving}
          onChange={e => void choose(room.id, { height: Number(e.currentTarget.value) })}>
          {Array.from({ length: 55 }, (_, i) => (26 + i) / 10).map(h =>
            <option key={h} value={h}>{h.toFixed(1)} m</option>)}
        </select>
      </>}
      {room.kind !== "yard" && (saved || source.id === "library") && <details className="finishes">
        <summary>Room finishes</summary>
        <FinishEditor key={room.id + room.style.base + JSON.stringify(room.finishes)} room={room} saving={saving}
          apply={(style, finishes) => void choose(room.id, { style, finishes })} />
      </details>}
      {error && <span role="alert">{error}</span>}
    </>
  );
}

function FinishEditor({ room, saving, apply }: {
  room: Room; saving: boolean; apply: (style: string, parts: Finishes) => void;
}) {
  const [base, preset] = useState<string>(room.style.base);
  const [parts, change] = useState<Finishes>(room.finishes ?? {});
  const look = resolveStyle({ base, ...parts }, 'cabin');
  const paint = (key: 'wallColour' | 'floorColour' | 'ceilingColour' | 'trim') =>
    <input type="color" aria-label={key.replace('Colour', ' colour')} value={look[key]}
      onChange={e => change({ ...parts, [key]: e.target.value })} />;
  return <fieldset disabled={saving}>
    <label>Preset<select id="preset" value={base} onChange={e => { preset(e.target.value); change({}); }}>
      {styles.map(id => <option key={id}>{id}</option>)}
    </select></label>
    {(['wall', 'floor', 'ceiling', 'plate', 'light'] as const).map(key =>
      <div key={key}>
        <label>{key}<select id={'finish-' + key} value={look[key]} onChange={e => change({ ...parts, [key]: e.target.value })}>
          {finishes[key].map(id => <option key={id}>{id}</option>)}
        </select></label>
        {key !== 'light' && key !== 'plate' && paint(`${key}Colour`)}
      </div>)}
    <label>Trim{paint('trim')}</label>
    <div>
      <button type="button" onClick={() => change({})}>Reset to preset</button>
      <button type="button" onClick={() => apply(base, parts)}>Apply finishes</button>
    </div>
  </fieldset>;
}
