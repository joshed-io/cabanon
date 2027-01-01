import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { vocabulary } from './vocabulary.mjs';
test('format lists the shared catalogue', () =>
  assert.ok(readFileSync(new URL('FORMAT.md', import.meta.url), 'utf8').endsWith(vocabulary() + '\n')));
import { parse, fix } from './parse.mjs';
import { geometry } from './plan.mjs';
const tour = readFileSync(new URL('worlds/tour.html', import.meta.url), 'utf8');
test('automatic places are stable and only insert at', () => {
  const fixed = fix(tour);
  assert.deepEqual(parse(fixed), parse(tour));
  assert.equal(fix(fixed), fixed);
  assert.equal(fixed.replace(/ at="[^"]+"/g, ''), tour.replace(/ at="[^"]+"/g, ''));
  assert.equal(geometry(parse(tour).rooms).print.match(/\+/g).length, 4);
});
test('invalid plans and unsafe markup', () => {
  for (const [a, b, re] of [
    ['6,0', '4,0', /overlaps/],
    ['0,0', '-1,0', /no facing/],
    ['2,1.5', '5,1.5', /opening/],
    ['wall="back" look', 'wall="right" at="5,1.5" look', /opening/],
    ['alt=', 'onload=', /remove/],
    ['<h1>', '<script></script><h1>', /script/],
    ['demo/images', '..', /relative/],
    ['kind="list"', 'kind="bogus"', /pack unknown kind/],
    ['id="map"', 'id="lake"', /unique/],
  ])
    assert.match(parse(tour.replace(a, b))[0], re);
});
import { write } from './write.mjs';
import { kinds } from '../shared/kinds.mjs';
for (const name of ['tour', 'museum', 'library'])
  test(name + ' round trip', () => {
    const m = parse(readFileSync(new URL('worlds/' + name + '.html', import.meta.url), 'utf8'));
    assert.ok(!Array.isArray(m), String(m));
    assert.deepEqual(parse(write(m)), m);
    if (name === 'museum') assert.equal(m.things.filter((t) => t.kind === 'painting').length, 90);
    if (name === 'library') assert.deepEqual(m.things.map((t) => t.kind).sort(), Object.keys(kinds).sort());
  });
