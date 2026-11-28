import {Profile,normalize,freshProfile} from './GameModel';
export interface StoragePort {getItem(key:string):string|null;setItem(key:string,value:string):void}
export class SaveStore {
 constructor(private storage:StoragePort,private prefix='tingyu-reborn-v1-'){}
 load():Profile {
  const candidates:Profile[]=[];
  for(const slot of [0,1])try{const raw=this.storage.getItem(this.prefix+slot);const p=raw?normalize(JSON.parse(raw)):null;if(p)candidates.push(p);}catch{}
  return candidates.sort((a,b)=>b.seq-a.seq)[0]||freshProfile();
 }
 save(p:Profile):boolean {
  const old=p.seq;
  try{p.seq++;const key=this.prefix+p.seq%2;const value=JSON.stringify(p);this.storage.setItem(key,value);if(this.storage.getItem(key)!==value)throw Error('save verification failed');return true;}
  catch{p.seq=old;return false;}
 }
}
