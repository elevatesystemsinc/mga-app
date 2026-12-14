/* =====================================================================
   Club Hub — UI. Screens are read-only; every edit happens in ONE drawer.
   ===================================================================== */
const tA=(t,k,id,m)=>actualOf(ledgerIndex(t.season),t.id,k,id,m);
/* Actual $ input, or — when Treasury entries are linked — a read-only total that points to the ledger. */
function actField(label,id,season,tid,k,lid,manual,ph){
  const L=linkInfo(season,tid,k,lid);
  if(L) return `<div class="fld"><span class="lbl">${label}</span><div class="banner" style="justify-content:space-between"><span><b class="num">${fmt(L.sum)}</b> from ${L.n} Treasury entr${L.n===1?'y':'ies'}</span><button class="btn sm" type="button" data-goledger="1">Open ledger</button></div><input type="hidden" id="${id}" value="${esc(manual||'')}"></div>`;
  return field(label,id,manual||'',{type:'number',ph:ph||'Enter when invoiced, or record it in Treasury'});
}
document.addEventListener('click',e=>{ const b=e.target.closest('[data-goledger]'); if(b){ closeDrawer(); go('treasury',{xtab:'ledger'}); } });
const svg=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I={
  home:svg('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>'),
  flag:svg('<path d="M6 21V4"/><path d="M6 4h11l-2 4 2 4H6"/>'),
  users:svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 010 6.8"/><path d="M18 14.8c1.9.7 3.1 2.4 3.5 5.2"/>'),
  shield:svg('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>'),
  ledger:svg('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>'),
  plus:svg('<path d="M12 5v14M5 12h14"/>'), edit:svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>'), x:svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  search:svg('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/>'), chev:svg('<path d="M9 6l6 6-6 6"/>'),
  gear:svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>'), down:svg('<path d="M12 4v12M6 11l6 6 6-6M5 20h14"/>'), cart:svg('<path d="M3 4h2l2.4 11h11L21 7H6"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>'), cal:svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'), menu:svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  trash:svg('<path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13"/>'), check:svg('<path d="M5 12l5 5 9-10"/>'), refresh:svg('<path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 4v7h-7"/>'),
};
I.org=svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 20v-6h6v6"/>');
I.survey=svg('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v2M9 11h6M9 15h4"/>');
I.lib=svg('<path d="M4 5h5a3 3 0 013 3v12a2 2 0 00-2-2H4z"/><path d="M20 5h-5a3 3 0 00-3 3v12a2 2 0 012-2h6z"/>');
I.chat=svg('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>');
I.coins=svg('<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>');
const NAV=[['dash','Dashboard',I.home],['tournaments','Tournaments',I.flag],['members','Members',I.users],['collections','Dues collection',I.coins],['accounts','Member accounts',I.ledger],['billsetup','Billing setup',I.shield],['pos','Register',I.cart],['postickets','Tickets',I.ledger],['closeout','Daily close-out',I.ledger],['fund','Fundraising',I.coins],['posmenu','Menus & products',I.lib],['proshop','Pro shop',I.cart],['teesheet','Tee sheet',I.flag],['golfstaff','Staff & schedule',I.users],['racketbook','Bookings',I.cal],['racketshop','Pro shop',I.cart],['racketstaff','Staff & schedule',I.users],['aquabook','Bookings',I.cal],['aquastaff','Staff & schedule',I.users],['fnbstaff','Staff & schedule',I.users],['calendar','Calendar',I.cal],['events','Events',I.flag],['bookings','Bookings',I.cal],['staff','Staff',I.users],['reports','Reports',I.ledger],['settings','Settings',I.gear],['board','Board',I.shield],['budget','Season budget',I.ledger],['orgs','Organizations',I.org],['library','Game library',I.lib],['logins','Logins',I.shield],['surveys','Surveys',I.survey],['comms','Communications',I.chat],['notices','Communications hub',I.chat]];
/* which pages each kind of organization gets (associations get everything) */
const ORG_NAV={club:['dash','fund','tournaments','golf','teesheet','library','proshop','golfstaff','racketbook','racketshop','racketstaff','aquabook','aquastaff','pos','postickets','closeout','posmenu','fnbstaff','members','notices','accounts','collections','billsetup','logins','calendar','events','bookings','staff','reports','orgs','library','budget','treasury','surveys','logins','settings'],association:['dash','tournaments','golf','members','notices','board','treasury','budget','surveys','settings'],group:['dash','tournaments','golf','members','notices','surveys','settings']};
/* the rail: which entries show for this organization, gated by module and role. Keys that are views of another page
   (teesheet → bookings, proshop → pos, posmenu → possetup) are listed in NAV_PAGE; NAV_OWNS says which pages light an entry up. */
const NAV_PAGE={teesheet:'bookings',racketbook:'bookings',aquabook:'bookings',proshop:'pos',racketshop:'pos',posmenu:'possetup',golfstaff:'staff',racketstaff:'staff',aquastaff:'staff',fnbstaff:'staff'};
/* which department a rail entry drives (bookings by facility department, registers by outlet department, staff by theirs) */
const NAV_DEPT={teesheet:'golf',racketbook:'racket',aquabook:'aquatics',bookings:'',proshop:'golf',racketshop:'racket',pos:'fnb',golfstaff:'golf',racketstaff:'racket',aquastaff:'aquatics',fnbstaff:'fnb',staff:''};
const NAV_OWNS={settings:['settings','comms'],fund:['fund','fundev'],tournaments:['tournaments','tournament'],accounts:['accounts','account'],bookings:['bookings','booksetup'],teesheet:['bookings'],racketbook:['bookings'],aquabook:['bookings'],pos:['pos'],proshop:['pos'],racketshop:['pos'],posmenu:['possetup'],golfstaff:['staff'],racketstaff:['staff'],aquastaff:['staff'],fnbstaff:['staff'],calendar:['calendar'],events:['events']};
const NAV_SECTIONS={nonprofit:[['',['dash']],['Fundraising',['fund']],['Golf',['tournaments','golf','library']],['Point of sale',['pos','postickets','closeout','posmenu']],['Donors & guests',['members','notices']],['Organization',['treasury','budget','surveys']],['',['settings']]],
  club:[['',['dash']],['Fundraising',['fund']],['Golf',['tournaments','golf','teesheet','library','proshop','golfstaff']],['Racket sports',['racketbook','racketshop','racketstaff']],['Aquatics',['aquabook','aquastaff']],['Food & beverage',['pos','postickets','closeout','posmenu','fnbstaff']],['Membership',['members','notices','accounts','collections','billsetup','logins']],['Club',['calendar','events','bookings','staff','reports','orgs','treasury','budget','surveys']],['',['settings']]],
  association:[['',['dash']],['Golf',['tournaments','golf']],['Membership',['members','notices','board']],['Money',['treasury','budget']],['',['surveys','settings']]],
  group:[['',['dash']],['Golf',['games','ledger','tournaments','golf']],['',['members','notices','surveys','settings']]]};
const NAV_GATE={settings:()=>!KEYMODE,comms:()=>!KEYMODE,notices:()=>!KEYMODE,fund:()=>typeof fundOn==='function'&&fundOn(),logins:()=>canManageLogins(),accounts:()=>typeof acctOn==='function'&&acctOn(),billsetup:()=>typeof acctOn==='function'&&(acctOn()||(typeof payModule==='function'&&payModule())),collections:()=>typeof duesOn==='function'&&duesOn(),pos:()=>typeof posOn==='function'&&posOn(),postickets:()=>typeof posOn==='function'&&posOn(),closeout:()=>typeof closeoutOn==='function'&&closeoutOn(),posmenu:()=>typeof posOn==='function'&&posOn(),
  tournaments:()=>hasModule('tournaments'),golf:()=>hasModule('golfevents'),library:()=>hasModule('library'),games:()=>hasModule('groups'),ledger:()=>hasModule('groups'),
  proshop:()=>typeof posOn==='function'&&posOn()&&hasModule('golfshop')&&posSettings().outlets.some(o=>o.kind==='proshop'&&outletDept(o)==='golf'),racketshop:()=>typeof posOn==='function'&&posOn()&&hasModule('racketshop')&&posSettings().outlets.some(o=>o.kind==='proshop'&&outletDept(o)==='racket'),
  bookings:()=>typeof bookOn==='function'&&bookOn(),teesheet:()=>typeof bookOn==='function'&&bookOn()&&bookFacilities().some(f=>facDept(f)==='golf'),racketbook:()=>typeof bookOn==='function'&&bookOn()&&bookFacilities().some(f=>facDept(f)==='racket'),aquabook:()=>typeof bookOn==='function'&&bookOn()&&bookFacilities().some(f=>facDept(f)==='aquatics'),reports:()=>typeof reportsOn==='function'&&reportsOn(),
  staff:()=>typeof staffOn==='function'&&staffOn(),golfstaff:()=>typeof staffOn==='function'&&staffOn(),racketstaff:()=>typeof staffOn==='function'&&staffOn()&&hasModule('racket'),aquastaff:()=>typeof staffOn==='function'&&staffOn()&&hasModule('aquatics'),fnbstaff:()=>typeof staffOn==='function'&&staffOn()&&posOn(),calendar:()=>!KEYMODE,events:()=>!KEYMODE};
function navItems(){ const allow=ORG_NAV[db.kind]; return NAV.filter(([k])=>(!allow||allow.includes(k))&&(!NAV_GATE[k]||NAV_GATE[k]())).map(([k,l,ic])=>[k,k==='members'&&isClub()?(typeof isNonprofit==='function'&&isNonprofit()?'Donors & guests':'Directory'):k==='golf'&&isClub()?'Events & live scoring':k==='bookings'&&isClub()?'All bookings':k==='billsetup'&&typeof acctOn==='function'&&!acctOn()?'Online payments':k==='budget'&&isClub()?'Budget':k==='posmenu'&&typeof isNonprofit==='function'&&isNonprofit()?'Products':l,ic]); }
/* is this rail entry the one lit for the page on screen? a view of a shared page looks at that page's state */
function navActive(k){ const pg=view.page; const owns=NAV_OWNS[k]||[k]; if(!owns.includes(pg)) return false;
  if(k in NAV_DEPT){ if(NAV_PAGE[k]==='bookings'||k==='bookings') return typeof BK!=='undefined'&&(BK.dept||'')===NAV_DEPT[k]; if(NAV_PAGE[k]==='pos'||k==='pos') return typeof POS!=='undefined'&&(POS.dept||'fnb')===NAV_DEPT[k]; if(NAV_PAGE[k]==='staff'||k==='staff') return typeof ST!=='undefined'&&(ST.dept||'')===NAV_DEPT[k]; } return true; }
function navGo(k){ if(k==='golf') view.geid=null;
  if(NAV_PAGE[k]==='bookings'||k==='bookings'){ BK.dept=NAV_DEPT[k]||''; const fs=bookFacilities().filter(f=>!BK.dept||facDept(f)===BK.dept); if(!fs.some(f=>f.id===BK.fac)) BK.fac=fs[0]?fs[0].id:''; }
  if(NAV_PAGE[k]==='staff'||k==='staff') ST.dept=NAV_DEPT[k]||'';
  if(NAV_PAGE[k]==='pos'||k==='pos'){ POS.dept=NAV_DEPT[k]||'fnb'; const os=posSettings().outlets.filter(o=>outletDept(o)===POS.dept); if(!os.some(o=>o.id===POS.outlet)){ POS.outlet=os[0]?os[0].id:''; POS.cur=null; } }
  go(NAV_PAGE[k]||k); }
/* collapsed sections are remembered per hub on this device; the section holding the page on screen never hides it */
const navColKey=()=>'fs_navcol_'+ORG_ID; const navCollapsed=()=>{ try{ return new Set(JSON.parse(localStorage.getItem(navColKey())||'[]')); }catch(_){ return new Set(); } };
function toggleNavSec(t){ const c=navCollapsed(); if(c.has(t)) c.delete(t); else c.add(t); try{ localStorage.setItem(navColKey(),JSON.stringify([...c])); }catch(_){} render(); }
function navHTML(items,live){ const secs=(isClub()&&typeof isNonprofit==='function'&&isNonprofit()?NAV_SECTIONS.nonprofit:NAV_SECTIONS[db.kind])||[['',items.map(x=>x[0])]], placed=new Set(), out=[];
  const btn=([k,l,ic])=>`<button class="nav${navActive(k)?' on':''}" data-go="${k}">${ic}<span>${l}</span>${k==='golf'&&live.length?'<span class="livedot" aria-label="Live scoring"></span>':''}</button>`;
  const col=navCollapsed();
  for(const [title,keys] of secs){ const its=keys.map(k=>items.find(x=>x[0]===k)).filter(Boolean); if(!its.length) continue; its.forEach(x=>placed.add(x[0])); const open=!title||!col.has(title)||its.some(x=>navActive(x[0]));
    out.push((title?`<button class="navsec${open?'':' closed'}" data-sec="${esc(title)}"><span>${esc(title)}</span>${I.chev}</button>`:'')+(open?its.map(btn).join(''):'')); }
  const rest=isClub()&&typeof isNonprofit==='function'&&isNonprofit()?[]:items.filter(x=>!placed.has(x[0])); if(rest.length) out.push(rest.map(btn).join(''));
  return out.join('')+live.map(e=>`<button class="nav livelink" data-golfev="${e.id}"><span class="livedot"></span><span class="trunc">Leaderboard · ${esc(e.name)}</span></button>`).join(''); }
/* the organization on screen: the club's record from CLUB.orgs wins over what the document says */
const curOrg=()=>!db?null:isClub()?Object.assign({},CLUB_META,{name:CLUB.name||CLUB_META.name,crest:CLUB.crest||CLUB_META.crest}):(orgMeta()||{id:db.id,kind:db.kind,name:db.name,short:db.short});
const orgShort=()=>{ const o=curOrg(); return o?(o.short||o.name||'club'):'club'; };
const orgName=()=>{ const o=curOrg(); return o?(o.name||o.short||''):''; };
/* Flagstick is the only mark in the app (the owner's call, Oct 2026): cards and rows wear the navy-and-gold crest, never
   a club or association logo. `o.crest` in stored documents is ignored. */
function crestHTML(o,cls=''){ return `<img class="crest ${cls}" src="flagstick-crest.svg" alt="">`; }
let view={page:'dash',tid:null,ttab:'budget',mfilter:'All',mq:'',tfilter:'All'};
/* the year on screen: an association or group has an active season it chooses; the club runs on the calendar year
   (annual revenue, quarterly reports) — view.year moves it, and a year the club has not seen yet is set up on the fly */
const Y=()=>{ if(!db) return String(new Date().getFullYear()); if(!isClub()) return db.activeSeason; const y=view.year||String(new Date().getFullYear()); if(!db.seasons[y]) db.seasons[y]=newSeason(); return y; };
/* the club's year bar: ‹ 2026 › and, where a page reports by quarter, Q1–Q4 / Year */
/* The year lives in the rail (the owner, Nov 19: "a global filter that lives in the nav rail… when the nav rail is set to 2027, the
   dashboard, the tournaments, the events and live scoring, everything is the instance of that year"): `yearBar` only adds the quarter
   switch a page asks for; `setYear` moves the whole hub. */
function yearBar(quarters){ return quarters?`<div class="seg ybar">${[['','Year'],['1','Q1'],['2','Q2'],['3','Q3'],['4','Q4']].map(([k,l])=>`<button class="${(view.q||'')===k?'on':''}" data-yq="${k}">${l}</button>`).join('')}</div>`:''; }
function wireYearBar(m){ m.querySelectorAll('[data-yb]').forEach(b=>b.onclick=()=>setYear(b.dataset.yb)); m.querySelectorAll('[data-yq]').forEach(b=>b.onclick=()=>{ view.q=b.dataset.yq; render(); }); }
function setYear(y){ y=String(y); if(!/^\d{4}$/.test(y)) return; if(isClub()){ view.year=y; view.q=''; } else { if(!db.seasons[y]) return; db.activeSeason=y; persist(); } if(view.page==='tournament') view.page='tournaments'; if(view.page==='fundev') view.page='fund'; render(); window.scrollTo(0,0); }
/* the years the rail offers: on the club tier every year with a tournament, an event or a season, plus this year and the next two */
function hubYears(){ const now=new Date().getFullYear(); if(!isClub()) return Object.keys(db.seasons).sort((a,b)=>b-a);
  const ys=new Set([String(now-1),String(now),String(now+1),String(now+2)]); Object.keys(db.seasons).forEach(y=>ys.add(y)); (db.tournaments||[]).forEach(t=>{ const y=tYear(t); if(/^\d{4}$/.test(y)) ys.add(y); });
  if(typeof fundOn==='function'&&fundOn()) fundData().events.forEach(e=>{ const y=String(e.date||'').slice(0,4); if(/^\d{4}$/.test(y)) ys.add(y); }); ys.add(Y()); return [...ys].filter(y=>/^\d{4}$/.test(y)).sort((a,b)=>b-a); }
const T=()=>db.tournaments.find(t=>t.id===view.tid);
function go(page,extra){ view=Object.assign(view,{page},extra||{}); $('side').classList.remove('open'); render(); window.scrollTo(0,0); }

/* ---------- toast ---------- */
let toastT;
function toast(msg,undo){ const t=$('toast'); t.innerHTML=esc(msg); if(undo){ const b=document.createElement('button'); b.textContent='Undo'; b.onclick=()=>{undo();t.classList.remove('show');}; t.appendChild(b); }
  t.classList.add('show'); clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('show'),undo?6000:2600); }

/* ---------- drawer ---------- */
const drawerOpen=()=>$('drawer').classList.contains('show');
let drawerCtx=null;
function openDrawer({kicker='',title,body,save,saveLabel='Save',del,delLabel='Delete',wire,wide,delPlain,onClose,noFocus}){
  drawerCtx={save,del,onClose}; $('drawer').classList.toggle('wide',wide===true); $('drawer').classList.toggle('xwide',wide==='x');
  $('dKicker').textContent=kicker; $('dTitle').textContent=title; $('dBody').innerHTML=body;
  $('dFoot').innerHTML=`<div>${del?`<button class="btn${delPlain?'':' danger'}" id="dDel">${delPlain?'':I.trash}${esc(delLabel)}</button>`:''}</div><div class="actions"><button class="btn" id="dCancel">Cancel</button>${save?`<button class="btn pri" id="dSave">${esc(saveLabel)}</button>`:''}</div>`;
  $('drawer').classList.add('show'); $('scrim').classList.add('show');
  $('dCancel').onclick=closeDrawer;
  const after=r=>{ if(r!==false){ closeDrawer(); persist(); render(); } };   // an async save (billing posts to its own tables) keeps the drawer open until it lands
  if(save) $('dSave').onclick=()=>{ const r=save(); if(r&&typeof r.then==='function'){ $('dSave').disabled=true; r.then(after).finally(()=>{ const b=$('dSave'); if(b) b.disabled=false; }); } else after(r); };
  if(del) $('dDel').onclick=()=>{ if(del()!==false){ closeDrawer(); persist(); render(); } };
  if(wire) wire($('dBody'));
  const f=noFocus?null:$('dBody').querySelector('input:not([type=checkbox]),select,textarea'); if(f) setTimeout(()=>f.focus(),60);   /* noFocus: the drawer places the cursor itself (the score entry starts on the first empty hole) */
}
function closeDrawer(){ const oc=drawerCtx&&drawerCtx.onClose; $('drawer').classList.remove('show'); $('scrim').classList.remove('show'); drawerCtx=null; if(oc) try{ oc(); }catch(_){ }   /* onClose: a drawer that saves as it goes (the score entry) repaints the page behind it however it is closed */
}
const fv=id=>{ const e=$(id); return e?e.value.trim():''; };
const fnum=id=>n0(fv(id));
function field(label,id,val,o={}){
  const t=o.type||'text';
  if(t==='select') return `<div class="fld"><label class="lbl" for="${id}">${label}</label><select class="inp" id="${id}">${o.options.map(x=>{const [v,l]=Array.isArray(x)?x:[x,x];return `<option value="${esc(v)}"${String(v)===String(val??'')?' selected':''}>${esc(l)}</option>`;}).join('')}</select>${o.hint?`<p class="hint">${o.hint}</p>`:''}</div>`;
  if(t==='textarea') return `<div class="fld"><label class="lbl" for="${id}">${label}</label><textarea class="inp" id="${id}">${esc(val)}</textarea></div>`;
  return `<div class="fld"><label class="lbl" for="${id}">${label}</label><input class="inp${t==='number'?' num':''}" id="${id}" type="${t==='number'?'text':t}" ${t==='number'?'inputmode="decimal"':''} value="${esc(val??'')}" ${o.disabled?'disabled ':''}${o.ph?`placeholder="${esc(o.ph)}"`:''}>${o.hint?`<p class="hint">${o.hint}</p>`:''}</div>`;
}
const pair=(a,b)=>`<div class="frow2">${a}${b}</div>`;
function seg(id,opts,val){ return `<div class="seg" id="${id}" data-val="${esc(val)}">${opts.map(([v,l])=>`<button type="button" data-v="${esc(v)}" class="${String(v)===String(val)?'on':''}">${esc(l)}</button>`).join('')}</div>`; }
function wireSeg(root,id,onChange){ const s=root.querySelector('#'+id); if(!s) return; s.querySelectorAll('button').forEach(b=>b.onclick=()=>{ s.dataset.val=b.dataset.v; s.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b)); onChange&&onChange(b.dataset.v); }); }

/* ---------- shared pieces ---------- */
const btn=(label,id,cls='',ic='')=>`<button class="btn ${cls}" id="${id}">${ic}${esc(label)}</button>`;
function head(title,sub,actions=''){ return `<div class="phead"><div><h1 class="h1">${esc(title)}</h1>${sub?`<p class="sub">${sub}</p>`:''}</div><div class="actions">${actions}</div></div><div class="rule"></div>`; }
const kpi=(l,v,note,cls='')=>`<div class="card pad kpi"><span class="lbl">${l}</span><span class="v num ${cls}">${v}</span><span class="muted" style="font-size:12.5px">${note}</span></div>`;
const netCls=v=>n0(v)>0.004?'pos':n0(v)<-0.004?'neg':'';
function statusChip(t){ const d=daysOut(t); const st=t.status||'Planning';
  return `<span class="chip ${st==='Complete'?'ok':st==='Planning'?'gold':''}">${esc(st)}</span>`; }

/* ---------- render root ---------- */
/* the cursor of a contenteditable box as a count of characters from its start, and back again */
function caretOffset(el){ try{ const s=window.getSelection(); if(!s.rangeCount) return null; const r=s.getRangeAt(0); if(!el.contains(r.endContainer)) return null; const p=document.createRange(); p.selectNodeContents(el); p.setEnd(r.endContainer,r.endOffset); return p.toString().length; }catch(_){ return null; } }
function caretSet(el,o){ try{ if(o==null) return; const s=window.getSelection(), put=r=>{ s.removeAllRanges(); s.addRange(r); }, w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT); let n, left=o;
    while((n=w.nextNode())){ if(left<=n.length){ const r=document.createRange(); r.setStart(n,left); r.collapse(true); put(r); return; } left-=n.length; }
    const r=document.createRange(); r.selectNodeContents(el); r.collapse(false); put(r); }catch(_){ } }
function render(){
  if(document.body.classList.contains('dragging')){ render.late=true; return; }   // a drag in progress owns what is under the pointer: paint when it ends
  render.late=false;
  const ae=document.activeElement, keep=ae&&ae.id&&/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)&&!ae.closest('#drawer')?{id:ae.id,s:ae.selectionStart,e:ae.selectionEnd,v:ae.value}:null, sy=window.scrollY;
  const ce=!keep&&ae&&ae.id&&ae.isContentEditable&&!ae.closest('#drawer')?{id:ae.id,o:caretOffset(ae)}:null;   /* a notice being written (the rich editor): a background render must not take the cursor */
  renderInner();
  if(ce){ const n=document.getElementById(ce.id); if(n&&n.isContentEditable){ n.focus({preventScroll:true}); caretSet(n,ce.o); } }
  if(typeof tourAfterRender==='function') tourAfterRender();
  if(typeof siteAfterRender==='function') siteAfterRender();
  if(keep){ const n=document.getElementById(keep.id); if(n){ if(n.value!==keep.v&&n.tagName!=='SELECT') n.value=keep.v; n.focus({preventScroll:true}); try{ n.setSelectionRange(keep.s,keep.e); }catch(_){} } }
  if(Math.abs(window.scrollY-sy)>2) window.scrollTo(0,sy);
  if(restoreY!==null&&db){ const y=restoreY; restoreY=null; requestAnimationFrame(()=>window.scrollTo(0,y)); }   // first render with the document open
  rememberView();
}
/* ---------- where you are survives a reload (pull-to-refresh, the auto-update, a crash) ----------
   The view state is kept per organization on this device; the next load of the same hub opens the same page, tab and
   record, and every screen already falls back when its record is gone (vTournament → tournaments, vGames → the list…). */
const VIEW_KEY=()=>'hub_view_'+(ORG_ID||'club');
let viewRestored=false, restoreY=null;
function rememberView(){ if(!db||PORTAL||view.page==='pick'||!viewRestored) return;
  const gd=view.gdesign&&typeof GD!=='undefined'&&GD?GD:undefined;   // a game being designed comes back with its draft
  try{ localStorage.setItem(VIEW_KEY(),JSON.stringify(Object.assign({},view,{_at:Date.now(),_y:window.scrollY,_gd:gd}))); }catch(_){ } }
function restoreView(){ viewRestored=true;
  try{ const v=JSON.parse(localStorage.getItem(VIEW_KEY())||'null'); if(!v||Date.now()-(v._at||0)>36e5*36) return;
    restoreY=v._y>0?v._y:null; const gd=v._gd; delete v._at; delete v._y; delete v._gd; delete v._qg; delete v.gquick; Object.assign(view,v);
    if(view.gdesign){ if(gd&&typeof GD!=='undefined') GD=gd; else view.gdesign=null; }
  }catch(_){ } }
