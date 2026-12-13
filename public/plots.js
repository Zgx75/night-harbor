import {formatClock} from './progress.js';

export function tracePlot(points,first='原定上床',second='實際上床'){
  const values=points.flatMap(p=>[p.a,p.b]).filter(Number.isFinite);
  if(!values.length)return '<p class="notice">先記下一晚的上床時間，就能看到趨勢。</p>';
  const lo=Math.floor((Math.min(...values)-10)/30)*30,hi=Math.ceil((Math.max(...values)+10)/30)*30;
  const width=Math.max(460,points.length*30+68),height=212;
  const x=i=>60+i*(width-84)/Math.max(1,points.length-1),y=v=>20+(v-lo)*151/(hi-lo);
  const grid=Array.from({length:5},(_,i)=>{
    const m=lo+(hi-lo)*i/4;
    return `<path d="M50 ${y(m)}H${width-10}" stroke="var(--line)"/><text x="3" y="${y(m)+4}">${formatClock(m)}</text>`;
  }).join('');
  function line(key,col,label){
    return points.map((p,i)=>{
      const m=p[key],last=points[i-1]?.[key];
      if(!Number.isFinite(m))return '';
      return `${Number.isFinite(last)?`<line x1="${x(i-1)}" y1="${y(last)}" x2="${x(i)}" y2="${y(m)}" stroke="${col}" stroke-width="2.4" ${key==='a'?'stroke-dasharray="5 4"':''}/>`:''}<circle cx="${x(i)}" cy="${y(m)}" r="${key==='a'?4.5:3}" fill="${col}"><title>${p.date} ${label} ${formatClock(m)}</title></circle>`;
    }).join('');
  }
  return `<div class="plot-key"><span>┄ ${first}</span><span>━ ${second}</span></div>
    <div class="plot-scroll" tabindex="0"><svg role="img" aria-label="${first}和${second}，上方為較早的時刻" viewBox="0 0 ${width} ${height}" width="${width}">
      ${grid}${line('a','var(--gold)',first)}${line('b','var(--lilac)',second)}
      ${points.map((p,i)=>i%Math.ceil(points.length/9)&&i!==points.length-1?'':`<text x="${x(i)}" y="198" text-anchor="middle">${p.label}</text>`).join('')}
    </svg></div><details><summary>查看逐晚數字</summary><div class="table-wrap"><table><thead><tr><th>日期</th><th>${first}</th><th>${second}</th></tr></thead><tbody>${points.map(p=>`<tr><td>${p.date}</td><td>${formatClock(p.a)}</td><td>${formatClock(p.b)}</td></tr>`).join('')}</tbody></table></div></details>`;
}
export function radar(axes){
  const xy=(i,r)=>[180+Math.sin(i*Math.PI*2/axes.length)*r,141-Math.cos(i*Math.PI*2/axes.length)*r];
  const poly=r=>axes.map((a,i)=>xy(i,r).join(',')).join(' ');
  const valid=axes.flatMap(([,v],i)=>v==null?[]:[xy(i,v).join(',')]);
  return `<svg viewBox="0 0 360 280" class="tide-radar" role="img" aria-label="${axes.map(([k,v])=>k+(v??'資料不足')).join('，')}">
    <g fill="none" stroke="var(--line)">${[20,40,60,80,100].map(r=>`<polygon points="${poly(r)}"/>`).join('')}
    ${axes.map((_,i)=>`<path d="M180 141L${xy(i,100).join(' ')}"/>`).join('')}</g>
    ${valid.length>=3?`<polygon points="${valid.join(' ')}" fill="var(--lilac)" fill-opacity=".23" stroke="var(--lilac)" stroke-width="2"/>`:''}
    ${axes.map(([name,val],i)=>{
      const [x,y]=xy(i,131),[cx,cy]=xy(i,val);
      return `${val==null?'':`<circle cx="${cx}" cy="${cy}" r="4" fill="var(--gold)"/>`}<text x="${x}" y="${y+4}" text-anchor="middle">${name}<tspan x="${x}" dy="16">${val??'—'}</tspan></text>`;
    }).join('')}</svg>`;
}
