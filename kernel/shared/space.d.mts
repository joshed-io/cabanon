import type { Content, Place, Room, RoomRow, Thing } from '../src/world/schema';
export const epsilon: number;
export function nearest(
  room: Room,
  things: Thing[],
  kind: string,
  place: Place,
  skip?: string,
  boxes?: Map<string, Dimensions>,
  content?: Content | null,
  look?: string,
): Place | undefined;
export type Space = Room & { doors: [string, number, number?, boolean?][] };
export function spaces(rooms: (Room | RoomRow)[], links: unknown[]): Map<string, Space>;
export type Dimensions = [number, number];
export function faceTier(text?: string): number;
export function wallBoxes(room: Room, things: Thing[]): Map<string, Dimensions>;

export function trim(look?: string): number;
export const photoScale: number;
export const photoBorder: number;
export function photoBox(kind: string, content?: Content | null, look?: string): Dimensions | undefined;
