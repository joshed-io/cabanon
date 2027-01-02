import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from './parse.mjs';
import { project } from './src/world/schema.ts';
import { buildLayout, slide, zoneAt } from './src/world/layout.ts';
import { buildSurfaces } from './src/game/geometry.ts';
const tour = readFileSync(new URL('./worlds/tour.html', import.meta.url), 'utf8');
test('the drawn grid crosses a cut and a touch, stops at solid and keeps the taller wall', () => {
  const l = buildLayout(project(parse(tour)));
  const { cx0, cz0 } = l.hall;
  const x = cx0 * 2,
    z = cz0 * 2;
  assert.deepEqual(
    [...l.door].filter((h) => h === 3),
    [3, 3, 3],
  );
  const walk = (a, b, u, v) => {
    const end = slide(l, x + a, z + b, u, v);
    return zoneAt(l, end.x, end.z);
  };
  assert.equal(walk(5, 1, 0, -5), 1);
  assert.equal(walk(11, 1, 0, -5), 0);
  assert.equal(walk(33, 4, 3, 0), 4);
  const wall = buildSurfaces(l).find((m) => m.zone === 4 && m.kind === 'wall');
  assert.equal(wall.style, l.styles[4]);
  assert.ok(wall.positions.some((n, i, a) => i % 3 === 0 && n === x + 34 && a[i + 1] === 5.2));
  assert.deepEqual(
    l.portals.filter((p) => p.from === 0).map((p) => p.width),
    [6, 2, 8, 2],
  );
});
import { visibility } from './src/game/rooms.tsx';
import { PerspectiveCamera } from 'three';
test('the loop terminates, the sight line crosses two cuts and fog stops it', () => {
  const l = buildLayout(project(parse(tour)));
  const { zones, trace } = visibility(l);
  const projection = new PerspectiveCamera(65, 1.5, 0.01, 100).projectionMatrix;
  const eye = { x: l.hall.cx0 * 2 + 2, z: l.hall.cz0 * 2 - 7, yaw: -Math.PI / 2, pitch: 0 };
  assert.equal(trace(eye, projection, 42).deepest, 3);
  assert.ok(zones[3].windows.length);
  trace(eye, projection, 12);
  assert.equal(zones[3].windows.length, 0);
  for (let i = 0; i < 36; i++)
    assert.ok(trace({ ...eye, yaw: (i * Math.PI) / 18 }, projection, 42).deepest <= 6);
});
test('one metre inside both cut faces stays clear, the touch does not reserve floor', () => {
  for (const [a, b] of [
    ['at="2,2"', 'at="4,0.5"'],
    ['at="3,7"', 'at="5,0.5"'],
  ])
    assert.match(parse(tour.replace(a, b))[0], /opening/);
  assert.ok(!Array.isArray(parse(tour.replace('at="6,6"', 'at="0.8,4"'))));
});
