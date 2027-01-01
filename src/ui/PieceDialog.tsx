import { Activity, useLayoutEffect, useRef, useState } from 'react';
import { catalogue, frameLooks, framed, kinds, shapeOf, signLooks } from '../../shared/kinds.mjs';
import { entryDate } from '../../shared/dates.mjs';
import { explain } from '../account/api';
import { rememberFrame } from '../game/Carry';
import { useGameContext } from '../game/context';
import { game } from '../game/store';
import { fits } from '../world/build';
import { imageUrl, type Content, type Widget } from '../world/schema';
import { Confirm } from './controls';
import { Dialog } from './Dialog';
import { editorFor } from './editFields';
import { Panel } from './panels';

type Piece = { widget: Widget; zone: number };

function Looks({ widget: w, zone, choose }: Piece & { choose: (args: object, finish?: string) => void }) {
  const { layout, source } = useGameContext();
  const first = w.content?.pictures?.[0];
  const preview = first && imageUrl(source.id, first);
  const finishes = framed(w.kind) ? frameLooks : w.kind === 'sign' ? signLooks : [];
  const choices = catalogue.filter(kind => shapeOf(kind, w.content) === w.shape);
  if (!finishes.length && choices.length < 2) return null;
  return <section className="looks">
    <h3>Look <small>Changes save immediately</small></h3>
    {!!finishes.length && <>
      <h4>{framed(w.kind) ? 'Frame' : 'Sign'} finish</h4>
      <div className="frame-options">
        {finishes.map(look => <button key={look} aria-pressed={look === w.look} disabled={look === w.look}
          onClick={() => choose({ look }, look)}>
          {framed(w.kind) && <span aria-hidden="true" data-frame={look}>
            {preview && <img alt="" referrerPolicy="no-referrer" src={preview} />}
          </span>}{look}
        </button>)}
      </div>
    </>}
    {choices.length > 1 && <>
      <h4>Show as</h4>
      <div className="pieces">
        {choices.map(kind => {
          const current = kind === w.kind;
          const remount = kinds[w.kind]!.requires && kinds[kind]!.requires && (w.kind === 'calendar') !== (kind === 'calendar');
          const invalidDates = kinds[kind]!.requires && w.content?.items?.some(item => {
            const date = entryDate(item);
            return !date || (kind !== 'timeline' && date.length !== 10);
          });
          const reason = current ? '' : invalidDates ? 'Needs dated items'
            : remount ? '' : !kinds[kind]!.surfaces.includes(w.place.surface)
            ? (kinds[kind]!.surfaces.includes('floor') ? 'Needs floor space' : 'Needs a wall')
            : !fits(layout.frames[zone]!, kind, w.place, w.id) ? 'Doesn’t fit here' : '';
          return <button key={kind} aria-pressed={current} disabled={current || !!reason}
            onClick={() => choose({ kind, ...(remount ? { place: { room: w.place.room, size: w.place.size } } : {}) })}>
            {kind}{current && ' ✓'}
            {reason ? <small>{reason}</small> : remount && <small>{kind === 'calendar' ? 'Move to desk' : 'Move to wall'}</small>}
          </button>;
        })}
      </div>
    </>}
  </section>;
}

