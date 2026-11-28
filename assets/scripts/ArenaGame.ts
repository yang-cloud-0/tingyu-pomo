import {_decorator,Component,Node,UITransform,Label,Color,Graphics,Sprite,SpriteFrame,resources,Layers,input,Input,EventKeyboard,KeyCode,EventTouch,Vec3,view,ResolutionPolicy,sys,game,Game,UIOpacity,AudioSource,AudioClip,profiler,Font,Texture2D,Rect,Size,Vec2,BlockInputEvents,screen} from 'cc';
import {Model,Profile,Point,Effect,talents,talentNames,cost,buy,enemyWindup} from './GameModel';
import {SaveStore} from './SaveStore';
import {RankedRival} from './RankedRival';
import {AutoPilot,AdaptiveDirector,advance} from './Assist';
import {themeFor,HudTheme} from './HudTheme';
import {freshRank,rankName,targetScore,trialScore,settleRank} from './Ranked';
import {WorldPainter} from './WorldPainter';
import {weatherNames,moodNames,Mood} from './World';
import {normalizeRouteRecord, RELICS} from './TrialRoute';
import type {RunMode} from './GameModel';
const {ccclass}=_decorator;
const ink=new Color(14,30,37,235),paper=new Color(231,226,207),cyan=new Color(116,204,202),gold=new Color(242,200,127),red=new Color(227,106,87);
@ccclass('ArenaGame')
export class ArenaGame extends Component {
 private webOverlay=false;private webStick:Point={x:0,y:0};private webClock=1;
 private rival:RankedRival|null=null;private rivalLabel:Label|null=null;
 private routePanel:Node|null=null;
 private palette:HudTheme=themeFor('wander','sun');private themeKey='';private surfaces:{g:Graphics;w:number;h:number;r:number}[]=[];private themedText:Label[]=[];private themedAccents:Label[]=[];
 private rings:{g:Graphics;r:number;soft:boolean}[]=[];private pauseLayer:Node|null=null;private director=new AdaptiveDirector();private pilot=new AutoPilot();private takeover=false;private adaptive=true;private speed=1;private humanUntil=0;private speedLabel!:Label;private aiLabel!:Label;private bountyLabel!:Label;private directorLabel!:Label;private adaptiveLabel!:Label;private sessionClock=0;
 private heroFrames:SpriteFrame[]=[];private heroFrameIndex=-1;private animationClock=0;private trainingTab='base';private uiFont:Font|null=null;private slot=0;private growthWidgets:Node[]=[];private skillPositions=new Map<string,{x:number;y:number;r:number}>();private skillStatuses=new Map<string,Label>();private stickThumb:Node|null=null;
 private spriteCache=new Map<string,SpriteFrame>();private requested=new Set<string>();private fxViews=new Map<Effect,Node>();private fxRoot!:Node;private meters!:Graphics;private sound!:AudioSource;private music!:AudioSource;private clips=new Map<string,AudioClip>();private heard=new WeakSet<Effect>();private muted=false;
 private worldPainter:WorldPainter|null=null;private weatherGfx!:Graphics;private envLabel!:Label;private moodLabel!:Label;private theme='qingxuan';private climateClock=0;
 private root!:Node;private sceneRoot!:Node;private actors!:Node;private hud!:Label;private info!:Label;private gfx!:Graphics;
 private playerNode!:Node;private views=new Map<number,Node>();private keys=new Set<KeyCode>();private move:Point={x:0,y:0};private stick:Point={x:0,y:0};private stickId:number|null=null;private origin:Point={x:0,y:0};
 private enragedGuards=new Set<number>();
 private screenShake=0;private dashGhosts:{x:number;y:number;life:number}[]=[];private seenFinisher=new WeakSet<Effect>();
 private store=new SaveStore(sys.localStorage);private profile!:Profile;private model:Model|null=null;private page='menu';private auto=true;private saveClock=0;private saveMessage='自动存档';private buttons=new Map<string,Label>();private chargeTouch:number|null=null;
 onLoad(){
  profiler.hideStats();view.setDesignResolutionSize(1280,720,ResolutionPolicy.SHOW_ALL);view.resizeWithBrowserSize(true);
  this.webOverlay=typeof document!=='undefined'&&!!document.getElementById('tingyu-web-controls');if(this.webOverlay)document.addEventListener('tingyu-control',this.webControl);
  this.root=this.node;const editorPreview=this.node.getChildByName('Editor Preview');if(editorPreview)editorPreview.active=false;this.profile=this.store.load();this.speed=this.profile.settings?.speed||1;this.takeover=!!this.profile.settings?.takeover;this.adaptive=this.profile.settings?.adaptive!==false;resources.load('ui/fonts/interface',Font,(err,font)=>{if(!err){this.uiFont=font;for(const label of this.sceneRoot.getComponentsInChildren(Label))label.font=font;}});
  resources.load('art/hero_v3/atlas/texture',Texture2D,(err,texture)=>{if(!err){const w=texture.width/4,h=texture.height/3;for(let i=0;i<12;i++){const f=new SpriteFrame();f.texture=texture;f.rect=new Rect((i%4)*w,Math.floor(i/4)*h,w,h);f.originalSize=new Size(w,h);f.offset=new Vec2();this.heroFrames.push(f);}this.heroFrameIndex=-1;}});
  this.sound=this.node.addComponent(AudioSource);this.music=this.node.addComponent(AudioSource);this.music.loop=true;this.music.volume=.22;
  for(const name of ['attack_light_swish','attack_heavy_slice','hit_paper','rain_chain_ink','ui_confirm_chime','local_ui_click'])resources.load('audio/sfx/'+name,AudioClip,(err,clip)=>{if(!err)this.clips.set(name,clip);});
  resources.load('audio/music/qingxuan_loop',AudioClip,(err,clip)=>{if(!err)this.music.clip=clip;});
  input.on(Input.EventType.KEY_DOWN,this.keyDown,this);input.on(Input.EventType.KEY_UP,this.keyUp,this);
  input.on(Input.EventType.TOUCH_START,this.touchStart,this);input.on(Input.EventType.TOUCH_MOVE,this.touchMove,this);input.on(Input.EventType.TOUCH_END,this.touchEnd,this);input.on(Input.EventType.TOUCH_CANCEL,this.touchCancel,this);
  game.on(Game.EVENT_HIDE,this.hide,this);screen.on('window-resize',this.resetGesture,this);this.menu();
 }
 private resetGesture(){this.webStick={x:0,y:0};this.stick={x:0,y:0};this.stickId=null;this.chargeTouch=null;this.keys.clear();this.model?.cancelCharge();}
 onDestroy(){if(this.webOverlay)document.removeEventListener('tingyu-control',this.webControl);screen.off('window-resize',this.resetGesture,this);this.persist();input.off(Input.EventType.KEY_DOWN,this.keyDown,this);input.off(Input.EventType.KEY_UP,this.keyUp,this);input.off(Input.EventType.TOUCH_START,this.touchStart,this);input.off(Input.EventType.TOUCH_MOVE,this.touchMove,this);input.off(Input.EventType.TOUCH_END,this.touchEnd,this);input.off(Input.EventType.TOUCH_CANCEL,this.touchCancel,this);game.off(Game.EVENT_HIDE,this.hide,this);}
 private hide(){this.webStick={x:0,y:0};this.keys.clear();this.stick={x:0,y:0};this.stickId=null;this.model?.cancelCharge();this.chargeTouch=null;this.persist();if(this.page==='play')this.pauseGame('切到后台后已自动暂停');}
 private persist(){this.profile.settings={speed:this.speed,takeover:this.takeover,adaptive:this.adaptive,mood:this.model?.world.mood||this.profile.settings?.mood||'wander'};if(this.model&&this.model.status==='playing'){if(this.rival)this.model.rivalSave=this.rival.snapshot();this.profile.run=this.model.snapshot();}this.saveMessage=this.store.save(this.profile)?'已保存':'存档失败，请勿关闭';}
 private makeNode(name:string,parent=this.sceneRoot){const n=new Node(name);n.layer=Layers.Enum.UI_2D;parent.addChild(n);return n;}
 private label(text:string,x:number,y:number,w:number,h:number,size=22,parent=this.sceneRoot,color=paper){const n=this.makeNode('text',parent);n.setPosition(x,y);n.addComponent(UITransform).setContentSize(w,h);const l=n.addComponent(Label);if(this.uiFont)l.font=this.uiFont;l.enableOutline=true;l.outlineColor=new Color(9,25,31,90);l.outlineWidth=1;l.string=text;l.fontSize=size;l.lineHeight=size+8;l.color=color;l.horizontalAlign=Label.HorizontalAlign.CENTER;l.verticalAlign=Label.VerticalAlign.CENTER;l.overflow=Label.Overflow.SHRINK;if(parent===this.sceneRoot||parent.parent===this.sceneRoot){if(color===paper)this.themedText.push(l);if(color===cyan||color===gold)this.themedAccents.push(l);}return l;}
 private paint(n:Node,path:string){const s=n.getComponent(Sprite)!;n.name=path;const cached=this.spriteCache.get(path);if(cached){s.spriteFrame=cached;return;}this.requested.add(path);resources.load(path+'/spriteFrame',SpriteFrame,(err,frame)=>{this.requested.delete(path);if(!err){if(path.includes('panel_ornate')){frame.insetLeft=80;frame.insetRight=80;frame.insetTop=80;frame.insetBottom=80;}this.spriteCache.set(path,frame);if(n.isValid&&n.name===path)s.spriteFrame=frame;}});}
 private image(path:string,x:number,y:number,w:number,h:number,parent=this.sceneRoot){const n=this.makeNode(path,parent);n.setPosition(x,y);n.addComponent(UITransform).setContentSize(w,h);const s=n.addComponent(Sprite);s.sizeMode=Sprite.SizeMode.CUSTOM;this.paint(n,path);return n;}
 private controlRing(g:Graphics,r:number,soft=false){g.clear();g.fillColor=new Color(this.palette.back.r,this.palette.back.g,this.palette.back.b,soft?130:240);g.circle(0,0,r);g.fill();g.strokeColor=this.palette.accent;g.lineWidth=2;g.circle(0,0,r-1);g.stroke();g.strokeColor=new Color(this.palette.accent.r,this.palette.accent.g,this.palette.accent.b,65);g.lineWidth=1;g.circle(0,0,r-6);g.stroke();}
 private surface(g:Graphics,w:number,h:number,r=12,pressed=false){g.clear();g.fillColor=pressed?new Color(this.palette.accent.r,this.palette.accent.g,this.palette.accent.b,80):this.palette.back;g.strokeColor=new Color(this.palette.accent.r,this.palette.accent.g,this.palette.accent.b,130);g.lineWidth=1.4;g.roundRect(-w/2,-h/2,w,h,r);g.fill();g.stroke();}
 private panel(x:number,y:number,w:number,h:number,parent=this.sceneRoot){const n=this.makeNode('themed surface',parent);n.setPosition(x,y);n.addComponent(UITransform).setContentSize(w,h);const g=n.addComponent(Graphics);this.surfaces.push({g,w,h,r:14});this.surface(g,w,h,14);return n;}
 private button(title:string,x:number,y:number,w:number,h:number,fn:()=>void,parent=this.sceneRoot){
  const n=this.panel(x,y,w,h,parent);n.name='button '+title;const g=n.getComponent(Graphics)!;this.label(title,0,0,w-18,h-8,19,n);
  n.on(Node.EventType.TOUCH_START,(e:EventTouch)=>{e.propagationStopped=true;n.setScale(.97,.97);this.surface(g,w,h,14,true);});
  n.on(Node.EventType.TOUCH_CANCEL,()=>{n.setScale(1,1);this.surface(g,w,h,14);});
  n.on(Node.EventType.TOUCH_END,(e:EventTouch)=>{e.propagationStopped=true;n.setScale(1,1);this.surface(g,w,h,14);const clip=this.clips.get('local_ui_click');if(clip&&!this.muted)this.sound.playOneShot(clip,.35);fn();});return n;
 }
 private paperPanel(x:number,y:number,w:number,h:number,parent=this.sceneRoot){const n=this.makeNode('ornate panel',parent);n.setPosition(x,y);n.addComponent(UITransform).setContentSize(w,h);const skin=this.image('ui/premium/'+this.palette.skin+'/panel_ornate',0,0,w,h,n);return n;}

