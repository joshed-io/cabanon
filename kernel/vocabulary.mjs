import { kinds, styles, finishes, frameLooks, signLooks, doorLooks, textSizes } from '../shared/kinds.mjs';
import { sounds } from '../shared/sounds.mjs';
export function vocabulary() {
  const groups = {};
  for (const [name, { shape, surfaces }] of Object.entries(kinds)) {
    const key = (shape ?? 'decoration') + ' on ' + (surfaces[0] === 'floor' ? 'floor' : 'wall');
    (groups[key] ??= []).push(name);
  }
  return Object.entries({
    ...groups,
    'room look': styles,
    ...finishes,
    sound: [...Object.keys(sounds), 'none'],
    'frame look': frameLooks,
    'sign look': signLooks,
    'door look': doorLooks,
    'text-size': textSizes,
  })
    .map(([k, v]) => '- ' + k + ' — ' + v.join(', '))
    .join('\n');
}