function renderInner(){
  if(PORTAL){ if(sessionOK&&TENANCY&&typeof vPortal==='function') vPortal($('main')); return; }
  if(TENANCY&&!TENANT){ vNoTenant($('main')); return; }
  if((tenantStatus()==='suspended'||tenantStatus()==='inactive')&&!(ACCESS&&ACCESS.admin)){ vSuspended($('main')); return; }
  const o=curOrg(), clubName=CLUB&&CLUB.name||CLUB_META.name;
  const title=o?(isClub()?'Club Hub':orgShort()+' Hub'):'Club Hub';
  // the sidebar leads with the Flagstick mark (head.html); this line names the hub you are in, in words only
  const lock=!o||isClub();
  $('brandName').textContent=lock?clubName:(o.name||o.short); $('brandSub').textContent=lock?(o?(typeof isNonprofit==='function'&&isNonprofit()?'Nonprofit hub':'Club hub'):'Choose a hub'):clubName;
  $('topName').textContent=title; document.title=(o?(isClub()?clubName:orgShort()+' · '+clubName):clubName)+' · Flagstick';
  if(typeof ownDomain==='function'&&ownDomain()&&o) siteBrandTab(o?(isClub()?clubName:orgShort()+' · '+clubName):clubName,(typeof brandIcon==='function'&&brandIcon())||(typeof brandLogo==='function'?brandLogo():null));   // a club's own domain shows the club, not Flagstick, on the tab
  const lc=$('loginClub'); if(lc) lc.textContent=TENANT_INFO&&TENANT_INFO.name||clubName;   // the sign-in card names the tenant, even before its document is open
  if(!db){ $('nav').innerHTML=''; $('seasonBox').hidden=true; (setupNeeded?vSetup:SCOPED&&cloudReady&&(ORG_ID==='club'||!allowedOrg(ORG_ID))?vNotYours:vPicker)($('main')); return; }
  if(!isClub()&&!hasModule(db.kind==='group'?'groups':'associations')){ $('nav').innerHTML=''; $('seasonBox').hidden=true; vLocked($('main'),db.kind); return; }
  $('seasonBox').hidden=false; const club=isClub(), ys=hubYears(), cur=Y(), yi=ys.indexOf(cur);
  $('seasonLbl').textContent=club?(typeof isNonprofit==='function'&&isNonprofit()?'Fundraising year':'Year'):'Season';
  $('seasonSel').innerHTML=ys.map(y=>`<option value="${y}"${y===cur?' selected':''}>${y}</option>`).join('')+(club?'':'<option value="__new">+ New season…</option>');
  $('yearPrev').disabled=club?false:yi<0||yi>=ys.length-1; $('yearNext').disabled=club?false:yi<=0;   // the list runs newest first
  const live=typeof liveEvents==='function'?liveEvents():[];
  const items=navItems(); if(view.page!=='pick'&&!items.some(([k])=>(NAV_OWNS[k]||[k]).includes(view.page))) view.page='dash';
  $('nav').innerHTML=navHTML(items,live);
  $('nav').querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>navGo(b.dataset.go)); $('nav').querySelectorAll('[data-sec]').forEach(b=>b.onclick=()=>toggleNavSec(b.dataset.sec));
  const m=$('main');
  ({dash:vDash,tournaments:vTournaments,tournament:vTournament,members:typeof contactsOn==='function'&&contactsOn()?vContacts:vMembers,board:vBoard,budget:vBudget,treasury:vTreasury,golf:vGolf,orgs:vOrgs,pick:vPicker,collections:vCollections,games:vGames,ledger:vLedger,library:vLibrary,logins:vLogins,surveys:vSurveys,accounts:vAccounts,account:vAccount,billsetup:vBillSetup,pos:vPos,postickets:vPosTickets,closeout:vCloseout,fund:vFund,fundev:vFundEvent,possetup:vPosSetup,bookings:vBookings,booksetup:vBookSetup,settings:vSettings,comms:vComms,notices:vNotices,reports:vReports,staff:vStaff,calendar:vCalendar,events:vEvents,companies:vCompanies,company:vCompany,contacts:vContacts,contact:vContact}[view.page]||vDash)(m);
  if(isClub()) wireYearBar(m);
  if(view.page==='board'&&!isClub()&&typeof loginsCard==='function') loginsCard(m,ORG_ID);
  if(!isClub()&&((db.kind==='group'&&view.page==='members')||(db.kind!=='group'&&view.page==='board'))) adminLinksCard(m,curOrg());
}

/* ---------- Organization picker / first-run set-up (shown when no organization is open) ---------- */
function vPicker(m){
  const orgs=(CLUB&&CLUB.orgs||[]).filter(x=>!x.archived&&allowedOrg(x.id)), club=Object.assign({},CLUB_META,{name:CLUB&&CLUB.name||CLUB_META.name,crest:CLUB&&CLUB.crest||CLUB_META.crest});
  const card=(id,x,sub)=>`<button class="orgcard" data-org="${esc(id)}">${crestHTML(x)}<div class="cell2"><b>${esc(x.name)}</b><small>${esc(sub)} · ${esc(orgURL(id))}</small></div>${I.chev}</button>`;
  const unknown=ORG_ID&&ORG_ID!=='club'&&!orgMeta(ORG_ID)&&!db?`<div class="banner">There is no organization at ${esc(orgURL(ORG_ID))}. Pick one below.</div>`:'';
  const grp=(k,empty)=>{ const l=orgs.filter(x=>x.kind===k); return l.length?l.map(x=>card(x.id,x,ORG_KINDS[k]+(x.short?' · '+x.short:''))).join(''):`<p class="muted" style="margin:0;font-size:13.5px">${empty}</p>`; };
  m.innerHTML=`<div class="phead"><div><div class="fs light"><img src="flagstick-crest.svg" alt=""><div><b>FLAGSTICK</b><small>GOLF SOFTWARE</small></div></div><h1 class="h2" style="margin:0 0 4px">${esc(club.name)}</h1><p class="sub">Choose what to work on. Each organization has its own hub; the club keeps the member directory.</p></div></div><div class="rule"></div>
  ${unknown}<div class="orgs">${SCOPED?'':card('club',club,'Club hub · member directory · club tournaments · organizations')}
    ${hasModule('associations')?`<h2 class="h2" style="margin-top:10px">Associations</h2>${grp('association','No associations yet — create one in the club hub under Organizations.')}`:''}
    ${hasModule('groups')?`<h2 class="h2" style="margin-top:10px">Small groups</h2>${grp('group','No small groups yet — create one in the club hub under Organizations.')}`:''}</div>`;
  m.querySelectorAll('[data-org]').forEach(b=>b.onclick=()=>chooseOrg(b.dataset.org));
}
function vSetup(m){
  m.innerHTML=head('Set up the club hub','This is the first time the club hub has been opened on this database.')+`
  <div class="card pad" style="max-width:680px;display:flex;flex-direction:column;gap:14px">
    <p style="margin:0">The club starts with an empty directory and the three associations (MGA, LGA, SMGA) registered. Import the club's roster from the Directory page, then build out each organization from its own hub.</p>
    <div class="actions"><button class="btn pri" id="suEmpty">Set up the club</button></div>
    <p class="hint" id="suMsg" aria-live="polite"></p></div>`;
  const msg=$('suMsg');
  $('suEmpty').onclick=async()=>{ $('suEmpty').disabled=true;
    try{ const C=docState('club',CLUB_META); C.db=normalize(null,CLUB_META); C.db.orgs=clone(DEFAULT_ORGS); CLUB=C.db; await putDoc('club',clone(C.db)); setupNeeded=false; watchDoc(C); chooseOrg('club'); }catch(e){ $('suEmpty').disabled=false; msg.textContent=e.message||'That didn’t work'; } };
}
/* ---------- Organizations (club hub) ---------- */
function vOrgs(m){
  if(!isClub()){ go('dash'); return; }
  const cols='grid-template-columns:48px minmax(0,1fr) 120px 100px 76px';
  const row=x=>`<div class="tr click" data-o="${esc(x.id)}" style="${cols}">${crestHTML(x,'sm')}<div class="cell2"><b>${esc(x.name)}</b><small>${esc(x.short||'')} · ${esc(orgURL(x.id))}</small></div><span class="muted">${ORG_KINDS[x.kind]||x.kind}</span><span>${x.archived?'<span class="chip">Archived</span>':'<span class="chip ok">Active</span>'}</span><span style="display:flex;gap:6px;justify-content:flex-end"><button class="ib" data-oe="${esc(x.id)}" aria-label="Edit ${esc(x.name)}">${I.edit}</button><span class="ib" aria-hidden="true">${I.chev}</span></span></div>`;
  const grp=k=>CLUB.orgs.filter(x=>x.kind===k).map(row).join('')||'<div class="tr"><span class="muted">None yet.</span></div>';
  const offNote=k=>` <span class="chip inact">not in your plan</span>`;
  m.innerHTML=head('Organizations','Associations and small groups inside the club. Each has its own hub; their members come from the club directory.',(hasModule('groups')?btn('New small group','oGrp','',I.plus):'')+(hasModule('associations')?btn('New association','oAssoc','pri',I.plus):''))+`
  ${!hasModule('associations')||!hasModule('groups')?`<div class="banner">${[!hasModule('associations')?'Associations':'',!hasModule('groups')?'Small groups':''].filter(Boolean).join(' and ')} are not part of this club’s Flagstick subscription; their hubs are closed and their data kept. Contact Flagstick to add the module.</div>`:''}`+`
  <div class="card" style="overflow:hidden"><div class="cardhead"><h2 class="h2">Associations</h2></div><div class="t">${grp('association')}</div></div>
  <div class="card" style="overflow:hidden"><div class="cardhead"><h2 class="h2">Small groups</h2></div><div class="t">${grp('group')}</div></div>
  `;
  m.querySelectorAll('[data-o]').forEach(r=>r.onclick=()=>chooseOrg(r.dataset.o));   // the row opens that organization's hub
  m.querySelectorAll('[data-oe]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); editOrg(CLUB.orgs.find(x=>x.id===b.dataset.oe)); });
  if($('oGrp')) $('oGrp').onclick=()=>editOrg(null,'group'); if($('oAssoc')) $('oAssoc').onclick=()=>editOrg(null,'association');
}
/* ---------- Game library (club hub): which games the club makes available to its organizations ---------- */
function vLibrary(m){
  if(!isClub()){ go('dash'); return; }
  CLUB.games=CLUB.games||{disabled:{}}; const dis=CLUB.games.disabled=CLUB.games.disabled||{};
  const cat=gameCatalog(), groups=[...new Set(cat.map(g=>g.group))], on=cat.filter(g=>!dis[g.id]).length;
  m.innerHTML=head('Game library',`Every game the hub can score. Switch a game off here and it disappears from the pickers in every association and small group. ${on} of ${cat.length} on. The math behind each game is in docs/formats.md.`,btn('Turn everything on','libAll',''))+
    groups.map(gr=>`<div class="card" style="overflow:hidden"><div class="cardhead"><h2 class="h2">${esc(gr)}</h2><span class="muted">${cat.filter(g=>g.group===gr&&!dis[g.id]).length} of ${cat.filter(g=>g.group===gr).length} on</span></div><div class="t">
      ${cat.filter(g=>g.group===gr).map(g=>`<div class="tr" style="grid-template-columns:52px minmax(0,1.3fr) minmax(0,2fr) 170px"><label class="check" style="margin:0"><input type="checkbox" data-lib="${g.id}"${dis[g.id]?'':' checked'} aria-label="${esc(g.name)} on"></label><div class="cell2"><b>${esc(g.name)}</b><small>${g.sizes?'Teams of '+g.sizes.join(', '):g.side?'Side game':g.tool?'Tool':'Individual'}${g.manual?' · entered by hand':''}</small></div><span style="font-size:13px">${esc(g.desc||'')}</span><span class="muted" style="font-size:12.5px">${g.hcp?'Allowance: '+esc(g.hcp):''}</span></div>`).join('')}</div></div>`).join('');
  m.querySelectorAll('[data-lib]').forEach(c=>c.onchange=()=>{ if(c.checked) delete dis[c.dataset.lib]; else dis[c.dataset.lib]=true; persist(); render(); });
  $('libAll').onclick=()=>{ CLUB.games.disabled={}; persist(); render(); toast('Every game is on'); };
}
function editOrg(o,kind){
  kind=o?o.kind:kind;
  openDrawer({kicker:ORG_KINDS[kind],title:o?o.name:'New '+ORG_KINDS[kind].toLowerCase(),
    body:field('Name','ogN',o?.name||'',{ph:kind==='group'?'e.g. The Misfits':'e.g. Ladies’ Golf Association'})+pair(field('Short name','ogS',o?.short||'',{ph:kind==='group'?'e.g. Misfits':'e.g. LGA'}),o?field('Address id','ogI',o.id,{disabled:true}):field('Address id','ogI','',{ph:'letters and digits, e.g. misfits'}))+
      (o?'':`<p class="hint">The id becomes the address (${esc(orgURL('misfits'))}) and can’t change later. Leave it blank to use the short name.</p>`)+
      (o?`<label class="check"><input type="checkbox" id="ogA"${o.archived?' checked':''}>Archived — hidden from the picker; its data is kept</label>`:'')+
      (o&&CLOUD&&sessionOK&&!KEYMODE?`<div class="fld" style="margin-top:6px"><span class="lbl">Admin links</span>${adminLinksBlock(o)}</div>`:''),
    wire:r=>{ if(o&&CLOUD&&sessionOK&&!KEYMODE) adminLinks(r,o); },
    save:()=>{ const name=fv('ogN'); if(!name){ toast('Give it a name'); return false; }
      if(o){ Object.assign(o,{name,short:fv('ogS'),archived:$('ogA').checked}); delete o.hubRow; return; }
      let id=(fv('ogI')||fv('ogS')||name).toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,24);
      if(!id||id==='club'||id==='main'||CLUB.orgs.some(x=>x.id===id)){ toast('That address id is taken — choose another'); return false; }
      CLUB.orgs.push({id,kind,name,short:fv('ogS')}); toast(name+' created — open it from the organization picker'); }});
}

/* admin links for one organization: the list (from hub_keys), revoke, and create — the key itself is shown once */
function adminLinksBlock(o){ return `<div class="mini" id="ogKeys"><div class="mr"><span class="muted">Loading…</span></div></div>
        <div style="display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap"><input class="inp" id="ogKL" placeholder="Who it’s for, e.g. Dave (organizer)" aria-label="Link label" style="flex:1 1 180px"><button class="btn sm" type="button" id="ogNewKey">${I.plus}New admin link</button></div>
        <div id="ogKeyNew"></div><p class="hint">Whoever opens an admin link runs the ${esc(o.short||o.name)} hub without the board password — and can reach nothing else in the club (they see the directory and can add people to it). One link per person, so one can be revoked without the others. Revoke here at any time.</p>`; }
/* the same block as a card on the organization's own hub (a group's Members page, an association's Board page) — so a
   link can be made from a phone without going back to the club hub's Organizations editor */
function adminLinksCard(m,o){ if(!o||!CLOUD||!sessionOK||KEYMODE||SCOPED) return; const card=document.createElement('div'); card.className='card pad'; card.style.marginTop='18px';
  card.innerHTML=`<div class="cardhead" style="padding:0 0 10px;border:0"><div><h2 class="h2">Admin links</h2><span class="muted">Let someone run the ${esc(o.short||o.name)} hub from their phone without the board password.</span></div></div>`+adminLinksBlock(o);
  m.appendChild(card); adminLinks(card,o); }
async function adminLinks(r,o){
  const L=r.querySelector('#ogKeys'), N=r.querySelector('#ogKeyNew');
  const list=async()=>{ const {data,error}=await tq(sb.from('hub_keys').select('id,label,created_at,revoked_at')).eq('org_id',o.id);
    if(error){ L.innerHTML=`<div class="mr"><span class="muted">${/relation|does not exist/i.test(error.message)?'Run admin-links-setup.sql in Supabase to turn on admin links.':esc(error.message)}</span></div>`; return; }
    const live=(data||[]).filter(k=>!k.revoked_at).sort((a,b)=>(a.created_at||'').localeCompare(b.created_at||''));
    L.innerHTML=live.length?live.map(k=>`<div class="mr" style="grid-template-columns:minmax(0,1fr) auto"><span>${esc(k.label||'Admin link')} <span class="muted">· ${new Date(k.created_at).toLocaleDateString()}</span></span><button class="btn sm" type="button" data-revoke="${k.id}">Revoke</button></div>`).join(''):'<div class="mr"><span class="muted">No admin links yet.</span></div>';
    L.querySelectorAll('[data-revoke]').forEach(b=>b.onclick=async()=>{ if(!confirm('Revoke this link? It stops working right away.')) return; const {error:e}=await sb.from('hub_keys').update({revoked_at:new Date().toISOString()}).eq('id',b.dataset.revoke); if(e) toast(e.message); else { toast('Link revoked'); list(); } }); };
  r.querySelector('#ogNewKey').onclick=async()=>{ const b=r.querySelector('#ogNewKey'); b.disabled=true;
    try{ const res=await newAdminLink(o,r.querySelector('#ogKL').value.trim()); r.querySelector('#ogKL').value='';
      N.innerHTML=`<div class="banner" style="margin-top:8px;display:flex;flex-direction:column;gap:6px"><b>Send this link to the organizer — it is shown only once.</b><code style="word-break:break-all;font-size:12.5px">${esc(res.url)}</code><div class="actions"><button class="btn sm" type="button" id="ogCopy">Copy link</button>${navigator.share?'<button class="btn sm pri" type="button" id="ogShareK">Send…</button>':''}</div></div>`;
      r.querySelector('#ogCopy').onclick=async()=>{ try{ await navigator.clipboard.writeText(res.url); toast('Link copied'); }catch(_){ prompt('Copy this link:',res.url); } };
      const shb=r.querySelector('#ogShareK'); if(shb) shb.onclick=()=>navigator.share({title:`${o.short||o.name} hub — admin link`,text:`Your admin link for the ${o.short||o.name} hub (keep it private):`,url:res.url}).catch(()=>{}); list(); }
    catch(e){ toast(e.message||'Could not create the link'); } b.disabled=false; };
  list();
}
async function sha256hex(s){ const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)); return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join(''); }
async function newAdminLink(o,label){
  if(!crypto.subtle) throw new Error('This browser cannot create links (needs https)');
  const token=newToken()+newToken().slice(0,8), hash=await sha256hex(token);
  if(!(await fetchRow(o.id))) await putDoc(o.id,normalize(null,o));              // the organizer's hub must exist before the link is used
  const {error}=await sb.from('hub_keys').insert(trow({org_id:o.id,key_hash:hash,label:label||''}));
  if(error) throw new Error(/relation|does not exist/i.test(error.message)?'Run admin-links-setup.sql in Supabase first':error.message);
  return {token,url:(HTTP?SITE_BASE+encodeURIComponent(o.id):location.href.split('#')[0].split('?')[0]+'?org='+o.id)+'#key='+token};
}

/* ---------- Dashboard ---------- */
function vDash(m){
  if(db.kind==='group'&&typeof vGroupDash==='function') return vGroupDash(m);
  const sc=scalc(Y()), next=sc.ts.map(x=>x.t).filter(t=>{const d=daysOut(t);return d!==null&&d>=0;})[0];
  const withBudget=sc.ts.filter(x=>x.c.revenue||x.c.expenses).length;
  const cols='grid-template-columns:minmax(150px,2fr) 90px 100px 100px 96px';
  const attention=[];
  for(const {t,c} of sc.ts){
    const owed=t.sponsors.filter(s=>n0(s.pledged)>spPaid(s)+0.004);
    if(owed.length) attention.push([fmt(sum(owed,s=>n0(s.pledged)-spPaid(s))),`${esc(t.name)}: ${owed.length} sponsor${owed.length>1?'s':''} still owe money`,'warn',t.id]);
  }
  const ms=members(), unpaid=isClub()?0:ms.filter(x=>x.status!=='Inactive'&&memberDues(Y(),x.id)<n0(sc.s.dues.amount)).length;
  if(ms.length&&unpaid&&sc.s.duesPayments.length) attention.push([String(unpaid),`member${unpaid>1?'s have':' has'} not paid full ${Y()} dues`,'warn',null]);
  m.innerHTML=head(isClub()?`${Y()}`:`${Y()} Season`,esc(CLUB.name||CLUB_META.name)+(isClub()?'':' · '+esc(orgName())),(isClub()?yearBar(false):'')+btn('New tournament','dNew','pri',I.plus))+(typeof fundDashThermos==='function'?fundDashThermos():'')+`
  <div class="grid g4">
    ${kpi(isClub()?'Net (projected)':'Season net (projected)',fmtS(sc.projected),`Actuals for ${sc.past.length} completed · budget for ${sc.upcoming.length} upcoming`,netCls(sc.projected))}
    ${kpi('Next up',next?dayShort(next,0)||'TBD':'—',next?`${esc(next.name)} · ${daysOut(next)===0?'today':daysOut(next)+' days out'}`:'No upcoming tournaments')}
    ${kpi('Sponsor money received',fmt(sc.received),`of ${fmt(sc.pledged)} pledged this ${isClub()?'year':'season'}`)}
    ${kpi(isClub()&&typeof isNonprofit==='function'&&isNonprofit()?'Contacts':'Members',String(sc.active),isClub()?(typeof isNonprofit==='function'&&isNonprofit()?'people on the list':'active in the club directory'):`active · ${db.board.filter(b=>b.memberId).length} on the board`)}
  </div>
  <div class="split">
    <div class="card" style="overflow:hidden">
      <div class="cardhead"><h2 class="h2">Tournaments</h2><button class="btn sm" data-go="tournaments">View all</button></div>
      ${sc.ts.length?`<div class="tw"><div class="t" style="min-width:520px">
      <div class="tr th" style="${cols}"><span>Tournament</span><span>Dates</span><span class="r">Revenue</span><span class="r">Expenses</span><span class="r">Net</span></div>
      ${sc.ts.map(({t,c})=>`<div class="tr num click" data-open="${t.id}" style="${cols}"><div class="cell2"><b class="trunc" style="color:var(--navy)">${esc(t.name)}</b><small>${t.days} day${t.days>1?'s':''} · ${esc(t.status||'Planning')}</small></div><span>${dateRange(t).replace(/, \d{4}$/,'')}</span><span class="r">${fmt(c.revenue)}</span><span class="r">${fmt(c.expenses)}</span><b class="r ${netCls(c.net)}">${fmtS(c.net)}</b></div>`).join('')}
      <div class="tr tot num" style="${cols}"><span>Tournaments total</span><span></span><span class="r">${fmt(sc.tRev)}</span><span class="r">${fmt(sc.tExp)}</span><span class="r ${netCls(sc.tRev-sc.tExp)}">${fmtS(sc.tRev-sc.tExp)}</span></div>
      </div></div>`:`<div class="empty"><b>No tournaments yet</b><span>Add the ${isClub()?'year':'season'}’s first event.</span><div class="actions"><button class="btn pri" id="dNew2">${I.plus}New tournament</button></div></div>`}
    </div>
    <div style="display:flex;flex-direction:column;gap:20px">
      ${typeof liveBoardCard==='function'?liveBoardCard():''}
      ${isClub()?acrossClubCard():''}
      <div class="card pad" style="display:flex;flex-direction:column;gap:12px"><h2 class="h2">Needs attention</h2>
        ${attention.length?attention.map(([c,txt,k,id])=>`<div style="display:flex;gap:10px;align-items:flex-start;font-size:13.5px"><span class="chip ${k}">${c}</span><span>${id?`<a href="#" data-open="${id}">${txt}</a>`:txt}</span></div>`).join(''):'<span class="muted">Nothing outstanding.</span>'}
      </div>
      ${isClub()&&typeof isNonprofit==='function'&&isNonprofit()?'':`<div class="card pad" style="display:flex;flex-direction:column;gap:12px"><div style="display:flex;justify-content:space-between;align-items:center"><h2 class="h2">Board</h2><button class="btn sm" data-go="board">Manage</button></div>
        ${db.board.filter(b=>b.memberId).map(b=>{const mm=memberById(b.memberId);return `<div style="display:flex;align-items:center;gap:10px"><span class="av">${initials(mm)}</span><div class="cell2"><b>${esc(memberName(mm))}</b><small>${esc(b.role)}</small></div></div>`;}).join('')||'<span class="muted">No seats filled yet. Add members, then fill seats on the Board page.</span>'}
      </div>`}
    </div>
  </div>`;
  wireCommon(m);
  const n1=$('dNew'),n2=$('dNew2'); if(n1) n1.onclick=editNewTournament; if(n2) n2.onclick=editNewTournament;
}
function wireCommon(root){
  root.querySelectorAll('[data-open]').forEach(e=>e.onclick=ev=>{ev.preventDefault(); go('tournament',{tid:e.dataset.open,ttab:'budget'});});
  root.querySelectorAll('[data-go]').forEach(e=>e.onclick=()=>go(e.dataset.go));
}