 private clear(){this.webStick={x:0,y:0};this.rings=[];this.surfaces=[];this.themedText=[];this.themedAccents=[];this.pauseLayer=null;this.routePanel=null;this.themeKey='';this.palette=themeFor((this.model?.world.mood||this.profile.settings?.mood||'wander') as Mood,this.model?.world.weather||'sun');this.worldPainter?.destroy();this.worldPainter=null;if(this.sceneRoot)this.sceneRoot.destroy();this.sceneRoot=new Node('Arena');this.sceneRoot.layer=Layers.Enum.UI_2D;this.root.addChild(this.sceneRoot);this.sceneRoot.addComponent(UITransform).setContentSize(1280,720);this.theme='qingxuan';this.growthWidgets=[];this.skillPositions.clear();this.skillStatuses.clear();this.stickThumb=null;this.buttons.clear();this.views.clear();this.fxViews.clear();this.enragedGuards.clear();this.keys.clear();this.stick={x:0,y:0};this.stickId=null;this.chargeTouch=null;}
 private backdrop(){const backgrounds:Record<string,string>={wander:'qingxuan',warm:'nuanyan',rainy:'chimo',frost:'xuanye'};this.image('art/backgrounds/'+backgrounds[this.palette.id]+'_stage',0,0,1280,720);const n=this.makeNode('wash');const g=n.addComponent(Graphics);g.fillColor=new Color(8,24,30,95);g.rect(-640,-360,1280,720);g.fill();}
 private menu(){this.music?.pause();this.page='menu';this.model=null;this.clear();this.backdrop();this.label('听 雨 · 破 墨',0,230,800,90,52);this.label('无限漫游 / 墨痕远征 / 永久修炼',0,157,850,50,24);this.button('全新试炼',0,60,340,66,()=>this.startRun(false));this.button('墨痕远征',-455,60,220,66,()=>this.showExpedition());if(this.profile.run)this.button('继续上次试炼',0,-22,340,62,()=>this.startRun(true));this.button('永久修炼',0,-108,340,62,()=>this.training());this.button('AI 排位',-455,-108,220,62,()=>this.ranked());this.button('会员体验',455,-108,220,62,()=>this.membership());this.label('修炼点 '+this.profile.coins+'  ·  累计击破 '+this.profile.kills+'  ·  通关 '+this.profile.wins,0,-205,1000,40,22);this.label('WASD 移动 · K 蓄力 · L 闪避 · Q 雨刃 · E 回息 · F 墨潮 · G 焰息 · R 霜域 · T 天雷',0,-272,1150,40,18);this.label('默认自动近战；战斗升级不暂停，1 / 2 / 3 随时加点。',0,-313,1100,32,18);}

 private showExpedition(){
  this.page='expedition';
  this.model=null;
  this.clear();
  this.backdrop();
  const record=normalizeRouteRecord(this.profile.expedition);
  this.label('墨 痕 远 征',0,235,850,76,47);
  this.label('听雨碑点亮 · 断墨桥迎战 · 回澜阵封印',0,140,960,54,27);
  this.label('前两段各选一件遗物，离开阵眼时蓄印会回落。',0,70,950,54,21);
  this.label(this.expeditionSummary(),0,-12,1050,54,21);
  this.label('通关奖励 36 修炼点'+(record.bestTime?'  ·  最快 '+record.bestTime+' 秒':''),0,-80,900,42,20);
  if(this.profile.run)this.label('开启远征会替换当前未结束的试炼。',0,-132,900,36,18);
  this.button('开启远征',-180,-210,310,60,()=>this.startRun(false,'expedition'));
  this.button('返回渡口',180,-210,310,60,()=>this.menu());
 }

 private expeditionSummary(){
  const record=normalizeRouteRecord(this.profile.expedition);
  return `完成 ${record.attempts} 局 · 通关 ${record.clears} 次 · 最远 ${record.farthest}/3 段`;
 }

 private selectRelic(id:string){
  if(!this.model?.selectRelic(id))return;
  this.routePanel?.destroy();
  this.routePanel=null;
  this.resetGesture();
  this.persist();
 }

