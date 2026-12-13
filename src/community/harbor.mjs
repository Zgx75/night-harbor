import {randomUUID} from 'node:crypto';
import {addDays,balance,level,normaliseEconomy} from '../../public/progress.js';
import {islandProgress,CHEST,GIFTS,STICKERS,chestInfo,crest,missions,personality} from '../../public/harbor.js';
import {rewardFacts,taipeiDate} from './rewards.mjs';
import {AppError} from '../ai/ai.mjs';

const deny=(message,status=400)=>{throw new AppError(status,'HARBOR',message);};
export function createHarborStore({db,now,profile,user,friendRow,unlimitedGroupCoins}){
  db.exec(`
    CREATE TABLE IF NOT EXISTS harbor_mail(
      id TEXT PRIMARY KEY, sender TEXT NOT NULL REFERENCES users(id), receiver TEXT NOT NULL REFERENCES users(id),
      kind TEXT NOT NULL, item TEXT NOT NULL, day TEXT NOT NULL, cost INTEGER NOT NULL, created INTEGER NOT NULL,
      UNIQUE(sender,receiver,day,kind));
    CREATE INDEX IF NOT EXISTS mail_inbox ON harbor_mail(receiver,created);
    CREATE TABLE IF NOT EXISTS harbor_duos(
      id TEXT PRIMARY KEY,sender TEXT NOT NULL REFERENCES users(id),receiver TEXT NOT NULL REFERENCES users(id),
      created TEXT NOT NULL,start TEXT,end TEXT,phase TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS harbor_islands(
      gid TEXT PRIMARY KEY REFERENCES pet_groups(id), care INTEGER NOT NULL DEFAULT 0);
  `);
  const date=()=>taipeiDate(now());
  const duo=(me,other)=>db.prepare(`SELECT * FROM harbor_duos WHERE
    ((sender=? AND receiver=?) OR (sender=? AND receiver=?)) AND phase IN ('pending','accepted')
    ORDER BY rowid DESC LIMIT 1`).get(me,other,other,me);
  const active=row=>row&&(row.phase==='pending'?addDays(row.created,6)>=date():row.end>=date());
  function buddy(me,other){
    const p=profile(other),h=p.harbor||{},e=normaliseEconomy(p.economy),pair=duo(me,other);
    const x={room:null,type:null,challenge:null};
    if(h.roomOpen&&e.pet)x.room={pet:e.pet,level:level(e),placed:e.placed,layout:Object.fromEntries(e.placed.map(id=>[id,e.layout[id]]).filter(([,v])=>v)),scene:h.scene,crest:crest(e,h.look)};
    if(h.cardOpen)x.type=personality(p,date()).id||null;
    if(pair&&pair.phase==='pending'&&active(pair))x.challenge={phase:'pending',incoming:pair.sender!==me,expires:addDays(pair.created,6)};
    if(pair?.phase==='accepted'){
      const count=uid=>rewardFacts(profile(uid),now()).filter(f=>f.date>=pair.start&&f.date<=pair.end&&f.onTime).length;
      x.challenge={phase:active(pair)?'active':'finished',start:pair.start,end:pair.end,mine:count(me),theirs:count(other)};
    }
    x.sent=db.prepare('SELECT kind FROM harbor_mail WHERE sender=? AND receiver=? AND day=?').all(me,other,date()).map(r=>r.kind);
    return x;
  }
  function inbox(uid){
    const mail=db.prepare(`SELECT sender,receiver,kind,item,day,cost,created FROM harbor_mail
      WHERE receiver=? OR sender=? ORDER BY created DESC LIMIT 60`).all(uid,uid)
      .map(m=>({out:m.sender===uid,who:user(m.sender===uid?m.receiver:m.sender).displayName,kind:m.kind,item:m.item,day:m.day,cost:m.cost}));
    const gifts=db.prepare("SELECT item,COUNT(*) AS amount FROM harbor_mail WHERE receiver=? AND kind='gift' GROUP BY item").all(uid);
    return {mail,gifts};
  }
  function mutate(uid,op,input){
    const other=input.userId;
    if(typeof other!=='string'||friendRow(uid,other)?.state!=='accepted')deny('請先成為好友。',403);
    if(op==='duo'){
      const row=duo(uid,other);
      if(input.action==='invite'){
        if(active(row))deny('已經有進行中的邀約。',409);
        db.prepare("INSERT INTO harbor_duos VALUES(?,?,?,?,NULL,NULL,'pending')").run(randomUUID(),uid,other,date());
      }else{
        if(!active(row)||row.phase!=='pending')deny('邀請已失效。',409);
        if(input.action==='cancel'&&row.sender===uid||input.action==='decline'&&row.receiver===uid)
          db.prepare("UPDATE harbor_duos SET phase='closed' WHERE id=?").run(row.id);
        else if(input.action==='accept'&&row.receiver===uid)
          db.prepare("UPDATE harbor_duos SET phase='accepted',start=?,end=? WHERE id=?").run(addDays(date(),1),addDays(date(),7),row.id);
        else deny('只有邀約對象可以回覆。',403);
      }
      return;
    }
    const gift=op==='gift',item=input.item;
    if(typeof item!=='string'||!Object.hasOwn(gift?GIFTS:STICKERS,item))deny('請重新挑選款式。');
    const cost=gift&&!unlimitedGroupCoins?GIFTS[item][2]:0;
    const id=randomUUID();
    if(db.prepare('SELECT 1 FROM harbor_mail WHERE sender=? AND receiver=? AND kind=? AND day=?').get(uid,other,op,date()))deny('今天已經送過了，明天再來。',409);
    let sync;
    if(cost){
      const p=profile(uid),e=normaliseEconomy(p.economy);
      if(balance(e)<cost)deny('金幣不足，先完成一些任務吧。');
      e.transactions.push({type:'gift',id,cost,at:new Date(now()).toISOString()});
      p.economy=e;
      if(!Number.isSafeInteger(input.revision)||!db.prepare('UPDATE profiles SET revision=revision+1,payload=?,updated_at=? WHERE user_id=? AND revision=?').run(JSON.stringify(p),now(),uid,input.revision).changes)deny('帳號已更新，請重新整理後再送禮。',409);
      sync={revision:input.revision+1,profile:p};
    }
    db.prepare('INSERT INTO harbor_mail VALUES(?,?,?,?,?,?,?,?)').run(id,uid,other,op,item,date(),cost,now());
    return sync;
  }
  function reconcile(uid,p,previous){
    const h=p.harbor,today=date(),e=p.economy;
    // Client snapshots cannot remove past gift charges or award themselves a box.
    e.transactions=e.transactions.filter(x=>x.type!=='gift');
    for(const g of db.prepare("SELECT id,cost,created FROM harbor_mail WHERE sender=? AND cost>0").all(uid))
      e.transactions.push({type:'gift',id:g.id,cost:g.cost,at:new Date(g.created).toISOString()});
    const grant=(key,type,amount,badge)=>db.prepare('INSERT OR IGNORE INTO personal_rewards VALUES(?,?,?,?,?,?,?)').run(uid,key,type,null,amount,JSON.stringify({badge}),now());
    for(const m of missions(p,today,now()))if(m.done&&h.claims.includes(today+':'+m.key))
      grant(`task:${today}:${m.key}`,'task',m.amount,m.name);
    const requested=h.boxes.includes(today);
    h.boxes=(previous.harbor?.boxes||[]).slice();
    if(requested&&chestInfo(p,today).ready){
      h.boxes.push(today);
      grant('chest:'+today,'chest',12,'七晚寶箱');
    }
    e.inventory=e.inventory.filter(id=>!CHEST.includes(id)&&id!=='isle');
    for(const id of CHEST.slice(0,h.boxes.length))e.inventory.push(id);
    e.placed=e.placed.filter(id=>e.inventory.includes(id));
  }
  function island(gid){
    const nights=Number(db.prepare("SELECT COUNT(*) AS n FROM group_rewards WHERE group_id=? AND event_key LIKE 'member:%' AND amount>=10").get(gid).n);
    const care=Number(db.prepare('SELECT care FROM harbor_islands WHERE gid=?').get(gid)?.care||0);
    return islandProgress(nights,care);
  }
  function recordCare(gid){
    db.prepare('INSERT INTO harbor_islands VALUES(?,1) ON CONFLICT(gid) DO UPDATE SET care=care+1').run(gid);
  }
  function remove(uid,other){
    db.prepare("UPDATE harbor_duos SET phase='closed' WHERE (sender=? AND receiver=?) OR (receiver=? AND sender=?)").run(uid,other,uid,other);
  }
  return {buddy,inbox,reconcile,mutate,island,recordCare,remove};
}
