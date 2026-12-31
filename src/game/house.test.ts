import { expect, test } from 'vitest';
import { fixture } from '../world/fixture.test-support';
import { buildLayout, cellCentre } from '../world/layout';
import { project } from '../world/schema';
import { buildOutside } from './house';

test('yard ground covers every outdoor cell once and stops at the house', () => {
  const layout = buildLayout(project(fixture()));
  const { positions } = buildOutside(layout)!.ground;
  const coverage = new Uint8Array(layout.cols * layout.rows);
  // Each ground quad is an axis-aligned rectangle in the XZ plane.
  for (let i = 0; i < positions.length; i += 12) {
    const xs = [0, 3, 6, 9].map(k => positions[i + k]!);
    const zs = [0, 3, 6, 9].map(k => positions[i + k + 2]!);
    for (let z = 0; z < layout.rows; z++) {
      if (cellCentre(z) < Math.min(...zs) || cellCentre(z) > Math.max(...zs)) continue;
      for (let x = 0; x < layout.cols; x++) {
        if (cellCentre(x) >= Math.min(...xs) && cellCentre(x) <= Math.max(...xs))
          coverage[z * layout.cols + x]!++;
      }
    }
  }
  expect(coverage).toEqual(layout.yard!.ground.map(kind => kind ? 1 : 0));
});
