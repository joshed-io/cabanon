import { expect, it } from 'vitest';
import { finishes } from '../../shared/kinds.mjs';
import { resolveStyle, STYLES } from '../world/style';
import { plateBody, plateFront } from './plates';

it('gives every preset a plate without changing its surface textures on override', () => {
  for (const base of STYLES) {
    const original = resolveStyle(base, 'cabin');
    expect(finishes.plate).toContain(original.plate);
    for (const plate of finishes.plate) {
      expect(resolveStyle({ base, plate }, 'cabin')).toEqual({ ...original, plate });
    }
  }
});

it('keeps the letters in front of the backing and recesses paper inside the lip', () => {
  for (const plate of finishes.plate) {
    const style = resolveStyle({ plate }, 'gallery');
    const body = plateBody(style, 1.2, .24);
    body.computeBoundingBox();
    expect(body.boundingBox!.max.z > plateFront(style)).toBe(plate === 'card');
    const positions = body.getAttribute('position');
    expect(positions.getZ(positions.count - 1)).toBeCloseTo(plateFront(style) - .001, 5);
    body.dispose();
  }
});
