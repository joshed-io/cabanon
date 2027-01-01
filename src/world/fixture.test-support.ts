import type { Snapshot } from './schema';

// A sparse pair of opposing rooms for aim, collision and reprojection tests.
export function fixture(): Snapshot {
  return {
    id: 'test',
    name: 'Test',
    seq: 0,
    settings: { time: 'day', yard: true, last_place: null },
    rooms: ['hall', 'yard', 'Study', 'South', 'West'].map((name, order) => ({
      id: name,
      name,
      kind: order < 2 ? name : 'room',
      style: 'study',
      floor: 1,
      order,
      width: 4,
      depth: 4,
      note: '',
    })),
    things: ['board', 'painting', 'book'].map((kind, i) => ({
      id: kind,
      title: kind,
      kind,
      content: null,
      flag: false,
      place: {
        room: i === 1 ? 'South' : 'Study',
        surface: i === 2 ? 'floor' : 'back',
        x: 1,
        y: i === 2 ? 3 : 1.55,
        turn: 0,
        size: 1,
      },
    })),
  };
}
