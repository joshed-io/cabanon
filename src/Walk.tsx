import { useEffect, useMemo, useState } from 'react';
import { operation, explain } from './account/api';
import { startFrom, useSaving } from './account/resume';
import { Game, isPixelMode } from './game/Game';
import { loadSettings } from './settings';
import type { Source } from './source/types';
import { hallPlace, type Place, project, type Snapshot } from './world/schema';
import { useGame } from './game/store';
import { libraryWorld, sampleWorld, sampleEdit } from './world/samples';
import { follow, snapshot } from './world/live';

export default function Walk({ id, sample }: { id?: string; sample?: string }) {
  const [data, set] = useState<Snapshot | undefined>(() => (sample ? sampleWorld(sample) : undefined));
  // Keep local edits in each example set for the visit.
  const mode = useGame(s => s.library);
  const [library, setLibrary] = useState(() => sample === 'library'
    ? {typical:data!, empty:libraryWorld('empty'), full:libraryWorld('full')} : null);
  const [error, fail] = useState('');
  const source = useMemo<Source>(
    () => ({
      id: id ?? sample!,
      async imageBlob(path) {
        const r = await fetch(path);
        if (!r.ok) throw Error('Image unavailable');
        return r.blob();
      },
      async write(name, args) {
        if (!id) {
          if (sample === 'library') setLibrary(s => s && {...s, [mode]:sampleEdit(s[mode],name,args)});
          else set((s) => sampleEdit(s!, name, args));
          return;
        }
        await operation(id, name, args);
        window.dispatchEvent(new Event('edited'));
      },
    }),
    [id, sample, mode],
  );
  useEffect(() => {
    if (!id) return;
    let alive = true,
      busy = false,
      pending = false,
      current: Snapshot | undefined;
    async function tick() {
      if (!alive || document.hidden) return;
      if (busy) {
        pending = true;
        return;
      }
      busy = true;
      try {
        current = current ? await follow(current) : await snapshot(id!);
        if (alive) {
          set(current);
          fail('');
        }
      } catch (e) {
        if (alive) fail(explain(e));
      } finally {
        busy = false;
        if (pending) {
          pending = false;
          void tick();
        }
      }
    }
    const timer = setInterval(tick, 2000);
    window.addEventListener('edited', tick);
    document.addEventListener('visibilitychange', tick);
    void tick();
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener('edited', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [id]);
  if (!data)
    return (
      <main className="start">
        {error || 'Opening the world…'}
        <a href="/">Worlds</a>
      </main>
    );
  return <ActiveFloor data={library?.[mode] ?? data} id={id} source={source} error={error} />;
}

function ActiveFloor({ data, id, source, error }: { data: Snapshot; id?: string; source: Source; error: string }) {
  const cache = useMemo(() => new WeakMap(), []);
  const saved = data.settings.last_place;
  // A floor may be deleted and recreated between polls. Follow the landing id.
  const [trip, travel] = useState(() => {
    const room = data.rooms.find(r => r.id === saved?.room && (r.floor ?? 1) === (saved?.floor ?? 1));
    const hall = data.rooms.find(r => r.kind === 'hall' && (r.floor ?? 1) === (room?.floor ?? 1));
    return { landing: hall?.id ?? 'hall', room: room?.id ?? 'hall' };
  });
  const landing = data.rooms.find(r => r.id === trip.landing);
  useEffect(() => {
    if (!landing) travel({ landing: 'hall', room: 'hall' });
  }, [landing]);
  const floor = landing?.floor ?? 1;
  const world = useMemo(() => project(data, cache, floor), [data, cache, floor]);
  const wireSource=useMemo<Source>(() => {
    if(!id || landing?.x!==undefined || !landing) return source;
    const extension=2*(world.hall.depth-landing.depth);
    return {...source,write(name,args){
      const p=(args as {place?:Place}).place;
      return source.write(name,p?.room===landing.id ? {...args,place:hallPlace(p,extension,true)}:args);
    }};
  },[source,id,landing,world.hall.depth]);
  const params = new URLSearchParams(location.search);
  const asked = params.get('pixels');
  const pixels = data.settings.pixels || loadSettings().pixels;
  const save = useSaving(id ?? null, world, pixels, saved);
  return (
    <>
      <Game
        savedWorldId={id}
        source={wireSource}
        world={world}
        pixels={isPixelMode(asked) ? asked : pixels}
        start={source.id === 'library' ? layout => ({...layout.plans[0]!.entry,pitch:0}) : startFrom(saved)}
        destination={landing ? trip.room : 'hall'}
        travel={travel}
        steady={params.has('steady')}
        onExit={() => {
          save();
          location.assign('/');
        }}
      />
      {error && (
        <div className="toast" role="alert">
          {error} · Retrying…
        </div>
      )}
    </>
  );
}
