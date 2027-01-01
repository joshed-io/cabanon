import { corridor } from '../../shared/plan.mjs';
import type { Finishes } from './style';
import { hangWall } from '../../shared/hang.mjs';
import works from './art.json';
import { ground, painters, late, descriptions } from './exhibition';
import type { Snapshot, Content, RoomRow, Thing } from './schema';

function picture(key: string) {
  const { width, height, title, artist, date } = works[key as keyof typeof works];
  return { text: descriptions[key], url: '/museum/' + key + '.jpg', width, height, caption: [title, artist, date].join(' · ') };
}

export function museum(): Snapshot {
  const rooms: RoomRow[] = [],
    things: Thing[] = [];
  let floor = 1;
  const hall: Finishes = { wall: 'ashlar', wallColour: '#d5cbb6', floor: 'marble', floorColour: '#b8af9e',
    ceiling: 'cornice', trim: '#b29e79', light: 'bright' };
  const roomsById: Record<string, Finishes> = {
    hall, painters: hall, light: hall,
    refused: { wallColour: '#c4b8a0', ceiling: 'cornice', trim: '#978468' },
    opening: { wallColour: '#996c5b', ceiling: 'cornice', ceilingColour: '#d3c8b7', trim: '#805e46' },
    series: { wallColour: '#c6c7be', floor: 'terrazzo', floorColour: '#aba99c' },
    lilies: { wallColour: '#ecece5', floor: 'terrazzo', floorColour: '#c1c0b7', trim: '#c8c6b8' },
    after: { wallColour: '#a9aaa0', floor: 'herringbone', floorColour: '#ae875d', ceiling: 'cornice' },
  };
  for (const p of painters) roomsById[p.id] = {
    wall: 'dado', wallColour: p.wallColour, ceiling: 'cornice', ceilingColour: '#c4beae',
    floorColour: '#93785d', trim: '#806b50', light: 'warm',
  };
  function room(id: string, name: string, style: string, sound: string, width = 5, depth = 4, height = 3, kind = 'gallery') {
    rooms.push({ id, name, kind, style, finishes: roomsById[id], sound, width, depth, height, order: rooms.length, floor, note: name });
  }
  function put(
    id: string,
    kind: string,
    title: string,
    surface: string,
    x: number,
    y: number,
    content: Content | null = null,
    size = 1,
    look?: string,
    turn = 0,
  ) {
    things.push({
      id,
      kind,
      title,
      flag: false,
      content,
      look,
      place: { room: rooms.at(-1)!.id, surface, x, y, size, turn },
    });
  }
  function sign(id: string, title: string, text: string, surface = 'front', x = 2, look = 'label', link?: string) {
    const banner = look === 'banner';
    const scale = banner ? 1.85 : id === 'visit' ? .74 : 1;
    put(id, 'sign', title, surface, x, 1.55, { text, link }, scale, look);
    things.at(-1)!.textSize = banner ? 'medium' : 'small';
  }
  function decor(kind: string, x: number, y: number, turn = 0, size = 1) {
    put(kind + '-' + things.length, kind, kind, 'floor', x, y, null, size, undefined, turn);
  }
  function hang(walls: string[], look: string, size = 1.2) {
    const { id: room, width, depth, height } = rooms.at(-1)!;
    walls.forEach((line, i) => {
      const keys = line.split(' ');
      const pictures = keys.map((id) => ({ id, ...picture(id), look, size: size || undefined }));
      const { placed, unplaced } = hangWall({ width: 2 * (i ? depth : width), height: height! }, pictures, {
        ordered: !!size,
        density: size ? 'airy' : 'dense',
        seed: [34, 115, 143][i],
        gap: size ? (keys.length === 2 ? 1.35 : 0.65) : 0.05,
      });
      if (unplaced.length) throw Error('Incomplete wall in ' + room + ': ' + unplaced);
      for (const { id, x, y, size } of placed) {
        const image = picture(id);
        const caption = late.paths[id];
        put(
          id,
          'painting',
          image.caption,
          ['back', 'left', 'right'][i]!,
          x,
          y,
          { pictures: [{ ...image, caption: caption ?? image.caption }] },
          size,
          look,
        );
      }
    });
  }
  function door(id: string, to: string, surface: string, x: number, title: string) {
    put(id, 'door', title, surface, x, 1.15, { to });
  }
  function cards(keys: string[]) {
    return keys.map((key) => {
      const { title, artist } = works[key as keyof typeof works];
      return { id: key, front: title, back: artist };
    });
  }
  function pages(rows: string[][]) {
    return rows.map(([title, text], i) => ({ id: String(i), title, text: text! }));
  }
  const g = ground;
  room('hall', 'The break', 'modern', 'piano', 4, 4, 4.6, 'hall');
  sign('welcome', g.title, '# ' + g.title + '\n' + g.welcome, 'left', 6, 'banner');
  sign('visit', 'Your visit', g.visit, 'right', 2);
  sign(
    'credits',
    'Picture credits',
    g.credits,
    'back',
    4,
    'label',
    'https://github.com/joshed-io/cabanon/blob/main/public/museum/credits.md',
  );
  sign('history', '1863–1927', 'In 1863, rejected works went on view at the Salon des Refusés. Eleven years later the painters staged their own exhibition. Follow them upstairs, then visit the Water Lilies, opened to the public in 1927.', 'left', 17);
  door('up', 'down', 'left', 2, 'The painters');
  room('yard', 'Garden', 'cabin', 'birds', 5, 5, 3, 'yard');
  decor('tree', 1, 2);
  decor('tree', 8, 7);
  decor('bench', 2, 6);
  decor('hedge', 8, 3, 1, 1.6);
  for (const x of [1, 2.4, 7, 8.5]) decor('flowers', x, 4.9);
  put('garden', 'sign', 'Giverny', 'back', 3, 1.55, { text: g.garden, url: picture(g.gardenImage).url });
  room('salon', g.salon.name, 'salon', 'keys', 5, 3, 6);
  hang(g.salon.walls, 'gilt', 0);
  decor('bench', 5, 3.7);
  sign('jury', 'The jury', g.salon.text);
  sign('version', 'Look again', g.salon.caption, 'front', 8);
  room('refused', g.refused.name, 'modern', 'strings');
  hang(g.refused.walls, 'wood');
  decor('bench', 3, 4.6);
  sign('refusals', '1863', g.refused.text);
  put('manet', 'card', g.refused.artist, 'front', 8, 1.5, { text: g.refused.life, url: picture(g.refused.portrait).url });
  room('opening', g.opening.name, 'salon', 'harp');
  hang(g.opening.walls, 'oak');
  decor('bench', 7, 4.6);
  sign('leroy', 'A critic laughs', g.opening.text);
  sign('sun', 'Le Havre', g.opening.caption, 'front', 8);
  floor = 2;
  room('painters', 'The painters', 'modern', 'keys', 4, 4, 4.6, 'hall');
  door('down', 'up', 'left', 2, 'The break');
  sign('guide', '1874–1886', g.guide, 'right', 6, 'banner');
  door('up-three', 'back-two', 'right', 2, 'Light and after');
  for (const p of painters) {
    room(p.id, p.name, 'salon', p.sound);
    if (p.id === 'monet') door('to-pond', 'to-monet', 'front', 6.9, 'Water Lilies');
    hang(p.walls, p.frame, 1.16);
    sign(p.id + '-voice', p.name, p.quote, 'front', 2, 'label', p.source);
    put(p.id + '-life', 'card', p.label ?? p.name, 'front', 8.7, 1.5, { text: p.life, url: picture(p.portrait).url });
    put(p.id + '-table', p.kind, p.table, 'floor', 3, 4.4, {
      pictures: p.pictures?.map(picture),
      cards: p.riddle ? [{ id: 'painter', front: p.riddle[0]!, back: p.riddle[1]! }] : p.recall && cards(p.recall),
      pages: p.pages && pages(p.pages),
    });
  }
  floor = 3;
  room('light', 'Light and after', 'modern', 'bells', 4, 4, 4.6, 'hall');
  door('back-two', 'up-three', 'left', 2, 'The painters');
  sign('guide-three', '1886–1926', late.arrival, 'right', 6, 'banner');
  room('series', 'The series', 'modern', 'strings', 5, 7, 3.6);
  hang(late.series, 'wood', 1.23);
  sign('edge', 'One more look', late.seriesText);
  put('bridge', 'gallery', 'Waterloo Bridge · Monet', 'front', 8, 1.5, { pictures: late.bridge.map(picture) }, 1.4, 'wood');
  room('lilies', 'Water Lilies', 'modern', 'none', 7, 5, 5);
  for (const [i, key] of late.lilies.entries()) {
    const image = picture(key);
    put(
      key,
      'painting',
      image.caption,
      ['back', 'left', 'right'][i]!,
      i ? 5 : 7,
      2.3,
      { pictures: [image] },
      [5.8, 5.2, 3.5][i],
      'none',
    );
  }
  decor('bench', 4, 5.5);
  decor('bench', 10, 5.5);
  sign('quiet', 'Giverny', late.quiet, 'front', 3);
  door('to-monet', 'to-pond', 'front', 11, 'Monet');
  room('after', 'After Impressionism', 'modern', 'flute');
  hang(late.after, 'wood', 1.36);
  sign('dots', '1886', late.dots);
  sign('directions', 'Beyond the dot', late.directions, 'front', 8);
  room('reading', 'The reading room', 'library', 'keys', 5, 4);
  put('shelf', 'bookshelf', 'Books', 'back', 1.5, 1.2);
  put('window', 'window', 'Window', 'back', 8.5, 1.5);
  decor('lamp', 8.7, 2);
  decor('rug', 5, 4.5, 0, 1.4);
  put('questions', 'flashcards', 'Before you go', 'floor', 3, 4.5, {
    cards: late.questions.map(([front, back], i) => ({ id: String(i), front: front!, back: back! })),
  });
  put('recall', 'flashcards', 'Name the painter', 'floor', 7, 4.5, { cards: cards(late.recall) });
  put('shows', 'book', 'Eight exhibitions', 'floor', 5, 6.6, { pages: pages(late.shows) });
  put('visit-list', 'list', 'Paris and beyond', 'left', 4, 1.5, {
    items: late.visits.map(([text, detail], i) => ({ id: String(i), text: text!, detail })),
  });
  put('memory', 'slate', late.goodbye, 'back', 5, 1.5, { text: '' });
  const plan = corridor(rooms);
  for(const t of things) {
    const h=plan.rooms.find(r=>r.kind==='hall' && r.id===t.place.room);
    if(h && t.place.surface==='right') t.place.x+=2*(h.depth-4);
  }
  return { id: 'demo', name: g.title, ...plan, things, seq: 0, settings: { time: 'day', yard: true, last_place: null } };
}
