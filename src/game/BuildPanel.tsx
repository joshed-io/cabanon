import { Dialog } from '../ui/Dialog';
import { Field } from '../ui/controls';
import { useState } from 'react';
import { doorLooks, signLooks, catalogue, kinds } from '../../shared/kinds.mjs';
import { take } from './Carry';
import { game, useGame } from './store';

const names = catalogue;
const shapes = [...new Set(names.map((n) => kinds[n]!.shape))];
const close = () => game.set({ catalogue: false });

export function Catalogue() {
  const open = useGame((s) => s.catalogue);
  if (!open) return null;
  return <Picker />;
}

function Picker() {
  const [query, search] = useState('');
  const matches = names.filter((name) =>
    (name + (name === 'door' ? ' ' + doorLooks.join(' ') : name === 'sign' || name === 'note' ? (name === 'sign' ? ' poster chalkboard ' : ' ') + signLooks.join(' ') : '') + ' ' + (kinds[name]!.shape ?? 'decor')).includes(
      query.trim().toLowerCase(),
    ),
  );
  function navigate(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing) return;
    const buttons = Array.from(e.currentTarget.querySelectorAll('button'));
    const index = buttons.indexOf(e.target as HTMLButtonElement);
    if (!buttons.length) return;
    if (index < 0) {
      if (e.key === 'Enter') buttons[0]!.click();
      else if (e.key === 'ArrowDown') buttons[0]!.focus();
      else return;
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      buttons[index + (e.key === 'ArrowRight' ? 1 : -1)]?.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const current = buttons[index]!;
      const down = e.key === 'ArrowDown';
      const next = (down ? buttons : buttons.reverse()).filter((b) =>
        down ? b.offsetTop > current.offsetTop : b.offsetTop < current.offsetTop,
      );
      const row = next.filter((b) => b.offsetTop === next[0]?.offsetTop);
      const distance = (b: HTMLElement) => Math.abs(b.offsetLeft - current.offsetLeft);
      if (row.length) row.sort((a, b) => distance(a) - distance(b))[0]!.focus();
      else if (!down) e.currentTarget.querySelector('input')?.focus();
    } else return;
    e.preventDefault();
  }
  return (
    <Dialog label="Catalogue" context="Build" title="Catalogue" shortcut="B" onClose={close}>
      <div className="picker" onKeyDown={navigate}>
        <Field
          label="Find a piece"
          value={query}
          onChange={(e) => search(e.target.value)}
          hint="Arrows to browse · Enter to take · G to place · Esc to cancel"
        />
        {!matches.length && <p role="status">No matching pieces.</p>}
        {shapes
          .filter((shape) => matches.some((n) => kinds[n]!.shape === shape))
          .map((shape) => (
            <section key={shape ?? 'decor'}>
              <h3 className="panel-room">{shape ?? 'Furniture, decor & time'}</h3>
              <div className="pieces">
                {matches
                  .filter((n) => kinds[n]!.shape === shape)
                  .map((n) => (
                    <button key={n} onClick={() => take(n)}>
                      {n === 'sign' ? 'Sign' : n === 'door' ? 'Door' : n === 'video' ? 'Video' : n}
                      <small>{kinds[n]!.surfaces.includes('floor') ? 'floor' : 'wall'}</small>
                    </button>
                  ))}
              </div>
            </section>
          ))}
      </div>
    </Dialog>
  );
}