/* ---------- Tournaments list ---------- */
/* every organization's tournaments this season, for the club's calendar (names, dates, fields — never their money) */
function clubCalendar(y){ const out=[]; for(const {meta,db:od} of orgDocs()) for(const t of od.tournaments||[]) if(t.season===y) out.push({t,org:meta}); return out.sort((a,b)=>(a.t.startDate||'9').localeCompare(b.t.startDate||'9')); }
function acrossClubCard(){
  const up=clubCalendar(Y()).filter(x=>{ const d=daysOut(x.t); return x.t.status!=='Complete'&&(d===null||d>=0); }).slice(0,6);
  return `<div class="card pad" style="display:flex;flex-direction:column;gap:12px"><div style="display:flex;justify-content:space-between;align-items:center"><h2 class="h2">Across the club</h2><button class="btn sm" data-go="tournaments">Calendar</button></div>
    ${up.length?up.map(x=>`<div style="display:flex;gap:10px;align-items:center;font-size:13.5px"><span class="chip navy">${esc(x.org.short||x.org.name)}</span><div class="cell2" style="min-width:0"><b class="trunc">${esc(x.t.name)}</b><small>${dateRange(x.t)}${x.t.field.length?' · '+x.t.field.length+' signed up':''}</small></div></div>`).join(''):'<span class="muted">No association or small-group tournaments coming up.</span>'}</div>`;
}
function orgTournamentsCard(){
  const all=clubCalendar(Y()); if(!orgDocs().length) return '';
  const cols='grid-template-columns:minmax(160px,2fr) 110px 150px 80px 110px 110px 120px';
  return `<div class="card" style="overflow:hidden;margin-top:20px"><div class="cardhead"><h2 class="h2">Association and small-group tournaments</h2><span class="muted" style="font-size:13px">Run in their own hubs · the club sees the calendar and the fields</span></div>
    ${all.length?`<div class="tw"><div class="t"><div class="tr th" style="${cols}"><span>Tournament</span><span>Organization</span><span>Dates</span><span>Length</span><span>Field</span><span>Status</span><span></span></div>
    ${all.map(({t,org})=>`<div class="tr num" style="${cols}"><div class="cell2"><b class="trunc" style="color:var(--navy)">${esc(t.name)}</b><small>${esc(t.venue||'')}</small></div><span><span class="chip navy">${esc(org.short||org.name)}</span></span><span>${dateRange(t)}</span><span class="muted">${t.days} day${t.days>1?'s':''}</span><span>${t.field.length?t.field.length+' signed up':'—'}</span><span>${statusChip(t)}</span><span><button class="btn sm" data-org="${esc(org.id)}">Open ${esc(org.short||'hub')} hub</button></span></div>`).join('')}
    </div></div>`:'<div class="tr"><span class="muted">Nothing on their calendars this season.</span></div>'}</div>`;
}
function vTournaments(m){
  const all=seasonTournaments(Y()), now=all.filter(t=>{const d=daysOut(t);return view.tfilter==='All'||(view.tfilter==='Upcoming'?(d===null||d>=0)&&t.status!=='Complete':t.status==='Complete'||(d!==null&&d<0));});
  const cols='grid-template-columns:minmax(160px,2fr) 150px 80px 110px 150px 110px 40px';
  m.innerHTML=head('Tournaments',isClub()?`The club’s own events on the ${Y()} calendar, and what every association and small group has planned.`:`Every event on the ${Y()} calendar. Each budget rolls up into the season.`,btn('New tournament','tNew','pri',I.plus))+`
  <div class="tabs">${['All','Upcoming','Completed'].map(f=>`<button class="tab${view.tfilter===f?' on':''}" data-f="${f}">${f}${f==='All'?' · '+all.length:''}</button>`).join('')}</div>
  <div class="card" style="overflow:hidden">${now.length?`<div class="tw"><div class="t">
    <div class="tr th" style="${cols}"><span>Tournament</span><span>Dates</span><span>Length</span><span>Field</span><span>Sponsors</span><span class="r">Net</span><span></span></div>
    ${now.map(t=>{const c=tcalc(t);return `<div class="tr num click" data-open="${t.id}" style="${cols}"><div class="cell2"><b class="trunc" style="color:var(--navy)">${esc(t.name)}</b><small>${esc(t.venue||'')}</small></div><span>${dateRange(t)}</span><span class="muted">${t.days} day${t.days>1?'s':''}</span><span>${t.field.length?t.field.length+' signed up':c.players?c.players+' planned':'—'}</span><span>${t.sponsors.length?fmt(c.received)+' of '+fmt(c.pledged):'—'}</span><b class="r ${netCls(c.net)}">${fmtS(c.net)}</b><span class="ib">${I.chev}</span></div>`;}).join('')}
  </div></div>`:`<div class="empty"><b>Nothing here yet</b><span>Create a tournament to start its schedule, field and budget.</span></div>`}</div>${isClub()?orgTournamentsCard():''}`;
  m.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{view.tfilter=b.dataset.f;render();});
  m.querySelectorAll('[data-org]').forEach(b=>b.onclick=()=>chooseOrg(b.dataset.org));
  $('tNew').onclick=editNewTournament; wireCommon(m);
}
function editNewTournament(){
  const prev=db.tournaments.filter(t=>t.season!==Y()||true).sort((a,b)=>(b.startDate||'').localeCompare(a.startDate||''));
  openDrawer({kicker:`${Y()} season`,title:'New tournament',saveLabel:'Create tournament',
    body:field('Name','nName','',{ph:'e.g. Member-Guest'})+
      `<div class="fld"><span class="lbl">Length</span>${seg('nDays',[[1,'1 day'],[2,'2 days'],[3,'3 days']],1)}</div>`+
      pair(field('Start date','nStart','',{type:'date'}),field('Venue','nVenue','Walnut Creek Country Club'))+
      pair(field('Entry fee per player','nFee','',{type:'number',ph:'$'}),field('Skins / day money per player','nSkins','',{type:'number',ph:'$ (optional)'}))+
      pair(field('Expected players','nPlayers','',{type:'number',hint:'Used for the budget until the field is entered.'}),field('Players per team','nTeam',2,{type:'select',options:[[1,'Individual'],[2,'2-person teams'],[3,'3-person teams'],[4,'4-person teams'],[5,'5-person teams'],[6,'6-person teams']]}))+
      field('Partner handicap differential cap','nDiff',0,{type:'select',options:[[0,'Off'],[8,'8 strokes'],[10,'10 strokes'],[12,'12 strokes']],hint:'With a cap, the higher partner’s index is pulled down to the lower index + cap before course handicaps (a +2 with a 10 plays as +2 and 8 under a 10-stroke cap).'})+
      featuresHTML('nf',{budget:true})+
      field('Golf Genius event (optional)','nGG','',{ph:'Event name or link, for syncing signups later'})+
      field('Start from','nCopy','',{type:'select',options:[['','Blank tournament']].concat(prev.map(t=>[t.id,`Copy ${t.name} (${t.season})`])),hint:'Copying brings over meals, events, sponsor tiers, income and expense lines — actuals, payments and the field are cleared.'}),
    wire:r=>wireSeg(r,'nDays'),
    save:()=>{
      const name=fv('nName'); if(!name){ toast('Give the tournament a name'); return false; }
      const days=+$('nDays').dataset.val||1; const src=db.tournaments.find(t=>t.id===fv('nCopy'));
      let t=newTournament({season:(isClub()&&/^\d{4}-/.test(fv('nStart')))?fv('nStart').slice(0,4):Y(),name,days,startDate:fv('nStart'),venue:fv('nVenue'),entryFee:fnum('nFee'),skinsFee:fnum('nSkins'),plannedPlayers:fnum('nPlayers'),teamSize:+fv('nTeam'),ggEvent:fv('nGG'),features:readFeatures('nf'),hcpDiff:+fv('nDiff')||0});
      if(src) copyStructure(src,t);
      if(typeof isNonprofit==='function'&&isNonprofit()) t.features=Object.assign({},NONPROFIT_FEATURES,t.features.calcutta?{}:{});   // a charity tournament: gifts to the places, the 50/50, no Calcutta
      db.tournaments.push(t); if(typeof fundForTournament==='function'&&typeof fundOn==='function'&&fundOn()&&isNonprofit()) fundForTournament(t); view.tid=t.id; view.page='tournament'; view.ttab=t.features.meals?'meals':'field'; toast('Tournament created');
    }});
}
function copyStructure(src,t){
  const re=a=>(a||[]).map(x=>Object.assign(clone(x),{id:uid()}));
  t.tiers=re(src.tiers); t.goal=src.goal;
  t.dayItems=[0,1,2].map(i=>i<t.days?re(src.dayItems[i]).map(x=>{x.actual=0; if(x.menu) x.menu.items=re(x.menu.items); return x;}):[]);
  t.income=re(src.income).map(x=>(x.actual=0,x)); t.perPlayer=re(src.perPlayer).map(x=>(x.actual=0,x)); t.lines=re(src.lines).map(x=>(x.actual=0,x));
  t.sponsors=src.sponsors.map(s=>({id:uid(),company:s.company,contact:s.contact,phone:s.phone,email:s.email,tier:s.tier,pledged:0,committee:s.committee,notes:'',payments:[]}));
  t.schedule=clone(src.schedule||[]);
  if(!t.entryFee) t.entryFee=src.entryFee; if(!t.skinsFee) t.skinsFee=src.skinsFee;
}

/* ---------- Tournament detail ---------- */
const TT=[['overview','Overview'],['meals','Meals & events'],['field','Field'],['sponsors','Sponsors'],['budget','Budget']];
/* optional tabs per tournament (Overview, Field, Check-in and Rounds & results are always on) */
const TOURNEY_FEATURES=[['meals','Meals & events'],['sponsors','Sponsors'],['budget','Budget'],['checklist','Checklist'],['calcutta','Calcutta'],['raffle','50/50 Drawing']];
const tFeatures=t=>t.features||{};
const tournamentTabs=t=>TT.filter(([k])=>(!(k in tFeatures(t))||tFeatures(t)[k])&&!(k==='raffle'&&isClub())&&!(k==='comms'&&(KEYMODE||typeof tComms!=='function'))&&!(k==='skins'&&!(typeof tSkinsOn==='function'&&tSkinsOn(t))));   /* Skins payouts: only while a round carries a skins competition */
const featuresHTML=(pre,cur)=>`<div class="fld"><span class="lbl">What this tournament uses</span><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 14px">${TOURNEY_FEATURES.filter(([k])=>!(k==='raffle'&&isClub())).map(([k,l])=>`<label class="check" style="font-weight:400"><input type="checkbox" id="${pre}${k}"${cur[k]?' checked':''}>${l}</label>`).join('')}</div><p class="hint">Registration (Field), Check-in and Rounds & results are always there. Turn on the Calcutta, sponsors, meals or the drawing only for the tournaments that have them.</p></div>`;
const readFeatures=pre=>Object.fromEntries(TOURNEY_FEATURES.map(([k])=>[k,!!($(pre+k)&&$(pre+k).checked)]));
function vTournament(m){
  const t=T(); if(!t){ go('tournaments'); return; }
  if(typeof ensureTournamentScoring==='function'&&ensureTournamentScoring(t)) persist();   // live scoring exists for every tournament
  if(typeof signupSync==='function') signupSync(t);   // the registration page: republish when it would differ, take in new entries
  const tabs=tournamentTabs(t);
  if(!tabs.some(x=>x[0]===view.ttab)) view.ttab='overview';
  m.innerHTML=`<div class="crumb"><button data-go="tournaments">Tournaments</button><span class="muted">/</span><span class="muted">${esc(t.name)}</span></div>
  <div class="phead"><div><h1 class="h1">${esc(t.name)}</h1>
    <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><span class="chip navy">${t.days} day${t.days>1?'s':''}</span><span class="chip">${dateRange(t)}</span><span class="chip">${tcalc(t).players} players ${t.budgetBasis==='field'?'in field':'planned'}</span>${statusChip(t)}</div></div>
    <div class="actions"><button class="btn" id="tEdit">${I.edit}Tournament details</button></div></div>
  <div class="tabs">${tabs.map(([k,l])=>`<button class="tab${view.ttab===k?' on':''}" data-tab="${k}">${l}</button>`).join('')}</div>
  <div id="tbody" style="display:flex;flex-direction:column;gap:20px"></div>`;
  wireCommon(m);
  m.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{view.ttab=b.dataset.tab;render();});
  { const tb=m.querySelector('.tabs'), on=tb&&tb.querySelector('.tab.on'); if(on){ const a=on.getBoundingClientRect(), c=tb.getBoundingClientRect(); if(a.left<c.left||a.right>c.right) tb.scrollLeft+=a.left-c.left-(c.width-a.width)/2; } }   /* the tab bar scrolls sideways on a phone: keep the open tab in sight */
  $('tEdit').onclick=()=>editTournament(t);
  ({overview:tOverview,meals:tMeals,field:tField,sponsors:tSponsors,budget:tBudget,calcutta:tCalcutta,checklist:tChecklist,checkin:tCheckin,raffle:tRaffle,rounds:tRounds,comms:typeof tComms==='function'?tComms:null,skins:typeof tSkins==='function'&&typeof tSkinsOn==='function'&&tSkinsOn(t)?tSkins:null}[view.ttab]||tOverview)($('tbody'),t);
}
function editTournament(t){
  const ev0=typeof tournamentRounds==='function'?tournamentRounds(t).map(roundEvent).find(Boolean):null, tee0=t.hcpTee||(ev0&&(hcpTeeOf(ev0)||ev0.defaultTee))||'White';
  openDrawer({kicker:'Tournament',title:'Tournament details',
    body:field('Name','eName',t.name)+
      `<div class="fld"><span class="lbl">Length</span>${seg('eDays',[[1,'1 day'],[2,'2 days'],[3,'3 days']],t.days)}<p class="hint">Shortening keeps the later days’ items but stops counting them.</p></div>`+
      pair(field('Start date','eStart',t.startDate,{type:'date'}),field('Venue','eVenue',t.venue))+
      `<div class="fld"><label class="lbl" for="eCourse">Course</label><select class="inp" id="eCourse">${courseOptionsHTML(t.course||homeCourseId())}</select><p class="hint">Where it is played: new rounds and flights start on this course (any flight or group can still differ). <b>Other course…</b> reaches the whole library — a tournament away from home.</p></div>`+
      field('Tees for handicaps','eHcpTee',tee0,{type:'select',options:teeNamesFor([t.course||homeCourseId()],tee0),hint:'Every player’s course handicap, in every round, is figured from this tee — whatever tee box a team plays on a hole. One player can differ on the round’s Field step.'})+
      pair(field('Tee box challenge','eMix',teeMixText(teeMixOf(t)),{ph:'e.g. 1 Gold, 3 Red, 3 White, 2 Blue',hint:'Optional: how many holes a team must play from each tee box. A rule, not a handicap — it prints on the rules sheet and the scorecards then show every tee’s yardages.'}),field('Counted','eMixPer',(teeMixOf(t)||{}).per||'nine',{type:'select',options:[['nine','On each nine'],['round','Over the round']]}))+
      field('Tee boxes on live scoring','eMixTrack',teeMixOf(t)?(t.teeMix.track?'on':'off'):'on',{type:'select',options:[['on','Teams mark the tee box played on every hole — a box can’t be picked more often than the challenge allows'],['off','Not asked — the challenge is on the honor system']],hint:'Only with a tee box challenge. On: the scoring page asks for the tee box before a hole takes a score, shows what is left on the nine, and the scorecard carries a tee box row.'})+
      pair(field('Entry fee per player','eFee',t.entryFee,{type:'number'}),field('Skins / day money per player','eSkins',t.skinsFee,{type:'number'}))+
      field('Budget player count from','eBasis',t.budgetBasis,{type:'select',options:[['planned','Planned count'],['field',`The field (${fieldSeats(t)} players now)`]],hint:'Switch to the field once signups close.'})+pair(field('Planned players','ePlayers',t.plannedPlayers,{type:'number'}),field('Players per team','eTeam',t.teamSize,{type:'select',options:[[1,'Individual'],[2,'2-person teams'],[3,'3-person teams'],[4,'4-person teams'],[5,'5-person teams'],[6,'6-person teams']]}))+
      pair(field('Status','eStatus',t.status,{type:'select',options:['Planning','Open for signups','Complete']}),field('Sponsorship goal','eGoal',t.goal,{type:'number'}))+
      field('Open seats on a team','eTbd',tbdSeatsOn(t)?'tbd':'open',{type:'select',options:[['tbd','Count as TBD players — teams are sold whole (sponsor packages)'],['open','Open — the shop pairs singles and the registration page fills them']],hint:'TBD: every seat of every team is a player in the field and the budget, named or not. Open: a short team is still looking for players.'})+
      field('Partner handicap differential cap','eDiff',t.hcpDiff||0,{type:'select',options:[[0,'Off'],[8,'8 strokes'],[10,'10 strokes'],[12,'12 strokes']],hint:'The higher partner’s index is pulled down to the lower index + cap before course handicaps are worked out.'})+
      pair(field('Places paid','ePlaces',t.placesPaid||0,{type:'number',hint:'How many places pay out.'}),field('How it pays','ePayHow',t.payoutNote||'',{ph:'e.g. 1st and 2nd net, per flight'}))+
      field('Sign-up questions','eQs',(t.fieldQuestions||[]).map(q=>q.label).join('\n'),{type:'textarea',hint:'One question per line, answered yes / no by each player on the registration page and kept on the field (e.g. "Playing the morning blind draw?"). A round can be limited to the players who said yes.'})+
      (typeof pointsOn==='function'&&pointsOn()?field('Season points',"ePoints",t.points==null?'':t.points,{type:'number',ph:String(pointsRules().play),hint:`What playing this tournament is worth toward the Top ${pointsRules().top}. Blank = the rule's ${pointsRules().play}; a major pays more; 0 = not a points event (the Top ${pointsRules().top} itself).`}):'')+field('Rule sheet','eRules',t.rules||'',{type:'textarea',hint:'One rule per line. A line in CAPITALS starts a section (SPECIAL HOLES); “Hole #7 - Worst Drive: Use the team’s worst drive…” prints the part before the colon in bold. The rules sheet (PDF) adds the format, the handicap tees and the tee box challenge by itself; the registration page shows these too.'})+
      featuresHTML('ef',tFeatures(t))+field('Golf Genius event','eGG',t.ggEvent)+field('Notes','eNotes',t.notes,{type:'textarea'}),
    wire:r=>{ wireSeg(r,'eDays'); wireCourseSelect(r.querySelector('#eCourse')); },
    save:()=>{ const mixT=parseTeeMix(fv('eMix'),[fv('eCourse')||t.course||homeCourseId()]), mixN=mixT.reduce((a,x)=>a+x.n,0), per=fv('eMixPer')==='round'?'round':'nine';
      if(fv('eMix').trim()&&!mixT.length){ toast('Write the tee box challenge as “1 Gold, 3 Red, 3 White, 2 Blue”'); return false; }
      if(mixT.length&&mixN!==(per==='round'?18:9)){ toast(`Those tee boxes add up to ${mixN} holes — ${per==='round'?'a round is 18':'a nine is 9'}`); return false; }
      const mixWas=JSON.stringify(t.teeMix||null);
      if(mixT.length){ t.teeMix={per,tees:mixT}; if(fv('eMixTrack')==='on') t.teeMix.track=true; } else delete t.teeMix;
      if(JSON.stringify(t.teeMix||null)!==mixWas) setTimeout(()=>hcpTeeEvents(null,t).forEach(e=>publishEvent(e)),0);   // the phones read the challenge from the published copy
      { const ht=fv('eHcpTee'); if(ht){ if(ht!==tee0) setHcpTee(null,ht,t); else { t.hcpTee=ht; hcpTeeEvents(null,t).forEach(e=>{ e.defaultTee=ht; }); } } }
      Object.assign(t,{name:fv('eName')||t.name,days:+$('eDays').dataset.val||t.days,startDate:fv('eStart'),venue:fv('eVenue'),course:fv('eCourse')||t.course||'',entryFee:fnum('eFee'),skinsFee:fnum('eSkins'),
      plannedPlayers:fnum('ePlayers'),budgetBasis:fv('eBasis'),teamSize:+fv('eTeam'),status:fv('eStatus'),goal:fnum('eGoal'),ggEvent:fv('eGG'),notes:fv('eNotes'),features:readFeatures('ef'),hcpDiff:+fv('eDiff')||0,placesPaid:fnum('ePlaces'),payoutNote:fv('ePayHow'),rules:fv('eRules'),tbdSeats:fv('eTbd')==='tbd'}); if($('ePoints')) t.points=fv('ePoints')===''?null:fnum('ePoints'); setFieldQuestions(t,fv('eQs')); if(isClub()&&/^\d{4}-/.test(t.startDate)) t.season=t.startDate.slice(0,4); toast('Saved'); },
    del:()=>{ if(!confirm(`Delete ${t.name} and everything in it?`)) return false; const i=db.tournaments.indexOf(t), copy=clone(t);
      db.tournaments.splice(i,1); view.page='tournaments'; toast('Tournament deleted',()=>{db.tournaments.splice(i,0,copy);persist();render();}); },delLabel:'Delete tournament'});
}

/* Overview */
function tOverview(el,t){
  const c=tcalc(t);
  el.innerHTML=`<div class="grid g4">${kpi('Budgeted net',fmtS(c.net),`${fmt(c.revenue)} in · ${fmt(c.expenses)} out`,netCls(c.net))}${kpi('Players',String(c.players),t.budgetBasis==='field'?'from the field':`planned · ${t.field.length} in the field so far`)}${kpi('Sponsors',fmt(c.pledged),`${fmt(c.received)} received`)}${kpi('Actual net so far',fmtS(c.netA),'from actuals entered')}</div>
  <div class="split"><div class="card" style="overflow:hidden"><div class="cardhead"><h2 class="h2">Schedule</h2><button class="btn sm" id="schAdd">${I.plus}Add</button></div>
    ${schedDays(t).map(di=>{const d=t.schedule.find(s=>s.day===di)||{items:[]};return `<div class="gh"><b>${dayLabel(t,di)}</b><span class="muted">${dayShort(t,di)}</span></div>${d.items.length?schedItems(d).map(i=>`<div class="tr click" data-sch="${di}|${i.id}" style="grid-template-columns:150px minmax(0,1fr)"><span class="muted num">${esc(i.time||'—')}</span><div class="cell2"><b>${esc(i.event)}</b>${i.notes?`<small>${esc(i.notes)}</small>`:''}</div></div>`).join(''):'<div class="tr"><span class="muted">Nothing scheduled.</span></div>'}`;}).join('')}
  </div>
  <div class="card pad" style="display:flex;flex-direction:column;gap:12px"><div style="display:flex;justify-content:space-between;align-items:center"><h2 class="h2">Open decisions</h2><button class="ib" id="decAdd" aria-label="Add decision">${I.plus}</button></div>
    ${t.decisions.length?t.decisions.map(d=>`<label class="check" style="align-items:flex-start;font-weight:400"><input type="checkbox" data-dec="${d.id}"${d.done?' checked':''}><span style="${d.done?'text-decoration:line-through;color:var(--muted)':''}">${esc(d.text)}</span></label>`).join(''):'<span class="muted">None.</span>'}
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:8px"><span class="lbl">Payouts & rules</span>${typeof rulesSheetPDF==='function'?`<button class="btn sm" id="tRulesPdf">Rules sheet</button>`:''}</div>
    ${t.placesPaid||t.payoutNote?`<p style="margin:0">${t.placesPaid?`<b>${+t.placesPaid} place${+t.placesPaid===1?'':'s'} paid</b>`:''}${t.placesPaid&&t.payoutNote?' · ':''}${esc(t.payoutNote||'')}</p>`:''}
    ${t.hcpTee||teeMixOf(t)?`<p style="margin:0" id="tTeeLine">${t.hcpTee?`Handicaps from the <b>${esc(t.hcpTee)}</b> tees`:''}${t.hcpTee&&teeMixOf(t)?' · ':''}${teeMixOf(t)?`Tee box challenge ${esc(teeMixPer(teeMixOf(t)))}: <b>${esc(teeMixText(teeMixOf(t)))}</b>`:''}</p>`:''}
    ${t.rules?ruleBlocksHTML(t.rules):'<span class="muted" style="font-size:13px">No rules typed yet — Tournament details → Rule sheet. The sheet still prints the format.</span>'}
    ${t.notes?`<div class="lbl" style="margin-top:8px">Notes</div><p style="margin:0;white-space:pre-wrap">${esc(t.notes)}</p>`:''}</div></div>`;
  el.querySelectorAll('[data-sch]').forEach(r=>r.onclick=()=>{const [di,id]=r.dataset.sch.split('|');editSched(t,+di,id);});
  $('schAdd').onclick=()=>editSched(t,0,null);
  { const rp=$('tRulesPdf'); if(rp) rp.onclick=e=>{ e.stopPropagation(); sheetAsk(rp,t); }; }
  el.querySelectorAll('[data-dec]').forEach(cb=>cb.onchange=()=>{t.decisions.find(d=>d.id===cb.dataset.dec).done=cb.checked;persist();render();});
  $('decAdd').onclick=()=>openDrawer({kicker:t.name,title:'Add decision',body:field('Decision to make','decT',''),save:()=>{const v=fv('decT'); if(!v) return false; t.decisions.push({id:uid(),text:v,done:false});}});
}
function editSched(t,di,id){
  const d=t.schedule.find(s=>s.day===di), it=id&&d?d.items.find(x=>x.id===id):null;
  openDrawer({kicker:t.name,title:it?'Edit schedule item':'Add schedule item',
    body:(parseD(t.startDate)?field('Date','sDate',dayDate(t,di),{type:'date'})+`<p class="hint" style="margin:-6px 0 12px">Any day — the reception the evening before, the awards dinner the night after. The golf is ${esc(dayShort(t,0))}${(t.days||1)>1?' – '+esc(dayShort(t,(t.days||1)-1)):''}.</p>`:field('Day','sDay',di,{type:'select',options:schedDays(t).map(i=>[i,dayLabel(t,i)])}))+pair(field('Time','sTime',it?.time||'',{ph:'e.g. 5:30pm'}),field('Event','sEvent',it?.event||''))+field('Notes','sNotes',it?.notes||'',{type:'textarea'}),
    save:()=>{ const nd=$('sDate')?dayOffset(t,fv('sDate')):+fv('sDay'); const data={time:fv('sTime'),event:fv('sEvent'),notes:fv('sNotes')}; if(!data.event){toast('Name the event');return false;} if(nd==null||isNaN(nd)){toast('Pick a date');return false;}
      if(it&&d) d.items=d.items.filter(x=>x!==it);
      let day=t.schedule.find(s=>s.day===nd); if(!day){ day={day:nd,label:'',items:[]}; t.schedule.push(day); }
      day.items.push(Object.assign(it||{id:uid()},data)); },
    del:it?()=>{ d.items=d.items.filter(x=>x!==it); }:null});
}

