import {scenery} from './scenery.js';
import {portrait} from './portraits.js';
import {createCoach} from './coach.js';
import {createCompanion} from './companion.js';
import {createInsights} from './insights.js';
import {createShowcase} from './showcase.js';
import {archiveRow,cleanHarbor,saveCard} from './harbor.js';
import {detailsHTML,bindDetails,cleanDetails} from './record-details.js';
import { cleanRecords } from './records.js';
import { normaliseEconomy, assessNight, addDays, snapshotTargets, nightMinute, formatClock } from './progress.js';
import { createExtras } from './extras.js';
import {planInputKey,cachedPlan,lockedTarget,targetPlan,isAiPlanSource} from './plan-state.js';
import { openAccount, createProfileSync } from './account.js';
import { createSocial } from './social.js';
import { createMe } from './me.js';
import { createOnboarding } from './onboarding-ui.js';
import { dailyKind, nextFeedback, lineText } from './responses.js';
import { surveyDue, openSurvey, pendingSurvey } from './factor-survey.js';
import { createFactorSurvey } from './factor-survey-ui.js';
import { createSleepExperiment } from './sleep-experiment.js';
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const icons = {
  friends: '<circle cx="9" cy="7" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M16 4a3 3 0 0 1 0 6M21 21v-2a6 6 0 0 0-4-5"/>',
  pet: '<path d="M8 14c-3 4 0 7 4 4 4 3 7 0 4-4l-2-2a3 3 0 0 0-4 0Z"/><ellipse cx="5" cy="9" rx="2" ry="3"/><ellipse cx="10" cy="5" rx="2" ry="3"/><ellipse cx="16" cy="5" rx="2" ry="3"/><ellipse cx="21" cy="10" rx="2" ry="3"/>',
  recap: '<path d="M4 20V4m0 16h17M8 16v-5m5 5V7m5 9V3"/>',
  moon: '<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>',
  journal: '<rect x="5" y="3" width="15" height="18" rx="3"/><path d="M9 3v18M12 8h4M12 12h4M3 7h4M3 12h4M3 17h4"/>',
  sparkles: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5ZM20 2v4M18 4h4"/>',
  route: '<circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h9a4 4 0 0 1 0 8H8a3 3 0 0 0 0 6h9"/>',
  sliders: '<path d="M4 7h6M14 7h6M4 17h10M18 17h2"/><circle cx="12" cy="7" r="2"/><circle cx="16" cy="17" r="2"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="3"/><path d="M11 18h2"/>',
  light: '<path d="M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 2H9s0-1-1-2Z"/>',
  note: '<path d="M14 3H5v18h14V8Z"/><path d="M14 3v5h5M8 12h8M8 16h5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M5 16v5h14v-5"/>',
  shop: '<path d="M5 8h14l-1 12H6Z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  back: '<path d="M19 12H5m5-5-5 5 5 5"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.moon}</svg>`;
$$('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
const healthCheck=fetch('/api/health',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
healthCheck.then(health=>{
  if(!health?.demoMode)return;
  $('#demo-gate .demo-sky').innerHTML=scenery('stars','night')+portrait('owl');
  $('#demo-msg').textContent='使用虛構紀錄。'+(health.configured?'已設定 OpenAI。':'本機試算與知識摘要，無需金鑰。');
  $('#demo-gate').hidden=false;
  $('#demo-enter').hidden=false;
});
const account = await openAccount();
const profileSync = createProfileSync(account,{onSaved:profile=>{
  // The server normally echoes back exactly what this page already shows. Drawing the page again then would
  // only restart the pet (it would jump to its walking destination and lose a reaction in progress).
  if(state.preview)return;
  const next=normaliseEconomy(profile.economy),changed=JSON.stringify(next)!==JSON.stringify(state.economy);
  state.economy=next;
  if(profile.harbor?.boxes)state.harbor.boxes=[...profile.harbor.boxes];
  const page=view();
  if(changed&&(page==='personal'||(page==='pet'&&social.ready()&&!social.group()))&&!document.activeElement?.matches('input,textarea,select'))render();
}});
const defaults = { currentBedtime: '', targetBedtime: '00:30', wakeTime: '08:30' };
const initial = account.profile || {};
const state = {
  settings: { ...defaults, ...(initial.settings || {}) },
  records: Array.isArray(initial.records) ? initial.records.filter(r=>r && /^\d{4}-\d{2}-\d{2}$/.test(r.date)).slice(-60) : [],
  closures: Array.isArray(initial.closures) ? initial.closures.filter(r=>r && typeof r.at==='string').slice(-60) : [],
  economy: normaliseEconomy(initial.economy),harbor:cleanHarbor(initial.harbor,localDate()),preview:null,
  onboarding: initial.onboarding || null, petFeedback: initial.petFeedback || null, factorSurveys: Array.isArray(initial.factorSurveys) ? initial.factorSurveys : [], weeklyRecap: initial.weeklyRecap || null, weeklyBusy:false, weeklyError:'', weeklyTried:'', monthlyRecap: initial.monthlyRecap || null, monthlyBusy:false, monthlyError:'', monthlyTried:'', reportMode:'weekly', targets: initial.targets && typeof initial.targets==='object' && !Array.isArray(initial.targets) ? initial.targets : {},
  flow: 'home',
  plan: null, aiPlan:initial.aiPlan||null, planBusy:false, planError:'', planRun:0, lastPlanDate:'',
  knowledge: [], health: await healthCheck,
  sleepExperiment: initial.sleepExperiment ?? null,
  selectedDate: ''
};
function localDate(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
function nightDate(d = new Date()) { const day = new Date(d); if (!state.preview && day.getHours() < 6) day.setDate(day.getDate()-1); return localDate(day); }
const dateLabel = date => new Date(date + 'T12:00:00').toLocaleDateString('zh-TW', { month:'numeric', day:'numeric' });
function toast(message) { const el = $('#toast'); el.textContent = message; el.hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(() => el.hidden = true, 3500); }
function persist() {
  saveCard(state,localDate());
  if(state.preview)return true;
  const saved = profileSync.save({ harbor:state.harbor, settings:state.settings, records:state.records, closures:state.closures, economy:state.economy, targets:state.targets, aiPlan:state.aiPlan, onboarding:state.onboarding, petFeedback:state.petFeedback, factorSurveys:state.factorSurveys, weeklyRecap:state.weeklyRecap, monthlyRecap:state.monthlyRecap, sleepExperiment:state.sleepExperiment });
  if(!saved)toast('這次變更未保存，請檢查裝置儲存空間。');
  return saved;
}
async function api(path, body) {
  if(state.preview&&path.startsWith('/api/social')&&body!==undefined)throw new Error('請先退出預演，再和好友互動。');
  if (!navigator.onLine) throw new Error('目前離線，AI 與好友共養功能需要連線；生活紀錄仍可暫存在這台裝置。');
  let response;
  try { response = await fetch(path, { method: body === undefined ? 'GET':'POST', headers: body === undefined ? {} : { 'Content-Type':'application/json' }, body:body === undefined ? undefined : JSON.stringify(body), signal:AbortSignal.timeout(38000) }); }
  catch { throw new Error('目前連線沒有回應，請確認程式仍在執行後再試。'); }
  const data = await response.json().catch(() => ({}));
  if(response.status===401)profileSync.sessionExpired();
  if (!response.ok) throw Object.assign(new Error(data.error || '剛剛有個小問題，請重試。'), { code:data.code });
  return data;
}
function view() { const name = location.hash.slice(1); return ['pet','personal','shop','group','groupshop','reports','logs','settings','social','user','onboarding','factors','assistant','scene','forecast','links','trends','year','personality','experiments','winddown','collection','diary',...(state.health?.demoMode?['demo']:[])].includes(name) ? name : 'pet'; }
function heading(title, extra='') { return `<div class="page-heading"><div><h1>${title}</h1></div>${extra}</div>`; }
const base={state,api,persist,render,toast,esc,icon,localDate,nightDate,view,updatePlan,confirmAction,flush:()=>profileSync.flush()};
const coach=createCoach(base);
const companion=createCompanion({...base,coach});
const insights=createInsights({...base,coach});
const showcase=createShowcase({...base,coach,companion,insights,resetExperiment:()=>experiment.reset()});
const extras = createExtras({state,api,persist,render,toast,esc,icon,localDate,updatePlan,companion,userId:account.user.id,confirmAction,
  groupRoom:{data:()=>social.group(),ready:()=>social.ready(),error:()=>social.error(),retry:()=>social.refresh({quiet:true}),act:body=>social.groupPet(body)}});
// A dot on the friends tab while an invitation is waiting for an answer.
const socialLink=$('.nav-link[data-nav=social]'),socialLabel=socialLink?.getAttribute('aria-label')||'';
function setSocialBadge(count) {
  if(!socialLink)return;
  socialLink.classList.toggle('has-badge',count>0);
  socialLink.setAttribute('aria-label',count>0?`${socialLabel}（有 ${count} 則新通知）`:socialLabel);
}
const social = createSocial({state,api,localDate,deliverGift:profileSync.deliverGift,flush:()=>profileSync.flush(),render,toast,esc,user:account.user,confirmAction,onBadge:setSocialBadge,
  onGroupChange:(changed,membershipChanged)=>{
    const page=view();
    if(!['pet','group','groupshop','personal'].includes(page))return;
    if(membershipChanged||(page!=='personal'&&changed&&!state.decorating&&!document.activeElement?.matches('input,textarea,select')))render();
  }});
const me = createMe({state,api,flush:()=>profileSync.flush(),render,toast,esc});
const onboarding = createOnboarding({state,persist,render,toast,esc,icon,updatePlan});
const factorSurvey = createFactorSurvey({state,persist,render,toast,esc,icon,localDate});
const experiment = createSleepExperiment({state,persist,esc,localDate,render});
window.nightHarborUpdates={
  canUpdate:()=>!state.preview&&!coach.busy()&&!state.planBusy&&!state.weeklyBusy&&!state.monthlyBusy&&social.canUpdate()&&me.canUpdate()&&!onboarding.busy()&&!factorSurvey.busy(),
  prepare:()=>profileSync.flush()
};
window.dispatchEvent(new Event('night-harbor:update-ready'));
// How the night felt, from worst to best (a tap picks one; tapping it again clears it).
const QUALITY = [[1, '😣', '很差'], [2, '😕', '不太好'], [3, '😐', '普通'], [4, '🙂', '不錯'], [5, '😄', '很好']];
const RECENT_RECORDS = 7;
const dayLabel = date => `${dateLabel(date)}（${'日一二三四五六'[new Date(date + 'T12:00:00').getDay()]}）`;
// What a record says about the target for its night: planned time, real time and the difference.
function timeComparison(record, assessment, target) {
  if (!record.bedAt) return '上床時間還沒填';
  if (!target) return `實際 ${record.bedAt}（沒有事先保存的目標）`;
  const d = assessment.difference;
  const gap = d == null ? '' : d === 0 ? '準時' : d < 0 ? `提早 ${-d} 分` : d <= 15 ? `晚 ${d} 分，仍在 15 分鐘內` : `晚 ${d} 分`;
  return `原定 ${target} → 實際 ${record.bedAt}${gap ? `（${gap}）` : ''}`;
}
function recordCard(r) {
  const a = assessNight(r, state.targets), target = state.targets[addDays(r.date, -1)]?.bedtime;
  const credited = state.economy.credits.some(c => c.night === a.night);
  const [chip, tone] = a.status === 'on-time' ? ['達標', 'is-on-time'] : a.status === 'late' ? ['晚於目標', 'is-late'] : ['無法比對', 'is-unknown'];
  const quality = QUALITY.find(q => q[0] === Number(r.sleepQuality));
  const note = a.status === 'unknown' && r.bedAt ? `<p class="record-note">${esc(a.label)}</p>` : '';
  return `<article class="record-card ${tone}"><div class="record-head"><strong>${esc(dayLabel(r.date))}</strong><span class="record-chip">${chip}</span>${credited ? '<span class="record-coin">🪙 +20</span>' : ''}</div><p class="record-line">${esc(timeComparison(r, a, target))}</p><p class="record-quality">${quality ? `睡眠品質 ${quality[1]} ${quality[2]}` : '睡眠品質沒有填'}</p>${note}<div class="record-actions"><button class="text-button" type="button" data-edit="${esc(r.date)}">編輯</button><button class="text-button danger" type="button" data-delete="${esc(r.date)}">刪除</button></div></article>`;
}
// Shown on the page after saving, so the coins and the pet's reply do not vanish like a toast.
function savedPanel() {
  const s = state.logSaved;
  if (!s) return '';
  const pet = state.economy.pet, lines = [s.reward, s.petLine].filter(Boolean);
  return `<section class="panel record-saved" role="status"><h2>已保存 ${esc(dayLabel(s.date))}的紀錄 ✓</h2><ul class="record-saved-list">${lines.map(l => `<li>${esc(l)}</li>`).join('')}<li id="saved-plan-note">${esc(s.planNote)}</li></ul>${s.date===localDate()?coach.blurb('daily','請 AI 夥伴寫一張今日小紙條'):''}<div class="form-actions">${pet ? `<a class="button small" href="#personal">去看看${esc(pet.name)}${icon('arrow')}</a>` : ''}<button class="text-button" type="button" id="dismiss-saved">知道了</button></div></section>`;
}
function logsHTML() {
  const date = state.selectedDate || localDate(), row = state.records.find(r => r.date === date) || {};
  const night = addDays(date, -1), target = state.targets[night];
  const recent = [...state.records].reverse(), shown = state.showAllRecords ? recent : recent.slice(0, RECENT_RECORDS);
  const targetLine = target
    ? `<div class="target-line"><span>昨晚的目標：<strong>${esc(target.bedtime)}</strong></span><button type="button" class="button secondary small" id="fill-target" data-target="${esc(target.bedtime)}">準時上床</button></div>`
    : '';
  const qualityField = `<fieldset class="quality-field"><legend>前一晚睡眠品質（再點一次可以取消）</legend><div class="quality-row" role="radiogroup">${QUALITY.map(([n, face, text]) => `<label class="quality-option"><input type="radio" name="sleepQuality" value="${n}" ${Number(row.sleepQuality) === n ? 'checked' : ''}><span class="quality-face" aria-hidden="true">${face}</span><span>${text}</span></label>`).join('')}</div></fieldset>`;
  const more = recent.length > RECENT_RECORDS ? `<button class="button secondary small record-more" type="button" id="toggle-records">${state.showAllRecords ? `只看最近 ${RECENT_RECORDS} 筆` : `顯示更早的紀錄（還有 ${recent.length - RECENT_RECORDS} 筆）`}</button>` : '';
  const surveyLink = pendingSurvey(state.factorSurveys) ? '<section class="panel"><h2>有一份生活因素追問</h2><p>有空時，可以補充最近幾晚的狀況。</p><a class="button secondary small" href="#factors">填寫生活因素</a></section>' : '';
  return `${heading('睡眠紀錄')}${savedPanel()}${surveyLink}<div id="tonight-slot">${tonightHTML()}</div><section class="panel"><h2>${row.date ? '補充' : '新增'}一天的紀錄</h2><form id="record-form"><label class="field record-date-field"><input type="date" id="record-date" name="date" required max="${localDate()}" value="${esc(date)}" aria-label="哪一天早上起床"></label><div class="form-section"><h3>☀ 昨晚睡得怎麼樣？</h3></div>${targetLine}<label class="field">前一晚上床準備睡覺時間<input type="time" name="bedAt" value="${esc(row.bedAt || '')}"></label>${qualityField}${detailsHTML(row,esc)}<div class="form-actions"><button class="button" type="submit">保存早晨回報${icon('check')}</button></div><p class="form-message" id="record-message" role="status"></p></form></section><div id="sleep-experiment">${experiment.checkinHTML()}</div><div class="section-heading"><h2>最近的睡眠紀錄</h2><small>${state.records.length} 天紀錄</small></div>${state.records.length ? `<div class="record-list">${shown.map(recordCard).join('')}</div>${more}` : '<div class="empty"><span class="empty-icon">☀</span><p>先設定今晚的目標，明早就能回報第一晚。</p><a href="#settings" class="button secondary small">到設定填寫作息</a></div>'}<p class="notice">自行回報的時間不是系統偵測。刪除紀錄不會重設已發放金幣；同一晚無法重新領取。</p>`;
}

// Tonight's goal sits at the top of the log page: the one thing to look at before writing down last night.
function tonightHTML() {
  const p=state.plan,t=p?.points?.[0],ai=isAiPlanSource(p?.source),s=state.settings;
  const regenerate=state.health?.configured?'<button class="button secondary small" type="button" id="regen-plan">重新產生</button>':'<a class="button secondary small" href="#scene">試排今晚行程</a>';
  if(!t) {
    // Until the first attempt has started there is nothing to say yet except that it is coming.
    if(state.planBusy||!state.lastPlanDate)return '<section class="panel tonight-card"><small class="tonight-label">今晚的目標</small><p class="notice" role="status">正在整理今晚的目標…</p></section>';
    return `<section class="panel tonight-card"><small class="tonight-label">今晚的目標</small><p>${esc(state.planError||p?.message||'先到設定填入作息時間，就能得到今晚的目標。')}</p><div class="form-actions"><a class="button secondary small" href="#settings">到設定填寫作息</a>${regenerate}</div></section>`;
  }
  const more=[
    p.observations?.length?`<ul>${p.observations.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'',
    p.sources?.length?`<div>${p.sources.filter(x=>state.knowledge.some(k=>k.id===x.id)).map(x=>state.knowledge.find(k=>k.id===x.id)).map(k=>`<a class="source-link" target="_blank" rel="noopener noreferrer" href="${esc(k.url)}">${esc(k.title)} ↗</a>`).join('')}</div>`:'',
    `<p class="notice">參考起點：${esc(p.baseline||'—')} · ${esc(p.baselineSource||'這晚原先保存的約定')}</p>`,
    p.shortOpportunity?'<p class="notice">目前過渡期的上床到起床區間仍少於七小時，可檢視是否能留出更多睡眠空間；這個區間不代表真正睡著的時數。</p>':'',
    `<p class="notice">最終希望上床 ${esc(s.targetBedtime)}。${esc(p.note||'只依這晚事先保存的目標核對獎勵。')} 時間已到的約定不事後更改。</p>`
  ].join('');
  const source=p.source==='scene'?'今晚採用的情境安排':p.locked?'本晚的目標已固定':ai?'由 AI 根據你的紀錄產生':state.preview?'預演安排':'本機安排';
  return `<section class="panel tonight-card"><small class="tonight-label">今晚的目標</small><div class="tonight-time">${esc(t.bedtime)}</div>${p.message?`<p class="answer-text">${esc(p.message)}</p>`:''}${p.nextStep?`<p><strong>今天先試一件事：</strong>${esc(p.nextStep)}</p>`:''}${state.planBusy?'<p class="notice" role="status">AI 正在依最新資料更新…</p>':''}${state.planError?`<p class="notice">AI 目標暫時無法更新：${esc(state.planError)}。先沿用目前的目標。</p>`:''}<details class="tonight-more"><summary>看詳細</summary>${more}</details><div class="form-actions">${(state.planError||!ai)&&!p.locked&&!state.planBusy?regenerate:''}<small>${source}</small></div></section>`;
}
// The card is redrawn on its own, so the log form below is never disturbed while the AI works.
function refreshTonight() {
  const strip=$('#home-strip');
  if(strip)strip.outerHTML=companion.strip();
  const slot=$('#tonight-slot');
  if(!slot)return;
  slot.innerHTML=tonightHTML();bindTonight();
}
function bindTonight() {
  listen('#regen-plan','click',async()=>{const pending=updatePlan({force:true,replaceScene:true});refreshTonight();await pending;refreshTonight();});
}
function planSection() {
  const s=state.settings;
  return `<section class="panel"><h2>作息設定</h2><form id="plan-form"><div class="form-grid"><label class="field">目前通常幾點上床<input type="time" name="currentBedtime" value="${esc(s.currentBedtime)}"><span class="field-hint">初次使用的起點；近期滿三筆上床紀錄後，改由紀錄估計。</span></label><label class="field">最終希望幾點上床<input type="time" name="targetBedtime" required value="${esc(s.targetBedtime)}"><span class="field-hint">這是長期方向，不是今晚必須達成的時間。</span></label><label class="field">通常需要幾點起床<input type="time" name="wakeTime" required value="${esc(s.wakeTime)}"></label></div><div class="form-actions"><button class="button" type="submit">儲存</button></div></form></section>`;
}
function themeSection() {
  const preference = document.documentElement.dataset.themePreference || 'auto';
  const options = [['dark','黑'],['light','白'],['auto','自動']];
  return `<section class="panel"><h2 id="theme-heading">主題</h2>
    <div class="choice-row theme-options" role="radiogroup" aria-labelledby="theme-heading" aria-describedby="theme-auto-hint">
      ${options.map(([value,label]) => `<label class="choice-pill"><input type="radio" name="theme-preference" value="${value}"${preference===value?' checked':''}><span>${label}</span></label>`).join('')}
    </div>
    <p class="field-hint" id="theme-auto-hint">自動依裝置時間切換，07:00 用白色主題，19:00 用黑色主題。</p>
  </section>`;
}
function settingsHTML() {
  return `${heading('偏好設定')}<div class="settings-stack">${themeSection()}${planSection()}${companion.settings()}${onboarding.settingsHTML()}</div>`;
}
function userHTML() {
  const u=account.user;
  return `${heading('使用者')}<section class="panel"><div class="user-identity"><strong>${esc(u.displayName)}</strong><small>@${esc(u.username)}</small></div><div class="form-actions"><button class="button secondary" type="button" id="logout-account">登出</button></div></section>${me.html()}`;
}
function render() {
  const page = view();
  if(page!=='logs')state.logSaved=null;
  // The group's room and shop look like my own, so they share the same page styles and navigation highlight.
  const styled={personal:'pet',group:'pet',groupshop:'shop'}[page]||page,navPage={personal:'pet',shop:'pet',group:'pet',groupshop:'pet',collection:'pet',diary:'pet',winddown:'pet',year:'reports',trends:'reports',experiments:'reports',personality:'reports',scene:'assistant',forecast:'assistant',links:'assistant'}[page]||page;
  document.body.dataset.page = styled;
  const accountButton=$('#account-button');
  if(accountButton){if(page==='user')accountButton.setAttribute('aria-current','page');else accountButton.removeAttribute('aria-current');}
  const backButton=$('#back-button');
  // The tabs themselves have nothing to go back to; the pages inside them (shop, group room, user page, questionnaire) do.
  if(backButton)backButton.hidden=['pet','logs','reports','social','settings','factors'].includes(page);
  $$('.nav-link').forEach(a => { a.classList.toggle('active',a.dataset.nav===navPage); if(a.dataset.nav===navPage) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
  const html = ({ pet:extras.petHTML, personal:()=>extras.petHTML('personal'), shop:()=>extras.shopHTML('me'), group:()=>extras.petHTML('group'), groupshop:()=>extras.shopHTML('group'), reports:()=>insights.html('reports',extras.reportsHTML()),
    experiments:()=>insights.html(page,`<div id="sleep-experiment">${experiment.reportHTML()}</div>`),
    trends:()=>insights.html(page),year:()=>insights.html(page),personality:()=>insights.html(page),
    assistant:()=>coach.html(page),scene:()=>coach.html(page),forecast:()=>coach.html(page),links:()=>coach.html(page),
    winddown:companion.winddown,collection:companion.collection,diary:companion.diary,demo:showcase.html,logs:logsHTML, settings:settingsHTML, social:social.html, user:userHTML, onboarding:onboarding.html, factors:factorSurvey.html })[page]();
  const pageHTML=page==='pet'?onboarding.promptHTML()+html:html;
  $('#main').innerHTML = pageHTML;
  bind(page);
  extras.bind(page);
  social.bind();
  onboarding.bind(page);
  factorSurvey.bind(page);
  experiment.bind(page);
  companion.bind(extras.refreshCare);coach.bind(page);insights.bind(page);showcase.bind();
  companion.tick();
}

function listen(selector, type, fn) { $(selector)?.addEventListener(type,fn); }
async function updatePlan({force=false,replaceScene=false}={}) {
  if(state.preview)return;
  const date=nightDate(),key=planInputKey(state.settings,state.records,date,state.onboarding),run=++state.planRun;
  const previous=state.aiPlan?.plan?.points?.[0]?.date===date?state.aiPlan.plan:state.targets[date]?{...targetPlan(state.targets[date],date,state.targets[date].wakeTime||state.settings.wakeTime),locked:false}:null;
  state.lastPlanDate=date;state.planError='';state.planBusy=false;
  if(lockedTarget(state.targets[date],date)) {
    state.plan={...(previous||targetPlan(state.targets[date],date,state.settings.wakeTime)),locked:true};return;
  }
  if(!replaceScene&&state.targets[date]?.source==='scene'){
    state.plan={...targetPlan(state.targets[date],date,state.targets[date].wakeTime||state.settings.wakeTime),locked:false};return;
  }
  const cached=cachedPlan(state.aiPlan,key,date);
  if(cached&&!force){state.plan=cached;extras.rememberTarget();return;}
  if(!state.health?.configured){
    if(previous&&(!force||state.targets[date]?.source==='scene')){state.plan=previous;return;}
    const usual=state.settings.currentBedtime||state.settings.targetBedtime;
    const base=nightMinute(usual),goal=nightMinute(state.settings.targetBedtime);
    const bedtime=formatClock(Math.max(1080,Math.min(1800,base,Math.max(goal,base-10))));
    const point={date,bedtime,source:'legacy',reason:'本機先按作息設定試排。想配合明天的課表，可以到情境安排調整。'};
    state.targets=snapshotTargets(state.targets,[point]);
    if(state.targets[date]){
      state.plan={...targetPlan(state.targets[date],date,state.settings.wakeTime),locked:false};
      persist();
    }else state.plan={message:'今晚試排的時間已過，可以到情境安排選擇仍可用的時段。'};
    return;
  }
  state.plan=previous;state.planBusy=true;
  try {
    const result=await api('/api/plan',{...state.settings,records:state.records,asOf:date,targets:state.targets,onboarding:state.onboarding?.status==='completed'?state.onboarding:null});
    if(run!==state.planRun)return;
    if(lockedTarget(state.targets[date],date)) {
      state.plan={...(previous||targetPlan(state.targets[date],date,state.settings.wakeTime)),locked:true};return;
    }
    if((result.blocked||result.needsBaseline)&&previous){state.plan=previous;state.planError=result.message;return;}
    state.plan=result;
    if(isAiPlanSource(result.source)){state.aiPlan={key,plan:result};extras.rememberTarget();persist();}
  } catch(e) {if(run===state.planRun){state.plan=previous;state.planError=e.message;}}
  finally {if(run===state.planRun)state.planBusy=false;}
}
async function confirmAction(title,description,confirmLabel='確定清除',cancelLabel='先保留') {
  const dialog=$('#confirm-dialog'); $('#dialog-title').textContent=title; $('#dialog-description').textContent=description;
  $('button[value=confirm]',dialog).textContent=confirmLabel; $('button[value=cancel]',dialog).textContent=cancelLabel;
  dialog.returnValue=''; dialog.showModal();
  return await new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue==='confirm'),{once:true}));
}
function bind(page) {
  if(page==='user') {
    listen('#logout-account','click',()=>profileSync.logout($('#logout-account')));
    me.bind();
  }
  if(page==='logs') {
    bindTonight();bindDetails();
    listen('#record-date','change',e=>{state.selectedDate=e.target.value;render();});
    // One tap fills the bedtime that was planned for last night.
    listen('#fill-target','click',e=>{$('input[name=bedAt]').value=e.currentTarget.dataset.target;});
    // Quality buttons are radios; tapping the chosen one again clears it.
    const faces=$$('input[name=sleepQuality]');
    faces.forEach(radio=>{
      radio.dataset.was=radio.checked?'1':'';
      radio.addEventListener('click',()=>{
        if(radio.dataset.was==='1'){radio.checked=false;radio.dataset.was='';}
        else{faces.forEach(other=>other.dataset.was='');radio.dataset.was='1';}
      });
    });
    listen('#toggle-records','click',()=>{state.showAllRecords=!state.showAllRecords;render();});
    listen('#dismiss-saved','click',()=>{state.logSaved=null;render();});
    listen('#record-form','submit',async e=>{
      e.preventDefault(); const button=$('button[type=submit]',e.target);button.disabled=true;
      try {
        const form=cleanDetails(Object.fromEntries(new FormData(e.target)));
        if(form.sleepQuality==null)form.sleepQuality='';
        // Older days may hold fields the form no longer shows; keep them instead of erasing them.
        const row={...(state.records.find(r=>r.date===form.date)||{}),...form};
        if(row.date>localDate())throw new Error('未來的實際紀錄請等當天再填寫。');
        if(!['bedAt','sleepQuality'].some(k=>form[k]!==''&&form[k]!=null))throw new Error('至少填寫上床時間或睡眠品質其中一項。');
        const rows=[...state.records.filter(r=>r.date!==row.date),row].sort((a,b)=>a.date.localeCompare(b.date));
        if(rows.length>60){
          if(rows[0].date===row.date)throw new Error('這天已超出最近 60 筆可編輯的範圍。');
          const past=rows.shift();
          state.harbor.archive=[...state.harbor.archive,archiveRow(past,state.targets)].slice(-730);
        }
        state.records=cleanRecords(rows);const saved_row=state.records.find(r=>r.date===row.date),reward=extras.awardRecord(saved_row);
        // The pet answers only today's morning report (last night), never back-filled days.
        let petLine='';
        if(row.date===localDate()){
          let kind=dailyKind(state.records,state.targets,row.date);
          // Three late nights in seven days open one follow-up round, unless one is waiting or cooling down.
          if(kind==='reminder'&&surveyDue(state.factorSurveys,state.records,state.targets,row.date))state.factorSurveys=openSurvey(state.factorSurveys,state.records,state.targets,row.date);
          if(kind==='reminder'&&pendingSurvey(state.factorSurveys)?.triggeredOn===row.date)kind='survey';
          const pet=state.economy.pet||social.group()?.economy.pet;
          if(pet){
            state.petFeedback=nextFeedback(state.petFeedback,row.date,kind);
            if(state.petFeedback?.date===row.date)petLine=`${pet.name}：「${lineText(state.petFeedback.id)}」`;
          }
        }
        if(!persist())throw new Error('這筆紀錄尚未保存，請再試一次。');
        const a=assessNight(saved_row,state.targets);
        const coinNote=reward||(a.status==='on-time'?(state.economy.pet?'這晚的金幣先前已經入帳。':'這晚有依約上床。'):a.status==='late'?'這晚比目標晚超過 15 分鐘，明天再試試。':saved_row.bedAt?`這晚的上床紀錄：${a.label}`:'');
        const note={date:row.date,reward:coinNote,petLine,planNote:'正在更新今晚的作息目標…'};
        state.logSaved=note;render();
        if(row.date===localDate())coach.autoDaily();
        window.scrollTo({top:0});
        const planning=updatePlan();refreshTonight();await planning;refreshTonight();
        note.planNote=state.planError?`今晚的 AI 作息目標暫時無法更新：${state.planError}`:state.preview?'回報已保留在本次預演。':state.plan?.points?.length?'今晚的約定已準備好。':'可以到情境安排選擇今晚的約定。';
        const planLine=$('#saved-plan-note');if(state.logSaved===note&&planLine)planLine.textContent=note.planNote;
      } catch(err) { const hint=$('#record-message');if(hint)hint.textContent=err.message;else toast(err.message);button.disabled=false; }
    });
    $$('[data-edit]').forEach(el=>el.addEventListener('click',()=>{state.selectedDate=el.dataset.edit;render();$('#record-form').scrollIntoView({block:'center'});$('#record-date').focus({preventScroll:true});}));
    $$('[data-delete]').forEach(el=>el.addEventListener('click',async()=>{
      if(!await confirmAction('刪除這天的紀錄？','這筆生活紀錄會從目前帳號移除並同步到其他裝置。'))return;
      state.records=state.records.filter(r=>r.date!==el.dataset.delete);persist();await updatePlan().catch(()=>{});render();toast('已刪除這天的紀錄。');
    }));
  }
  if(page==='settings') {
    listen('#plan-form','submit',e=>{
      e.preventDefault();
      state.settings={...state.settings,...Object.fromEntries(new FormData(e.target))};
      persist();toast('作息時間已儲存。');
      // Tonight's goal (shown on the log page) is worked out in the background.
      updatePlan({force:true}).then(refreshTonight).catch(()=>{});
    });
  }
}

