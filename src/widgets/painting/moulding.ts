import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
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
  const rings = profile(look, desk);
  const positions: number[] = [], colours: number[] = [], indices: number[] = [];
  const corners = [[-1,-1], [1,-1], [1,1], [-1,1]] as const;
  function vertex([extra, z, colour]: Ring, corner: number) {
    const [x,y] = corners[corner % 4]!;
    positions.push(x*(w+extra*scale)/2, y*(h+extra*scale)/2, z*scale);
    new Color(colour).toArray(colours, colours.length);
  }
  // Mitred rails. Separate vertices along folds keep the normals sharp while
  // the colour interpolates across each sloping face.
  for (let i = 1; i < rings.length; i++) {
    for (let side = 0; side < 4; side++) {
      const base = positions.length / 3;
      vertex(rings[i-1]!, side);
      vertex(rings[i-1]!, side+1);
      vertex(rings[i]!, side+1);
      vertex(rings[i]!, side);
      indices.push(base,base+1,base+2, base,base+2,base+3);
    }
  }
  // Close the back for a freestanding desk frame, and back the picture.
  for (const ring of [rings[0]!, rings.at(-1)!]) {
    const base = positions.length / 3;
    for (let i = 0; i < 4; i++) vertex(ring, ring === rings[0] ? 3-i : i);
    indices.push(base,base+1,base+2, base,base+2,base+3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return { geometry, front: Math.max(...rings.map(r => r[1])) };
}
