import {World,WorldSave} from './World';
import type {RankProfile} from './Ranked';
import {normalizeRouteRecord, RELICS, TrialRoute} from './TrialRoute';
import type {RouteRecord, RouteSave} from './TrialRoute';
export type Point = {x:number;y:number};
export type Talent = 'blade'|'body'|'rain'|'heal'|'nova'|'flow';
export const talents:Talent[]=['blade','body','rain','heal','nova','flow'];
export const talentNames:Record<Talent,string>={blade:'剑意',body:'根骨',rain:'雨刃',heal:'回息',nova:'墨潮',flow:'身法'};
export interface Profile {version:1;seq:number;coins:number;kills:number;wins:number;nodes:Record<Talent,number>;loadout?:string[];run?:RunSave;settings?:{speed:number;takeover:boolean;adaptive:boolean;mood:string};memberUntil?:number;rank?:RankProfile;expedition?:RouteRecord}
export interface Enemy extends Point {id:number;kind:number;hp:number;max:number;state:'move'|'windup'|'recover';timer:number;aim:Point;flash:number;frozenUntil?:number;burnUntil?:number;burnTick?:number;routeGuard?:boolean}
export interface Bullet extends Point {vx:number;vy:number;life:number;damage:number}
export interface Effect extends Point {kind:string;life:number;max:number;radius:number;text?:string;angle?:number}
export interface Shrine extends Point {id:number;kind:'heal'|'haste'|'pulse';progress:number;life:number}
export type RunMode = 'explore'|'ranked'|'expedition';
export interface RunSave {wave:number;hp:number;x:number;y:number;xp:number;level:number;points:number;power:number;vitality:number;haste:number;kills:number;spawned:number;enemies:Enemy[];elapsed:number;cooldowns?:Record<string,number>;world?:WorldSave;mode?:RunMode;route?:RouteSave;rankId?:string;rankTarget?:number;combo?:number;bestCombo?:number;comboUntil?:number;rival?:RunSave}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
export function enemyWindup(e:Enemy) {
 return e.routeGuard&&e.hp<=e.max/2 ? .72 : e.kind===2||e.kind===5 ? 1.1 : e.kind===1||e.kind===4 ? .8 : e.kind===3 ? .45 : .65;
}
export function freshProfile():Profile {return {version:1,seq:0,coins:0,kills:0,wins:0,nodes:{blade:0,body:0,rain:1,heal:1,nova:0,flow:0}};}
export function cost(p:Profile,t:Talent){return (t==='nova'?18:10)*(p.nodes[t]+1);}
export function buy(p:Profile,t:Talent){if(!talents.includes(t)||p.nodes[t]>=5||p.coins<cost(p,t))return false;p.coins-=cost(p,t);p.nodes[t]++;return true;}
export function normalize(raw:unknown):Profile|null {
 if(!raw||typeof raw!=='object')return null;const d=raw as Profile;
 if(d.version!==1||!d.nodes||typeof d.seq!=='number')return null;
 const finite=(v:number,max:number)=>Number.isFinite(v)?Math.floor(clamp(v,0,max)):0;
 const p=freshProfile();p.seq=finite(d.seq,1e9);p.coins=finite(d.coins,1e7);p.kills=finite(d.kills,1e8);p.wins=finite(d.wins,1e7);
 if(Array.isArray(d.loadout)){const valid=['rain','heal','nova','frost','flame','storm'];const selected=d.loadout.filter((v,i,a)=>valid.includes(v)&&a.indexOf(v)===i).slice(0,3);for(const v of valid)if(selected.length<3&&!selected.includes(v))selected.push(v);p.loadout=selected;}
 for(const t of talents)p.nodes[t]=finite(d.nodes[t],5);p.nodes.rain=Math.max(1,p.nodes.rain);p.nodes.heal=Math.max(1,p.nodes.heal);
 if(d.settings)p.settings={speed:[1,2,3,4].includes(d.settings.speed)?d.settings.speed:1,takeover:!!d.settings.takeover,adaptive:d.settings.adaptive!==false,mood:['wander','warm','rainy','frost'].includes(d.settings.mood)?d.settings.mood:'wander'};
 p.memberUntil=finite(d.memberUntil||0,1e14);
 if(d.expedition)p.expedition=normalizeRouteRecord(d.expedition);
 if(d.rank){const r=d.rank;p.rank={rating:Math.max(800,finite(r.rating,5000)),best:finite(r.best,1e7),matches:finite(r.matches,1e7),wins:finite(r.wins,1e7),history:Array.isArray(r.history)?r.history.filter(h=>h&&typeof h.id==='string'&&Number.isFinite(h.score)&&Number.isFinite(h.delta)&&Number.isFinite(h.target)&&Number.isFinite(h.at)).slice(0,12):[]};}
 if(d.run&&validRun(d.run))p.run=d.run;return p;
}
export function validRun(r:RunSave):boolean {
 if(!r||!Array.isArray(r.enemies)||r.enemies.length>20)return false;
 for(const k of ['wave','hp','x','y','xp','level','points','power','vitality','haste','kills','spawned','elapsed'] as const)if(!Number.isFinite(r[k]))return false;
 if(r.wave<1||r.wave>9999||r.wave%1||r.level<1||r.level>10000||r.hp<=0||r.hp>1000000||r.power<0||r.power>10000||r.vitality<0||r.vitality>100000||r.haste<0||r.haste>100||r.points<0||r.points>10000)return false;
 return r.enemies.every(e=>Number.isFinite(e.id)&&Number.isFinite(e.x)&&Number.isFinite(e.y)&&Number.isFinite(e.hp)&&Number.isFinite(e.max)&&e.max>0&&e.max<1000000&&e.hp>=0&&e.hp<=e.max&&[0,1,2,3,4,5].includes(e.kind));
}
export class Model {
 player={x:0,y:0,hp:100,invuln:0,charge:0,charging:false,facing:1};
 world:World;enemies:Enemy[]=[];bullets:Bullet[]=[];effects:Effect[]=[];
 combo=0;bestCombo=0;comboUntil=0;
 comboStep=0;comboWindow=-1;comboFlowUntil=-1;hasteUntil=-1;
 poseTimer=0;attackPose='idle';wave=1;spawned=0;kills=0;elapsed=0;xp=0;level=1;points=0;power=0;vitality=0;haste=0;rest=0;
 rivalSave?:RunSave;mode:RunMode='explore';rankId='';rankTarget=180;difficulty=1;
 route?:TrialRoute;
 shrine?:Shrine;
 status:'playing'|'won'|'lost'='playing';cd={light:0,heavy:0,rain:0,heal:0,nova:0,dodge:0,frost:0,flame:0,storm:0};
 private serial=0;private spawnClock=0;private autoClock=0;private assaultClock=0;private shrineClock=10;
 constructor(public profile:Profile,save?:RunSave){
  this.world=new World(undefined,save?.world);this.player.hp=this.maxHp;
  if(save&&validRun(save)){
   this.rivalSave=save.rival&&validRun({...save.rival,hp:Math.max(1,save.rival.hp)})?save.rival:undefined;this.combo=save.combo||0;this.bestCombo=save.bestCombo||0;this.comboUntil=save.comboUntil||0;
   this.mode=save.mode==='ranked'||save.mode==='expedition'?save.mode:'explore';this.rankId=save.rankId||'';this.rankTarget=save.rankTarget||180;
   if(this.mode==='expedition')this.route=new TrialRoute(save.route);
   for(const k of ['wave','spawned','kills','elapsed','xp','level','points','power','vitality','haste'] as const)this[k]=save[k];
   this.player.x=save.x;this.player.y=save.y;this.player.hp=clamp(save.hp,1,this.maxHp);this.player.invuln=1;
   this.enemies=save.enemies.filter(e=>e.hp>0).map(e=>({...e,x:e.x,y:e.y,state:'move',timer:0,aim:{x:e.x,y:e.y},flash:0,routeGuard:!!e.routeGuard&&this.route?.phase==='fight'}));
   this.serial=Math.max(0,...this.enemies.map(e=>e.id));if(save.cooldowns)for(const k of Object.keys(this.cd) as (keyof Model['cd'])[]){const value=save.cooldowns[k];if(Number.isFinite(value))this.cd[k]=clamp(value,0,30);}
  }
 }
 get maxHp(){return 100+this.profile.nodes.body*8+this.vitality;}
 get damage(){return (5+this.profile.nodes.blade+this.power+(this.level-1)*.5)*(this.route?.has('edge')?1.25:1);}
 get quota(){return 7+this.wave*3;}
 snapshot():RunSave {return JSON.parse(JSON.stringify({wave:this.wave,hp:this.player.hp,x:this.player.x,y:this.player.y,xp:this.xp,level:this.level,points:this.points,power:this.power,vitality:this.vitality,haste:this.haste,kills:this.kills,spawned:this.spawned,enemies:this.enemies,elapsed:this.elapsed,cooldowns:this.cd,world:this.world.snapshot(),mode:this.mode,route:this.route?.snapshot(),rankId:this.rankId,rankTarget:this.rankTarget,combo:this.combo,bestCombo:this.bestCombo,comboUntil:this.comboUntil,rival:this.rivalSave}));}

