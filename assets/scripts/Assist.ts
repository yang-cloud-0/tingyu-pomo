import {Model,Point,distance} from './GameModel';

/** Local gameplay AI: no network, no language model, no user data upload. */
export class AdaptiveDirector {
 pressure=.35;factor=1;reason='适应中';private hp=100;private kills=0;private clock=0;private injury=0;private defeated=0;
 step(dt:number,m:Model,enabled:boolean){
  this.injury+=Math.max(0,this.hp-m.player.hp);this.defeated+=Math.max(0,m.kills-this.kills);this.hp=m.player.hp;this.kills=m.kills;this.clock+=dt;
  if(!enabled||m.mode==='ranked'){m.difficulty=1;this.reason=m.mode==='ranked'?'排位固定强度':'固定强度';return;}
  if(this.clock<2)return;
  const danger=Math.min(1,this.injury/25+(1-m.player.hp/m.maxHp)*.85+Math.min(1,m.enemies.length/12)*.2);
  this.pressure=this.pressure*.7+danger*.3;
  const target=this.pressure>.55?.76:this.pressure<.25&&this.defeated>2?1.16:1;
  this.factor+=Math.max(-.08,Math.min(.08,target-this.factor));m.difficulty=this.factor;
  this.reason=this.factor<.93?'舒缓 · 留出回息窗口':this.factor>1.06?'突破 · 增加来敌压力':'均衡 · 跟随你的节奏';
  this.injury=0;this.defeated=0;this.clock=0;
 }
}

export class AutoPilot {
 private turn=0;
 plan(dt:number,m:Model):Point {
  this.turn+=dt;const p=m.player,near=m.enemies.filter(e=>e.hp>0).sort((a,b)=>distance(a,p)-distance(b,p));
  if(p.hp<m.maxHp*.65)m.attack('heal');
  if(m.points)m.spend(p.hp<m.maxHp*.5?2:m.haste<2?3:1);
  let x=Math.cos(this.turn*.23),y=Math.sin(this.turn*.23),danger=false;
  const target=near[0];
  if(target){const d=distance(target,p)||1;const approach=d>170?1:d<95?-1:0;const tx=(target.x-p.x)/d,ty=(target.y-p.y)/d;
   x=tx*approach-ty*.75;y=ty*approach+tx*.75;
   if(d<230)m.attack('rain');if(d<225&&near.length>1){m.attack('frost');m.attack('flame');}
   if(d<300&&near.length>2)m.attack('nova');if(d<480)m.attack('storm');
   if(d<115&&!p.charging)m.attack('light');
   if(d<190&&!p.charging&&m.cd.heavy<=0)m.chargeBegin();
   if(p.charging&&(p.charge>=1.1||d>260))m.chargeRelease();
  }else m.cancelCharge();
  for(const e of near){if(e.state!=='windup')continue;const d=distance(p,e.aim),r=e.kind===2||e.kind===5?145:100;if(d<r){x+=(p.x-e.aim.x)/(d||1)*3;y+=(p.y-e.aim.y)/(d||1)*3;if(d<5){x+=2;y+=1;}danger=true;}}
  for(const b of m.bullets){const d=distance(b,p);if(d<110){x+=(p.x-b.x)/(d||1)*2;y+=(p.y-b.y)/(d||1)*2;danger=true;}}
  const length=Math.hypot(x,y)||1;const move={x:x/length,y:y/length};
  if(danger&&m.cd.dodge<=0)m.dodge(move);
  return move;
 }
}

/** Substeps preserve hit windows, collision and cooldowns at 2/3/4x. */
export function advance(m:Model,realDt:number,speed:number,manual:Point,auto:boolean,pilot:AutoPilot|null,director:AdaptiveDirector,adaptive:boolean){
 let remaining=Math.min(.1,Math.max(0,realDt))*Math.max(1,Math.min(4,speed)),move=manual;
 while(remaining>1e-7&&m.status==='playing'){const step=Math.min(1/60,remaining);if(pilot)move=pilot.plan(step,m);m.step(step,move,auto);director.step(step,m,adaptive);remaining-=step;}
 return move;
}
