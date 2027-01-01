import type { Opening, Room, RoomRow } from '../src/world/schema';
export function corridor(rows: RoomRow[]): { rooms: RoomRow[]; openings: Opening[] };
export function rectangle(r:Room): {x:number;z:number;w:number;d:number};
export type Gap = [string,number,number,boolean];
export type Link = {from:string;to:string;x:number;z:number;dx:number;dz:number;width:number;height:number;gap:number;near:Gap;far:Gap};
export function connections(rooms:Room[],openings:Opening[]): Link[];