/* Meals & events (per day) */
function itemRow(t,it,di){
  const q=it.menu?`Menu · ${it.menu.items.length} items`:`${itemQty(t,it)}${it.qtyLink==='players'?' (players)':''} × ${fmt2(it.unitCost).replace('.00','')}`;
  return `<div class="tr num click bl" data-item="${di}|${it.id}"><div class="cell2"><span style="font-weight:500">${esc(it.item)} <span class="chip" style="height:20px;font-size:11px;margin-left:4px">${esc(it.kind||'Other')}</span></span>${it.menu?`<small>${it.menu.items.length} menu items · ${n0(it.menu.guests)} guests</small>`:it.notes?`<small class="trunc">${esc(it.notes)}</small>`:''}</div><span class="muted" style="font-size:13px">${q}</span><b class="r">${fmt(itemTotal(t,it))}</b><span class="r muted" style="font-size:12.5px">${tA(t,'item',it.id,it.actual)?fmt(tA(t,'item',it.id,it.actual))+' act.':''}</span><span class="ib" aria-hidden="true">${I.edit}</span></div>`;
}
function tMeals(el,t){
  const c=tcalc(t);
  el.innerHTML=[0,1,2].slice(0,t.days).map(di=>`<div class="card" style="overflow:hidden">
    <div class="cardhead"><div><h2 class="h2">${dayLabel(t,di)}</h2><span class="muted">${dayShort(t,di)} · ${t.dayItems[di].length} item${t.dayItems[di].length===1?'':'s'}</span></div><div class="actions"><b class="num" style="font-size:18px;color:var(--navy)">${fmt(c.dayTot[di])}</b><button class="btn sm" data-add="${di}">${I.plus}Add meal or event</button><button class="btn sm" data-addm="${di}">${I.plus}Add catered menu</button></div></div>
    <div class="tw"><div class="t bt">${t.dayItems[di].length?`<div class="tr th bl"><span>Item</span><span>How it’s priced</span><span class="r">Budget</span><span class="r">Actual</span><span></span></div>`+t.dayItems[di].map(it=>itemRow(t,it,di)).join(''):'<div class="empty" style="padding:22px">Nothing planned for this day yet.</div>'}</div></div></div>`).join('');
  wireItems(el,t);
}
function wireItems(el,t){
  el.querySelectorAll('[data-item]').forEach(r=>r.onclick=()=>{const [di,id]=r.dataset.item.split('|'); const it=t.dayItems[+di].find(x=>x.id===id); it.menu?editMenu(t,+di,it):editItem(t,+di,it);});
  el.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>editItem(t,+b.dataset.add,null));
  el.querySelectorAll('[data-addm]').forEach(b=>b.onclick=()=>editMenu(t,+b.dataset.addm,null));
}
function editItem(t,di,it){
  openDrawer({kicker:dayLabel(t,di),title:it?'Edit '+(it.kind||'item').toLowerCase():'Add meal or event',
    body:field('Item','iName',it?.item||'',{ph:'e.g. Lunch — club sandwiches'})+
      pair(field('Type','iKind',it?.kind||'Meal',{type:'select',options:ITEM_KINDS}),field('Day','iDay',di,{type:'select',options:[0,1,2].slice(0,t.days).map(i=>[i,dayLabel(t,i)])}))+
      `<div class="fld"><span class="lbl">Quantity</span>${seg('iLink',[['','Fixed number'],['players','Every player']],it?.qtyLink||'')}</div>`+
      pair(field('Quantity','iQty',it?(it.qtyLink?playersUsed(t):it.qty):'',{type:'number'}),field('Unit cost $','iCost',it?.unitCost??'',{type:'number'}))+
      `<div class="sumrows num"><div class="big"><span>Budget</span><span id="iTot">${fmt(it?itemTotal(t,it):0)}</span></div></div>`+
      actField('Actual $ (after the bill)','iAct',t.season,t.id,'item',it?.id,it?.actual)+field('Notes','iNotes',it?.notes||'',{type:'textarea'}),
    wire:r=>{ const upd=()=>{ const link=$('iLink').dataset.val; const q=link?playersUsed(t):fnum('iQty'); $('iQty').disabled=!!link; if(link) $('iQty').value=q; $('iTot').textContent=fmt(q*fnum('iCost')); };
      wireSeg(r,'iLink',upd); r.querySelector('#iQty').oninput=upd; r.querySelector('#iCost').oninput=upd; upd(); },
    save:()=>{ const name=fv('iName'); if(!name){toast('Name the item');return false;}
      const data={item:name,kind:fv('iKind'),qtyLink:$('iLink').dataset.val,qty:fnum('iQty'),unitCost:fnum('iCost'),actual:fnum('iAct'),notes:fv('iNotes')};
      const nd=+fv('iDay'); if(it){ t.dayItems[di]=t.dayItems[di].filter(x=>x!==it); t.dayItems[nd].push(Object.assign(it,data)); } else t.dayItems[nd].push(Object.assign({id:uid()},data)); },
    del:it?()=>{ const i=t.dayItems[di].indexOf(it); t.dayItems[di].splice(i,1); toast('Removed',()=>{t.dayItems[di].splice(i,0,it);persist();render();}); }:null});
}
/* Catered menu: line items × qty × all-in price */
function editMenu(t,di,it){
  const menu=it?clone(it.menu):{items:[],svcPct:0,guests:playersUsed(t)}; menu.svcPct=0;
  const rowsHTML=()=>menu.items.map((x,i)=>`<div class="mr num" style="grid-template-columns:minmax(0,1fr) 64px 84px 76px 28px"><input class="inp" data-mi="${i}" data-k="item" value="${esc(x.item)}" aria-label="Menu item"><input class="inp r" data-mi="${i}" data-k="qty" inputmode="decimal" value="${esc(x.qty)}" aria-label="${esc(x.item)} quantity"><input class="inp r" data-mi="${i}" data-k="unitCost" inputmode="decimal" value="${esc(x.unitCost)}" aria-label="${esc(x.item)} unit price"><b class="r" data-mt="${i}">${fmt(n0(x.qty)*n0(x.unitCost))}</b><button class="ib" data-mdel="${i}" aria-label="Remove ${esc(x.item)}">${I.x}</button></div>`).join('')||'<div class="mr"><span class="muted">No menu items yet.</span></div>';
  const totals=()=>{ const g=n0(menu.guests), tot=menuTotal(menu);
    return `<div class="big"><span>Total <small class="muted" style="font-weight:500">all-in prices</small></span><span>${fmt(tot)}</span></div><div><span class="muted">Per guest</span><span>${g?fmt2(tot/g):'—'}</span></div>`; };
  openDrawer({kicker:dayLabel(t,di)+' · Catered menu',title:it?it.item:'New catered menu',
    body:field('Name','mName',it?.item||'Dinner',{ph:'e.g. Dinner (WCCC)'})+field('Guests','mGuests',menu.guests,{type:'number',hint:'Prices are all-in from the club — nothing is added on top.'})+
      (fieldRSVP(t).headcount!=null&&fieldRSVP(t).headcount!==n0(menu.guests)?`<div class="banner" style="justify-content:space-between"><span>Field RSVPs: <b>${fieldRSVP(t).headcount}</b> (${fieldRSVP(t).dinner} players + ${fieldRSVP(t).guests||0} plus-ones)</span><button class="btn sm" type="button" id="mUseRsvp">Use ${fieldRSVP(t).headcount}</button></div>`:'')+
      `<div class="fld"><div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl">Menu</span><button class="btn sm" id="mAdd" type="button">${I.plus}Add item</button></div>
       <div class="mini"><div class="mr h" style="grid-template-columns:minmax(0,1fr) 64px 84px 76px 28px"><span>Item</span><span class="r">Qty</span><span class="r">Unit $</span><span class="r">Total</span><span></span></div><div id="mRows">${rowsHTML()}</div></div></div>
       <div class="sumrows num" id="mTot">${totals()}</div>`+actField('Actual $ (final bill)','mAct',t.season,t.id,'item',it?.id,it?.actual)+field('Notes','mNotes',it?.notes||'',{type:'textarea'}),
    wire:r=>{
      const rewire=()=>{ r.querySelector('#mRows').innerHTML=rowsHTML(); bind(); r.querySelector('#mTot').innerHTML=totals(); };
      const bind=()=>{ r.querySelectorAll('[data-mi]').forEach(inp=>inp.oninput=()=>{ const x=menu.items[+inp.dataset.mi]; x[inp.dataset.k]=inp.dataset.k==='item'?inp.value:inp.value; const i=+inp.dataset.mi;
          r.querySelector(`[data-mt="${i}"]`).textContent=fmt(n0(x.qty)*n0(x.unitCost)); r.querySelector('#mTot').innerHTML=totals(); });
        r.querySelectorAll('[data-mdel]').forEach(b=>b.onclick=()=>{ menu.items.splice(+b.dataset.mdel,1); rewire(); }); };
      bind();
      r.querySelector('#mAdd').onclick=()=>{ menu.items.push({id:uid(),item:'',qty:0,unitCost:0,notes:''}); rewire(); const ins=r.querySelectorAll('[data-k=item]'); ins[ins.length-1].focus(); };
      const ur=r.querySelector('#mUseRsvp'); if(ur) ur.onclick=()=>{ menu.guests=fieldRSVP(t).headcount; r.querySelector('#mGuests').value=menu.guests; r.querySelector('#mTot').innerHTML=totals(); ur.closest('.banner').remove(); };
      r.querySelector('#mGuests').oninput=e=>{ menu.guests=n0(e.target.value); r.querySelector('#mTot').innerHTML=totals(); };
    },
    save:()=>{ menu.items=menu.items.filter(x=>x.item.trim()||n0(x.qty)||n0(x.unitCost)).map(x=>({...x,qty:n0(x.qty),unitCost:n0(x.unitCost)}));
      menu.guests=fnum('mGuests'); menu.svcPct=0;
      const data={item:fv('mName')||'Catered menu',kind:'Meal',menu,qty:menu.guests,unitCost:0,qtyLink:'',actual:fnum('mAct'),notes:fv('mNotes')};
      if(it) Object.assign(it,data); else t.dayItems[di].push(Object.assign({id:uid()},data)); },
    del:it?()=>{ const i=t.dayItems[di].indexOf(it); t.dayItems[di].splice(i,1); toast('Menu removed',()=>{t.dayItems[di].splice(i,0,it);persist();render();}); }:null});
}

/* Field */
const inactiveBadge=m=>m&&m.status==='Inactive'?` <span class="chip inact" title="Not on the active ${esc(orgShort())} member list">Not Active</span>`:'';
function tField(el,t){
  const size=t.teamSize||2, teams={};
  t.field.forEach(p=>{ (teams[p.team||0]=teams[p.team||0]||[]).push(p); });
  const nums=Object.keys(teams).map(Number).sort((a,b)=>a-b);
  const paid=t.field.filter(p=>p.paid).length, skins=t.field.filter(p=>p.skins).length;
  const cols=`grid-template-columns:80px repeat(${size},minmax(0,1fr)) 120px 40px`;
  const rs=fieldRSVP(t), qs=t.fieldQuestions||[];
  const ansLine=p=>p?qs.filter(q=>yes((p.answers||{})[q.key])).map(q=>q.short||qShort(q.label)).join(' · '):'';   // an open seat on a short team has no entry (it threw whenever the tournament also had field questions)
  const nInact=t.field.filter(p=>{const m=memberById(p.memberId);return m&&m.status==='Inactive';}).length;
  const seats=fieldSeats(t), tbdOn=tbdSeatsOn(t)&&size>1, nTbd=seats-t.field.filter(p=>!p.tbd).length;
  /* the field is a searchable list of players (the owner, Dec 9, 2026: "this should just be the field. a searchable list of players");
     the team grid — open seats, shop pairings, sponsors' TBD seats — is the Teams view beside it */
  const byTeam=size>1&&(view.fseg||(tbdOn?'teams':'players'))==='teams', q=view.fqT===t.id?(view.fq||''):'';   // teams sold whole (open seats = TBD) open on the team grid, where the seats show
  const plist=t.field.map(p=>{ const mm=memberById(p.memberId), sp=p.sponsorId?t.sponsors.find(x=>x.id===p.sponsorId):null;
      return {p,mm,sp,name:p.tbd?'TBD':(mm?memberName(mm):p.name||'Unknown'),key:((mm?(mm.last||'')+' '+(mm.first||''):p.name||'')).toLowerCase()}; })
    .sort((a,b)=>(a.p.tbd?1:0)-(b.p.tbd?1:0)||a.key.localeCompare(b.key)||(a.p.team||0)-(b.p.team||0));
  const pcols=`grid-template-columns:minmax(0,1.7fr) ${size>1?'minmax(0,1fr) ':''}70px 120px 40px`;
  const playersHTML=qs=>{ const k=String(qs||'').trim().toLowerCase(), tm=size>1&&/^(?:team\s*)?(\d+)$/.exec(k);
    const list=plist.filter(x=>!k||x.name.toLowerCase().includes(k)||(tm&&(x.p.team||0)===+tm[1])||(x.sp&&(x.sp.company||'').toLowerCase().includes(k)));
    const row=x=>{ const p=x.p, mates=teams[p.team||0]||[], sub=[ansLine(p),p.reg&&p.reg.note?'“'+p.reg.note+'”':''].filter(Boolean).join(' · ');
      const who=p.tbd?`<div class="cell2"><b class="muted" style="font-style:italic;font-weight:500">TBD</b><small class="trunc">${esc(x.sp?x.sp.company:'sponsor’s seat')}</small></div>`
        :`<div class="cell2"><b class="trunc">${esc(x.name)}${inactiveBadge(x.mm)}${p.skins?' <span class="chip" style="height:20px;font-size:11px">Skins</span>':''}${p.reg&&p.reg.need?' <span class="chip gold" style="height:20px;font-size:11px">Shop pairing</span>':''}</b>${sub?`<small class="trunc">${esc(sub)}</small>`:''}</div>`;
      const team=size>1?(mates.length>1||x.sp?`<div class="cell2"><span>Team ${p.team||0}</span>${x.sp&&!p.tbd?`<small class="trunc">${esc(x.sp.company)}</small>`:''}</div>`:'<span class="muted">—</span>'):'';
      const hcp=x.mm&&x.mm.hcp!==''&&x.mm.hcp!=null?esc(String(x.mm.hcp)):'<span class="muted">—</span>';
      const entry=p.paid?'<span class="chip ok">Paid</span>':n0(t.entryFee)?`<span class="chip warn">${fmt(n0(t.entryFee))} due</span>`:'<span class="muted">—</span>';
      return `<div class="tr click" data-fpl="${p.id}" style="${pcols}">${who}${team}<span class="r num">${p.tbd?'':hcp}</span><span>${entry}</span><span class="ib">${I.edit}</span></div>`; };
    return `<div class="tw"><div class="t"><div class="tr th" style="${pcols}"><span>Player${k?` · ${list.length} of ${plist.length}`:` · ${plist.length}`}</span>${size>1?'<span>Team</span>':''}<span class="r">Index</span><span>Entry</span><span></span></div>${list.map(row).join('')}</div></div>${list.length?'':`<div class="empty"><b>Nobody matches “${esc(String(qs).trim())}”</b><span>Search by first or last name${size>1?', or type a team number':''}.</span></div>`}`; };
  const wireRows=()=>el.querySelectorAll('[data-fpl]').forEach(r=>r.onclick=()=>{ const p=t.field.find(x=>x.id===r.dataset.fpl); if(p) editTeam(t,p.team||0); });
  el.innerHTML=`<div class="grid g4">${kpi('Players in field',String(seats),(size>1?`${nums.length} team${nums.length===1?'':'s'} of ${size}`:'individual')+(nTbd?` · ${seats-nTbd} named · ${nTbd} TBD`:'')+(nInact?` · ${nInact} not active`:''))}${kpi('Entry fee',fmt(t.entryFee),'per player')}${kpi('Entry fees paid',String(paid),`of ${t.field.length} · ${fmt(paid*n0(t.entryFee))} collected`)}${rs.headcount!=null?kpi('Dinner headcount',String(rs.headcount),`${rs.dinner} players${rs.guests!=null?' + '+rs.guests+' plus-ones':''}`):kpi('Skins entered',String(skins),n0(t.skinsFee)?'× '+fmt(t.skinsFee):'no skins fee set')}</div>
  ${qs.length?`<div class="card pad" style="display:flex;gap:10px 24px;flex-wrap:wrap;align-items:center;font-size:13.5px"><span class="lbl">RSVPs</span>${qs.map(q=>`<span><b class="num">${t.field.filter(p=>yes((p.answers||{})[q.key])).length}</b> <span class="muted">${esc(q.label)}</span></span>`).join('')}${t.rosterFile?`<span class="muted" style="margin-left:auto;font-size:12.5px">From ${esc(t.rosterFile)} · ${new Date(t.rosterImportedAt).toLocaleDateString()}</span>`:''}</div>`:''}
  ${typeof signupCard==='function'?signupCard(t):''}
  ${t.budgetBasis!=='field'?`<div class="banner">The budget uses ${n0(t.plannedPlayers)} planned players. Switch it to the field in Tournament details once signups close.</div>`:''}
  ${size>1&&nums.filter(n=>teams[n].length===1&&!teams[n][0].tbd).length>=size?`<div class="banner" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><span style="flex:1 1 280px">${nums.filter(n=>teams[n].length===1&&!teams[n][0].tbd).length} players are not on a team of ${size} yet. Build the teams in one go — by handicap tier, balanced, or drawn at random — or tap a row to put one together by hand.</span><button class="btn sm pri" id="fTeams">Build teams</button></div>`:''}
  <div class="toolbar"><div class="actions"><button class="btn pri" id="fImp">${I.down}Import roster</button><button class="btn" id="fAdd">${I.plus}Add ${size>1?(byTeam?'team':'players'):'player'}</button>${t.field.length&&typeof canResetSetup==='function'&&canResetSetup(t,null)?`<button class="btn" id="fReset">Reset setup</button>`:''}</div><span class="muted" style="margin-left:auto;font-size:13px">Players are picked from ${isClub()?'the Directory':'Members'}${members().length?'':' — add members first'}.</span></div>
  ${t.field.length?`<div class="toolbar" style="margin:0"><input class="inp" id="fQ" type="search" placeholder="Search the field — a name${size>1?', or a team number':''}" value="${esc(q)}" aria-label="Search the field" style="flex:1 1 240px;max-width:420px"${byTeam?' hidden':''}>${size>1?`<div class="seg" style="margin-left:auto"><button class="${byTeam?'':'on'}" data-fseg="players">Players</button><button class="${byTeam?'on':''}" data-fseg="teams">Teams</button></div>`:''}</div>`:''}
  <div class="card" style="overflow:hidden">${t.field.length?(byTeam?`<div class="tw"><div class="t"><div class="tr th" style="${cols}"><span>${size>1?'Team':'#'}</span>${Array.from({length:size},(_,i)=>`<span>Player ${i+1}</span>`).join('')}<span>Entry</span><span></span></div>
    ${nums.map(n=>`<div class="tr click" data-team="${n}" style="${cols}"><span class="muted">${size>1?'Team '+n:n}</span>${Array.from({length:size},(_,i)=>{const p=teams[n][i];const mm=p&&memberById(p.memberId);const sub=[ansLine(p),p&&p.reg&&p.reg.note?'“'+p.reg.note+'”':''].filter(Boolean).join(' · ');if(p&&p.tbd){ const sp=t.sponsors.find(x=>x.id===p.sponsorId); return `<div class="cell2"><b class="muted" style="font-style:italic;font-weight:500">TBD</b><small class="trunc">${esc(sp?sp.company:'sponsor’s seat')}</small></div>`; }return p?`<div class="cell2"><b class="trunc">${esc(mm?memberName(mm):p.name||'Unknown')}${inactiveBadge(mm)}${p.skins?' <span class="chip" style="height:20px;font-size:11px">Skins</span>':''}</b>${sub?`<small class="trunc">${esc(sub)}</small>`:''}</div>`:(teams[n].some(x=>x.reg&&x.reg.need)?'<span class="chip gold" style="height:22px;font-size:11px">Shop pairing</span>':tbdOn?'<span class="muted" style="font-style:italic">TBD</span>':'<span class="muted">—</span>');}).join('')}<span>${teams[n].every(p=>p.paid)?'<span class="chip ok">Paid</span>':`<span class="chip warn">${fmt(teams[n].filter(p=>!p.paid).length*n0(t.entryFee))} due</span>`}</span><span class="ib">${I.edit}</span></div>`).join('')}</div></div>`:`<div id="fRows">${playersHTML(q)}</div>`):`<div class="empty"><b>No field yet</b><span>Import the Golf Genius roster, or add ${size>1?'teams':'players'} from the member list as they sign up.</span></div>`}</div>`;
  const fq=$('fQ'); if(fq) fq.oninput=()=>{ view.fq=fq.value; view.fqT=t.id; $('fRows').innerHTML=playersHTML(fq.value); wireRows(); };   // only the rows repaint: the box keeps its cursor
  el.querySelectorAll('[data-fseg]').forEach(b=>b.onclick=()=>{ view.fseg=b.dataset.fseg; render(); });
  wireRows();
  $('fAdd').onclick=()=>editTeam(t,null); $('fImp').onclick=()=>importField(t);
  const fr=$('fReset'); if(fr) fr.onclick=()=>resetSetup(t,null);
  const ft=$('fTeams'); if(ft) ft.onclick=()=>{ const r=tournamentRounds(t).slice().sort((x,y)=>x.day-y.day).find(x=>roundEvent(x)&&needsTeams(roundEvent(x))); if(!r){ toast('Give a round a team format first (Rounds & results)'); return; } view.geid=roundEvent(r).id; view.getab='teams'; go('golf'); }; if(typeof wireSignupCard==='function') wireSignupCard(t);
  el.querySelectorAll('[data-team]').forEach(r=>r.onclick=()=>editTeam(t,+r.dataset.team));
}
function editTeam(t,num){
  const size=t.teamSize||2, existing=num!=null?t.field.filter(p=>(p.team||0)===num):[], spon=num!=null?sponsorOfTeam(t,num):null, spots=spon?Math.max(sponsorSpots(t,spon),existing.length):0;
  const next=num!=null?num:(Math.max(0,...t.field.map(p=>p.team||0))+1);
  const taken=new Set(t.field.filter(p=>(p.team||0)!==num).map(p=>p.memberId));
  const opts=[['','— Choose member —'],['__new',`+ New player (not ${isClub()?'in the directory':'a '+orgShort()+' member'} — added as Not Active)`]].concat(members().sort((a,b)=>memberName(a).localeCompare(memberName(b))).map(m=>[m.id,memberName(m)+(m.status==='Inactive'?' — Not Active':'')+(taken.has(m.id)?' (already in field)':'')]));
  openDrawer({kicker:t.name+' · Field'+(spon?' · '+spon.company:''),title:size>1?(num!=null?'Team '+num:'Add team'):(num!=null?'Edit player':'Add player'),
    body:(spon?`<div class="banner" style="margin:0 0 4px">${esc(spon.company)}’s package includes ${spots} player${spots===1?'':'s'}. A seat left blank stays <b>TBD</b> and still counts; name them as they come in.</div>`:tbdSeatsOn(t)&&size>1?`<p class="hint" style="margin:0 0 4px">Teams are sold whole here: a seat left blank reads <b>TBD</b> and still counts as a player (Tournament details → Open seats).</p>`:'')+(size>1?field('Team number','tmNum',next,{type:'number'}):'')+Array.from({length:size},(_,i)=>{const p=existing[i]||{};return `<div class="card pad" style="display:flex;flex-direction:column;gap:10px">${field('Player '+(i+1),'tmM'+i,p.memberId||'',{type:'select',options:opts})}<div id="tmB${i}">${inactiveBadge(memberById(p.memberId))?`<span class="chip inact">Not Active</span>`:''}</div>
      <div id="tmN${i}" hidden style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px"><input class="inp" id="tmNF${i}" placeholder="First name" aria-label="New player first name"><input class="inp" id="tmNL${i}" placeholder="Last name" aria-label="New player last name"><input class="inp" id="tmNE${i}" placeholder="Email (optional)" aria-label="New player email"></div><div style="display:flex;gap:10px 18px;flex-wrap:wrap"><label class="check"><input type="checkbox" id="tmP${i}"${p.paid?' checked':''}>Entry paid</label><label class="check"><input type="checkbox" id="tmS${i}"${p.skins?' checked':''}>In skins</label>${(t.fieldQuestions||[]).map((q,qi)=>`<label class="check"><input type="checkbox" id="tmQ${i}_${qi}"${yes((p.answers||{})[q.key])?' checked':''}>${esc(q.short||qShort(q.label))}</label>`).join('')}</div></div>`;}).join('')+
      `<p class="hint">Players who aren’t active ${esc(orgShort())} members can still play. Pick “New player” to add them as Inactive; they show as Not Active in the field.</p>`,
    wire:r=>{ for(let i=0;i<size;i++){ const s=r.querySelector('#tmM'+i); const upd=()=>{ const n=r.querySelector('#tmN'+i); n.hidden=s.value!=='__new'; n.style.display=s.value==='__new'?'grid':'none';
        r.querySelector('#tmB'+i).innerHTML=(s.value==='__new'||inactiveBadge(memberById(s.value)))?'<span class="chip inact">Not Active</span>':''; if(s.value==='__new') r.querySelector('#tmNF'+i).focus(); }; s.onchange=upd; upd(); } },
    save:()=>{ const team=size>1?(+fv('tmNum')||next):next; const picks=[], created=[];
      for(let i=0;i<size;i++){ let mid=fv('tmM'+i); if(!mid){ if(spon&&i<spots){ const prev=existing[i]&&existing[i].tbd?existing[i]:null; picks.push(prev||{id:uid(),memberId:'',name:'TBD',tbd:true,sponsorId:spon.id,team:0,paid:true,skins:false,answers:{}}); picks[picks.length-1].team=team; } continue; }
        if(mid==='__new'){ const f=fv('tmNF'+i), l=fv('tmNL'+i); if(!f&&!l){ toast('Enter the new player’s name'); return false; }
          const dup=persons().find(m=>(m.first||'').toLowerCase()===f.toLowerCase()&&(m.last||'').toLowerCase()===l.toLowerCase());
          if(dup){ mid=dup.id; } else { const m={id:uid(),first:f,last:l,email:fv('tmNE'+i).toLowerCase(),status:'Inactive',joined:'',notes:'Added from the '+t.name+' field',source:'field'}; created.push(m); mid=m.id; } } if(taken.has(mid)){ toast(memberName(memberById(mid))+' is already in the field'); return false; }
        if(picks.some(p=>p.memberId===mid)){ toast('Same member picked twice'); return false; }
        const prev=existing.find(p=>p.memberId===mid)||existing[i]||{}; const answers=Object.assign({},prev.memberId===mid?prev.answers:{});
        (t.fieldQuestions||[]).forEach((q,qi)=>{ answers[q.key]=$(`tmQ${i}_${qi}`).checked?'Yes':'No'; });
        picks.push({...(prev.memberId===mid?prev:{}),id:(prev.memberId===mid&&prev.id)||uid(),memberId:mid,team,paid:$('tmP'+i).checked,skins:$('tmS'+i).checked,answers,tbd:undefined,name:undefined,sponsorId:spon?spon.id:(prev.sponsorId||undefined)}); }
      if(!picks.some(p=>!p.tbd)&&!spon){ toast('Pick at least one player'); return false; }
      created.forEach(m=>{ const {id,...data}=m; upsertMember(id,data); });
      t.field=t.field.filter(p=>(p.team||0)!==num).concat(picks); sponsorPlayersSync(t);
      if(created.length) toast(created.map(memberName).join(' and ')+' added as Inactive'); },
    del:num!=null?()=>{ t.field=t.field.filter(p=>(p.team||0)!==num); }:null,delLabel:size>1?'Remove team':'Remove player'});
}

