import { mitred } from '../../game/mitred';
import { trim } from '../../../shared/space.mjs';

// Cross section, from wall to sight edge. Width is the total added across both sides.
type Ring = [width: number, depth: number, colour: string];
function profile(look: string, desk: boolean): Ring[] {
  const edge = trim(look);
  switch (look) {
    case 'gilt': return [
      [edge, 0, '#423428'], [edge, .064, '#51402d'],
      [.286, .091, '#af9460'], [.264, .091, '#b49b6a'],
      [.235, .074, '#856d46'], [.195, .064, '#695337'],
      [.135, .061, '#786341'], [.073, .075, '#998052'],
      [.045, .083, '#ac9361'], [.024, .077, '#53402b'], [0, .077, '#483727'],
    ];
    case 'black':
    case 'white': {
      const rail = look === 'black' ? '#343332' : '#dbd6ca';
      return [[edge, 0, rail], [edge, .045, rail], [.38, .055, rail],
        [.346, .055, rail], [.33, .044, '#877f71'], [.32, .044, '#cbc4b4'],
        [.022, .044, '#cbc4b4'], [0, .04, '#817867']];
    }
    case 'oak': return [[edge, 0, '#71604e'], [edge, .034, '#88745c'],
      [.15, .045, '#af9878'], [.065, .045, '#a18c70'], [.023, .034, '#73614b'], [0, .034, '#514337']];
    default: {
      const width = desk ? .2 : edge;
      const front = desk ? .08 : .057;
      return [[width, 0, '#392e27'], [width, front-.012, '#43352c'],
        [width-.022, front, '#685344'], [.046, front, '#554337'],
        [.028, front-.006, '#927953'], [.019, front-.006, '#967f58'], [0, front-.012, '#332a24']];
    }
  }
}

export function moulding(look: string, desk: boolean, w: number, h: number, scale: number) {
  return mitred(profile(look, desk), w, h, scale);
}
