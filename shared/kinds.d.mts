export const frameLooks: readonly string[];
export function framed(kind:string): boolean;
export const signLooks: readonly ['plaque','banner','chalk','neon'];
export const catalogue: string[];
export type Shape = 'video' | 'door' | 'duration' | 'list' | 'words' | 'number' | 'series' | 'pictures' | 'pages' | 'feed' | 'question';
export const kinds: Record<
  string,
  { requires?: string[]; legacyShape?: Shape; shape: Shape | null; surfaces: string[]; footprint: [number, number] }
>;
export const styles: readonly ['cabin', 'gallery', 'study', 'stone', 'workshop', 'parlour', 'salon', 'modern', 'library'];
export const rooms: string[], walls: string[];
export function shapeOf(kind: string, content?: { points?: unknown } | null): Shape | null;
export const finishes: {
  wall: readonly ['logs', 'brick', 'stone', 'plaster', 'wallpaper', 'panels', 'paint', 'dado', 'damask', 'fabric', 'wainscot', 'ashlar'];
  floor: readonly ['boards', 'parquet', 'flagstones', 'checker', 'concrete', 'carpet', 'herringbone', 'wide', 'marble', 'terrazzo'];
  ceiling: readonly ['beams', 'flat', 'cornice', 'coffers', 'laylight'];
  light: readonly ['warm', 'cool', 'bright', 'dim'];
};
