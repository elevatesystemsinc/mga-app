/* ---------- the budget change log (budget-log-setup.sql, tests/test_budgetlog.py) ----------
   The owner, Dec 11, 2026: "a logging feature for budget changes. We need to see the changes and who made them."
   Nothing in the editors knows about it: when a save of a document LANDS (pushCloud in core.js), budgetDiff() compares the copy last saved
   with the copy just saved and every budget figure that differs becomes a row in the table `budget_log` — so a drawer, an import, an undo
   and anything built later are all caught, and a change merged in from another device is never put on this login (the comparison is
   against the server's copy, which already holds theirs). The database stamps who and when; the hub can add and read rows, never change
   or delete them. An admin link writes and reads through hub_key_budget_log / hub_key_budget_log_read, signed with the link's label.
   What counts: a tournament's income lines, expense lines, per-player items, meals & events, entry and skins fees, planned players, the
   typed actuals and sponsors pledged; the organization's own lines and its dues; a fundraising event's goal, stream plans and expenses.
   Not logged: Treasury ledger entries and payments received (they are records of their own), notes, anything outside the budget. */
const BLOG={rows:null,at:0,loading:false,org:null,err:'',all:{},warned:false};
if(typeof CACHE_RESETS!=='undefined') CACHE_RESETS.push(()=>{ BLOG.rows=null; BLOG.at=0; BLOG.org=null; });
const blOn=()=>typeof CLOUD!=='undefined'&&!!CLOUD&&typeof sessionOK!=='undefined'&&!!sessionOK&&!(typeof PORTAL!=='undefined'&&PORTAL);
const blNum=v=>{ const n=+v; return isFinite(n)?Math.round(n*100)/100:0; };
const blTxt=v=>String(v==null?'':v).trim();
const BL_MAX=60;   /* rows one save may write; past it one line says how many more there were */

