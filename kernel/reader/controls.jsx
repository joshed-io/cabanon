import { baseWidth } from '../parse.mjs';
import { useEffect, useState } from 'react';
import { game, useGame, paused } from '../src/game/store';
import { useGameContext } from '../src/game/context';
import { toggleFilm } from '../src/game/videos';
import { Dialog, PhotoButton } from '../src/ui/Dialog';
import { Prose } from './Prose';
import { timer, left, useSession } from '../src/widgets/timer/session';
import { clock } from '../src/widgets/timer/fields';

export function interact() {
  if (paused() || game.get().crossing) return;
  const { target } = game.get();
  if (target?.route) game.set({ crossing: { route: target.route, phase: 'out' }, target: null });
  else if (target && !(target.kind === 'video' && toggleFilm(target.id))) game.set({ open: target });
}
function inspect(t) {
  const p = t.place;
  const url = new URL(location.href);
  url.hash = t.id;
  const value = [
    url.href,
    p.room,
    p.surface === 'floor' ? 'floor' : p.surface + ' wall',
    p.x.toFixed(1) + (p.surface === 'floor' ? ' m right' : ' m from the left'),
    p.y.toFixed(1) + ' m' + (p.surface === 'floor' ? ' in' : ' up'),
    (baseWidth(t.kind, t.content, t.look) * p.size).toFixed(1) + ' m wide',
    ...(p.surface === 'floor' ? ['turn ' + p.turn] : []),
  ].join(', ');
  const show = (message) => window.dispatchEvent(new CustomEvent('inspected', { detail: message + value }));
  show('');
  navigator.clipboard
    ?.writeText(value)
    .then(() => show('Copied · '))
    .catch(() => show('Copy unavailable · '));
}
export function actionKey(e) {
  if (e.repeat) return false;
  if (e.code === 'KeyM') game.set({ mapOpen: true });
  else if (e.code === 'KeyV') game.set({ soundOpen: true });
  else if (e.code === 'KeyI' && game.get().target) inspect(game.get().target);
  else if (
    e.code === 'KeyE' ||
    (['Enter', 'Space'].includes(e.code) && !(e.target instanceof HTMLButtonElement))
  )
    interact();
  else return false;
  return true;
}
export function KeyBar() {
  const target = useGame((s) => s.target);
  const [copy, set] = useState('');
  useEffect(() => {
    let timeout;
    function show(e) {
      set(e.detail);
      clearTimeout(timeout);
      timeout = setTimeout(() => set(''), 7000);
    }
    window.addEventListener('inspected', show);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener('inspected', show);
    };
  }, []);
  return (
    <div className="key-bar">
      <div className="hint">
        {copy ? (
          <span role="status">{copy}</span>
        ) : (
          <>
            <span>
              <kbd>WASD</kbd> Move
            </span>
            <span>
              <kbd>Shift</kbd> Run
            </span>
            <span>
              <kbd>Q</kbd> Mouse
            </span>
            {target && (
              <>
                <span data-action="true">
                  <kbd>E</kbd> {target.route?.label ?? 'Open'}
                </span>
                <span>
                  <kbd>I</kbd> Inspect
                </span>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
function Timer({ widget: w, choose }) {
  const s = useSession(w.id);
  const owner = { widget: w };
  return (
    <div className="row">
      <strong role="timer">{clock(s ? left(s) : w.minutes * 60000)}</strong>
      <button onClick={() => (s?.since ? timer.pause(w.id) : timer.start(owner))}>
        {s?.since ? 'Pause' : 'Start'}
      </button>
      <button onClick={() => timer.stop(owner)}>Reset</button>
      {!s && (
        <label>
          Minutes{' '}
          <input
            type="number"
            min="1"
            max="120"
            defaultValue={w.minutes}
            onChange={(e) => {
              if (e.target.value && e.target.validity.valid)
                choose({ ['minutes:' + w.id]: e.target.valueAsNumber });
            }}
          />
        </label>
      )}
    </div>
  );
}
function Pages({ w, c, state, choose }) {
  const rows = c.cards ?? c.pages;
  if (!rows.length) return <p>Empty</p>;
  const key = 'row:' + w.id,
    side = 'back:' + w.id;
  const i = Math.max(
    0,
    rows.findIndex((r) => r.id === state[key]),
  );
  const row = rows[i];
  const move = (delta) => choose({ [key]: rows[i + delta].id, [side]: false });
  const turn = () => choose({ [key]: row.id, [side]: !state[side] });
  return (
    <article className="page">
      <h3>{row.title ?? row.front}</h3>
      <Prose text={c.cards ? (state[side] ? row.back : '') : row.text} />
      <div className="row">
        <button disabled={!i} onClick={() => move(-1)}>
          Previous
        </button>
        <span>
          {i + 1} / {rows.length}
        </span>
        {c.cards && <button onClick={turn}>{state[side] ? 'Hide answer' : 'Show answer'}</button>}
        <button disabled={i === rows.length - 1} onClick={() => move(1)}>
          Next
        </button>
      </div>
    </article>
  );
}
export function PieceDialog({ widget: w, room }) {
  const { source } = useGameContext();
  const c = w.content ?? {};
  const photos = c.pictures ?? (w.shape === 'words' && c.url ? [c] : []);
  const single = photos.length === 1 && photos[0].text;
  const [now, set] = useState(new Date());
  useEffect(() => {
    if (w.kind === 'clock') {
      const t = setInterval(() => set(new Date()), 1000);
      return () => clearInterval(t);
    }
  }, [w.kind]);
  return (
    <Dialog
      shortcut="E"
      type={w.type}
      label={w.label}
      title={single ? '' : w.label}
      context={room + ' · ' + w.kind}
      className={single ? 'illustrated' : ''}
      photos={photos.length ? photos.map((p) => ({ src: p.url, alt: p.alt })) : undefined}
      onClose={() => game.set({ open: null })}
    >
      {single ? (
        <>
          <PhotoButton>
            <img className="words-photo" src={photos[0].url} alt={photos[0].alt} />
          </PhotoButton>
          <article>
            <h2>{photos[0].caption || w.label}</h2>
            <Prose text={photos[0].text} />
          </article>
        </>
      ) : (
        <>
          {c.text && <Prose text={c.text} />}
          {!!photos.length && (
            <div className="gallery">
              {photos.map((p, i) => (
                <figure key={i}>
                  <PhotoButton index={i}>
                    <img src={p.url} alt={p.alt} />
                  </PhotoButton>
                  <figcaption>{p.caption}</figcaption>
                  {p.text && <Prose text={p.text} />}
                </figure>
              ))}
            </div>
          )}
        </>
      )}
      {c.link && (
        <a target="_blank" rel="noreferrer" href={c.link}>
          {c.label || 'Source'}
        </a>
      )}
      {w.kind === 'door' && <p>{c.href ?? 'Closed'}</p>}
      {w.kind === 'clock' && <p>{now.toLocaleTimeString()}</p>}
      {w.kind === 'timer' && <Timer widget={w} choose={source.choose} />}
      {w.kind === 'video' && (
        <>
          <video controls style={{ maxWidth: '100%' }} src={c.url} />
          <Prose text={c.caption} />
        </>
      )}
      {c.items?.map((i) => (
        <p key={i.id}>
          <label>
            {i.done !== undefined && (
              <input
                type="checkbox"
                checked={i.done}
                onChange={() => source.choose({ ['tick:' + i.id]: !i.done })}
              />
            )}{' '}
            {i.text}
          </label>{' '}
          <small>{i.detail}</small>
        </p>
      ))}
      {(c.pages || c.cards) && <Pages w={w} c={c} state={source.state} choose={source.choose} />}
    </Dialog>
  );
}
