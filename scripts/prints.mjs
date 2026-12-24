// Original cut-paper studies. Run from the repo root with PLAYWRIGHT_MODULE.
import {writeFileSync} from 'node:fs';
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
const prints = [];
for (let i=0;i<90;i++) {
  const {jpeg,...entry} = await page.evaluate(i=>{
    let seed=711+i*3097;
    const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const palette=[
      'efe1bd b84b29 e8a538 427675 172f39','ddd6bf 194e79 c15a43 8da09a 202534',
      'efd8b4 d98778 f0be64 664557 2c3743','bed6ca ed7447 eacc84 458d87 153d49',
      'ece8da 464949 aead9d 686960 202322','f3cf92 a53629 f18e28 4b664f 252829',
      'e6d9cd 8c3944 eca38a 5e7293 292845'
    ][Math.floor(r()*7)].split(' ').map(s=>'#'+s);
    const [paper,red,gold,blue,ink]=palette;
    const aspect=[.5,1.5,1,.75,2,1.25,3,.68,1.1,1.65,.85][i%11];
    const c=document.createElement('canvas'), g=c.getContext('2d');
    const width=c.width=Math.round(512*Math.min(1,aspect)),height=c.height=Math.round(512*Math.min(1,1/aspect));
    const box=(color,...args)=>{g.fillStyle=color;g.fillRect(...args)};
    const disc=(color,x,y,a,b=a,angle=0)=>{
      g.fillStyle=color;g.beginPath();g.ellipse(x,y,a,b,angle,0,Math.PI*2);g.fill();
    };
    const poly=(color,...points)=>{
      g.fillStyle=color;g.beginPath();
      for(const [x,y] of points)g.lineTo(x,y);
      g.fill();
    };
    const w=width,h=height,u=Math.min(w,h);
    box(paper,0,0,w,h);
    if(i%5===0){
      box(r()<.5?gold:blue,0,0,w,h);
      disc(paper,w*(.2+.6*r()),h*.28,u*.17);
      for(const [j,color] of [red,blue,ink].entries()){
        const ridge=[];
        for(let x=0;x<w+40;x+=32)ridge.push([x,h*(.42+.17*j+.12*Math.sin(x/90+i*j)+r()*.1)]);
        poly(color,...ridge,[w,h],[0,h]);
      }
      for(let j=0;j<90;j++)box(j%5?blue:paper,r()*w,h*(.82+.18*r()),u*.09*r(),1);
    }else if(i%5===1){
      box(i%2?ink:gold,0,0,w,h);
      for(let j=0;j<10;j++){
        const x=r()*w,y=r()*h,color=palette[Math.floor(5*r())];
        if(j%2)disc(color,x,y,u*(.08+r()*.32));
        else poly(color,[x,y],[r()*w,r()*h],[r()*w,r()*h]);
      }
      for(let k=0;k<8;k++)box(paper,w*.1+k*6,h*.2,2,h*.45);
    }else if(i%5===2){
      box(i%2?paper:blue,0,0,w,h);
      box(ink,0,h*.78,w,h);
      for(let k=0;k<7;k++){
        const x=w*(.08+.84*r()),y=h*(.06+r()*.4);
        poly(ink,[x,y],[w*.5,h*.65],[w*.52,h*.65]);
        for(let a=0;a<6;a++)disc(k%2?red:gold,x,y,u*.09,u*.035,a*.6);
        disc(ink,x,y,u*.028);
      }
      disc(red,w*.5,h*.67,u*.225,h*.19);
      box(red,w*.4,h*.49,w*.2,h*.14);
      for(let j=0;j<6;j++)box(paper,w*.5-u*.14,h*.62+j*.023*h,u*.28,2);
    }else if(i%5===3){
      box(blue,0,0,w,h);
      disc(gold,w*.65,h*.25,u*.14);
      for(let k=0;k<13;k++){
        const x=r()*w-w*.1,y=h*(.22+.04*k+r()*.1),a=w*(.1+.2*r());
        box([red,paper,gold][k%3],x,y,a,h);
        poly(ink,[x,y],[x+a*.6,y-h*.09],[x+a,y]);
        for(let j=0;j<3;j++)box(ink,x+a*(.1+.3*j),y+h*.04,a*.18,h*.09);
      }
    }else{
      box(i%2?red:ink,0,0,w,h);
      for(let k=0;k<4;k++){
        const x=w*r(),y=h*(.07+.45*r()),a=w*(.35+r()*.4);
        g.strokeStyle=[gold,paper,blue,paper][k];g.lineWidth=u*.035;
        for(let j=0;j<5;j++){
          g.beginPath();g.arc(x,y+a,a*(.5+j*.115),Math.PI,2*Math.PI);
          g.lineTo(x+a*(.5+j*.115),h);g.stroke();
        }
      }
    }
    const pixels=g.getImageData(0,0,w,h),d=pixels.data;
    for(let k=0;k<d.length;k+=4){
      const noise=(r()+r()-1)*31;
      for(let j=0;j<3;j++)d[k+j]+=noise;
    }
    g.putImageData(pixels,0,0);
    return {width,height,title:['Tide','Balance','Nasturtiums','Hillside','Arcades'][i%5]+' '+(1+Math.floor(i/5)),jpeg:c.toDataURL('image/jpeg',.84).split(',')[1]};
  },i);
  writeFileSync('public/gallery/'+i+'.jpg',Buffer.from(jpeg,'base64'));
  prints.push(entry);
}
writeFileSync('src/world/prints.json',JSON.stringify(prints,null,2)+'\n');
await browser.close();