/* every budget figure that differs between two copies of one organization's document → [{year, scope, scope_id, scope_name, line, what, action, old_v, new_v, money}] */
function budgetDiff(A,B){
  const out=[]; if(!A||!B) return out;
  const push=(ctx,line,what,action,o,n,money)=>out.push(Object.assign({},ctx,{line:String(line||'').slice(0,200),what:what||'',action,old_v:o==null?null:String(o).slice(0,300),new_v:n==null?null:String(n).slice(0,300),money:!!money}));
  const num=(ctx,line,what,o,n,money)=>{ if(blNum(o)!==blNum(n)) push(ctx,line,what,'change',blNum(o),blNum(n),money!==false); };
  const txt=(ctx,line,what,o,n)=>{ if(blTxt(o)!==blTxt(n)) push(ctx,line,what,'change',blTxt(o),blTxt(n),false); };
  /* a list of lines matched by id: the ones added, the ones removed, and each figure that changed on the rest.
     fields = [key, label, 'money' | 'num' | 'txt'], main = the figure an added or removed line is described by */
  const list=(ctx,a,b,label,fields,main)=>{
    a=Array.isArray(a)?a:[]; b=Array.isArray(b)?b:[];
    const old=new Map(a.filter(x=>x&&x.id).map(x=>[x.id,x])), mf=fields.find(f=>f[0]===main)||null;
    const mainOf=x=>mf?(mf[2]==='txt'?blTxt(x[main]):blNum(x[main])):null;
    for(const y of b){ if(!y||!y.id) continue; const x=old.get(y.id);
      if(!x){ push(ctx,label(y),mf?mf[1]:'','add',null,mainOf(y),mf&&mf[2]==='money'); continue; }
      old.delete(y.id);
      for(const [k,lab,kind] of fields){ if(kind==='txt') txt(ctx,label(y),lab,x[k],y[k]); else num(ctx,label(y),lab,x[k],y[k],kind==='money'); }
    }
    for(const x of old.values()) push(ctx,label(x),mf?mf[1]:'','remove',mainOf(x),null,mf&&mf[2]==='money');
  };
  const byId=l=>new Map((Array.isArray(l)?l:[]).filter(x=>x&&x.id).map(x=>[x.id,x]));
  const mTot=m=>{ try{ return m&&typeof menuTotal==='function'?menuTotal(m):0; }catch(_){ return 0; } };

  /* --- tournaments --- */
  const tYearOf=t=>String(t.season||(t.startDate||'').slice(0,4)||'');
  const TA=byId(A.tournaments), TB=byId(B.tournaments);
  for(const [id,t] of TB){ const o=TA.get(id), ctx={year:tYearOf(t),scope:'tournament',scope_id:id,scope_name:String(t.name||'').slice(0,200)};
    if(!o){ push(ctx,'','Tournament','add',null,null,false); continue; }
    num(ctx,'Entry fee','Per player',o.entryFee,t.entryFee);
    num(ctx,'Skins / day money','Per player',o.skinsFee,t.skinsFee);
    num(ctx,'Players','Planned',o.plannedPlayers,t.plannedPlayers,false);
    { const bb=v=>v==='field'?'the field':'the planned number'; if(bb(o.budgetBasis)!==bb(t.budgetBasis)) push(ctx,'Players','Budget counts','change',bb(o.budgetBasis),bb(t.budgetBasis),false); }
    const oa=o.actuals||{}, ta=t.actuals||{};
    num(ctx,'Entry fees','Actual',oa.entryFees,ta.entryFees); num(ctx,'Skins / day money','Actual',oa.skins,ta.skins); num(ctx,'Skins / day money payout','Actual',oa.skinsPaid,ta.skinsPaid);
    list(ctx,o.income,t.income,x=>'Income · '+blTxt(x.desc),[['desc','Name','txt'],['budget','Budget','money'],['actual','Actual','money']],'budget');
    list(ctx,o.lines,t.lines,x=>blTxt(x.desc),[['desc','Name','txt'],['group','Group','txt'],['budget','Budget','money'],['actual','Actual','money']],'budget');
    list(ctx,o.perPlayer,t.perPlayer,x=>blTxt(x.desc),[['desc','Name','txt'],['perPlayer','Per player','money'],['actual','Actual','money']],'perPlayer');
    for(let di=0;di<3;di++){ const da=(o.dayItems||[])[di], dbb=(t.dayItems||[])[di]; if(!da&&!dbb) continue;
      const withT=l=>(Array.isArray(l)?l:[]).map(it=>it&&it.menu?Object.assign({},it,{_menu:mTot(it.menu)}):it);
      list(ctx,withT(da),withT(dbb),x=>'Day '+(di+1)+' · '+blTxt(x.item),[['item','Name','txt'],['qty','Quantity','num'],['qtyLink','Quantity follows','txt'],['unitCost','Unit cost','money'],['_menu','Menu total','money'],['actual','Actual','money']],'unitCost'); }
    list(ctx,o.sponsors,t.sponsors,x=>'Sponsor · '+blTxt(x.company||x.name),[['company','Name','txt'],['tier','Level','txt'],['pledged','Pledged','money']],'pledged');
  }
  for(const [id,o] of TA) if(!TB.has(id)) push({year:tYearOf(o),scope:'tournament',scope_id:id,scope_name:String(o.name||'').slice(0,200)},'','Tournament','remove',null,null,false);

  /* --- the organization's own lines and dues, season by season --- */
  const SA=A.seasons||{}, SB=B.seasons||{};
  for(const y of Object.keys(SB)){ const o=SA[y], s=SB[y]||{}, ctx={year:String(y),scope:'org',scope_id:'',scope_name:''};
    list(ctx,o?o.lines:[],s.lines,x=>blTxt(x.desc),[['desc','Name','txt'],['type','Type','txt'],['budget','Budget','money'],['actual','Actual','money']],'budget');
    /* a season saved before it carried dues gets the defaults on load: only a figure that was there before can have been changed */
    if(o&&o.dues&&s.dues){ if(o.dues.amount!=null) num(ctx,'Annual dues','Per member',o.dues.amount,s.dues.amount); if(o.dues.installments!=null) num(ctx,'Annual dues','Installments',o.dues.installments,s.dues.installments,false); }
  }

  /* --- fundraising events (the club tier) --- */
  const EA=byId(A.fund&&A.fund.events), EB=byId(B.fund&&B.fund.events), SL=k=>{ const f=typeof FUND_STREAMS!=='undefined'&&FUND_STREAMS.find(x=>x[0]===k); return f?f[1]:k; };
  for(const [id,e] of EB){ const o=EA.get(id), ctx={year:String(e.date||'').slice(0,4),scope:'event',scope_id:id,scope_name:String(e.name||'').slice(0,200)};
    if(!o){ push(ctx,'','Event','add',null,null,false); continue; }
    num(ctx,'Goal','Goal',o.goal,e.goal);
    const sa=(o.budget&&o.budget.streams)||{}, sb2=(e.budget&&e.budget.streams)||{}, has=v=>v!=null&&v!=='';
    for(const k of new Set(Object.keys(sa).concat(Object.keys(sb2)))){ if(has(sa[k])===has(sb2[k])&&blNum(sa[k])===blNum(sb2[k])) continue;
      push(ctx,'Income · '+SL(k),'Plan','change',has(sa[k])?blNum(sa[k]):null,has(sb2[k])?blNum(sb2[k]):null,true); }
    /* an event from before the one expense list (a planned list still in budget.expenses) folds on load: not a change anybody made */
    if(!(o.budget&&Array.isArray(o.budget.expenses)&&o.budget.expenses.length)) list(ctx,o.expenses,e.expenses,x=>blTxt(x.name),[['name','Name','txt'],['budget','Budget','money'],['actual','Actual','money']],'budget');
  }
  for(const [id,o] of EA) if(!EB.has(id)) push({year:String(o.date||'').slice(0,4),scope:'event',scope_id:id,scope_name:String(o.name||'').slice(0,200)},'','Event','remove',null,null,false);

  if(out.length>BL_MAX){ const more=out.length-(BL_MAX-1), last=out[BL_MAX-1]; out.length=BL_MAX-1; out.push({year:last.year,scope:last.scope,scope_id:last.scope_id,scope_name:last.scope_name,line:'',what:'',action:'bulk',old_v:null,new_v:more+' more changes in the same save',money:false}); }
  return out;
}

