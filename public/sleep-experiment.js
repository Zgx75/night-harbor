import { addDays,formatClock } from './progress.js';
import { weeklySummary } from './responses.js';

export const EXPERIMENT_DAYS = 7;
const dateOK = date => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
  && new Date(date).toJSON()?.slice(0, 10) === date;
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const validText = (value, max) => typeof value === 'string' && value.trim() && value.length <= max;

// The action starts tonight. Check-in dates match the sleep log's following morning.
export function experimentDates(startedOn) {
  return Array.from({ length: EXPERIMENT_DAYS }, (_, i) => addDays(startedOn, i + 1));
}

export function cleanSleepExperiment(value, today) {
  if (value == null) return null;
  const invalid = () => { throw new Error('睡眠小實驗資料格式有誤。'); };
  if (!object(value) || !dateOK(value.startedOn) || value.startedOn > today
    || !validText(value.title, 100) || !validText(value.detail, 800) || !object(value.checkins)) invalid();
  const dates = experimentDates(value.startedOn);
  const entries = Object.entries(value.checkins);
  if (entries.some(([date, answer]) => !dates.includes(date) || date > today || typeof answer !== 'boolean')) invalid();
  return { startedOn: value.startedOn, title: value.title.trim(), detail: value.detail.trim(), checkins: Object.fromEntries(entries) };
}

export function experimentSummary(experiment, records, targets, today) {
  const dates = experimentDates(experiment.startedOn), end = dates.at(-1);
  const elapsed = dates.filter(date => date <= today);
  const attempted = elapsed.filter(date => experiment.checkins[date] === true).length;
  const skipped = elapsed.filter(date => experiment.checkins[date] === false).length;
  const finished = today >= end;
  return { dates, elapsed, end, attempted, skipped, missing: elapsed.length - attempted - skipped, finished,
    comparison: finished ? weeklySummary(records, targets, end) : null };
}

