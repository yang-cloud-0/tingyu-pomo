import {Node,Graphics,Color,Layers} from 'cc';
import {World,hash,noise} from './World';
const S=384;
export class WorldPainter {
 private chunks=new Map<string,{node:Node;cx:number;cy:number;version:string}>();
 constructor(private root:Node){}
 get count(){return this.chunks.size;}
 update(world:World,x:number,y:number){const cx=Math.floor(x/S),cy=Math.floor(y/S);const wanted=new Set<string>();const version=Math.floor(world.freeze*6)+':'+world.seed+':'+world.icePatches.length;
  for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=1;dy++){const a=cx+dx,b=cy+dy,key=a+':'+b;wanted.add(key);let c=this.chunks.get(key);if(!c){const n=new Node('chunk '+key);n.layer=Layers.Enum.UI_2D;this.root.addChild(n);n.addComponent(Graphics);c={node:n,cx:a,cy:b,version:''};this.chunks.set(key,c);}c.node.setPosition(a*S-x,b*S-y);if(c.version!==version){this.paint(c.node.getComponent(Graphics)!,world,a,b);c.version=version;}}
  for(const [key,c]of this.chunks)if(!wanted.has(key)){c.node.destroy();this.chunks.delete(key);}
 }
 private paint(g:Graphics,w:World,cx:number,cy:number){g.clear();const seed=w.seed;const rgb=(r:number,b:number,c:number,a=255)=>new Color(r,b,c,a);
  for(let iy=0;iy<12;iy++)for(let ix=0;ix<12;ix++){const x=ix*32,y=iy*32,s=w.sample(cx*S+x+16,cy*S+y+16),v=hash(cx*6+ix,cy*6+iy,seed)*8;
   const dryness=Math.max(0,(.38-s.climate)/.38),snow=Math.max(w.freeze*.85,Math.max(0,(s.climate-.6)/.3));
   const base=[116+(181-116)*dryness,144+(165-144)*dryness,127+(133-127)*dryness];
   const shade=noise((cx*S+x)/380,(cy*S+y)/380,seed+7)*5;
   g.fillColor=rgb(base[0]+(222-base[0])*snow+shade,base[1]+(232-base[1])*snow+shade,base[2]+(232-base[2])*snow+shade);g.rect(x,y,32.5,32.5);g.fill();
  }
  // Continuous polygon banks replace visible square water tiles.
  const period=Math.PI*610,center=(wx:number)=>Math.sin(wx*.0013+seed)*180+Math.sin(wx*.0031)*55;
  const mid=center(cx*S+S/2);const lo=Math.floor((cy*S-mid)/period)-1,hi=Math.ceil(((cy+1)*S-mid)/period)+1;
  const bound=(v:number)=>Math.max(0,Math.min(S,v));
  const river=(band:number,extra:number,factor:number,color:Color)=>{g.fillColor=color;g.moveTo(0,bound(center(cx*S)+band*period-cy*S-(Math.asin(.12+w.sample(cx*S,cy*S).wet*.08)*610+extra)*factor));
   for(let x=0;x<=S;x+=24){const wx=cx*S+x,width=(Math.asin(.12+w.sample(wx,center(wx)+band*period).wet*.08)*610+extra)*factor;g.lineTo(x,bound(center(wx)+band*period-cy*S-width));}
   for(let x=S;x>=0;x-=24){const wx=cx*S+x,width=(Math.asin(.12+w.sample(wx,center(wx)+band*period).wet*.08)*610+extra)*factor;g.lineTo(x,bound(center(wx)+band*period-cy*S+width));}g.close();g.fill();
  };
  for(let band=lo;band<=hi;band++){const frost=Math.max(w.freeze,w.sample(cx*S+190,center(cx*S+190)+band*period).biome==='snow'?1:0);
   river(band,7,1,frost>.5?rgb(201,221,224):rgb(182,184,137));
   river(band,0,1,frost>.01?rgb(168,208,222):rgb(58,126,144));
   if(frost>.01&&frost<.99)river(band,0,1-frost,rgb(58,126,144));
  }
  for(let i=0;i<24;i++){const x=hash(cx*29+i,cy,seed)*S,y=hash(cx,cy*31+i,seed+2)*S,t=w.sample(cx*S+x,cy*S+y);if(!t.water)continue;g.strokeColor=t.ice?rgb(102,151,175,90):rgb(187,224,220,80);g.lineWidth=1;g.moveTo(x-13,y);g.lineTo(x+9,y+3);g.lineTo(x+25,y);if(t.ice){g.moveTo(x+9,y+3);g.lineTo(x+5,y+23);}g.stroke();}

  // Seeded decoration stays in place when revisiting a chunk; it never grows with travel.
  for(let i=0;i<18;i++){const x=40+hash(cx*31+i,cy,seed)*(S-80),y=22+hash(cx,cy*37+i,seed+1)*(S-102),s=w.sample(cx*S+x,cy*S+y),r=hash(cx+i,cy-i,seed+2);if(s.water){if(s.ice&&r>.6){g.fillColor=rgb(199,236,245,210);g.moveTo(x-7,y);g.lineTo(x,y+26);g.lineTo(x+8,y+3);g.close();g.fill();}continue;}
   if(r>.82){g.fillColor=rgb(38,62,53,45);g.ellipse(x+5,y-8,32,12);g.fill();g.fillColor=rgb(103,91,70);g.roundRect(x-3,y-3,7,30,3);g.fill();const snow=s.biome==='snow'||w.freeze>.5;for(let j=0;j<3;j++){g.fillColor=snow?rgb(185+j*20,205+j*15,206+j*13):rgb(51+j*14,100+j*14,70+j*8);g.ellipse(x-10+j*8,y+22+j*12,25-j*4,21-j*3);g.fill();}}
   else if(r>.65){g.fillColor=s.biome==='snow'?rgb(151,175,183):rgb(109,123,111);g.moveTo(x-14,y);g.lineTo(x-9,y+15);g.lineTo(x+5,y+20);g.lineTo(x+15,y+7);g.lineTo(x+12,y-3);g.close();g.fill();g.strokeColor=rgb(218,224,206,140);g.moveTo(x-9,y+15);g.lineTo(x+5,y+20);g.lineTo(x+12,y+8);g.stroke();}
   else{g.strokeColor=s.biome==='snow'?rgb(153,180,183,110):rgb(79,127,68,150);g.lineWidth=1.4;for(let j=0;j<4;j++){g.moveTo(x+j*4,y);g.lineTo(x+j*4-4,y+9+j%2*5);}g.stroke();if(r<.14&&s.biome==='grass'){g.fillColor=rgb(235,221,171);g.circle(x+3,y+11,2.5);g.fill();}}
  }
 }
 destroy(){for(const c of this.chunks.values())c.node.destroy();this.chunks.clear();}
}
