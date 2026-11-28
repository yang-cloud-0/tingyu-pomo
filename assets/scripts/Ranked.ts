import type {Profile} from './GameModel';
export interface RankRecord {id:string;score:number;target:number;delta:number;won:boolean;at:number}
export interface RankProfile {rating:number;best:number;matches:number;wins:number;history:RankRecord[]}
export const freshRank=():RankProfile=>({rating:1000,best:0,matches:0,wins:0,history:[]});
export function rankName(rating:number){return rating<1100?'青竹':rating<1250?'白银':rating<1450?'金翎':rating<1700?'玄玉':'宗师';}
export function targetScore(rating:number){return Math.round(180+(rating-1000)*.15);}
export function trialScore(kills:number,wave:number,elapsed:number,hpRatio:number){return Math.round(kills*12+(wave-1)*35+Math.min(90,elapsed)*.6+Math.max(0,hpRatio)*25);}
export function settleRank(p:Profile,id:string,score:number,target:number,won:boolean):RankRecord {
 const rank=p.rank||(p.rank=freshRank()),existing=rank.history.find(r=>r.id===id);if(existing)return existing;
 const delta=won?Math.max(12,Math.min(40,Math.round(18+(score-target)*.08))):-Math.max(8,Math.min(24,Math.round(15+(target-score)*.03)));
 const record={id,score,target,delta,won,at:Date.now()};rank.rating=Math.max(800,rank.rating+delta);rank.matches++;if(won)rank.wins++;rank.best=Math.max(rank.best,score);rank.history.unshift(record);rank.history=rank.history.slice(0,12);return record;
}
