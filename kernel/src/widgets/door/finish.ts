import type { StyleName } from '../../world/style';

const defaults: Record<StyleName, string> = {
  cabin: 'walnut', study: 'walnut', library: 'walnut',
  gallery: 'glazed', modern: 'glazed', workshop: 'steel',
  stone: 'painted', parlour: 'painted', salon: 'double',
};
export function doorFinish(look: string | undefined, style: StyleName) {
  return !look || look === 'auto' ? defaults[style] : look;
}
export const paints = { Pine:'#34645a', Ink:'#30445f', Clay:'#a14e38', Ochre:'#cc9144', Ivory:'#e8ddc1' };
