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
  assert.equal(geometry(parse(tour).rooms).print.match(/\+/g).length, 7);
});
test('invalid plans and unsafe markup', () => {
  for (const [a, b, re] of [
    ['12,-12', '8,-12', /overlaps/],
    ['0,-12', '0,-14', /no facing/],
    ['11,1.5', '5,1.5', /opening/],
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
import { kinds } from './shared/kinds.mjs';
for (const name of ['tour', 'museum', 'library'])
  test(name + ' round trip', () => {
    const m = parse(readFileSync(new URL('worlds/' + name + '.html', import.meta.url), 'utf8'));
    assert.ok(!Array.isArray(m), String(m));
    assert.deepEqual(parse(write(m)), m);
    if (name === 'museum') assert.equal(m.things.filter((t) => t.kind === 'painting').length, 90);
    if (name === 'library') assert.deepEqual(m.things.map((t) => t.kind).sort(), Object.keys(kinds).sort());
  });
test('metres, wall gaps and all diagnostics in source order', () => {
  const bad = tour
    .replace('width="6"', 'width="5"')
    .replace('kind="timer"', 'kind="unknown"')
    .replace('width="8" depth="8"', 'width="9" depth="8"');
  const errors = parse(bad);
  assert.equal(errors.length, 3);
  assert.match(errors[0], /#wide width 5 must be a multiple of 2 m/);
  assert.match(errors[1], /#pause unknown kind/);
  assert.match(errors[2], /#glass width 9 must be a multiple of 2 m/);
  for (const [a, b, re] of [
    ['2.274', '-1', /width/],
    ['at="2" width', 'at="3" width', /multiple/],
    ['34,0', '35,0', /multiple/],
    ['at="34,0"', '', /needs at/],
    ['at="34,0"', 'at="-10,0"', /east/],
    ['wall="right" at="30,1.15"', 'wall="back" at="3,1.15"', /no space/],
    ['width="2.274"', 'scale="2"', /remove scale/],
    ['wall="left" at="11', 'wall="end" at="11', /use wall/],
  ])
    assert.match(parse(tour.replace(a, b))[0], re);
});
import { lines } from './prose.mjs';
test('inline formatting, literal stars, prose and tick lists', () => {
  const m = parse(tour.replace('Start at dawn', '*Stars*'));
  const c = m.things[0].content;
  const runs = lines(c.text).flatMap((r) => r.runs);
  assert.ok(runs.some((r) => r.bold && r.text === 'glass roof'));
  assert.ok(runs.some((r) => r.italic && r.text === 'north bank'));
  assert.ok(runs[0].text.includes('*Stars*'));
  assert.deepEqual(parse(write(m)), m);
  for (const [a, b] of [
    ['<em>', '<em style="x">'],
    ['<li>', '<li data-done>'],
    ['https://', 'javascript:'],
    ['<strong>glass roof</strong>', '<code>glass roof</code>'],
  ])
    assert.match(parse(tour.replace(a, b))[0], /#welcome/);
});
test('placement and opening failures remain independent across floors', () => {
  const bad = tour
    .replace('at="11,1.5"', 'at="4,1.5"')
    .replace('id="second" wall="right"', 'id="second" wall="back"')
    .replace('id="sun"', 'id="sun" at="80,1"');
  assert.deepEqual(
    parse(bad).map((s) => s.split(' ')[0]),
    ['#welcome', '#second', '#sun'],
  );
});

const shore = `<w-world><h1>Shore</h1><w-floor n="1">
  <w-room id="keeper" kind="hall"><h2>Hall</h2>
    <w-piece id="exit" kind="door" wall="back"></w-piece>
    <w-piece id="desk" kind="table"></w-piece>
    <w-piece id="mat" kind="rug"></w-piece>
    <w-piece id="log" kind="book"></w-piece>
  </w-room>
  <w-room id="shore" kind="yard"><h2>Rocky shore</h2></w-room>
</w-floor></w-world>`;

test('the porch connects the yard to the hall without a door piece', () => {
  assert.match(geometry(parse(shore).rooms).print, /yard #shore .8 × 8 m.*porch to #keeper/);
  for (const wall of ['front', 'left', 'right', 'back']) {
    const door = `<w-piece id="in" kind="door" wall="${wall}"></w-piece>`;
    assert.match(parse(shore.replace('<h2>Rocky shore</h2>', '$&' + door))[0], /#in doors go indoors.*porch/);
  }
});
test('fix writes clean centimetres without rounding into a neighbour or lifting a door', () => {
  const fixed = fix(shore);
  const overlap = parse(fixed.replace('4,2.9', '4,4'));
  assert.equal(overlap[0], '#mat overlaps #desk; nearest free spot is 4,2.9');
  assert.match(fixed, /kind="rug" at="4,2.9"/);
  assert.match(fixed, /kind="book" at="4,4.8"/);
  assert.doesNotMatch(fixed, /\d\.\d{3}/);
  const tight = fix(shore.replace('kind="table"', 'kind="table" width="1.61"')
    .replace('kind="door"', 'kind="door" width="1"'));
  assert.equal(fix(tight), tight);
  assert.match(tight, /kind="rug" at="4,2.89"/);
});
