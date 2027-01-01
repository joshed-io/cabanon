import { doorFinish, paints } from '../widgets/door/finish';
import { Activity, useLayoutEffect, useRef, useState } from 'react';
import { catalogue, doorLooks, frameLooks, framed, kinds, signLooks, textSizes } from '../../shared/kinds.mjs';
import { explain } from '../account/api';
import { rememberFrame } from '../game/Carry';
import { useGameContext } from '../game/context';
import { game } from '../game/store';
import { fits } from '../world/build';
import { imageUrl, type Content, type Widget } from '../world/schema';
import { Confirm } from './controls';
import { Dialog } from './Dialog';
import { editorFor } from './editFields';
import { Panel, IllustratedPanel } from './panels';

type Piece = { widget: Widget; zone: number };

function Looks({ widget: w, zone, busy, choose }: Piece & { busy: boolean; choose: (args: object, finish?: string) => void }) {
  const { layout, source } = useGameContext();
  const first = w.content?.pictures?.[0];
  const preview = first && imageUrl(source.id, first);
  const door = w.kind === 'door';
  const finishes = door ? doorLooks : framed(w.kind) ? frameLooks : w.kind === 'sign' || w.kind === 'note' ? signLooks : [];
  const choices = catalogue.filter(kind => kinds[kind]!.shape === w.shape);
  if (!finishes.length && choices.length < 2) return null;
  return <section className="looks">
    <h3>Look <small>Changes save immediately</small></h3>
    {!!finishes.length && <>
      <h4>{door ? 'Door' : framed(w.kind) ? 'Frame' : 'Wall'} finish</h4>
      <div className="frame-options">
        {finishes.map(look => <button key={look} aria-pressed={look === w.look} aria-disabled={busy || look === w.look}
          onClick={() => look !== w.look && choose({ look }, look)}>
          {door && <span aria-hidden="true" data-door={look} style={look === 'painted' ? {backgroundColor:w.doorColour ?? paints.Pine} : undefined}/>}
          {!door && !framed(w.kind) && <span aria-hidden="true" data-paper={look}>Aa</span>}
          {framed(w.kind) && <span aria-hidden="true" data-frame={look}>
            {preview && <img alt="" referrerPolicy="no-referrer" src={preview} />}
          </span>}{look}
        </button>)}
      </div>
    </>}
    {door && doorFinish(w.look, layout.styles[zone]!.base) === 'painted' && <>
      <h4>Paint</h4>
      <div className="frame-options">
        {Object.entries(paints).map(([name, doorColour]) =>
          <button key={name} aria-pressed={doorColour === (w.doorColour ?? paints.Pine)} disabled={busy}
            onClick={() => choose({doorColour})}>
            <span aria-hidden="true" data-door="painted" style={{backgroundColor:doorColour}}/>{name}
          </button>)}
      </div>
    </>}
    {w.shape === 'words' && w.kind !== 'easel' && (w.look === 'neon'
      ? <small>Neon lettering fits the piece.</small>
      : <>
        <h4>Text size</h4>
        <div className="pieces">
          {textSizes.map(textSize => <button key={textSize} aria-pressed={textSize === w.textSize}
            disabled={busy} onClick={() => textSize !== w.textSize && choose({ textSize })}>
            {textSize}{textSize === w.textSize && ' ✓'}
          </button>)}
        </div>
      </>)}
    {choices.length > 1 && <>
      <h4>Show as</h4>
      <div className="pieces">
        {choices.map(kind => {
          const current = kind === w.kind;
          const reason = current ? '' : !kinds[kind]!.surfaces.includes(w.place.surface)
            ? (kinds[kind]!.surfaces.includes('floor') ? 'Needs floor space' : 'Needs a wall')
            : !fits(layout.frames[zone]!, kind, w.place, w.id) ? 'Doesn’t fit here' : '';
          return <button key={kind} aria-pressed={current} disabled={!!reason} aria-disabled={busy || current || !!reason}
            onClick={() => !current && choose({ kind })}>
            {kind}{current && ' ✓'}
            {reason && <small>{reason}</small>}
          </button>;
        })}
      </div>
    </>}
  </section>;
}

// A successful write can precede its live snapshot. Keep the submitted value
// until refresh so React never moves the caret by restoring the old value.
function useDraft<T>(source: T) {
  const [draft, set] = useState<T>();
  const [saved, remember] = useState<{ base: T; value: T }>();
  useLayoutEffect(() => {
    if (saved && saved.base !== source) remember(undefined);
  }, [source, saved]);
  const value = saved?.value ?? source;
  function committed() {
    if (draft === undefined) return;
    remember({ base: source, value: draft });
    // The player can keep typing while the write is in flight.
    set(current => current === draft ? undefined : current);
  }
  return { draft, set, value, committed };
}