/* who is saving: the login, and the person behind it as the directory names them */
function blWho(){ const email=String((typeof ACCESS!=='undefined'&&ACCESS&&ACCESS.email)||'').toLowerCase(); let name='';
  try{ const p=email&&persons().find(x=>String(x.email||'').toLowerCase()===email); if(p) name=memberName(p);
    if(!name){ const g=ACCESS&&(ACCESS.grants||[]).find(x=>x.tenant===TENANT); name=(g&&g.name)||''; } }catch(_){}
  return {email,name:name||email||(KEYMODE?'Admin link':'')}; }

/* called by pushCloud the moment a save lands: prev = the server's copy before it, next = the copy just written */
function budgetLogSaved(D,prev,next){
  try{
    if(!blOn()||!prev||!next) return;
    const diff=budgetDiff(prev,next); if(!diff.length) return;
    const who=blWho(), at=new Date().toISOString(), rows=diff.map(r=>Object.assign({org:D.id,by_email:who.email||null,by_name:who.name||null,rev:next._rev==null?null:+next._rev},r));
    const sent=KEYMODE?keyRPC('hub_key_budget_log',{p_rows:rows}):sb.from('budget_log').insert(rows.map(r=>trow(r)));
    Promise.resolve(sent).then(r=>{ if(r&&r.error){ if(!BLOG.warned){ BLOG.warned=true; console.warn('budget log:',r.error.message||r.error); } return; }
      if(BLOG.rows&&BLOG.org===D.id){ BLOG.rows=rows.map((r,i)=>Object.assign({id:'new-'+at+'-'+i,at},r)).concat(BLOG.rows); blRepaint(); }
    }).catch(e=>console.warn('budget log:',e&&e.message||e));
  }catch(e){ console.warn('budget log:',e&&e.message||e); }
}

