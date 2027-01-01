import { expect, test } from 'vitest';
import { plaque } from './plaque';

const measure = (s: string) => Array.from(s).length * 12;

test('one line fits the title, even on a mural, and truncates on narrow frames', () => {
  const small = plaque('Water\n Lilies', .5, .2, measure);
  expect(small.text).toBe('Water Lilies');
  expect(small).toEqual(plaque('Water Lilies', 7, 2, measure));
  expect(plaque('Water Lilies', .105, .2, measure).text).toBe('Water…');
  expect(plaque('A'.repeat(100), 7, 2, measure).width).toBeLessThanOrEqual(.42);
});

test('the entire plate stays between the frame and the next footprint', () => {
  for (const width of [.012, .075, .2, 1, 7]) {
    for (const clearance of [.0075, .03, .05, .06, 1]) {
      const p = plaque('A long title '.repeat(5), width, clearance, measure);
      expect(p.width).toBeLessThanOrEqual(width);
      expect(p.gap).toBeGreaterThan(0);
      expect(p.height).toBeGreaterThan(0);
      expect(p.gap + p.height).toBeLessThan(clearance);
    }
  }
});
