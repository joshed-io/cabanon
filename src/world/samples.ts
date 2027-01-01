import { corridor } from '../../shared/plan.mjs';
import { museum } from './museum';
import { doorLooks, framed, frameLooks, signLooks, kinds, styles, type Shape } from '../../shared/kinds.mjs';
import type { Snapshot, Content, RoomRow, Thing, Entry } from './schema';

function sunset() {
  const video = typeof document === 'undefined' ? null : document.createElement('video');
  if (video && !video.canPlayType('video/webm; codecs="vp9, opus"') &&
      video.canPlayType('video/mp4; codecs="avc1.42C00C, mp4a.40.2"')) return '/demo/sunset.mp4';
  return '/demo/sunset.webm';
}

const examples: Record<Shape, Content> = {
  video: {url:sunset(), mode:'loop', caption:'Sun over the water'},
  door: {},
  duration: {minutes: 12},
  words: { text: 'Take a moment. What can wait until tomorrow?' },
  list: {
    items: [
      { id: 'one', text: 'Sketch the ridge', detail: '2027-01-03' },
      { id: 'two', text: 'Pack a picnic', done: true, detail: '2027-01-04' },
    ],
  },
  pictures: {
    pictures: ['lake-at-dawn', 'pine-ridge', 'orchard'].map((name) => ({
      url: '/demo/images/' + name + '.svg',
      caption: name.replaceAll('-', ' '),
    })),
  },
  pages: { pages: [{ id: 'a', title: 'At dawn', text: 'A heron takes flight across the lake.' }] },
  question: {
    cards: [{ id: 'a', front: 'The lake', back: 'Le lac' }],
  },
};
function exhibit(shape: Shape, kind: string, full: boolean): Content {
  const count = full ? 12 : 2;
  const rows = Array.from({ length: count }, (_, i) => {
    return {
      id: String(i),
      text: ['Sketch the ridge', 'Pack a picnic', 'Find a trail', 'Check the map', 'Fill the bottles', 'Take a photo'][i % 6]!,
      detail: 'Follow the path by the lake, then turn left at the bridge.',
      ...((kind === 'board' && i === 1) ? { done: true } : {}),
    };
  });
  if (kind === 'card') {
    const recipe = `**20 minutes · serves two**

## Ingredients
- 120 g flour
- 1 tsp baking powder
- 1 egg
- 150 ml milk
- 1 tbsp melted butter
- Fresh berries and maple syrup

## Method
1. Mix the flour and baking powder.
2. Whisk the egg with the milk and butter.
3. Stir together and ladle into a warm pan.
4. Flip when bubbles appear. Serve with berries and syrup.`;
    return {
      text: full ? recipe.replaceAll('berries', 'walnuts').replaceAll('maple syrup', 'honey') + '\n\n' + rows.map(r => '## Variation ' + r.id + '\nTry a pinch of cinnamon and finish with sliced autumn fruit.').join('\n\n') : recipe,
      url: '/demo/images/' + (full ? 'walnuts' : 'berries') + '.jpg',
      link: 'https://commons.wikimedia.org/wiki/Category:Pancakes',
    };
  }
  if (kind === 'flashcards') return {cards:rows.map(r=>({id:r.id, front:r.text, back:r.detail}))};
  if (shape === 'list') return { items: rows };
  const sample = examples[shape];
  if (!full) return sample;
  switch (shape) {
    case 'words':
      return { text: rows.map((r) => '- ' + r.text + ' · ' + r.detail).join('\n') };
    case 'pages':
      return { pages: rows.map((r) => ({ id: r.id, title: r.text, text: r.detail })) };
    case 'pictures':
      return { pictures: rows.map((r, i) => ({ ...sample.pictures![i % 3], caption: r.text })) };
    default:
      return sample;
  }
}
export type LibraryState = 'typical' | 'full' | 'empty';