/* Sponsors */
function tSponsors(el,t){
  const c=tcalc(t), order=s=>{const i=t.tiers.findIndex(x=>x.name===s.tier);return i<0?99:i;};
  const list=[...t.sponsors].sort((a,b)=>order(a)-order(b)||(a.company||'').localeCompare(b.company||''));
  const cols='grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) 110px 110px 120px 40px';
  el.innerHTML=`<div class="grid g3">${kpi('Pledged',fmt(c.pledged),t.goal?`${Math.round(c.pledged/t.goal*100)}% of ${fmt(t.goal)} goal`:`${t.sponsors.length} sponsors`)}${kpi('Received',fmt(c.received),`${t.sponsors.filter(s=>spPaid(s)>=n0(s.pledged)&&n0(s.pledged)>0).length} paid in full`)}${kpi('Outstanding',fmt(sum(t.sponsors,s=>Math.max(0,n0(s.pledged)-spPaid(s)))),`${t.sponsors.filter(s=>n0(s.pledged)>spPaid(s)+0.004).length} still owe`,'')}</div>
  <div class="toolbar"><div class="actions"><button class="btn pri" id="spAdd">${I.plus}Add sponsor</button><button class="btn" id="spTiers">Sponsor tiers</button></div></div>
  <div class="card" style="overflow:hidden">${list.length?`<div class="tw"><div class="t"><div class="tr th" style="${cols}"><span>Sponsor</span><span>Tier</span><span class="r">Pledged</span><span class="r">Received</span><span>Status</span><span></span></div>
  ${list.map(s=>{const p=spPaid(s),pl=n0(s.pledged);const st=p<=0?['Pledged','']:p>=pl?['Paid','ok']:['Partial','gold'];const tm=sponsorTeamOf(t,s), named=tm.filter(p=>!p.tbd).length; return `<div class="tr num click" data-sp="${s.id}" style="${cols}"><div class="cell2"><b class="trunc">${esc(s.company)}</b><small class="trunc">${esc([s.contact,s.committee&&'Committee '+s.committee].filter(Boolean).join(' · '))}</small></div><span class="trunc muted">${esc(s.tier)}${tm.length?` <span class="chip${named<tm.length?' gold':' ok'}" style="height:20px;font-size:11px" title="The package’s team in the field">Team ${tm[0].team} · ${named<tm.length?named+' of '+tm.length+' named':'full'}</span>`:''}</span><span class="r">${fmt(pl)}</span><span class="r">${fmt(p)}</span><span><span class="chip ${st[1]}">${st[0]}</span></span><span class="ib">${I.edit}</span></div>`;}).join('')}
  <div class="tr tot num" style="${cols}"><span>Total</span><span></span><span class="r">${fmt(c.pledged)}</span><span class="r">${fmt(c.received)}</span><span></span><span></span></div></div></div>`:`<div class="empty"><b>No sponsors yet</b><span>Add sponsors and log their payments as they come in.</span></div>`}</div>`;
  $('spAdd').onclick=()=>editSponsor(t,null); $('spTiers').onclick=()=>editTiers(t);
  el.querySelectorAll('[data-sp]').forEach(r=>r.onclick=()=>editSponsor(t,t.sponsors.find(s=>s.id===r.dataset.sp)));
}
/* ---- sponsorship packages that include a team (the owner, Nov 17: "anytime a sponsor has a sponsorship level that includes a team, and
   they don't know their players' names, it should fill it with a TBD, but it still should be counted as a player") ----
   A tier carries `spots`; a sponsor on it owns a team in the field (`sponsorId` on the entries). Seats without a name are TBD entries
   ({tbd:true, name:'TBD', memberId:''}): they count in the field and the budget, show as TBD on the Field tab and the registration
   page, stay out of check-in and live scoring until a person is named, and never owe an entry fee (the package covers it). */
const tierOf=(t,name)=>(t.tiers||[]).find(x=>x.name===name)||null;
const sponsorSpots=(t,s)=>+((tierOf(t,s.tier)||{}).spots||0);
const sponsorTeamOf=(t,s)=>t.field.filter(p=>p.sponsorId===s.id);
function sponsorTeamSync(t,s){ const spots=sponsorSpots(t,s); let team=sponsorTeamOf(t,s);
  if(!spots){ t.field=t.field.filter(p=>!(p.sponsorId===s.id&&p.tbd)); return; }   // the package no longer includes players: the named ones stay, the TBD seats go
  const n=team.length?(team[0].team||0):(Math.max(0,...t.field.map(p=>p.team||0))+1);
  while(team.length<spots){ const e={id:uid(),memberId:'',name:'TBD',tbd:true,sponsorId:s.id,team:n,paid:true,skins:false,answers:{}}; t.field.push(e); team=sponsorTeamOf(t,s); }
  const extra=team.filter(p=>p.tbd).slice(0,Math.max(0,team.length-spots)); if(extra.length) t.field=t.field.filter(p=>!extra.includes(p)); }
const sponsorOfTeam=(t,num)=>{ const e=t.field.find(p=>(p.team||0)===num&&p.sponsorId); return e?t.sponsors.find(s=>s.id===e.sponsorId)||null:null; };
function editSponsor(t,s){
  const pays=s?clone(s.payments||[]):[];
  const payHTML=()=>pays.map((p,i)=>`<div class="mr num" style="grid-template-columns:86px minmax(0,1fr) 72px 76px 28px"><input class="inp r" data-pi="${i}" data-k="amount" inputmode="decimal" value="${esc(p.amount)}" aria-label="Payment amount"><select class="inp" data-pi="${i}" data-k="method" aria-label="Payment method">${['Check','Zelle','CC','Cash','Other'].map(o=>`<option${o===p.method?' selected':''}>${o}</option>`).join('')}</select><input class="inp" data-pi="${i}" data-k="checkNo" value="${esc(p.checkNo||'')}" placeholder="Chk #" aria-label="Check number"><input class="inp" data-pi="${i}" data-k="date" value="${esc(p.date)}" placeholder="Date" aria-label="Payment date"><button class="ib" data-pdel="${i}" aria-label="Remove payment">${I.x}</button></div>`).join('')||'<div class="mr"><span class="muted">No payments logged.</span></div>';
  const tierOpts=[['','— None —']].concat(t.tiers.map(x=>[x.name,x.name]));
  openDrawer({kicker:t.name+' · Sponsor',title:s?s.company:'Add sponsor',
    body:(crmOn()?companyPickHTML('sCo',{companyId:s?.companyId||'',personId:s?.personId||'',name:s?.company||''},'Sponsor',{people:true}):field('Company','sCo',s?.company||''))+pair(field('Tier','sTier',s?.tier||'',{type:'select',options:tierOpts}),field('Pledged $','sPl',s?.pledged??'',{type:'number'}))+
      pair(crmOn()?contactPickHTML('sCt',s?.contact||'',s?.companyId||'',contactsOn()?'Primary contact':'Contact'):field('Contact','sCt',s?.contact||''),contactsOn()?contactPickHTML('sCb',s?.billing||'',s?.companyId||'','Billing contact'):field('Committee','sCm',s?.committee||'',{ph:'Initials'}))+(contactsOn()?field('Committee','sCm',s?.committee||'',{ph:'Initials'}):'')+pair(field('Phone','sPh',s?.phone||''),field('Email','sEm',s?.email||''))+
      (crmOn()&&s&&((s.companyId&&companyById(s.companyId))||(s.personId&&personById(s.personId)))?`<p class="hint" style="margin:-6px 0 0"><a href="#" id="sCoOpen">Open ${esc(s.companyId?companyById(s.companyId).name:memberName(personById(s.personId)))}</a> — ${s.companyId?'its people, every sponsorship, notes':'every sponsorship, events, notes'}.</p>`:'')+
      `<p class="hint" id="sSpots" style="margin:-6px 0 0"></p><div class="fld"><div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl">Payments received</span><button class="btn sm" id="pAdd" type="button">${I.plus}Log payment</button></div><div class="mini"><div id="pRows">${payHTML()}</div></div><p class="hint" id="pSum"></p></div>`+
      field('Notes','sNt',s?.notes||'',{type:'textarea'}),
    wire:r=>{ const sumTxt=()=>{ r.querySelector('#pSum').textContent=`${fmt(sum(pays,p=>p.amount))} received of ${fmt(fnum('sPl'))} pledged`; };
      const bind=()=>{ r.querySelectorAll('[data-pi]').forEach(e=>e.oninput=e.onchange=()=>{ pays[+e.dataset.pi][e.dataset.k]=e.value; sumTxt(); });
        r.querySelectorAll('[data-pdel]').forEach(b=>b.onclick=()=>{ pays.splice(+b.dataset.pdel,1); r.querySelector('#pRows').innerHTML=payHTML(); bind(); sumTxt(); }); };
      bind(); sumTxt(); r.querySelector('#sPl').oninput=sumTxt;
      if(crmOn()){ wireCompanyPick(r,'sCo',c=>{ ['sCtDL','sCbDL'].forEach(id=>{ const dl=r.querySelector('#'+id); if(dl) dl.innerHTML=contactOptions(c?c.id:''); }); },{people:true}); const op=r.querySelector('#sCoOpen'); if(op) op.onclick=e=>{ e.preventDefault(); closeDrawer(); if(s.companyId) go('company',{companyId:s.companyId}); else go('contact',{contactId:s.personId}); }; }
      const spotsTxt=()=>{ const tr=tierOf(t,r.querySelector('#sTier').value), n=+((tr||{}).spots||0), team=s?sponsorTeamOf(t,s):[], named=team.filter(p=>!p.tbd).length; r.querySelector('#sSpots').innerHTML=n?`This package includes <b>${n} player${n===1?'':'s'}</b>${team.length?` — Team ${team[0].team} in the field, ${named} of ${n} named${named<n?', the rest TBD':''}`:' — a team of TBDs goes into the field on Save; name them from the Field tab as they come in'}.`:''; };
      r.querySelector('#sTier').onchange=e=>{ const tr=t.tiers.find(x=>x.name===e.target.value); if(tr&&n0(tr.amt)&&!fnum('sPl')){ r.querySelector('#sPl').value=tr.amt; sumTxt(); } spotsTxt(); }; spotsTxt();
      r.querySelector('#pAdd').onclick=()=>{ const left=Math.max(0,fnum('sPl')-sum(pays,p=>p.amount)); const d=new Date(); pays.push({id:uid(),amount:left||'',method:'Check',date:(d.getMonth()+1)+'/'+d.getDate()}); r.querySelector('#pRows').innerHTML=payHTML(); bind(); sumTxt(); }; },
    save:()=>{ const co=fv('sCo'); if(!co){ toast('Name the sponsor'); return false; } const pk=crmOn()?readCompanyPick('sCo'):{company:null,person:null,name:co,companyId:s?.companyId||'',personId:s?.personId||''};
      const data={company:pk.name||co,companyId:pk.companyId,personId:pk.personId,tier:fv('sTier'),pledged:fnum('sPl'),contact:fv('sCt'),billing:$('sCb')?fv('sCb'):(s?.billing||''),committee:fv('sCm'),phone:fv('sPh'),email:fv('sEm'),notes:fv('sNt'),
        payments:pays.filter(p=>n0(p.amount)).map(p=>({id:p.id||uid(),amount:n0(p.amount),method:p.method||'Check',date:p.date||'',checkNo:p.checkNo||''}))};
      if(s) Object.assign(s,data); else { s=Object.assign({id:uid()},data); t.sponsors.push(s); } sponsorTeamSync(t,s); if(crmEdit()&&(pk.company||pk.person)) sponsorContactSync(s,pk.company); sponsorPlayersSync(t); },
    del:s?()=>{ const i=t.sponsors.indexOf(s); t.sponsors.splice(i,1); const seats=t.field.filter(p=>p.sponsorId===s.id&&p.tbd); t.field=t.field.filter(p=>!seats.includes(p)); toast('Sponsor removed',()=>{t.sponsors.splice(i,0,s);t.field=t.field.concat(seats);persist();render();}); }:null});
}
function editTiers(t){
  const tiers=clone(t.tiers);
  const rows=()=>tiers.map((x,i)=>`<div class="mr num" style="grid-template-columns:minmax(0,1fr) 96px 76px 28px"><input class="inp" data-ti="${i}" data-k="name" value="${esc(x.name)}" aria-label="Tier name"><input class="inp r" data-ti="${i}" data-k="amt" inputmode="decimal" value="${esc(x.amt)}" aria-label="Tier amount"><input class="inp r" data-ti="${i}" data-k="spots" inputmode="numeric" value="${x.spots||''}" placeholder="0" aria-label="Players included"><button class="ib" data-tdel="${i}" aria-label="Remove tier">${I.x}</button></div>`).join('');
  openDrawer({kicker:t.name,title:'Sponsor tiers',body:`<div class="mini"><div class="mr h" style="grid-template-columns:minmax(0,1fr) 96px 76px 28px"><span>Tier</span><span class="r">Default $</span><span class="r">Players</span><span></span></div><div id="tRows">${rows()}</div></div><button class="btn sm" id="tAdd" type="button" style="align-self:flex-start">${I.plus}Add tier</button><p class="hint">Renaming a tier updates sponsors already on it. <b>Players</b> is how many spots the package includes (4 = a foursome): a sponsor on that tier gets a team in the field at once, with <b>TBD</b> in every seat until the names come in — the seats count as players in the budget and the field.</p>`,
    wire:r=>{ const bind=()=>{ r.querySelectorAll('[data-ti]').forEach(e=>e.oninput=()=>tiers[+e.dataset.ti][e.dataset.k]=e.value); r.querySelectorAll('[data-tdel]').forEach(b=>b.onclick=()=>{tiers.splice(+b.dataset.tdel,1);r.querySelector('#tRows').innerHTML=rows();bind();}); };
      bind(); r.querySelector('#tAdd').onclick=()=>{ tiers.push({id:uid(),name:'',amt:0}); r.querySelector('#tRows').innerHTML=rows(); bind(); }; },
    save:()=>{ const old=new Map(t.tiers.map(x=>[x.id,x.name]));
      const next=tiers.filter(x=>x.name.trim()).map(x=>({id:x.id||uid(),name:x.name.trim(),amt:n0(x.amt),spots:Math.max(0,Math.min(8,Math.round(n0(x.spots))))}));
      next.forEach(x=>{ const was=old.get(x.id); if(was&&was!==x.name) t.sponsors.forEach(s=>{ if(s.tier===was) s.tier=x.name; }); });
      t.tiers=next; t.sponsors.forEach(sp=>sponsorTeamSync(t,sp)); }});
}

/* Budget: every number, grouped, read-only rows → drawer */
function tBudget(el,t){
  const c=tcalc(t), club=isClub(), np=club&&typeof isNonprofit==='function'&&isNonprofit();
  const money=v=>n0(v)?fmt(v):'<span class="muted">—</span>', varTxt=(bud,act,inc)=>{ if(!n0(act)) return '<span class="muted">—</span>'; const v=inc?n0(act)-n0(bud):n0(bud)-n0(act); return `<b class="${v>0.004?'pos':v<-0.004?'neg':'muted'}">${fmtS(v)}</b>`; };
  const row=(name,how,amt,act,key,sub,inc)=>`<div class="tr num bl${key?' click':''}" ${key?`data-b="${key}"`:''}><div class="cell2"><span class="bname">${name}</span>${sub?`<small>${sub}</small>`:''}</div><span class="muted bhow">${how}</span><span class="r">${money(amt)}</span><span class="r">${money(act)}</span><span class="r">${varTxt(amt,act,inc)}</span><span class="ib" aria-hidden="true">${key?I.edit:''}</span></div>`;
  const grp=(title,chip,bud,act,addKey,addLabel)=>`<div class="tr bl grp"><div class="cell2" style="flex-direction:row;align-items:center;gap:10px;flex-wrap:wrap"><b>${title}</b>${chip?`<span class="chip">${chip}</span>`:''}${addKey?`<button class="btn sm" data-badd="${addKey}" title="${esc(addLabel||'Add a line')}">${I.plus}Add</button>`:''}</div><span></span><span class="r num">${money(bud)}</span><span class="r num muted">${money(act)}</span><span></span><span></span></div>`;
  const pl=`${c.players} ${t.budgetBasis==='field'?'in the field':'planned'}`, cost=u=>n0(u)?fmt2(u).replace('.00',''):'no cost yet';
  const rev=grp('Revenue','',c.revenue,c.revenueA,'inc','Add an income line')+
    row('Entry fees',n0(t.entryFee)?`${pl} × ${fmt(t.entryFee)}`:`${pl} · no entry fee set`,c.entryFees,tA(t,'entry','',t.actuals.entryFees),'a:entryFees',t.budgetBasis==='field'?'Players from the Field tab':'',true)+
    (n0(t.skinsFee)||c.skins?row('Skins / day money',`${c.players} × ${fmt(t.skinsFee)} · paid back out`,c.skins,tA(t,'skins','',t.actuals.skins),'a:skins','',true):'')+
    row('Sponsors',`${t.sponsors.length} sponsor${t.sponsors.length===1?'':'s'} · pledged / received`,c.pledged,c.received,'go:sponsors','',true)+
    t.income.map(i=>row(esc(i.desc),i.source==='raffle'?'Season 50/50 drawing':'',i.budget,tA(t,'inc',i.id,i.actual),'inc:'+i.id,i.notes?esc(i.notes):'',true)).join('');
  const days=[0,1,2].slice(0,t.days).map(di=>grp(esc(dayLabel(t,di)),esc(dayShort(t,di)),c.dayTot[di],c.dayAct[di],'day'+di,'Add a meal or event')+
    (t.dayItems[di].map(it=>row(esc(it.item),it.menu?`Menu · ${it.menu.items.length} items · all-in`:`${itemQty(t,it)} × ${cost(it.unitCost)}`,itemTotal(t,it),tA(t,'item',it.id,it.actual),`it:${di}:${it.id}`,it.menu?`${it.menu.items.length} menu items · ${n0(it.menu.guests)} guests`:'',false)).join('')||`<div class="tr bl"><span class="muted" style="grid-column:1/-1">No meals or events on this day yet.</span></div>`)).join('');
  const groups=[...new Set(t.lines.map(l=>l.group||'Other'))], wideTot=c.perPlayer+c.skinsPayout+c.lineTot, wideAct=sum(t.perPlayer,p=>tA(t,'pp',p.id,p.actual))+tA(t,'skinsPaid','',t.actuals.skinsPaid)+sum(t.lines,l=>tA(t,'line',l.id,l.actual));
  const wide=grp('Tournament-wide','',wideTot,wideAct,'wide','Add a tournament-wide expense')+
    t.perPlayer.map(p=>row(esc(p.desc),`${c.players} × ${fmt(p.perPlayer)} per player`,c.players*n0(p.perPlayer),tA(t,'pp',p.id,p.actual),'pp:'+p.id,'',false)).join('')+
    (c.skinsPayout?row('Skins / day money payout','Matches what’s collected',c.skinsPayout,tA(t,'skinsPaid','',t.actuals.skinsPaid),'a:skinsPaid','',false):'')+
    groups.map(g=>t.lines.filter(l=>(l.group||'Other')===g).map(l=>row(esc(l.desc),esc(g),l.budget,tA(t,'line',l.id,l.actual),'ln:'+l.id,l.notes?esc(l.notes):'',false)).join('')).join('')+
    (!t.perPlayer.length&&!t.lines.length&&!c.skinsPayout?`<div class="tr bl"><span class="muted" style="grid-column:1/-1">Prizes, gifts, signage, printing, insurance — anything that is not a meal or an event on a day.</span></div>`:'');
  const pct=c.revenue?Math.min(100,c.expenses/c.revenue*100):0;
  el.innerHTML=`<div class="grid g4">${kpi('Budgeted net',fmtS(c.net),`${fmt(c.revenue)} in · ${fmt(c.expenses)} out`,netCls(c.net))}${kpi('Actual net so far',fmtS(c.netA),`${fmt(c.revenueA)} in · ${fmt(c.expensesA)} out`,netCls(c.netA))}${kpi('Against budget',(c.netA-c.net>=0?'+':'')+fmt(c.netA-c.net),isPast(t)?'played — the actual counts in the year':'upcoming — the budget counts in the year until it is played',netCls(c.netA-c.net))}${kpi('Players',String(c.players),`${t.budgetBasis==='field'?'in the field':'planned · '+t.field.length+' in the field so far'} · sponsors ${fmt(c.received)} of ${fmt(c.pledged)}`)}</div>
    <div class="card" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">Budget vs actual</h2><span class="muted">Tap a line to set its budget or its actual · an actual follows the Treasury ledger once money is recorded against the line${c.revenue?` · expenses use ${pct.toFixed(0)}% of revenue`:''} · counts in the ${esc(t.season)} ${club?'annual':'season'} budget</span></div></div>
      <div class="tw"><div class="t bt">
      <div class="tr th bl"><span>Line</span><span>Basis</span><span class="r">Budget</span><span class="r">Actual</span><span class="r">Variance</span><span></span></div>
      ${rev}
      <div class="tr num bl tot"><span>Total revenue</span><span></span><span class="r">${fmt(c.revenue)}</span><span class="r">${money(c.revenueA)}</span><span class="r">${varTxt(c.revenue,c.revenueA,true)}</span><span></span></div>
      ${days}${wide}
      <div class="tr num bl tot"><span>Total expenses</span><span></span><span class="r">${fmt(c.expenses)}</span><span class="r">${money(c.expensesA)}</span><span class="r">${varTxt(c.expenses,c.expensesA,false)}</span><span></span></div>
      <div class="tr num bl tot net"><span>Net</span><span class="muted" style="font-weight:400;font-size:12.5px">${np?'what the event leaves for the cause':'revenue less expenses'}</span><b class="r ${netCls(c.net)}">${fmtS(c.net)}</b><b class="r ${netCls(c.netA)}">${n0(c.netA)||n0(c.revenueA)||n0(c.expensesA)?fmtS(c.netA):'<span class="muted">—</span>'}</b><span class="r">${n0(c.revenueA)||n0(c.expensesA)?`<b class="${netCls(c.netA-c.net)}">${fmtS(c.netA-c.net)}</b>`:'<span class="muted">—</span>'}</span><span></span></div>
      </div></div></div>${typeof budgetLogCard==='function'?budgetLogCard({scope:'tournament',id:t.id}):''}`;
  el.querySelectorAll('[data-b]').forEach(r=>r.onclick=()=>budgetEdit(t,r.dataset.b));
  el.querySelectorAll('[data-badd]').forEach(b=>b.onclick=ev=>{ ev.stopPropagation(); const k=b.dataset.badd;
    if(k==='inc') editLine(t,'income',null); else if(k==='wide') chooseWide(t); else { const di=+k.slice(3); editItem(t,di,null); } });
}
function budgetEdit(t,key){
  const [k,a,b]=key.split(':');
  if(k==='go'){ view.ttab=a; render(); return; }
  if(k==='it'){ const it=t.dayItems[+a].find(x=>x.id===b); return it.menu?editMenu(t,+a,it):editItem(t,+a,it); }
  if(k==='inc') return editLine(t,'income',t.income.find(x=>x.id===a));
  if(k==='ln') return editLine(t,'lines',t.lines.find(x=>x.id===a));
  if(k==='pp') return editPerPlayer(t,t.perPlayer.find(x=>x.id===a));
  if(k==='a'){
    const lab={entryFees:'Entry fees collected',skins:'Skins / day money collected',skinsPaid:'Skins / day money paid out'}[a];
    openDrawer({kicker:t.name+' · Actual',title:lab,body:actField('Actual $','aVal',t.season,t.id,{entryFees:'entry',skins:'skins',skinsPaid:'skinsPaid'}[a],'',t.actuals[a])+(a==='entryFees'&&t.field.length?`<p class="hint">The field shows ${t.field.filter(p=>p.paid).length} paid × ${fmt(t.entryFee)} = ${fmt(t.field.filter(p=>p.paid).length*n0(t.entryFee))}.</p>`:'')+`<p class="hint">Change the per-player amount in Tournament details.</p>`,
      save:()=>{ t.actuals[a]=fnum('aVal'); }});
  }
}
function chooseWide(t){
  openDrawer({kicker:t.name,title:'Add a tournament-wide expense',body:`<button class="btn" id="cw1" style="justify-content:flex-start;height:auto;padding:14px 16px"><div class="cell2" style="text-align:left"><b>Fixed amount</b><small>Prizes, gifts, signage, entertainment, contests…</small></div></button><button class="btn" id="cw2" style="justify-content:flex-start;height:auto;padding:14px 16px"><div class="cell2" style="text-align:left"><b>Per player</b><small>Scales with the field — pro shop credit, tee gifts…</small></div></button>`,
    wire:r=>{ r.querySelector('#cw1').onclick=()=>{closeDrawer();editLine(t,'lines',null);}; r.querySelector('#cw2').onclick=()=>{closeDrawer();editPerPlayer(t,null);}; }});
}
function editLine(t,kind,l){
  const inc=kind==='income', groups=[...new Set(['Prizes','Gifts','Entertainment','Misc'].concat(t.lines.map(x=>x.group).filter(Boolean)))];
  openDrawer({kicker:t.name+(inc?' · Income':' · Expense'),title:l?l.desc:(inc?'Add income':'Add expense'),
    body:field('Description','lDesc',l?.desc||'')+(inc?'':field('Group','lGrp',l?.group||'Misc',{type:'select',options:groups}))+pair(field('Budget $','lBud',l?.budget??'',{type:'number'}),actField('Actual $','lAct',t.season,t.id,inc?'inc':'line',l?.id,l?.actual))+
      (inc&&!isClub()?`<label class="check"><input type="checkbox" id="lRaf"${l?.source==='raffle'?' checked':''}>This is season 50/50 raffle money</label>`:'')+field('Notes','lNt',l?.notes||'',{type:'textarea'}),
    save:()=>{ const d=fv('lDesc'); if(!d){ toast('Add a description'); return false; }
      const data={desc:d,budget:fnum('lBud'),actual:fnum('lAct'),notes:fv('lNt')}; if(!inc) data.group=fv('lGrp'); else data.source=$('lRaf')&&$('lRaf').checked?'raffle':'';
      if(l) Object.assign(l,data); else t[kind].push(Object.assign({id:uid()},data)); },
    del:l?()=>{ const i=t[kind].indexOf(l); t[kind].splice(i,1); toast('Removed',()=>{t[kind].splice(i,0,l);persist();render();}); }:null});
}
function editPerPlayer(t,p){
  openDrawer({kicker:t.name+' · Per-player expense',title:p?p.desc:'Add per-player expense',
    body:field('Description','ppD',p?.desc||'',{ph:'e.g. Pro shop spree'})+pair(field('Amount per player $','ppA',p?.perPlayer??'',{type:'number'}),actField('Actual $','ppAct',t.season,t.id,'pp',p?.id,p?.actual))+`<p class="hint">Budget = ${playersUsed(t)} players × amount.</p>`,
    save:()=>{ const d=fv('ppD'); if(!d){ toast('Add a description'); return false; } const data={desc:d,perPlayer:fnum('ppA'),actual:fnum('ppAct')};
      if(p) Object.assign(p,data); else t.perPlayer.push(Object.assign({id:uid(),notes:''},data)); },
    del:p?()=>{ t.perPlayer=t.perPlayer.filter(x=>x!==p); }:null});
}


