import {nightMinute,formatClock} from './progress.js';
import {bedtimeStats,rowsFor} from './harbor.js';

export const SCENARIOS={
  early:['明天早八','07:00','22:00','先把早餐、書包和通勤要用的東西備好。'],
  exam:['準備期末考','07:30','23:15','列出最後三個重點，沒讀完的排到明天。'],
  deadline:['趕報告','08:30','00:30','先存一份可以交的版本，再把修改清單寫給明天。'],
  shift:['打工晚班','09:30','00:00','把通勤算進結束時間，回家先換衣服再休息。'],
  free:['明天放假','09:00','22:30','留點時間給自己的興趣，想想明早第一件期待的事。']
};
export function baseline(state,today){
  const recent=rowsFor(state,today,14).filter(x=>x.bedAt).slice(-7);
  return recent.length>=3?Math.round(bedtimeStats(recent).mean):nightMinute(state.settings.currentBedtime||state.settings.targetBedtime);
}
export function scenario(state,today,fields){
  const {kind,wake,finish,window}=fields;
  const usual=baseline(state,today),goal=nightMinute(state.settings.targetBedtime);
  const end=nightMinute(finish),rise=wake==='12:00'?2160:nightMinute(wake);
  if(end<1080||end>1800||rise<1680||rise>2160)throw new Error('收工時間請選 18:00 到隔天 06:00，起床時間請選 04:00 到 12:00。');
  if(rise-end<45)throw new Error('收工後留給休息的時間太少，請調整行程。');
  const desired=rise-Number(window),ideal=Math.min(usual,Math.max(goal,usual-30),desired);
  const bed=Math.max(end+30,ideal,1080);
  if(bed>1800)throw new Error('收工時間太晚，請試試較早結束。');
  return {情境:SCENARIOS[kind][0],近期起點:formatClock(usual),收工:finish,收心:formatClock(bed-30),調暗燈光:formatClock(bed-15),上床:formatClock(bed),起床:wake,預留分鐘:rise-bed,不足分鐘:Math.max(0,bed-desired),行動:SCENARIOS[kind][3]};
}
export function projection(state,today,step,days){
  const start=baseline(state,today),goal=nightMinute(state.settings.targetBedtime);
  return Array.from({length:days},(_,i)=>({date:'第'+(i+1)+'晚',label:String(i+1),a:start,b:Math.min(start,Math.max(goal,start-(i+1)*step))}));
}
