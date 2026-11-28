import {Color} from 'cc';
import type {Mood,Weather} from './World';
export interface HudTheme {id:string;name:string;skin:string;accent:Color;back:Color;text:Color;soft:Color}
export function themeFor(mood:Mood,weather:Weather):HudTheme {
 const id=mood==='wander'?(weather==='snow'?'frost':weather==='heat'?'warm':weather==='rain'||weather==='storm'?'rainy':'wander'):mood;
 const palette:Record<string,{name:string;skin:string;rgb:number[];back:number[]}>= {
  wander:{name:'青岚',skin:'rain',rgb:[131,219,191],back:[13,35,37]},
  warm:{name:'暖阳',skin:'firefly',rgb:[255,202,113],back:[49,31,24]},
  rainy:{name:'听雨',skin:'rain',rgb:[123,196,255],back:[13,26,48]},
  frost:{name:'霜华',skin:'ice',rgb:[207,185,255],back:[28,24,48]}
 };
 const p=palette[id];return {id,name:p.name,skin:p.skin,accent:new Color(...p.rgb as [number,number,number]),back:new Color(...p.back as [number,number,number],235),text:new Color(238,243,234),soft:new Color(...p.rgb as [number,number,number],80)};
}
