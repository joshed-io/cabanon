import { hangWall } from '../../shared/hang.mjs';
import works from './art.json';
import { ground } from './exhibition';
import type { Snapshot, Content, RoomRow, Thing } from './schema';

function picture(key:string) {
  const {width,height,title,artist,date}=works[key as keyof typeof works];
  return {url:'/museum/'+key+'.jpg',width,height,caption:[title,artist,date].join(' · ')};
}

export function museum(): Snapshot {
  const rooms:RoomRow[]=[], things:Thing[]=[];
  let floor=1;
  function room(id:string,name:string,style:string,sound:string,width=5,depth=4,height=3,kind='gallery') {
    rooms.push({id,name,kind,style,sound,width,depth,height,order:rooms.length,floor,note:name});
  }
  function put(id:string,kind:string,title:string,surface:string,x:number,y:number,content:Content|null=null,size=1,look?:string,turn=0) {
    things.push({id,kind,title,flag:false,content,look,place:{room:rooms.at(-1)!.id,surface,x,y,size,turn}});
  }
  function sign(id:string,title:string,text:string,surface='front',x=2,look='plaque',link?:string) {
    put(id,'sign',title,surface,x,1.55,{text,link},1,look);
  }
  function decor(kind:string,x:number,y:number,turn=0,size=1) {
    put(kind+'-'+things.length,kind,kind,'floor',x,y,null,size,undefined,turn);
  }
  function hang(walls:string[],look:string,size=1.2) {
    const {id:room,width,depth,height}=rooms.at(-1)!;
    walls.forEach((line,i)=>{
      const keys=line.split(' ');
      const pictures=keys.map((id)=>({id,...picture(id),look,
        size:size ? size : undefined}));
      const {placed,unplaced}=hangWall({width:2*(i?depth:width),height:height!},pictures,
        {ordered:!!size,density:size?'airy':'dense',seed:[34,115,143][i],gap:size?.65:.05});
      if(unplaced.length) throw Error('Incomplete wall in '+room+': '+unplaced);
      for(const {id,x,y,size} of placed) {
        const image=picture(id);
        put(id,'painting',image.caption,['back','left','right'][i]!,x,y,{pictures:[image]},size,look);
      }
    });
  }
  const g=ground;
  room('hall','The break','stone','piano',3,4,3,'hall');
  sign('welcome',g.title,'# '+g.title+'\n'+g.welcome,'left',6,'banner');
  sign('visit','Your visit',g.visit,'right',2);
  sign('credits','Picture credits',g.credits,'end',3,'plaque','https://github.com/joshed-io/cabanon/blob/main/public/museum/credits.md');
  put('history','timeline','January 1 marks a year only','left',17,1.5,{items:g.timeline.map(([date,text])=>({id:date!,date,text:text!}))});
  room('yard','Garden','cabin','birds',5,5,3,'yard');
  decor('tree',1,2); decor('tree',8,7); decor('bench',2,6);
  decor('hedge',8,3,1,1.6);
  for(const x of [1,2.4,7,8.5]) decor('flowers',x,4.9);
  sign('garden','Giverny',g.garden,'back',3);
  room('salon',g.salon.name,'parlour','keys',5,3,6);
  hang(g.salon.walls,'gilt',0);
  decor('bench',5,3.7);
  sign('jury','The jury',g.salon.text);
  sign('version','Look again',g.salon.caption,'front',8);
  room('refused',g.refused.name,'study','strings');
  hang(g.refused.walls,'wood');
  decor('bench',3,4.6);
  sign('refusals','1863',g.refused.text);
  put('manet','card',g.refused.artist,'front',8,1.5,{text:g.refused.life,url:picture(g.refused.portrait).url});
  room('opening',g.opening.name,'gallery','harp');
  hang(g.opening.walls,'oak');
  decor('bench',7,4.6);
  sign('leroy','A critic laughs',g.opening.text);
  sign('sun','Le Havre',g.opening.caption,'front',8);
  return {id:'demo',name:g.title,rooms,things,seq:0,settings:{time:'day',yard:true,last_place:null}};
}