/* ---------- Members ---------- */
function vMembers(m){
  if(typeof pointsOn==='function'&&pointsOn()&&view.mseg==='points'){ vPoints(m); return; }   // the Top 50 tab of the Members page (points.js)
  const y=Y(), s=db.seasons[y], amt=n0(s.dues.amount), club=isClub(), simple=club||db.kind==='group', short=orgShort(), np=club&&typeof isNonprofit==='function'&&isNonprofit();
  const boardOf=id=>db.board.filter(b=>b.memberId===id).map(b=>b.role);
  let list=members().sort((a,b)=>(a.last||'').localeCompare(b.last||'')||(a.first||'').localeCompare(b.first||''));
  const total=list.length, active=list.filter(x=>x.status!=='Inactive').length;
  const q=view.mq.toLowerCase();
  if(q) list=list.filter(x=>[memberName(x),x.email,x.phone,x.memberNo,x.ghin,x.city,companyName(x.company),x.title].join(' ').toLowerCase().includes(q));
  const filters=club?['All','Active','No birthday','Inactive']:simple?['All','Active','Inactive']:['All','Active','Board','Dues unpaid','Inactive'];
  if(!filters.includes(view.mfilter)) view.mfilter='All';
  const f=view.mfilter;
  if(f==='Active') list=list.filter(x=>x.status!=='Inactive'); if(f==='Inactive') list=list.filter(x=>x.status==='Inactive');
  if(f==='No birthday') list=list.filter(x=>x.status!=='Inactive'&&!x.dob); if(f==='Board') list=list.filter(x=>boardOf(x.id).length); if(f==='Dues unpaid') list=list.filter(x=>x.status!=='Inactive'&&memberDues(y,x.id)<amt);
  const cols=simple?'grid-template-columns:40px minmax(0,1.5fr) minmax(0,1.5fr) 130px 70px 110px 110px 90px 40px':'grid-template-columns:40px minmax(0,1.5fr) minmax(0,1.5fr) 130px 70px 150px 120px 90px 40px';
  const headRow=np?'<span></span><span>Name</span><span>Email</span><span>Phone</span><span>Hcp</span><span>City</span><span>Since</span><span>Status</span><span></span>':simple?'<span></span><span>Name</span><span>Email</span><span>Phone</span><span>Hcp</span><span>Member #</span><span>GHIN</span><span>Status</span><span></span>'
                    :`<span></span><span>Name</span><span>Email</span><span>Phone</span><span>Hcp</span><span>Board</span><span>${y} dues</span><span>Status</span><span></span>`;
  const rowOf=x=>{ const br=boardOf(x.id), paid=memberDues(y,x.id), pend=memberCharges(y,x.id).filter(c=>c.status!=='collected');
    const du=x.status==='Inactive'?['—','']:paid>=amt?['Paid '+fmt(paid),'ok']:pend.length?[`Billed ${fmt(sum(pend,c=>c.amount))} · ${pend.some(c=>c.status==='charged')?'on club account':'with club'}`,'gold']:paid>0?[fmt(paid)+' of '+fmt(amt),'gold']:s.duesPayments.length?['Unpaid','warn']:['Not recorded',''];
    const mid=np?`<span class="muted trunc">${esc(x.city||'')}</span><span class="muted">${x.joined?esc(String(x.joined).slice(0,4)):''}</span>`:simple?`<span class="muted">${esc(x.memberNo||'')}</span><span class="muted">${esc(x.ghin||'')}</span>`:`<span>${br.map(r=>`<span class="chip navy">${esc(r)}</span>`).join(' ')}</span><span><span class="chip ${du[1]}">${du[0]}</span></span>`;
    return `<div class="tr num click" data-m="${x.id}" style="${cols}"><span class="av">${initials(x)}</span><div class="cell2"><b class="trunc">${esc(memberName(x))}</b>${typeof isSubAccount==='function'&&isSubAccount(x)?`<small class="trunc">${esc(familyLabel(x))}</small>`:''}${x.company&&companyName(x.company)?`<small class="trunc">${esc([companyName(x.company),x.title].filter(Boolean).join(' · '))}</small>`:!simple&&(x.ghin||x.memberNo)?`<small>${x.ghin?'GHIN '+esc(x.ghin):'#'+esc(x.memberNo)}</small>`:''}</div><span class="trunc muted">${esc(x.email||'')}</span><span class="muted">${esc(x.phone||'')}</span><span>${esc(x.hcp??'')}</span>${mid}<span><span class="chip ${x.status==='Inactive'?'':'ok'}">${esc(x.status||'Active')}</span></span><span class="ib">${I.edit}</span></div>`; };
  m.innerHTML=head(np?'Contacts':club?'Directory':'Members',np?`Everyone ${esc(CLUB.name||CLUB_META.name)} knows — donors, guests, sponsors’ people and players. Event guest lists and tournament fields are picked from here; nobody is a “member”.`:club?`Every member of ${esc(CLUB.name||CLUB_META.name)}. Associations and small groups pick their members from this list.`:`Everyone in the ${esc(short)}. Board seats and tournament fields are picked from this list.`,
      (simple?'':btn('Dues settings','mDues','')+btn('Bill dues','mBill',''))+(KEYMODE||SCOPED?'':(club&&!np?btn('Update indexes','mHcp','',I.down):'')+btn(np?'Import a list':club?'Import club roster':'Import member list','mCsv','',I.down))+btn(np?'Add a person':'Add member','mAdd','pri',I.plus))+`
  ${typeof pointsSegHTML==='function'?pointsSegHTML():''}${typeof regCard==='function'?regCard():''}
  <div class="toolbar"><div class="search">${I.search}<input class="inp" id="mq" placeholder="${np?'Search name, email, phone or city':'Search name, email, phone, member # or GHIN'}" value="${esc(view.mq)}" aria-label="Search members"></div>
    <div class="seg">${filters.map(x=>`<button class="${f===x?'on':''}" data-mf="${x}">${x}</button>`).join('')}</div>
    <span class="muted" style="margin-left:auto;font-size:13px">${active} active${np?` of ${total} people`:simple?` of ${total}`:` · ${y} dues ${fmt(amt)}${n0(s.dues.installments)>1?` (${s.dues.installments} × ${fmt(amt/s.dues.installments)})`:''}`}</span></div>
  <div class="card" style="overflow:hidden">${list.length?`<div class="tw"><div class="t" style="min-width:980px"><div class="tr th" style="${cols}">${headRow}</div>
  ${list.map(rowOf).join('')}</div></div>`
  :`<div class="empty"><b>${total?(np?'Nobody matches':'No members match'):np?'Nobody on the list yet':club?'The directory is empty':'No members yet'}</b><span>${total?'Try a different search or filter.':np?'Import a spreadsheet of donors, past guests or players, or add people one at a time.':club?'Import the club software’s member export, or add members one at a time.':`Import the ${esc(short)} member list, add club members from the directory, or add people one at a time.`}</span></div>`}</div>`;
  const qi=$('mq'); qi.oninput=()=>{ view.mq=qi.value; const pos=qi.selectionStart; render(); const n=$('mq'); n.focus(); n.setSelectionRange(pos,pos); };
  m.querySelectorAll('[data-mf]').forEach(b=>b.onclick=()=>{view.mfilter=b.dataset.mf;render();});
  m.querySelectorAll('[data-m]').forEach(r=>r.onclick=()=>editMember(memberById(r.dataset.m)));
  $('mAdd').onclick=()=>editMember(null); const md=$('mDues'); if(md) md.onclick=editDues; const mb=$('mBill'); if(mb) mb.onclick=billDues; const mc=$('mCsv'); if(mc) mc.onclick=importRoster; const mh=$('mHcp'); if(mh) mh.onclick=updateIndexes;
  if(typeof wireRegCard==='function'){ wireRegCard(m); regSync(); }
  if(typeof wirePointsSeg==='function') wirePointsSeg(m);
}
/* one form for the club directory and for an organization's members: person fields go to the directory,
   status / joined / notes (and dues) belong to this organization */
function editMember(mm){
  if(typeof SMS!=='undefined'&&!SMS.loaded&&!KEYMODE){ smsLoad().then(()=>{ const b=$('mfSmsBox'); if(b&&typeof smsEditorHTML==='function') b.innerHTML=smsEditorHTML(mm); }); }
  const y=Y(), s=db.seasons[y], club=isClub(), simple=club||db.kind==='group', short=orgShort(), np=club&&typeof isNonprofit==='function'&&isNonprofit(); const pays=mm&&!simple?clone(s.duesPayments.filter(p=>p.memberId===mm.id)):[];
  let pickedId=mm?mm.id:'';
  const locked=(KEYMODE||SCOPED)&&!!(mm&&personById(mm.id)), L={disabled:locked};   // an admin link or a board login may add people to the directory, not change them
  const payHTML=()=>pays.map((p,i)=>`<div class="mr num" style="grid-template-columns:90px minmax(0,1fr) 28px"><input class="inp r" data-di="${i}" data-k="amount" inputmode="decimal" value="${esc(p.amount)}" aria-label="Dues amount"><input class="inp" data-di="${i}" data-k="date" value="${esc(p.date)}" placeholder="Date" aria-label="Dues date"><button class="ib" data-ddel="${i}" aria-label="Remove">${I.x}</button></div>`).join('')||'<div class="mr"><span class="muted">No dues recorded for '+y+'.</span></div>';
  const inT=mm?db.tournaments.filter(t=>t.field.some(p=>p.memberId===mm.id)):[];
  const candidates=!mm&&!club?persons().filter(p=>!membershipOf(p.id)):[];   // club members who aren't in this organization yet
  const candHTML=q=>{ q=q.toLowerCase().trim(); if(!q) return ''; return candidates.filter(p=>[memberName(p),p.email,p.memberNo].join(' ').toLowerCase().includes(q)).slice(0,8)
    .map(p=>`<button type="button" data-pk="${p.id}"><span class="av">${initials(p)}</span><b>${esc(memberName(p))}</b><span class="muted" style="margin-left:auto;font-size:12.5px">${esc(p.email||(p.memberNo?'#'+p.memberNo:''))}</span></button>`).join('')||'<span class="muted" style="padding:10px 14px;display:block">Nobody in the directory matches — fill in the form to add a new person.</span>'; };
  openDrawer({kicker:np?'Contacts':club?'Directory':short+' member',title:mm?memberName(mm):np?'Add a person':'Add member',
    body:(candidates.length?`<div class="fld"><span class="lbl">Already a club member? Add them from the directory</span><input class="inp" id="mfPick" placeholder="Search the club directory" autocomplete="off" aria-label="Search the club directory"><div class="pick" id="mfPickL" style="max-height:230px"></div><p class="hint" id="mfPicked" style="margin:0"></p></div>`:'')+
      (locked?'<p class="hint" style="margin-top:0">Directory details are kept by the club — ask the club to change them.</p>':'')+
      pair(field('First name','mfF',mm?.first||'',L),field('Last name','mfL',mm?.last||'',L))+pair(field('Email','mfE',mm?.email||'',L),field('Phone','mfP',mm?.phone||'',L))+
      (locked||typeof smsEditorHTML!=='function'?'':`<div id="mfSmsBox">${smsEditorHTML(mm)}</div>`)+
      pair(field('Handicap index','mfH',mm?.hcp??'',L),field('GHIN','mfG',mm?.ghin||'',L))+(np?field('Address','mfA',mm?.address1||'',L)+`<input type="hidden" id="mfNo" value="${esc(mm?.memberNo||'')}">`:pair(field('Member #','mfNo',mm?.memberNo||'',L),field('Address','mfA',mm?.address1||'',L)))+pair(field('Gender','mfSex',mm?.gender||mm?.sex||'',Object.assign({type:'select',options:GENDERS},L)),field('Date of birth','mfDob',mm?.dob||'',Object.assign({type:'date',hint:mm&&!mm.dob&&!locked?'No birthday on file yet — every member and family member should have one.':''},L)))+`<div style="display:grid;grid-template-columns:minmax(0,2fr) 70px minmax(0,1fr);gap:12px">${field('City','mfC',mm?.city||'',L)}${field('State','mfSt',mm?.state||'',L)}${field('Zip','mfZ',mm?.zip||'',L)}</div>`+
      (locked?'':crmPersonFields(mm))+
      pair(field(np?'Status':club?'Club status':short+' status','mfS',mm?.status||'Active',{type:'select',options:['Active','Inactive']}),field(np?'Known since':'Joined','mfJ',mm?.joined||'',{type:'date'}))+
      (club&&typeof acctOn==='function'&&acctOn()&&!locked?`<p class="lbl" style="margin-top:4px">Billing</p>`+membershipFields(mm||{}):'')+
      (simple?'':`<div class="fld"><div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl">${y} dues · ${fmt(s.dues.amount)}, not prorated</span><button class="btn sm" id="dAdd" type="button">${I.plus}Record payment</button></div><div class="mini"><div id="dRows">${payHTML()}</div></div></div>`)+
      (mm&&mm.ggId?`<p class="hint">Golf Genius ID ${esc(mm.ggId)}${mm.memberType?' · member type '+esc(mm.memberType):''}</p>`:'')+(inT.length?`<div class="fld"><span class="lbl">Tournaments</span><span>${inT.map(t=>esc(t.name)+' ('+t.season+')').join(', ')}</span></div>`:'')+field('Notes','mfNt',mm?.notes||'',{type:'textarea'}),
    wire:r=>{ const bind=()=>{ r.querySelectorAll('[data-di]').forEach(e=>e.oninput=()=>pays[+e.dataset.di][e.dataset.k]=e.value); r.querySelectorAll('[data-ddel]').forEach(b=>b.onclick=()=>{pays.splice(+b.dataset.ddel,1);r.querySelector('#dRows').innerHTML=payHTML();bind();}); };
      bind(); if(!locked) wireCrmPersonFields(r); if(typeof wireMembershipFields==='function') wireMembershipFields(r,mm||{}); const da=r.querySelector('#dAdd'); if(da) da.onclick=()=>{ const inst=n0(s.dues.amount)/Math.max(1,n0(s.dues.installments)); const d=new Date(); pays.push({id:uid(),amount:inst,date:(d.getMonth()+1)+'/'+d.getDate()}); r.querySelector('#dRows').innerHTML=payHTML(); bind(); };
      const pk=r.querySelector('#mfPick'); if(pk){ const L=r.querySelector('#mfPickL'), who=r.querySelector('#mfPicked'); L.style.display='none';
        pk.oninput=()=>{ L.innerHTML=candHTML(pk.value); L.style.display=L.innerHTML?'':'none'; L.querySelectorAll('[data-pk]').forEach(b=>b.onclick=()=>{ const p=personById(b.dataset.pk); pickedId=p.id;
          [['mfF','first'],['mfL','last'],['mfE','email'],['mfP','phone'],['mfH','hcp'],['mfG','ghin'],['mfNo','memberNo'],['mfSex','gender'],['mfDob','dob'],['mfA','address1'],['mfC','city'],['mfSt','state'],['mfZ','zip']].forEach(([id,k])=>{ r.querySelector('#'+id).value=p[k]??''; });
          who.innerHTML=`Adding <b>${esc(memberName(p))}</b> from the directory to the ${esc(short)}.`; L.style.display='none'; pk.value=''; }); }; } },
    save:()=>{ const first=fv('mfF'), last=fv('mfL'); if(!first&&!last){ toast('Enter a name'); return false; }
      const data=locked?{status:fv('mfS'),joined:fv('mfJ'),notes:fv('mfNt')}:{first,last,email:fv('mfE'),phone:fv('mfP'),hcp:fv('mfH'),ghin:fv('mfG'),memberNo:fv('mfNo'),gender:fv('mfSex'),dob:fv('mfDob'),address1:fv('mfA'),city:fv('mfC'),state:fv('mfSt'),zip:fv('mfZ'),status:fv('mfS'),joined:fv('mfJ'),notes:fv('mfNt')};
      if(!locked) Object.assign(data,readCrmPersonFields());   // company, title, contact types (crm.js)
      const p=upsertMember(pickedId||null,data); if(club&&typeof acctOn==='function'&&acctOn()&&!locked&&$('bmC')) readMembership(p);
      if(!locked&&$('mfSms')&&typeof smsConsentStaff==='function'){ const want=$('mfSms').checked, had=smsConsentOf(p.phone)==='in'; if(want!==had&&smsE164(p.phone)) smsConsentStaff(p,want).then(r=>{ if(r&&r.error) toast(r.error); }); }
      if(!club) s.duesPayments=s.duesPayments.filter(x=>x.memberId!==p.id).concat(pays.filter(x=>n0(x.amount)).map(x=>({id:x.id||uid(),memberId:p.id,amount:n0(x.amount),date:x.date||''}))); },
    del:mm?()=>{ if(inT.length&&!confirm(`${memberName(mm)} is in ${inT.length} tournament field(s). Remove anyway?`)) return false;
      removeMember(mm.id); toast(club?'Removed from the directory':`Removed from the ${short} — still in the club directory`); }:null,delLabel:club?'Remove from directory':'Remove from '+short});
}
function editDues(){
  const s=db.seasons[Y()];
  openDrawer({kicker:Y()+' season',title:'Dues settings',body:pair(field('Annual dues $','duA',s.dues.amount,{type:'number'}),field('Charged in','duI',s.dues.installments,{type:'select',options:[[1,'1 payment'],[2,'2 payments'],[4,'4 payments']]}))+
      `<label class="check"><input type="checkbox" id="duAuto"${s.dues.autoBill===false?'':' checked'}>Bill new members through the club automatically</label><p class="hint">Not prorated: members who join late still owe the full year. The club collects dues on the ${esc(orgShort())}’s behalf: every bill goes to the club’s Dues collection list, the club puts it on the member’s account, and when it marks the charge collected the payment is recorded here, on the member. The season budget counts active members × annual dues.</p>`,
    save:()=>{ s.dues={amount:fnum('duA'),installments:+fv('duI')||1,autoBill:$('duAuto').checked}; }});
}
const duesBilledText=s=>{ const c=s.duesCharges||[]; const open=c.filter(x=>x.status!=='collected'); return `${c.length} billed · ${open.length} still with the club · ${fmt(sum(c.filter(x=>x.status==='collected'),x=>x.amount))} collected`; };
/* bill the season's dues to the club, for every active member who still owes and has nothing pending */
function billDues(){
  const y=Y(), s=db.seasons[y], amt=n0(s.dues.amount), inst=Math.max(1,n0(s.dues.installments));
  const owes=m=>Math.max(0,amt-memberDues(y,m.id)-sum(memberCharges(y,m.id).filter(c=>c.status!=='collected'),c=>c.amount));
  const who=members().filter(m=>m.status!=='Inactive'&&owes(m)>0.004);
  openDrawer({kicker:y+' season',title:'Bill dues through the club',saveLabel:'Send to the club',
    body:pair(field('Per member $','bdA',inst>1?Math.round(amt/inst*100)/100:amt,{type:'number',hint:inst>1?`${inst} installments of ${fmt(amt/inst)}`:'the full year'}),field('Shown on the member’s account as','bdD',duesDesc(y,orgShort())))+
      `<div class="fld"><span class="lbl">Who</span><div class="mini">${who.length?who.slice(0,12).map(m=>`<div class="mr" style="grid-template-columns:minmax(0,1fr) 90px"><span>${esc(memberName(m))}</span><span class="r muted">owes ${fmt(owes(m))}</span></div>`).join('')+(who.length>12?`<div class="mr"><span class="muted">… and ${who.length-12} more</span></div>`:''):'<div class="mr"><span class="muted">Everyone has paid or already has a bill with the club.</span></div>'}</div></div>
      <p class="hint">Each member is billed the smaller of this amount and what they still owe. The club sees the list under Dues collection, charges the member accounts, and the money is credited to the ${esc(orgShort())}.</p>`,
    save:()=>{ if(!who.length){ toast('Nothing to bill'); return false; } const per=fnum('bdA'), desc=fv('bdD')||duesDesc(y,orgShort()); if(per<=0){ toast('Enter an amount'); return false; }
      who.forEach(m=>addDuesCharge(s,m.id,Math.min(per,owes(m)),desc)); toast(`${who.length} member${who.length===1?'':'s'} billed through the club`); }});
}
/* ---------- Dues collection (club hub): every association's bills, charged to member accounts and collected ---------- */
function vCollections(m){
  if(!isClub()||(typeof duesOn==='function'&&!duesOn())){ go('dash'); return; }
  const y=Y(), rows=[];
  for(const {meta,db:od} of orgDocs()){ if(meta.kind!=='association') continue; const s=od.seasons&&od.seasons[y]; if(!s) continue;
    for(const c of s.duesCharges||[]){ const p=personById(c.memberId); rows.push({c,s,org:meta,p,name:p?memberName(p):'Former member',no:p&&p.memberNo||''}); } }
  rows.sort((a,b)=>(b.c.date||'').localeCompare(a.c.date||'')||a.name.localeCompare(b.name));
  const F=[['open','To charge'],['charged','On account'],['collected','Collected'],['all','All']]; if(!F.some(([k])=>k===view.cfilter)) view.cfilter='open';
  const cnt=k=>rows.filter(r=>r.c.status===k), show=view.cfilter==='all'?rows:cnt(view.cfilter);
  const tot=l=>fmt(sum(l,r=>r.c.amount));
  const cols='grid-template-columns:minmax(150px,1.6fr) 90px 110px minmax(120px,1.4fr) 90px 100px 150px 250px';
  m.innerHTML=head('Dues collection','Associations bill their dues here; the club charges each member’s account and marks the money collected. It is credited to the association — the club keeps none of it.',
      btn('Export to charge (CSV)','clCsv','',I.down)+btn('All open → on account','clCharge','')+btn('All on account → collected','clCollect','pri'))+`
  <div class="grid g3">${kpi('To charge',tot(cnt('open')),cnt('open').length+' members')}${kpi('On member accounts',tot(cnt('charged')),cnt('charged').length+' charges')}${kpi('Collected · '+y,tot(cnt('collected')),cnt('collected').length+' charges paid over')}</div>
  <div class="tabs">${F.map(([k,l])=>`<button class="tab${view.cfilter===k?' on':''}" data-cf="${k}">${l}${k==='all'?'':' · '+cnt(k).length}</button>`).join('')}</div>
  <div class="card" style="overflow:hidden">${show.length?`<div class="tw"><div class="t" style="min-width:980px"><div class="tr th" style="${cols}"><span>Member</span><span>Member #</span><span>For</span><span>Charge</span><span class="r">Amount</span><span>Billed</span><span>Status</span><span></span></div>
    ${show.map(r=>`<div class="tr num" style="${cols}"><div class="cell2"><b class="trunc">${esc(r.name)}</b>${r.p&&r.p.email?`<small>${esc(r.p.email)}</small>`:''}</div><span class="muted">${esc(r.no)}</span><span><span class="chip navy">${esc(r.org.short||r.org.name)}</span></span><span class="trunc">${esc(r.c.desc||'Dues')}</span><b class="r">${fmt(r.c.amount)}</b><span class="muted">${esc(r.c.date||'')}</span>
      <span>${r.c.status==='collected'?`<span class="chip ok">Collected ${esc(r.c.collectedAt||'')}</span>`:r.c.status==='charged'?`<span class="chip gold">On account ${esc(r.c.chargedAt||'')}</span>`:'<span class="chip warn">To charge</span>'}</span>
      <span class="actions">${r.c.status==='open'?`<button class="btn sm" data-ch="${r.c.id}">Put on account</button>`:''}${r.c.status!=='collected'?`<button class="btn sm" data-co="${r.c.id}">Collected</button>`:''}${r.c.status==='open'?`<button class="ib" data-cx="${r.c.id}" aria-label="Cancel charge">${I.x}</button>`:''}</span></div>`).join('')}
    </div></div>`:`<div class="empty"><b>${rows.length?'Nothing here':'No dues to collect'}</b><span>${rows.length?'Try another tab.':'When an association bills its members (Members → Bill dues, or automatically when someone joins), the charges appear here.'}</span></div>`}</div>`;
  const today=()=>new Date().toISOString().slice(0,10), md=()=>{ const d=new Date(); return (d.getMonth()+1)+'/'+d.getDate(); };
  const find=id=>rows.find(r=>r.c.id===id);
  const charge=r=>{ r.c.status='charged'; r.c.chargedAt=today(); if(typeof acctPostDues==='function') acctPostDues(r); };
  const collect=r=>{ r.c.status='collected'; r.c.collectedAt=today(); if(!r.c.chargedAt) r.c.chargedAt=today(); r.s.duesPayments.push({id:uid(),memberId:r.c.memberId,amount:n0(r.c.amount),date:md(),method:'Club account',chargeId:r.c.id}); if(typeof acctCollectDues==='function') acctCollectDues(r); };
  m.querySelectorAll('[data-cf]').forEach(b=>b.onclick=()=>{ view.cfilter=b.dataset.cf; render(); });
  m.querySelectorAll('[data-ch]').forEach(b=>b.onclick=()=>{ charge(find(b.dataset.ch)); persist(); render(); });
  m.querySelectorAll('[data-co]').forEach(b=>b.onclick=()=>{ collect(find(b.dataset.co)); persist(); render(); toast('Collected — credited to the '+(find(b.dataset.co).org.short||'association')); });
  m.querySelectorAll('[data-cx]').forEach(b=>b.onclick=()=>{ const r=find(b.dataset.cx); if(!confirm(`Cancel the ${fmt(r.c.amount)} charge for ${r.name}? The ${r.org.short||'association'} will see it is gone.`)) return; r.s.duesCharges=r.s.duesCharges.filter(c=>c!==r.c); persist(); render(); });
  $('clCharge').onclick=()=>{ const l=cnt('open'); if(!l.length){ toast('Nothing to charge'); return; } if(!confirm(`Mark ${l.length} charge${l.length===1?'':'s'} as put on member accounts?`)) return; l.forEach(charge); persist(); render(); };
  $('clCollect').onclick=()=>{ const l=cnt('charged'); if(!l.length){ toast('Nothing on account to collect'); return; } if(!confirm(`Mark ${l.length} charge${l.length===1?'':'s'} (${tot(l)}) as collected and credit the associations?`)) return; l.forEach(collect); persist(); render(); };
  $('clCsv').onclick=()=>{ const l=cnt('open'); if(!l.length){ toast('Nothing to export'); return; } const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
    dl([['Member #','Last','First','Email','Association','Description','Amount','Billed'].map(q).join(',')].concat(l.map(r=>[r.no,r.p?r.p.last:'',r.p?r.p.first:r.name,r.p?r.p.email:'',r.org.short||r.org.name,r.c.desc,n0(r.c.amount).toFixed(2),r.c.date].map(q).join(','))).join('\n'),'text/csv','dues-to-charge-'+today()+'.csv'); };
}
/* ---------- Field roster import (Golf Genius event registration export) ---------- */
function qKind(label){ const l=label.toLowerCase(); return /plus ?1|plus one|\+ ?1|guest/.test(l)?'plus1':/dinner|banquet/.test(l)?'dinner':/par ?3/.test(l)?'par3':'other'; }
function qShort(label){ const k=qKind(label); if(k==='plus1') return '+1'; if(k==='dinner') return 'Dinner'; if(k==='par3') return 'Par 3';
  const s=label.replace(/^(are|will|do|did|would) you\s+/i,'').replace(/\?\s*$/,'').trim(); return s.length>18?s.slice(0,17)+'…':s; }
const yes=v=>/^(y|yes|true|1|x)$/i.test(String(v||'').trim());
/* the sign-up questions typed in Tournament details: one per line; a question already there keeps its key (and the answers on the field) */
function setFieldQuestions(t,text){ const labels=String(text||'').split('\n').map(x=>x.trim()).filter(Boolean), old=new Map((t.fieldQuestions||[]).map(q=>[q.label,q]));
  t.fieldQuestions=labels.map(l=>old.get(l)||{key:uid(),label:l,short:qShort(l),kind:qKind(l)}); }
