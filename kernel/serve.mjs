import { createServer } from 'node:http';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from './bundle.mjs';
import { parse } from './parse.mjs';
const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
};
export function media(file, model) {
  const map = new Map();
  const dir = realpathSync(dirname(file));
  const errors = [];
  const roots = [dir + '/'];
  const examples = fileURLToPath(new URL('worlds', import.meta.url));
  if ([dir, dirname(realpathSync(file))].includes(examples))
    roots.push(publicDir + 'museum/', publicDir + 'demo/');
  for (const { content: c } of model.things) {
    for (const p of [c, ...(c?.pictures ?? [])]) {
      if (!p?.url || p.url.startsWith('https:')) continue;
      const key = p.url.replace(/^\.\//, '');
      try {
        const path = realpathSync(join(dir, key));
        if (
          !roots.some((r) => path.startsWith(r)) ||
          !/^(image|video)\//.test(types[extname(key).toLowerCase()])
        )
          throw Error('Use a local picture or video: ' + key);
        map.set('document/' + key, path);
      } catch (e) {
        errors.push(e.message);
      }
    }
  }
  if (errors.length) throw Error([...new Set(errors)].join('\n'));
  return map;
}
export async function run(file, out, live, port = Number(process.env.PORT ?? 4173)) {
  const built = await bundle(live);
  const sounds = join(publicDir, 'sounds');
  for (const name of readdirSync(sounds))
    if (name.endsWith('.mp3') || name === 'README.md')
      built.set('sounds/' + name, readFileSync(join(sounds, name)));
  let source, files;
  function refresh() {
    const html = readFileSync(file, 'utf8');
    if (html === source) return;
    const m = parse(html);
    if (Array.isArray(m)) throw Error(m[0] + (m.length > 1 ? ' (+' + (m.length - 1) + ' more)' : ''));
    files = media(file, m);
    source = html;
    built.set('document/world.txt', source);
  }
  refresh();
  if (!live) {
    if (!out) throw Error('Specify a new output folder');
    mkdirSync(out);
    for (const name of [...built.keys(), ...files.keys()]) {
      const to = join(out, name);
      mkdirSync(dirname(to), { recursive: true });
      if (files.has(name)) copyFileSync(files.get(name), to);
      else writeFileSync(to, built.get(name));
    }
    return;
  }

  const path = resolve(file);
  const folder = basename(dirname(path));
  const name = basename(path) === 'world.html' && folder ? folder : basename(path);
  const prefix = '/' + encodeURIComponent(name) + '/';
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.headers.host !== '127.0.0.1:' + server.address().port) {
      res.writeHead(403);
      res.end();
      return;
    }
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/') {
      res.writeHead(302, { Location: prefix + url.search });
      res.end();
      return;
    }
    if (!url.pathname.startsWith(prefix)) {
      res.writeHead(404);
      res.end();
      return;
    }
    const name = url.pathname.slice(prefix.length) || 'index.html';
    try {
      if (name === 'document/world.txt') refresh();
      const data = built.get(name) ?? (files.has(name) ? readFileSync(files.get(name)) : null);
      if (data == null) {
        res.writeHead(404);
        res.end();
        return;
      }
      res.setHeader('Content-Type', types[extname(name).toLowerCase()] ?? 'application/octet-stream');
      res.end(data);
    } catch (e) {
      res.writeHead(422, { 'Content-Type': 'text/plain' });
      res.end(e.message);
    }
  });
  await new Promise((ok, fail) => server.once('error', fail).listen(port, '127.0.0.1', ok));
  console.log('http://127.0.0.1:' + server.address().port + prefix);
  return server;
}
