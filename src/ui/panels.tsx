import { PhotoButton } from './Dialog';
import { startFilm, stopFilm } from '../game/audio';
import { useEffect, useState, useRef } from 'react';
import { explain } from '../account/api';
import { useGameContext } from '../game/context';
import { imageUrl, type Widget } from '../world/schema';
import { clock } from '../widgets/timer/fields';
import { timer, left, useSession } from '../widgets/timer/session';
import { Markdown } from './Markdown';

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);
  return (
    <div className="reading">
      <span>{now.toLocaleDateString(undefined, { dateStyle: 'full' })}</span>
      <strong>{now.toLocaleTimeString()}</strong>
    </div>
  );
}

function DurationForm({ widget: w }: PanelProps) {
  const { source } = useGameContext();
  const c = w.content;
  const value = c?.minutes ?? 5;
  const [draft, set] = useState<string>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState('');
  async function save() {
    wait(true);
    fail('');
    try {
      await source.write('set_content', { id: w.id, content: { minutes: Number(draft ?? value) } });
      set(undefined);
    } catch (e) {
      fail(explain(e));
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <form
        className="editor"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void save();
        }}
      >
        <label className="field">
          Minutes
          <input
            type="number"
            required
            min={1}
            max={1440}
            step={1}
            readOnly={busy}
            value={draft ?? value}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <button aria-disabled={busy}>Set</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

function Timer({ widget }: PanelProps) {
  const id = widget.id;
  const minutes = widget.content?.minutes ?? 5;
  const session = useSession(id);
  const owner = { widget: { id, minutes } };
  return (
    <>
      <div className="reading">
        <span>{session ? (session.since ? 'Time left' : 'Paused') : 'Duration'}</span>
        <strong role="timer">{clock(session ? left(session) : minutes * 60000)}</strong>
      </div>
      <div className="row">
        <button className="primary" onClick={() => (session?.since ? timer.pause(id) : timer.start(owner))}>
          {session?.since ? 'Pause' : 'Start'}
        </button>
        <button onClick={() => timer.stop(owner)}>Reset</button>
      </div>
      {session ? <small>Reset to change the length.</small> : <DurationForm widget={widget} />}
    </>
  );
}

function Deck({ widget }: PanelProps) {
  const cards = widget.content?.cards ?? [];
  const [index, select] = useState(0);
  const [back, flip] = useState(false);
  const current = Math.min(index, cards.length - 1);
  const card = cards[current];
  const turn = useRef<HTMLButtonElement>(null);
  function move(delta: number) {
    if (current + delta < 0 || current + delta >= cards.length) return;
    select(current + delta);
    flip(false);
    turn.current?.focus();
  }
  useEffect(() => {
    // A click on reading text leaves focus on the dialog, outside the deck.
    const dialog = turn.current?.closest('dialog');
    if (!dialog) return;
    function keys(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.isComposing ||
        target.isContentEditable ||
        target.closest('input,textarea,select')
      )
        return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        move(e.key === 'ArrowRight' ? 1 : -1);
      } else if (e.key === ' ') {
        e.preventDefault();
        if (!e.repeat) flip((side) => !side);
      }
    }
    dialog.addEventListener('keydown', keys);
    return () => dialog.removeEventListener('keydown', keys);
  }, [current, cards.length]);
  if (!card) return <p>No cards yet.</p>;
  return (
    <section className="deck">
      <div aria-live="polite">
        <small>
          {current + 1} of {cards.length} · {back ? 'Back' : 'Front'}
        </small>
        <article className="page">
          <Markdown text={back ? card.back : card.front} />
        </article>
      </div>
      <div className="row">
        <button className="primary" ref={turn} onClick={() => flip(!back)}>
          Turn card
        </button>
        <button disabled={!current} onClick={() => move(-1)}>
          Previous
        </button>
        <button disabled={current === cards.length - 1} onClick={() => move(1)}>
          Next
        </button>
      </div>
      <small>Space to turn · ← → to move · Enter to activate a button</small>
    </section>
  );
}
function Link({ url }: { url?: string }) {
  return url && /^https:\/\//i.test(url) ? (
    <a href={url} target="_blank" rel="noreferrer">
      Open link ↗
    </a>
  ) : null;
}
export function IllustratedPanel({ title, src, text, link }: { title: string; src?: string; text: string; link?: string }) {
  return <>
    <PhotoButton><img className="words-photo" key={src} src={src} alt={title} referrerPolicy="no-referrer"
      onError={e => e.currentTarget.hidden = true} /></PhotoButton>
    <article>
      <h2>{title}</h2>
      <Markdown text={text} />
      <Link url={link} />
    </article>
  </>;
}

type PanelProps = { widget: Widget };
function DoorPanel({ widget }: PanelProps) {
  return <p>{widget.route ? 'Leads to ' + widget.route.label : 'This door leads nowhere yet. Choose Edit to link it.'}</p>;
}

const panels: Record<string, React.ComponentType<PanelProps>> = {
  door: DoorPanel,
  timer: Timer,
  clock: Clock,
};