function fieldRSVP(t){
  const qs=t.fieldQuestions||[], d=qs.find(q=>q.kind==='dinner'), p1=qs.find(q=>q.kind==='plus1'), p3=qs.find(q=>q.kind==='par3');
  const cnt=q=>q?t.field.filter(p=>yes((p.answers||{})[q.key])).length:null;
  const dinner=cnt(d), guests=p1?t.field.filter(p=>yes((p.answers||{})[p1.key])&&(!d||yes((p.answers||{})[d.key]))).length:null;
  return {dinner,guests,headcount:dinner==null?null:dinner+(guests||0),par3:cnt(p3),others:qs.filter(q=>q.kind==='other').map(q=>({q,n:cnt(q)}))};
}
function importField(t){
  openDrawer({kicker:t.name+' · Field',title:'Import tournament roster',
    body:`<p style="margin:0">Upload the Golf Genius registration export for this event (<b>.xlsx</b>), or any spreadsheet with first and last name columns.</p>
      <p class="hint">Team Id sets the teams. RSVP questions (dinner, plus one, Par 3 and any others) are kept with each player. Players are matched to Members by name together with the GHIN or e-mail — a family member who shares one is never picked in someone’s place. You’ll see a preview first, and uploading a newer version updates the field.</p>
      <input type="file" id="fieldF" accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" class="inp" style="padding-top:8px"><p class="hint" id="fieldMsg" aria-live="polite"></p>`,
    wire:r=>{ r.querySelector('#fieldF').onchange=async e=>{ const f=e.target.files[0]; if(!f) return; const msg=r.querySelector('#fieldMsg'); msg.style.color=''; msg.textContent='Reading '+f.name+'…';
      try{ const res=mapRoster(await readRosterFile(f)); if(!res.people.length) throw new Error('No players found under the header row'); closeDrawer(); previewField(t,res,f.name); }
      catch(err){ msg.style.color='var(--neg)'; msg.textContent=err.message||'Couldn’t read that file'; } }; }});
}
function previewField(t,res,fname){
  const size=t.teamSize||2, used=new Set();
  const rows=res.people.map((p,i)=>{ const m=matchMember(p,used,true); if(m) used.add(m.id); return {p,m,team:parseInt(p.team,10)||0,i}; });
  // players without a team number: keep file order, pair them up
  let nextT=Math.max(0,...rows.map(r=>r.team))+1, open=0;
  rows.forEach(r=>{ if(!r.team){ if(open===0) nextT++; r.team=nextT-1; open=(open+1)%size; } });
  const newMembers=rows.filter(r=>!r.m);
  const inField=new Map(t.field.map(x=>[x.memberId,x]));
  const matchedIds=new Set(rows.filter(r=>r.m).map(r=>r.m.id));
  const added=rows.filter(r=>!r.m||!inField.has(r.m.id)), moved=rows.filter(r=>r.m&&inField.has(r.m.id)&&(inField.get(r.m.id).team||0)!==r.team);
  const removed=t.field.filter(x=>!matchedIds.has(x.memberId));
  const teamSizes={}; rows.forEach(r=>teamSizes[r.team]=(teamSizes[r.team]||0)+1);
  const odd=Object.entries(teamSizes).filter(([,n])=>n!==size);
  const newerHcp=r=>r.m&&r.p.hcp&&String(r.m.hcp??'')!==r.p.hcp&&!(r.m.hcpAt&&res.fileDate<r.m.hcpAt);
  const hcpChanges=rows.filter(newerHcp).length;
  const fills=rows.filter(r=>r.m&&['phone','email','ghin'].some(k=>r.p[k]&&!r.m[k])).length;
  const qs=res.questions;
  const tally=qs.map(q=>`${esc(qShort(q))}: ${rows.filter(r=>yes(r.p.answers[q])).length} yes`).join(' · ');
  const pn=r=>esc(r.m?memberName(r.m):r.p.first+' '+r.p.last);
  openDrawer({kicker:'Import · '+fname,title:'Review roster',saveLabel:`Import ${rows.length} players`,
    body:`<div class="grid g3" style="gap:10px">${[['Players',rows.length],['Teams',Object.keys(teamSizes).length],['New to field',added.length]].map(([l,v])=>`<div class="card pad kpi" style="padding:14px"><span class="lbl">${l}</span><span class="v num" style="font-size:30px">${v}</span></div>`).join('')}</div>
      <p class="hint">${rows.length-newMembers.length} matched to existing members${rows.filter(r=>r.m&&r.m.status==='Inactive').length?` (${rows.filter(r=>r.m&&r.m.status==='Inactive').length} Inactive)`:''}${newMembers.length?` · <b>${newMembers.length} not in Members</b>`:''}${moved.length?` · ${moved.length} changing teams`:''}${res.skippedGuests?` · ${res.skippedGuests} guests skipped`:''}.</p>
      ${qs.length?`<div class="fld"><span class="lbl">RSVP questions found</span><span style="font-size:13.5px">${tally}</span></div>`:''}
      ${odd.length?`<div class="banner">${odd.length} team${odd.length>1?'s don’t':' doesn’t'} have ${size} players: ${odd.slice(0,6).map(([n,c])=>'Team '+n+' ('+c+')').join(', ')}${odd.length>6?'…':''}. They’ll import as-is so you can fix them on the Field tab.</div>`:''}
      ${newMembers.length?`<div class="fld"><span class="lbl">Not on the ${esc(orgShort())} member list — will play as Not Active</span><div class="mini">${newMembers.slice(0,6).map(r=>`<div class="mr"><div class="cell2"><b>${pn(r)}</b><small>${esc([r.p.email,r.p.ghin&&'GHIN '+r.p.ghin].filter(Boolean).join(' · '))}</small></div></div>`).join('')}${newMembers.length>6?`<div class="mr"><span class="muted">+ ${newMembers.length-6} more</span></div>`:''}</div></div>`:''}
      ${removed.length?`<div class="fld"><span class="lbl">In the field now but not in this roster</span><div class="mini">${removed.slice(0,6).map(x=>`<div class="mr"><b>${esc(memberName(memberById(x.memberId))||'Unknown')}</b></div>`).join('')}${removed.length>6?`<div class="mr"><span class="muted">+ ${removed.length-6} more</span></div>`:''}</div></div>`:''}
      <div class="fld" style="gap:10px">
        ${newMembers.length?`<label class="check"><input type="checkbox" id="fiAdd" checked>Add the ${newMembers.length} player${newMembers.length>1?'s':''} who aren’t on the ${esc(orgShort())} member list as <b>Inactive</b> (they still play, marked Not Active)</label>`:''}
        ${hcpChanges||fills?`<label class="check" style="align-items:flex-start"><input type="checkbox" id="fiUpd" checked><span>Update members from this roster <span class="muted">(${hcpChanges} handicap index${hcpChanges===1?'':'es'}${fills?`, fill in ${fills} missing phone/email/GHIN`:''})</span></span></label>`:''}
        ${removed.length?`<label class="check"><input type="checkbox" id="fiRem" checked>Remove the ${removed.length} player${removed.length>1?'s':''} not in this roster from the field</label>`:''}
        <label class="check"><input type="checkbox" id="fiPaid">Mark every imported player’s entry fee as paid</label>
        ${t.budgetBasis!=='field'?`<label class="check" style="align-items:flex-start"><input type="checkbox" id="fiBasis"><span>Use the field for the budget player count <span class="muted">(now ${n0(t.plannedPlayers)} planned → ${rows.length} in the field)</span></span></label>`:''}
      </div>`,
    save:()=>{
      const chk=id=>$(id)&&$(id).checked, before={field:clone(t.field),members:memberSnapshot(),q:clone(t.fieldQuestions||[]),basis:t.budgetBasis};
      if(newMembers.length&&!chk('fiAdd')&&!confirm(`${newMembers.length} player(s) aren’t in Members and will be left out of the field. Continue?`)) return false;
      // questions
      const qmap=new Map((t.fieldQuestions||[]).map(q=>[q.label,q]));
      qs.forEach(l=>{ if(!qmap.has(l)) qmap.set(l,{key:uid(),label:l,short:qShort(l),kind:qKind(l)}); });
      t.fieldQuestions=[...qmap.values()];
      const keyOf=l=>qmap.get(l).key;
      const upd=chk('fiUpd'), paid=chk('fiPaid');
      const next=[];
      for(const r of rows){
        let m=r.m;
        if(!m){ if(!chk('fiAdd')) continue; const d={status:'Inactive',joined:'',notes:'Added from the '+t.name+' roster',source:'field-roster'}; ROSTER_FIELDS.forEach(([k])=>{ if(k!=='ggId') rosterSet(d,k,r.p[k]||''); }); if(r.p.hcp) d.hcpAt=res.fileDate; m=upsertMember(null,d); }
        else if(upd){ if(newerHcp(r)){ m.hcp=r.p.hcp; m.hcpAt=res.fileDate; } ['phone','email','ghin','address1','city','state','zip'].forEach(k=>{ if(r.p[k]&&!m[k]&&!(k==='ghin'&&persons().some(x=>x.id!==m.id&&x.ghin===r.p[k]))) m[k]=r.p[k]; }); }   /* a GHIN is one person's: never copied onto a second record */
        const prev=inField.get(m.id)||{};
        const answers=Object.assign({},prev.answers||{}); qs.forEach(l=>{ answers[keyOf(l)]=r.p.answers[l]||''; });
        next.push({id:prev.id||uid(),memberId:m.id,team:r.team,paid:paid||!!prev.paid,skins:!!prev.skins,entryNo:r.p.entryNo||prev.entryNo||'',regId:r.p.ggId||prev.regId||'',answers});
      }
      const keep=chk('fiRem')?[]:removed;
      t.field=next.concat(keep);
      if(chk('fiBasis')) t.budgetBasis='field';
      t.rosterFile=fname; t.rosterImportedAt=new Date().toISOString();
      toast(`${next.length} players imported into ${new Set(next.map(x=>x.team)).size} teams`,()=>{ t.field=before.field; memberRestore(before.members); t.fieldQuestions=before.q; t.budgetBasis=before.basis; persist(); render(); });
    }});
}

/* ---------- Member roster import (Golf Genius export, any .xlsx/.xls/.csv) ----------
   Finds the header row itself, maps columns by name, previews new vs. updated,
   and matches existing members by Golf Genius ID → GHIN → email → name so a newer
   export updates people instead of duplicating them. */
