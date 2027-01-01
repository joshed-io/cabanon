import { BufferGeometry, Color, Float32BufferAttribute } from 'three';

type Ring = [width: number, depth: number, colour: string];
export function mitred(rings: Ring[], w: number, h: number, scale: number) {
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
