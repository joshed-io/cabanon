// Shared by the checker and renderer. Footprints in metres,
// at size one, including a table where an object brings its own.
export const pictureTextLimit = 960;
export const walls = ['back', 'left', 'right', 'front'];
export const styles = [
  'cabin',
  'gallery',
  'study',
  'stone',
  'workshop',
  'parlour',
  'salon',
  'modern',
  'library',
];
export const rooms = ['room', 'study', 'gallery'];
export const kinds = {};
function group(shape, names, width, height, surfaces = walls) {
  for (const name of names.split(' ')) kinds[name] = { shape, surfaces, footprint: [width, height] };
}
const floor = ['floor'];
group('words', 'sign note slate', 1.4, 1);
group('words', 'easel', 1, 0.8, floor);
group('list', 'list board', 1.5, 1.3);
group('pictures', 'painting gallery', 1.3848, 1.0858);
group('pictures', 'frame photobook', 1, 0.8, floor);
group('pages', 'book', 1, 0.8, floor);
group('question', 'flashcards', 1, 0.8, floor);
group(null, 'clock', 0.6, 0.6);
group(null, 'window bookshelf', 1.6, 2);
group(null, 'timer lamp plant tree rock flowers lamppost', 1, 1, floor);
group(null, 'table bench hedge', 1.6, 0.8, floor);
group(null, 'rug', 2, 1.4, floor);

group('words', 'card', 1.2, 1.5);
group('door', 'door', 1.2, 2.3);
group('video', 'video', 1.3848, 0.86155);
kinds.timer.shape = 'duration';
export const frameLooks = ['wood', 'gilt', 'black', 'white', 'oak', 'none'];
export const framed = (kind) => ['painting', 'gallery', 'video', 'frame'].includes(kind);
export const signLooks = ['label', 'paper', 'framed', 'lettering', 'banner', 'chalk', 'neon'];
export const textSizes = ['small', 'medium', 'large'];
export const catalogue = Object.keys(kinds);
export const finishes = {
  wall: [
    'logs',
    'brick',
    'stone',
    'plaster',
    'wallpaper',
    'panels',
    'paint',
    'dado',
    'damask',
    'fabric',
    'wainscot',
    'ashlar',
  ],
  floor: [
    'boards',
    'parquet',
    'flagstones',
    'checker',
    'concrete',
    'carpet',
    'herringbone',
    'wide',
    'marble',
    'terrazzo',
  ],
  plate: ['brass', 'board', 'enamel', 'card'],
  ceiling: ['beams', 'flat', 'cornice', 'coffers', 'laylight'],
  light: ['warm', 'cool', 'bright', 'dim'],
};
export const doorLooks = ['auto', 'walnut', 'painted', 'glazed', 'double', 'steel'];