function loadXLSX(){ if(window.XLSX) return Promise.resolve();
  return new Promise((ok,bad)=>{ const s=document.createElement('script'); s.src='https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload=ok; s.onerror=()=>bad(new Error('Couldn’t load the spreadsheet reader — check your connection')); document.head.appendChild(s); }); }
const ROSTER_COLS={
  ggId:/^(id\b|id \(|golf ?genius( player)? id)/, email:/^e-?mail( address)?$/, first:/^first( name)?$/, last:/^last( name)?$/,
  full:/^(full ?name|name|player|golfer)$/, handle:/^handle$/, phone:/(cell|mobile)( phone)?$|^phone( number)?$/, hcp:/^(index|handicap( index)?|hcp|hi)$/,
  ghin:/^ghin( ?(id|#|no\.?|number))?$/, memberNo:/^member ?(#|no\.?|number|id)$/, company:/^(company|organi[sz]ation|employer|business|firm)( name)?$/, title:/^(job )?title$|^position$/, addr1:/^address ?1?$/, addr2:/^address ?2$/, city:/^city$/, state:/^state$/,
  zip:/^(zip|zip ?code|postal( code)?)$/, team:/^team( ?(id|#|no\.?|number))?$/, entryNo:/^entry( ?(#|no\.?|number))?$/, dob:/(date of )?birth|^dob$/, memberType:/^member ?type$/, mg:/member or guest|^guest$/, gender:/^gender$/
};
async function readRosterFile(f){
  const ext=(f.name.split('.').pop()||'').toLowerCase(); let rows;
  if(ext==='csv'&&!window.XLSX){ try{ await loadXLSX(); }catch(_){ rows=parseCSV(await f.text()); } }
  if(!rows){ await loadXLSX(); const wb=XLSX.read(await f.arrayBuffer(),{type:'array'});
    let best=null; for(const n of wb.SheetNames){ const r=XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:false,defval:''}); if(!best||r.length>best.length) best=r; } rows=best||[]; }
  return rows.map(r=>r.map(c=>String(c??'').trim()));
}
function mapRoster(rows){
  let hi=-1, map={};
  for(let i=0;i<Math.min(rows.length,30)&&hi<0;i++){
    const m={}; rows[i].forEach((h,ci)=>{ const k=h.toLowerCase().replace(/\s+/g,' ').trim(); for(const [key,re] of Object.entries(ROSTER_COLS)) if(m[key]===undefined&&re.test(k)){ m[key]=ci; break; } });
    if((m.first!==undefined&&m.last!==undefined)||m.full!==undefined||m.handle!==undefined){ hi=i; map=m; }
  }
  let fileDate=Date.now();
  for(const r of rows.slice(0,Math.max(hi,0))){ const mt=/created on\s+(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})\s*([AP]M)?/i.exec(r.join(' ')); if(mt){ let hh=+mt[4]%12; if(/pm/i.test(mt[6]||'')) hh+=12; fileDate=new Date(+mt[3],+mt[1]-1,+mt[2],hh,+mt[5]).getTime(); break; } }
  const questions=[];
  if(hi>=0) rows[hi].forEach((h,ci)=>{ if(/\?\s*$|^(are|will|do|did|would) you\b/i.test(h.trim())&&!Object.values(map).includes(ci)) questions.push({ci,label:h.trim()}); });
  if(hi<0) throw new Error('Couldn’t find a header row with First Name and Last Name (or Name)');
  const people=[]; let skippedGuests=0, skippedBlank=0;
  for(const r of rows.slice(hi+1)){
    const g=k=>map[k]!==undefined?(r[map[k]]||'').trim():'';
    let first=g('first'), last=g('last');
    if(!first&&!last){ const h=g('handle'); if(h.includes(',')){ [last,first]=h.split(',').map(s=>s.trim()); } else { const p=(g('full')||h).split(/\s+/).filter(Boolean); first=p.shift()||''; last=p.join(' '); } }
    if(!first&&!last){ if(r.some(c=>c)) skippedBlank++; continue; }
    if(/guest/i.test(g('mg'))){ skippedGuests++; continue; }
    people.push({ggId:g('ggId').replace(/\D/g,'')?g('ggId'):'',first,last,email:g('email').toLowerCase(),phone:g('phone'),hcp:g('hcp'),ghin:g('ghin'),memberNo:g('memberNo'),
      address1:g('addr1'),address2:g('addr2'),city:g('city'),state:g('state'),zip:g('zip'),dob:g('dob'),memberType:g('memberType'),company:g('company'),title:g('title'),
      team:g('team'),entryNo:g('entryNo'),answers:Object.fromEntries(questions.map(q=>[q.label,(r[q.ci]||'').trim()]))});
  }
  return {people,skippedGuests,skippedBlank,columns:Object.keys(map),questions:questions.map(q=>q.label),fileDate};
}
const ROSTER_FIELDS=[['first','First name'],['last','Last name'],['email','Email'],['phone','Phone'],['hcp','Handicap'],['ghin','GHIN'],['memberNo','Member #'],['ggId','Golf Genius ID'],
  ['address1','Address'],['address2','Address 2'],['city','City'],['state','State'],['zip','Zip'],['dob','Date of birth'],['memberType','Member type'],['title','Title'],['company','Company']];
/* a file names a company; a person carries its id (crm.js) — the planner compares names and the import makes the company */
const rosterVal=(m,k)=>k==='company'?companyName(m.company):(m[k]??'');
const rosterSet=(m,k,v)=>{ if(k==='company'){ const c=v?companyFor(v,{create:true}):null; m.company=c?c.id:''; } else m[k]=v; };
/* match a row from a file to someone already in the club directory: member number → Golf Genius ID → GHIN → email → name */
/* One row of a file → one person. An identifier decides only when the NAME agrees, or when nobody in the directory has that name.
   The owner, Dec 9, 2026: "when importing the roster it is replacing Seth Harris with Hayes Harris his wife and Schyler Witt with his
   son Brody" — the wife's and the son's records carried the player's GHIN (an earlier import had filled it in), and the GHIN was tried
   before the name. Order now: an identifier held by someone of the same name → the same name → an identifier alone, and that last one
   only when one person holds it and the names could be the same person (a nickname, a short form, a typo, or a changed surname). */
const NICKNAMES=['robert bob bobby rob robbie','william bill billy will willie','richard rick dick rich ricky','james jim jimmy jamie','michael mike mickey','joseph joe joey','charles chuck charlie chas','edward ed eddie ted','theodore ted teddy theo','anthony tony','john jack johnny jon','jonathan jon jonny','henry hank harry','harold hal harry','margaret peggy maggie meg','elizabeth liz beth betsy betty','katherine kate katie kathy kathryn catherine cathy','lawrence larry','gerald jerry','jerome jerry','eugene gene','francis frank','franklin frank','andrew andy drew','stephen steven steve','david dave davey','daniel dan danny','thomas tom tommy','christopher chris','matthew matt','nicholas nick','patrick pat','patricia pat patty trish','kenneth ken kenny','ronald ron ronnie','donald don donnie','jeffrey jeff geoff geoffrey','gregory greg','douglas doug','timothy tim','samuel sam sammy','benjamin ben','alexander alex','zachary zach zack','joshua josh','jacob jake','nathan nate nathaniel','peter pete','frederick fred freddie','albert al','alan al allen allan','leonard len lenny','clifford cliff','russell russ rusty','randall randy','bradley brad','terrence terry','vincent vince vinny','wesley wes','walter walt','raymond ray','phillip phil philip','susan sue susie','deborah deb debbie','barbara barb','rebecca becky','jennifer jen jenny','kimberly kim','pamela pam','cynthia cindy','christine chris christy','victoria vicky tori'].map(g=>g.split(' '));
function firstNamesFit(a,b){
  const k=x=>(x||'').toLowerCase().replace(/[^a-z]/g,''); a=k(a); b=k(b); if(!a||!b) return false; if(a===b) return true;
  const [s,l]=a.length<=b.length?[a,b]:[b,a]; if(s.length>=3&&l.startsWith(s)) return true;
  if(NICKNAMES.some(g=>g.includes(a)&&g.includes(b))) return true;
  if(s.length<5||l.length-s.length>2) return false;   // a typo or a spelling (Schyler / Schuyler / Skyler): two edits at most
  let prev=Array.from({length:l.length+1},(_,i)=>i); for(let i=1;i<=s.length;i++){ const cur=[i]; for(let j=1;j<=l.length;j++) cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(s[i-1]===l[j-1]?0:1)); prev=cur; }
  return prev[l.length]<=2;
}
function matchPerson(p,used,noGG){
  const key=x=>(x||'').toLowerCase().replace(/[^a-z]/g,''), P=persons().filter(x=>!used.has(x.id)), same=x=>key(x.first)===key(p.first)&&key(x.last)===key(p.last);
  const tries=[['memberNo',x=>p.memberNo&&x.memberNo===p.memberNo],['ggId',x=>!noGG&&p.ggId&&x.ggId===p.ggId],['ghin',x=>p.ghin&&x.ghin===p.ghin],['email',x=>p.email&&(x.email||'').toLowerCase()===p.email]];
  const alone=[];
  for(const [how,t] of tries){ const c=P.filter(t); if(!c.length) continue; const m=c.find(same); if(m) return {m,how}; if(c.length===1) alone.push({m:c[0],how}); }
  const named=P.find(same); if(named) return {m:named,how:'name'};
  for(const w of alone){ const lastOK=key(w.m.last)===key(p.last); if((lastOK&&firstNamesFit(w.m.first,p.first))||(!lastOK&&key(w.m.first)===key(p.first)&&key(p.first))) return w; }
  return null;
}
function matchMember(p,used,noGG){ const r=matchPerson(p,used,noGG); return r?r.m:null; }
function planRoster(people,fileDate){
  const used=new Set(), plan={add:[],join:[],update:[],same:[],conflict:[]}, club=isClub();
  const changesFor=(m,p)=>ROSTER_FIELDS.filter(([k])=>p[k]&&String(rosterVal(m,k))!==p[k]&&!(k==='hcp'&&m.hcpAt&&fileDate<m.hcpAt)).map(([k,l])=>({k,l,from:rosterVal(m,k),to:p[k]}));
  for(const p of people){
    const r=matchPerson(p,used);
    if(!r){ plan.add.push(p); continue; }
    const m=r.m; used.add(m.id);
    // a match on name alone that disagrees on an identifier is a decision for a person, not a guess
    const clash=r.how==='name'?['memberNo','ghin','email'].filter(k=>p[k]&&m[k]&&String(m[k]).toLowerCase()!==String(p[k]).toLowerCase()):[];
    if(clash.length){ plan.conflict.push({m,p,clash,changes:changesFor(m,p)}); continue; }
    const changes=changesFor(m,p), ms=club?null:membershipOf(m.id);
    if(!club&&!ms){ plan.join.push({m,p,changes}); continue; }
    if((club?m.status:ms.status)==='Inactive') changes.push({k:'status',l:'Status',from:'Inactive',to:'Active'});
    (changes.length?plan.update:plan.same).push({m,p,changes});
  }
  plan.missing=members().filter(x=>!used.has(x.id)&&x.status!=='Inactive');
  return plan;
}
function importRoster(){
  const club=isClub(), short=orgShort();
  openDrawer({kicker:club&&typeof isNonprofit==='function'&&isNonprofit()?'Contacts':club?'Directory':'Members',title:club&&typeof isNonprofit==='function'&&isNonprofit()?'Import a list':club?'Import club roster':'Import member list',
    body:`<p style="margin:0">${club&&typeof isNonprofit==='function'&&isNonprofit()?'Upload a spreadsheet (<b>.xlsx</b> or <b>.csv</b>) of donors, past guests, sponsors’ contacts or players — anything with first and last name columns.':club?'Upload the club software’s member export (<b>.xlsx</b> or <b>.csv</b>) or any spreadsheet with first and last name columns.':`Upload the ${esc(short)} member list — the Golf Genius contact list export (<b>.xlsx</b>) or any spreadsheet or CSV with first and last name columns.`}</p>
      <p class="hint">Picks up email, phone, handicap index, GHIN, member number, Golf Genius ID and address. People already in the club directory are matched by member number, Golf Genius ID, GHIN, email, then name, so a newer export updates them instead of adding duplicates${club?'':`, and club members who aren’t in the ${esc(short)} yet are added to it`}. A match on name alone that disagrees on an identifier is left for you to decide. You’ll see a preview before anything is saved.</p>
      <input type="file" id="rosterF" accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" class="inp" style="padding-top:8px"><p class="hint" id="rosterMsg" aria-live="polite"></p>`,
    wire:r=>{ r.querySelector('#rosterF').onchange=async e=>{ const f=e.target.files[0]; if(!f) return; const msg=r.querySelector('#rosterMsg'); msg.style.color=''; msg.textContent='Reading '+f.name+'…';
      try{ const res=mapRoster(await readRosterFile(f)); if(!res.people.length) throw new Error('No people found under the header row');
        closeDrawer(); previewRoster(res,f.name); }
      catch(err){ msg.style.color='var(--neg)'; msg.textContent=err.message||'Couldn’t read that file'; } }; }});
}
function previewRoster(res,fname){
  const plan=planRoster(res.people,res.fileDate), club=isClub(), short=orgShort();
  const li=(t,sub)=>`<div class="mr" style="grid-template-columns:minmax(0,1fr)"><div class="cell2"><b>${t}</b>${sub?`<small>${sub}</small>`:''}</div></div>`;
  const more=(n,shown)=>n>shown?`<div class="mr"><span class="muted">+ ${n-shown} more</span></div>`:'';
  const SHOW=8, who=p=>esc([p.email,p.memberNo&&'#'+p.memberNo,p.hcp&&'Index '+p.hcp,p.ghin&&'GHIN '+p.ghin].filter(Boolean).join(' · '));
  const chg=u=>u.changes.map(c=>esc(c.l)+': '+(c.from?esc(c.from)+' → ':'')+esc(c.to)).join(' · ');
  const nChanges=plan.add.length+plan.join.length+plan.update.length+plan.conflict.length;
  const kp=[['New',plan.add.length]].concat(club?[]:[['Joining',plan.join.length]]).concat([['Updated',plan.update.length],['No change',plan.same.length]]).concat(plan.conflict.length?[['To decide',plan.conflict.length]]:[]);
  openDrawer({kicker:'Import · '+fname,title:'Review import',saveLabel:`Import ${nChanges} change${nChanges===1?'':'s'}`,wide:plan.conflict.length>0,
    body:`<div class="grid g3" style="gap:10px">${kp.map(([l,v])=>`<div class="card pad kpi" style="padding:14px"><span class="lbl">${l}</span><span class="v num" style="font-size:30px">${v}</span></div>`).join('')}</div>
      <p class="hint">${club?'Everyone in this file is imported as an <b>Active</b> club member.':`Everyone in this file is imported as an <b>Active</b> ${esc(short)} member (new people are added to the club directory too).`} ${res.people.length} people read from the file${res.skippedGuests?` · ${res.skippedGuests} guests skipped`:''}${res.skippedBlank?` · ${res.skippedBlank} rows without a name skipped`:''}.</p>
      ${plan.conflict.length?`<div class="fld"><span class="lbl">Same person or not? These match an existing name but disagree on an identifier</span><div class="mini">${plan.conflict.map((c,i)=>`<div class="mr" style="grid-template-columns:minmax(0,1fr) auto;align-items:start"><div class="cell2"><b>${esc(c.p.first+' '+c.p.last)}</b><small>In the file: ${who(c.p)||'—'}<br>In the directory: ${who(c.m)||'—'}</small></div><div style="display:flex;flex-direction:column;gap:6px;font-size:13px"><label class="check" style="font-weight:400"><input type="radio" name="cf${i}" value="same" checked>Same person — update</label><label class="check" style="font-weight:400"><input type="radio" name="cf${i}" value="new">Different person — add as new</label></div></div>`).join('')}</div></div>`:''}
      ${plan.add.length?`<div class="fld"><span class="lbl">New ${club?'members':'to the club'}</span><div class="mini">${plan.add.slice(0,SHOW).map(p=>li(esc(p.first+' '+p.last),who(p))).join('')}${more(plan.add.length,SHOW)}</div></div>`:''}
      ${plan.join.length?`<div class="fld"><span class="lbl">Club members joining the ${esc(short)}</span><div class="mini">${plan.join.slice(0,SHOW).map(u=>li(esc(memberName(u.m)),chg(u)||who(u.m))).join('')}${more(plan.join.length,SHOW)}</div></div>`:''}
      ${plan.update.length?`<div class="fld"><span class="lbl">Updates to existing members</span><div class="mini">${plan.update.slice(0,SHOW).map(u=>li(esc(memberName(u.m)),chg(u))).join('')}${more(plan.update.length,SHOW)}</div><p class="hint">Blank cells in the file never erase what’s already in the hub.</p></div>`:''}
      ${plan.missing.length?`<label class="check" style="align-items:flex-start;font-weight:400"><input type="checkbox" id="rosterInact"${(plan.update.length+plan.same.length)>=0.6*(plan.update.length+plan.same.length+plan.missing.length)?' checked':''}><span>Mark the ${plan.missing.length} active ${esc(club?'club':short)} member${plan.missing.length===1?'':'s'} not in this file as Inactive <span class="muted">(${esc(plan.missing.slice(0,4).map(memberName).join(', '))}${plan.missing.length>4?'…':''})</span></span></label>`:''}`,
    save:()=>{
      const inact=$('rosterInact')&&$('rosterInact').checked;
      if(!nChanges&&!inact){ toast('Nothing to change — the hub already matches this file'); return; }
      const before=memberSnapshot();
      const addPerson=p=>{ const d={status:'Active',joined:'',notes:'',source:'roster'}; ROSTER_FIELDS.forEach(([k])=>{ rosterSet(d,k,p[k]||''); }); if(p.hcp) d.hcpAt=res.fileDate; upsertMember(null,d,{noBill:true}); };
      const apply=u=>{ u.changes.forEach(c=>{ if(c.k==='status') return; rosterSet(u.m,c.k,c.to); if(c.k==='hcp') u.m.hcpAt=res.fileDate; }); upsertMember(u.m.id,{status:'Active'},{noBill:true}); };
      plan.add.forEach(addPerson); plan.join.forEach(apply); plan.update.forEach(apply);
      let asNew=0; plan.conflict.forEach((c,i)=>{ const v=(document.querySelector(`input[name=cf${i}]:checked`)||{}).value; if(v==='new'){ addPerson(c.p); asNew++; } else apply(c); });
      if(inact) plan.missing.forEach(x=>upsertMember(x.id,{status:'Inactive'}));
      db.rosterImportedAt=new Date().toISOString(); db.rosterFile=fname;
      toast(`${plan.add.length+asNew} added${plan.join.length?` · ${plan.join.length} joined`:''} · ${plan.update.length+plan.conflict.length-asNew} updated${inact?` · ${plan.missing.length} marked inactive`:''}`,()=>{ memberRestore(before); persist(); render(); });
    }});
}
/* ---------- Update indexes only (the club Directory) ----------
   The owner, Dec 3, 2026: "a button on the club directory side… to update indexes only. The system's going to start managing its
   own information, so this should be an index update only. It shouldn't try to overwrite addresses and birthdays." The file is any
   spreadsheet with names and an Index / Handicap column (the Golf Genius golfer export, a GHIN export); people are matched the
   same way as the roster import; only hcp / hcpAt change. Nobody is added, nothing else is read. */
function updateIndexes(){
  openDrawer({kicker:'Directory',title:'Update handicap indexes',
    body:`<p style="margin:0">Upload a spreadsheet (<b>.xlsx</b> or <b>.csv</b>) with names and a <b>Handicap Index</b> column — the Golf Genius golfer export or a GHIN export.</p>
      <p class="hint">Only the handicap index is read and only the handicap index changes. People are matched by member number, Golf Genius ID, GHIN, e-mail, then name. Addresses, phones, birthdays, e-mails and everything else in the file are ignored; nobody is added or removed. You’ll see a preview before anything is saved.</p>
      <input type="file" id="hcpF" accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" class="inp" style="padding-top:8px"><p class="hint" id="hcpMsg" aria-live="polite"></p>`,
    wire:r=>{ r.querySelector('#hcpF').onchange=async e=>{ const f=e.target.files[0]; if(!f) return; const msg=r.querySelector('#hcpMsg'); msg.style.color=''; msg.textContent='Reading '+f.name+'…';
      try{ const res=mapRoster(await readRosterFile(f)); if(!res.columns.includes('hcp')) throw new Error('No Handicap Index column found (a column headed Index, Handicap Index, HCP or HI)');
        if(!res.people.length) throw new Error('No people found under the header row');
        closeDrawer(); previewIndexes(res,f.name); }
      catch(err){ msg.style.color='var(--neg)'; msg.textContent=err.message||'Couldn’t read that file'; } }; }});
}
function planIndexes(people,fileDate){
  const used=new Set(), plan={change:[],same:[],older:[],blank:[],unmatched:[]};
  const norm=v=>{ const n=parseIndex(v); return n==null?'':(n<0?'+'+Math.abs(n).toFixed(1):n.toFixed(1)); };
  for(const p of people){
    const r=matchPerson(p,used); if(!r){ plan.unmatched.push(p); continue; }
    const m=r.m; used.add(m.id);
    const to=norm(p.hcp); if(!to){ plan.blank.push({m,p}); continue; }
    const from=norm(m.hcp);
    if(from===to){ plan.same.push({m,p,to}); continue; }
    if(m.hcpAt&&fileDate<m.hcpAt){ plan.older.push({m,p,from,to}); continue; }
    plan.change.push({m,p,from,to,how:r.how});
  }
  return plan;
}
function previewIndexes(res,fname){
  const plan=planIndexes(res.people,res.fileDate), SHOW=10;
  const li=(t,sub)=>`<div class="mr" style="grid-template-columns:minmax(0,1fr)"><div class="cell2"><b>${t}</b>${sub?`<small>${sub}</small>`:''}</div></div>`;
  const more=(n,shown)=>n>shown?`<div class="mr"><span class="muted">+ ${n-shown} more</span></div>`:'';
  const kp=[['Updated',plan.change.length],['No change',plan.same.length],['Not matched',plan.unmatched.length]].concat(plan.older.length?[['Newer in the hub',plan.older.length]]:[]);
  const when=new Date(res.fileDate);
  openDrawer({kicker:'Update indexes · '+fname,title:'Review index update',saveLabel:`Update ${plan.change.length} ${plan.change.length===1?'index':'indexes'}`,
    body:`<div class="grid g3" style="gap:10px">${kp.map(([l,v])=>`<div class="card pad kpi" style="padding:14px"><span class="lbl">${l}</span><span class="v num" style="font-size:30px">${v}</span></div>`).join('')}</div>
      <p class="hint">${res.people.length} people read from the file${res.skippedGuests?` · ${res.skippedGuests} guests skipped`:''}${plan.blank.length?` · ${plan.blank.length} with no index in the file (left as they are)`:''}. Index date: ${when.toLocaleDateString()}. Only the handicap index changes — nothing else in the directory is touched.</p>
      ${plan.change.length?`<div class="fld"><span class="lbl">Index changes</span><div class="mini">${plan.change.slice(0,SHOW).map(u=>li(esc(memberName(u.m)),(u.from?esc(u.from)+' → ':'')+esc(u.to)+(u.how==='name'?' · matched by name':''))).join('')}${more(plan.change.length,SHOW)}</div></div>`:''}
      ${plan.older.length?`<div class="fld"><span class="lbl">Skipped — the hub’s index is newer than this file</span><div class="mini">${plan.older.slice(0,SHOW).map(u=>li(esc(memberName(u.m)),esc(u.from)+' in the hub · '+esc(u.to)+' in the file')).join('')}${more(plan.older.length,SHOW)}</div></div>`:''}
      ${plan.unmatched.length?`<div class="fld"><span class="lbl">Not in the directory (left out)</span><div class="mini">${plan.unmatched.slice(0,SHOW).map(p=>li(esc(p.first+' '+p.last),esc([p.ggId&&'GG '+p.ggId,p.ghin&&'GHIN '+p.ghin,p.hcp&&'Index '+p.hcp].filter(Boolean).join(' · ')))).join('')}${more(plan.unmatched.length,SHOW)}</div><p class="hint">Add them from the roster import if they belong in the directory.</p></div>`:''}`,
    save:()=>{
      if(!plan.change.length){ toast('Nothing to change — every index already matches this file'); return; }
      const before=memberSnapshot();
      plan.change.forEach(u=>upsertMember(u.m.id,{hcp:u.to,hcpAt:res.fileDate}));
      db.hcpUpdatedAt=new Date().toISOString(); db.hcpFile=fname;
      toast(`${plan.change.length} ${plan.change.length===1?'index':'indexes'} updated`,()=>{ memberRestore(before); persist(); render(); });
    }});
}
function parseCSV(txt){ const rows=[]; let row=[],cur='',q=false;
  for(let i=0;i<txt.length;i++){ const ch=txt[i];
    if(q){ if(ch==='"'&&txt[i+1]==='"'){cur+='"';i++;} else if(ch==='"') q=false; else cur+=ch; }
    else if(ch==='"') q=true; else if(ch===','){row.push(cur);cur='';} else if(ch==='\n'||ch==='\r'){ if(ch==='\r'&&txt[i+1]==='\n') i++; row.push(cur); rows.push(row); row=[]; cur=''; } else cur+=ch; }
  if(cur||row.length){ row.push(cur); rows.push(row); } return rows.filter(r=>r.some(c=>c.trim())); }
/* ---------- Board ---------- */
function vBoard(m){
  m.innerHTML=head('Board',`${Y()} ${esc(orgShort())} board. Each seat is filled from the member list.`,btn('Add seat','bAdd','',I.plus))+`
  <div class="grid g4 board">${db.board.map(b=>{const mm=memberById(b.memberId);const sub=b.term?'Term through '+b.term:(mm&&mm.email)||'';return `<div class="card seat">
    <div class="seat-top"><span class="lbl trunc">${esc(b.role)}</span><button class="ib" data-bs="${b.id}" aria-label="Edit ${esc(b.role)} seat">${I.edit}</button></div>
    ${mm?`<div class="seat-who"><span class="av">${initials(mm)}</span><div class="cell2"><b class="trunc" title="${esc(memberName(mm))}">${esc(memberName(mm))}</b><small class="trunc" title="${esc(sub)}">${esc(sub)}</small></div></div>
    <div class="seat-act"><button class="btn sm" data-bp="${b.id}">Change</button><button class="btn sm" data-bc="${b.id}">Vacate</button></div>`
    :`<button class="btn seat-empty" data-bp="${b.id}">${I.plus}Fill seat from members</button>`}</div>`;}).join('')}</div>`;
  m.querySelectorAll('[data-bp]').forEach(x=>x.onclick=()=>pickMember(db.board.find(b=>b.id===x.dataset.bp)));
  m.querySelectorAll('[data-bc]').forEach(x=>x.onclick=()=>{ const b=db.board.find(s=>s.id===x.dataset.bc), was=b.memberId; b.memberId=''; persist(); render(); toast('Seat vacated',()=>{b.memberId=was;persist();render();}); });
  m.querySelectorAll('[data-bs]').forEach(x=>x.onclick=()=>editSeat(db.board.find(b=>b.id===x.dataset.bs)));
  $('bAdd').onclick=()=>editSeat(null);
}
function pickMember(seat){
  if(!members().length){ toast('Add members first'); go('members'); return; }
  let chosen=seat.memberId;
  const list=members().filter(x=>x.status!=='Inactive').sort((a,b)=>memberName(a).localeCompare(memberName(b)));
  const html=q=>list.filter(x=>memberName(x).toLowerCase().includes(q.toLowerCase())).map(x=>{const on=db.board.filter(b=>b.memberId===x.id&&b.id!==seat.id).map(b=>b.role);
    return `<button type="button" data-pk="${x.id}" class="${x.id===chosen?'on':''}"><span class="av">${initials(x)}</span><b>${esc(memberName(x))}</b><span class="muted" style="margin-left:auto;font-size:12.5px">${on.length?esc(on.join(', ')):''}</span></button>`;}).join('')||'<span class="muted" style="padding:14px">No matches.</span>';
  openDrawer({kicker:seat.role,title:'Choose a member',saveLabel:'Add to board',
    body:`<input class="inp" id="pkQ" placeholder="Search members" aria-label="Search members"><div class="pick" id="pkL">${html('')}</div>`,
    wire:r=>{ const bind=()=>r.querySelectorAll('[data-pk]').forEach(b=>b.onclick=()=>{ chosen=b.dataset.pk; r.querySelectorAll('[data-pk]').forEach(x=>x.classList.toggle('on',x===b)); });
      bind(); r.querySelector('#pkQ').oninput=e=>{ r.querySelector('#pkL').innerHTML=html(e.target.value); bind(); }; },
    save:()=>{ if(!chosen){ toast('Pick a member'); return false; } seat.memberId=chosen; toast(memberName(memberById(chosen))+' is now '+seat.role); }});
}
function editSeat(seat){
  openDrawer({kicker:'Board',title:seat?'Edit seat':'Add seat',body:field('Role','bsR',seat?.role||'',{ph:'e.g. Handicap Chair'})+field('Term through','bsT',seat?.term||'',{ph:'e.g. 2027'}),
    save:()=>{ const r=fv('bsR'); if(!r){ toast('Name the role'); return false; } if(seat) Object.assign(seat,{role:r,term:fv('bsT')}); else db.board.push({id:uid(),role:r,memberId:'',term:fv('bsT')}); },
    del:seat?()=>{ db.board=db.board.filter(b=>b!==seat); }:null,delLabel:'Remove seat'});
}

/* ---------- Season budget ---------- */
function vBudget(m){
  const y=Y(), sc=scalc(y), s=sc.s;
  const cols='grid-template-columns:minmax(160px,2fr) 140px 130px 130px 120px 120px';
  const r=(n,d,rv,ex,nt,act,cls='',attr='')=>`<div class="tr num ${cls}" ${attr} style="${cols}"><span style="font-weight:600;color:var(--navy)">${n}</span><span class="muted">${d}</span><span class="r">${rv}</span><span class="r">${ex}</span><b class="r ${typeof nt==='number'?netCls(nt):''}">${typeof nt==='number'?fmtS(nt):nt}</b><span class="r muted">${act}</span></div>`;
  const club=isClub(), np=club&&typeof isNonprofit==='function'&&isNonprofit(), lvl=orgLevel(), nPast=sc.past.length+(sc.ePast||[]).length, nUp=sc.upcoming.length+(sc.eUp||[]).length;
  const intro=np?'Every tournament and fundraising event of the year, plus the organization’s own lines — one plan, one set of actuals. Budget vs actual, the ledger and the bank are under Treasury.'
    :club?'Club tournaments and club-level lines. Dues and the 50/50 belong to the associations; the club only collects dues on their behalf (Dues collection).'
    :db.kind==='group'?`The group’s tournaments and its own lines. Everything rolls up here.`:`Tournaments are self-sustaining; dues are the ${esc(orgShort())}’s own income. Everything rolls up here.`;
  m.innerHTML=head(club?'Annual budget':'Season budget',intro,(club?yearBar(false):'')+btn('Budget vs actual PDF','sbPdf','',I.down)+btn('CSV','sbCsv','')+btn('Add '+lvl+' line','sbAdd','',I.plus))+`
  <div class="grid g3">${kpi('Budgeted revenue',fmt(sc.revenue),[sc.ts.length?'tournaments':'',(sc.es||[]).length?'events':'',club?'':'dues',lvl.toLowerCase()+' lines'].filter(Boolean).join(' + '))}${kpi('Budgeted expenses',fmt(sc.expenses),[sc.ts.length?'tournaments':'',(sc.es||[]).length?'events':'',lvl.toLowerCase()+' lines'].filter(Boolean).join(' + '))}${kpi((club?'Year':'Season')+' net (projected)',fmtS(sc.projected),`Actuals for ${nPast} past, budget for ${nUp} to come · all-budget net ${fmtS(sc.net)}`,netCls(sc.projected))}</div>
  <div class="card" style="overflow:hidden"><div class="cardhead"><h2 class="h2">Tournaments</h2></div><div class="tw"><div class="t" style="min-width:820px">
    <div class="tr th" style="${cols}"><span>Tournament</span><span>Dates</span><span class="r">Revenue</span><span class="r">Expenses</span><span class="r">Net</span><span class="r">Actual net</span></div>
    ${sc.ts.map(({t,c})=>r(esc(t.name)+(isPast(t)?' <span class="chip ok" style="height:20px;font-size:11px;margin-left:6px">Actual counts</span>':''),dateRange(t).replace(/, \d{4}$/,''),fmt(c.revenue),fmt(c.expenses),c.net,fmtS(c.netA),'click',`data-open="${t.id}"`)).join('')||'<div class="tr"><span class="muted">No tournaments this season.</span></div>'}
    ${r('Tournaments subtotal','',fmt(sc.tRev),fmt(sc.tExp),sc.tRev-sc.tExp,'','tot')}
  </div></div></div>
  <div class="card" style="overflow:hidden"><div class="cardhead"><h2 class="h2">${esc(lvl)}-level money</h2></div><div class="tw"><div class="t" style="min-width:820px">
    <div class="tr th" style="${cols}"><span>Line</span><span>Basis</span><span class="r">Budget</span><span class="r"></span><span class="r"></span><span class="r">Actual</span></div>
    ${club?'':r('Annual dues',`${sc.active} × ${fmt(s.dues.amount)}`,fmt(sc.duesBudget),'','','<span>'+fmt(sc.duesActual)+'</span>','click','id="sbDues"')+
    `<div class="tr" style="${cols};border-top:none;min-height:0;padding-bottom:12px"><span class="muted" style="font-size:12.5px;grid-column:1/-1">${n0(s.dues.installments)>1?`Charged as ${s.dues.installments} × ${fmt(n0(s.dues.amount)/s.dues.installments)}, `:''}not prorated. Billed through the club (${duesBilledText(s)}); actual comes from dues recorded on each member.</span></div>`+
    r('50/50 raffle (all season)','Assigned to tournaments',fmt(sc.raffle)+' → tournaments','','',fmt(sc.raffleA))+
    `<div class="tr" style="${cols};border-top:none;min-height:0;padding-bottom:12px"><span class="muted" style="font-size:12.5px;grid-column:1/-1">Collected at every event and counted in the tournament it’s assigned to (Member-Member), so it isn’t added again here.</span></div>`}
    ${club&&!s.lines.length?`<div class="tr"><span class="muted">No ${esc(lvl.toLowerCase())}-level lines yet${np?' — rent, insurance, the check to the beneficiary, a grant received: anything not tied to one event':''}.</span></div>`:''}
    ${s.lines.map(l=>r(esc(l.desc),esc(l.type),l.type==='Income'?fmt(l.budget):'',l.type==='Income'?'':fmt(l.budget),'',fmt(actualOf(ledgerIndex(y),'',l.type==='Income'?'mgaInc':'mgaExp',l.id,l.actual)),'click',`data-sl="${l.id}"`)).join('')}
  </div></div></div>`;
  if(typeof fundBudgetCard==='function'&&typeof fundOn==='function'&&fundOn()) m.insertAdjacentHTML('beforeend',fundBudgetCard(y));
  if(typeof budgetLogCard==='function') m.insertAdjacentHTML('beforeend',budgetLogCard({scope:'year',year:String(y)}));   /* who changed what in the year's budget */
  wireCommon(m); m.querySelectorAll('[data-fe]').forEach(r=>r.onclick=()=>go('fundev',{fid:r.dataset.fe,ftab:'budget'}));
  const sd=$('sbDues'); if(sd) sd.onclick=editDues; $('sbAdd').onclick=()=>editSeasonLine(null); $('sbPdf').onclick=()=>budgetPDF(y); $('sbCsv').onclick=()=>budgetCSV(y);
  m.querySelectorAll('[data-sl]').forEach(x=>x.onclick=()=>editSeasonLine(s.lines.find(l=>l.id===x.dataset.sl)));
}
function editSeasonLine(l){
  const s=db.seasons[Y()];
  openDrawer({kicker:Y()+(isClub()?'':' season')+' · '+orgLevel()+'-level',title:l?l.desc:'Add '+orgLevel()+' line',body:field('Description','slD',l?.desc||'',{ph:isClub()&&typeof isNonprofit==='function'&&isNonprofit()?'e.g. Grant to PGA HOPE, Insurance, Website':'e.g. Year-end banquet'})+field('Type','slT',l?.type||'Expense',{type:'select',options:['Income','Expense']})+pair(field('Budget $','slB',l?.budget??'',{type:'number'}),actField('Actual $','slA',Y(),'',(l?.type||'Expense')==='Income'?'mgaInc':'mgaExp',l?.id,l?.actual)),
    save:()=>{ const d=fv('slD'); if(!d){ toast('Add a description'); return false; } const data={desc:d,type:fv('slT'),budget:fnum('slB'),actual:fnum('slA')};
      if(l) Object.assign(l,data); else s.lines.push(Object.assign({id:uid()},data)); },
    del:l?()=>{ s.lines=s.lines.filter(x=>x!==l); }:null});
}

/* ---------- chrome, login, boot ---------- */
function newSeasonPrompt(){
  const ys=Object.keys(db.seasons).map(Number), next=String(Math.max(...ys,new Date().getFullYear())+1);
  openDrawer({kicker:'Seasons',title:'New season',body:field('Year','nsY',next,{type:'number'})+`<label class="check"><input type="checkbox" id="nsC" checked>Carry over dues settings</label><p class="hint">Tournaments aren’t copied automatically — create each one with “Start from” to copy last year’s structure.</p>`,
    save:()=>{ const y=String(Math.round(fnum('nsY'))); if(!/^\d{4}$/.test(y)){ toast('Enter a 4-digit year'); return false; } if(db.seasons[y]){ db.activeSeason=y; return; }
      const cur=db.seasons[Y()]; db.seasons[y]=newSeason(); if($('nsC').checked) db.seasons[y].dues=clone(cur.dues); db.activeSeason=y; toast(y+' season created'); }});
}
function dl(content,type,name){ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([content],{type})); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000); }
function wireChrome(){
  $('btnMenu').innerHTML=I.menu; $('dClose').innerHTML=I.x;
  $('btnMenu').onclick=()=>$('side').classList.toggle('open');
  $('dClose').onclick=closeDrawer; $('scrim').onclick=closeDrawer;
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&drawerOpen()) closeDrawer(); });
  $('seasonSel').onchange=e=>{ if(e.target.value==='__new'){ e.target.value=Y(); newSeasonPrompt(); return; } setYear(e.target.value); };
  $('yearPrev').onclick=()=>{ if(isClub()) setYear(+Y()-1); else { const ys=hubYears(), i=ys.indexOf(Y()); if(i>=0&&i<ys.length-1) setYear(ys[i+1]); } };
  $('yearNext').onclick=()=>{ if(isClub()) setYear(+Y()+1); else { const ys=hubYears(), i=ys.indexOf(Y()); if(i>0) setYear(ys[i-1]); } };
  $('syncErr').onclick=()=>{ if(!CLOUD||!sessionOK) return; if(!cloudReady) startCloud(); else pushAll(); };
  $('btnSignOut').onclick=async()=>{ if(KEYMODE){ if(!confirm('Leave this hub? You will need the admin link again to come back.')) return; dropKey(); location.reload(); return; } await sb.auth.signOut(); location.reload(); };
}
const loginEmail=()=>{ const e=$('loginEmail'); if(e&&!e.hidden) return e.value.trim(); return (TENANT_INFO&&TENANT_INFO.login_email)||CFG.boardEmail||''; };   /* a visible box is the answer; the configured address only fills in where the box is hidden (the legacy single-login hub) */
/* the sign-in card: the tenant's board e-mail (editable, so a Flagstick admin can sign in anywhere); the portal always asks */
function paintLogin(){ const lc=$('loginClub'); if(lc&&TENANT_INFO) lc.textContent=TENANT_INFO.name; const e=$('loginEmail'); if(!e) return; const show=PORTAL||TENANCY||!CFG.boardEmail; e.hidden=!show; if(!e.value&&!PORTAL&&!TENANCY) e.value=CFG.boardEmail||''; }   /* every client's sign-in starts blank (the owner, Oct 29: no one else's address on it) */
async function doLogin(){
  const pw=$('loginPw').value, email=loginEmail(); if(!pw) return; if(!email){ $('loginErr').textContent='Enter the e-mail address.'; return; } $('loginBtn').disabled=true; $('loginErr').textContent='';
  const {error}=await sb.auth.signInWithPassword({email,password:pw});
  if(error){ $('loginBtn').disabled=false; $('loginErr').textContent='That sign-in didn’t work.'; return; }
  const ok=await checkAccess(); $('loginBtn').disabled=false;
  if(!ok.ok){ await sb.auth.signOut(); $('loginErr').textContent=ok.msg||'No access.'; return; }
  $('login').classList.remove('show'); sessionOK=true; $('btnSignOut').hidden=false;
  if(PORTAL){ portalBoot(); return; }
  startCloud();
}
async function boot(){
  if(typeof BAND_CB!=='undefined'&&BAND_CB){ bandCallbackPage(); return; }   // the BAND sign-in popup landing here hands its code to the hub window and closes
  if(typeof REG_PAGE!=='undefined'&&REG_PAGE&&typeof memberRegPage==='function'){ await memberRegPage(); return; }   // the public new-member registration page (memreg.js)
  if(typeof SITE_PAGE!=='undefined'&&SITE_PAGE&&typeof orgSitePage==='function'){ await orgSitePage(); return; }   // the organization's public website (site.js)
  wireChrome(); restoreView();
  if(!CLOUD){ render(); setSync('local'); return; }
  if(seedTenantFromCache()) render();   /* a known client paints right away in its own shape; a first visit waits for the lookup instead of flashing the wrong rail */
  $('loginBtn').onclick=doLogin; $('loginPw').onkeydown=e=>{ if(e.key==='Enter') doLogin(); }; const le=$('loginEmail'); if(le) le.onkeydown=e=>{ if(e.key==='Enter') $('loginPw').focus(); };
  await resolveTenant(); if(!$('main').children.length) render(); paintLogin();
  if(TENANCY&&!TENANT&&!PORTAL){ if(typeof siteByHostPage==='function'&&await siteByHostPage()) return; setSync('local'); render(); return; }          // an organization's website on its own bare domain (wcccmga.org), else no club at this address
  if(AUTH_HASH&&typeof authLanding==='function') await authLanding();          // arrived by a sign-in, invite or reset link
  const {data}=await sb.auth.getSession();
  if(data&&data.session){ const ok=await checkAccess(); if(!ok.ok){ await sb.auth.signOut(); $('login').classList.add('show'); $('loginErr').textContent=ok.msg||''; if(PORTAL) portalBoot(); return; } }
  if(PORTAL){ sessionOK=!!(data&&data.session); portalBoot(); return; }
  if(data&&data.session){ sessionOK=true; $('btnSignOut').hidden=false; startCloud(); }
  else if(HUBKEY){ KEYMODE=true; sessionOK=true; $('btnSignOut').hidden=false; $('btnSignOut').textContent='Leave this hub'; startCloud(); }
  else { $('login').classList.add('show'); setTimeout(()=>$('loginPw').focus(),100); }
}
/* the admin link was revoked or never existed: back to the board sign-in, with a word about why */
function keyRejected(){ KEYMODE=false; sessionOK=false; $('btnSignOut').hidden=true; setSync('local'); $('login').classList.add('show'); $('loginErr').textContent='That admin link is no longer valid — ask the club for a new one.'; }