export function PieceDialog({ widget: w, zone, room }: Piece & { room: string }) {
  const { source } = useGameContext();
  const [editing, edit] = useState(() => !!game.get().editOnOpen);
  const title = useDraft(w.title);
  const content = useDraft<Content | null>(w.content);
  const revision = useRef(0);
  const [busy, wait] = useState(false);
  const [error, fail] = useState('');
  const [status, report] = useState('');
  const toggle = useRef<HTMLButtonElement>(null);
  const editor = editorFor(w);
  const c = w.content;
  const photos = w.shape === 'pictures' ? c?.pictures :
    w.shape === 'words' && (c?.picture || c?.url) ? [c] : undefined;
  const single = photos?.length === 1 && photos[0]?.text?.trim() ? photos[0] : undefined;
  const heading = w.title || w.label;
  const pictureTitle = single?.caption?.trim() || heading;
  const dirty = title.draft !== undefined || !!content.draft;
  function changed() {
    revision.current++;
    report('');
    fail('');
  }
  const close = () => game.set({ open: null });
  const back = () => { if (!busy) edit(false); };
  useLayoutEffect(() => {
    const dialog = toggle.current!.closest('dialog')!;
    dialog.querySelector('.panel-body')!.scrollTop = 0;
    if (dialog.open && (editing || document.activeElement === toggle.current || !dialog.contains(document.activeElement))) dialog.focus({ preventScroll: true });
  }, [editing]);

  async function save(work: () => Promise<void>, message: string) {
    if (busy) return;
    const start = revision.current;
    wait(true);
    fail('');
    report('');
    try {
      await work();
      if (start === revision.current) report(message);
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
      const renamed = title.draft !== undefined && title.draft !== title.value;
      if (renamed) await update({ title: title.draft });
      title.committed();
      if (content.draft && editor) {
        const { name, args } = editor.write(content.draft);
        try {
          await source.write(name, { id: w.id, ...args });
        } catch (e) {
          if (renamed) throw new Error('Title saved. Other changes still in draft. ' + explain(e));
          throw e;
        }
        content.committed();
      }
    }, 'Saved');
  }
  return <Dialog photos={editing ? undefined : photos?.map(p => ({ src: imageUrl(source.id, p), alt: p.caption || w.title }))}
    label={w.label} context={<>{room} · {w.kind}
      {editing && <span className="edit-result" role="status">{busy ? 'Saving…' : status}</span>}
    </>} title={!editing && single && pictureTitle === heading.trim() ? '' : heading}
    className={!editing && single ? 'illustrated' : ''}
    shortcut="E" type={editing ? undefined : w.type} onClose={close} onBack={editing ? back : undefined}
    onEdit={editing ? undefined : () => edit(true)}
    actions={<button type="button" ref={toggle} className="edit-toggle" disabled={busy}
      onClick={() => edit(!editing)}>{editing ? <>Back <kbd>Esc</kbd></> : dirty ? 'Resume edit' : 'Edit'}</button>}>
    {(!editing || w.shape !== 'video') && <Activity mode={editing ? 'hidden' : 'visible'}>
      {single ? <IllustratedPanel title={pictureTitle} src={imageUrl(source.id, single)}
        text={single.text!} link={c?.link} /> : <Panel key={w.kind} widget={w} />}
    </Activity>}
    {editing && <fieldset aria-busy={busy} className="piece-edit">
      <form className="editor" onSubmit={e => { e.preventDefault(); submit(); }}
        onKeyDown={e => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (!e.repeat) e.currentTarget.requestSubmit();
          }
        }}>
        <label className="field">Title
          <input maxLength={500} value={title.draft ?? title.value} onChange={e => { changed(); title.set(e.target.value); }} />
        </label>
        {editor && <editor.Fields widget={w} content={content.draft ?? content.value ?? {}} change={next => { changed(); content.set(next); }} />}
        <div className="row">
          <button className="primary" aria-disabled={busy || !dirty}>Save</button>
          <button className="cancel-edit" disabled={busy} type="button" onClick={() => {
            title.set(undefined); content.set(undefined); report(''); fail(''); back();
          }}>Cancel</button>
          <small>{dirty ? 'Unsaved · Ctrl or ⌘ + Enter' : ''}</small>
        </div>
      </form>
      <Looks widget={w} zone={zone} busy={busy} choose={(args, finish) => void save(async () => {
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
