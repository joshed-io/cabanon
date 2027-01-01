import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const root = fileURLToPath(new URL('reader', import.meta.url));

// Adapt the hosted scene only in the reader bundle. Fail on source drift
// instead of silently putting a writer back into a read-only world.
export function seams() {
  return {
    name: 'document-scene',
    enforce: 'pre',
    resolveId(source, from) {
      if (!from?.includes('/src/')) return;
      if (
        ['./Carry', './BuildPanel', './RoomSound', './KeyBar', '../ui/PieceDialog', './actions'].includes(source)
      )
        return resolve(root, 'controls.jsx');
    },
    transform(input, id) {
      if (!id.includes('/src/') || id.includes('/node_modules/')) return;
      let code = input;
      function cut(pattern, value = '') {
        const next = code.replace(pattern, value);
        if (next === code) throw Error('Reader seam changed in ' + id + ' ' + pattern);
        code = next;
      }
      if (id.endsWith('/world/schema.ts')) {
        cut(/import type \{ SavedState .*?;\n/);
        cut(/return p.picture \?.*? : p.url;/, 'return p.url;');
      }
      if (id.endsWith('/game/audio.ts')) {
        cut(/import \{ call \} .*?;\n/);
        cut(/const path = .*?;\n/);
        cut(
          /const url = Object.hasOwn\(sounds, id\)[^;]+;/,
          "if (!Object.hasOwn(sounds,id)) return; const url = './sounds/' + soundFile(id) + '.mp3';",
        );
        cut("fetch('/sounds/", "fetch('./sounds/");
        cut(/if \(id\) void call[\s\S]*?function update/, 'function update');
        cut(
          /const pending = useRef[\s\S]*?return \{ prefs, error, change \};/,
          'return {prefs,error,change:set};',
        );
      }
      if (id.endsWith('/game/Overlay.tsx')) {
        cut(
          /\{!carrying && \([\s\S]*?Build <kbd>B<\/kbd>[\s\S]*?\)\}/,
          '<button onClick={() => window.dispatchEvent(new Event("reader-clear"))}>Clear reading data</button>',
        );
        cut(/<button onClick=\{onExit\}[\s\S]*?<\/button>/);
      }
      if (code !== input) return { code, map: null };
    },
    generateBundle(_, bundle) {
      for (const f of Object.values(bundle))
        if (f.type === 'chunk') {
          for (const path of Object.keys(f.modules))
            if (/\/(?:server|worker|src\/account)\//.test(path) && !path.includes('node_modules'))
              throw Error('Distribution dependency ' + path);
          if (f.code.replaceAll('https://docs.pmnd.rs/react-three-fiber/api/', '').includes('/api/'))
            throw Error('Distribution URL in ' + f.fileName);
        }
    },
  };
}
export async function bundle(live = false) {
  const result = await build({
    root,
    configFile: false,
    publicDir: false,
    base: './',
    logLevel: 'error',
    plugins: [seams()],
    define: { __LIVE__: JSON.stringify(live) },
    oxc: { jsx: { runtime: 'automatic' } },
    build: { write: false },
  });
  return new Map(result.output.map((f) => [f.fileName, f.type === 'chunk' ? f.code : f.source]));
}
