import { isSunset, sunsetResponse } from '../server/sunset.mjs';
import { createApi } from '../server/api.mjs';
import { createStore, d1 } from '../server/store.mjs';

let api;
let apiFor;

import { maintain } from '../server/files.mjs';

function bucket(r2) {
  return {
    get: (key, range) => r2.get(key, range ? { range } : undefined),
    delete: key => r2.delete(key),
    async put(key, body, size) {
      if (!(body instanceof ReadableStream)) return r2.put(key, body);
      const { readable, writable } = new FixedLengthStream(size);
      await Promise.all([body.pipeTo(writable), r2.put(key, readable)]);
    },
  };
}

export default {
  async scheduled(event, env) {
    await maintain(d1(env.DB), bucket(env.FILES));
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/mcp' || url.pathname.startsWith('/api/')) {
      if (!api || apiFor !== env) {
        apiFor = env;
        const files = bucket(env.FILES);
        if (env.DB) ctx.waitUntil(maintain(d1(env.DB), files));
        api = createApi({
          files,
          async send(url, init) {
            const response = await fetch(url, { ...init, redirect: 'manual' });
            await response.body?.cancel();
          },
          store: env.DB ? createStore(d1(env.DB)) : null,
        });
      }
      return api(request, {
        waitUntil: (promise) => ctx.waitUntil(promise),
        address: request.headers.get('cf-connecting-ip') ?? 'unknown',
      });
    }
    if (isSunset(url.pathname) && ['GET', 'HEAD'].includes(request.method)) {
      // Read the complete asset even if the binding starts honouring Range.
      const asset = await env.ASSETS.fetch(new Request(request.url));
      if (asset.status !== 200) return asset;
      return sunsetResponse(url.pathname, new Uint8Array(await asset.arrayBuffer()),
        request.headers.get('range'), request.method === 'HEAD');
    }
    return env.ASSETS.fetch(request);
  },
};
