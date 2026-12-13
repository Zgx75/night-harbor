export function detailsHTML(row,esc){
  const time=(key,title)=>`<label class="field">${title}<input type="time" name="${key}" value="${esc(row[key]||'')}"></label>`;
  const number=(key,title,max)=>`<label class="field">${title}<input type="number" inputmode="numeric" min="0" max="${max}" name="${key}" value="${esc(row[key]??'')}"></label>`;
  const select=(key,title,options)=>`<label class="field">${title}<select name="${key}"><option value="">尚未填寫</option>${options.map(([value,label])=>`<option value="${value}" ${String(row[key])===value?'selected':''}>${label}</option>`).join('')}</select></label>`;
  const scale=[1,2,3,4,5].map(n=>[String(n),n+' 分']);
  const check=(key,title,field)=>`<label class="check-row"><input type="checkbox" name="${key}" data-clear-time="${field}" ${row[key]?'checked':''}>${title}</label>`;
  return `<details class="log-more"><summary>補充生活因素（選填）</summary>
    <h3>前晚到這天早上</h3><div class="form-grid">
    ${time('sleepAt','大約睡著的時間')}${time('wakeAt','實際起床時間')}
    ${number('screenMinutes','睡前一小時使用螢幕幾分鐘',60)}${select('mood','睡前緊繃度（5 分最緊繃）',scale)}
    ${select('study','昨晚有趕課業嗎？',[['true','有'],['false','沒有']])}
    ${select('insomnia','難入睡或夜醒',[['yes','有'],['no','沒有']])}</div>
    <h3>所選日期的白天</h3><p class="notice">這些活動會和下一天早上的睡眠回報一起比較，沒填會留白。</p>
    <div class="form-grid"><div>${time('caffeineAt','最後一杯含咖啡因的時間')}${check('noCaffeine','沒有喝','caffeineAt')}</div>
    <div>${time('exerciseAt','運動結束時間')}${check('noExercise','沒有運動','exerciseAt')}</div>
    ${select('exerciseIntensity','運動強度',[['light','輕度'],['moderate','中等'],['vigorous','較高']])}
    ${number('napMinutes','午睡分鐘（沒睡填 0）',180)}${select('fatigue','白天疲勞度（5 分最累）',scale)}</div>
    <a href="#links" class="text-button">查看已儲存的生活因素分析</a></details>`;
}
export function bindDetails(){
  document.querySelectorAll('[data-clear-time]').forEach(c=>{
    const time=c.form.elements.namedItem(c.dataset.clearTime);
    c.onchange=()=>{if(c.checked)time.value='';};
    time.oninput=()=>{if(time.value)c.checked=false;};
  });
}
export function cleanDetails(form){
  form.noCaffeine=form.noCaffeine==='on';form.noExercise=form.noExercise==='on';
  if(form.noExercise)form.exerciseIntensity='';
  form.study=form.study===''?null:form.study==='true';
  return form;
}