 startExpedition() {
  this.mode = 'expedition';
  this.route = new TrialRoute();
 }

 selectRelic(id:string) {
  if(this.status !== 'playing') return false;
  const choice = this.route?.select(id);
  if(!choice) return false;
  if(choice === 'spring') this.player.hp = Math.min(this.maxHp, this.player.hp + 45);
  this.fx('level', this.player, 72, .7, RELICS[choice].name);
  return true;
 }

 private finishExpedition(won:boolean) {
  if(!this.route || this.status !== 'playing') return;
  const record = this.profile.expedition ?? normalizeRouteRecord();
  record.attempts++;
  record.farthest = Math.max(record.farthest, this.route.cleared);
  if(won) {
   record.clears++;
   const duration = Math.max(1, Math.ceil(this.elapsed));
   record.bestTime = record.bestTime ? Math.min(record.bestTime, duration) : duration;
   this.profile.coins += 36;
   this.profile.wins++;
  }
  this.profile.expedition = record;
  this.status = won ? 'won' : 'lost';
  delete this.profile.run;
 }

 private advanceExpedition(dt:number) {
  const route = this.route;
  if(!route) return;
  route.tick(dt, this.player);
  if(route.phase === 'complete') {
   this.finishExpedition(true);
   return;
  }
  if(route.phase === 'fight' && !this.enemies.some(e=>e.routeGuard&&e.hp>0)) {
   const x = route.marker.x + 90;
   const y = route.marker.y + 55;
   const hp = 48;
   this.enemies.push({id:++this.serial,x,y,kind:5,hp,max:hp,state:'move',timer:0,aim:{x,y},flash:0,routeGuard:true});
  }
  if(route.chapter !== 3 || route.phase !== 'hold') return;
  this.assaultClock -= dt;
  if(this.assaultClock > 0 || this.enemies.length >= 17) return;
  this.assaultClock = 3.5;
  const angle = this.elapsed * 1.77;
  const x = route.marker.x + Math.cos(angle) * 255;
  const y = route.marker.y + Math.sin(angle) * 255;
  this.enemies.push({id:++this.serial,x,y,kind:3,hp:18,max:18,state:'move',timer:0,aim:{x,y},flash:0});
 }

