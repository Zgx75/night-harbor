import {portrait} from './portraits.js';
import {ISLAND_STAGES,ISLAND_POINTS,GIFTS,STICKERS,TYPES,personality} from './harbor.js';
import {PETS,FURNITURE,itemSpot,balance,addDays} from './progress.js';
import {scenery,islandArt} from './scenery.js';

export function islandHTML(group,preview){
  if(!group?.island)return '';
  const i=preview?.island||group.island;
  const stages=ISLAND_STAGES;
  const next=ISLAND_POINTS[i.stage+1];
  return `<section class="panel harbor-island"><div>${islandArt(i.stage)}
      ${preview?.island?`<div class="island-steps" role="group" aria-label="預覽成長階段">${stages.map((name,n)=>`<button data-island="${n}" aria-pressed="${n===i.stage}">${name}</button>`).join('')}</div>`:''}
    </div><div>
    <h2>共養島嶼 · ${stages[i.stage]}</h2><p>全隊累積 ${i.nights} 晚準時，餵食 ${i.care} 次。</p>
    <progress aria-label="島嶼成長" value="${Math.min(i.points,10)}" max="10"></progress>
    <p>${next?'再 '+(next-i.points)+' 點就能看到'+stages[i.stage+1]+'。':'你們的帆船已經進港！'}</p>
    <details class="island-goals"><summary>共養任務 · ${i.points} 點</summary>
      <ol>${stages.slice(1).map((name,n)=>`<li>${i.points>=ISLAND_POINTS[n+1]?'✓':'○'} ${ISLAND_POINTS[n+1]} 點　${name}${n===2?' ＋ 共養島盆景':''}</li>`).join('')}</ol></details>
    <p class="notice">小組成員每次準時上床加 1 點，餵食也加 1 點，餵食最多 3 點。${i.unlocked?'共養倉庫已解鎖「共養島盆景」。':'到 5 點解鎖共養島盆景。'}</p>
    ${i.unlocked?'<a href="#groupshop" class="text-button">到共養商店查看盆景</a>':'<a href="#social" class="text-button">邀請好友一起共養</a>'}</div></section>`;
}

