type Box = {width:number,height:number};
export function hangWall(wall: Box & { left?:number, doors?:number[], pieces?:(Box & {x:number,y:number})[] },
  pictures: (Box & {id:string,look?:string,size?:number})[],
  options?: {density?:'dense'|'airy',gap?:number,seed?:number,bottom?:number,ordered?:boolean}):
  {placed:{id:string,x:number,y:number,size:number}[],unplaced:string[]};