export function createSleepExperiment({ state, persist, esc, localDate, render:ctxRender }) {
  let picked='';
  const options = () => [state.weeklyRecap?.suggestion, state.monthlyRecap?.suggestion,
  { title:'睡前寫下明天第一件事',detail:'收工時留一張紙條，寫下明天最先要做的事。' },
  { title:'設定收工時間',detail:'今晚先排好功課的結束時間，時間到就把手邊的作業存檔。' },
    state.plan?.nextStep ? { title: '今晚的行動建議', detail: state.plan.nextStep } : null,
    { title: '睡前把手機放遠一點', detail: '上床前，把手機放到桌上或離床一段距離的充電處。' }].filter(x=>x&&!/兩週|二週|一個月|四週|下個月|14\s*天|28\s*天/.test(x.title+x.detail));
  const button = (answer, label, selected) => `<button class="button secondary small" type="button" data-experiment-answer="${answer}" aria-pressed="${selected}">${label}${selected ? ' ✓' : ''}</button>`;

  function reportHTML() {
    const experiment = state.sleepExperiment, today = localDate();
    const summary = experiment ? experimentSummary(experiment, state.records, state.targets, today) : null;
    const data = summary?.comparison;
    const shift = data?.changes.earlierBedtime;
    const minutes = Math.round(Math.abs(shift ?? 0));
    const change = shift == null ? '兩週各至少要有三筆上床紀錄，才能比較平均時間。'
      : minutes === 0 ? '平均上床時間和前七晚差不多。' : `平均上床時間比前七晚${shift > 0 ? '提早' : '延後'}約 ${minutes} 分鐘。`;
    let progress='';
    if(experiment){
      const dates=summary.dates;
      if(!dates.includes(picked)||picked>today)picked=summary.elapsed.at(-1)||'';
      const calendar=dates.map((d,i)=>{
        const answer=experiment.checkins[d];
        const label=answer===true?'有做到':answer===false?'沒做到':d>today?'未開始':'未填';
        return `<button type="button" data-exp-date="${d}" aria-pressed="${picked===d}" aria-label="第 ${i+1} 晚，${d}，${label}" ${d>today?'disabled':''}>
          <small>${d.slice(5).replace('-','/')}</small><i data-mark="${answer===true?'yes':answer===false?'no':''}">${answer===true?'✓':answer===false?'−':i+1}</i></button>`;
      }).join('');
      const selected=experiment.checkins[picked];
      const comparison=entry=>`<div><strong>${formatClock(entry.bedtime)}</strong><small>${entry.validDays} 晚上床紀錄</small>
        <p>平均品質 ${entry.quality==null?'—':entry.quality.toFixed(1)+' / 5'}（${entry.qualityCount} 筆）</p></div>`;
      progress=`<h3>${esc(experiment.title)}</h3><p>${esc(experiment.detail)}</p>
        <div class="seven-dots checkin-dates">${calendar}</div>
        <p>做到 ${summary.attempted} 晚 · 沒做到 ${summary.skipped} 晚 · 未回報 ${summary.missing} 晚</p>
        ${picked?`<div class="row-actions"><strong>${picked.slice(5).replace('-','/')} 早晨回報</strong>${button('yes','有做到',selected===true)}${button('no','沒做到',selected===false)}</div>`:'<p class="notice">今天晚上試一次，明早開始記錄。</p>'}
        ${data?`<div class="tide-numbers"><div>實驗前七晚${comparison(data.previous)}</div><div>實驗期間${comparison(data)}</div></div>
          <p>${change}</p><p class="notice">兩週的上床時間也可能受到其他因素影響。</p>`:
          '<p class="notice">可選上方日期補填。第七天早上會顯示實驗前後的比較。</p>'}`;
    }
    const choices = options();
    const start = !experiment || today >= summary.end ? `<form id="start-experiment"><label class="field">挑一件事試七晚<select name="experiment-choice">${choices.map((item, i) => `<option value="${i}">${esc(item.title)}</option>`).join('')}</select></label><div id="experiment-choice-detail"><p>${esc(choices[0].detail)}</p></div><label class="field">或自訂行動（選填）<input maxlength="90" name="custom" placeholder="例如，睡前半小時把手機放回書桌"></label><button class="button small" type="submit">從今晚開始${experiment ? '下一個實驗' : ''}</button>${experiment ? '<p class="notice">開始下一輪後，這一輪會存入歷史，無法再補填。</p>' : ''}</form>` : '';
    return `<section class="panel"><h2>七晚睡眠小實驗</h2>${progress}${start}<p id="experiment-message" class="notice" role="status"></p></section>`;
  }

  function checkinHTML() {
    const experiment = state.sleepExperiment;
    if (!experiment) return '';
    const today = localDate(), dates = experimentDates(experiment.startedOn);
    const date = state.selectedDate || today;
    if (!dates.includes(date) || date > today) return '';
    const answer = experiment.checkins[date];
    return `<section class="panel"><h2>實驗第 ${dates.indexOf(date) + 1} 晚</h2><p>${esc(experiment.title)}</p><div class="form-actions">${button('yes', '有做到', answer === true)}${button('no', '沒做到', answer === false)}</div><p id="experiment-message" class="notice" role="status"></p></section>`;
  }

  function save(next) {
    const previous = state.sleepExperiment;
    const history=state.harbor.experiments;
    if(previous&&previous.startedOn!==next.startedOn)state.harbor.experiments=[...history,previous].slice(-52);
    state.sleepExperiment = cleanSleepExperiment(next, localDate());
    if (persist()) return true;
    state.sleepExperiment = previous;
    state.harbor.experiments=history;
    return false;
  }

  function bind(page) {
    const $ = selector => document.querySelector(selector);
    const warn = () => { const message = $('#experiment-message'); if (message) message.textContent = '尚未保存，請稍後再試。'; };
    const slot = $('#sleep-experiment');
    if (!slot) return;
    if (page === 'experiments') {
      slot.querySelectorAll('[data-exp-date]').forEach(el=>el.onclick=()=>{
        picked=el.dataset.expDate;
        ctxRender();
        document.querySelector('[data-exp-date][aria-pressed=true]')?.focus({preventScroll:true});
      });
      slot.querySelectorAll('[data-experiment-answer]').forEach(el=>el.onclick=()=>{
        const experiment=state.sleepExperiment;
        if(!experiment||!experimentDates(experiment.startedOn).includes(picked)||picked>localDate())return;
        if(!save({...experiment,checkins:{...experiment.checkins,[picked]:el.dataset.experimentAnswer==='yes'}}))return warn();
        ctxRender();
        $('#experiment-message').textContent='已保存這晚的小實驗。';
      });
      const form = $('#start-experiment');
      const select = form?.elements.namedItem('experiment-choice');
      const choices = options();
      select?.addEventListener('change', () => { $('#experiment-choice-detail p').textContent = choices[Number(select.value)].detail; });
      form?.addEventListener('submit', event => {
        event.preventDefault();
        const custom=form.elements.namedItem('custom').value.trim();
        const choice = custom?{title:custom,detail:'每晚試一次，早上回報是否有做到。'}:choices[Number(select.value)];
        if (!choice || !save({ ...choice, startedOn: localDate(), checkins: {} })) { warn(); return; }
        picked='';ctxRender();
        $('#experiment-message').textContent = '已開始，明早可以回報第一晚。';
      });
    } else if (page === 'logs') {
      slot.querySelectorAll('[data-experiment-answer]').forEach(el => el.addEventListener('click', () => {
        const experiment = state.sleepExperiment, today = localDate(), date = state.selectedDate || today;
        const dates = experimentDates(experiment.startedOn);
        if (date > today || !dates.includes(date)) return;
        if (!save({ ...experiment, checkins: { ...experiment.checkins, [date]: el.dataset.experimentAnswer === 'yes' } })) { warn(); return; }
        slot.innerHTML = checkinHTML();
        bind(page);
        $(`[data-experiment-answer="${el.dataset.experimentAnswer}"]`)?.focus();
        $('#experiment-message').textContent = '已保存這晚的小實驗。';
      }));
    }
  }
  return { reportHTML, checkinHTML, bind,reset(){picked='';} };
}
