export const pictureTextLimit: number;
export const frameLooks: readonly string[];
export function framed(kind: string): boolean;
export const signLooks: readonly ['label', 'paper', 'framed', 'lettering', 'banner', 'chalk', 'neon'];
export const textSizes: readonly ['small', 'medium', 'large'];
export const catalogue: string[];
export type Shape = 'video' | 'door' | 'duration' | 'list' | 'words' | 'pictures' | 'pages' | 'question';
export const kinds: Record<string, { shape: Shape | null; surfaces: string[]; footprint: [number, number] }>;
export const styles: readonly [
  'cabin',
  'gallery',
  'study',
  'stone',
  'workshop',
  'parlour',
  'salon',
  'modern',
  'library',
];
export const rooms: string[], walls: string[];
export const finishes: {
  wall: readonly [
    'logs',
    'brick',
    'stone',
    'plaster',
    'wallpaper',
    'panels',
    'paint',
    'dado',
    'damask',
    'fabric',
    'wainscot',
    'ashlar',
  ];
  floor: readonly [
    'boards',
    'parquet',
    'flagstones',
    'checker',
    'concrete',
    'carpet',
    'herringbone',
    'wide',
    'marble',
    'terrazzo',
  ];
  plate: readonly ['brass', 'board', 'enamel', 'card'];
  ceiling: readonly ['beams', 'flat', 'cornice', 'coffers', 'laylight'];
  light: readonly ['warm', 'cool', 'bright', 'dim'];
};
export const doorLooks: readonly string[];