 private nearestEnemy() {
  let nearest:Enemy|undefined;
  let limit = Infinity;
  for(const enemy of this.enemies) {
   if(enemy.hp <= 0) continue;
   const dx = enemy.x - this.player.x;
   const dy = enemy.y - this.player.y;
   const squared = dx*dx + dy*dy;
   if(squared < limit) {
    limit = squared;
    nearest = enemy;
   }
  }
  return nearest;
 }

 private moveEnemy(e:Enemy,dt:number) {
  const d=distance(e,this.player);
  const big=e.kind===2||e.kind===5;
  const ranged=e.kind===1||e.kind===4;
  const enrage=e.routeGuard&&e.hp<=e.max/2;
  const range=ranged?340:big?115:e.kind===3?140:70;
  if(e.state==='move'){
   if(d>range){
    const speed=enrage?82:big?46:e.kind===3?145:75+Math.min(40,this.wave*4);
    e.x+=(this.player.x-e.x)/(d||1)*speed*dt;
    e.y+=(this.player.y-e.y)/(d||1)*speed*dt;
    return;
   }
   e.state='windup';
   e.timer=enemyWindup(e);
   e.aim={x:this.player.x,y:this.player.y};
   return;
  }
  e.timer-=dt;
  if(e.timer>0)return;
  if(e.state==='recover'){
   e.state='move';
   return;
  }
  if(ranged){
   this.fx('enemy_wave',e,70,.4);
   const angle=Math.atan2(e.aim.y-e.y,e.aim.x-e.x);
   for(const offset of e.kind===4?[-.22,0,.22]:[0]){
    this.bullets.push({x:e.x,y:e.y,vx:Math.cos(angle+offset)*210,vy:Math.sin(angle+offset)*210,life:4,damage:9+Math.min(10,this.wave)});
   }
  }else{
   if(e.kind===3){e.x=e.aim.x;e.y=e.aim.y;}
   const radius=big?100:60;
   this.fx(e.kind===5?'lightning':big?'enemy_heavy':'enemy_slash',e.aim,radius,.36);
   if(distance(this.player,e.aim)<radius)this.damagePlayer(enrage?22:big?18:9);
  }
  e.state='recover';
  e.timer=enrage?.58:.8;
 }
 private fx(kind:string,p:Point,radius:number,life=.4,text?:string){this.effects.push({...p,kind,radius,life,max:life,text});if(this.effects.length>48)this.effects.shift();}
 private hurt(e:Enemy,n:number){if(e.hp<=0)return;e.hp=Math.max(0,e.hp-n);e.flash=.12;this.fx('hit',e,26,.22,String(Math.round(n)));if(!e.hp){this.kills++;this.profile.kills++;this.profile.coins+=e.routeGuard?12:e.kind===2?3:2;
 if(e.routeGuard)this.route?.defeatGuard();
 this.combo=this.elapsed<=this.comboUntil?this.combo+1:1;this.bestCombo=Math.max(this.bestCombo,this.combo);this.comboUntil=this.elapsed+4;
 if(this.combo%5===0)this.profile.coins+=2;
 if(this.kills%8===0){this.points++;this.profile.coins+=8;this.fx('bounty',this.player,90,.8,'悬赏完成 +8');}
 this.xp++;while(this.xp>=4+this.level){this.xp-=4+this.level;this.level++;this.points++;this.player.hp=Math.min(this.maxHp,this.player.hp+10);this.fx('level',this.player,65,.55);}}}
 spend(which:number){if(this.route?.waiting||this.points<=0||![1,2,3].includes(which))return false;this.points--;if(which===1)this.power+=2;if(which===2){this.vitality+=15;this.player.hp=Math.min(this.maxHp,this.player.hp+25);}if(which===3)this.haste+=1;return true;}
 chargeBegin(){if(this.status!=='playing'||this.route?.waiting||this.cd.heavy>0||this.player.charging)return false;this.player.charging=true;this.player.charge=0;return true;}
 cancelCharge(){this.player.charging=false;this.player.charge=0;}
 chargeRelease(){if(!this.player.charging)return false;const tier=this.player.charge>=1.1?2:this.player.charge>=.5?1:0;this.cancelCharge();return this.attack('heavy',tier);}
 attack(skill:keyof Model['cd'],tier=0):boolean {
  if(this.status!=='playing'||this.route?.waiting||this.cd[skill]>0)return false;
  const cooldown = this.route?.has('tempo') ? .8 : 1;
  if(skill==='nova'&&!this.profile.nodes.nova)return false;
  if((skill==='flame'&&this.level<2)||(skill==='frost'&&this.level<3)||(skill==='storm'&&this.level<5))return false;
  if(skill==='frost'||skill==='flame'||skill==='storm'){
   this.cd[skill]=(skill==='flame'?6:skill==='frost'?8:11)*cooldown;
   const wet=this.world.weather==='rain'||this.world.weather==='storm';
   let targets=this.enemies.filter(e=>e.hp>0&&distance(e,this.player)<(skill==='storm'?480:230));
   if(skill==='storm')targets=targets.sort((a,b)=>distance(a,this.player)-distance(b,this.player)).slice(0,3);
   for(const e of targets){
    const wasFrozen=(e.frozenUntil||0)>this.elapsed;
    if(skill==='frost')e.frozenUntil=this.elapsed+2.2;
    if(skill==='flame'){e.burnUntil=this.elapsed+(wet?1.5:4);e.burnTick=0;}
    this.hurt(e,this.damage*(skill==='storm'?(wet||wasFrozen?3.5:2.5):skill==='flame'?(wet?.8:1.5):1.25));
    if(skill==='flame'&&wasFrozen&&e.hp>0){e.frozenUntil=0;this.hurt(e,this.damage*.6);this.fx('hit',e,54,.35,'碎冰');}
    if(skill==='storm'){
     this.fx('lightning',e,60,.45);
     if(wet||wasFrozen){
      let chained=0;
      for(const other of this.enemies){
       if(other!==e&&other.hp>0&&distance(other,e)<165&&chained<2){
        chained++;
        this.hurt(other,this.damage*.8);
        this.fx('lightning',other,45,.32,'感电');
       }
      }
     }
    }
   }
   if(skill==='frost')this.world.icePatches.push({x:this.player.x,y:this.player.y,life:20});
   this.fx(skill,this.player,skill==='storm'?190:220,.5);return true;
  }
  if(skill==='heal'){
   if(this.player.hp>=this.maxHp)return false;this.player.hp=Math.min(this.maxHp,this.player.hp+24+this.profile.nodes.heal*6+(this.route?.has('spring')?15:0));this.cd.heal=Math.max(5,13-this.profile.nodes.heal);this.fx('heal',this.player,70,.65);return true;
  }
  if(skill==='dodge')return false;
  let lightMul=1,lightCd=.32,lightRadius=112,stepIdx=0;
  if(skill==='light'){
   stepIdx=this.comboWindow>0&&this.elapsed<=this.comboWindow?(this.comboStep+1)%3:0;
   this.comboStep=stepIdx;
   this.comboWindow=this.elapsed+1.05;
   if(stepIdx===1){lightMul=1.15;lightRadius=118;}
   else if(stepIdx===2){
    lightMul=1.5;lightCd=.38;lightRadius=134;
    this.comboFlowUntil=this.elapsed+1.2;
    for(const k of ['rain','heal','nova','frost','flame','storm'] as const)this.cd[k]=Math.max(0,this.cd[k]-.4);
   }
  }
  this.cd[skill]=(skill==='light'?lightCd:skill==='heavy'?.65:skill==='rain'?Math.max(2.5,6-this.profile.nodes.rain*.6-this.haste*.3):Math.max(7,15-this.profile.nodes.nova))*cooldown;
  const radius=skill==='light'?lightRadius:skill==='heavy'?145+tier*40:skill==='rain'?230:300;
  const nearest=this.nearestEnemy();
  const aim=nearest?{x:nearest.x-this.player.x,y:nearest.y-this.player.y}:{x:this.player.facing,y:0};const len=Math.hypot(aim.x,aim.y)||1;
  if(Math.abs(aim.x)>.01)this.player.facing=aim.x>0?1:-1;
  if(skill==='light'&&stepIdx===2){const stepDist=nearest?Math.min(14,Math.max(0,len-26)):14;this.player.x+=aim.x/len*stepDist;this.player.y+=aim.y/len*stepDist;}
  for(const e of this.enemies){
   const d=distance(e,this.player);const dot=((e.x-this.player.x)*aim.x+(e.y-this.player.y)*aim.y)/(Math.max(d,1)*len);
   if(d<radius&&(skill==='rain'||skill==='nova'||dot>-.15)){
    const wasFrozen=(e.frozenUntil||0)>this.elapsed;
    this.hurt(e,this.damage*(skill==='light'?lightMul:skill==='heavy'?1.8+tier*.8:skill==='rain'?1.85:3));
    if(skill==='heavy'&&wasFrozen&&e.hp>0){e.frozenUntil=0;this.hurt(e,this.damage*.6);this.fx('hit',e,58,.36,'碎冰');}
    if(e.hp>0){
     e.state='recover';e.timer=skill==='heavy'?.7:skill==='nova'?.9:skill==='rain'?.35:.16;
     const push=skill==='heavy'?28+tier*10:skill==='nova'?42:skill==='light'&&stepIdx===2?22:9;
     const ex=e.x-this.player.x,ey=e.y-this.player.y,ed=Math.hypot(ex,ey)||1;
     e.x+=ex/ed*push;e.y+=ey/ed*push;
    }
   }
  }
  if(skill==='nova'){
   let cleared=0;
   for(const b of this.bullets)if(distance(b,this.player)<radius){b.life=0;cleared++;}
   if(cleared>0){this.bullets=this.bullets.filter(b=>b.life>0);this.fx('level',this.player,120,.45,'清弹 ×'+cleared);}
  }
  if(skill==='heavy'&&this.shrine&&distance(this.shrine,this.player)<120)this.claimShrine();
  this.poseTimer=skill==='heavy'?.42:.28;
  this.attackPose=skill==='light'?'light'+stepIdx:skill;
  this.fx(skill==='light'&&stepIdx===2?'combo_finisher':skill,this.player,radius,skill==='heavy'?.35:.28);
  this.effects[this.effects.length-1].angle=Math.atan2(aim.y,aim.x)*180/Math.PI;return true;
 }
 dodge(move:Point){if(this.cd.dodge>0||this.status!=='playing'||this.route?.waiting)return false;let x=move.x,y=move.y;const len=Math.hypot(x,y);if(len){x/=len;y/=len;}else{x=this.player.facing;y=0;}this.cancelCharge();this.player.x+=x*100;this.player.y+=y*100;this.poseTimer=.32;this.attackPose='dodge';this.player.invuln=.38;this.cd.dodge=Math.max(.4,1-this.profile.nodes.flow*.1);this.fx('dodge',this.player,45);return true;}
 private claimShrine(){
  const s=this.shrine;if(!s)return;this.shrine=undefined;
  if(s.kind==='heal'){this.player.hp=Math.min(this.maxHp,this.player.hp+28);this.fx('heal',this.player,92,.65,'灵泉 +28');}
  else if(s.kind==='haste'){this.hasteUntil=this.elapsed+8;this.fx('level',this.player,92,.65,'墨韵迅捷');}
  else{this.profile.coins+=6;this.fx('nova',this.player,190,.55,'破阵清波 +6');for(const e of this.enemies){if(e.hp>0&&distance(e,this.player)<220){this.hurt(e,this.damage*1.8);if(e.hp>0){const dx=e.x-this.player.x,dy=e.y-this.player.y,d=Math.hypot(dx,dy)||1;e.x+=dx/d*55;e.y+=dy/d*55;}}}}
 }
 step(dt:number,move:Point,auto=true){
  dt=clamp(dt,0,.05);if(this.status!=='playing'||this.route?.waiting)return;this.elapsed+=dt;if(this.elapsed>this.comboUntil)this.combo=0;this.world.step(dt);this.poseTimer=Math.max(0,this.poseTimer-dt);
  const cdRate=this.hasteUntil>this.elapsed?1.45:1;
  for(const k of Object.keys(this.cd) as (keyof Model['cd'])[])this.cd[k]=Math.max(0,this.cd[k]-dt*cdRate);
  this.player.invuln=Math.max(0,this.player.invuln-dt);const ground=this.world.sample(this.player.x,this.player.y);const len=Math.hypot(move.x,move.y)||1,speed=(this.player.charging?70:230*(this.route?.has('stride')?1.18:1))*(ground.water&&!ground.ice?.65:ground.ice?1.15:1);
  this.player.x=this.player.x+move.x/Math.max(1,len)*speed*dt;this.player.y=this.player.y+move.y/Math.max(1,len)*speed*dt;if(move.x)this.player.facing=move.x>0?1:-1;
  if(this.player.charging)this.player.charge=Math.min(1.4,this.player.charge+dt*(this.elapsed<=this.comboFlowUntil?1.4:1));
  if(this.mode!=='ranked'){
   if(this.shrine){
    this.shrine.life-=dt;
    if(distance(this.shrine,this.player)<=68){this.shrine.progress+=dt;if(this.shrine.progress>=1.1)this.claimShrine();}
    if(this.shrine&&this.shrine.life<=0)this.shrine=undefined;
   }else{
    this.shrineClock-=dt;
    if(this.shrineClock<=0){
     this.shrineClock=20;
     const a=((Math.sin((this.wave*37+this.elapsed)*73.1+this.world.seed)*43758.5453)%1+1)%1*Math.PI*2;
     const kinds:Shrine['kind'][]=['heal','haste','pulse'];
     const kind=kinds[(this.wave+this.kills)%3];
     this.shrine={id:++this.serial,x:this.player.x+Math.cos(a)*285,y:this.player.y+Math.sin(a)*245,kind,progress:0,life:22};
    }
   }
  }
  this.advanceExpedition(dt);
  if(this.status!=='playing'||this.route?.waiting)return;
  this.autoClock-=dt;if(auto&&!this.player.charging&&this.autoClock<=0&&this.enemies.some(e=>e.hp>0&&distance(e,this.player)<100)){this.attack('light');this.autoClock=.38;}
  this.spawnClock-=dt;
  if(this.spawned<this.quota&&this.spawnClock<=0&&this.enemies.length<18){const a=((Math.sin((this.spawned+this.wave*73)*127.1+this.world.seed)*43758.5453)%1+1)%1*Math.PI*2;const terrain=this.world.sample(this.player.x,this.player.y);const choices=terrain.biome==='snow'||this.world.weather==='snow'?[0,2,4,4,5]:terrain.biome==='dry'||this.world.weather==='heat'?[0,1,3,3,2]:[0,1,2,3,4,5];const kind=choices[(this.spawned+this.wave)%choices.length];const hp=(kind===2||kind===5?25:kind===1||kind===4?14:9)+this.wave*3;const x=this.player.x+Math.cos(a)*650,y=this.player.y+Math.sin(a)*440;this.enemies.push({id:++this.serial,x,y,kind,hp,max:hp,state:'move',timer:0,aim:{x,y},flash:0});this.spawned++;this.spawnClock=Math.max(.45,(1.4-this.wave*.1)/this.difficulty);}
  for(const e of this.enemies){
   if(e.hp<=0)continue;
   if(e.burnUntil&&e.burnUntil>this.elapsed){
    e.burnTick=(e.burnTick||0)-dt;
    if(e.burnTick<=0){this.hurt(e,this.damage*.35);e.burnTick=.5;}
   }
   if(e.hp<=0||this.route?.waiting||((e.frozenUntil||0)>this.elapsed))continue;
   e.flash=Math.max(0,e.flash-dt);
   this.moveEnemy(e,dt);
  }
  for(const b of this.bullets){b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;if(distance(b,this.player)<22){this.damagePlayer(b.damage);b.life=0;}}
  this.bullets=this.bullets.filter(b=>b.life>0);if(this.bullets.length>50)this.bullets.splice(0,this.bullets.length-50);
  this.enemies=this.enemies.filter(e=>e.hp>0&&(e.routeGuard||distance(e,this.player)<1800));for(const f of this.effects)f.life-=dt;this.effects=this.effects.filter(f=>f.life>0);
  if(this.spawned>=this.quota&&!this.enemies.length){this.rest+=dt;if(this.rest>2.5){if(this.wave%6===0){this.profile.wins++;this.profile.coins+=20;}this.wave++;this.spawned=0;this.rest=0;this.player.hp=Math.min(this.maxHp,this.player.hp+15);}}
  if(this.mode==='ranked'&&this.elapsed>=90&&this.status==='playing'){this.status='won';delete this.profile.run;}
 }
 private damagePlayer(n:number){if(this.player.invuln>0||this.status!=='playing'||this.route?.waiting)return;this.player.hp=Math.max(0,this.player.hp-n*this.difficulty*(this.route?.has('shell')?.8:1));this.player.invuln=.75;this.fx('hurt',this.player,35,.4);if(!this.player.hp){this.cancelCharge();if(this.route)this.finishExpedition(false);else{this.status='lost';delete this.profile.run;}}}
}
