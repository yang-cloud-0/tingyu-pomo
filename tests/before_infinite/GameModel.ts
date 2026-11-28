export type Point = {x:number;y:number};
export type Talent = 'blade'|'body'|'rain'|'heal'|'nova'|'flow';
export const talents:Talent[]=['blade','body','rain','heal','nova','flow'];
export const talentNames:Record<Talent,string>={blade:'剑意',body:'根骨',rain:'雨刃',heal:'回息',nova:'墨潮',flow:'身法'};
export interface Profile {version:1;seq:number;coins:number;kills:number;wins:number;nodes:Record<Talent,number>;run?:RunSave}
export interface Enemy extends Point {id:number;kind:number;hp:number;max:number;state:'move'|'windup'|'recover';timer:number;aim:Point;flash:number}
export interface Bullet extends Point {vx:number;vy:number;life:number;damage:number}
export interface Effect extends Point {kind:string;life:number;max:number;radius:number;text?:string;angle?:number}
export interface RunSave {wave:number;hp:number;x:number;y:number;xp:number;level:number;points:number;power:number;vitality:number;haste:number;kills:number;spawned:number;enemies:Enemy[];elapsed:number}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
export function freshProfile():Profile {return {version:1,seq:0,coins:0,kills:0,wins:0,nodes:{blade:0,body:0,rain:1,heal:1,nova:0,flow:0}};}
export function cost(p:Profile,t:Talent){return (t==='nova'?18:10)*(p.nodes[t]+1);}
export function buy(p:Profile,t:Talent){if(!talents.includes(t)||p.nodes[t]>=5||p.coins<cost(p,t))return false;p.coins-=cost(p,t);p.nodes[t]++;return true;}
export function normalize(raw:unknown):Profile|null {
 if(!raw||typeof raw!=='object')return null;const d=raw as Profile;
 if(d.version!==1||!d.nodes||typeof d.seq!=='number')return null;
 const finite=(v:number,max:number)=>Number.isFinite(v)?Math.floor(clamp(v,0,max)):0;
 const p=freshProfile();p.seq=finite(d.seq,1e9);p.coins=finite(d.coins,1e7);p.kills=finite(d.kills,1e8);p.wins=finite(d.wins,1e7);
 for(const t of talents)p.nodes[t]=finite(d.nodes[t],5);p.nodes.rain=Math.max(1,p.nodes.rain);p.nodes.heal=Math.max(1,p.nodes.heal);
 if(d.run&&validRun(d.run))p.run=d.run;return p;
}
export function validRun(r:RunSave):boolean {
 if(!r||!Array.isArray(r.enemies)||r.enemies.length>20)return false;
 for(const k of ['wave','hp','x','y','xp','level','points','power','vitality','haste','kills','spawned','elapsed'] as const)if(!Number.isFinite(r[k]))return false;
 if(r.wave<1||r.wave>6||r.wave%1||r.level<1||r.level>100||r.hp<=0||r.hp>1000||r.power<0||r.power>100||r.vitality<0||r.vitality>1000||r.haste<0||r.haste>100||r.points<0||r.points>100)return false;
 return r.enemies.every(e=>Number.isFinite(e.id)&&Number.isFinite(e.x)&&Number.isFinite(e.y)&&Number.isFinite(e.hp)&&Number.isFinite(e.max)&&e.max>0&&e.max<1000&&e.hp>=0&&e.hp<=e.max&&[0,1,2].includes(e.kind));
}
export class Model {
 player={x:0,y:0,hp:100,invuln:0,charge:0,charging:false,facing:1};
 enemies:Enemy[]=[];bullets:Bullet[]=[];effects:Effect[]=[];
 poseTimer=0;attackPose='idle';wave=1;spawned=0;kills=0;elapsed=0;xp=0;level=1;points=0;power=0;vitality=0;haste=0;rest=0;
 status:'playing'|'won'|'lost'='playing';cd={light:0,heavy:0,rain:0,heal:0,nova:0,dodge:0};
 private serial=0;private spawnClock=0;private autoClock=0;
 constructor(public profile:Profile,save?:RunSave){
  this.player.hp=this.maxHp;
  if(save&&validRun(save)){
   for(const k of ['wave','spawned','kills','elapsed','xp','level','points','power','vitality','haste'] as const)this[k]=save[k];
   this.player.x=clamp(save.x,-510,510);this.player.y=clamp(save.y,-240,210);this.player.hp=clamp(save.hp,1,this.maxHp);this.player.invuln=1;
   this.enemies=save.enemies.filter(e=>e.hp>0).map(e=>({...e,x:clamp(e.x,-520,520),y:clamp(e.y,-250,220),state:'move',timer:0,aim:{x:e.x,y:e.y},flash:0}));
   this.serial=Math.max(0,...this.enemies.map(e=>e.id));
  }
 }
 get maxHp(){return 100+this.profile.nodes.body*8+this.vitality;}
 get damage(){return 5+this.profile.nodes.blade+this.power+(this.level-1)*.5;}
 get quota(){return 7+this.wave*3;}
 snapshot():RunSave {return JSON.parse(JSON.stringify({wave:this.wave,hp:this.player.hp,x:this.player.x,y:this.player.y,xp:this.xp,level:this.level,points:this.points,power:this.power,vitality:this.vitality,haste:this.haste,kills:this.kills,spawned:this.spawned,enemies:this.enemies,elapsed:this.elapsed}));}
 private fx(kind:string,p:Point,radius:number,life=.4,text?:string){this.effects.push({...p,kind,radius,life,max:life,text});if(this.effects.length>48)this.effects.shift();}
 private hurt(e:Enemy,n:number){if(e.hp<=0)return;e.hp=Math.max(0,e.hp-n);e.flash=.12;this.fx('hit',e,26,.22,String(Math.round(n)));if(!e.hp){this.kills++;this.profile.kills++;this.profile.coins+=e.kind===2?3:2;this.xp++;while(this.xp>=4+this.level){this.xp-=4+this.level;this.level++;this.points++;this.player.hp=Math.min(this.maxHp,this.player.hp+10);this.fx('level',this.player,65,.55);}}}
 spend(which:number){if(this.points<=0||which<1||which>3)return false;this.points--;if(which===1)this.power+=2;if(which===2){this.vitality+=15;this.player.hp=Math.min(this.maxHp,this.player.hp+25);}if(which===3)this.haste+=1;return true;}
 chargeBegin(){if(this.status!=='playing'||this.cd.heavy>0||this.player.charging)return false;this.player.charging=true;this.player.charge=0;return true;}
 cancelCharge(){this.player.charging=false;this.player.charge=0;}
 chargeRelease(){if(!this.player.charging)return false;const tier=this.player.charge>=1.1?2:this.player.charge>=.5?1:0;this.cancelCharge();return this.attack('heavy',tier);}
 attack(skill:keyof Model['cd'],tier=0):boolean {
  if(this.status!=='playing'||this.cd[skill]>0)return false;
  if(skill==='nova'&&!this.profile.nodes.nova)return false;
  if(skill==='heal'){
   if(this.player.hp>=this.maxHp)return false;this.player.hp=Math.min(this.maxHp,this.player.hp+24+this.profile.nodes.heal*6);this.cd.heal=Math.max(5,13-this.profile.nodes.heal);this.fx('heal',this.player,70,.65);return true;
  }
  if(skill==='dodge')return false;
  this.cd[skill]=skill==='light'?.34:skill==='heavy'?.65:skill==='rain'?Math.max(2.5,6-this.profile.nodes.rain*.6-this.haste*.3):Math.max(7,15-this.profile.nodes.nova);
  const radius=skill==='light'?110:skill==='heavy'?140+tier*38:skill==='rain'?230:300;
  const nearest=this.enemies.filter(e=>e.hp>0).sort((a,b)=>distance(a,this.player)-distance(b,this.player))[0];
  const aim=nearest?{x:nearest.x-this.player.x,y:nearest.y-this.player.y}:{x:this.player.facing,y:0};const len=Math.hypot(aim.x,aim.y)||1;
  for(const e of this.enemies){const d=distance(e,this.player);const dot=((e.x-this.player.x)*aim.x+(e.y-this.player.y)*aim.y)/(Math.max(d,1)*len);if(d<radius&&(skill==='rain'||skill==='nova'||dot>-.15))this.hurt(e,this.damage*(skill==='light'?1:skill==='heavy'?1.8+tier*.8:skill==='rain'?1.8:3));}
  this.poseTimer=skill==='heavy'?.42:.28;this.attackPose=skill;this.fx(skill,this.player,radius,skill==='heavy'?.35:.28);this.effects[this.effects.length-1].angle=Math.atan2(aim.y,aim.x)*180/Math.PI;return true;
 }
 dodge(move:Point){if(this.cd.dodge>0||this.status!=='playing')return false;let x=move.x,y=move.y;const len=Math.hypot(x,y);if(len){x/=len;y/=len;}else{x=this.player.facing;y=0;}this.cancelCharge();this.player.x=clamp(this.player.x+x*100,-510,510);this.player.y=clamp(this.player.y+y*100,-240,210);this.player.invuln=.38;this.cd.dodge=Math.max(.4,1-this.profile.nodes.flow*.1);this.fx('dodge',this.player,45);return true;}
 step(dt:number,move:Point,auto=true){
  dt=clamp(dt,0,.05);if(this.status!=='playing')return;this.elapsed+=dt;this.poseTimer=Math.max(0,this.poseTimer-dt);
  for(const k of Object.keys(this.cd) as (keyof Model['cd'])[])this.cd[k]=Math.max(0,this.cd[k]-dt);
  this.player.invuln=Math.max(0,this.player.invuln-dt);const len=Math.hypot(move.x,move.y)||1,speed=this.player.charging?70:230;
  this.player.x=clamp(this.player.x+move.x/Math.max(1,len)*speed*dt,-510,510);this.player.y=clamp(this.player.y+move.y/Math.max(1,len)*speed*dt,-240,210);if(move.x)this.player.facing=move.x>0?1:-1;
  if(this.player.charging)this.player.charge=Math.min(1.4,this.player.charge+dt);
  this.autoClock-=dt;if(auto&&!this.player.charging&&this.autoClock<=0&&this.enemies.some(e=>e.hp>0&&distance(e,this.player)<100)){this.attack('light');this.autoClock=.38;}
  this.spawnClock-=dt;
  if(this.spawned<this.quota&&this.spawnClock<=0&&this.enemies.length<14){const a=Math.random()*Math.PI*2;const kind=this.spawned%4===3?2:this.spawned%3===1?1:0;const hp=(kind===2?25:kind===1?12:9)+this.wave*3;const x=Math.cos(a)*480,y=Math.sin(a)*220;this.enemies.push({id:++this.serial,x,y,kind,hp,max:hp,state:'move',timer:0,aim:{x,y},flash:0});this.spawned++;this.spawnClock=Math.max(.55,1.4-this.wave*.1);}
  for(const e of this.enemies){if(e.hp<=0)continue;e.flash=Math.max(0,e.flash-dt);const d=distance(e,this.player),range=e.kind===1?340:e.kind===2?115:70;
   if(e.state==='move'){if(d>range){const speed=e.kind===2?46:75+this.wave*4;e.x+=(this.player.x-e.x)/(d||1)*speed*dt;e.y+=(this.player.y-e.y)/(d||1)*speed*dt;}else{e.state='windup';e.timer=e.kind===2?1.1:e.kind===1?.8:.65;e.aim={x:this.player.x,y:this.player.y};}}
   else if(e.state==='windup'){e.timer-=dt;if(e.timer<=0){if(e.kind===1){this.fx('enemy_wave',e,70,.4);const l=distance(e,e.aim)||1;this.bullets.push({x:e.x,y:e.y,vx:(e.aim.x-e.x)/l*210,vy:(e.aim.y-e.y)/l*210,life:4,damage:9+this.wave});}else{this.fx(e.kind===2?'enemy_heavy':'enemy_slash',e.aim,e.kind===2?100:60,.36);if(distance(this.player,e.aim)<(e.kind===2?100:60))this.damagePlayer(e.kind===2?18:9);}e.state='recover';e.timer=.8;}}
   else{e.timer-=dt;if(e.timer<=0)e.state='move';}
  }
  for(const b of this.bullets){b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;if(distance(b,this.player)<22){this.damagePlayer(b.damage);b.life=0;}}
  this.bullets=this.bullets.filter(b=>b.life>0);if(this.bullets.length>50)this.bullets.splice(0,this.bullets.length-50);
  this.enemies=this.enemies.filter(e=>e.hp>0);for(const f of this.effects)f.life-=dt;this.effects=this.effects.filter(f=>f.life>0);
  if(this.spawned>=this.quota&&!this.enemies.length){this.rest+=dt;if(this.rest>2.5){if(this.wave===6){this.status='won';this.profile.wins++;this.profile.coins+=20;delete this.profile.run;}else{this.wave++;this.spawned=0;this.rest=0;this.player.hp=Math.min(this.maxHp,this.player.hp+15);}}}
 }
 private damagePlayer(n:number){if(this.player.invuln>0)return;this.player.hp=Math.max(0,this.player.hp-n);this.player.invuln=.75;this.cancelCharge();this.fx('hurt',this.player,35,.4);if(!this.player.hp){this.status='lost';delete this.profile.run;}}
}
