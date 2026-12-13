import {nightMinute,nightInstant,formatClock,level,addDays,assessNight,PETS,FURNITURE} from './progress.js';
import {displayTime,missions,SCENES,LOOKS,CHEST,chestInfo,crest,personality,TYPES,allRows} from './harbor.js';
import {islandHTML} from './friend-hub.js';
import {timeOfDay} from './scenery.js';
import {experimentSummary} from './sleep-experiment.js';

export function createCompanion({state,coach,persist,render,toast,esc,localDate,nightDate,view}){
  const $=sel=>document.querySelector(sel);
  const whole=()=>state.economy;
  const pet=()=>whole().pet;
  const active=()=>['pet','group','personal'].includes(view());
  let closing='phone',reminded='',note='',filter='looks';
  function moment(){
    const date=nightDate(),goal=state.targets[date]||state.plan?.points?.find(x=>x.date===date);
    const bed=goal?.bedtime;
    const when=bed?nightInstant(date,nightMinute(bed)):null;
    const now=displayTime(state,date);
    const diff=when?Math.ceil((when-now)/60000):null;
    const wake=goal?.wakeTime||state.settings.wakeTime;
    const wakeAt=nightInstant(date,1440+Number(wake.slice(0,2))*60+Number(wake.slice(-2)));
    const prev=state.targets[addDays(date,-1)];
    const prevWake=prev?.wakeTime||state.settings.wakeTime;
    const waking=nightInstant(date,Number(prevWake.slice(0,2))*60+Number(prevWake.slice(-2)));
    const sleeps=state.preview?state.preview.clock==='sleep':
      (when&&now>=when&&now<wakeAt)||(prev&&now<waking&&now>=nightInstant(addDays(date,-1),nightMinute(prev.bedtime)));
    const phase=state.preview?.phase||(state.preview?.clock?'night':state.preview?'day':timeOfDay());
    return {bed,diff,phase,sleeps:!!sleeps,now};
  }
  const left=n=>n==null?'':n<=0?'該休息了':n>=60?`還有 ${Math.floor(n/60)} 小時 ${n%60} 分`:`倒數 ${n} 分鐘`;
  function strip(){
    const {bed,diff}=moment(),min=bed?nightMinute(bed):null;
    const done=state.records.find(x=>x.date===localDate())?.bedAt;
    return `<section class="tide-strip" id="home-strip">
      <a href="#logs"><span>今晚的約定</span><strong>${bed||'—'}</strong><small id="tide-count">${bed?left(diff):state.planBusy?'正在整理…':'到紀錄頁查看'}</small></a>
      <div class="strip-steps">${bed?`<span>收心 <b>${formatClock(min-30)}</b></span><span>調暗燈光 <b>${formatClock(min-15)}</b></span>`:'<a href="#scene">排一個今晚的行程</a>'}</div>
      <div class="row-actions"><a href="#logs" class="button small ${done?'secondary':''}">${done?'查看紀錄':'早晨回報'}</a><a class="button small ${done?'':'secondary'}" href="#winddown">睡前收尾</a></div>
    </section>`;
  }
  function taskList(){
    const today=localDate(),tasks=missions(state,today),box=chestInfo(state,today);
    return `<div class="section-heading"><h2>今日任務</h2><small>${tasks.filter(m=>m.done).length} / 3</small></div>
      <ul class="quest-list">${tasks.map(m=>`<li><span>${m.done?'✓':'○'} ${m.name}</span>${m.claimed?'<small>已領取</small>':m.done?`<button data-task="${m.key}" class="button gold-button small">領 ${m.amount} 🪙</button>`:`<a class="text-button" href="#${m.to}">${m.amount} 🪙 ↗</a>`}</li>`).join('')}</ul>
      <div class="tide-chest"><span aria-hidden="true">${box.ready?'🎁':'🧰'}</span><div><strong>七晚寶箱</strong><p>最近七晚已回報 ${box.days} 晚，滿五晚即可開箱。</p>
      ${box.ready?'<button id="open-chest" class="button gold-button small">打開寶箱</button>':`<small>${box.next&&box.next>today?'下次開放 '+box.next:'還差 '+(5-box.days)+' 晚'} · 每週最多一次</small>`}</div></div>`;
  }
  function experimentLink(){
    const x=state.sleepExperiment;
    if(!x)return '<a href="#experiments" class="tide-experiment">挑一個習慣，從今晚試七天 →</a>';
    const sum=experimentSummary(x,state.records,state.targets,localDate());
    return `<a href="#experiments" class="tide-experiment"><strong>${sum.finished?'查看實驗結果':'進行中的七晚實驗'} →</strong><span>${esc(x.title)}</span><div class="seven-dots">${sum.dates.map((d,i)=>`<i data-mark="${x.checkins[d]===true?'yes':x.checkins[d]===false?'no':''}">${x.checkins[d]===true?'✓':x.checkins[d]===false?'−':i+1}</i>`).join('')}</div></a>`;
  }
  function daily(){
    const rows=state.records.filter(r=>r.date>=addDays(localDate(),-6)&&r.date<=localDate()&&r.bedAt);
    const n=rows.filter(r=>assessNight(r,state.targets).eligible).length;
    if(!rows.length)return '你來啦！明早記下第一晚，我就能陪你一起回顧。';
    if(n)return `最近七晚，你有 ${n} 晚守住約定。我都替你記著呢。`;
    return `這週你已經記下 ${rows.length} 晚了。今天也留一點時間給自己吧。`;
  }
  function deck(group){
    const id=personality(state,localDate()).id;
    return `<div class="tide-split home-deck"><section class="panel" id="home-tasks">${taskList()}</section>
      <section class="panel"><h2>${esc(pet()?.name||'小夥伴')}的小紙條</h2><p>${daily()}</p>
      ${coach.blurb('daily','聽聽 AI 夥伴今天想說什麼')}${experimentLink()}
      <div class="row-actions"><a href="#collection" class="text-button">造型與圖鑑</a><a class="text-button" href="#diary">夥伴日記</a><a class="text-button" href="#personality">${id?TYPES[id][1]:'我的人格'}</a></div></section></div>
      ${group?islandHTML(group,state.preview):''}`;
  }
  function feeling(mood){
    const {sleeps,diff}=moment();
    return sleeps?'💤 睡著了':diff!==null&&diff<=30?'🥱 想睡了':mood>=80?'🥰 撒嬌中':mood>=55?'😊 很開心':mood>=35?'🙂 在等你':'😶 有點無聊';
  }
  function tools(mood,group){
    return `<div class="tide-tools"><span id="pet-feeling">${feeling(mood)}</span><div class="row-actions">
      <label>窗景 <select aria-label="選擇房間場景" id="tide-scene">${Object.entries(SCENES).map(([k,v])=>`<option value="${k}" ${state.harbor.scene===k?'selected':''}>${v}</option>`).join('')}</select></label>
      <a class="text-button" href="#collection">${group?'個人圖鑑':'換造型'}</a><a class="text-button" href="#diary">日記</a></div></div>`;
  }
  function collection(){
    if(state.preview?.focus==='badge'){filter='badges';state.preview.focus='';}
    const e=whole(),lv=level(e),face=PETS.find(x=>x.id===pet()?.id)?.emoji||'🐾';
    const tabs={looks:'造型',furniture:'家具',badges:'成就'};
    const badges=[
      ['📝','第一晚',state.records.some(r=>r.bedAt)],['🏡','小小設計師',e.placed.length>=5],
      ['🫶','細心照護',e.careDays.length>=3],['🧪','七晚觀察員',state.harbor.experiments.length>0||Boolean(state.sleepExperiment&&experimentSummary(state.sleepExperiment,state.records,state.targets,localDate()).finished)],
      ...[3,7,21].map((n,i)=>[['🌟','🌙','🌌'][i],`連續達標 ${n} 晚`,e.bonusCredits.some(b=>b.id==='streak:'+n)]),
      ['🎁','寶箱獵人',state.harbor.boxes.length>0],['👑','長大了',lv>=4]
    ];
    const items=filter==='looks'?LOOKS.map(([k,icon,title,min])=>`<button class="collectible" data-look="${k}" aria-pressed="${state.harbor.look===k}" ${lv<min?'disabled':''} data-locked="${lv<min}"><b>${k==='plain'?face:icon}</b><strong>${title}</strong><small>${lv<min?'Lv.'+min+' 解鎖':state.harbor.look===k?'使用中':'穿戴'}</small></button>`):
      filter==='furniture'?FURNITURE.filter(f=>f.id!=='isle').map(f=>`<a href="#${e.inventory.includes(f.id)?'personal':'shop'}" class="collectible" data-locked="${!e.inventory.includes(f.id)}"><b>${f.emoji}</b><strong>${f.name}</strong><small>${e.placed.includes(f.id)?'已擺放':e.inventory.includes(f.id)?'已收藏':f.exclusive||f.cost+' 🪙'}</small></a>`):
      badges.map(([icon,title,earned])=>`<div class="collectible" data-locked="${!earned}"><b>${icon}</b><strong>${title}</strong><small>${earned?'已獲得':'待解鎖'}</small></div>`);
    return `<div class="page-heading"><h1>我的夥伴圖鑑</h1><a href="#personal" class="button secondary small">回個人房間</a></div>
      <div class="tide-profile"><span>${face}<i>${crest(e,state.harbor.look)}</i></span><div><h2>${esc(pet()?.name||'還沒領養')} · Lv.${lv}</h2><p>小芽 Lv.1　星冠 Lv.4　星光 Lv.8</p><small>選「隨等級變化」會在進化時自動換裝。</small></div></div>
      <div class="tide-tabs">${Object.entries(tabs).map(([key,v])=>`<button data-collection="${key}" aria-pressed="${filter===key}">${v}</button>`).join('')}</div>
      <p class="notice">已解鎖 ${items.filter(s=>s.includes('data-locked="false"')).length} / ${items.length}</p><div class="tide-grid">${items.join('')}</div>`;
  }
  function diary(){
    const e=whole(),days=new Map();
    const add=(date,txt)=>days.set(date,[...(days.get(date)||[]),txt]);
    for(const r of allRows(state).slice(-60)){
      if(r.bedAt)add(r.date,`你說昨晚 ${r.bedAt} 上床。`+(r.status==='on-time'?'又一起完成了一次約定！':r.status==='late'?'今天我們再慢慢試。':'我幫你把這個時刻記下來了。'));
      if(r.sleepQuality)add(r.date,['','這一晚很辛苦，抱一下。','昨晚睡得不太好，今天就慢慢來。','平平常常的一晚，也值得記下。','你睡得不錯，我也開心。','你給了滿分！我想把這天畫上星星。'][r.sleepQuality]);
    }
    for(const d of e.careDays)add(d,'你來餵我，我的肚子暖暖的。');
    for(const x of state.closures)add(localDate(new Date(x.at)),{note:'你把待辦寫下來了，明天再想吧。',phone:'你把手機放遠，留時間給自己。',light:'燈光暗下來了，我也打了個呵欠。'}[x.action]);
    for(const d of state.harbor.boxes)add(d,'我們一起打開了寶箱！');
    const entries=[...days].sort(([a],[b])=>b.localeCompare(a)).slice(0,60);
    return `<div class="tide-narrow"><div class="page-heading"><h1>${esc(pet()?.name||'小夥伴')}的日記</h1></div><p class="notice">依你的回報和照顧紀錄整理，只有你看得到。</p>
      <section class="panel diary">${entries.map(([date,lines])=>`<article><time>${esc(date)}</time><p>${esc(lines.join(''))}</p></article>`).join('')||'<p>今天餵我一口，或記下昨晚，就能開始我們的第一篇日記。</p>'}</section></div>`;
  }
  function winddown(){
    const actions={phone:['📱','把手機放遠','把手機放到書桌上，讓床邊空一點。'],light:['🏮','調暗燈光','留一盞小燈，把主燈關掉。'],note:['✎','留下明天的第一件事','把還在想的事留給明天。']};
    return `<div class="center-page">${strip()}<section class="panel"><h1>睡前，先收個尾</h1><div class="action-list">${Object.entries(actions).map(([key,[icon,title,desc]])=>`<button class="action-option ${closing===key?'active':''}" data-close-option="${key}" aria-pressed="${closing===key}"><span class="action-icon">${icon}</span><span><strong>${title}</strong><small>${desc}</small></span></button>`).join('')}</div>
      <form id="close-night">${closing==='note'?`<label class="field">明天的紙條<textarea required maxlength="140">${esc(note)}</textarea>會保存到帳號，不會傳給 AI 或好友。</label>`:''}
      <button class="button">完成，晚安</button></form></section>
      ${state.closures.some(c=>c.note)?`<details><summary>之前留給自己的紙條</summary>${state.closures.filter(c=>c.note).slice(-10).reverse().map(c=>`<p>${localDate(new Date(c.at))}　${esc(c.note)}</p>`).join('')}</details>`:''}</div>`;
  }
  function settings(){
    const h=state.harbor;
    return `<section class="panel"><h2>提醒與分享</h2>
      ${[['autoDaily','早晨回報後自動請 AI 寫一張小紙條（需設定金鑰，每天一次）'],['alerts','頁面開著時，在上床前 30 和 15 分鐘提醒我'],['roomOpen','允許好友參觀我的個人房間'],['cardOpen','讓好友看到我的睡眠人格類型']].map(([k,s])=>`<label class="check-row"><input data-pref="${k}" type="checkbox" ${h[k]?'checked':''}>${s}</label>`).join('')}
      <p class="notice">開啟自動紙條後，會把最近一週的統計、最近三次回報的上床時間與品質送給 OpenAI。分享房間會顯示名字、等級、造型和擺設。問卷、每日時間、紙條與人格指標不會分享。共養房間的窗景只會改變你看到的樣子。</p>
      <a href="#winddown" class="button secondary small">體驗睡前收尾</a></section>`;
  }
  let refreshWallet;
  function bindTasks(){
    document.querySelectorAll('[data-task]').forEach(b=>b.onclick=()=>{
      const today=localDate(),m=missions(state,today).find(x=>x.key===b.dataset.task);
      if(!m?.done||m.claimed)return;
      const h=state.harbor,old=h.claims;
      h.claims=[...old,today+':'+m.key].slice(-7);
      whole().bonusCredits.push({id:`task:${today}:${m.key}`,type:'task',badge:m.name,amount:m.amount});
      if(!persist()){h.claims=old;whole().bonusCredits.pop();return;}
      refreshTasks();refreshWallet?.();toast(`完成任務，獲得 ${m.amount} 枚金幣！`);
    });
    const open=$('#open-chest');
    if(open)open.onclick=()=>{
      const today=localDate(),h=state.harbor,e=whole();
      if(!chestInfo(state,today).ready)return;
      const f=FURNITURE.find(x=>x.id===CHEST[h.boxes.length]);
      h.boxes.push(today);
      if(f)e.inventory.push(f.id);
      e.bonusCredits.push({id:'chest:'+today,type:'chest',amount:12,badge:'七晚寶箱'});
      if(!persist()){h.boxes.pop();if(f)e.inventory.pop();e.bonusCredits.pop();return;}
      render();celebrate(f?.emoji||'🎁',f?'解鎖 '+f.name:'又完成了七晚挑戰','獲得 12 枚金幣'+(f?'，限定家具已放入個人倉庫。':'。'));
    };
  }
  function celebrate(icon,title,caption){
    const dialog=$('#celebration');
    dialog.querySelector('b').textContent=icon;dialog.querySelector('h2').textContent=title;dialog.querySelector('p').textContent=caption;
    dialog.showModal();
  }
  function refreshIsland(group){
    const el=$('.harbor-island');
    if(el)el.outerHTML=islandHTML(group,state.preview);
  }
  function refreshTasks(){
    if($('#home-tasks')){$('#home-tasks').innerHTML=taskList();bindTasks();}
  }
  function bind(onReward){
    refreshWallet=onReward;
    bindTasks();
    if($('#tide-scene'))$('#tide-scene').onchange=e=>{
      const h=state.harbor,old=h.scene;h.scene=e.target.value;if(!persist())h.scene=old;render();
    };
    document.querySelectorAll('[data-pref]').forEach(el=>el.onchange=()=>{
      const key=el.dataset.pref;state.harbor[key]=el.checked;
      if(!persist()){state.harbor[key]=!el.checked;el.checked=!el.checked;}else {toast('偏好設定已更新。');if(key==='autoDaily'&&el.checked)coach.autoDaily();}
    });
    document.querySelectorAll('[data-collection]').forEach(el=>el.onclick=()=>{filter=el.dataset.collection;render();});
    document.querySelectorAll('[data-look]').forEach(el=>el.onclick=()=>{
      const old=state.harbor.look;state.harbor.look=el.dataset.look;
      if(!persist())state.harbor.look=old;render();
    });
    document.querySelectorAll('[data-close-option]').forEach(el=>el.onclick=()=>{closing=el.dataset.closeOption;render();});
    const form=$('#close-night');
    if(form){
      form.oninput=e=>{note=e.target.value;};
      form.onsubmit=e=>{
        e.preventDefault();const old=state.closures;
        state.closures=[...old,{id:'night-'+Date.now(),action:closing,at:new Date().toISOString(),note:closing==='note'?note.trim():''}].slice(-60);
        if(!persist()){state.closures=old;return;}
        note='';location.hash='pet';celebrate('🌙','晚安，明天見','今天就到這裡。明早再回來，看看夥伴寫下的日記。');
      };
    }
  }
  function tick(){
    if(document.hidden)return;
    const {sleeps,phase,diff}=moment(),room=$('.pet-room');
    if(active()&&room&&!state.decorating&&(room.dataset.sleep!==String(sleeps)||room.dataset.phase!==phase))render();
    const count=$('#tide-count');if(count&&diff!=null)count.textContent=left(diff);
    const banner=$('#bed-alert');
    if(!banner)return;
    const key=nightDate()+'-'+(diff>15?'30':'15');
    banner.hidden=!state.harbor.alerts||diff==null||diff>30||diff<=0||reminded===key||view()==='winddown';
    if(!banner.hidden){
      banner.querySelector('span').textContent=diff>15?'可以慢慢收心了。':'要不要先把燈光調暗一些？';
      banner.querySelector('button').onclick=()=>{reminded=key;banner.hidden=true;};
    }
  }
  return {strip,moment,feeling,tools,deck,collection,diary,winddown,settings,bind,celebrate,refreshTasks,refreshIsland,tick,reset(){filter='looks';closing='phone';note='';reminded='';}};
}