 private showRouteReward(m:Model){
  if(this.webOverlay||this.routePanel||!m.route?.waiting)return;
  const layer=this.makeNode('Route reward');
  this.routePanel=layer;
  layer.addComponent(UITransform).setContentSize(1280,720);
  layer.addComponent(BlockInputEvents);
  const shade=layer.addComponent(Graphics);
  shade.fillColor=new Color(5,14,24,190);
  shade.rect(-640,-360,1280,720);shade.fill();
  this.panel(0,0,1000,355,layer);
  this.label('选择一件遗物',0,112,650,56,34,layer);
  m.route.choices.forEach((choice,index)=>{
   const {name,description}=RELICS[choice];
   const x=(index-1)*306;
   this.label(description,x,14,275,58,19,layer);
   this.button(name,x,-66,260,66,()=>this.selectRelic(choice),layer);
  });
 }
 private training(){
  this.page='training';this.clear();this.backdrop();this.label('修 行 录',0,305,700,60,34);this.label('修炼点 '+this.profile.coins+' · 永久保留 · 新试炼生效',0,260,900,36,18);
  this.button(this.trainingTab==='base'?'◆ 根基':'根基',-155,212,270,44,()=>{this.trainingTab='base';this.training();});this.button(this.trainingTab==='skills'?'◆ 法门':'法门',155,212,270,44,()=>{this.trainingTab='skills';this.training();});
  const selected=this.trainingTab==='base'?['blade','body','flow']:['rain','heal','nova'];
  const icons:Record<string,string>={blade:'heavy',body:'focus',rain:'water',heal:'focus',nova:'ink',flow:'dodge'};
  selected.forEach((key,i)=>{const t=key as typeof talents[number],x=-340+i*340,p=this.paperPanel(x,-10,270,390);
   this.label(talentNames[t],0,118,220,45,28,p,ink);this.image('art/icons/skill_'+icons[t],0,43,78,78,p);this.label('修行 '+this.profile.nodes[t]+' / 5',0,-18,220,28,18,p,ink);
   this.label(t==='blade'?'每级永久攻击 +1':t==='body'?'每级生命上限 +8':t==='nova'?'解锁全向墨潮，逐级强化':t==='rain'?'逐级缩短雨刃冷却':t==='heal'?'逐级增加回息恢复量':'逐级缩短闪避冷却',0,-63,220,48,16,p,ink);
   this.button(this.profile.nodes[t]===5?'修行圆满':(this.profile.nodes[t]===0?'解锁 ':'提升 ')+cost(this.profile,t)+' 点',0,-131,230,48,()=>{if(buy(this.profile,t)){this.persist();this.training();}else this.saveMessage='修炼点不足';},p);
  });
  this.button('配 置 技 能',-150,-290,250,52,()=>this.loadout());this.button('返 回 渡 口',150,-290,250,52,()=>this.menu());
 }
 private loadout(){
  this.persist();this.page='loadout';this.clear();this.backdrop();this.label('配 招',0,290,700,65,36);this.label('先选槽位，再选招式 · 键盘仍可使用已解锁招式',0,235,1000,36,19);
  const names:Record<string,string>={rain:'雨刃 · Q',heal:'回息 · E',nova:'墨潮 · F',frost:'霜域 · R',flame:'焰息 · G',storm:'天雷 · T'};
  const slots=this.profile.loadout||['rain','heal','nova'];this.profile.loadout=slots;
  for(let i=0;i<3;i++)this.button((this.slot===i?'◆ ':'')+'槽位 '+(i+1)+' · '+names[slots[i]],-300+i*300,170,280,54,()=>{this.slot=i;this.loadout();});
  const icons:Record<string,string>={rain:'water',heal:'focus',nova:'ink',frost:'water',flame:'flame',storm:'break'};
  ['rain','heal','nova','frost','flame','storm'].forEach((id,i)=>{const x=-475+i*190,card=this.paperPanel(x,-18,176,260);
   this.label(names[id],0,80,152,32,20,card,ink);this.image('art/icons/skill_'+icons[id],0,23,65,65,card);this.label(id==='nova'?'永久修炼解锁':id==='frost'?'本局境界 3 解锁':id==='flame'?'本局境界 2 解锁':id==='storm'?'本局境界 5 解锁':'初始掌握',0,-34,150,42,14,card,ink);
   const assign=()=>{const previous=slots.indexOf(id);if(previous>=0)slots[previous]=slots[this.slot];slots[this.slot]=id;this.profile.loadout=slots;this.persist();this.loadout();};
   this.button('装入槽位 '+(this.slot+1),0,-88,150,44,assign,card);card.on(Node.EventType.TOUCH_END,(e:EventTouch)=>{e.propagationStopped=true;assign();});});

  this.button(this.profile.run?'返回试炼':'返回渡口',0,-290,280,56,()=>this.profile.run?this.startRun(true):this.menu());
 }
 private startRun(resume:boolean,mode:RunMode='explore'){
  this.model=new Model(this.profile,resume?this.profile.run:undefined);delete this.profile.run;
  if(!resume){this.model.world.setMood((this.profile.settings?.mood||'wander') as Mood);if(mode==='ranked'){this.model.mode='ranked';this.model.rankId=Date.now()+'-'+Math.floor(Math.random()*1e6);this.model.rankTarget=targetScore((this.profile.rank||freshRank()).rating);this.model.world.seed=314159+Math.floor(Date.now()/86400000)%1000;}else if(mode==='expedition')this.model.startExpedition();}
  this.rival=this.model.mode==='ranked'?new RankedRival((this.profile.rank||freshRank()).rating,this.model.world.snapshot(),this.model.rivalSave):null;this.rivalLabel=null;
  this.director=new AdaptiveDirector();this.pilot=new AutoPilot();this.humanUntil=0;this.page='play';this.clear();
  if(this.music.clip&&!this.muted)this.music.play();this.worldPainter=new WorldPainter(this.makeNode('Infinite world'));
  this.actors=this.makeNode('Actors');this.playerNode=this.makeNode('animated hero',this.actors);this.playerNode.addComponent(UITransform).setContentSize(176,176);this.playerNode.addComponent(Sprite).sizeMode=Sprite.SizeMode.CUSTOM;this.heroFrameIndex=-1;
  this.gfx=this.makeNode('telegraphs').addComponent(Graphics);this.fxRoot=this.makeNode('VFX');this.weatherGfx=this.makeNode('Weather and light').addComponent(Graphics);
  this.panel(-430,309,370,80);this.image('ui/premium/ice/badge_frame',-575,303,68,68);this.image('art/hero_v2/idle_right',-575,307,70,75);
  this.hud=this.label('',-420,320,280,30,18);this.label('生命 / 修为',-435,270,260,20,12);
  this.panel(0,314,320,68);this.envLabel=this.label('',0,307,320,60,17);
  this.button('配招',390,316,110,44,()=>{this.persist();this.loadout();});this.button('保存',500,316,100,44,()=>{this.persist();this.menu();});this.button('Ⅱ',590,316,65,44,()=>{if(this.page==='pause')this.resumeGame();else this.pauseGame('休息一下，再继续');});
  const autoButton=this.button(this.auto?'自动 开':'自动 关',-550,228,100,38,()=>{this.auto=!this.auto;autoButton.getComponentInChildren(Label)!.string=this.auto?'自动 开':'自动 关';});
  const mood=this.button('心境',-375,228,230,38,()=>{const list:Mood[]=['wander','warm','rainy','frost'];const selected=list[(list.indexOf(this.model!.world.mood)+1)%4];this.model!.world.setMood(selected);this.rival?.model.world.setMood(selected);this.applyMood(true);this.persist();});this.moodLabel=mood.getComponentInChildren(Label)!;
  const speedButton=this.button('速度 1×',-175,228,135,38,()=>this.changeSpeed());this.speedLabel=speedButton.getComponentInChildren(Label)!;
  const aiButton=this.button('AI 接管 关',-15,228,155,38,()=>{if(this.model?.mode!=='explore')return;this.takeover=!this.takeover;this.persist();});this.aiLabel=aiButton.getComponentInChildren(Label)!;
  const adaptiveButton=this.button('自适应 开',155,228,145,38,()=>{if(this.model?.mode!=='explore')return;this.adaptive=!this.adaptive;this.persist();});
  this.adaptiveLabel=adaptiveButton.getComponentInChildren(Label)!;
  this.directorLabel=this.label('',10,185,560,26,14,this.sceneRoot,cyan);
  this.button('设置',580,253,80,34,()=>this.options());if(this.rival){this.panel(470,146,300,108);this.image('art/hero_v2/idle_right',570,150,70,90);this.rivalLabel=this.label('',425,149,205,85,18);}else this.label('N',550,207,40,22,12);
  this.bountyLabel=this.label('',-80,-225,520,34,18,this.sceneRoot,cyan);
  this.panel(-80,-268,470,30);this.info=this.label('',-80,-268,450,28,18);
  const pad=this.makeNode('movement pad');pad.setPosition(-450,-215);pad.addComponent(UITransform).setContentSize(220,220);
  const ring=pad.addComponent(Graphics);ring.strokeColor=this.palette.accent;ring.lineWidth=2;ring.circle(0,0,72);ring.stroke();ring.fillColor=new Color(8,24,30,100);ring.circle(0,0,70);ring.fill();
  pad.on(Node.EventType.TOUCH_START,(e:EventTouch)=>{if(this.page!=='play')return;e.propagationStopped=true;if(this.stickId!==null&&this.stickId!==e.getID())return;this.stickId=e.getID();this.origin={x:-450,y:-215};this.touchMove(e);});
  pad.on(Node.EventType.TOUCH_MOVE,(e:EventTouch)=>this.touchMove(e));pad.on(Node.EventType.TOUCH_END,(e:EventTouch)=>this.touchEnd(e));pad.on(Node.EventType.TOUCH_CANCEL,(e:EventTouch)=>this.touchCancel(e));this.rings.push({g:ring,r:72,soft:true});this.controlRing(ring,72,true);
  this.stickThumb=this.image('ui/controls/button_round_border',0,0,52,52,pad);this.label('拖动摇杆移动',-450,-306,210,30,18);
  const selected=this.profile.loadout||['rain','heal','nova'];
  const all:Record<string,{title:string;icon:string;key:string}>={light:{title:'轻击',icon:'light',key:'J'},heavy:{title:'蓄力',icon:'heavy',key:'K'},dodge:{title:'闪避',icon:'dodge',key:'L'},rain:{title:'雨刃',icon:'water',key:'Q'},heal:{title:'回息',icon:'focus',key:'E'},nova:{title:'墨潮',icon:'ink',key:'F'},frost:{title:'霜域',icon:'water',key:'R'},flame:{title:'焰息',icon:'flame',key:'G'},storm:{title:'天雷',icon:'break',key:'T'}};
  const entries:[string,number,number,number][]=[['light',520,-257,104],['heavy',405,-257,90],['dodge',520,-137,78],[selected[0],300,-153,78],[selected[1],300,-263,78],[selected[2],405,-139,78]];
  for(const [id,x,y,size]of entries){const def=all[id];const n=this.makeNode('skill '+id);n.setPosition(x,y);n.addComponent(UITransform).setContentSize(size,size);
   const control=n.addComponent(Graphics);this.rings.push({g:control,r:size/2,soft:false});this.controlRing(control,size/2);this.image('art/icons/skill_'+def.icon,0,0,size*.66,size*.66,n);
   this.label(def.title,0,-size/2-12,size+20,24,16,n);this.label(def.key,size/2-9,size/2-8,20,20,11,n,gold);
   const status=this.label('',x,y,size-8,40,24,this.sceneRoot,gold);this.skillStatuses.set(id,status);this.buttons.set(id,status);this.skillPositions.set(id,{x,y,r:size/2});
   n.on(Node.EventType.TOUCH_START,(e:EventTouch)=>{e.propagationStopped=true;if(id==='heavy'){this.humanUntil=this.sessionClock+2;if(this.chargeTouch===null&&this.model?.chargeBegin())this.chargeTouch=e.getID();}else this.skill(id);});
   n.on(Node.EventType.TOUCH_END,(e:EventTouch)=>{e.propagationStopped=true;if(id==='heavy'&&this.chargeTouch===e.getID()){this.chargeTouch=null;this.model?.chargeRelease();}});
   n.on(Node.EventType.TOUCH_CANCEL,(e:EventTouch)=>{if(id==='heavy'&&this.chargeTouch===e.getID()){this.chargeTouch=null;this.model?.cancelCharge();}});
  }
  for(let i=1;i<=3;i++)this.growthWidgets.push(this.button(i===1?'锋芒 +2':i===2?'生息 +15':'雨刃精进',-230+(i-1)*155,-317,145,40,()=>this.model?.spend(i)));
  this.meters=this.makeNode('HUD meters').addComponent(Graphics);for(const status of this.skillStatuses.values())status.node.setSiblingIndex(this.sceneRoot.children.length-1);this.saveClock=0;this.applyMood(true);this.persist();
  if(this.webOverlay){const worldNames=['Infinite world','Actors','telegraphs','VFX','Weather and light'];for(const n of this.sceneRoot.children)if(!worldNames.includes(n.name))n.active=false;}
 }


