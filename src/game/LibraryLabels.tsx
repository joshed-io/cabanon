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
    const height = heading ? .55 : floor ? .35 : .24;
    const plane = new PlaneGeometry(width,height);
    if (floor) plane.rotateX(-Math.PI/2);
    plane.rotateY(yaw).translate(x,y,z);
    const col = planes.length%4, row = Math.floor(planes.length/4);
    const uv = plane.attributes.uv!;
    for (let i=0;i<uv.count;i++)
      uv.setXY(i,(col*512+4+504*uv.getX(i))/2048,1-(row*96+92-88*uv.getY(i))/2048);
    ctx.fillStyle = heading ? '#813e26' : '#173e40';
    ctx.fillRect(col*512,row*96,512,96);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3d4';
    ctx.font = 'bold 56px sans-serif';
    ctx.save();
    ctx.translate(col*512+256,row*96+68);
    ctx.scale(504/88*height/width,1);
    ctx.fillText(text,0,0,80*width/height);
    ctx.restore();
    planes.push(plane);
  }
  const names:Record<string,string> = {
    video:'video · loop','video-empty':'video · missing','video-full':'video · film',
    door:'door · up','door-empty':'door · shut','door-full':'door · down',
  };
  for (const {widget:w,x,z,rotY} of layout.placements.filter(p=>p.zone===zone && !p.widget.id.startsWith('local-'))) {
    const name = names[w.id] ?? (w.id.startsWith('trim-') ? w.title :
      w.kind==='sign' ? 'sign · '+w.look : w.kind);
    if (w.place.surface==='floor') {
      const offset = w.kind==='rug' ? .96 : .72;
      plate(name,x+Math.sin(rotY)*offset,.015,z+Math.cos(rotY)*offset,rotY,1.44,true);
    } else plate(name,x,2.77,z,rotY,
      // The last print and the mailbox hang 0.8 m apart. Keep their plates from merging.
      w.id.startsWith('trim-') ? .95 : w.kind==='mailbox' ? .62 : 1.36);
  }
  if (zone===1) {
    const {x0,z0} = layout.frames[zone]!;
    function banner(text:string,x:number,z:number,yaw:number,width:number) {
      plate(text,x0+x,3.43,z0-z,yaw,width,false,true);
    }
    banner('01   Words',.03,8,Math.PI/2,3.8);
    banner('02   Lists & dates',4,15.97,0,5);
    banner('03   Numbers',11,15.97,0,4.4);
    banner('04   Pictures & video',17.97,10.6,-Math.PI/2,6);
    banner('05   Pages & feeds',17.97,4.2,-Math.PI/2,3.35);
    banner('06   Questions',17.97,1.25,-Math.PI/2,2.2);
    banner('07   Fixtures & furniture',14,.03,Math.PI,6.6);
    banner('04   Pictures',15.8,15.97,0,3.8);
    plate('08   Outdoor',x0+9,.015,z0-11.1,0,3.6,true,true);
    plate('07   Furniture',x0+9,.015,z0-7.5,0,3.6,true,true);
    plate('05   Pages & feeds',x0+5.4,.015,z0-4,0,4.8,true,true);
    plate('06   Questions',x0+14,.015,z0-4,0,3.6,true,true);
    banner('02   Lists',5.6,.03,Math.PI,3.6);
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
