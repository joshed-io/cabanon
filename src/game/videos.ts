import { startFilm, stopFilm } from './audio';
import { game, player } from './store';

type Screen = {
  video: HTMLVideoElement;
  x: number;
  z: number;
  y: number;
  visible: boolean;
  failed: boolean;
  selected: boolean;
};
const screens = new Map<string, Screen>();
let lastX = NaN, lastZ = NaN;

export function register(id: string, screen: Screen) {
  screens.set(id, screen);
  lastX = NaN;
  return () => {
    screens.delete(id);
    lastX = NaN;
    stopFilm(screen.video, true);
  };
}

// Re-rank only on movement or a change to the set of working screens.
export function rankLoops() {
  if (!screens.size || (lastX === player.x && lastZ === player.z)) return;
  lastX = player.x;
  lastZ = player.z;
  const distance = (s: Screen) => (s.x-lastX)**2 + (s.z-lastZ)**2 + (s.y-1.6)**2;
  const loops = [...screens.values()].filter(s => s.video.loop && !s.failed)
    .sort((a,b) => distance(a)-distance(b));
  for (const screen of loops.slice(6)) {
    if (!screen.selected) continue;
    screen.selected = false;
    screen.video.pause();
    screen.video.currentTime = 0;
  }
  for (const screen of loops.slice(0,6)) {
    if (screen.selected) continue;
    screen.selected = true;
    void screen.video.play().catch(() => {
      if (screen.selected && screens.get(screen.video.dataset.id!) === screen) failScreen(screen);
    });
  }
}
export function failScreen(screen: Screen) {
  screen.failed = true;
  screen.video.pause();
  stopFilm(screen.video);
  lastX = NaN;
}

export function toggleFilm(id: string) {
  const screen = screens.get(id);
  if (!screen || screen.failed || screen.video.loop) return false;
  const {video} = screen;
  if (!video.paused) video.pause();
  else {
    startFilm(video);
    void video.play().catch(error => {
      if (screens.get(id) !== screen || error.name === 'AbortError') return;
      failScreen(screen);
      const target = game.get().target;
      if (target?.id === id) game.set({open:target});
    });
  }
  return true;
}

// A film whose file failed opens its panel instead, and the hint says so.
export function playable(id: string) {
  const screen = screens.get(id);
  return !!screen && !screen.failed && !screen.video.loop;
}

export function videoState() {
  return [...screens].map(([id,{video:v,visible,failed}]) => ({
    id, mode:v.loop ? 'loop' : 'play', playing:!v.paused, time:v.currentTime,
    muted:v.muted, visible, failed, ready:v.readyState >= 2, width:v.videoWidth, height:v.videoHeight,
  }));
}
