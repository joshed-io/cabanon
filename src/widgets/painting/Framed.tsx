import type { ReactNode } from 'react';
import { Box } from '../../game/parts';
import { trim } from '../../../shared/space.mjs';

// Each step covers the one behind it. The room bakes the whole profile
// together. Only the flat face (provided by the caller) needs a material.
type Step = [extra: number, depth: number, color: string];
function profile(look: string, wood: string, desk: boolean): Step[] {
  const edge = trim(look);
  switch (look) {
    case 'gilt': return [[edge,.04,'#82501b'], [.29,.055,'#ffce59'], [.23,.063,'#ac6718'],
      [.2,.075,'#e7a734'], [.09,.08,'#78400b'], [.055,.091,'#ffe286']];
    case 'black':
    case 'white': return [[edge,.045,look === 'black' ? '#101016' : '#ffffff'], [.33,.05,'#c1bba9'], [.318,.055,'#fff9ed']];
    case 'oak': return [[edge,.045,'#dfaf73']];
    case 'none': return [[edge,.016,'#242126']];
    default: return desk ? [[.2,.08,wood]] : [[edge,.046,wood],[.055,.057,'#b8944a']];
  }
}

export function Framed({look = 'wood', wood, desk = false, scale, w, h, children}: {
  look?: string; wood: string; desk?: boolean; scale: number; w: number; h: number; children: ReactNode;
}) {
  const steps = profile(look, wood, desk);
  const front = steps.at(-1)![1] + (desk ? .002 : .004);
  return <>
    {steps.map(([extra, depth, color], i) => {
      const back = steps[i-1]?.[1] ?? 0;
      return <Box key={i} size={[w + extra*scale, h + extra*scale, (depth-back)*scale]}
        at={[0,0,(depth+back)*scale/2]} color={color} />;
    })}
    <group position={[0,0,front*scale]}>{children}</group>
  </>;
}