/* a save from another device has just been merged in (core.js mergeIn): its rows are on the server now or within a moment — read again */
function budgetLogStale(){ if(!BLOG.rows) return; BLOG.at=0; clearTimeout(BLOG.t); BLOG.t=setTimeout(()=>{ if(document.querySelector('[data-blog]')) blLoad(true).then(blRepaint); },2500); }
/* the organization on screen's rows, newest first (the last 500). A loader in flight answers PENDING (core.js) */
function blLoad(force){
  if(!blOn()) return Promise.resolve([]);
  if(BLOG.loading) return PENDING;
  if(BLOG.rows&&BLOG.org===ORG_ID&&!force) return Promise.resolve(BLOG.rows);
  BLOG.loading=true; const org=ORG_ID;
  const q=KEYMODE?keyRPC('hub_key_budget_log_read',{}):tq(sb.from('budget_log').select('*')).eq('org',org).order('at',{ascending:false}).range(0,499);
  return Promise.resolve(q).then(r=>{ BLOG.loading=false; BLOG.err=r&&r.error?(r.error.message||'failed'):'';
    BLOG.rows=(r&&!r.error&&Array.isArray(r.data)?r.data:[]).slice().sort((a,b)=>String(b.at||'').localeCompare(String(a.at||''))); BLOG.org=org; BLOG.at=Date.now(); return BLOG.rows;
  },e=>{ BLOG.loading=false; BLOG.err=String(e&&e.message||e); BLOG.rows=[]; BLOG.org=org; BLOG.at=Date.now(); return BLOG.rows; });
}

/* ---------- on the page ---------- */
const blMoney=v=>fmt2(v).replace(/\.00$/,'');
const blWhen=at=>{ const d=new Date(at); if(isNaN(d)) return ''; const o={month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}; if(d.getFullYear()!==new Date().getFullYear()) o.year='numeric'; return d.toLocaleString('en-US',o); };
const blProgram=r=>r.scope==='org'?(typeof orgLevel==='function'?orgLevel():'Organization')+' lines':(r.scope_name||(r.scope==='event'?'Event':'Tournament'));
/* one change in words */
function blChange(r){
  const v=x=>x==null||x===''?'<span class="muted">nothing</span>':r.money?blMoney(x):(String(x).trim()!==''&&isFinite(+x)?esc(String(x)):'“'+esc(String(x))+'”'), ln=`<b style="color:var(--navy)">${esc(r.line||'')}</b>`, what=r.what?esc(r.what):'';
  if(r.action==='bulk') return `<span class="muted">${esc(r.new_v||'')}</span>`;
  if(r.action==='add') return r.line?`Added ${ln}${r.new_v!=null&&r.new_v!==''&&blNum(r.new_v)!==0||(!r.money&&r.new_v)?` <span class="muted">· ${what}</span> ${v(r.new_v)}`:''}`:`${what||'Item'} added`;
  if(r.action==='remove') return r.line?`Removed ${ln}${r.old_v!=null&&r.old_v!==''&&(blNum(r.old_v)!==0||!r.money)?` <span class="muted">· ${what} was</span> ${v(r.old_v)}`:''}`:`${what||'Item'} removed`;
  const d=r.money?blNum(r.new_v)-blNum(r.old_v):0;
  return `${ln} <span class="muted">· ${what}</span> ${v(r.old_v)} → <b>${v(r.new_v)}</b>${r.money&&d?` <span class="muted">(${d>0?'+':'−'}${blMoney(Math.abs(d))})</span>`:''}`;
}
/* the rows a card shows: o = {scope:'tournament', id} | {scope:'event', id, tid?} | {scope:'year', year} */
function blRowsFor(o){ const R=BLOG.rows||[];
  if(o.scope==='tournament') return R.filter(r=>r.scope==='tournament'&&r.scope_id===o.id);
  if(o.scope==='event') return R.filter(r=>(r.scope==='event'&&r.scope_id===o.id)||(o.tid&&r.scope==='tournament'&&r.scope_id===o.tid));
  return R.filter(r=>!r.year||String(r.year)===String(o.year)); }
