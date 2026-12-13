import {formatClock,nightMinute,nightInstant,snapshotTargets,addDays} from './progress.js';
import {lockedTarget,targetPlan} from './plan-state.js';
import {displayTime,rowsFor,factorPairs,personality,gapText,TYPES} from './harbor.js';
import {tracePlot} from './plots.js';
import {scenario,projection,SCENARIOS} from './scenarios.js';

export function createCoach({state,localDate,nightDate,api,persist,esc,render,toast,confirmAction}){
  const $=s=>document.querySelector(s);
  const headings={assistant:'睡眠問答',scene:'情境安排',forecast:'作息試算',links:'生活因素'};
  const questions=['期末考快到了，睡前一直想報告怎麼辦？','晚上健身會讓我睡不好嗎？','咖啡因可能影響睡眠多久？','最近作息有什麼變化？'];
  const options=(items,selected)=>items.map(([v,label])=>`<option value="${v}" ${v===selected?'selected':''}>${label}</option>`).join('');
  let scene={kind:'early',wake:'07:00',finish:'22:00',window:480},forecast={days:14,step:10};
  let draft='',turns=[],busy=false,sceneError='',useHistory=true;
  const results=new Map();
  function payload(kind){
    const asOf=localDate();
    const targets=Object.fromEntries(Object.entries(state.targets).filter(([date])=>date>=addDays(asOf,-28)&&date<=asOf));
    return {kind,asOf,targets,records:rowsFor(state,asOf,29),settings:state.settings,onboarding:state.onboarding,fields:kind==='forecast'?forecast:kind==='scene'?scene:{}};
  }
  const fingerprint=kind=>{
    const data=payload(kind);
    // Tonight's planner runs alongside the morning note. It doesn't affect the past week.
    if(kind==='daily')delete data.targets[data.asOf];
    return JSON.stringify(data);
  };
  function current(kind){
    const v=results.get(kind);
    return v?.key===fingerprint(kind)?v:null;
  }
  const localLabels={daily:'讀一張今日小紙條',persona:'看看本月的小建議',scene:'檢查行程與平常的差距',forecast:'比較兩條路徑',factors:'找出差距最大的因素'};
  function localReading(kind){
    const today=localDate(),p=personality(state,today);
    if(kind==='scene'){
      const plan=localScene(),m=nightMinute(plan.上床)-nightMinute(plan.近期起點);
      const endGap=nightMinute(plan.收心)-nightMinute(plan.收工);
      return '這次安排比平常'+gapText(m)+'。'+(endGap?`收工後還有 ${endGap} 分鐘可以自由安排。`:'收工後就要開始收心，建議先把明天的東西備好。')+
        (plan.不足分鐘?'如果可以，把收工時間往前移，再試排一次。':'');
    }
    if(kind==='forecast'){
      const pts=projection(state,today,forecast.step,forecast.days),end=pts.at(-1);
      const hit=pts.findIndex(t=>t.b<=nightMinute(state.settings.targetBedtime));
      if(end.a===end.b)return !forecast.step?'每晚提早 0 分鐘，兩條路徑會重疊。試著改成 5 分鐘再比較。':'最近的平均已達到設定方向，這段期間先維持就好。';
      return (hit<0?'這段期間還走不到設定的時間。':`第 ${hit+1} 晚可以走到設定的 ${state.settings.targetBedtime}。`)+
        `如果起床時間相同，在 ${pts.length} 晚裡一共多留出 ${pts.reduce((sum,t)=>sum+t.a-t.b,0)} 分鐘的休息空間。`;
    }
    if(kind==='factors'){
      const pair=factorPairs(state,today).filter(p=>p.diff!==null).sort((a,b)=>Math.abs(b.diff)-Math.abs(a.diff))[0];
      if(!pair)return '目前缺少可比較的組別。接下來一週先記下睡前螢幕時間，連同上床時間一起填。';
      const [a,b]=pair.groups;
      return '以「'+pair.title+'」分組時差距最大。'+a.label+'的 '+a.n+' 晚，與'+b.label+'的 '+b.n+' 晚相比，平均上床時間'+gapText(pair.diff)+'。可以多觀察七晚，看看差距是否持續。';
    }
    if(kind==='persona'){
      const previous=state.harbor.cards.filter(c=>c.date.slice(0,7)!==today.slice(0,7)).at(-1);
      const comparison=previous?(previous.id===p.id?'和上次一樣是'+TYPES[p.id][1]+'。':'上次是'+TYPES[previous.id][1]+'，現在更接近'+TYPES[p.id][1]+'。'):'';
      const cue={owl:'把今天最專心的半小時放在洗澡前。',bear:'這個週末約朋友吃一次早餐。',cat:'試著把追劇的時間排在洗澡前，睡前只留一首歌。',dolphin:'從今天開始，固定在收工時把明天的衣服拿出來。',rabbit:'試試睡前收尾的紙條，寫下一件明天再處理的事。',bird:'挑一個最順手的晚間習慣，也放進週末的行程。'};
      return comparison+cue[p.id];
    }
    const rows=rowsFor(state,today,7).filter(r=>r.bedAt),last=rows.at(-1);
    if(!last)return '明早來告訴我昨晚幾點上床吧，我想陪你記下第一晚。';
    if(last.sleepQuality&&last.sleepQuality<=2)return '你說最近這晚睡得有點辛苦。今天就挑一件最想做的事，剩下的慢慢來。';
    if(last.sleepQuality>=4)return '上次你給了 '+last.sleepQuality+' 分！把那一晚最喜歡的事帶到今天吧。';
    return '你上次在 '+last.bedAt+' 放下手邊的事。今晚收工時別忘了來跟我說晚安。';
  }
  function blurb(kind,label='請 AI 解讀'){
    const r=current(kind),daily=kind==='daily'&&state.harbor.daily?.date===localDate()&&!state.preview?state.harbor.daily:null;
    const answer=r?.answer||daily?.answer;
    const buttonText=r?.busy?'正在整理…':state.health?.configured?(answer?'再請 AI 寫一次':label):localLabels[kind];
    return `<div class="coach-answer" data-coach-box="${kind}" role="status">
      ${answer?`<small>${r?.local?'本機整理':'AI 整理'}</small><p class="answer-text">${esc(answer)}</p>`:''}
      ${r?.error?`<p class="notice">${esc(r.error)} 目前顯示本機整理。</p>`:''}
      ${answer&&!state.health?.configured?'':`<button type="button" class="text-button" data-coach="${kind}" ${r?.busy?'disabled':''}>${buttonText}</button>`}</div>`;
  }
  async function ask(kind){
    if(current(kind)?.busy)return;
    const key=fingerprint(kind);
    const entry={key,busy:true};results.set(kind,entry);
    const button=$(`[data-coach="${kind}"]`);
    if(button){button.disabled=true;button.textContent='正在整理…';}
    try{
      if(!state.health?.configured){entry.local=true;entry.answer=localReading(kind);}
      else {
        Object.assign(entry,await api('/api/coach',JSON.parse(key)));
        if(kind==='daily'&&!state.preview&&entry===current(kind)){
          state.harbor.daily={date:localDate(),answer:entry.answer};
          persist();
        }
      }
    }catch(e){
      entry.error=e.message;
      entry.local=true;
      if(entry===current(kind))entry.answer=localReading(kind);
    }
    finally{
      entry.busy=false;
      const slot=$(`[data-coach-box="${kind}"]`);
      if(slot&&results.get(kind)===entry){
        if(kind==='scene'&&entry.plan)refreshScene();
        else {slot.outerHTML=blurb(kind);bindBlurb();}
      }
    }
  }
  function bindBlurb(){
    document.querySelectorAll('[data-coach]').forEach(btn=>btn.onclick=()=>ask(btn.dataset.coach));
  }
  function sources(list=[]){
    return list.length?`<details class="knowledge-list"><summary>查閱 ${list.length} 筆知識來源</summary>${list.map(s=>`<article><strong>${esc(s.title)}</strong><p>${esc(s.text)}</p><a class="source-link" target="_blank" rel="noopener noreferrer" href="${esc(s.url)}">${esc(s.publisher)} ↗</a></article>`).join('')}</details>`:'';
  }
  function chat(){
    const rows=turns.map(t=>`<div class="message user"><div class="message-body"><div class="bubble">${esc(t.question)}</div></div></div>
      <div class="message"><div class="avatar">☾</div><div class="message-body">
        <div class="message-label">${t.busy?'查找資料中…':t.local?'本機知識庫':t.error?'暫時無法回答':t.retrieved===false?'知識庫無符合項目':'夜泊 AI · '+t.count+' 筆紀錄'}</div>
        <div class="bubble">${esc(t.busy?'稍等一下，正在核對來源。':t.answer||t.error||'')}</div>
        ${t.suggestions?.map(s=>`<article class="advice-item"><h3>${esc(s.title)}</h3><p>${esc(s.detail)}</p>${t.sources.filter(k=>s.sourceIds.includes(k.id)).map(k=>`<a class="source-link" href="${esc(k.url)}" target="_blank" rel="noopener noreferrer">${esc(k.title)} ↗</a>`).join('')}</article>`).join('')||''}
        ${sources(t.sources)}${t.error&&t.local?`<p class="notice">${esc(t.error)}</p>`:''}
      </div></div>`).join('');
    return `<div class="chat-page">
      ${turns.length?'':`<h2>今晚，有什麼想問的？</h2><div class="suggested-questions">${questions.map((q,i)=>`<button data-quick="${i}">${q}</button>`).join('')}</div>`}
      <div aria-live="polite">${rows}</div>
      <form class="chat-composer" id="ask-night">
        <label class="check-row"><input type="checkbox" id="attach-history" ${useHistory?'checked':''}>參考最近七天的紀錄</label>
        <div class="composer-inner"><textarea name="question" required rows="2" maxlength="800" placeholder="問問作息、咖啡因或睡前心情…" aria-label="睡眠問題">${esc(draft)}</textarea>
        <button class="button send-button" aria-label="送出問題" ${busy?'disabled':''}>↑</button></div>
        <div class="chat-meta"><span>${state.health?.configured?'提問會送到 OpenAI，最多附最近三輪對話。':'目前使用本機知識摘要。'}<br>僅供生活參考。重新整理會清空對話。</span><button type="button" id="clear-chat" class="text-button" ${busy?'disabled':''}>清空對話</button></div>
      </form>${sources(state.knowledge)}</div>`;
  }
  function redrawChat(){
    if(location.hash!=='#assistant')return;
    render();
    $('#ask-night')?.scrollIntoView({block:'nearest'});
  }
  async function send(question){
    if(busy||!question.trim())return;
    const asOf=localDate(),records=useHistory?rowsFor(state,asOf,7):[];
    const history=turns.filter(t=>t.answer&&!t.local&&!t.error&&(useHistory||!t.count)).slice(-3).map(({question,answer})=>({question,answer}));
    const body={question:question.trim(),records,asOf,history};
    const item={question:body.question,busy:true,count:records.length};
    busy=true;turns=[...turns,item].slice(-30);draft='';redrawChat();
    try{
      if(state.health?.configured)Object.assign(item,await api('/api/advice',body));
      else item.local=true;
    }catch(e){item.local=true;item.error=e.message;}
    if(item.local){
      try{
        const {sources}=await api('/api/coach',{...body,kind:'library'});
        item.sources=sources;
        const times=records.filter(r=>r.bedAt).map(r=>nightMinute(r.bedAt));
        const summary=times.length?`近七天有 ${times.length} 晚回報，平均 ${formatClock(times.reduce((a,b)=>a+b,0)/times.length)} 上床。`+
          (times.length>=2?`最近一次比這段期間的第一晚${gapText(times.at(-1)-times[0])}。`:''):'';
        item.answer=summary+(sources[0]?.text||'沒有足夠相關的來源。可以改問作息、運動或睡前放鬆。');
      }catch(e){item.local=false;item.error=e.message;}
    }
    busy=false;item.busy=false;redrawChat();
  }
  const localScene=()=>scenario(state,localDate(),scene);
  function timeline(){
    let plan;const r=current('scene');
    try{plan=r?.plan||localScene();}catch(e){return `<p class="error-box" role="alert">${esc(e.message)}</p>`;}
    const duration=plan.預留分鐘;
    const date=nightDate(),now=displayTime(state,date);
    const locked=lockedTarget(state.targets[date],date,now);
    const passed=nightInstant(date,nightMinute(plan.上床))<=now;
    return `<div class="tide-schedule"><div class="section-heading"><h2>${plan.情境}</h2><small>${r?.plan?'AI 情境安排':'本機試排'}</small></div>
      <ol>${['收工','收心','調暗燈光','上床','起床'].map(k=>`<li><strong>${plan[k]}</strong>${k}</li>`).join('')}</ol>
      <p>從上床到起床共 ${Math.floor(duration/60)} 小時 ${duration%60} 分，${plan.不足分鐘?'比希望預留的時間少 '+plan.不足分鐘+' 分鐘。':'已留足你希望的時間。'}這段時間包含準備入睡的時間。</p>
      <p>${plan.行動}</p>${blurb('scene','交給 AI 微調行程')}
      <button type="button" class="button small" id="adopt-scene" ${locked||passed?'disabled':''}>今晚採用 ${plan.上床}</button>
      <p class="notice">${locked?'本晚的約定時間已到，仍可試排其他情境。':passed?'試排的時間已過，請調整收工時間再試。':state.preview?'只會改變這次預演，不會修改帳號。':'只有今晚的約定會改變。已到時間的約定會保留。'}</p>${sceneError?`<p class="form-message">${esc(sceneError)}</p>`:''}</div>`;
  }
  function sceneHTML(){
    return `<section class="panel"><h2>明天有什麼安排？</h2><div class="tide-tabs">${Object.entries(SCENARIOS).map(([id,[name]])=>`<button type="button" data-scene-choice="${id}" aria-pressed="${scene.kind===id}">${name}</button>`).join('')}</div>
      <form id="scene-form" class="form-grid"><label class="field">今晚幾點忙完<input type="time" required name="finish" value="${scene.finish}"></label><label class="field">明早幾點起床<input type="time" required name="wake" value="${scene.wake}"></label>
      <label class="field">希望預留多久<select name="window">${options([420,450,480,510,540].map(v=>[v,v/60+' 小時']),Number(scene.window))}</select></label></form>
      <div id="scene-preview">${timeline()}</div></section>`;
  }
  async function adopt(){
    const plan=current('scene')?.plan||localScene(),date=nightDate();
    if(!await confirmAction('採用今晚的行程？',`今晚改成 ${plan.上床} 上床，明早 ${plan.起床} 起床。獎勵會依這次的上床約定結算。`,'採用','先不改'))return;
    const now=displayTime(state,date);
    if(date!==nightDate()||lockedTarget(state.targets[date],date,now)||nightInstant(date,nightMinute(plan.上床))<=now){
      sceneError='上床時間已過或約定已鎖定，請選尚未到的時間或明晚再試。';refreshScene();return;
    }
    const old={targets:state.targets,plan:state.plan,aiPlan:state.aiPlan};
    state.planRun++;state.planBusy=false;state.planError='';
    state.targets=snapshotTargets(state.targets,[{date,bedtime:plan.上床,source:'scene',reason:plan.情境+' · '+plan.行動}],now);
    state.targets[date]={...state.targets[date],wakeTime:plan.起床};
    state.plan={...targetPlan(state.targets[date],date,plan.起床),locked:false};state.aiPlan=null;
    if(!persist()){Object.assign(state,old);return;}
    toast('今晚的約定已更新。');location.hash='logs';
  }
  function refreshScene(){
    const slot=$('#scene-preview');
    if(!slot)return;
    slot.innerHTML=timeline();bindBlurb();
    if($('#adopt-scene'))$('#adopt-scene').onclick=adopt;
  }
  function forecastHTML(){
    const {days,step}=forecast,points=projection(state,localDate(),step,days);
    return `<section class="panel"><h2>如果我試著早一點上床</h2>
      <p>從近期七筆平均上床時間出發，與維持原狀比較。紀錄未滿三筆時參考設定時間，達到最終方向後就維持。</p>
      <form class="form-grid" id="forecast-form"><label class="field">每晚試著提早<select name="step">${options([0,5,10,15,20,30].map(v=>[v,v+' 分鐘']),step)}</select></label>
      <label class="field">模擬多久<select name="days">${options([7,14,28].map(d=>[d,d+' 晚']),days)}</select></label></form>
      <div class="forecast-finish"><small>第 ${days} 晚</small><strong>${formatClock(points[0].a)} → ${formatClock(points.at(-1).b)}</strong><span>${gapText(points.at(-1).b-points[0].a)}</span></div>
      ${tracePlot(points,'維持現況','嘗試調整')}
      <p class="notice">橫軸為第幾晚。這是按設定計算的假設路徑，不會預測實際結果或更改獎勵。</p>${blurb('forecast','請 AI 比較這兩條路徑')}</section>`;
  }
  function factorsHTML(){
    const pairs=factorPairs(state,localDate());
    return `<section class="panel"><h2>哪些日子上床比較晚？</h2>
      <p>最近 28 天，依回報分組。咖啡、運動、午睡對照隔天早晨的紀錄。漏填不計入，兩組各有三晚才算差距。</p>
      <div class="factor-compare">${pairs.map(({title,groups,diff})=>`<article><h3>${title}</h3>${groups.map(g=>`<div><span>${g.label} · ${g.n} 晚</span><strong>${formatClock(g.mean)}</strong><small>${g.quality==null?'未評分':g.quality.toFixed(1)+' 分 · '+g.ratings+' 筆'}</small></div>`).join('')}<p>${diff==null?'還需要兩組各三晚':'第一組平均上床時間'+gapText(diff)}</p></article>`).join('')}</div>
      <p class="notice">兩組可能還有其他差異，無法由這些數字判定原因。</p>
      ${blurb('factors','請 AI 找一個值得觀察的變化')}
      <div class="row-actions"><a class="button secondary small" href="#logs">補充生活因素</a><a class="button small" href="#experiments">試一個七晚實驗</a></div></section>`;
  }
  function html(page){
    return `<div class="tide-narrow"><div class="page-heading"><h1>夜泊助手</h1><small>${state.health?.configured?'已設定 AI':'本機試算與知識摘要'}</small></div>
      <nav class="tide-tabs" aria-label="助手功能">${Object.entries(headings).map(([k,name])=>`<a href="#${k}" ${page===k?'aria-current="page"':''}>${name}</a>`).join('')}</nav>
      ${{assistant:chat,scene:sceneHTML,forecast:forecastHTML,links:factorsHTML}[page]()}</div>`;
  }
  function bind(page){
    bindBlurb();
    if(page==='assistant'){
      const form=$('#ask-night');
      form.onsubmit=e=>{e.preventDefault();send(form.elements.question.value);};
      form.elements.question.oninput=e=>{draft=e.target.value;};
      form.elements.question.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit();}};
      $('#attach-history').onchange=e=>{useHistory=e.target.checked;};
      $('#clear-chat').onclick=()=>{draft='';turns=[];render();};
      document.querySelectorAll('[data-quick]').forEach(b=>b.onclick=()=>send(questions[b.dataset.quick]));
    }
    if(page==='scene'){
      document.querySelectorAll('[data-scene-choice]').forEach(el=>el.onclick=()=>{
        const kind=el.dataset.sceneChoice,[,wake,finish]=SCENARIOS[kind];
        scene={...scene,kind,wake,finish};sceneError='';render();
      });
      const form=$('#scene-form');
      form.onsubmit=e=>e.preventDefault();
      form.onchange=()=>{
        scene={...scene,...Object.fromEntries(new FormData(form))};sceneError='';
        if(!scene.finish||!scene.wake){$('#scene-preview').textContent='請填寫收工和起床時間。';return;}
        refreshScene();
      };
      if($('#adopt-scene'))$('#adopt-scene').onclick=adopt;
    }
    if(page==='forecast')$('#forecast-form').onchange=e=>{
      forecast[e.target.name]=Number(e.target.value);render();
      $('#forecast-form').elements[e.target.name].focus({preventScroll:true});
    };
  }
  function autoDaily(){
    const h=state.harbor;
    if(state.preview||!h.autoDaily||!state.health?.configured||!navigator.onLine||h.daily?.date===localDate()||current('daily'))return;
    if(state.records.some(r=>r.date===localDate()&&r.bedAt))ask('daily');
  }
  function reset(){
    turns=[];results.clear();draft='';sceneError='';
    scene={kind:'early',wake:'07:00',finish:'22:00',window:480};
    forecast={days:14,step:10};
  }
  return {html,bind,blurb,reset,autoDaily,busy:()=>busy||[...results.values()].some(e=>e.busy)};
}
