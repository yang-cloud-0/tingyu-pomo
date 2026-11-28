const assert=require('node:assert/strict');
const {Model,freshProfile}=require('./compiled/GameModel');
let count=0;const check=(v,s)=>{assert.ok(v,s);console.log('PASS',s);count++};
const enemy=(id,kind,x,hp=100)=>({id,kind,x,y:0,hp,max:hp,state:'windup',timer:.01,aim:{x:0,y:0},flash:0});
let m=new Model(freshProfile());m.enemies=[enemy(1,0,30),enemy(2,1,600)];m.attack('light');
check(m.enemies[0].hp<100&&m.enemies[0].state==='recover','nearby hit damages and staggers');
check(m.enemies[1].hp===100&&m.enemies[1].state==='windup','distant attack cannot globally stagger enemies');
for(let kind=0;kind<6;kind++){
 m=new Model(freshProfile());m.spawned=m.quota;m.enemies=[enemy(1,kind,kind===1||kind===4?200:20)];m.step(.05,{x:0,y:0},false);
 check(m.effects.some(f=>f.kind.startsWith('enemy_')||f.kind==='lightning'),'enemy '+kind+' emits attack effect');
 if(kind===1||kind===4)check(m.bullets.length===(kind===4?3:1),'ranged volley '+kind+' emitted');
 else check(m.player.hp<100,'melee attack '+kind+' damages');
}
m=new Model(freshProfile());m.player.hp=9;m.spawned=m.quota;m.enemies=[enemy(1,0,20)];m.profile.run=m.snapshot();m.step(.05,{x:0,y:0},false);
check(m.status==='lost'&&m.player.hp===0&&!m.profile.run,'lethal enemy attack removes resumable run');
m=new Model(freshProfile());m.enemies=[enemy(1,0,-20)];m.attack('light');check(m.player.facing===-1,'attack faces the target');
m=new Model(freshProfile());m.enemies=[enemy(1,0,30,200)];
check(m.attack('light')&&m.comboStep===0,'combo step 1 starts at 0');
for(let k=0;k<8;k++)m.step(.05,{x:0,y:0},false);check(m.attack('light')&&m.comboStep===1,'combo step 2 advances to 1');
for(let k=0;k<8;k++)m.step(.05,{x:0,y:0},false);check(m.attack('light')&&m.comboStep===2&&m.effects.some(f=>f.kind==='combo_finisher'),'combo step 3 emits combo_finisher');
m=new Model(freshProfile());m.enemies=[enemy(1,2,40,200)];m.enemies[0].frozenUntil=m.elapsed+3;m.attack('heavy',1);
check(m.effects.some(f=>f.text==='碎冰'),'heavy attack shatters frozen enemy');
let pNova=freshProfile();pNova.nodes.nova=1;m=new Model(pNova);m.bullets=[{x:30,y:0,vx:0,vy:0,life:3,damage:5}];m.attack('nova');
check(m.bullets.length===0,'nova clears nearby enemy bullets');
m=new Model(freshProfile());m.player.hp=50;m.shrine={id:99,x:0,y:0,kind:'heal',progress:1.05,life:10};m.step(.05,{x:0,y:0},false);
check(!m.shrine&&m.player.hp===78,'claiming heal shrine restores 28 hp');
m=new Model(freshProfile());
for(let i=0;i<36000;i++){
 m.player.invuln=10;m.step(.05,{x:Math.cos(i*.002),y:Math.sin(i*.002)},true);
 if(i%18===0)m.attack('rain');if(i%35===0)m.attack('heavy',2);
 assert.ok(m.enemies.length<=18&&m.effects.length<=48&&m.bullets.length<=50);
}
check(m.status==='playing'&&m.elapsed>1799,'thirty simulated minutes keep combat collections bounded');
console.log(count+' combat checks passed');
