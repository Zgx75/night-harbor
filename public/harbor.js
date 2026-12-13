// Shared facts for the room, analysis, AI context and server-side rewards.
import {addDays, assessNight, nightInstant, nightMinute, formatClock, level} from './progress.js';
import {isDate,isTime} from './records.js';
import {cleanSleepExperiment} from './sleep-experiment.js';

// Preview clocks never feed into a real profile save.
export function displayTime(state,date){
  const p=state.preview;
  if(!p)return Date.now();
  const bed=state.targets[date]?.bedtime;
  if(p.clock&&bed)return nightInstant(date,nightMinute(bed)+(p.clock==='sleep'?1:-24));
  const hour={dawn:7,day:12,dusk:17,night:21}[p.phase]??12;
  return nightInstant(date,hour*60);
}
export const SCENES = {stars:'星空港灣',forest:'螢火森林',ocean:'海底珊瑚',tatami:'日式和室',city:'城市夜景'};
export const LOOKS = [
  ['auto','✨','隨等級變化',1],['plain','🐾','原來的模樣',1],['bud','🌱','嫩芽',1],
  ['sailor','⚓','小水手',2],['ribbon','🎀','蝴蝶結',3],['crown','👑','星冠',4],
  ['flower','🌸','花見',5],['magic','🧙','魔法師',6],['star','🌟','銀河守夜人',8]
];
export const STICKERS={moon:'🌙 晚安，明天見',cloud:'☁️ 今天辛苦了',hug:'🫶 給你一個擁抱',tea:'🍵 一起休息一下'};
export const GIFTS={shell:['🐚','聽海貝殼',10],letter:['💌','星光情書',15],whale:['🐳','晚安鯨魚',25],planet:['🪐','袖珍星球',40]};
export const ISLAND_STAGES=['潮間沙洲','椰林小島','海邊木屋','燈塔港灣','星夜帆港'];
export const ISLAND_POINTS=[0,1,3,5,10];
export function islandProgress(nights,care){
  const points=nights+Math.min(3,care);
  return {nights,care,points,unlocked:points>=5,stage:ISLAND_POINTS.filter(n=>points>=n).length-1};
}
export const CHEST=['chime','lighthouse','galaxy'];
export const TYPES={
  owl:['🦉','深夜貓頭鷹','夜裡安靜時，你比較能專心。','把最需要專注的事放在晚間前半段，留一點收尾時間。'],
  bear:['🐻','假日冬眠熊','你在休息日和上課日的節奏不太一樣。','週末也留一件期待的早晨活動，試著縮小兩種作息的差距。'],
  cat:['🐱','報復性夜貓','忙完別人的事，終於輪到自己的時間了。','晚餐後先留一段只屬於你的空檔，不必等到上床才開始放鬆。'],
  rabbit:['🐰','敏感小兔','聲音、光線或還沒忙完的事，可能讓你掛心。','把明天第一件要做的事寫下來，留給明早的自己。'],
  dolphin:['🐬','漂流海豚','你的上床時間常常跟著當天的行程移動。','先固定一個每晚都能重複的小動作，例如整理書桌。'],
  bird:['🐦','晨光小鳥','你的作息比較偏早，或這段時間相當規律。','保留讓早晨過得舒服的習慣，週末也可以繼續。']
};
export const pct=n=>Math.round(Math.max(0,Math.min(100,n)));
export const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
export const gapText=m=>m==null?'資料不足':Math.round(Math.abs(m))===0?'差不多':`${m<0?'早':'晚'} ${Math.round(Math.abs(m))} 分鐘`;
export const weekend=d=>[0,6].includes(new Date(d+'T12:00:00Z').getUTCDay());
export function rowsFor(state,today,days=28) {
  const first=addDays(today,1-days);
  return state.records.filter(r=>r.date>=first&&r.date<=today);
}
export function bedtimeStats(rows){
  const values=rows.filter(r=>r.bedAt).map(r=>nightMinute(r.bedAt));
  const mean=avg(values),sd=values.length<3?null:Math.sqrt(avg(values.map(n=>(n-mean)**2)));
  return {count:values.length,mean,sd};
}
export function personality(state,today){
  const rows=rowsFor(state,today),o=state.onboarding,a=o?.answers,d=o?.derived;
  const stats=bedtimeStats(rows), free=bedtimeStats(rows.filter(r=>weekend(r.date))), work=bedtimeStats(rows.filter(r=>!weekend(r.date)));
  const typical=a?.work?.bedAt||a?.free?.bedAt||state.settings.currentBedtime;
  const mean=stats.mean??(typical?nightMinute(typical):null);
  const gap=free.count>=2&&work.count>=2?Math.abs(free.mean-work.mean):d?.socialJetlag??null;
  const frequent=k=>['often','always'].includes(a?.[k]);
  const late=a?.lateReasons||[];
  const notes=[];
  let id;
  if(gap>=80){id='bear';notes.push(free.count>=2&&work.count>=2?`平日和週末的平均上床時間差了 ${Math.round(gap)} 分鐘。`:`問卷的上課日與休息日睡眠中點相差 ${gap} 分鐘。`);}
  else if(stats.sd>=55){id='dolphin';notes.push(`上床時間的標準差約 ${Math.round(stats.sd)} 分鐘。`);}
  else if(late.includes('revenge')||rows.filter(r=>r.screenMinutes>=45).length>=4){id='cat';notes.push(late.includes('revenge')?'問卷提到想在晚上留點時間給自己。':'至少四晚在睡前一小時使用螢幕達 45 分鐘。');}
  else if(frequent('racingThoughts')||frequent('lightSleeper')||rows.filter(r=>r.mood>=4).length>=3){id='rabbit';notes.push('近期有多晚緊繃，或問卷提到淺眠、睡前思緒多。');}
  else if(mean>=1470||frequent('eveningFocus')||d?.chronotype==='late')id='owl';
  else if(mean!==null||a)id='bird';
  if(mean!==null)notes.push(`${stats.count?'近 28 天有 '+stats.count+' 晚上床紀錄，平均':'自填通常上床時間為'} ${formatClock(mean)}。`);
  const quality=avg(rows.map(r=>r.sleepQuality).filter(Number.isFinite));
  const statuses=rows.map(r=>assessNight(r,state.targets).status).filter(s=>s==='on-time'||s==='late');
  const axes=[
    ['規律度',stats.sd==null?null:pct(100-stats.sd/1.2)],
    ['準時率',statuses.length?pct(100*statuses.filter(s=>s==='on-time').length/statuses.length):null],
    ['睡眠品質',quality==null?null:pct(quality*20)],
    ['平假日一致',gap==null?null:pct(100-gap/1.8)],
    ['紀錄率',pct(stats.count*100/28)]
  ];
  return {id,axes,notes,mean,sd:stats.sd,gap,count:stats.count,late:mean==null?null:pct((mean-1320)/2.4),work,free};
}

