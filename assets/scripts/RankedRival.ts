import {Model,RunSave,freshProfile} from './GameModel';
import {World,WorldSave} from './World';
import {AutoPilot,AdaptiveDirector,advance} from './Assist';
import {trialScore} from './Ranked';

/** A real local AI runs its own same-seed arena alongside the player. */
export class RankedRival {
 readonly model:Model;private pilot=new AutoPilot();private director=new AdaptiveDirector();
 constructor(rating:number,world:WorldSave,save?:RunSave){
  const profile=freshProfile(),strength=Math.max(0,Math.min(5,Math.floor((rating-1000)/200)));
  profile.nodes.blade=strength;profile.nodes.body=strength;profile.nodes.nova=rating>=1250?1:0;
  this.model=new Model(profile,save?{...save,hp:Math.max(1,save.hp)}:undefined);if(save?.hp===0){this.model.player.hp=0;this.model.status='lost';}else if(save&&save.elapsed>=90)this.model.status='won';if(!save)this.model.world=new World(undefined,world);this.model.mode='ranked';
 }
 step(realDt:number,speed:number){advance(this.model,realDt,speed,{x:0,y:0},true,this.pilot,this.director,false);}
 get score(){const m=this.model;return trialScore(m.kills,m.wave,m.elapsed,m.player.hp/m.maxHp);}
 snapshot(){return this.model.snapshot();}
}