 private webControl=(event:Event)=>{
  const d=(event as CustomEvent).detail;if(!d||typeof d.action!=='string')return;const action=d.action,m=this.model;
  if(action==='stick'){this.webStick=this.page==='play'&&Number.isFinite(d.x)&&Number.isFinite(d.y)?{x:Math.max(-1,Math.min(1,d.x)),y:Math.max(-1,Math.min(1,d.y))}:{x:0,y:0};if(Math.hypot(this.webStick.x,this.webStick.y)>.05)this.humanUntil=this.sessionClock+2;return;}
  if(action==='speed'){const speed=Number(d.speed);if(![1,2,3,4].includes(speed))return;if(speed===4&&(this.profile.memberUntil||0)<=Date.now())this.membership();else{this.speed=speed;this.persist();}}
  else if(action==='start'||action==='restart')this.startRun(false,action==='restart'?m?.mode:undefined);
  else if(action==='expedition')this.showExpedition();
  else if(action==='expedition-start'&&this.page==='expedition')this.startRun(false,'expedition');
  else if(action==='route-relic'&&this.page==='play'&&typeof d.relic==='string')this.selectRelic(d.relic);
  else if(action==='continue')this.startRun(!!this.profile.run);
  else if(action==='pause'){if(this.page==='pause')this.resumeGame();else this.pauseGame('点击继续恢复操作');}
  else if(action==='resume')this.resumeGame();
  else if(action==='save-menu'||action==='menu'){this.persist();this.menu();}
  else if(action==='back')this.profile.run?this.startRun(true):this.menu();
  else if(action==='loadout')this.loadout();
  else if(action==='training'){this.persist();this.model=null;this.training();}
  else if(action==='settings')this.options();
  else if(action==='ranked')this.ranked();
  else if(action==='membership')this.membership();
  else if(action==='member-trial'){if((this.profile.memberUntil||0)<=Date.now())this.profile.memberUntil=Date.now()+86400000;this.speed=4;this.persist();this.profile.run?this.startRun(true):this.menu();}
  else if(action==='takeover'&&(!m||m.mode==='explore')){this.takeover=!this.takeover;this.persist();}
  else if(action==='adaptive'&&(!m||m.mode==='explore')){this.adaptive=!this.adaptive;this.persist();}
  else if(action==='auto'){this.auto=!this.auto;}
  else if(action==='mood'){const list:Mood[]=['wander','warm','rainy','frost'],old=(m?.world.mood||this.profile.settings?.mood||'wander') as Mood,next=list[(list.indexOf(old)+1)%4];if(m){m.world.setMood(next);this.rival?.model.world.setMood(next);}else{this.profile.settings={speed:this.speed,takeover:this.takeover,adaptive:this.adaptive,mood:next};}this.applyMood(true);this.persist();}
  else if(this.page==='play'&&m){if(action==='skill'&&['light','dodge','rain','heal','nova','flame','frost','storm'].includes(d.skill))this.skill(d.skill);if(action==='charge-start'){this.humanUntil=this.sessionClock+2;m.chargeBegin();}if(action==='charge-release')m.chargeRelease();if(action==='charge-cancel')m.cancelCharge();if(action==='grow')m.spend(Number(d.which));}
  this.sendWebState();
 };
 private sendWebState(){
  if(!this.webOverlay)return;
  const m=this.model;
  const mood=(m?.world.mood||this.profile.settings?.mood||'wander') as Mood;
  const p=this.palette;
  const ranked=m?.mode==='ranked';
  const lastRank=ranked?this.profile.rank?.history[0]:undefined;
  const route=m?.route;
  const record=this.profile.expedition;
  const routeWon=route?.phase==='complete';
  const resultCopy=route
   ? `完成 ${route.cleared}/3 段 · ${Math.ceil(m!.elapsed)} 秒${routeWon?' · 通关奖励 36 修炼点':''}`
   : lastRank
    ? `我 ${lastRank.score} : AI ${lastRank.target} · 段位分 ${lastRank.delta>0?'+':''}${lastRank.delta}`
    : `击破 ${m?.kills||0} · 修炼点 ${this.profile.coins} 已保留`;
  const resultTitle=route
   ? (routeWon?'墨痕已镇封':'远征结束')
   : ranked&&lastRank?.won?'论剑获胜':m?.status==='won'?'试炼完成':'本局已结束';

  document.dispatchEvent(new CustomEvent('tingyu-state',{detail:{
   phase:this.page==='play'&&route?.waiting?'route-reward':this.page,
   coins:this.profile.coins,resultTitle,resultCopy,
   hasModel:!!m,hasRun:!!this.profile.run,
   hp:m?.player.hp||0,maxHp:m?.maxHp||100,level:m?.level||1,wave:m?.wave||1,xp:m?.xp||0,xpNeed:m?4+m.level:5,combo:m?.combo||0,hasteActive:m?m.hasteUntil>m.elapsed:false,
   shrineInfo:m?.shrine?(m.shrine.kind==='heal'?'净墨灵泉（回血）· 靠近或重击':m.shrine.kind==='haste'?'墨韵灵泉（迅捷）· 靠近或重击':'破阵灵泉（清波）· 靠近或重击'):'',
   rankSummary:`${rankName((this.profile.rank||freshRank()).rating)} · 胜 ${this.profile.wins} 场 · 击破 ${this.profile.kills}`,
   kills:m?.kills||0,x:m?.player.x||0,y:m?.player.y||0,points:m?.points||0,
   speed:this.speed,takeover:this.takeover,adaptive:this.adaptive,auto:this.auto,ranked,
   member:(this.profile.memberUntil||0)>Date.now(),moodName:moodNames[mood],
   weather:m?weatherNames[m.world.weather]:'',
   accent:`rgb(${p.accent.r},${p.accent.g},${p.accent.b})`,
   panel:`rgba(${p.back.r},${p.back.g},${p.back.b},.96)`,
   skills:this.profile.loadout||['rain','heal','nova'],cd:m?{...m.cd}:{},
   charging:!!m?.player.charging,charge:Math.min(1,(m?.player.charge||0)/1.1),
   locked:{nova:!this.profile.nodes.nova,flame:!m||m.level<2,frost:!m||m.level<3,storm:!m||m.level<5},
   rankInfo:ranked&&m?`排位剩余 ${Math.max(0,Math.ceil(90-m.elapsed))}s · 我 ${trialScore(m.kills,m.wave,m.elapsed,m.player.hp/m.maxHp)} : AI ${this.rival?.score||0}`:'',
   expedition:!!route,
   routeInfo:route&&m?`${route.chapter}/3 ${route.marker.name} · ${route.instruction(m.player)}`:'',
   routeChoices:route?.choices.map(id=>({id,...RELICS[id]}))||[],
   routeRelics:route?.relics.map(id=>RELICS[id].name)||[],
   routeRelicDetails:route?.relics.map(id=>`${RELICS[id].name}(${RELICS[id].description})`)||[],
   routeRecord:`${this.expeditionSummary()} · ${record?.bestTime?'最快 '+record.bestTime+' 秒':'暂无通关时间'}`,
  }}));
 }
 private applyMood(force=false){
  const next=themeFor((this.model?.world.mood||this.profile.settings?.mood||'wander') as Mood,this.model?.world.weather||'sun');
  if(!force&&next.id===this.themeKey)return;this.palette=next;this.themeKey=next.id;
  this.surfaces=this.surfaces.filter(v=>v.g.isValid);this.themedText=this.themedText.filter(l=>l.isValid);this.themedAccents=this.themedAccents.filter(l=>l.isValid);for(const v of this.surfaces)if(v.g.isValid)this.surface(v.g,v.w,v.h,v.r);
  for(const r of this.rings)if(r.g.isValid)this.controlRing(r.g,r.r,r.soft);
  for(const l of this.themedText)if(l.isValid)l.color=next.text;
  for(const l of this.themedAccents)if(l.isValid)l.color=next.accent;
  const visit=(n:Node)=>{if(n.getComponent(Sprite)&&n.name.startsWith('ui/premium/')){const path=n.name.replace(/premium\/(rain|ice|ink|firefly)\//,'premium/'+next.skin+'/');if(path!==n.name)this.paint(n,path);}for(const c of n.children)visit(c);};visit(this.sceneRoot);
 }
 private pauseGame(reason:string){
  if(this.page!=='play'||!this.model)return;this.page='pause';this.keys.clear();this.stick={x:0,y:0};this.stickId=null;this.chargeTouch=null;this.model.cancelCharge();this.persist();this.music.pause();
  const layer=this.makeNode('Pause overlay');this.pauseLayer=layer;layer.active=!this.webOverlay;layer.addComponent(UITransform).setContentSize(1280,720);layer.addComponent(BlockInputEvents);
  const shade=layer.addComponent(Graphics);shade.fillColor=new Color(5,14,24,170);shade.rect(-640,-360,1280,720);shade.fill();
  this.panel(0,0,550,325,layer);this.label('试 炼 暂 停',0,99,500,55,34,layer);this.label(reason,0,40,500,35,20,layer);
  this.button('继 续 试 炼',0,-38,340,62,()=>this.resumeGame(),layer);this.button('保存并返回渡口',0,-115,340,48,()=>{this.persist();this.menu();},layer);
 }
 private resumeGame(){
  if(this.page!=='pause')return;this.pauseLayer?.destroy();this.pauseLayer=null;this.webStick={x:0,y:0};this.page='play';this.keys.clear();this.stick={x:0,y:0};this.stickId=null;this.chargeTouch=null;this.humanUntil=this.sessionClock+1;if(!this.muted&&this.music.clip)this.music.play();
 }
 private changeSpeed(){
  if(this.speed===3&&(this.profile.memberUntil||0)<=Date.now()){this.membership();return;}
  this.speed=this.speed===4?1:this.speed+1;this.persist();
 }
 private options(){
  this.persist();this.page='options';this.clear();this.backdrop();this.label('试 炼 设 置',0,275,800,60,36);
  this.label('触屏：左下摇杆拖动移动 · 右下长按蓄力 · 切回后台后点击继续',0,195,1100,45,21);
  this.button(this.muted?'声音：已关闭':'声音：已开启',-220,95,360,62,()=>{this.muted=!this.muted;if(this.muted)this.music.pause();this.options();});
  this.button('会员与 4 倍速',220,95,360,62,()=>this.membership());
  this.button(this.adaptive?'自适应：开启':'自适应：关闭',-220,-5,360,62,()=>{this.adaptive=!this.adaptive;this.options();});
  this.button(this.takeover?'AI 接管：开启':'AI 接管：关闭',220,-5,360,62,()=>{this.takeover=!this.takeover;this.options();});
  this.label('AI 为本地决策算法：走位、避险、回息、施法和加点；手动操作优先。',0,-105,1100,45,19);
  this.button('AI 排位',-220,-195,360,60,()=>this.ranked());this.button('返回试炼 / 渡口',220,-195,360,60,()=>this.profile.run?this.startRun(true):this.menu());
 }
 private membership(){
  this.persist();this.page='membership';this.clear();this.backdrop();this.label('游 侠 会 员 · 体 验',0,273,1000,65,36);
  this.panel(0,-5,840,390);const active=(this.profile.memberUntil||0)>Date.now();
  this.label(active?'体验会员生效中':'4 倍速 · 会员功能',0,137,750,50,28,this.sceneRoot,gold);
  this.label('普通试炼支持 1× / 2× / 3×，会员可使用 4×。',0,73,780,45,23);
  this.label('当前是本机免费体验，不收款，不代表正式付费会员。',0,12,780,45,20);
  this.label(active?'剩余体验约 '+Math.ceil(((this.profile.memberUntil||0)-Date.now())/3600000)+' 小时':'正式购买需要接入账号及会员服务。',0,-43,780,40,19);
  this.button(active?'使用 4 倍速':'开启 24 小时体验（免费）',0,-115,440,62,()=>{if(!active)this.profile.memberUntil=Date.now()+86400000;this.speed=4;this.persist();this.profile.run?this.startRun(true):this.menu();});
  this.button('返回 · 保持当前速度',0,-280,400,54,()=>this.profile.run?this.startRun(true):this.menu());
 }
 private ranked(){
  this.persist();this.page='ranked';this.clear();this.backdrop();const rank=this.profile.rank||freshRank();
  this.label('论 剑 · AI 排 位',0,282,1000,65,36);this.label('本机段位 · 系统对手挑战，未连接真人排行榜',0,224,1100,38,20);
  this.panel(-260,-8,460,355);this.label(rankName(rank.rating)+' · '+rank.rating+' 分',-260,119,430,60,32,this.sceneRoot,gold);
  this.label('已战 '+rank.matches+' 场 · 胜 '+rank.wins+' 场',-260,40,420,40,21);this.label('最高试炼分 '+rank.best,-260,-16,420,40,21);
  this.label('90 秒同种子影子对局\n击杀 / 潮数 / 生存计分 · 比 AI 得分',-260,-97,425,75,19);
  this.panel(260,-8,460,355);this.label('最近战绩',260,124,420,45,26);const history=rank.history.slice(0,4);
  if(!history.length)this.label('尚未出战，先来一场',260,16,420,55,22);
  history.forEach((r,i)=>this.label((r.won?'胜':'负')+'  '+r.score+' 分 · '+(r.delta>0?'+':'')+r.delta,260,59-i*53,420,40,21));
  this.label('开始排位将替换当前未结束的试炼；保留永久修炼。',0,-225,1100,35,17);
  this.button('开始 AI 排位',-220,-290,350,60,()=>this.startRun(false,'ranked'));this.button('返回',220,-290,350,60,()=>this.profile.run?this.startRun(true):this.menu());
 }
 private skill(id:string){if(!this.model||this.page!=='play')return;this.humanUntil=this.sessionClock+2;if(id==='dodge')this.model.dodge(this.move);else this.model.attack(id as keyof Model['cd']);}
 private keyDown(e:EventKeyboard){this.keys.add(e.keyCode);if(e.keyCode===KeyCode.ESCAPE&&this.model&&(this.page==='play'||this.page==='pause')){if(this.page==='pause')this.resumeGame();else this.pauseGame('已暂停');}if(this.page!=='play')return;const map:Partial<Record<KeyCode,string>>={[KeyCode.KEY_J]:'light',[KeyCode.KEY_Q]:'rain',[KeyCode.KEY_E]:'heal',[KeyCode.KEY_F]:'nova',[KeyCode.KEY_L]:'dodge',[KeyCode.KEY_R]:'frost',[KeyCode.KEY_G]:'flame',[KeyCode.KEY_T]:'storm'};const id=map[e.keyCode];if(id)this.skill(id);if(e.keyCode===KeyCode.KEY_K){this.humanUntil=this.sessionClock+2;this.model?.chargeBegin();}if(e.keyCode>=KeyCode.DIGIT_1&&e.keyCode<=KeyCode.DIGIT_3)this.model?.spend(e.keyCode-KeyCode.DIGIT_1+1);}
 private keyUp(e:EventKeyboard){this.keys.delete(e.keyCode);if(e.keyCode===KeyCode.KEY_K&&this.page==='play')this.model?.chargeRelease();}
 private local(e:EventTouch):Point {const p=e.getUILocation();const q=this.root.getComponent(UITransform)!.convertToNodeSpaceAR(new Vec3(p.x,p.y));return {x:q.x,y:q.y};}
 private touchStart(e:EventTouch){if(this.webOverlay)return;if(this.page!=='play'||this.stickId!==null)return;const p=this.local(e);if(p.x<-250&&p.y<100){this.stickId=e.getID();this.origin=p;}}
 private touchMove(e:EventTouch){if(this.webOverlay)return;if(e.getID()!==this.stickId||this.page!=='play')return;const p=this.local(e);const x=(p.x-this.origin.x)/65,y=(p.y-this.origin.y)/65;this.stick=Math.hypot(x,y)<.1?{x:0,y:0}:{x,y};this.humanUntil=this.sessionClock+2;}
 private touchEnd(e:EventTouch){if(e.getID()===this.chargeTouch){this.chargeTouch=null;this.model?.chargeRelease();}if(e.getID()===this.stickId){this.stickId=null;this.stick={x:0,y:0};}}
 private touchCancel(e:EventTouch){if(e.getID()===this.stickId){this.stickId=null;this.stick={x:0,y:0};}if(e.getID()===this.chargeTouch){this.chargeTouch=null;this.model?.cancelCharge();}}
 update(dt:number){this.webClock+=dt;if(this.webOverlay&&this.webClock>.08){this.webClock=0;this.sendWebState();}this.sessionClock+=dt;const m=this.model;if(!m)return;if(this.page==='pause'){this.info.string='已暂停 · 点击暂停或 Esc 继续 · '+this.saveMessage;return;}if(this.page!=='play')return;
  this.move={x:this.webStick.x+this.stick.x+(this.keys.has(KeyCode.KEY_D)||this.keys.has(KeyCode.ARROW_RIGHT)?1:0)-(this.keys.has(KeyCode.KEY_A)||this.keys.has(KeyCode.ARROW_LEFT)?1:0),y:this.webStick.y+this.stick.y+(this.keys.has(KeyCode.KEY_W)||this.keys.has(KeyCode.ARROW_UP)?1:0)-(this.keys.has(KeyCode.KEY_S)||this.keys.has(KeyCode.ARROW_DOWN)?1:0)};if(Math.hypot(this.move.x,this.move.y)>.1)this.humanUntil=this.sessionClock+2;
  const member=(this.profile.memberUntil||0)>Date.now();if(this.speed===4&&!member)this.speed=3;
  const controlled=this.takeover&&m.mode==='explore'&&this.sessionClock>this.humanUntil;
  const wasWaiting=m.route?.waiting;
  this.move=advance(m,dt,this.speed,this.move,this.auto,controlled?this.pilot:null,this.director,this.adaptive&&m.mode==='explore');
  if(m.route?.waiting&&!wasWaiting){this.resetGesture();this.persist();}
  this.showRouteReward(m);
  this.rival?.step(dt,this.speed);if(this.rivalLabel&&this.rival)this.rivalLabel.string='AI · '+rankName((this.profile.rank||freshRank()).rating)+'影\n击破 '+this.rival.model.kills+' · 境界 '+this.rival.model.level+'\n'+this.rival.score+' 分';
  this.applyMood();this.speedLabel.string='速度 '+this.speed+'×';this.aiLabel.string=m.mode==='ranked'?'排位 · 手动':this.takeover?(controlled?'AI 接管中':'手动优先'):'AI 接管 关';
  this.adaptiveLabel.string=m.mode==='ranked'?'排位 · 固定':this.adaptive?'自适应 开':'自适应 关';
  this.directorLabel.string=m.mode==='ranked'?'AI 排位 · '+Math.max(0,Math.ceil(90-m.elapsed))+'s · 我 '+trialScore(m.kills,m.wave,m.elapsed,m.player.hp/m.maxHp)+' : AI '+(this.rival?.score||0)+' 分':'自适应'+(this.adaptive?' · '+this.director.reason:' 关闭')+' · '+this.palette.name+'主题';
  if(m.route){this.aiLabel.string='远征 · 手动';this.adaptiveLabel.string='远征 · 固定';}
  if(m.route)this.directorLabel.string=`${m.route.chapter}/3 ${m.route.marker.name} · ${m.route.instruction(m.player)}`;
  this.saveClock+=dt;if(this.saveClock>3){this.saveClock=0;this.persist();}
  this.bountyLabel.string='悬赏 '+(m.kills%8)+' / 8 · 奖励 8 修炼 + 1 领悟'+(m.combo>1?'  |  '+m.combo+' 连斩':'');
  this.hud.string='行者 · 境界 '+m.level+'    '+Math.ceil(m.player.hp)+' / '+m.maxHp;
  this.envLabel.string='第 '+m.wave+' 潮 · '+weatherNames[m.world.weather]+' · '+m.world.phase+'\n'+Math.floor(m.world.hour).toString().padStart(2,'0')+':'+Math.floor(m.world.hour%1*60).toString().padStart(2,'0')+'  '+(m.world.sample(m.player.x,m.player.y).biome==='snow'?'雪原':m.world.sample(m.player.x,m.player.y).biome==='dry'?'旱野':'青野')+'  下一变化 '+Math.ceil(m.world.nextWeather)+'s';this.moodLabel.string='心境：'+moodNames[m.world.mood];this.info.string=m.status==='playing'?'击破 '+m.kills+' · 修炼 '+this.profile.coins+' · 领悟 '+m.points+(m.points?'（1攻 / 2生 / 3雨刃）':'')+(m.rest>0?' · 下一波即将到来':''):'试炼结束';
  this.screenShake=Math.max(0,this.screenShake-dt*28);
  const shakeX=this.screenShake>0?(Math.sin(this.sessionClock*83)*this.screenShake):0;
  const shakeY=this.screenShake>0?(Math.cos(this.sessionClock*97)*this.screenShake*.7):0;
  this.actors.setPosition(-m.player.x+shakeX,-m.player.y+shakeY);this.gfx.node.setPosition(-m.player.x+shakeX,-m.player.y+shakeY);this.fxRoot.setPosition(-m.player.x+shakeX,-m.player.y+shakeY);this.worldPainter?.update(m.world,m.player.x,m.player.y);this.drawWeather(m,dt*this.speed);
  const atkLean=m.poseTimer>0?(m.attackPose==='light1'?-6*m.player.facing:m.attackPose==='light2'?9*m.player.facing:m.attackPose==='heavy'?11*m.player.facing:m.attackPose==='dodge'?-12*m.player.facing:5*m.player.facing):0;
  const atkScale=m.poseTimer>0&&m.attackPose==='light2'?1.07:m.poseTimer>0&&m.attackPose==='heavy'?1.09:1;
  this.playerNode.setPosition(m.player.x,m.player.y+77);this.playerNode.setScale(m.player.facing*atkScale,atkScale,1);this.playerNode.angle=m.player.charging?m.player.facing*(8+m.player.charge*8):atkLean;
  if(m.attackPose==='dodge'&&m.poseTimer>.24&&(!this.dashGhosts.length||Math.hypot(this.dashGhosts[this.dashGhosts.length-1].x-m.player.x,this.dashGhosts[this.dashGhosts.length-1].y-m.player.y)>24)){this.dashGhosts.push({x:m.player.x,y:m.player.y,life:.26});}
  for(const dg of this.dashGhosts)dg.life-=dt;
  this.dashGhosts=this.dashGhosts.filter(dg=>dg.life>0);
  this.animationClock+=dt*this.speed;let frame=7;
  if(m.player.charging)frame=8;else if(m.poseTimer>0){if(m.attackPose==='dodge')frame=11;else if(m.attackPose==='heavy'){const t=1-m.poseTimer/.42;frame=t<.2?8:t<.7?9:10;}else if(m.attackPose==='light1'){frame=5+Math.min(2,Math.floor((1-m.poseTimer/.28)*3));}else if(m.attackPose==='light2'){const t=1-m.poseTimer/.28;frame=t<.25?8:t<.65?9:10;}else frame=4+Math.min(3,Math.floor((1-m.poseTimer/.28)*4));}else if(Math.hypot(this.move.x,this.move.y)>.1)frame=Math.floor(this.animationClock*9)%4;
  if(this.heroFrames.length===12&&frame!==this.heroFrameIndex){this.playerNode.getComponent(Sprite)!.spriteFrame=this.heroFrames[frame];this.heroFrameIndex=frame;}
  let opacity=this.playerNode.getComponent(UIOpacity);if(!opacity)opacity=this.playerNode.addComponent(UIOpacity);opacity.opacity=m.player.invuln>0?190+65*Math.abs(Math.sin(m.elapsed*16)):255;

  for(const e of m.enemies){let n=this.views.get(e.id);if(!n){n=this.image('art/characters/'+['paperling','bellshade','stoneback','paperling','bellshade','stoneback'][e.kind]+'/portrait',e.x,e.y+30,(e.kind===2||e.kind===5)?112:85,(e.kind===2||e.kind===5)?120:100,this.actors);this.label(e.routeGuard?'鎏墨巡卫':['纸灵','铃影','石背','焰魇','霜铃','雷傀'][e.kind],0,72,130,24,15,n);this.views.set(e.id,n);}n.setPosition(e.x,e.y+30);
   if(e.routeGuard&&e.hp<=e.max/2&&!this.enragedGuards.has(e.id)){this.enragedGuards.add(e.id);const tag=n.getComponentInChildren(Label);if(tag){tag.string='鎏墨巡卫 · 狂暴';tag.color=red;}m.effects.push({x:e.x,y:e.y+25,kind:'danger',radius:95,life:.75,max:.75,text:'巡卫狂暴！'});}
   const sprite=n.getComponent(Sprite)!;sprite.color=e.flash>0?new Color(255,188,174):(e.frozenUntil||0)>m.elapsed?new Color(135,219,255):e.routeGuard&&e.hp<=e.max/2?new Color(255,155,130):e.kind===3?new Color(255,160,108):e.kind===4?new Color(147,213,255):e.kind===5?new Color(200,159,245):Color.WHITE;n.angle=e.state==='windup'?Math.sin(m.elapsed*30)*4:0;}
  const ids=new Set(m.enemies.map(e=>e.id));for(const [id,n] of this.views)if(!ids.has(id)){n.destroy();this.views.delete(id);}
  const footY=(n:Node)=>n.position.y-(n===this.playerNode?77:30);const ordered=this.actors.children.slice().sort((a,b)=>footY(b)-footY(a));
  const orderChanged=ordered.some((n,i)=>this.actors.children[i]!==n);
  if(orderChanged)ordered.forEach((n,i)=>n.setSiblingIndex(i));
  this.draw(m);this.renderFX(m);
  for(const [id,l]of this.buttons){const key=id as keyof Model['cd'];const locked=id==='nova'&&!this.profile.nodes.nova||id==='frost'&&m.level<3||id==='flame'&&m.level<2||id==='storm'&&m.level<5;l.string=locked?'锁':id==='heavy'&&m.player.charging?Math.floor(Math.min(1,m.player.charge/1.1)*100)+'%':m.cd[key]>0?m.cd[key].toFixed(1):'';}
  for(const n of this.growthWidgets)n.active=m.points>0&&!this.webOverlay;if(this.stickThumb){const len=Math.hypot(this.stick.x,this.stick.y)||1;this.stickThumb.setPosition(this.stick.x/Math.max(1,len)*38,this.stick.y/Math.max(1,len)*38);}

  this.drawMeters(m);if(m.status!=='playing'){
   let rankMessage='',rankWon=false;if(m.mode==='ranked'){const score=trialScore(m.kills,m.wave,m.elapsed,m.player.hp/m.maxHp);const record=settleRank(this.profile,m.rankId,score,this.rival?.score||m.rankTarget,m.status==='won'&&score>=(this.rival?.score||m.rankTarget));rankWon=record.won;rankMessage='AI 排位 '+score+' : '+(this.rival?.score||m.rankTarget)+' 分 · '+(record.delta>0?'+':'')+record.delta+' 段位分';}
   this.persist();this.showResults(m,rankMessage,rankWon);}
 }

 private showResults(m:Model,message:string,rankWon:boolean){
  this.page='results';this.music.pause();const layer=this.makeNode('Results overlay');layer.active=!this.webOverlay;layer.addComponent(UITransform).setContentSize(1280,720);layer.addComponent(BlockInputEvents);
  const shade=layer.addComponent(Graphics);shade.fillColor=new Color(5,14,24,170);shade.rect(-640,-360,1280,720);shade.fill();this.panel(0,0,650,410,layer);
  this.label(m.route?(m.status==='won'?'墨痕已镇封':'远征结束'):m.mode==='ranked'?(rankWon?'论 剑 获 胜':'论剑未达标'):'重整心境，再入雨中',0,132,600,60,34,layer);
  this.label(m.route?`完成 ${m.route.cleared}/3 段 · ${Math.ceil(m.elapsed)} 秒${m.status==='won'?' · 奖励 36 修炼点':''}`:message||'击破 '+m.kills+' · 境界 '+m.level+' · 修炼点 '+this.profile.coins+' 已保留',0,61,600,48,22,layer);
  this.label(m.mode==='ranked'?rankName(this.profile.rank!.rating)+' · '+this.profile.rank!.rating+' 段位分':'本局最高 '+m.bestCombo+' 连斩 · 完成悬赏 '+Math.floor(m.kills/8)+' 次',0,2,580,35,20,layer,gold);
  this.button('永久修炼',-135,-65,230,62,()=>{this.model=null;this.training();},layer);this.button('返回渡口',135,-65,230,62,()=>this.menu(),layer);
  this.button(m.mode==='ranked'?'再战 AI 排位':m.route?'再次远征':'再入无限试炼',0,-146,500,54,()=>this.startRun(false,m.mode),layer);
 }
 private drawMeters(m:Model){const g=this.meters;g.clear();if(this.webOverlay)return;const accent=this.palette.accent;g.fillColor=new Color(5,21,27,235);g.roundRect(-535,290,245,10,5);g.fill();g.fillColor=m.player.hp/m.maxHp<.3?red:accent;g.roundRect(-533,292,241*m.player.hp/m.maxHp,6,3);g.fill();g.fillColor=gold;g.rect(-533,279,241*m.xp/(4+m.level),3);g.fill();
  for(const [id,position]of this.skillPositions){const {x,y,r}=position;const cd=m.cd[id as keyof Model['cd']];const locked=id==='nova'&&!this.profile.nodes.nova||id==='frost'&&m.level<3||id==='flame'&&m.level<2||id==='storm'&&m.level<5;if(cd>0||locked){g.fillColor=new Color(5,20,26,locked?155:95);g.circle(x,y,r-2);g.fill();}if(id==='heavy'&&m.player.charging){g.strokeColor=gold;g.lineWidth=4;g.arc(x,y,r+3,Math.PI/2,Math.PI/2+Math.PI*2*Math.min(1,m.player.charge/1.1),false);g.stroke();}}
  if(m.mode==='ranked')return;
  g.fillColor=new Color(13,32,42,170);g.circle(550,150,46);g.fill();for(let iy=-3;iy<=3;iy++)for(let ix=-3;ix<=3;ix++){const t=m.world.sample(m.player.x+ix*105,m.player.y+iy*105);g.fillColor=t.water?(t.ice?new Color(188,225,241):new Color(88,158,180)):t.biome==='snow'?new Color(208,224,225):t.biome==='dry'?gold:new Color(131,173,115);g.rect(550+ix*9-4,150+iy*9-4,8,8);g.fill();}g.fillColor=paper;g.circle(550,150,3);g.fill();

 }
 private renderFX(m:Model){const active=new Set(m.effects);for(const [effect,n]of this.fxViews)if(!active.has(effect)){n.destroy();this.fxViews.delete(effect);}
  const paths:Record<string,string>={light:'slash_mid',combo_finisher:'slash_long',heavy:'slash_long',rain:'ink_burst',nova:'ink_cloud',enemy_slash:'slash_mid',enemy_heavy:'impact_heavy',enemy_wave:'rain_ring',hit:'impact_heavy',frost:'rain_ring',flame:'ink_burst',storm:'ink_cloud',lightning:'impact_heavy',heal:'rain_ring',level:'rain_ring',hurt:'ink_burst',dodge:'splash_rain'};
  for(const f of m.effects){let n=this.fxViews.get(f);if(!n){n=this.makeNode('effect',this.fxRoot);const size=f.kind==='hit'?65:Math.min(330,f.radius*1.35);this.image('art/vfx/'+(paths[f.kind]||'rain_ring'),0,20,size,f.kind==='heal'||f.kind==='level'||f.kind==='dodge'?60:size*.8,n);
    if(['heavy','combo_finisher','rain','nova','enemy_heavy','frost'].includes(f.kind))this.image('art/vfx/'+(f.kind==='heavy'||f.kind==='combo_finisher'?'ink_stroke':'rain_ring'),0,-5,size*1.05,75,n);
    if(f.kind==='rain')for(let i=0;i<3;i++){const slash=this.image('art/vfx/slash_long',-100+i*100,40,100,140,n);slash.angle=-45;}
    if(f.text)this.label(f.text,0,70,130,35,24,n,gold);n.addComponent(UIOpacity);
    if(f.kind==='frost'||f.kind==='flame'||f.kind==='lightning'||f.kind==='storm'||f.kind==='combo_finisher'){
     const tint=f.kind==='frost'?new Color(155,225,255):f.kind==='flame'?new Color(255,156,84):f.kind==='combo_finisher'?new Color(142,245,225):new Color(205,178,255);
     for(const s of n.getComponentsInChildren(Sprite))s.color=tint;
    }
    if(!this.seenFinisher.has(f)){
     this.seenFinisher.add(f);
     if(f.kind==='heavy')this.screenShake=Math.max(this.screenShake,6.5);
     else if(f.kind==='combo_finisher')this.screenShake=Math.max(this.screenShake,4.5);
     else if(f.kind==='nova'||f.kind==='storm'||f.kind==='hurt'||f.kind==='danger')this.screenShake=Math.max(this.screenShake,7.5);
    }
    this.fxViews.set(f,n);}
   const t=1-f.life/f.max;n.setPosition(f.x,f.y+(f.text?t*35:0));n.setScale(.85+t*.3,.85+t*.3);if(f.kind==='light'||f.kind==='heavy'||f.kind==='combo_finisher')n.angle=f.angle||0;n.getComponent(UIOpacity)!.opacity=Math.min(255,f.life/f.max*420);
   if(!this.heard.has(f)){this.heard.add(f);const sound=f.kind==='light'?'attack_light_swish':f.kind==='heavy'||f.kind==='combo_finisher'?'attack_heavy_slice':f.kind==='hit'?'hit_paper':f.kind==='rain'||f.kind==='nova'?'rain_chain_ink':'';const clip=this.clips.get(sound);if(clip&&!this.muted)this.sound.playOneShot(clip,.45);}
  }
 }
 private drawWeather(m:Model,dt:number){const w=m.world,g=this.weatherGfx;g.clear();this.climateClock+=dt;
  const snow=w.weather==='snow',rain=w.weather==='rain'||w.weather==='storm';const color=snow?new Color(225,239,244,70):w.weather==='heat'?new Color(246,190,85,30):w.weather==='cloud'?new Color(67,78,99,40):rain?new Color(37,58,86,50):new Color(244,221,157,15);
  g.fillColor=color;g.rect(-640,-360,1280,720);g.fill();if(w.weather==='sun'||w.weather==='heat'){g.fillColor=new Color(255,236,171,w.weather==='heat'?25:14);for(let i=0;i<3;i++){const shift=Math.sin(this.climateClock*.07+i)*30;g.moveTo(-650+i*310+shift,360);g.lineTo(-510+i*310+shift,360);g.lineTo(-90+i*310+shift,-360);g.lineTo(-250+i*310+shift,-360);g.close();g.fill();}}
  if(w.night>0){g.fillColor=new Color(9,18,47,Math.min(130,w.night*150));g.rect(-640,-360,1280,720);g.fill();}
  if(rain||snow){g.strokeColor=snow?new Color(245,251,255,210):new Color(188,219,234,140);g.lineWidth=snow?2:1;const count=snow?65:110;for(let i=0;i<count;i++){const x=((i*197.3+Math.sin(this.climateClock+i)*14+this.climateClock*(snow?17:90))%1400)-700,y=((i*83.9-this.climateClock*(snow?44:420))%800+800)%800-400;if(snow){g.fillColor=new Color(241,249,251,190);g.circle(x,y,1.5+i%3*.5);g.fill();}else{g.moveTo(x,y);g.lineTo(x-7,y+20);}}g.stroke();}
  if(w.weather==='storm'&&Math.sin(w.weatherTime*1.7)>.985){g.fillColor=new Color(220,230,255,95);g.rect(-640,-360,1280,720);g.fill();g.strokeColor=new Color(230,236,255);g.lineWidth=3;g.moveTo(210,360);g.lineTo(180,235);g.lineTo(210,250);g.lineTo(150,100);g.stroke();}

 }
 private drawRoute(m:Model,g:Graphics){
  const route=m.route;
  if(!route||route.phase==='complete'||route.waiting)return;
  const {x,y,radius}=route.marker;
  g.fillColor=new Color(25,145,139,43);
  g.circle(x,y,radius);g.fill();
  g.strokeColor=cyan;g.lineWidth=3;
  g.circle(x,y,radius);g.stroke();
  g.fillColor=gold;
  g.circle(x,y,7);g.fill();
  if(route.fraction>0){
   g.strokeColor=gold;g.lineWidth=6;
   g.arc(x,y,radius+4,Math.PI/2,Math.PI/2+Math.PI*2*route.fraction,false);g.stroke();
  }
  const dx=x-m.player.x,dy=y-m.player.y,dist=Math.hypot(dx,dy);
  if(dist>radius){
   const ux=dx/dist,uy=dy/dist,nx=-uy,ny=ux,r=68;
   const tipX=m.player.x+ux*(r+16),tipY=m.player.y+uy*(r+16);
   const baseX=m.player.x+ux*r,baseY=m.player.y+uy*r;
   g.fillColor=gold;
   g.moveTo(tipX,tipY);
   g.lineTo(baseX+nx*9,baseY+ny*9);
   g.lineTo(baseX-nx*9,baseY-ny*9);
   g.close();g.fill();
   g.strokeColor=new Color(14,30,37,220);g.lineWidth=1.5;g.stroke();
  }
 }
 private draw(m:Model){const g=this.gfx;g.clear();this.drawRoute(m,g);
  if(m.shrine){
   const s=m.shrine,scol=s.kind==='heal'?new Color(115,232,175):s.kind==='haste'?cyan:gold;
   g.fillColor=new Color(scol.r,scol.g,scol.b,36);g.circle(s.x,s.y,68);g.fill();
   g.strokeColor=scol;g.lineWidth=2.5;g.circle(s.x,s.y,68);g.stroke();
   g.fillColor=scol;g.circle(s.x,s.y,9+Math.sin(m.elapsed*6)*2);g.fill();
   if(s.progress>0){g.strokeColor=gold;g.lineWidth=5;g.arc(s.x,s.y,73,Math.PI/2,Math.PI/2+Math.PI*2*Math.min(1,s.progress/1.1),false);g.stroke();}
   if(!m.route){
    const dx=s.x-m.player.x,dy=s.y-m.player.y,dist=Math.hypot(dx,dy);
    if(dist>110){const ux=dx/dist,uy=dy/dist,nx=-uy,ny=ux,r=62;g.fillColor=scol;g.moveTo(m.player.x+ux*(r+14),m.player.y+uy*(r+14));g.lineTo(m.player.x+ux*r+nx*8,m.player.y+uy*r+ny*8);g.lineTo(m.player.x+ux*r-nx*8,m.player.y+uy*r-ny*8);g.close();g.fill();}
   }
  }
  for(const dg of this.dashGhosts){const a=Math.floor(130*dg.life/.26);g.fillColor=new Color(131,219,191,a);g.ellipse(dg.x,dg.y+30,20,38);g.fill();}
  for(const e of m.enemies){g.fillColor=new Color(7,19,24,80);g.ellipse(e.x,e.y,32,12);g.fill();if(e.routeGuard){const enraged=e.hp<=e.max/2;g.strokeColor=enraged?red:gold;g.lineWidth=enraged?6:5;g.circle(e.x,e.y,enraged?46+Math.sin(m.elapsed*12)*3:43);g.stroke();}g.fillColor=new Color(6,18,24,200);g.roundRect(e.x-31,e.y+81,62,8,3);g.fill();g.fillColor=e.routeGuard?gold:red;g.roundRect(e.x-29,e.y+83,58*e.hp/e.max,4,2);g.fill();if(e.state==='windup'){g.strokeColor=gold;g.lineWidth=3;g.circle(e.aim.x,e.aim.y,(e.kind===2||e.kind===5)?100:(e.kind===1||e.kind===4)?25:60);g.stroke();g.fillColor=new Color(224,100,68,55);const radius=(e.kind===2||e.kind===5)?100:(e.kind===1||e.kind===4)?25:60;g.circle(e.aim.x,e.aim.y,radius);g.fill();
   const duration=enemyWindup(e);g.strokeColor=red;g.lineWidth=5;g.arc(e.aim.x,e.aim.y,radius+4,Math.PI/2,Math.PI/2+Math.PI*2*Math.max(.02,1-e.timer/duration),false);g.stroke();
  if(e.kind===3||e.kind===1||e.kind===4){g.lineWidth=2;g.strokeColor=new Color(227,106,87,165);g.moveTo(e.x,e.y);g.lineTo(e.aim.x,e.aim.y);g.stroke();}}}
  for(const b of m.bullets){g.fillColor=gold;g.circle(b.x,b.y,7);g.fill();g.strokeColor=red;g.moveTo(b.x,b.y);g.lineTo(b.x-b.vx*.06,b.y-b.vy*.06);g.stroke();}
  for(const f of m.effects){if(['light','combo_finisher','heavy','rain','nova','hit','flame','storm'].includes(f.kind))continue;const t=1-f.life/f.max;g.lineWidth=f.kind==='heavy'?6:3;g.strokeColor=f.kind==='danger'||f.kind==='hurt'?red:f.kind==='heal'?cyan:gold;g.circle(f.x,f.y,Math.max(1,f.radius*(.45+t*.55)));g.stroke();}
  if(m.player.charging){
   const full=m.player.charge>=1.1;
   g.lineWidth=full?5:4;g.strokeColor=full?gold:new Color(242,200,127,190);
   g.circle(m.player.x,m.player.y,(full?54+Math.sin(m.elapsed*18)*5:30+m.player.charge*22));g.stroke();
  }
 }
}
