import { pictureTextLimit } from '../../shared/kinds.mjs';
import { useGameContext } from '../game/context';
import { imageUrl, type Content, type Widget } from '../world/schema';

type Fields = {
  widget: Widget;
  content: Content;
  change: (next: Content) => void;
};
type Editor = {
  Fields: React.ComponentType<Fields>;
  write: (content: Content) => { name: string; args: object };
};

function Words({ content, change }: Fields) {
  return <>
    <label className="field">Text
      <textarea rows={4} maxLength={32000} value={content.text ?? ''}
        onChange={e => change({ ...content, text: e.target.value })} />
    </label>
    <label className="field">Link (optional)
      <input type="url" placeholder="https://" maxLength={2048} value={content.link ?? ''}
        onChange={e => change({ ...content, link: e.target.value })} />
    </label>
  </>;
}

function Pictures({ content, change }: Fields) {
  const { source } = useGameContext();
  const pictures = content.pictures ?? [];
  if (!pictures.length) return <small>No pictures to caption yet.</small>;
  return <div className="captions">
    {pictures.map((p, index) => (
      <div key={index}>
        <img src={imageUrl(source.id, p)} alt="" loading="lazy" referrerPolicy="no-referrer" />
        <label className="field">Caption {pictures.length > 1 && index + 1}
          <input maxLength={500} value={p.caption ?? ''} onChange={e => change({
            ...content, pictures: pictures.map((item, i) => i === index ? { ...item, caption: e.target.value } : item),
          })} />
        </label>
        <label className="field">Description {pictures.length > 1 && index + 1} (Markdown)
          <textarea rows={3} maxLength={pictureTextLimit} value={p.text ?? ''} onChange={e => change({
            ...content, pictures: pictures.map((item, i) => i === index ? { ...item, text: e.target.value } : item),
          })} />
        </label>
      </div>
    ))}
  </div>;
}

function Video({ content, change }: Fields) {
  if (!content.video && !content.url) return <small>No video attached yet.</small>;
  return <>
    <div className="row" role="group" aria-label="Playback">
      {(['loop', 'play'] as const).map(mode =>
        <button type="button" key={mode} aria-pressed={(content.mode ?? 'loop') === mode}
          onClick={() => change({ ...content, mode })}>{mode === 'loop' ? 'Silent loop' : 'Play on action'}</button>)}
    </div>
    <label className="field">Caption
      <input maxLength={500} value={content.caption ?? ''} onChange={e => change({ ...content, caption: e.target.value })} />
    </label>
  </>;
}

function Door({ widget, content, change }: Fields) {
  const { world } = useGameContext();
  const choices = world.destinations.flat().flatMap(room => world.things.filter(t =>
    t.kind === 'door' && t.id !== widget.id && t.place.room === room.id
  ).map(t => <option key={t.id} value={t.id}>
    Floor {room.floor ?? 1} · {room.name} · {t.title || t.place.surface + ' ' + t.place.x.toFixed(1) + ' m'}
  </option>));
  return choices.length ? <label className="field">Link both ways
    <select value={content.to ?? ''} onChange={e => change({ to: e.target.value })}>
      <option disabled value="">Choose a door</option>{choices}
    </select>
    <small>Saving also points the selected door back here.</small>
  </label> : <small>Place a second door with B first.</small>;
}

const replace = (content: Content) => ({ name: 'set_content', args: { content } });
const shapes: Partial<Record<NonNullable<Widget['shape']>, Editor>> = {
  words: { Fields: Words, write: content => {
    const next = { ...content, text: content.text ?? '' };
    if (!next.link?.trim()) delete next.link;
    else next.link = next.link.trim();
    return replace(next);
  } },
  pictures: { Fields: Pictures, write: replace },
  video: { Fields: Video, write: replace },
};
const kinds: Record<string, Editor> = {
  door: { Fields: Door, write: content => ({ name: 'set_content', args: { content, pair: true } }) },
};

export function editorFor(widget: Widget) {
  return kinds[widget.kind] ?? (widget.shape ? shapes[widget.shape] : undefined);
}