// Daytime events belong to the following morning. Never convert unknown values into "no".
export function factorPairs(state,today){
  const rows=rowsFor(state,today,28);
  const byDate=new Map(state.records.map(r=>[r.date,r]));
  return [
    ['最後一杯咖啡因飲品','15:00 後','15:00 前或未喝',(r,p)=>p?.caffeineAt?p.caffeineAt>='15:00':p?.noCaffeine?false:null],
    ['運動','晚間 18:00 後','較早或沒運動',(r,p)=>p?.exerciseAt?p.exerciseAt>='18:00':p?.noExercise?false:null],
    ['睡前螢幕','至少 30 分','少於 30 分',r=>r.screenMinutes==null?null:r.screenMinutes>=30],
    ['睡前緊繃','4～5 分','1～3 分',r=>r.mood==null?null:r.mood>=4],
    ['趕課業','有','沒有',r=>r.study??null],
    ['午睡','超過 20 分','20 分以內或沒睡',(r,p)=>p?.napMinutes==null?null:p.napMinutes>20]
  ].map(([title,yes,no,split])=>{
    const groups=[true,false].map((v,i)=>{
      const subset=rows.filter(r=>r.bedAt&&split(r,byDate.get(addDays(r.date,-1)))===v);
      const qs=subset.map(r=>r.sleepQuality).filter(Number.isFinite);
      return {label:i?no:yes,n:subset.length,mean:bedtimeStats(subset).mean,quality:avg(qs),ratings:qs.length};
    });
    const [l,r]=groups;
    return {title,groups,diff:Math.min(l.n,r.n)>=3?Math.round(l.mean-r.mean):null};
  });
}
export function missions(state,today,now=Date.now()){
  const r=state.records.find(x=>x.date===today),bed=r?.bedAt;
  return [
    {key:'morning',name:'回報昨晚的上床時間',amount:3,done:Boolean(bed),to:'logs'},
    {key:'punctual',name:'昨晚準時上床',amount:5,done:assessNight(r,state.targets,now).eligible,to:'logs'},
    {key:'care',name:'餵個人夥伴到滿足感 70',amount:3,done:state.economy.careDays.includes(today),to:'personal'}
  ].map(m=>({...m,claimed:state.economy.bonusCredits.some(b=>b.id===`task:${today}:${m.key}`)}));
}
export function chestInfo(state,today){
  const last=state.harbor.boxes.at(-1),days=rowsFor(state,today,7).filter(r=>r.bedAt).length;
  const next=last?addDays(last,7):null;
  return {days,next,ready:days>=5&&(!next||today>=next)};
}
export function crest(e,choice='auto'){
  const lv=level(e);
  if(choice==='auto')return lv>=8?'🌟':lv>=4?'👑':'🌱';
  return LOOKS.find(([id,,,rank])=>id===choice&&lv>=rank)?.[1]?.replace('🐾','')??'';
}
export function archiveRow(row,targets){
  return {date:row.date,bedAt:row.bedAt,sleepQuality:row.sleepQuality,status:assessNight(row,targets).status};
}
export function allRows(state){
  const map=new Map(state.harbor.archive.map(r=>[r.date,r]));
  for(const r of state.records)map.set(r.date,archiveRow(r,state.targets));
  return [...map.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
export function cleanHarbor(input={},today){
  const v=input||{};
  const list=(xs,n)=>Array.isArray(xs)?xs.slice(-n):[];
  const boxes=[...new Set(list(v.boxes,100).filter(x=>isDate(x)&&x<=today))].sort();
  const experiments=list(v.experiments,52).map(x=>cleanSleepExperiment(x,today)).filter(Boolean);
  const archive=list(v.archive,730).filter(x=>isDate(x?.date)&&x.date<=today).map(x=>({
    date:x.date,bedAt:isTime(x.bedAt)?x.bedAt:'',sleepQuality:[1,2,3,4,5].includes(x.sleepQuality)?x.sleepQuality:null,
    status:['on-time','late'].includes(x.status)?x.status:'unknown'
  }));
  const cards=list(v.cards,24).filter(c=>isDate(c?.date)&&c.date<=today&&Object.hasOwn(TYPES,c.id)).map(c=>({date:c.date,id:c.id}));
  return {scene:Object.hasOwn(SCENES,v.scene)?v.scene:'stars', look:LOOKS.some(x=>x[0]===v.look)?v.look:'auto',
    autoDaily:v.autoDaily===true,
    daily:isDate(v.daily?.date)&&v.daily.date<=today&&typeof v.daily.answer==='string'?{date:v.daily.date,answer:v.daily.answer.slice(0,350)}:null,
    roomOpen:v.roomOpen===true,cardOpen:v.cardOpen===true,alerts:v.alerts!==false,
    boxes,experiments,archive,cards,claims:list(v.claims,7).filter(s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}:(morning|punctual|care)$/.test(s))};
}
export function saveCard(state,today){
  const id=personality(state,today).id;
  if(!id)return;
  state.harbor.cards=[...state.harbor.cards.filter(c=>c.date.slice(0,7)!==today.slice(0,7)),{date:today,id}].slice(-24);
}