export function Panel(props: PanelProps) {
  const Body = panels[props.widget.kind] ?? ShapePanel;
  return <Body {...props} />;
}

function ShapePanel({ widget: w }: PanelProps) {
  const { source } = useGameContext();
  const [draft, set] = useState<string>();
  const [error, fail] = useState('');
  const [busy, wait] = useState(false);
  const { id, shape } = w;
  const c = w.content ?? {};
  async function write(name: string, args: object, keepDraft = false) {
    if (busy) return;
    wait(true);
    fail('');
    try {
      await source.write(name, { id, ...args });
      if (!keepDraft) {
        set(undefined);
      }
    } catch (e) {
      fail(explain(e));
    } finally {
      wait(false);
    }
  }
  const editor = shape === 'pages' ? ['Leave a message', 'Add page']
    : shape === 'list' ? ['New item', 'Add item'] : null;
  const text = draft ?? '';
  function submit() {
    return write('update_items', { items: [{ id: crypto.randomUUID(), text }] });
  }
  return (
    <>
      {!shape && (
        <p>
          {w.place.surface === 'floor' ? 'Freestanding' : 'Wall-mounted'} {w.kind} · {Math.round(w.place.size * 100)}% size
        </p>
      )}
      {shape === 'words' && (
        <>
          {(c.picture || c.url) && (
            <PhotoButton><img className="words-photo" key={imageUrl(source.id, c)} referrerPolicy="no-referrer"
              src={imageUrl(source.id, c)} alt={w.title} onError={e => e.currentTarget.hidden = true} /></PhotoButton>
          )}
          {c.text ? <Markdown text={c.text} /> : !c.picture && !c.url && !c.link && <p>Blank {w.kind}</p>}
          <Link url={c.link} />
        </>
      )}
      {shape === 'list' &&
        c.items?.map((i) => (
          <section className="item" key={i.id}>
            {w.kind === 'board' && i.done !== undefined ? (
              <label>
                <input
                  aria-disabled={busy}
                  type="checkbox"
                  checked={!!i.done}
                  onChange={() => write('update_items', { items: [{ id: i.id, done: !i.done }] }, true)}
                />
                <span>{i.text}</span>
              </label>
            ) : (
              <span>{i.text}</span>
            )}
            {i.detail && <Markdown text={i.detail} />}
            <Link url={i.link} />
          </section>
        ))}
      {shape === 'video' && w.content && (
        <VideoPanel key={JSON.stringify(c)} widget={w} />
      )}
      {shape === 'pictures' && c.pictures && (
        <div className="gallery">
          {c.pictures.map((p, i) => (
            <figure key={i}>
              <PhotoButton index={i}><img loading="lazy" referrerPolicy="no-referrer" src={imageUrl(source.id, p)} alt={p.caption || w.title} /></PhotoButton>
              {p.caption && p.caption.trim() !== (w.title || w.label).trim() && <figcaption>{p.caption}</figcaption>}
              {p.text?.trim() && <Markdown text={p.text} />}
            </figure>
          ))}
        </div>
      )}
      {c.pages?.map((p) => (
        <article className="page" key={p.id}>
          {p.title && <h3>{p.title}</h3>}
          <Markdown text={p.text} />
        </article>
      ))}
      {shape === 'question' && <Deck widget={w} />}
      {!w.content && shape && !['words', 'question', 'pages'].includes(shape) && <p>Nothing here yet.</p>}
      {editor && (
        <form
          className="editor"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) void submit();
          }}
        >
          <label className="field">
            {editor[0]}
            <textarea
              readOnly={busy}
              rows={shape === 'pages' ? 4 : 2}
              maxLength={32000}
              value={text}
              onChange={(e) => set(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  if (!e.repeat) e.currentTarget.form?.requestSubmit();
                }
              }}
            />
          </label>
          <div className="row">
            <button className="primary" disabled={busy || !text.trim()}>
              {editor[1]}
            </button>
            <small>Ctrl or ⌘ + Enter</small>
          </div>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}

function VideoPanel({widget}: PanelProps) {
  const {source} = useGameContext();
  const c = widget.content!;
  const loop = c.mode !== 'play';
  const [failed, fail] = useState(false);
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    return () => { if (v) { v.pause(); stopFilm(v,true); } };
  },[]);
  return <>
    {failed ? <p>Video unavailable</p> :
      <video ref={ref} controls playsInline crossOrigin="anonymous" data-id={widget.id}
        style={{width:'100%',maxHeight:'38dvh',background:'#15100c'}}
        src={imageUrl(source.id,{picture:c.video,url:c.url})}
        poster={imageUrl(source.id,{picture:c.poster})}
        muted={loop} onVolumeChange={e => { if (loop) e.currentTarget.muted = true; }}
        onPlay={e => { if (!loop) startFilm(e.currentTarget); }}
        onPause={e => stopFilm(e.currentTarget)} onError={()=>fail(true)}/>}
    {c.caption && <p>{c.caption}</p>}
  </>;
}
