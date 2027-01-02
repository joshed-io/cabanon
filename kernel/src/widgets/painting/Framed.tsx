import { useMemo, type ReactNode } from 'react';
import { Box, Moulding } from '../../game/parts';
import { trim } from '../../../shared/space.mjs';
import { moulding } from './moulding';

export function Framed({look = 'wood', desk = false, scale, w, h, children}: {
  look?: string; desk?: boolean; scale: number; w: number; h: number; children: ReactNode;
}) {
  const frame = useMemo(() => look === 'none' ? null : moulding(look, desk, w, h, scale),
    [look, desk, w, h, scale]);
  const front = (frame?.front ?? .016) + (desk ? .002 : .004);
  const edge = trim(look) * scale;
  return <>
    {frame ? <Moulding geometry={frame.geometry} /> :
      <Box size={[w+edge, h+edge, .016*scale]} at={[0,0,.008*scale]} color="#242126" />}
    <group position={[0,0,front*scale]}>{children}</group>
  </>;
}
