const assert=require('node:assert/strict');
const {Model,freshProfile,normalize}=require('./compiled/GameModel');
const {AdaptiveDirector,AutoPilot,advance}=require('./compiled/Assist');
const {RankedRival}=require('./compiled/RankedRival');
const {freshRank,settleRank,trialScore,rankName}=require('./compiled/Ranked');
let count=0;const ck=(v,s)=>{assert.ok(v,s);console.log('PASS',s);count++};
for(const speed of [1,2,3,4]){const m=new Model(freshProfile());m.spawned=100;for(let i=0;i<60;i++)advance(m,1/60,speed,{x:1,y:0},false,null,new AdaptiveDirector(),false);ck(Math.abs(m.elapsed-speed)<1e-8,'actual simulated time '+speed+'x');}
let m=new Model(freshProfile()),d=new AdaptiveDirector();
for(let i=0;i<600;i++){m.player.hp=25;d.step(.05,m,true);}
ck(m.difficulty<1&&m.difficulty>=.75,'adaptive algorithm eases sustained injury pressure');m.mode='ranked';d.step(.05,m,true);ck(m.difficulty===1,'ranked ignores adaptive difficulty');
m=new Model(freshProfile());const pilot=new AutoPilot();d=new AdaptiveDirector();const initial={...m.player};
for(let i=0;i<2400&&m.status==='playing';i++)advance(m,1/60,1,{x:0,y:0},true,pilot,d,true);
ck(Math.hypot(m.player.x-initial.x,m.player.y-initial.y)>50,'AI navigates world without manual input');ck(m.kills>0,'AI defeats actual spawned enemies');
let p=freshProfile();p.rank=freshRank();const r=settleRank(p,'one',300,180,true);ck(r.delta>0&&p.rank.wins===1,'rank win adds rating');settleRank(p,'one',300,180,true);ck(p.rank.matches===1,'rank result settles exactly once');settleRank(p,'two',90,180,false);ck(p.rank.matches===2&&p.rank.history[0].delta<0,'rank defeat subtracts rating');
p.settings={speed:4,takeover:true,adaptive:true,mood:'frost'};p.memberUntil=Date.now()+10000;const loaded=normalize(JSON.parse(JSON.stringify(p)));ck(loaded.settings.speed===4&&loaded.settings.takeover&&loaded.rank.matches===2&&loaded.memberUntil> Date.now(),'settings member experience and rank survive serialization');
m=new Model(p);m.mode='ranked';m.rankId='resume';m.rankTarget=200;m.elapsed=89.99;m.spawned=100;m.player.invuln=100;
const resumed=new Model(p,m.snapshot());ck(resumed.mode==='ranked'&&resumed.rankId==='resume'&&resumed.rankTarget===200,'rank trial resumes mode and target');resumed.step(.05,{x:0,y:0},false);ck(resumed.status==='won','rank trial ends after ninety game seconds');
ck(trialScore(10,3,90,1)>trialScore(2,1,30,.2),'rank scoring rewards kills progress and survival');ck(rankName(1500)==='玄玉','rating changes rank badge');
m=new Model(freshProfile());m.spawned=100;
for(let i=0;i<8;i++){m.cd.light=0;m.enemies=[{id:i,kind:0,x:20,y:0,hp:1,max:10,state:'recover',timer:5,aim:{x:0,y:0},flash:0}];m.attack('light');m.elapsed+=.2;}
ck(m.kills===8&&m.combo===8&&m.bestCombo===8,'quick kills build an eight-hit chain');
ck(m.profile.coins===26&&m.points>=2&&m.status==='playing','bounty and chain rewards arrive without pausing combat');
const chainSave=new Model(m.profile,m.snapshot());ck(chainSave.bestCombo===8,'chain milestone resumes from save');
const player=new Model(freshProfile()),rival=new RankedRival(1000,player.world.snapshot());
for(let i=0;i<5400&&rival.model.status==='playing';i++)rival.step(1/60,1);
ck(rival.model.kills>0&&rival.score>25,'ranked rival actually fights and scores');
ck(rival.model.world.seed===player.world.seed,'ranked rival shares terrain seed');
const rivalRestore=new RankedRival(1000,player.world.snapshot(),rival.snapshot());ck(rivalRestore.score===rival.score,'AI rival state survives save and reload');
player.rivalSave=rival.snapshot();const playerRestore=new Model(player.profile,player.snapshot());ck(playerRestore.rivalSave.kills===rival.model.kills,'player save includes rival progress');
const dead=rival.snapshot();dead.hp=0;const deadRestore=new RankedRival(1000,player.world.snapshot(),dead);ck(deadRestore.model.status==='lost'&&deadRestore.model.player.hp===0,'defeated rival does not resurrect after reload');
console.log(count+' system checks passed');
