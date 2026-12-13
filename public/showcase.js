import {portrait} from './portraits.js';
import {addDays,nightMinute,nightInstant,formatClock,level,createEconomy} from './progress.js';
import {cleanRecords} from './records.js';
import {ISLAND_POINTS,islandProgress,TYPES,weekend,archiveRow,saveCard} from './harbor.js';
import {targetPlan} from './plan-state.js';
import {experimentDates} from './sleep-experiment.js';

const choices=[
  ['day','☀','過一天','加上一晚回報，更新任務與成長','personal'],
  ['week','🗓️','連續七天','七晚達標，看看時間曲線','trends'],
  ['before','🌇','睡前 24 分鐘','預覽倒數和關心提醒','personal'],
  ['sleep','💤','讓夥伴入睡','走到床邊，關燈做夢','personal'],
  ['grow','🌟','寵物進化','跨過下一個成長階段','personal'],
  ['badge','🏆','解鎖成就','取得七晚月亮徽章','collection'],
  ['experiment','🔬','完成七晚實驗','比較前後兩週的結果','experiments'],
  ['duo','🤝','雙人挑戰結算','看兩位夥伴完成七晚的成果','social'],
  ['island','🏝️','島嶼成長','看共養燈塔與帆港','group'],
  ['year','📖','一整年的回顧','用完整年度範例翻閱四張卡','year']
];
// Each stop starts from the saved baseline. Going backwards doesn't award
// a duplicate night or depend on what the presenter clicked at the last stop.
const tour=[
  ['before','personal','睡前提醒','可以慢慢收心了。看看倒數，試著切換窗景。'],
  ['phase-dusk','scene','調整今晚行程','把明天早八換成趕報告，比較能留下多少休息時間。'],
  ['sleep','personal','夥伴入睡','留意房間燈光，看看栗子走到哪裡。'],
  ['day','personal','早晨獎勵','已加上一晚回報。領取今日任務，再打開七晚寶箱。'],
  ['week','trends','連續七晚','選一天看紀錄，再比較雷達圖和上床時間。'],
  ['cat','personality','認識睡眠人格','看看螢幕時間怎麼影響分類，也能下載人格卡。'],
  ['experiment','experiments','七晚實驗','補填任一晚，查看實驗前後的上床時間和品質。'],
  ['duo','social','雙人挑戰','兩個人各有五晚達標，就可以一起完成挑戰。'],
  ['island','group','小組養成','選島嶼下方的階段，看沙洲如何長出燈塔、迎來帆船。'],
  ['year','year','年度回顧','翻閱四張故事卡，回顧一整年。']
];
const stamp=(night,bedtime)=>({bedtime,createdAt:new Date(nightInstant(night,900)).toISOString(),source:'legacy',reason:'展示預演中的虛構約定。'});
const record=(date,m,i,kind)=>({
  date,bedAt:formatClock(m),sleepQuality:[3,4,5,3,4,4,2][i%7],
  caffeineAt:i%3?'10:00':'16:30',exerciseAt:i%4?'17:00':'20:15',study:i%3===0,mood:kind==='rabbit'?4:2,
  screenMinutes:kind==='cat'?52:i%3?15:35,napMinutes:i%2?10:30
});
function examples(today,kind,n=28){
  const rows=[],targets={};
  for(let i=n-1;i>=0;i--){
    const date=addDays(today,-i),night=addDays(date,-1);
    const time={owl:1545,bear:weekend(date)?1560:1430,cat:1500,rabbit:1450,dolphin:i%2?1580:1390,bird:1370,experiment:i<7?1460:1490,year:1460+Math.trunc(39*Math.sin(i/8))}[kind];
    rows.push(record(date,time+(i*11%19)-9,i,kind));
    targets[night]=stamp(night,formatClock(time-(i%5?5:35)));
  }
  return {records:cleanRecords(rows.slice(-60)),targets,archive:rows.slice(0,-60).map(r=>archiveRow(r,targets))};
}
function reward(state,night,bedtime){
  if(!state.economy.credits.some(c=>c.night===night))state.economy.credits.push({night,amount:20,bedAt:bedtime,target:bedtime,earnedAt:new Date().toISOString()});
}
function fillDays(state,today,n){
  // Replay within a sliding window ending today so reports and the calendar work without changing the system clock.
  const shift=d=>addDays(d,-n),previous=state.targets;
  state.targets=Object.fromEntries(Object.entries(previous).map(([d,t])=>[shift(d),{...t,createdAt:new Date(Date.parse(t.createdAt)-86400000*n).toISOString()}]));
  state.records=state.records.map(r=>({...r,date:shift(r.date)}));
  state.harbor.archive=state.harbor.archive.map(r=>({...r,date:shift(r.date)}));
  state.economy.credits=state.economy.credits.map(c=>({...c,night:shift(c.night)}));
  state.economy.careDays=state.economy.careDays.map(shift);
  state.economy.bonusCredits=state.economy.bonusCredits.filter(c=>c.type!=='task');
  state.harbor.boxes=state.harbor.boxes.map(shift);
  state.harbor.claims=[];
  if(state.sleepExperiment){
    const x=state.sleepExperiment;
    x.startedOn=shift(x.startedOn);
    x.checkins=Object.fromEntries(Object.entries(x.checkins).map(([d,v])=>[shift(d),v]));
  }
  for(let i=n-1;i>=0;i--){
    const d=addDays(today,-i),night=addDays(d,-1),m=1450+i*4;
    state.records.push(record(d,m,i,''));
    state.targets[night]=stamp(night,formatClock(m));
    reward(state,night,formatClock(m));
    if(state.sleepExperiment&&experimentDates(state.sleepExperiment.startedOn).includes(d))state.sleepExperiment.checkins[d]=i!==2;
  }
  const archived=state.records.slice(0,-60).map(r=>archiveRow(r,state.targets));
  state.harbor.archive=[...state.harbor.archive,...archived].slice(-730);
  state.records=cleanRecords(state.records.slice(-60));
  state.harbor.experiments=state.harbor.experiments.map(x=>({...x,startedOn:shift(x.startedOn),
    checkins:Object.fromEntries(Object.entries(x.checkins).map(([d,v])=>[shift(d),v]))}));
  state.closures=state.closures.map(c=>({...c,at:new Date(Date.parse(c.at)-n*86400000).toISOString()}));
  state.preview.days+=n;
}
export function stage(state,action,today,night){
  const e=state.economy;
  Object.assign(state.preview,{clock:null,phase:null,island:null,duo:false});
  if(!e.pet)Object.assign(e,createEconomy(),{pet:{name:'栗子',id:'fox'}});
  if(action==='day'||action==='week'||action==='badge')fillDays(state,today,action==='day'?1:7);
  if(action==='before'||action==='sleep')state.preview.clock=action;
  if(action==='before')state.harbor.alerts=true;
  if(action==='day'&&state.preview.tour!=null){
    // Let a presenter reopen the starter chest, even after previously claiming it.
    state.harbor.boxes=[];
    for(const k of ['placed','inventory'])e[k]=e[k].filter(id=>id!=='chime');
  }
  if(action==='sleep'&&!e.placed.some(f=>['cushion','tent','sofa'].includes(f))){
    if(!e.inventory.includes('cushion'))e.inventory.push('cushion');
    e.placed.push('cushion');
  }
  if(action==='grow'){
    state.harbor.look='auto';
    const next=level(e)<4?4:level(e)<8?8:level(e)+1;
    for(let i=1;level(e)<next;i++)reward(state,addDays(today,-i),'00:30');
  }
  if(action==='duo')state.preview.duo=true;
  if(action==='island')state.preview.island=islandProgress(8,2);
  if(['week','badge'].includes(action)&&!e.bonusCredits.some(x=>x.id==='streak:7'))e.bonusCredits.push({type:'streak',id:'streak:7',badge:'七晚月亮',amount:40});
  if(Object.hasOwn(TYPES,action)||action==='experiment'||action==='year'){
    const end=action==='year'?`${Number(today.slice(0,4))-1}-12-31`:today;
    const data=examples(end,action,action==='year'?Math.round((Date.parse(end)-Date.parse(end.slice(0,4)+'-01-01'))/86400000)+1:28);
    state.records=data.records;state.targets=data.targets;state.harbor.archive=data.archive;
    state.onboarding=null;state.sleepExperiment=null;state.harbor.experiments=[];
    state.preview.days=0;
    state.harbor.cards=[];state.economy.credits=[];
    for(const r of data.records){
      const archive=archiveRow(r,data.targets);
      if(archive.status==='on-time')reward(state,addDays(r.date,-1),r.bedAt);
    }
    if(action==='experiment'){
      const startedOn=addDays(today,-7);
      state.sleepExperiment={startedOn,title:'睡前把手機留在書桌',detail:'上床前把手機接到書桌的充電線。',checkins:Object.fromEntries(experimentDates(startedOn).map((d,i)=>[d,i!==3]))};
    }
    if(action==='year')state.preview.year=end.slice(0,4);
  }
  if(action.startsWith('phase-'))state.preview.phase=action.slice(6);
  state.targets[night]=stamp(night,'00:45');
  state.targets=Object.fromEntries(Object.entries(state.targets).sort(([a],[b])=>a.localeCompare(b)).slice(-90));
  state.plan={...targetPlan(state.targets[night],night,state.settings.wakeTime),locked:false};
  state.planError='';state.planBusy=false;state.aiPlan=null;state.planRun++;
  state.weeklyRecap=null;state.monthlyRecap=null;state.petFeedback=null;state.factorSurveys=[];
  state.selectedDate='';state.logSaved=null;state.decorating=false;
  saveCard(state,today);
}
export function createShowcase({state,localDate,nightDate,coach,companion,render,toast,view,flush,insights,updatePlan,resetExperiment}){
  let baseline=null,pending=false;
  const $=s=>document.querySelector(s);
  function html(){
    if(!state.health?.demoMode)return '<p class="notice">展示控制台只在示範伺服器提供。</p>';
    const entry=(id,face,name,text)=>`<button data-show="${id}">${portrait(id)||'<b>'+face+'</b>'}<div><strong>${name}</strong><small>${text}</small></div></button>`;
    return `<div class="page-heading"><div><h1>展示控制台</h1><p>以下預演使用這個分頁的副本。退出或重新整理即可還原，不會更動示範帳號。</p></div></div>
      <section class="tour-start"><div><h2>跟著栗子走一遍</h2>
        <p>從今晚收心到年度回顧，共 ${tour.length} 站。每站使用獨立範例，可以隨時前後切換。</p></div>
        <button id="start-tour" class="button small">開始導覽 →</button></section>
      <div class="demo-actions">${choices.map(([key,icon,title,desc])=>entry(key,icon,title,desc)).join('')}</div>
      <h2>一天的窗景</h2><div class="tide-tabs">${[['dawn','日出'],['day','白天'],['dusk','夕陽'],['night','夜空']].map(([key,title])=>`<button data-show="phase-${key}">${title}</button>`).join('')}</div>
      <h2>換一組生活紀錄</h2><p class="notice">切換人物會重建預演用的近 28 天資料。可以接著比較雷達圖或生活因素。</p><div class="demo-actions">${Object.entries(TYPES).map(([key,[face,title,desc]])=>entry(key,face,title,desc)).join('')}</div>
      <p class="notice">快轉以今天為終點，將舊紀錄往前移，再加上新回報。預演時暫停帳號同步、共養修改與好友互動。</p>`;
  }
  async function launch(action,index=null){
    if(!state.health?.demoMode||pending)return;
    pending=true;
    try{
      if(!baseline){
        if(!await flush())return toast('請先完成帳號同步。');
        if(state.weeklyBusy||state.monthlyBusy)return toast('回顧完成後就可以開始預演。');
        baseline=structuredClone(state);
        state.preview={days:0};
      }
      // A calendar-year sample has its own timeline. Return to the regular dataset on the next preview.
      if(state.preview.year||index!=null||state.preview.tour!=null){
        const run=state.planRun;
        Object.assign(state,structuredClone(baseline),{preview:{days:0},planRun:run,knowledge:state.knowledge});
      }
      coach.reset();insights.reset();companion.reset();resetExperiment?.();
      const item=choices.find(x=>x[0]===action);
      state.preview.name=tour[index]?.[2]||item?.[2]||TYPES[action]?.[1]||'窗景切換';
      state.preview.year=null;state.preview.focus=action;state.preview.tour=index;
      stage(state,action,localDate(),nightDate());
      const page=tour[index]?.[1]||item?.[4]||(Object.hasOwn(TYPES,action)?'personality':'personal');
      if(view()!==page)location.hash=page;else {render();window.scrollTo({top:0});}
      if(action==='grow')companion.celebrate('🌟','進化到 Lv.'+level(state.economy),'新造型已解鎖，到圖鑑試穿吧！');
      if(action==='badge')companion.celebrate('🌙','七晚月亮','連續七晚守住約定，得到 40 枚獎勵金幣。');
    }finally{pending=false;}
  }
  function focusStop(){
    const focus=state.preview?.focus,room=view()==='personal';
    const island=focus==='island'&&view()==='group';
    const showTasks=focus==='day'&&room&&state.preview.tour!=null;
    const showRoom=room&&(focus==='before'||focus==='sleep'||focus==='grow'||focus?.startsWith('phase-'));
    if(!island&&!showTasks&&!showRoom)return;
    requestAnimationFrame(()=>{
      if(state.preview?.focus!==focus)return;
      const el=$(island?'.harbor-island':showTasks?'#home-tasks':'.tide-tools');
      if(!el)return;
      state.preview.focus='';
      if(showRoom){
        // Keep the clock, companion and window selector in frame on a short projector screen.
        const bottom=el.getBoundingClientRect().bottom;
        if(bottom>window.innerHeight-12)window.scrollBy({top:bottom-window.innerHeight+12});
      }else el.scrollIntoView({block:'center'});
    });
  }
  function stop(){
    if(!baseline)return;
    const run=state.planRun+1;
    Object.keys(state).forEach(key=>{if(!Object.hasOwn(baseline,key))delete state[key];});
    const restart=baseline.planBusy;
    Object.assign(state,baseline,{preview:null,planRun:run,planBusy:false,knowledge:state.knowledge});
    baseline=null;coach.reset();insights.reset();companion.reset();resetExperiment?.();
    if(view()!=='demo')location.hash='demo';else render();
    if(restart)updatePlan().catch(()=>{});
    toast('已退出預演，恢復示範帳號。');
  }
  function bind(){
    $('#demo-link').hidden=!state.health?.demoMode;
    const bar=$('#preview-strip'),panel=$('#tour-panel'),index=state.preview?.tour;
    bar.hidden=!state.preview||index!=null;
    panel.hidden=index==null;
    if(state.health?.demoMode&&$('#start-tour'))$('#start-tour').onclick=()=>launch(tour[0][0],0);
    if(index!=null){
      const [,,title,tip]=tour[index];
      panel.querySelector('strong').textContent='預演 '+(index+1)+' / '+tour.length+'　'+title;
      $('#tour-stop').onclick=stop;
      panel.querySelector('p').textContent=tip;
      const prev=$('#tour-back'),next=$('#tour-next');
      prev.disabled=index===0;
      prev.onclick=()=>{if(index>0)launch(tour[index-1][0],index-1);};
      next.textContent=index===tour.length-1?'完成導覽':'下一站 →';
      next.onclick=()=>{if(index===tour.length-1)stop();else launch(tour[index+1][0],index+1);};
    }
    if(state.preview){
      bar.querySelector('span').textContent='預演中 · '+state.preview.name+(state.preview.days?' · 已快轉 '+state.preview.days+' 天':'');
      $('#stop-preview').onclick=stop;
      if(state.preview.island)document.querySelectorAll('[data-island]').forEach(btn=>{
        btn.onclick=()=>{
          const pts=ISLAND_POINTS[Number(btn.dataset.island)];
          const care=Math.min(2,pts);
          state.preview.island=islandProgress(pts-care,care);
          render();
          $('.island-steps [aria-pressed=true]')?.focus({preventScroll:true});
        };
      });
      focusStop();
    }
    if(state.health?.demoMode)document.querySelectorAll('[data-show]').forEach(b=>b.onclick=()=>launch(b.dataset.show));
  }
  return {html,bind};
}