const blKey=o=>o.scope+':'+(o.id||o.year||'');
function blInner(o){
  const year=o.scope==='year', head=(sub,acts)=>`<div class="cardhead"><div><h2 class="h2">Change log</h2><span class="muted">${sub}</span></div>${acts?`<div class="actions">${acts}</div>`:''}</div>`;
  if(!BLOG.rows||BLOG.org!==ORG_ID){ blLoad().then(blRepaint); return head('Every change to a budget figure, who made it and when')+`<div class="empty" data-blstate="loading">Loading…</div>`; }
  if(Date.now()-BLOG.at>45000&&!BLOG.loading) blLoad(true).then(blRepaint);   /* another board member's changes since this page was opened */
  const rows=blRowsFor(o), key=blKey(o), all=!!BLOG.all[key], cap=year?15:8, show=all?rows:rows.slice(0,cap);
  const sub=`Every change to a budget figure, who made it and when · newest first${rows.length?` · ${rows.length} change${rows.length===1?'':'s'}${BLOG.rows.length>=500?' (the last 500 are kept on screen)':''}`:''}`;
  if(!rows.length) return head(sub)+`<div class="empty" data-blstate="empty">${BLOG.err?'The change log could not be read — '+esc(BLOG.err):'No changes logged yet. From now on every change to a budget, an actual, a fee or a pledge is listed here with the login that made it.'}</div>`;
  const cols=year?'grid-template-columns:130px minmax(110px,170px) minmax(110px,190px) minmax(0,1fr)':'grid-template-columns:130px minmax(110px,180px) minmax(0,1fr)';
  return head(sub,`<button class="btn sm" data-blcsv="${esc(key)}">CSV</button>`)+`<div class="tw"><div class="t">
    <div class="tr th" style="${cols}"><span>When</span><span>Who</span>${year?'<span>Program</span>':''}<span>Change</span></div>
    ${show.map(r=>`<div class="tr" data-blrow="${esc(r.scope)}" style="${cols};align-items:start"><span class="muted" style="white-space:nowrap">${esc(blWhen(r.at))}</span><span title="${esc(r.by_email||'')}" style="font-weight:600;color:var(--navy);overflow-wrap:anywhere">${esc(r.by_name||r.by_email||'—')}</span>${year?`<span class="muted" style="overflow-wrap:anywhere">${esc(blProgram(r))}</span>`:''}<span style="overflow-wrap:anywhere">${blChange(r)}</span></div>`).join('')}
    </div></div>${rows.length>cap?`<div style="padding:10px 16px;border-top:1px solid var(--line)"><button class="btn sm" data-blmore="${esc(key)}">${all?'Show fewer':`Show all ${rows.length}`}</button></div>`:''}`;
}
/* the card: a tournament's Budget tab, a fundraising event's Budget tab, the Budget page (the year) */
function budgetLogCard(o){ if(!blOn()) return ''; return `<div class="card" style="overflow:hidden" data-blog="${encodeURIComponent(JSON.stringify(o))}">${blInner(o)}</div>`; }
const blOpt=el=>{ try{ return JSON.parse(decodeURIComponent(el.dataset.blog)); }catch(_){ return null; } };
/* repaint the cards on screen in place (never a whole render: a drawer may be open) */
function blRepaint(){ document.querySelectorAll('[data-blog]').forEach(el=>{ const o=blOpt(el); if(o) el.innerHTML=blInner(o); }); }
function budgetLogCSV(o){ const rows=blRowsFor(o), qq=v=>'"'+String(v??'').replace(/"/g,'""')+'"', out=[['When','Who','Login','Year','Program','Line','Figure','Action','Was','Now'].map(qq).join(',')];
  rows.forEach(r=>out.push([r.at?new Date(r.at).toLocaleString('en-US'):'',r.by_name||'',r.by_email||'',r.year||'',blProgram(r),r.line||'',r.what||'',r.action||'',r.old_v??'',r.new_v??''].map(qq).join(',')));
  dl(out.join('\n'),'text/csv',`budget-changes-${o.id?String((rows[0]&&rows[0].scope_name)||o.id).replace(/[^a-z0-9]+/gi,'-').toLowerCase():o.year}.csv`); toast('Change log exported'); }
document.addEventListener('click',ev=>{ const t=ev.target&&ev.target.closest?ev.target.closest('[data-blmore],[data-blcsv]'):null; if(!t) return; const card=t.closest('[data-blog]'), o=card&&blOpt(card); if(!o) return;
  if(t.dataset.blmore!=null){ const k=blKey(o); BLOG.all[k]=!BLOG.all[k]; card.innerHTML=blInner(o); } else budgetLogCSV(o); });
