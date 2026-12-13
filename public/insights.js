import {portrait} from './portraits.js';
import {TYPES,personality,allRows,avg,bedtimeStats,gapText,saveCard} from './harbor.js';
import {addDays,nightMinute,formatClock} from './progress.js';
import {tracePlot,radar} from './plots.js';
import {scenery} from './scenery.js';
import {experimentSummary} from './sleep-experiment.js';

const stamp=d=>d.slice(5).replace('-','/');
const names={'on-time':'達標',late:'較晚',unknown:'無法比對',missing:'未填'};
const pages={reports:'週月報',trends:'作息圖表',personality:'睡眠人格',experiments:'七晚實驗',year:'年度回顧'};
async function downloadCard(p,date){
  const canvas=document.createElement('canvas');
  canvas.width=1080;canvas.height=1350;
  const c=canvas.getContext('2d'),bg=c.createLinearGradient(0,0,0,1350);
  bg.addColorStop(0,'#18203d');bg.addColorStop(.6,'#47446c');bg.addColorStop(1,'#191b31');
  c.fillStyle=bg;c.fillRect(0,0,1080,1350);
  const [face,name,tag]=TYPES[p.id];
  c.fillStyle='#ffedc0';
  for(let i=1;i<110;i++){c.beginPath();c.arc((i*137)%1080,((i*i+34)*43)%512,(i%3)+1,0,Math.PI*2);c.fill();}
  for(const [radius,color] of [[216,'#ffda9622'],[177,'#ffda9633'],[149,'#ffe6b5']]){
    c.fillStyle=color;c.beginPath();c.arc(540,348,radius,0,Math.PI*2);c.fill();
  }
  function line(str,size,y,color='#fffffa',x=540,align='center'){
    c.textAlign=align;c.fillStyle=color;c.font=`600 ${size}px "Microsoft JhengHei","PingFang TC","Segoe UI Emoji",sans-serif`;
    c.fillText(str,x,y,920);
  }
  line('夜 泊   ☾   我的睡眠人格',34,96,'#ffeabc');
  const hero=new Image();
  hero.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(portrait(p.id));
  try{await hero.decode();c.drawImage(hero,380,188,320,320);}
  catch{line(face,184,410);}
  line(name,84,670);line(tag,34,760);
  [['規律度',p.axes[0][1]],['晚睡傾向',p.late],['平假日一致',p.axes[3][1]]].forEach(([label,v],i)=>{
    const y=886+i*103;
    line(label,36,y,'#ede9fb',105,'left');line(v==null?'—':v+'%',36,y,'#ffeabc',970,'right');
    c.fillStyle='#ffffff25';c.fillRect(360,y-23,422,14);c.fillStyle='#dbcbff';c.fillRect(360,y-23,422*(v??0)/100,14);
  });
  line(date+'   ·   趣味觀察，依問卷與近期紀錄整理',28,1244,'#d7cee9');
  canvas.toBlob(blob=>{
    if(!blob)return;
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`夜泊-${name}-${date}.png`;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  },'image/png');
}
export function createInsights({state,esc,render,localDate,coach,persist,toast}){
  const $=q=>document.querySelector(q);
  let month='',picked='',span=14,year='',slide=0;
  const meter=(title,n)=>`<div class="tide-meter"><span>${title}</span><progress value="${n??0}" max="100" aria-label="${title}"></progress><strong>${n==null?'—':n+'%'}</strong></div>`;
  function profile(){
    const p=personality(state,localDate());
    if(!p.id)return '<section class="panel"><h2>先留下作息線索</h2><p>填問卷或記錄上床時間，就能認識你的睡眠人格。</p><a class="button small" href="#onboarding" data-start-survey>填寫問卷</a></section>';
    const [,name,tag,tip]=TYPES[p.id];
    return `<section class="tide-type">
      <div class="type-sky">${scenery('stars',p.id==='bird'?'dawn':'night')}<div class="type-emblem">${portrait(p.id)}</div></div>
      <div><small>${localDate().slice(0,7)}　睡眠人格</small><h2>${name}</h2><p>${tag}</p>
      ${meter('規律度',p.axes[0][1])}${meter('晚睡傾向',p.late)}${meter('平假日一致',p.axes[3][1])}
      <div class="row-actions"><button class="button small" id="save-type">下載人格卡</button><button class="text-button" id="refresh-type">重新分析本月</button></div></div>
    </section>
    <div class="tide-split"><section class="panel"><h2>為什麼是${name}？</h2><p>${esc(p.notes.join(''))}</p><p>${tip}</p>
      <p class="notice">每月保留最後一次分析。依問卷和最近 28 天的紀錄做趣味分類，缺資料以「—」表示。晚睡傾向依 22:00 到 02:00 線性換算，分數僅供自我觀察。</p>
      ${coach.blurb('persona','請 AI 解讀我的人格')}<a class="text-button" href="#social">拜訪好友，比較彼此的節奏</a></section>
      <section class="panel"><h2>每月足跡</h2>${state.harbor.cards.slice().reverse().map(c=>`<p>${c.date.slice(0,7)}　${TYPES[c.id][0]} ${TYPES[c.id][1]}</p>`).join('')||'<p>按重新分析，留下第一張卡。</p>'}
      <p class="notice">好友只在你開啟分享後看得到目前類型。</p><a class="text-button" href="#settings">管理分享</a></section></div>
      <details class="panel"><summary>認識六種睡眠人格</summary><div class="tide-grid">${Object.entries(TYPES).map(([id,[,name,tag]])=>`<article class="collectible">${portrait(id)}<strong>${name}</strong><small>${tag}</small></article>`).join('')}</div></details>`;
  }
  function calendar(){
    const today=localDate(),current=today.slice(0,7),index=new Map(allRows(state).map(r=>[r.date,r]));
    if(!month)month=current;
    const start=month+'-01',offset=(new Date(start).getUTCDay()+6)%7;
    const days=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate();
    if(!picked.startsWith(month))picked=month===current?today:start;
    const selected=index.get(picked),available=!selected||state.records.some(r=>r.date===picked);
    const buttons=Array.from({length:days},(_,i)=>{
      const d=addDays(start,i),r=index.get(d),status=r?.status||'missing';
      return `<button type="button" data-calendar="${d}" data-status="${status}" aria-label="${d} ${names[status]}" aria-pressed="${picked===d}" ${d>today?'disabled':''}>${i+1}</button>`;
    }).join('');
    return `<section class="panel"><div class="section-heading"><h2>睡眠日曆</h2><div class="row-actions">
      <button data-shift="-1" aria-label="上個月" class="button secondary small">‹</button><strong>${month}</strong>
      <button data-shift="1" aria-label="下個月" class="button secondary small" ${month>=current?'disabled':''}>›</button></div></div>
      <div class="tide-calendar">${[...'一二三四五六日'].map(s=>`<span>${s}</span>`).join('')}${'<i></i>'.repeat(offset)}${buttons}</div>
      <p class="calendar-key">${Object.entries(names).map(([s,n])=>`<span data-status="${s}">${n}</span>`).join('')}</p>
      <p>${stamp(picked)} 起床 · ${names[selected?.status||'missing']}　${esc(selected?.bedAt||'—')}　${selected?.sleepQuality??'—'} / 5</p>
      ${available?'<button class="text-button" id="edit-night">查看或補填這一晚</button>':'<small>已封存</small>'}</section>`;
  }
  function trends(){
    const today=localDate(),p=personality(state,today);
    const points=Array.from({length:span},(_,i)=>{
      const date=addDays(today,i-span+1),t=state.targets[addDays(date,-1)]?.bedtime,r=state.records.find(x=>x.date===date);
      return {date,label:stamp(date),a:t?nightMinute(t):null,b:r?.bedAt?nightMinute(r.bedAt):null};
    });
    const stat=(label,g)=>`<div><span>${label}</span><strong>${formatClock(g.mean)}</strong><small>${g.count} 晚</small></div>`;
    return `<div class="tide-split">${calendar()}<section class="panel"><h2>近 28 天的節奏</h2>${radar(p.axes)}
      <details><summary>五個指標怎麼看？</summary><p>規律度隨時間起伏增加而下降，標準差 120 分鐘時為 0。準時率只計有約定的晚上。品質是 5 分制換算百分比。平假日一致度在差距 180 分鐘時為 0，資料不足時參考問卷的社交時差。紀錄率依上床時間填寫天數計算。缺值不連到中心。</p></details>
      <a href="#links" class="text-button">比較生活因素</a></section></div>
      <section class="panel"><div class="section-heading"><h2>上床時間走勢</h2><div class="tide-tabs">${[7,14,28].map(n=>`<button type="button" data-range="${n}" aria-pressed="${span===n}">${n} 晚</button>`).join('')}</div></div>
      ${tracePlot(points)}<p class="notice">按起床日排列。位置越靠上，時間越早，漏填不連線。</p></section>
      <section class="panel"><h2>平日和週末</h2><div class="tide-numbers">${stat('週一到週五',p.work)}${stat('週六和週日',p.free)}</div>
      <p>${Math.min(p.work.count,p.free.count)>=2?'週末的平均上床時間比平日'+gapText(p.free.mean-p.work.mean)+'。':'兩組各填兩晚後就會顯示差距。'} 依最近 28 天的起床日分組。</p></section>`;
  }
  function annual(){
    const all=allRows(state),today=localDate(),years=[...new Set([today.slice(0,4),...all.map(r=>r.date.slice(0,4))])].sort().reverse();
    if(!years.includes(year))year=state.preview?.year||years[0];
    const rows=all.filter(r=>r.date.startsWith(year)&&r.bedAt);
    const n=rows.filter(r=>r.status==='on-time').length;
    let best=0,run=0,last;
    for(const row of rows){
      run=row.status==='on-time'?(last&&row.date===addDays(last,1)?run+1:1):0;
      last=row.date;best=Math.max(best,run);
    }
    const qual=rows.filter(r=>r.sleepQuality!=null),average=avg(qual.map(r=>r.sleepQuality));
    const favorite=Array.from({length:12},(_,i)=>{
      const m=rows.filter(r=>+r.date.slice(5,7)===i+1);
      return {month:i+1,n:m.length,good:m.filter(r=>r.status==='on-time').length};
    });
    const most=favorite.slice().sort((a,b)=>b.n-a.n)[0];
    const stories=[
      ['留在夜泊的日子',rows.length+' 晚',`${most.month} 月留下最多上床紀錄，共 ${most.n} 晚。`],
      ['你和夥伴的約定',n+' 晚達標',`最長連續達標 ${best} 晚。每次重新開始也算進步。`],
      ['夜裡的平均時刻',formatClock(bedtimeStats(rows).mean),'依上床時間換算，跨過午夜也算在同一晚。'],
      ['你給這些夜晚的評分',average==null?'尚未評分':average.toFixed(1)+' / 5',`共 ${qual.length} 晚同時填了上床時間和睡眠品質。`]
    ];
    const [title,value,detail]=stories[slide];
    return `<section class="panel"><div class="section-heading"><h2>我的年度回顧</h2><select aria-label="回顧年度" id="review-year">${years.map(v=>`<option ${year===v?'selected':''}>${v}</option>`).join('')}</select></div>
      ${rows.length?`<div class="tide-year">${scenery(['stars','forest','city','tatami'][slide],['night','dawn','dusk','day'][slide])}
        <div aria-live="polite"><small>${year}　${slide+1} / ${stories.length}</small><h3>${title}</h3><strong>${value}</strong><p>${detail}</p></div>
        <div class="row-actions"><button data-slide="-1">上一張</button><button data-slide="1">${slide===3?'再看一次':'下一張'}</button></div></div>
        <div class="year-bars">${favorite.map(m=>`<div><progress value="${m.n}" max="31" aria-label="${m.month} 月 ${m.n} 晚"></progress><span>${m.month} 月</span><small>${m.n}</small></div>`).join('')}</div>
        <p class="notice">各月上床紀錄筆數。可用資料從 ${rows[0].date} 到 ${rows.at(-1).date}，缺少的日子不補值。</p>`:'<p>還沒有這一年的上床紀錄。</p>'}</section>`;
  }
  function history(){
    const nights=allRows(state);
    const rows=state.harbor.experiments.slice().reverse().map(x=>{
      const {attempted,skipped,missing,end,comparison}=experimentSummary(x,nights,state.targets,localDate());
      return `<article><small>${addDays(x.startedOn,1)} ～ ${end}</small><h3>${esc(x.title)}</h3><p>${esc(x.detail)}</p>
        <p>做到 ${attempted} 晚 · 沒做到 ${skipped} 晚 · 未填 ${missing} 晚</p>
        <p>和實驗前七晚比，平均上床時間${gapText(comparison?.changes.earlierBedtime==null?null:-comparison.changes.earlierBedtime)}</p></article>`;
    });
    return `<section class="panel experiment-history"><h2>過去的小實驗</h2>${rows.join('')||'<p>開始下一個實驗時，上一輪的結果會留在這裡。</p>'}<p class="notice">最多保留 52 輪。前後兩週各有三晚紀錄才比較，其他因素也可能影響結果。</p></section>`;
  }
  function html(page,content=''){
    return `<div class="page-heading"><h1>睡眠分析</h1></div><nav class="tide-tabs" aria-label="分析項目">${Object.entries(pages).map(([id,label])=>`<a href="#${id}" ${page===id?'aria-current="page"':''}>${label}</a>`).join('')}</nav>
      ${page==='trends'?trends():page==='personality'?profile():page==='year'?annual():page==='experiments'?content+history():content}`;
  }
  function bind(page){
    function click(selector,work){
      document.querySelectorAll(selector).forEach(b=>b.onclick=()=>work(b.dataset));
    }
    if(page==='trends'){
      click('[data-shift]',({shift})=>{month=addDays(month+'-01',+shift===1?31:-1).slice(0,7);render();});
      click('[data-calendar]',({calendar})=>{picked=calendar;render();$(`[data-calendar="${picked}"]`)?.focus({preventScroll:true});});
      click('[data-range]',({range})=>{span=+range;render();});
      click('#edit-night',()=>{state.selectedDate=picked;location.hash='logs';});
    }
    if(page==='year'){
      $('#review-year').onchange=e=>{year=e.target.value;slide=0;render();};
      click('[data-slide]',d=>{slide=(slide+Number(d.slide)+4)%4;render();});
    }
    click('#save-type',()=>downloadCard(personality(state,localDate()),localDate()));
    click('#refresh-type',()=>{saveCard(state,localDate());if(persist()){render();toast('已依問卷與目前紀錄更新本月人格。');}});
  }
  return {html,bind,reset(){month='';picked='';span=14;year='';slide=0;}};
}
