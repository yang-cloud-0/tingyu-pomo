(() => {
  'use strict';
  const root=document.createElement('div');root.id='tingyu-web-controls';
  root.innerHTML=`
  <header id="web-hud">
   <div class="hud-line hud-top">
    <div class="hud-brand"><strong>听雨 · 破墨 <small>0.3.0</small></strong><div id="web-bars" hidden><div class="bar-track hp-track"><div id="web-hp-fill"></div></div><div class="bar-track xp-track"><div id="web-xp-fill"></div></div></div></div>
    <span id="web-vitals">正在载入试炼…</span>
    <button data-action="pause" id="web-pause" hidden>暂停</button>
   </div>
   <div class="hud-line controls-line"><span class="speed-title">倍速</span><div role="group" aria-label="游戏倍速" id="speed-options">
    <button data-speed="1" aria-label="1倍速">1×</button><button data-speed="2" aria-label="2倍速">2×</button><button data-speed="3" aria-label="3倍速">3×</button><button data-speed="4" aria-label="4倍速体验会员">4× ◇</button></div>
    <button data-action="mood" id="web-mood">心境</button><button data-action="takeover" id="web-ai">AI 接管：关</button><button id="web-more" aria-expanded="false">菜单</button>
   </div>
   <div id="web-status" aria-live="off"></div>
   <div id="web-route" hidden><strong id="web-route-status"></strong><span id="web-relics"></span></div>
   <nav id="web-menu" hidden><button data-action="loadout">配置技能</button><button data-action="adaptive" id="web-adaptive">自适应：开</button><button data-action="auto" id="web-auto">自动近战：开</button><button data-action="settings">试炼设置</button><button data-action="training">永久修炼</button><button data-action="ranked">AI 排位</button><button data-action="membership">体验会员</button><button data-action="save-menu">保存并返回渡口</button></nav>
  </header>
  <button id="web-back" data-action="back" hidden>返回试炼 / 渡口</button><div id="touch-joystick" role="slider" aria-label="移动摇杆，按住拖动" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" hidden><div id="joystick-thumb"></div><span>按住拖动移动</span></div>
  <div id="web-growth" hidden><span id="web-growth-tip">领悟点</span><button data-grow="1">[1] 攻击 +2</button><button data-grow="2">[2] 生命 +15</button><button data-grow="3">[3] 雨刃精进</button></div>
  <div id="web-actions" aria-label="战斗技能" hidden><button data-slot="0" class="act-skill"></button><button data-skill="dodge" class="act-sub">闪避 L</button><button id="web-heavy" class="act-main act-heavy" aria-label="蓄力攻击，按住后松开">按住蓄力 K</button><button data-slot="1" class="act-skill"></button><button data-slot="2" class="act-skill"></button><button data-skill="light" class="act-main act-light">轻击 J</button></div>
  <div id="web-dialog-backdrop" hidden><section id="web-dialog" role="dialog" aria-modal="true" aria-labelledby="web-dialog-title"><div id="web-dialog-badge" hidden>水墨武侠动作 · V0.3.0</div><h1 id="web-dialog-title"></h1><p id="web-dialog-copy"></p><div id="web-dialog-actions"></div></section></div>`;
  document.body.append(root);
  const $=id=>document.getElementById(id), send=(action,extra={})=>document.dispatchEvent(new CustomEvent('tingyu-control',{detail:{action,...extra}}));
  let state={},dialogPhase='',menuHasRun=false,pointer=null,heavyPointer=null;
  function closeMenu(){if(!$('web-menu').hidden){$('web-menu').hidden=true;$('web-more').setAttribute('aria-expanded','false');}}
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    if(b.dataset.speed)send('speed',{speed:Number(b.dataset.speed)});
    else if(b.dataset.relic)send('route-relic',{relic:b.dataset.relic});
    else if(b.dataset.action)send(b.dataset.action);
    else if(b.dataset.grow)send('grow',{which:Number(b.dataset.grow)});
    else if(b.dataset.skill)send('skill',{skill:b.dataset.skill});
    else if(b.dataset.slot)send('skill',{skill:(state.skills||[])[Number(b.dataset.slot)]});
    if(b.id==='web-more'){$('web-menu').hidden=!$('web-menu').hidden;b.setAttribute('aria-expanded',String(!$('web-menu').hidden));}
    else closeMenu();
  });
  document.addEventListener('pointerdown',e=>{if(!$('web-menu').hidden&&!e.target.closest('#web-menu')&&!e.target.closest('#web-more'))closeMenu();},true);
  const pad=$('touch-joystick'),thumb=$('joystick-thumb');
  function move(e){
    if(pointer!==e.pointerId)return;e.preventDefault();
    const r=pad.getBoundingClientRect(),radius=r.width*.34;let x=(e.clientX-r.left-r.width/2)/radius,y=(r.top+r.height/2-e.clientY)/radius;
    const length=Math.hypot(x,y);if(length<.08)x=y=0;else if(length>1){x/=length;y/=length;}
    thumb.style.transform=`translate(${x*radius}px,${-y*radius}px)`;pad.setAttribute('aria-valuenow',String(Math.round(x*100)));send('stick',{x,y});
  }
  function stop(){pointer=null;thumb.style.transform='translate(0,0)';pad.setAttribute('aria-valuenow','0');pad.classList.remove('held');send('stick',{x:0,y:0});}
  pad.addEventListener('pointerdown',e=>{if(pointer!==null||state.phase!=='play')return;e.preventDefault();e.stopPropagation();pointer=e.pointerId;pad.setPointerCapture(pointer);pad.classList.add('held');move(e);});
  pad.addEventListener('pointermove',move);
  for(const kind of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(kind,e=>{if(pointer===e.pointerId)stop();});
  const heavy=$('web-heavy');
  heavy.addEventListener('pointerdown',e=>{if(state.phase!=='play'||heavy.disabled||heavyPointer!==null)return;e.preventDefault();heavyPointer=e.pointerId;heavy.setPointerCapture(e.pointerId);send('charge-start');});
  heavy.addEventListener('pointerup',e=>{if(heavyPointer===e.pointerId){heavyPointer=null;send('charge-release');}});
  for(const kind of ['pointercancel','lostpointercapture'])heavy.addEventListener(kind,e=>{if(heavyPointer===e.pointerId){heavyPointer=null;send('charge-cancel');}});
  function cancel(){stop();heavyPointer=null;send('charge-cancel');}
  window.addEventListener('blur',cancel);window.addEventListener('resize',cancel);document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
  const playKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight',
    'KeyJ','KeyK','KeyL','KeyQ','KeyE','KeyF','KeyG','KeyR','KeyT','Digit1','Digit2','Digit3','Escape']);
  function forwardKeyboard(event){
    if(event.type==='keydown'&&state.phase==='route-reward'&&['Digit1','Digit2','Digit3'].includes(event.code)){
      const idx=Number(event.code.slice(-1))-1;
      const relic=(state.routeChoices||[])[idx];
      if(relic){event.preventDefault();send('route-relic',{relic:relic.id});}
      return;
    }
    const canvas=$('GameCanvas');
    if(!canvas||event.target===canvas||event.isComposing||event.ctrlKey||event.altKey||event.metaKey)return;
    if(!playKeys.has(event.code))return;
    if(event.type==='keydown'&&state.phase!=='play'&&(state.phase!=='pause'||event.code!=='Escape'))return;
    event.preventDefault();
    canvas.dispatchEvent(new KeyboardEvent(event.type,{code:event.code,key:event.key,repeat:event.repeat}));
  }
  window.addEventListener('keydown',forwardKeyboard,true);
  window.addEventListener('keyup',forwardKeyboard,true);
  const names={rain:'雨刃',heal:'回息',nova:'墨潮',flame:'焰息',frost:'霜域',storm:'天雷',light:'轻击',dodge:'闪避'};
  const hotkeys={rain:'Q',heal:'E',nova:'F',flame:'G',frost:'R',storm:'T',light:'J',dodge:'L'};
  function dialog(phase){
    const samePhase=dialogPhase===phase;
    if(samePhase&&phase!=='menu')return;
    dialogPhase=phase;
    const badge=$('web-dialog-badge');
    badge.hidden=phase!=='menu';
    const rankLine=state.rankSummary?`\n${state.rankSummary} · 修炼点 ${state.coins}`:'';
    const info={
      menu:['听雨 · 破墨','水墨无垠试炼 · 三连斩衔接蓄力重击 · 灵泉奇遇与三段远征。'+rankLine,[
        ['全新试炼','start'],['墨痕远征','expedition'],
        ...(state.hasRun?[['继续上次试炼','continue']]:[]),['永久修炼','training'],['AI 排位','ranked']]],
      expedition:['墨痕远征','点亮听雨碑，击败断墨桥巡卫，再坚守回澜阵阵眼。前两段各选一件遗物。通关奖励 36 修炼点。\n'+state.routeRecord+
        (state.hasRun?'\n开启远征会替换当前未结束的试炼。':''),[['开启远征','expedition-start'],['返回渡口','menu']]],
      'route-reward':['选择一件遗物','战斗已暂停。点选或按 1 / 2 / 3 选择后进入下一段。',[]],
      pause:['试炼已暂停','返回页面后，先点击继续，再拖动摇杆。',[['继续试炼','resume'],['保存并返回渡口','save-menu']]],
      results:[state.resultTitle||'本局已结束',(state.resultCopy||'')+'。摇杆已停用，点击再来一局重新开始。',[
        [state.expedition?'再次远征':'再来一局','restart'],['永久修炼','training'],['返回渡口','menu']]],
      membership:['4 倍速 · 体验会员','普通速度支持 1× / 2× / 3×。免费本机体验有效 24 小时，不收款。',[
        [state.member?'使用 4 倍速':'免费开启 24 小时体验','member-trial'],['返回试炼 / 渡口','back']]],
    }[phase];
    $('web-dialog-backdrop').hidden=!info;
    if(!info)return;
    setText($('web-dialog-title'),info[0]);
    setText($('web-dialog-copy'),info[1]);
    // Keep the same targets between pointerdown and click as menu state ticks.
    const hasRun=Boolean(state.hasRun);
    if(phase==='menu'&&samePhase&&menuHasRun===hasRun)return;
    if(phase==='menu')menuHasRun=hasRun;
    const actions=$('web-dialog-actions');
    actions.replaceChildren();
    for(const [text,action] of info[2]){
      const button=document.createElement('button');
      button.textContent=text;
      button.dataset.action=action;
      actions.append(button);
    }
    if(phase==='route-reward'){
      state.routeChoices.forEach((relic,idx)=>{
        const button=document.createElement('button');
        const name=document.createElement('strong');
        const description=document.createElement('span');
        button.dataset.relic=relic.id;
        name.textContent=`[${idx+1}] ${relic.name}`;
        description.textContent=relic.description;
        button.append(name,description);
        actions.append(button);
      });
    }
  }
  function setText(el,text){if(el.textContent!==text)el.textContent=text;}
  document.addEventListener('tingyu-state',e=>{
    state=e.detail;root.style.setProperty('--accent',state.accent);root.style.setProperty('--panel',state.panel);
    root.dataset.phase=state.phase;$('web-back').hidden=!['training','loadout','options','ranked'].includes(state.phase);root.dataset.playerX=String(state.x);root.dataset.playerY=String(state.y);
    $('web-bars').hidden=!state.hasModel;
    if(state.hasModel){
      const hpPct=Math.max(0,Math.min(100,(state.hp/(state.maxHp||100))*100));
      const xpPct=Math.max(0,Math.min(100,((state.xp||0)/(state.xpNeed||5))*100));
      $('web-hp-fill').style.width=hpPct.toFixed(1)+'%';
      $('web-hp-fill').dataset.low=hpPct<32?'1':'0';
      $('web-xp-fill').style.width=xpPct.toFixed(1)+'%';
    }
    setText($('web-vitals'),state.hasModel?`生命 ${Math.ceil(state.hp)}/${state.maxHp} · 境${state.level} · ${state.wave}潮${state.combo>1?' · '+state.combo+'斩':''}`:'本机试炼 · 退出保留成长');
    const extras=[state.hasteActive?'墨韵迅捷':'',state.shrineInfo||'',state.points?'领悟点 '+state.points:'',state.rankInfo||''].filter(Boolean).join(' · ');
    setText($('web-status'),state.hasModel?`${state.weather} · 击破 ${state.kills} · 坐标 ${Math.round(state.x)}, ${Math.round(state.y)}${extras?' · '+extras:''}`:'修炼点 '+state.coins+' · 左下拖动移动 / 顶部选择倍速');
    $('web-route').hidden=!state.routeInfo||!['play','pause','route-reward'].includes(state.phase);
    setText($('web-route-status'),state.routeInfo||'');
    const relicsText=(state.routeRelicDetails&&state.routeRelicDetails.length)?'遗物：'+state.routeRelicDetails.join(' · '):(state.routeRelics?.length?'遗物 '+state.routeRelics.join('、'):'');
    setText($('web-relics'),relicsText);
    const fixedMode=state.ranked||state.expedition;
    setText($('web-mood'),'心境：'+state.moodName);
    setText($('web-ai'),fixedMode?(state.ranked?'排位：手动':'远征：手动'):'AI 接管：'+(state.takeover?'开':'关'));
    $('web-ai').disabled=fixedMode;
    setText($('web-adaptive'),fixedMode?'固定强度':'自适应：'+(state.adaptive?'开':'关'));
    $('web-adaptive').disabled=fixedMode;
    setText($('web-auto'),'自动近战：'+(state.auto?'开':'关'));
    const showGrowth=state.phase==='play'&&state.points>0;
    $('web-growth').hidden=!showGrowth;
    if(showGrowth)setText($('web-growth-tip'),'领悟点 '+state.points);
    const showPause=['play','pause'].includes(state.phase);
    $('web-pause').hidden=!showPause;
    setText($('web-pause'),state.phase==='pause'?'继续':'暂停');
    $('web-pause').disabled=!showPause;
    for(const b of root.querySelectorAll('[data-speed]')){const n=Number(b.dataset.speed);b.setAttribute('aria-pressed',String(n===state.speed));setText(b,n+'×'+(n===4&&!state.member?' ◇':''));}
    pad.hidden=state.phase!=='play';$('web-actions').hidden=state.phase!=='play';
    if(state.phase!=='play'&&pointer!==null)stop();
    if(state.phase!=='play'&&heavyPointer!==null){heavyPointer=null;send('charge-cancel');}
    heavy.classList.toggle('charging',!!state.charging);
    heavy.style.setProperty('--charge',String(state.charging?Math.round((state.charge||0)*100):0)+'%');
    for(const b of $('web-actions').querySelectorAll('button')){
      const id=b.id==='web-heavy'?'heavy':b.dataset.skill||(state.skills||[])[Number(b.dataset.slot)];
      const cd=(state.cd||{})[id]||0,locked=(state.locked||{})[id];
      const fullHpHeal=id==='heal'&&cd<=0&&state.hasModel&&state.hp>=state.maxHp;
      b.disabled=!!locked||fullHpHeal||(cd>0&&(id!=='heavy'||!state.charging));
      const hk=hotkeys[id]?' '+hotkeys[id]:'';
      const label=locked?(names[id]+'·未解锁')
        :id==='heavy'?(state.charging?'蓄力 '+Math.round(state.charge*100)+'%':(cd>0?'蓄力 '+Math.max(.1,cd).toFixed(1)+'s':'蓄力重击 K'))
        :fullHpHeal?('回息 · 满血')
        :(names[id]||id)+(cd>0?' '+Math.max(.1,cd).toFixed(1)+'s':hk);
      setText(b,label);
    }
    dialog(state.phase);
  });
})();
