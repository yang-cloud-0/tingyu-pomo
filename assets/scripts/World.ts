export type Mood='wander'|'warm'|'rainy'|'frost';
export type Weather='sun'|'heat'|'cloud'|'rain'|'storm'|'snow';
export const weatherNames:Record<Weather,string>={sun:'晴空',heat:'炎夏',cloud:'阴天',rain:'细雨',storm:'雷暴',snow:'飞雪'};
export const moodNames:Record<Mood,string>={wander:'随心漫游',warm:'暖晴',rainy:'听雨',frost:'寒霜'};
export function hash(x:number,y:number,seed:number){const n=Math.sin(x*127.1+y*311.7+seed*13.37)*43758.5453;return n-Math.floor(n);}
export function noise(x:number,y:number,seed:number){const ix=Math.floor(x),iy=Math.floor(y);let u=x-ix,v=y-iy;u=u*u*(3-2*u);v=v*v*(3-2*v);const a=hash(ix,iy,seed),b=hash(ix+1,iy,seed),c=hash(ix,iy+1,seed),d=hash(ix+1,iy+1,seed);return a*(1-u)*(1-v)+b*u*(1-v)+c*(1-u)*v+d*u*v;}
export interface WorldSave {seed:number;mood:Mood;weather:Weather;weatherTime:number;freeze:number;hour:number;nextWeather:number}
export class World {
 seed:number;mood:Mood='wander';weather:Weather='sun';weatherTime=0;freeze=0;hour=10;nextWeather=35;private turn=0;
 icePatches:{x:number;y:number;life:number}[]=[];
 constructor(seed=Math.floor(Math.random()*1e6),save?:WorldSave){this.seed=seed;if(save&&Number.isFinite(save.seed)){this.seed=save.seed;this.mood=['wander','warm','rainy','frost'].includes(save.mood)?save.mood:'wander';this.weather=['sun','heat','cloud','rain','storm','snow'].includes(save.weather)?save.weather:'sun';this.weatherTime=Number.isFinite(save.weatherTime)?Math.max(0,save.weatherTime):0;this.freeze=Number.isFinite(save.freeze)?Math.max(0,Math.min(1,save.freeze)):0;this.hour=Number.isFinite(save.hour)?((save.hour%24)+24)%24:10;this.nextWeather=Number.isFinite(save.nextWeather)?Math.max(1,save.nextWeather):35;}}
 snapshot():WorldSave{return {seed:this.seed,mood:this.mood,weather:this.weather,weatherTime:this.weatherTime,freeze:this.freeze,hour:this.hour,nextWeather:this.nextWeather};}
 setMood(m:Mood){this.mood=m;this.nextWeather=3;}
 step(dt:number){this.weatherTime+=dt;this.nextWeather-=dt;this.hour=(this.hour+dt/20)%24;
  if(this.nextWeather<=0){const pools:Record<Mood,Weather[]>={wander:['sun','heat','cloud','rain','storm','snow'],warm:['sun','heat','sun','cloud','rain'],rainy:['cloud','rain','rain','storm','sun'],frost:['snow','snow','cloud','snow','sun']};const pool=pools[this.mood];const old=this.weather;let selected=pool[Math.floor(hash(Math.floor(this.weatherTime/3),++this.turn,this.seed)*pool.length)];if(selected===old&&this.mood==='wander')selected=pool[(pool.indexOf(selected)+1)%pool.length];this.weather=selected;this.weatherTime=0;this.nextWeather=28+hash(this.turn,3,this.seed)*32;}
  this.freeze=Math.max(0,Math.min(1,this.freeze+dt*(this.weather==='snow'?.018:this.weather==='heat'?-.025:this.weather==='sun'?-.012:0)));
  for(const p of this.icePatches)p.life-=dt;this.icePatches=this.icePatches.filter(p=>p.life>0);
 }
 sample(x:number,y:number){const climate=noise(x/1800,y/1800,this.seed),wet=noise(x/700,y/700,this.seed+4);const center=Math.sin(x*.0013+this.seed)*180+Math.sin(x*.0031)*55;const band=Math.abs(Math.sin((y-center)/610));const water=band<.12+wet*.08;const frost=climate>.68||(this.freeze>.03&&this.freeze>1-band/(.12+wet*.08))||this.icePatches.some(p=>Math.hypot(p.x-x,p.y-y)<230);const biome=climate>.68?'snow':climate<.3?'dry':'grass';return {biome,water,ice:water&&frost,climate,wet};}
 get night(){return this.hour<6?(6-this.hour)/6:this.hour>18?(this.hour-18)/6:0;}
 get phase(){return this.hour<6?'深夜':this.hour<9?'晨光':this.hour<17?'白昼':this.hour<20?'暮色':'夜幕';}
}
