import { test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { imageSize } from 'image-size';
import { nearest, spaces, wallBoxes } from '../../shared/space.mjs';
import { museum } from './museum';
import works from './art.json';

test('every museum piece fits, and all doors have a way back', () => {
  const { rooms, things, openings } = museum();
  expect(new Set(things.map((t) => t.id)).size).toBe(things.length);
  for (const room of spaces(rooms,openings).values()) {
    const boxes = wallBoxes(room, things);
    for (const t of things.filter((t) => t.place.room === room.id)) {
      expect(nearest(room, things, t.kind, t.place, t.id, boxes, boxes.get(t.id), t.content, t.look), t.id).toMatchObject({
        x: t.place.x,
        y: t.place.y,
      });
      if (t.kind === 'door') expect(things.find((d) => d.id === t.content?.to)?.content?.to).toBe(t.id);
    }
  }
});

test('each catalogue entry has the credited JPEG at its recorded dimensions', () => {
  const credits = readFileSync('public/museum/credits.md', 'utf8');
  let bytes = 0;
  for (const [id, { width, height }] of Object.entries(works)) {
    const data = readFileSync('public/museum/' + id + '.jpg');
    expect(imageSize(data)).toMatchObject({ width, height, type: 'jpg' });
    expect(credits).toContain('(' + id + '.jpg)');
    bytes += data.length;
  }
  expect(bytes).toBeLessThan(12_000_000);
});

test('three floors use the entire collection, with 20 Salon paintings and eye-level rows elsewhere', () => {
  const { rooms, things } = museum();
  expect(rooms.filter((r) => r.kind === 'hall').map((r) => r.floor)).toEqual([1, 2, 3]);
  const paintings = things.filter((t) => t.kind === 'painting');
  expect(paintings).toHaveLength(90);
  expect(paintings.filter((t) => t.place.room === 'salon')).toHaveLength(20);
  expect(paintings.filter((t) => !['salon', 'lilies'].includes(t.place.room)).every((t) => t.place.y === 1.5)).toBe(true);
  const pictures = things.flatMap((t) => [t.content?.url, ...(t.content?.pictures ?? []).map((p) => p.url)]);
  expect(new Set(pictures.filter(Boolean))).toEqual(new Set(Object.keys(works).map((key) => '/museum/' + key + '.jpg')));
});
