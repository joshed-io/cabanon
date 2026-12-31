import { expect, test } from 'vitest';
import { BoxGeometry, Group, Mesh, Raycaster, Vector3 } from 'three';
import { bake } from '../../game/bake';
import { pick } from '../../game/aim';
import { trim } from '../../../shared/space.mjs';
import { moulding } from './moulding';

test('mouldings stay inside the planned trim and keep their colour through the room bake', () => {
  const root = new Group(), lit = new Mesh(), unlit = new Mesh();
  const part = new Mesh();
  part.userData = { bake: 'lit', colour: '#ffffff' };
  root.add(part);
  for (const desk of [false, true]) {
    const scale = desk ? .25 : 1;
    for (const look of ['wood','oak','gilt','black','white']) {
      const {geometry, front} = moulding(look, desk, .3, .2, scale);
      part.geometry = geometry;
      bake(root, lit, unlit);
      const bounds = lit.geometry.boundingBox!;
      const extra = (desk && look === 'wood' ? .2 : trim(look)) * scale;
      expect(bounds.max.x * 2).toBeCloseTo(.3 + extra, 6);
      expect(bounds.max.y * 2).toBeCloseTo(.2 + extra, 6);
      expect(bounds.max.z).toBeCloseTo(front * scale, 6);
      expect(lit.geometry.attributes.color!.array).toEqual(geometry.attributes.color!.array);
      const baked = lit.geometry;
      bake(root, lit, unlit);
      expect(lit.geometry).toBe(baked);
    }
  }
});

test('a ray hits the gilt rail and the next piece in the same room mesh independently', () => {
  const root = new Group(), lit = new Mesh(), unlit = new Mesh();
  const frame = new Mesh(moulding('gilt', false, 1, 1, 1).geometry);
  const next = new Mesh(new BoxGeometry(.2, .2, .2));
  next.position.x = 1;
  frame.userData = { bake: 'lit', colour: '#ffffff', widgetId: 'painting' };
  next.userData = { bake: 'lit', colour: '#ffffff', widgetId: 'next' };
  root.add(frame, next);
  bake(root, lit, unlit);
  const hit = (x: number) => pick(new Raycaster(new Vector3(x,0,1), new Vector3(0,0,-1)), lit, []);
  expect(hit(.55)).toBe('painting');
  expect(hit(1)).toBe('next');
});
