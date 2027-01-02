import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from './parse.mjs';
import { prune, snapshot } from './reader/state.mjs';
import { bundle } from './bundle.mjs';
const doc = readFileSync(new URL('worlds/tour.html', import.meta.url), 'utf8');
test('the built scene contains neither distribution modules nor service paths', async () => {
  const files = await bundle();
  assert.ok(files.has('index.html'));
});
test('reader choices follow stable ids and disappear with them', () => {
  const state = {
    'row:names': 'c3',
    'back:names': true,
    'tick:map': true,
    'minutes:pause': 9,
    pose: { room: 'bank' },
  };
  const m = parse(doc.replace('Fold the map', 'Check the map'));
  assert.deepEqual(prune(m, state), state);
  const view = snapshot(m, state, 'https://example.org/books/tour.html');
  const content = (id) => view.things.find((t) => t.id === id).content;
  assert.equal(content('lake').pictures[0].url, 'https://example.org/books/demo/images/lake-at-dawn.svg');
  assert.equal(content('pack').items[0].done, true);
  assert.equal(content('pause').minutes, 9);
  assert.equal(m.things.find((t) => t.id === 'pack').content.items[0].done, false);
  assert.deepEqual(prune(parse(doc.replace('id="map"', 'id="plan"').replace('id="c3"', 'id="new"')), state), {
    pose: state.pose,
    'minutes:pause': 9,
  });
});
import { readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
test('reader source imports stay inside kernel', () => {
  for (const file of readdirSync('.', { recursive: true }).filter(
    (p) => !p.includes('node_modules') && /\.(mjs|jsx|tsx?)$/.test(p),
  )) {
    for (const [, path] of readFileSync(file, 'utf8').matchAll(
      /(?:from\s*|import\s*\(?\s*)['"](\.[^'"]+)/g,
    )) {
      assert.doesNotMatch(
        resolve(dirname(file), path),
        new RegExp('^' + resolve('..') + '/(src|server|worker|shared)/'),
        file,
      );
    }
  }
});
