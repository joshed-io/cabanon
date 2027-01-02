import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { SRGBColorSpace, VideoTexture, type Texture } from 'three';
import { useGame } from '../../game/store';
import { failScreen, register } from '../../game/videos';
import { stopFilm } from '../../game/audio';
import type { Placement } from '../../world/layout';

export function Screen({p, url, poster, w, h}: {
  p: Placement; url?: string; poster?: Texture; w: number; h: number;
}) {
  const {x,y,z,zone,widget:{id,content}} = p;
  const loop = content?.mode !== 'play';
  const here = useGame(s => s.zone === zone);
  const panel = useGame(s => s.open?.id === id);
  const invalidate = useThree(s => s.invalidate);
  const active = useRef<HTMLVideoElement | null>(null);
  const [texture, setTexture] = useState<VideoTexture>();
  const [paused, setPaused] = useState(true);
  const [atStart, setStart] = useState(true);
  const current = useRef<{visible:boolean} | null>(null);
  useFrame(() => { if (current.current) current.current.visible = false; });
  useEffect(() => {
    if (!here || !url) return;
    const video = document.createElement('video');
    video.dataset.id = id;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    video.muted = video.loop = loop;
    video.preload = 'auto';
    active.current = video;
    const screen = {video,x,y,z,visible:false,failed:false,selected:false};
    current.current = screen;
    const remove = register(id, screen);
    const map = new VideoTexture(video);
    map.colorSpace = SRGBColorSpace;
    video.onloadeddata = () => { map.needsUpdate = true; setTexture(map); };
    video.onerror = () => { failScreen(screen); setTexture(undefined); };
    video.onplay = () => { setPaused(false); setStart(false); };
    video.onpause = () => { setPaused(true); stopFilm(video); };
    video.onended = () => { video.currentTime = 0; setStart(true); };
    video.onseeked = () => { map.needsUpdate = true; invalidate(); };
    // Request a scene frame only when a new video frame can be seen.
    let callback = 0;
    function frame() {
      if (screen.visible && !video.paused) invalidate();
      callback = video.requestVideoFrameCallback(frame);
    }
    if (typeof video.requestVideoFrameCallback === 'function') frame();
    video.src = url;
    return () => {
      current.current = active.current = null;
      remove();
      video.onloadeddata = video.onerror = video.onplay = video.onpause = video.onended = video.onseeked = null;
      if (callback) video.cancelVideoFrameCallback(callback);
      video.pause();
      video.removeAttribute('src');
      video.load();
      map.dispose();
      setTexture(undefined);
      setPaused(true);
      setStart(true);
    };
  },[here,id,url,loop,x,y,z,invalidate]);
  useEffect(() => { if (panel && !loop) active.current?.pause(); },[panel,loop]);
  const face = !loop && atStart && poster && texture ? poster : texture;
  const radius = Math.min(w,h)*.105;
  return <>
    <mesh name="wall-video" onBeforeRender={() => {
      if (current.current) current.current.visible = true;
      const video = active.current;
      if (video && !video.paused && typeof video.requestVideoFrameCallback !== 'function') invalidate();
    }}>
      <planeGeometry args={[w,h]} />
      {face ? <meshBasicMaterial map={face}/> : <meshLambertMaterial color="#6d5f55"/>}
    </mesh>
    {!loop && paused && texture && <mesh position={[0,0,.003]}>
      <circleGeometry args={[radius,3]}/>
      <meshBasicMaterial color="#fff4d6"/>
    </mesh>}
  </>;
}
