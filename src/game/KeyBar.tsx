import { useSyncExternalStore } from 'react';
import { kinds } from '../../shared/kinds.mjs';
import { useGame } from './store';
import { filmAction, subscribeFilms } from './videos';

function Key({ cap, children, action }: { cap: string; children: string; action?: boolean }) {
  return <span data-action={action}><kbd>{cap}</kbd> {children}</span>;
}

function FilmKey({ id }: { id: string }) {
  const action = useSyncExternalStore(subscribeFilms, () => filmAction(id));
  return <Key action cap="E">{action}</Key>;
}

export function KeyBar({ full }: { full: boolean }) {
  const { locked, target, hand, dimensions, saving, issue, reason } = useGame(s => s);
  const floor = hand && kinds[hand.kind]!.surfaces.includes('floor');
  return (
    <div className="key-bar">
      {hand && (
        <div className="carry" data-invalid={!!reason || !!issue}>
          <b>{hand.kind}</b> · {Math.round(hand.size * 100)}% · {dimensions}
          {floor && ' · ' + hand.turn * 90 + '°'}
          {hand.look && ' · ' + hand.look}
          {saving ? ' · Saving…' : reason && ' · ' + reason}
          {issue && <div role="alert">{issue}</div>}
        </div>
      )}
      <div className="hint">
        <Key cap="WASD">Move</Key>
        <Key cap="Shift">Run</Key>
        <Key cap="Q">{locked ? 'Free mouse' : 'Look'}</Key>
        {!hand && !locked && !full && <Key cap="Esc">Leave</Key>}
        {hand && <Key action cap="Esc">Cancel</Key>}
        {!saving && target && (
          target.kind === 'video' ? <FilmKey id={target.id} /> :
          <Key action cap="E">{target.route?.label ?? (target.kind === 'door' ? 'Choose destination' : 'Open')}</Key>
        )}
        {!saving && target && !hand && <>
          <Key action cap="G">Lift</Key>
          {target.kind === 'door' && <Key action cap="P">Pair</Key>}
          {target.kind === 'video' && <Key action cap="P">Settings</Key>}
        </>}
        {!saving && hand && <>
          {!reason && <Key action cap="G">{issue ? 'Retry' : 'Place'}</Key>}
          <Key action cap="+/−">Size</Key>
          {hand.look && <Key action cap="C">Frame</Key>}
          {floor && <Key action cap="R">Turn</Key>}
        </>}
      </div>
    </div>
  );
}