export function libraryWorld(state: LibraryState = 'typical'): Snapshot {
  const rooms = [
    { id:'hall', name:'Hall', kind:'hall', floor:1 },
    { id:'showroom', name:'Showroom', kind:'gallery', floor:1 },
    { id:'landing', name:'Floor 2', kind:'hall', floor:2 },
  ].map((room, order) => ({
    ...room, order, style:'gallery', note:'', width:4, depth:4,
    ...(room.id === 'showroom' ? {width:9, depth:8, height:4} : {}),
  }));
  const things: Thing[] = [];
  function title(kind: string) {
    if (!kinds[kind]!.shape && kind !== 'clock') return kind;
    if (state === 'empty') return 'Empty ' + kind;
    if (state === 'full') return kind === 'card'
      ? 'Sunday morning pancakes with toasted walnuts and honey' : 'A few things to see on the way back home';
    if (kind === 'book') return 'Guestbook';
    if (kind === 'card') return 'Berry pancakes';
    if (kind === 'slate') return 'What is on your mind today as you look back at the week and plan the one ahead?';
    return kind[0]!.toUpperCase()+kind.slice(1);
  }
  function put(kind:string, surface:string, x:number, y=1.5, id=kind) {
    const shape = kinds[kind]!.shape;
    const t: Thing = {
      id, kind, flag:kind==='board',
      title: title(kind),
      content: shape && state!=='empty' ? exhibit(shape,kind,state==='full') : null,
      place:{room:'showroom',surface,x,y,turn:0,size:1},
    };
    things.push(t);
    return t;
  }
  // Clockwise from the entrance. One row of fixed formats.
  function row(surface:string, names:string, centres:number[], y=1.5) {
    names.split(' ').forEach((kind,i)=>put(kind,surface,centres[i]!,y));
  }
  row('left','sign note card slate',[.95,2.55,4.05,15]);
  signLooks.slice(1).forEach((look,i)=>{
    const sign = put('sign','left',5.65+i*1.55,1.5,'sign-'+look);
    sign.look = look;

  });
  row('back','list board clock window bookshelf painting gallery',[2,4.4,7,9,11,13.7,16]);
  row('floor','easel book flashcards timer frame photobook',[2,4.5,7,11,13.5,16],3.7);
  row('floor','lamp plant table bench',[3,6,12,15],8);
  row('floor','tree rock flowers lamppost hedge rug',[3,5,7,11,13,15.2],12.5);

  // Comparisons stay visible through all three states.
  const missing = put('video','right',1.1,1.5,'video-empty');
  missing.title = 'Missing file';
  missing.content = { url:'data:video/webm;base64,AAAA', mode:'play' };
  const loop = put('video','right',2.7);
  loop.title = 'Video';
  loop.content = examples.video;
  const film = put('video','right',4.4,1.5,'video-full');
  film.title = 'Sunset';
  film.look = 'gilt';
  film.content = { ...examples.video, mode:'play' };
  frameLooks.forEach((look,i)=>{
    const print = put('painting','right',6+i*1.2,1.5,'trim-'+look);
    print.title = print.look = look;
    print.content = examples.pictures;
    print.place.size = .68;
  });
  doorLooks.slice(1).forEach((look,i) => {
    const example = put('door','front',1+i*1.45,1.15,'leaf-'+look);
    example.look = example.title = look;
    example.content = null;
  });
  const shut = put('door','front',15,1.15,'door-empty');
  shut.content = null;
  const up = put('door','front',16.65,1.15);
  const down = put('door','left',1,1.15,'door-full');
  down.place.room = 'landing';
  up.content = {to:down.id};
  down.content = {to:up.id};
  return {id:'library',name:'Kind library',...corridor(rooms),things,seq:0,settings:{time:'day',yard:false,last_place:null}};
}

