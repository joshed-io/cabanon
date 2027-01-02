import { appendFileSync, copyFileSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '../kernel/bundle.mjs';
import { parse } from '../kernel/parse.mjs';
import { geometry } from '../kernel/plan.mjs';
import { media } from '../kernel/serve.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const out = join(root, '.site/dist');
const worlds = [], errors = [];
for (const entry of readdirSync(root, { withFileTypes: true })) {
  const name = entry.name;
  if (!entry.isDirectory() || name.startsWith('.')) continue;
  try {
    if (!/^[a-z0-9-]+$/.test(name)) throw Error('Use lowercase letters, digits and hyphens');
    const local = join(root, name, 'world.html');
    const file = realpathSync(local);
    if (file !== local && file !== join(root, '../kernel/worlds', name + '.html'))
      throw Error('Keep world.html inside its world folder');
    const html = readFileSync(file, 'utf8');
    const model = parse(html);
    if (Array.isArray(model)) throw Error(model.join('\n'));
    for (const warning of geometry(model.rooms).warnings) console.warn(name, warning);
    worlds.push({ name, html, title: model.name, files: media(file, model) });
    console.log(name, model.rooms.length, 'rooms', model.things.length, 'pieces');
  } catch (e) {
    errors.push(name + '/world.html\n' + e.message);
  }
}
if (!worlds.length && !errors.length) errors.push('No worlds found');
if (errors.length) {
  const report = errors.join('\n\n').replace(/^/gm, '    ');
  console.error(report);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, '## World checks failed\n\n' + report + '\n');
  process.exitCode = 1;
} else {
  const reader = await bundle(true, true);
  rmSync(out, { recursive: true, force: true });
  let bytes = 0;
  function put(path, data) {
    const dest = join(out, path);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, data);
    bytes += Buffer.byteLength(data);
  }
  for (const [path, data] of reader)
    if (path !== 'index.html') put('_reader/' + path, data);
  console.log('Shared reader bytes', bytes);
  const sounds = join(root, '../public/sounds');
  for (const path of readdirSync(sounds))
    if (path.endsWith('.mp3') || path === 'README.md')
      put('_reader/sounds/' + path, readFileSync(join(sounds, path)));
  const links = [];
  for (const { name, title, html, files } of worlds) {
    put(name + '/index.html', reader.get('index.html'));
    put(name + '/world.html', html);
    for (const [key, file] of files)
      put(name + '/' + key.slice('document/'.length), readFileSync(file));
    const label = title.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
    links.push(`<li><a href="/${name}/">${label}</a> <a href="/${name}/world.html">Read document</a></li>`);
  }
  put('index.html', `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cabanon worlds</title>
<style>
body{max-width:38rem;margin:10vh auto;padding:0 6%;background:#faf8f1;color:#203d35;font:1.2rem Georgia,serif}
h1{font-weight:normal}ul{padding:0}li{display:flex;justify-content:space-between;align-items:baseline;gap:1em;border-top:1px solid #cbcabe;padding:1.2em 0;overflow-wrap:anywhere}
a{color:inherit;text-underline-offset:.2em}a+a{font: .85rem system-ui;white-space:nowrap;color:#526357}a:hover{color:#943d20}
</style>
<main><h1>Cabanon worlds</h1><p>Choose a title to walk inside.</p><ul>${links.join('\n')}</ul></main></html>`);
  for (const path of ['_headers', '_redirects']) copyFileSync(join(root, path), join(out, path));
  console.log('Static assets bytes', bytes);
}