// How many steps into the app this page is, so "back" can never take someone out of the app.
let stepIndex=Number.isInteger(history.state?.appStep)?history.state.appStep:0;
if(!Number.isInteger(history.state?.appStep))history.replaceState({appStep:0},'');
function trackStep() {
  if(Number.isInteger(history.state?.appStep)){stepIndex=history.state.appStep;return;}
  stepIndex+=1;history.replaceState({appStep:stepIndex},'');
}
$('#back-button').addEventListener('click',()=>{if(stepIndex>0)history.back();else location.hash='#pet';});
const socialPages=['pet','personal','group','groupshop','social'];
window.addEventListener('hashchange',()=>{trackStep();render();if(socialPages.includes(view()))social.refresh({quiet:view()!=='social'});if(view()==='user')me.refresh();window.scrollTo({top:0});});
window.addEventListener('online',()=>social.refresh({quiet:true}));
setInterval(companion.tick,12000);
document.addEventListener('visibilitychange',companion.tick);
setInterval(()=>{if(!state.preview&&state.lastPlanDate!==nightDate()){updatePlan().then(refreshTonight).catch(()=>{});}},30000);
for(const [date,t] of Object.entries(state.targets))if(date>nightDate()&&!isAiPlanSource(t.source))delete state.targets[date];
persist();
if(onboarding.shouldStart())location.hash='onboarding';
coach.autoDaily();
render();
social.refresh({quiet:view()!=='social'});
if(view()==='user')me.refresh();
let socialTick=0;
// Keep the companion rooms and friends page current, and the invitation dot current on other pages.
setInterval(()=>{if(document.visibilityState!=='visible')return;socialTick++;if(socialPages.includes(view())||socialTick%3===0)social.refresh({quiet:true});},30000);
{
  $('#connection-label').textContent=state.health?(state.health.configured?'AI 金鑰已設定':'AI 尚未設定'):'後端未連線';
  $('#status-dot').classList.toggle('connected',Boolean(state.health?.configured));
}
// Let the user keep editing or decorating while the planner prepares the first goal.
api('/api/knowledge').then(result=>{state.knowledge=result.sources;refreshTonight();}).catch(()=>{});
updatePlan().then(refreshTonight).catch(()=>{});