export function PieceDialog({ widget: w, zone, room }: Piece & { room: string }) {
  const { source } = useGameContext();
  const [editing, edit] = useState(() => !!game.get().editOnOpen);
  const [title, rename] = useState<string>();
  const [draft, setDraft] = useState<Content>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState('');
  const [status, report] = useState('');
  const toggle = useRef<HTMLButtonElement>(null);
  const editor = editorFor(w);
  const c = w.content;
  const photos = w.shape === 'pictures' ? c?.pictures :
    w.shape === 'words' && (c?.picture || c?.url) ? [c] : undefined;
  const dirty = title !== undefined || !!draft;
  const close = () => game.set({ open: null });
  const back = () => { if (!busy) edit(false); };
  useLayoutEffect(() => {
    const dialog = toggle.current!.closest('dialog')!;
    dialog.querySelector('.panel-body')!.scrollTop = 0;
    if (dialog.open && (editing || document.activeElement === toggle.current || !dialog.contains(document.activeElement))) dialog.focus({ preventScroll: true });
  }, [editing]);

  async function save(work: () => Promise<void>, message: string) {
    if (busy) return;
    wait(true);
    fail('');
    report('');
    try {
      await work();
      report(message);
    } catch (e) {
      fail(explain(e));
    } finally {
      wait(false);
    }
  }
  const update = (args: object) => source.write('update_thing', { id: w.id, ...args });
  function submit() {
    if (!dirty) return;
    void save(async () => {
      const renamed = title !== undefined && title !== w.title;
      if (renamed) await update({ title });
      rename(undefined);
      if (draft && editor) {
        const { name, args } = editor.write(draft);
        try {
          await source.write(name, { id: w.id, ...args });
        } catch (e) {
          if (renamed) throw new Error('Title saved. Other changes still in draft. ' + explain(e));
          throw e;
        }
        setDraft(undefined);
      }
    }, 'Saved');
  }
  return <Dialog photos={editing ? undefined : photos?.map(p => ({ src: imageUrl(source.id, p), alt: p.caption || w.title }))}
    label={w.label} context={<>{room} · {w.kind}
      {editing && <span className="edit-result" role="status">{busy ? 'Saving…' : status}</span>}
    </>} title={w.title || w.label}
    shortcut="E" type={editing ? undefined : w.type} onClose={close} onBack={editing ? back : undefined}
    actions={<button type="button" ref={toggle} className="edit-toggle" disabled={busy}
      onClick={() => edit(!editing)}>{editing ? <>Back <kbd>Esc</kbd></> : dirty ? 'Resume edit' : 'Edit'}</button>}>
    {(!editing || w.shape !== 'video') && <Activity mode={editing ? 'hidden' : 'visible'}>
      <Panel key={w.kind} widget={w} />
    </Activity>}
    {editing && <fieldset disabled={busy} className="piece-edit" onChange={() => { report(''); fail(''); }}>
      <form className="editor" onSubmit={e => { e.preventDefault(); submit(); }}
        onKeyDown={e => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (!e.repeat) e.currentTarget.requestSubmit();
          }
        }}>
        <label className="field">Title
          <input maxLength={500} value={title ?? w.title} onChange={e => rename(e.target.value)} />
        </label>
        {editor && <editor.Fields widget={w} content={draft ?? w.content ?? {}} change={next => { setDraft(next); report(''); }} />}
        <div className="row">
          <button className="primary" disabled={!dirty}>Save</button>
          <button className="cancel-edit" type="button" onClick={() => {
            rename(undefined); setDraft(undefined); report(''); fail(''); back();
          }}>Cancel</button>
          <small>{dirty ? 'Unsaved · Ctrl or ⌘ + Enter' : ''}</small>
        </div>
      </form>
      <Looks widget={w} zone={zone} choose={(args, finish) => void save(async () => {
        await update(args);
        if (finish && framed(w.kind)) rememberFrame(finish);
      }, 'Look saved')} />
      <small>Close to move · <kbd>G</kbd> lift or set down · <kbd>+</kbd> <kbd>−</kbd> resize · <kbd>R</kbd> turn floor pieces</small>
      <div className="delete-piece">
        <Confirm key={w.kind} action={'Delete this ' + w.kind} cancel="Keep it" disabled={busy} onConfirm={() => save(async () => {
          await source.write('delete_thing', { id: w.id });
          if (game.get().open?.id === w.id) close();
        }, '')}>
          Delete <b>{w.label}</b> and everything on it? This cannot be undone.
        </Confirm>
      </div>
      {error && <div className="edit-error" role="alert">{error}</div>}
    </fieldset>}
  </Dialog>;
}
