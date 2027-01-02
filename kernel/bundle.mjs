import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const root = fileURLToPath(new URL('reader', import.meta.url));

// Audit the actual output, including lazy chunks.
function boundary() {
  return {
    name: 'reader-boundary',
    generateBundle(_, bundle) {
      for (const f of Object.values(bundle))
        if (f.type === 'chunk') {
          for (const path of Object.keys(f.modules))
            if (
              path.startsWith('/') &&
              !path.startsWith(resolve(root, '..') + '/') &&
              !path.includes('node_modules')
            )
              throw Error('Distribution dependency ' + path);
          if (f.code.replaceAll('https://docs.pmnd.rs/react-three-fiber/api/', '').includes('/api/'))
            throw Error('Distribution URL in ' + f.fileName);
        }
    },
  };
}
export async function bundle(live = false, published = false) {
  const result = await build({
    root,
    configFile: false,
    publicDir: false,
    base: published ? '/_reader/' : './',
    logLevel: 'error',
    plugins: [boundary()],
    define: { __LIVE__: JSON.stringify(live), __PUBLISHED__: JSON.stringify(published) },
    oxc: { jsx: { runtime: 'automatic' } },
    build: { write: false },
  });
  return new Map(result.output.map((f) => [f.fileName, f.type === 'chunk' ? f.code : f.source]));
}