export function sampleWorld(id: string): Snapshot {
  if (id === 'demo' || id === 'gallery') return museum();
  if (id === 'library') return libraryWorld();
  const names = Object.keys(kinds);
  const interactive = names.filter(k => k !== 'door' && k !== 'video').filter((k) => kinds[k]!.shape || ['clock', 'timer'].includes(k));
  const rooms: RoomRow[] = [],
    things: Thing[] = [];
  function room(id: string, name: string, kind = 'room') {
    rooms.push({ floor: 1, id, name, kind, order: rooms.length, style: styles[rooms.length % 6]!, width: 4, depth: 4, note: '' });
  }
  function add(room: string, kind: string, n: number) {
    const { shape, surfaces } = kinds[kind]!;
    const floor = surfaces[0] === 'floor';
    const surface = floor ? 'floor' : ['back', 'left', 'right'][Math.floor(n / 4)]!;
    const x = 1 + (n % 4) * 2,
      y = floor ? 2 + Math.floor(n / 4) * 2 : 1.55;
    things.push({
      id: 'thing-' + things.length,
      title: kind[0].toUpperCase() + kind.slice(1),
      kind,
      content: shape ? examples[shape] : null,
      flag: n % 2 === 0,
      place: { room, surface, x, y, size: 1, turn: 0 },
    });
  }
  room('hall', 'Hall', 'hall');
  if (id === 'stressGallery') {
    room('salon', 'Salon');
    rooms[1]!.width = 6;
    for (let i = 0; i < 60; i++) {
      add('salon', 'painting', 0);
      const t = things.at(-1)!;
      const [width, height] = [[600, 900], [960, 540], [800, 800]][i % 3]! as [number, number];
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 100 100" preserveAspectRatio="none">
        <rect width="100" height="100" fill="hsl(${i*47},36%,70%)"/>
        <circle cx="${20+i}" cy="32" r="16" fill="#ffdf92"/>
        <path d="M0 60 L${80-i} 40 L100 78 V100 H0Z" fill="#335466"/>
        <path d="M0 90 L100 ${50+i%30} V100 H0Z" fill="#1e343c"/></svg>`;
      t.content = { pictures: [{ width, height, url: 'data:image/svg+xml,' + encodeURIComponent(svg) }] };
      t.look = frameLooks[i % frameLooks.length];
      t.title = 'Study ' + (i + 1);
      t.place = { room:'salon', surface:['back','left','right'][Math.floor(i/20)]!,
        x: (i%10 + 0.5) * (i < 20 ? 1.2 : 0.8), y: i%20 < 10 ? 1 : 2,
        turn:0, size: [0.5, 0.42, 0.55, 0.48][i%4]! * (i < 20 ? 1.25 : 1) };
    }
    return { id, name:'Salon', ...corridor(rooms), things, seq:0, settings:{ time:'day', yard:false, last_place:null } };
  }
  room('yard', 'Yard', 'yard');
  for (let i=0;i<30;i++) {
    const r='room-'+i;
    room(r,'Room '+(i+1));
    for(let n=0;n<10;n++) add(r,interactive[(10*i+n)%interactive.length]!,n);
  }
  if (id === 'stressFloors') {
    // Keep the ground stress test identical. Add ten full rooms above it.
    room('landing', 'Floor 2', 'hall');
    Object.assign(rooms.at(-1)!, { floor: 2, width: 20, height: 8, minLength: 100 });
    for (let i = 0; i < 10; i++) {
      const r = 'upper-' + i;
      room(r, 'Room ' + (31 + i));
      if (i === 0) rooms.at(-1)!.height = 8;
      rooms.at(-1)!.floor = 2;
      for (let n = 0; n < 10; n++) add(r, interactive[(10 * i + n) % interactive.length]!, n);
    }
    // Keep 400 pieces and trade one from each floor for its foyer door.
    things.splice(299, 1);
    things.pop();
    add('hall', 'door', 4);
    add('landing', 'door', 4);
    const pair = things.filter(t => t.kind === 'door');
    const up = pair[0]!, down = pair[1]!;

    up.id = 'stress-up';
    down.id = 'stress-down';
    up.place.y = 1.15;
    down.place = { ...down.place, room:'landing', surface:'left', x:1, y:1.15 };
    up.content = { to: down.id };
    down.content = { to: up.id };
  }
  return {
    id,
    name: 'Stress cabin',
    ...corridor(rooms),
    things,
    seq: 0,
    settings: { time: 'day', yard: true, last_place: null },
  };
}
export function sampleEdit(s: Snapshot, name: string, args: Partial<Thing> & { style?: string; finishes?: RoomRow['finishes']; pair?: boolean; sound?: string; items?: Entry[] }) {
  if (name === 'update_room')
    return { ...s, rooms: s.rooms.map(r => r.id === args.id ? { ...r, ...(args.sound ? { sound: args.sound } : { style: args.style ?? r.style, finishes: args.finishes }) } : r) };
  if (name === 'create_thing')
    return {
      ...s,
      things: [...s.things, { id: 'local-' + s.seq, kind: args.kind!, look: args.look, title: '', flag: false, content: null, place: args.place! }],
      seq: s.seq + 1,
    };
  if (name === 'delete_thing') return { ...s, things: s.things.filter((t) => t.id !== args.id) };

  return {
    ...s,
    seq: s.seq + 1,
    things: s.things.map((t) => {
      if (args.pair && t.id === args.content?.to) return { ...t, content: { to: args.id } };
      if (t.id !== args.id) return t;
      const kind = args.kind ?? t.kind;
      const look = args.look ?? (framed(kind) || kind === 'door' || kind === 'sign' || kind === 'note' ? t.look : undefined);
      const finish = framed(kind) && look !== t.look ? {look, photoOrder: s.seq + 1} : {look};
      if (name === 'move_thing') return { ...t, ...(args.look ? finish : {}), place: args.place! };
      if (name === 'update_thing') {
        return { ...t, kind, doorColour: args.doorColour ?? t.doorColour, textSize: kind === 'easel' ? undefined : args.textSize ?? t.textSize,
          colour: kind === 'sign' || kind === 'note' ? args.colour ?? t.colour : undefined, title: args.title ?? t.title, ...finish };
      }
      if (name === 'set_content') return { ...t, content: args.content! };
      const field = kinds[t.kind]?.shape === 'pages' ? 'pages' : 'items';
      const rows = new Map(t.content?.[field]?.map((e) => [e.id, e]));
      for (const row of args.items ?? []) rows.set(row.id, { ...rows.get(row.id), ...row });
      return { ...t, content: { [field]: [...rows.values()].slice(-100) } };
    }),
  };
}
