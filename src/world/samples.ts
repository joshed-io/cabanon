import { museum } from './museum';
import { hangWall } from '../../shared/hang.mjs';
import prints from './prints.json';
import { nearest, spaces, wallBoxes } from '../../shared/space.mjs';
import { isoDay } from '../widgets/dates';
import { framed, frameLooks, kinds, styles, type Shape } from '../../shared/kinds.mjs';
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
  number: { label: 'Trail', value: 7, max: 12, unit: 'km' },
  series: { label: 'Morning walks', points: [3, 6, 2, 8, 7].map((v, i) => ({ t: '2027-01-0' + (i + 1), v })) },
  pictures: {
    pictures: ['lake-at-dawn', 'pine-ridge', 'orchard'].map((name) => ({
      url: '/demo/images/' + name + '.svg',
      caption: name.replaceAll('-', ' '),
    })),
  },
  pages: { pages: [{ id: 'a', title: 'At dawn', text: 'A heron takes flight across the lake.' }] },
  feed: { lines: [{ id: 'a', at: '08:15', text: 'The first snow is on the ridge.' }] },
  question: {
    prompt: 'Which trail today?',
    options: [
      { id: 'a', text: 'The orchard' },
      { id: 'b', text: 'The ridge' },
    ],
    cards: [{ id: 'a', front: 'The lake', back: 'Le lac' }],
  },
};
function exhibit(shape: Shape, kind: string, full: boolean): Content {
  const count = full ? 12 : kind === 'checklist' ? 6 : 2;
  const rows = Array.from({ length: count }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() + i * 3 + 1);
    return {
      id: String(i),
      text: ['Sketch the ridge', 'Pack a picnic', 'Find a trail', 'Check the map', 'Fill the bottles', 'Take a photo'][i % 6]!,
      detail: 'Follow the path by the lake, then turn left at the bridge.',
      date: isoDay(date),
      ...(kind === 'checklist' || (kind === 'board' && i === 1) ? { done: i === 1 || i === 4 } : {}),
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
  if (kind === 'flashcards') return {prompt:'Recall the route', cards:rows.map(r=>({id:r.id, front:r.text, back:r.detail}))};
  if (shape === 'list') return { items: rows };
  const sample = examples[shape];
  if (!full) return sample;
  switch (shape) {
    case 'words':
      return { text: rows.map((r) => '- ' + r.text + ' · ' + r.detail).join('\n') };
    case 'series':
      return { label: 'Hike', points: rows.map((r, v) => ({ v, t: r.date, label: r.text })) };
    case 'pages':
      return { pages: rows.map((r) => ({ id: r.id, title: r.text, text: r.detail, date: r.date })) };
    case 'feed':
      return { lines: rows.map((r) => ({ id: r.id, at: r.date, text: r.detail })) };
    case 'pictures':
      return { pictures: rows.map((r, i) => ({ ...sample.pictures![i % 3], caption: r.text })) };
    case 'question':
      return {
        prompt: 'What comes next?',
        options: rows.map(({ id, text }) => ({ id, text })),
        cards: rows.map((r) => ({ id: r.id, front: r.text, back: r.detail })),
      };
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
    if (kind==='poster' || kind==='chalkboard') t.place.size = .82;
    things.push(t);
    return t;
  }
  // Clockwise from the entrance. Leave the full growth envelope around writing.
  function row(surface:string, names:string, centres:number[], y=1.5) {
    names.split(' ').forEach((kind,i)=>put(kind,surface,centres[i]!,y));
  }
  row('left','sign note card poster chalkboard slate',[1.8,4.45,6.1,8.25,11.05,14.15]);
  row('back','checklist timeline upcoming month gauge progress chart scoreboard painting gallery',
    [1.4,3.4,5.1,6.9,8.5,9.9,11.5,13.3,15.1,16.8]);
  row('right','mailbox choice',[12.8,14.7]);
  row('front','clock window bookshelf list board',[1.5,3.2,5.4,11.3,13.3]);
  row('floor','easel tray calendar jar frame photobook',[3,5,7,11,13,15],3);
  row('floor','book documents diary answerphone journal quiz flashcards',[3,4.6,6.2,7.8,11,13,15],5.55);
  row('floor','timer lamp plant table bench',[3,5,7,11,14],9);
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
  const shut = put('door','front',15,1.15,'door-empty');
  shut.content = null;
  const up = put('door','front',16.65,1.15);
  const down = put('door','left',1,1.15,'door-full');
  down.place.room = 'landing';
  up.content = {to:down.id};
  down.content = {to:up.id};
  return {id:'library',name:'Kind library',rooms,things,seq:0,settings:{time:'day',yard:false,last_place:null}};
}

export function sampleWorld(id: string): Snapshot {
  if (id === 'demo') return museum();
  if (id === 'library') return libraryWorld();
  const stress = id === 'stress' || id === 'stressFloors';
  const names = Object.keys(kinds);
  const interactive = names.filter(k => !stress || (k !== 'door' && k !== 'video')).filter((k) => kinds[k]!.shape || ['clock', 'timer'].includes(k));
  const rooms: RoomRow[] = [],
    things: Thing[] = [];
  function room(id: string, name: string, kind = 'room') {
    rooms.push({ floor: 1, id, name, kind, order: rooms.length, style: styles[rooms.length % styles.length]!, width: 4, depth: 4, note: '' });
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
      flag: stress ? n % 2 === 0 : kind === 'board',
      place: { room, surface, x, y, size: 1, turn: 0 },
    });
  }
  room('hall', 'Hall', 'hall');
  if (id === 'gallery') {
    function exhibit(key:string, name:string, width:number, depth:number, height:number,
      counts:number[], looks:readonly string[], size?:number) {
      room(key,name,'gallery');
      Object.assign(rooms.at(-1)!,{width,depth,height,style:key==='cabinet'?'study':key==='long'?'stone':'gallery'});
      counts.forEach((count,index)=>{
        const surface = ['back','left','right'][index]!;
        const works = prints.slice(things.length,things.length+count).map((print,j)=>({
          ...print, id:'print-'+(things.length+j), url:'/gallery/'+(things.length+j)+'.jpg',
          look:looks[j%looks.length], size
        }));
        const wall = {width:2*(index ? depth : width),height};
        const {placed,unplaced} = hangWall(wall,works,{
          seed:[34,115,143][index], density:size?'airy':'dense', gap:size ? .18 : .05
        });
        if (unplaced.length || placed.length!==count) throw Error('Incomplete gallery wall '+key+' '+surface);
        for (const {id,x,y,size} of placed) {
          const {width,height,title,look,url} = works.find(p=>p.id===id)!;
          things.push({id,title,look,kind:'painting',flag:false,
            content:{pictures:[{url,width,height}]},place:{room:key,surface,x,y,size,turn:0}});
        }
      });
    }
    exhibit('salon','The Salon',6,4,6,[26,17,17],frameLooks);
    exhibit('cabinet','The Cabinet',3,3,2.6,[7,5,5],['black','white'],.45);
    exhibit('long','The Long Room',8,3,4,[7,3,3],['gilt','oak'],1.24);
    things.push({id:'seat',kind:'bench',flag:false,title:'Bench',content:null,
      place:{room:'long',surface:'floor',x:5,y:2.5,size:1,turn:0}});
    return {id,name:'Gallery',rooms,things,seq:0,settings:{time:'day',yard:false,last_place:null}};
  }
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
    return { id, name:'Salon', rooms, things, seq:0, settings:{ time:'day', yard:false, last_place:null } };
  }
  room('yard', 'Yard', 'yard');
  if (!stress) {
    add('hall', 'sign', 1);
    add('yard', 'tree', 0);
    add('yard', 'bench', 3);
  }
  const demo = [
    ['board', 'clock', 'diary', 'jar', 'bookshelf', 'note', 'lamp', 'plant'],
    ['painting', 'gallery', 'frame', 'photobook', 'poster', 'window'],
    ['chart', 'progress', 'quiz', 'timer', 'list', 'slate', 'journal', 'book'],
  ];
  for (let i = 0; i < (stress ? 30 : demo.length); i++) {
    const r = 'room-' + i;
    room(r, stress ? 'Room ' + (i + 1) : ['Study', 'Gallery', 'Workshop'][i]!);
    const group = stress
        ? Array.from({ length: 10 }, (_, n) => interactive[(10 * i + n) % interactive.length]!)
        : demo[i]!;
    group.forEach((k, n) => add(r, k, n));
  }
  if (id === 'stressFloors') {
    // Keep the ground stress test identical. Add ten full rooms above it.
    room('landing', 'Floor 2', 'hall');
    rooms.at(-1)!.floor = 2;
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
    name: stress ? 'Stress cabin' : 'Lakeside',
    rooms,
    things,
    seq: 0,
    settings: { time: 'day', yard: true, last_place: null },
  };
}
export function sampleEdit(s: Snapshot, name: string, args: Partial<Thing> & { pair?: boolean; sound?: string; items?: Entry[]; lines?: Entry[] }) {
  if (name === 'update_room')
    return { ...s, rooms: s.rooms.map(r => r.id === args.id ? { ...r, sound: args.sound } : r) };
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
      const look = args.look ?? (framed(kind) ? t.look : undefined);
      const finish = framed(kind) && look !== t.look ? {look, photoOrder: s.seq + 1} : {look};
      if (name === 'move_thing') return { ...t, ...(args.look ? finish : {}), place: args.place! };
      if (name === 'update_thing') {
        if (!args.place) return { ...t, kind, ...finish };
        const room = spaces(s.rooms).get(t.place.room)!;
        const boxes = wallBoxes(room, s.things);
        for (const surface of kinds[args.kind!]!.surfaces) {
          const place = nearest(room, s.things, args.kind!, { ...args.place, surface, turn: 0 }, t.id, boxes);
          if (place) return { ...t, kind: args.kind!, place };
        }
        return t;
      }
      if (name === 'set_content') return { ...t, content: args.content! };
      const field = name === 'add_lines' ? 'lines' : kinds[t.kind]?.shape === 'pages' ? 'pages' : 'items';
      const rows = new Map(t.content?.[field]?.map((e) => [e.id, e]));
      for (const row of args.items ?? args.lines ?? []) rows.set(row.id, { ...rows.get(row.id), ...row });
      return { ...t, content: { [field]: [...rows.values()].slice(-100) } };
    }),
  };
}