export function createFriendHub({state,esc,localDate,user,deliverGift,confirmAction,ui,post,action,render}){
  let tab='friends',selected='',draft=null;
  const byId=id=>ui.data?.friends.find(p=>p.id===id);
  const tabButton=(value,name)=>`<button type="button" data-hub="${value}" aria-pressed="${tab===value}">${name}</button>`;
  const op=(type,label,attrs='',disabled=false)=>`<button type="button" class="button secondary small" data-friend-action="${type}" ${attrs} ${disabled?'disabled':''}>${label}</button>`;
  function wall(d){
    const mine=d.wall.find(w=>w.userId===user.id&&w.day===localDate());
    return `<section class="panel"><h2>打卡牆</h2><p>只有好友和共養小組看得到。分享一段短句，起床時間與評分會保留在你的紀錄裡。</p>
      <form id="wall-form"><label class="field">${mine?'更新今天的打卡':'今天想記下什麼？'}<textarea maxlength="140" name="note" required placeholder="今天有準時收工！">${esc(draft??mine?.note??'')}</textarea></label>
      <div class="form-actions"><a class="text-button" href="#logs">先做早晨回報</a><button class="button small">${mine?'更新打卡':'發布打卡'}</button></div></form></section>
      <section class="panel mail-list">${d.wall.map(w=>`<article><div><strong>${esc(w.displayName)}</strong> <small>${w.day}</small><p>${esc(w.note||'完成今天的回報')}</p></div><div class="row-actions">
      ${op('heart',(w.encouraged?'♥ ':'♡ ')+w.encouragements,`data-post="${w.id}" aria-pressed="${w.encouraged}"`)}
      ${w.userId===user.id?op('delete','刪除',`data-post="${w.id}"`):''}</div></article>`).join('')||'<p>還沒有人打卡，來寫第一則吧。</p>'}</section>`;
  }
  function visit(p){
    const {room,type,sent}=p.harbor,me=personality(state,localDate()).id;
    const pet=PETS.find(v=>v.id===room?.pet.id);
    const roomHTML=room?`<div class="guest-room" role="img" aria-label="${esc(p.displayName)}的房間，${esc(room.pet.name)}與 ${room.placed.length} 件家具">
        ${scenery(room.scene)}${FURNITURE.filter(f=>room.placed.includes(f.id)).map(f=>{
          const pos=itemSpot(f,room.layout);
          return `<span data-guest-item="${f.size}" data-x="${pos.x}" data-y="${pos.y}" title="${f.name}">${f.emoji}</span>`;
        }).join('')}<b>${pet?.emoji||'🐾'}<i>${room.crest}</i></b></div>
        <p>${esc(room.pet.name)} · Lv.${room.level}　${room.placed.length} 件家具</p>`:'<p>這位好友還沒有開放房間。</p>';
    const card=id=>id?`<div>${portrait(id)}<strong>${TYPES[id][1]}</strong></div>`:'<div>尚無人格卡</div>';
    const comparison=type?`<div class="pair-cards">${card(me)}<small>和</small>${card(type)}</div>
      <p>${me===type?'你們屬於同一型，試試看互相提醒收工。':me?'你們各有自己的節奏。約定一聲晚安，照各自的時間上床。':'到分析頁看看自己的睡眠人格。'}</p>`:'<p>好友還沒有分享睡眠人格。</p>';
    return `<section class="panel"><div class="section-heading"><h2>拜訪 ${esc(p.displayName)}</h2>${op('close','回好友清單')}</div>${roomHTML}
      <h3>我和 ${esc(p.displayName)} 的睡眠人格</h3>${comparison}<a class="text-button" href="#settings">設定我的分享範圍</a></section>
      <section class="panel"><h2>送一聲晚安</h2><div class="row-actions">${Object.entries(STICKERS).map(([key,label])=>op('sticker',label,`data-item="${key}"`,sent.includes('sticker'))).join('')}</div>
      <p class="notice">${sent.includes('sticker')?'今天已經送過晚安了。':'每位好友每天可收到你的一張貼圖。'}</p>
      <h3>送件小禮物</h3><p>${state.health?.demoMode?'示範模式不扣金幣。':'可用 '+balance(state.economy)+' 枚金幣。'}好友可以在信箱裡收藏。</p>
      <div class="row-actions">${Object.entries(GIFTS).map(([key,[emoji,label,cost]])=>op('gift',`${emoji} ${label} · ${cost} 🪙`,`data-item="${key}"`,sent.includes('gift'))).join('')}</div>
      <p class="notice">${sent.includes('gift')?'禮物已送達，明天再送吧。':'每位好友每天限一件。'}</p></section>`;
  }
  function challenges(d){
    let friends=d.friends;
    if(state.preview?.duo){
      const c={start:addDays(localDate(),-7),end:addDays(localDate(),-1),phase:'finished',mine:6,theirs:5};
      friends=[{displayName:'米卡（示範）',harbor:{challenge:c}}];
    }
    const rows=friends.map(f=>{
      const c=f.harbor.challenge;
      const btn=(key,name)=>op('duo',name,`data-peer="${f.id}" data-answer="${key}"`);
      const scores=c?.start?`<p>${c.start} 至 ${c.end}（起床日）</p>
        <p>我 ${c.mine} 晚　對方 ${c.theirs} 晚</p><progress max="14" value="${c.mine+c.theirs}" aria-label="兩人達標晚數"></progress>
        <p>${Math.min(c.mine,c.theirs)>=5?'🏆 兩人都達標了！':c.phase==='finished'?'本輪結束，謝謝彼此的陪伴。':'挑戰中，明早記得回報。'}</p>`:'';
      const options=state.preview?.duo?'':c?.phase==='pending'?(c.incoming?btn('accept','接受挑戰')+btn('decline','婉拒'):btn('cancel','收回邀約')):c?.phase==='active'?'':btn('invite',c?'再約一次':'邀請挑戰');
      return `<article><div><strong>${esc(f.displayName)}</strong>${scores}${c?.phase==='pending'?`<p>${c.incoming?'邀請你一起挑戰':'等對方回覆'} · ${c.expires} 前有效</p>`:''}</div><div class="row-actions">${options}</div></article>`;
    });
    return `<section class="panel mail-list"><h2>雙人七晚挑戰</h2><p>接受後從當晚開始。七晚裡兩人各有五晚按自己的目標上床就完成。只互相顯示累計達標晚數。</p>${rows.join('')||'<p>加一位好友就能邀約。</p>'}</section>`;
  }
  function inbox({harbor:{mail,gifts}}){
    return `<section class="panel"><h2>禮物收藏 · ${gifts.length} / ${Object.keys(GIFTS).length}</h2><div class="tide-grid">${Object.entries(GIFTS).map(([id,[icon,name]])=>{
      const n=gifts.find(r=>r.item===id)?.amount;
      return `<div class="collectible" data-locked="${!n}"><b>${icon}</b>${name}<small>${n?'已收到 '+n+' 件':'待收藏'}</small></div>`;
    }).join('')}</div></section><section class="panel mail-list"><h2>最近的往來</h2>
    ${mail.map(m=>`<article><div><small>${m.out?'送給':'來自'} ${esc(m.who)} · ${m.day}</small><p>${m.kind==='gift'?GIFTS[m.item].slice(0,2).join(' '):STICKERS[m.item]}</p></div>${m.out&&m.cost?'−'+m.cost+' 🪙':''}</article>`).join('')||'<p>前往好友房間，送出第一聲晚安。</p>'}</section>`;
  }
  function html(d,regular,requests){
    const invitations=d.requests.filter(r=>r.direction==='incoming').length+d.groupInvites.length;
    if(state.preview?.focus==='duo'){tab='duo';selected='';state.preview.focus='';}
    const peer=byId(selected);
    const n=d.friends.filter(p=>p.harbor.challenge?.incoming).length;
    const content=tab==='invite'?requests:tab==='wall'?wall(d):tab==='mail'?inbox(d):tab==='duo'?challenges(d):peer?visit(peer):regular;
    return `<div class="tide-tabs">${tabButton('friends','好友')}${tabButton('invite','加好友'+(invitations?' ('+invitations+')':''))}${tabButton('wall','打卡牆')}${tabButton('duo','挑戰'+(n?' ('+n+')':''))}${tabButton('mail','信箱')}</div>${state.preview?'<p class="notice preview-note">預演期間可以參觀房間、比較人格。退出預演後就能和示範好友互動。</p>':''}${content}`;
  }
  function bind(){
    const all=sel=>document.querySelectorAll('#social-page '+sel);
    const go=()=>{render();window.scrollTo({top:0});};
    all('[data-hub]').forEach(el=>el.onclick=()=>{tab=el.dataset.hub;selected='';ui.dirty=false;go();});
    all('[data-guest-item]').forEach(el=>{
      el.style.left=Number(el.dataset.x)*100+'%';el.style.top=Number(el.dataset.y)*100+'%';
      el.style.fontSize=`clamp(18px,${el.dataset.guestItem/11}vw,${el.dataset.guestItem/1.6}px)`;
    });
    const form=document.querySelector('#wall-form');
    if(form){
      form.oninput=()=>{draft=form.elements.note.value;};
      form.onsubmit=e=>{
        e.preventDefault();ui.dirty=false;
        action(async()=>{const res=await post('checkins',{note:form.elements.note.value});draft=null;return res;},'今天的打卡已發布。');
      };
    }
    all('[data-friend-action]').forEach(el=>el.onclick=async()=>{
      const {friendAction:key,post:id,peer:userId,answer,item}=el.dataset;
      if(key==='visit'||key==='close'){selected=userId||'';go();return;}
      if(key==='delete'&&!await confirmAction('刪除打卡？','這則打卡和收到的愛心都會移除。','刪除'))return;
      if(key==='heart'||key==='delete')return action(()=>post('checkins/'+(key==='heart'?'encourage':'delete'),{id,active:el.getAttribute('aria-pressed')!=='true'}));
      if(key==='duo')return action(()=>post('duo',{userId,action:answer}),'挑戰已更新。');
      const p=byId(selected);
      if(!p)return;
      if(key==='gift'){
        const [,name,cost]=GIFTS[item];
        if(!await confirmAction('送給 '+p.displayName+'？',name+(state.health?.demoMode?'，示範模式不扣金幣。':'，花費 '+cost+' 枚金幣。'),'送出','先不要'))return;
        return action(()=>deliverGift(revision=>post('gift',{userId:p.id,item,revision})),'禮物已送達。');
      }
      action(()=>post('sticker',{userId:p.id,item}),'晚安貼圖已送達。');
    });
  }
  return {html,bind};
}
