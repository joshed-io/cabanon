import { paintPlate } from './plates';
import { useEffect, useMemo } from 'react';
import { CanvasTexture, PlaneGeometry, SRGBColorSpace } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Layout } from '../world/layout';

// One atlas and one draw for the whole room, including the floor strips.
function labels(layout: Layout, zone: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2048;
  const ctx = canvas.getContext('2d')!;
  const planes: PlaneGeometry[] = [];
  function plate(text:string, x:number, y:number, z:number, yaw:number, width:number, floor=false, heading=false) {
    const height = heading ? .4 : floor ? .24 : .18;
    const plane = new PlaneGeometry(width,height);
    if (floor) plane.rotateX(-Math.PI/2);
    plane.rotateY(yaw).translate(x,y,z);
    const col = planes.length%4, row = Math.floor(planes.length/4);
    const uv = plane.attributes.uv!;
    for (let i=0;i<uv.count;i++)
      uv.setXY(i,(col*512+4+504*uv.getX(i))/2048,1-(row*96+92-88*uv.getY(i))/2048);
    ctx.save();
    ctx.translate(col*512+4,row*96+4);
    ctx.scale(504/88*height/width,1);
    paintPlate(ctx,layout.styles[zone]!,text,88*width/height,88);
    ctx.restore();
    planes.push(plane);
  }
  const names:Record<string,string> = {
    video:'video · loop','video-empty':'video · missing','video-full':'video · film',
    door:'door · up','door-empty':'door · shut','door-full':'door · down',
  };
  for (const {widget:w,x,z,rotY} of layout.placements.filter(p=>p.zone===zone && !p.widget.id.startsWith('local-'))) {
    const name = names[w.id] ?? (w.id.startsWith('trim-') || w.id.startsWith('leaf-') ? w.title :
      w.kind==='sign' ? 'sign · '+w.look : w.kind);
    if (w.place.surface==='floor') {
      const offset = w.kind==='rug' ? .96 : .72;
      plate(name,x+Math.sin(rotY)*offset,.015,z+Math.cos(rotY)*offset,rotY,1.12,true);
    } else plate(name,x,2.77,z,rotY,
      w.id.startsWith('trim-') ? .85 : 1.1);
  }
  if (zone===1) {
    const {x0,z0} = layout.frames[zone]!;
    function banner(text:string,x:number,z:number,yaw:number,width:number) {
      plate(text,x0+x,3.43,z0-z,yaw,width,false,true);
    }
    banner('01   Words',.03,8,Math.PI/2,3.8);
    banner('02   Lists & boards',3.2,15.97,0,5);
    banner('03   Fixtures',9,15.97,0,4);
    banner('04   Pictures',14.8,15.97,0,4);
    banner('04   Frames & video',17.97,8,-Math.PI/2,6);
    plate('05   Study',x0+9,.015,z0-2,0,3.6,true,true);
    plate('06   Furniture',x0+9,.015,z0-6.5,0,3.6,true,true);
    plate('07   Outdoor',x0+9,.015,z0-11.1,0,3.6,true,true);
  }
  if (!planes.length) return null;
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 2;
  return {map, geometry:mergeGeometries(planes)};
}

export function LibraryLabels({layout,zone}:{layout:Layout;zone:number}) {
  const atlas = useMemo(()=>labels(layout,zone),[layout,zone]);
  useEffect(()=>()=>{atlas?.map.dispose();atlas?.geometry.dispose();},[atlas]);
  if (!atlas) return null;
  const {geometry,map} = atlas;
  return <mesh geometry={geometry} userData={{aim:false}} raycast={()=>{}}><meshBasicMaterial map={map} /></mesh>;
}
