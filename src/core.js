/* =====================================================================
   Club Hub — core: data model, calculations, storage + collaborative cloud save
   Data lives in public.mga_hub, ONE jsonb row per organization: `club` (the member directory, the list of
   organizations and the club's own hub) plus one row per association (`mga`, `lga`, `smga`) and per small
   group. Two rows are open at a time: the club's (CLUB) and the selected organization's (db — the same object
   as CLUB when the club itself is selected). The `main` row is the frozen MGA Hub (Hub branch): read-only here.
   ===================================================================== */
const $=id=>document.getElementById(id);
const uid=()=>(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));
const n0=v=>{const x=parseFloat(v);return isFinite(x)?x:0;};
const fmt=v=>{const x=Math.round(n0(v));return (x<0?'−$':'$')+Math.abs(x).toLocaleString('en-US');};
const fmtS=v=>{const x=Math.round(n0(v));return x>0?'+'+fmt(x):fmt(x);};
const fmt2=v=>{const x=n0(v);return (x<0?'−$':'$')+Math.abs(x).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const sum=(a,f)=>(a||[]).reduce((t,x)=>t+n0(f(x)),0);
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function parseD(s){ if(!s) return null; const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return m?new Date(+m[1],+m[2]-1,+m[3]):null; }
function addDays(d,k){ const x=new Date(d); x.setDate(x.getDate()+k); return x; }
function dateRange(t){
  const d=parseD(t.startDate); if(!d) return 'Date TBD';
  const e=addDays(d,(t.days||1)-1);
  if(t.days<=1) return MONTHS[d.getMonth()]+' '+d.getDate()+', '+d.getFullYear();
  return MONTHS[d.getMonth()]+' '+d.getDate()+'–'+(e.getMonth()!==d.getMonth()?MONTHS[e.getMonth()]+' ':'')+e.getDate()+', '+e.getFullYear();
}
function dayLabel(t,i){
  const d=parseD(t.startDate), n=t.days||1;
  const nm=i>=0&&i<n?'Day '+(i+1):i<0?(i===-1?'Day before':(-i)+' days before'):(i===n?'Day after':(i-n+1)+' days after');
  if(!d) return nm;
  const x=addDays(d,i); return x.toLocaleDateString('en-US',{weekday:'long'})+' · '+nm;
}
// The schedule spans any number of days: an item sits on a day index relative to the start date (negative = before the golf, past
// `days` = after it — the reception the evening before, the awards dinner the night after). The owner, Nov 19 (DCO): "these need to be
// able to span multiple days".
function schedDays(t){ const n=t.days||1, set=new Set(Array.from({length:n},(_,i)=>i)); (t.schedule||[]).forEach(d=>{ if((d.items||[]).length) set.add(+d.day||0); }); return [...set].sort((a,b)=>a-b); }
function timeMins(s){ const m=/^\s*(\d{1,2})(?::(\d{2}))?\s*([ap])?\.?m?\.?\s*$/i.exec(String(s||'')); if(!m) return null; let h=+m[1]; const mm=+(m[2]||0), ap=(m[3]||'').toLowerCase(); if(ap==='p'&&h<12) h+=12; if(ap==='a'&&h===12) h=0; return h*60+mm; }
function schedItems(d){ return (d&&d.items||[]).map((it,i)=>[it,timeMins(it.time),i]).sort((a,b)=>(a[1]==null)-(b[1]==null)||(a[1]-b[1])||(a[2]-b[2])).map(x=>x[0]); }
function dayDate(t,i){ const d=parseD(t.startDate); if(!d) return ''; const x=addDays(d,i); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); }
function dayOffset(t,iso){ const d=parseD(t.startDate), x=parseD(iso); if(!d||!x) return null; return Math.round((x-d)/864e5); }
function dayShort(t,i){ const d=parseD(t.startDate); if(!d) return ''; const x=addDays(d,i); return MONTHS[x.getMonth()]+' '+x.getDate(); }
function daysOut(t){ const d=parseD(t.startDate); if(!d) return null; const now=new Date(); now.setHours(0,0,0,0); return Math.round((d-now)/864e5); }

/* ---------- model ----------
   Organization document (one per row): { v, id, kind:'club'|'association'|'group', name, short, crest?, activeSeason,
     memberships:[{id:<person id>, status, joined, notes}], board, seasons, tournaments, golf?, ... }
   The club's document also carries members:[person] (the master directory — first, last, email, phone, hcp, ghin,
   memberNo, address…, status = club status) and orgs:[{id, kind, name, short, crest?, archived?}].
   A person is one record club-wide; each organization's membership adds its own status / joined / notes. */
const HUB_VERSION=2;
const ORG_KINDS={club:'Club',association:'Association',group:'Small group'};
const CLUB_META={id:'club',kind:'club',name:'Walnut Creek Country Club',short:'Club'};
const DEFAULT_ORGS=[{id:'mga',kind:'association',name:'Men’s Golf Association',short:'MGA'},
                    {id:'lga',kind:'association',name:'Ladies’ Golf Association',short:'LGA'},
                    {id:'smga',kind:'association',name:'Senior Men’s Golf Association',short:'SMGA'}];
const DEFAULT_ROLES=['President','Vice President','Treasurer','Secretary','Tournament Chair','Member at Large','Member at Large'];
const ITEM_KINDS=['Meal','Drinks','Event','Other'];
function newSeason(){ return {dues:{amount:90,installments:2},duesPayments:[],duesCharges:[],lines:[],txns:[],bank:[],bankBatches:[],bankOpening:{amount:0,date:''}}; }
function emptyOrg(meta){
  meta=meta||CLUB_META; const y=String(new Date().getFullYear());
  const d={v:HUB_VERSION,id:meta.id,kind:meta.kind||'association',name:meta.name||'',short:meta.short||'',activeSeason:y,memberships:[],
           board:DEFAULT_ROLES.map(r=>({id:uid(),role:r,memberId:'',term:''})),seasons:{[y]:newSeason()},tournaments:[]};
  if(d.kind==='club'){ d.members=[]; d.orgs=[]; }
  return d;
}
const emptyHub=()=>emptyOrg(CLUB_META);
function newTournament(o){
  const days=Math.min(3,Math.max(1,+o.days||1));
  return {id:uid(),season:o.season,name:o.name||'New tournament',startDate:o.startDate||'',days,venue:o.venue||'Walnut Creek Country Club',
    status:'Planning',budgetBasis:'planned',entryFee:n0(o.entryFee),skinsFee:n0(o.skinsFee),plannedPlayers:n0(o.plannedPlayers),teamSize:+o.teamSize||2,ggEvent:o.ggEvent||'',
    field:[],sponsors:[],tiers:[],goal:0,
    dayItems:[[],[],[]].slice(0,3),income:[],perPlayer:[],lines:[],
    actuals:{entryFees:0,skins:0,skinsPaid:0},schedule:[],decisions:[],notes:'',source:null,
    features:Object.assign({meals:false,sponsors:false,budget:true,checklist:false,calcutta:false,raffle:false},o.features||{}),   // which optional tabs this tournament uses
    hcpDiff:+o.hcpDiff||0,   // partner handicap differential cap (0 = off): the higher index is pulled down to low + cap
    placesPaid:0,payoutNote:'',rules:''};   // the payouts and the rule sheet, shown on the registration page
}
function normalize(d,meta){
  if(!d||typeof d!=='object') return emptyOrg(meta);
  d.v=d.v||HUB_VERSION; if(meta){ d.id=d.id||meta.id; d.kind=d.kind||meta.kind; if(!d.name) d.name=meta.name||''; if(!d.short) d.short=meta.short||''; }
  d.kind=d.kind||'association'; d.memberships=d.memberships||[]; d.board=d.board||[]; d.seasons=d.seasons||{}; d.tournaments=d.tournaments||[];
  if(d.kind==='club'){ d.members=d.members||[]; d.orgs=d.orgs||[]; d.members.forEach(p=>{ if(!p.status) p.status='Active'; if(!p.gender&&p.sex){ p.gender=p.sex; delete p.sex; } }); d.orgs.forEach(o=>{ if(o.id==='mga'&&o.hubRow===undefined) o.hubRow='main'; }); }
  if(!d.activeSeason) d.activeSeason=String(new Date().getFullYear());
  if(!d.seasons[d.activeSeason]) d.seasons[d.activeSeason]=newSeason();
  for(const s of Object.values(d.seasons)){ s.dues=s.dues||{amount:90,installments:2}; s.duesPayments=s.duesPayments||[]; s.duesCharges=s.duesCharges||[]; s.lines=s.lines||[]; s.txns=s.txns||[]; s.bank=s.bank||[]; s.bankBatches=s.bankBatches||[]; s.bankOpening=s.bankOpening||{amount:0,date:''}; }
  for(const t of d.tournaments){
    t.dayItems=t.dayItems||[[],[],[]]; while(t.dayItems.length<3) t.dayItems.push([]);
    for(const k of ['field','sponsors','tiers','income','perPlayer','lines','schedule','decisions','fieldQuestions']) t[k]=t[k]||[];
    t.actuals=Object.assign({entryFees:0,skins:0,skinsPaid:0},t.actuals||{}); if(!t.budgetBasis) t.budgetBasis='planned';
    if(!t.features) t.features={meals:true,sponsors:true,budget:true,checklist:true,calcutta:true,raffle:true};   // tournaments from before the toggles keep every tab
    (t.dayItems||[]).forEach(d=>(d||[]).forEach(it=>{ if(it.menu) it.menu.svcPct=0; }));
    if(d.kind==='club'&&t.startDate&&/^\d{4}-/.test(t.startDate)) t.season=t.startDate.slice(0,4);   // the club tier runs on calendar years: a tournament's year is the year it is played
    if(!d.seasons[t.season]) d.seasons[t.season]=newSeason();
  }
  return d;
}

/* ---------- calculations (single source of truth for every number on screen) ---------- */
function menuSubtotal(m){ return sum(m&&m.items,i=>n0(i.qty)*n0(i.unitCost)); }
/* catered menus use the club's all-in prices — nothing is added on top */
function menuCharge(m){ return 0; }
function menuTotal(m){ return menuSubtotal(m); }
/* Budget uses the planned player count unless the board switches it to the field (so a half-filled field doesn't sink the budget). */
/* Teams sold whole (a nonprofit's sponsor packages — the owner, Nov 19: the dashes on a team "should be TBDs so that their actual player
   number is counted accurately"): with `t.tbdSeats` on, every seat of every team counts as a player, named or not — `fieldSeats(t)` is
   the field's size, the Field tab shows TBD in the open seats, and the registration page offers no open spots on those teams. Off, a
   short team is open (the shop pairs singles). Unset = on for a nonprofit, off elsewhere. Explicit TBD entries (a sponsor's package)
   count either way. */
const tbdSeatsOn=t=>t.tbdSeats!=null?!!t.tbdSeats:(typeof isNonprofit==='function'&&isNonprofit());
function fieldTeams(t){ const by={}; (t.field||[]).forEach(p=>{ (by[p.team||0]=by[p.team||0]||[]).push(p); }); return by; }
function fieldSeats(t){ const size=t.teamSize||1; if(!tbdSeatsOn(t)||size<2) return t.field.length; return Object.values(fieldTeams(t)).reduce((a,tm)=>a+Math.max(size,tm.length),0); }
function playersUsed(t){ return t.budgetBasis==='field'?fieldSeats(t):n0(t.plannedPlayers); }
function itemQty(t,it){ return it.qtyLink==='players'?playersUsed(t):n0(it.qty); }
function itemTotal(t,it){ return it.menu?menuTotal(it.menu):itemQty(t,it)*n0(it.unitCost); }
function spPaid(s){ return sum(s.payments,p=>p.amount); }
/* ---------- ledger-driven actuals ----------
   A budget line's actual comes from the Treasury ledger once any entry is linked to it;
   until then it uses the number typed on the line. Link = {t: tournament id ('' = MGA), k: kind, id}. */
const INCOME_KINDS=new Set(['inc','entry','skins','mgaInc','fstream']);   // fstream / fexp: a fundraising event's streams and expense lines (t = 'fund:<event id>')
function ledgerIndex(season){ const s=db.seasons[season], idx={}; if(!s) return idx;
  for(const x of s.txns||[]){ const L=x.link; if(!L||!L.k) continue; const key=(L.t||'')+'|'+L.k+'|'+(L.id||'');
    const signed=n0(x.amount)*((x.dir==='in')===INCOME_KINDS.has(L.k)?1:-1);
    const r=idx[key]||(idx[key]={sum:0,n:0}); r.sum+=signed; r.n++; }
  return idx; }
function linkInfo(season,tid,k,id){ return ledgerIndex(season)[(tid||'')+'|'+k+'|'+(id||'')]||null; }
function actualOf(IX,tid,k,id,manual){ const r=IX[(tid||'')+'|'+k+'|'+(id||'')]; return r?r.sum:n0(manual); }
function tcalc(t){
  const players=playersUsed(t), days=t.days||1;
  const entryFees=players*n0(t.entryFee), skins=players*n0(t.skinsFee);
  const pledged=sum(t.sponsors,s=>s.pledged), received=sum(t.sponsors,spPaid);
  const otherInc=sum(t.income,i=>i.budget);
  const revenue=entryFees+skins+pledged+otherInc;
  const dayTot=[0,1,2].map(i=>i<days?sum(t.dayItems[i],it=>itemTotal(t,it)):0);
  const IX=ledgerIndex(t.season), A=(k,id,m)=>actualOf(IX,t.id,k,id,m);
  const dayAct=[0,1,2].map(i=>i<days?sum(t.dayItems[i],it=>A('item',it.id,it.actual)):0);
  const perPlayer=sum(t.perPlayer,p=>players*n0(p.perPlayer));
  const lineTot=sum(t.lines,l=>l.budget);
  const skinsPayout=skins;
  const expenses=dayTot[0]+dayTot[1]+dayTot[2]+perPlayer+skinsPayout+lineTot;
  const a=t.actuals;
  const revenueA=A('entry','',a.entryFees)+A('skins','',a.skins)+received+sum(t.income,i=>A('inc',i.id,i.actual));
  const expensesA=dayAct[0]+dayAct[1]+dayAct[2]+sum(t.perPlayer,p=>A('pp',p.id,p.actual))+A('skinsPaid','',a.skinsPaid)+sum(t.lines,l=>A('line',l.id,l.actual));
  return {players,entryFees,skins,pledged,received,otherInc,revenue,dayTot,dayAct,perPlayer,lineTot,skinsPayout,expenses,
          net:revenue-expenses,revenueA,expensesA,netA:revenueA-expensesA};
}
/* A tournament counts as past once it's marked Complete or its last day is behind us. */
function tEnd(t){ const d=parseD(t.startDate); return d?addDays(d,(t.days||1)-1):null; }
function isPast(t){ if(t.status==='Complete') return true; const e=tEnd(t); if(!e) return false; const now=new Date(); now.setHours(0,0,0,0); return e<now; }
/* the year a tournament belongs to: an association's season as typed; on the club tier (a club, a nonprofit — calendar years, no seasons)
   the year it is played, from its start date (the owner, Nov 19: "for nonprofits… what they are is fundraising years… tie tournaments to
   fundraising events, as well as filter year by year") — a 2027 tournament set up in 2026 is a 2027 program */
const tYear=t=>(isClub()&&t.startDate&&/^\d{4}/.test(t.startDate))?t.startDate.slice(0,4):String(t.season||'');
function seasonTournaments(y){ return db.tournaments.filter(t=>tYear(t)===String(y)).sort((a,b)=>(a.startDate||'9').localeCompare(b.startDate||'9')); }
function scalc(y){
  const s=db.seasons[y]||newSeason(), ts=seasonTournaments(y).map(t=>({t,c:tcalc(t)}));
  const active=members().filter(m=>m.status!=='Inactive').length;
  const duesBudget=isClub()?0:active*n0(s.dues.amount), duesActual=isClub()?0:sum(s.duesPayments,p=>p.amount);
  const incLines=s.lines.filter(l=>l.type==='Income'), expLines=s.lines.filter(l=>l.type!=='Income');
  const tRev=sum(ts,x=>x.c.revenue), tExp=sum(ts,x=>x.c.expenses), tRevA=sum(ts,x=>x.c.revenueA), tExpA=sum(ts,x=>x.c.expensesA);
  const revenue=tRev+duesBudget+sum(incLines,l=>l.budget), expenses=tExp+sum(expLines,l=>l.budget);
  const IX=ledgerIndex(y), mA=l=>actualOf(IX,'',l.type==='Income'?'mgaInc':'mgaExp',l.id,l.actual);
  const revenueA=tRevA+duesActual+sum(incLines,mA), expensesA=tExpA+sum(expLines,mA);
  const raffle=sum(ts,x=>sum(x.t.income.filter(i=>i.source==='raffle'),i=>i.budget));
  const raffleA=sum(ts,x=>sum(x.t.income.filter(i=>i.source==='raffle'),i=>actualOf(IX,x.t.id,'inc',i.id,i.actual)));
  /* Projected season net: actuals for tournaments that are over, budget for the rest, plus MGA-level money
     (dues and MGA lines use actuals once the season's tournaments are all past, budget otherwise). */
  const past=ts.filter(x=>isPast(x.t)), upcoming=ts.filter(x=>!isPast(x.t));
  const tProj=sum(past,x=>x.c.netA)+sum(upcoming,x=>x.c.net);
  const mgaBud=duesBudget+sum(incLines,l=>l.budget)-sum(expLines,l=>l.budget);
  /* Fundraising events are programs of the year like tournaments (a nonprofit's gala, a dinner, an auction night): their plan
     counts in the budget, what they record in the actual, and the projection takes the actual once the event is past. A linked
     golf tournament is already in `ts`, so an event counts only its own money here (`own`). */
  const es=yearEvents(y).map(e=>({e,P:fundPlan(e,{own:true}),S:fundTotals(e,{own:true})}));
  const eRev=sum(es,x=>x.P.inc), eExp=sum(es,x=>x.P.exp), eRevA=sum(es,x=>x.S.raised), eExpA=sum(es,x=>x.S.expenses);
  const ePast=es.filter(x=>x.S.past), eUp=es.filter(x=>!x.S.past), eProj=sum(ePast,x=>x.S.net)+sum(eUp,x=>x.P.net);
  const projected=tProj+mgaBud+eProj;
  return {s,ts,es,active,duesBudget,duesActual,tRev,tExp,eRev,eExp,eRevA,eExpA,eProj,ePast,eUp,revenue:revenue+eRev,expenses:expenses+eExp,net:revenue+eRev-expenses-eExp,past,upcoming,tProj,projected,
          revenueA:revenueA+eRevA,expensesA:expensesA+eExpA,netA:revenueA+eRevA-expensesA-eExpA,raffle,raffleA,
          pledged:sum(ts,x=>x.c.pledged)+sum(es,x=>x.S.sponsors),received:sum(ts,x=>x.c.received)+sum(es,x=>x.S.sponsorsPaid)};
}
/* the fundraising events of a year (the club tier only; nothing when the module is off or fund.js is not on the page) */
function yearEvents(y){ if(typeof fundOn!=='function'||!fundOn()||typeof fundData!=='function') return []; return fundData().events.filter(e=>String(e.date||'').slice(0,4)===String(y)); }
function memberDues(y,mid){ const s=db.seasons[y]; return s?sum(s.duesPayments.filter(p=>p.memberId===mid),p=>p.amount):0; }
const memberName=m=>m?[m.first,m.last].filter(Boolean).join(' ')||'(no name)':'';
const initials=m=>m?((m.first||'?')[0]+((m.last||'')[0]||'')).toUpperCase():'—';

/* ---------- members: the club directory + this organization's memberships ----------
   People live once, in CLUB.members. An association or small group lists who belongs in db.memberships
   (status / joined / notes are per organization). members() returns read-only views that combine the two;
   every write goes through upsertMember / removeMember so both documents are kept right. */
const isClub=()=>!!db&&db===CLUB;
const persons=()=>CLUB?CLUB.members:[];
const personById=id=>persons().find(p=>p.id===id);
const PERSON_KEYS=['first','last','email','phone','hcp','hcpAt','ghin','memberNo','ggId','address1','address2','city','state','zip','dob','memberType','gender','source','company','title','ctypes','account'];   // company = CLUB.companies id, title + ctypes (contact types) — crm.js; account = family accounts, below
/* ---------- family accounts (the owner, Nov 24, 2026: "main account holders and sub-account holders… my children… and my wife") ----------
   A person with `account = {of:<the holder's id>, rel:'spouse'|'partner'|'child'|'parent'|'other', pay:bool}` is a sub-account holder:
   everything they charge — a register, a booking, a lesson — posts to the holder's account (acctPost maps it; the database trigger
   `acct_items_family` does the same for the station and portal paths), the holder gets the statement, and the sub-account signs in to
   the family account in the portal (paying only when `pay` is on — a spouse yes, a child no). A sub-account has no billing class of its
   own: the holder's class is the family's. Holders never nest: a holder's own `account` is ignored. */
const ACCT_RELS=[['spouse','Spouse'],['partner','Partner'],['child','Child'],['parent','Parent'],['other','Other']];
const ACCT_REL_NAME=Object.fromEntries(ACCT_RELS);
function acctHolderId(x){ const p=typeof x==='string'?personById(x):x; if(!p) return typeof x==='string'?x:''; const of=p.account&&p.account.of; if(!of||of===p.id) return p.id; const h=personById(of); return h&&!(h.account&&h.account.of&&h.account.of!==h.id)?h.id:p.id; }
const isSubAccount=p=>!!(p&&acctHolderId(p)!==p.id);
const familyOf=hid=>persons().filter(x=>x.id!==hid&&acctHolderId(x)===hid);
const subCanPay=p=>!p||!isSubAccount(p)||!!(p.account&&p.account.pay);
const familyLabel=p=>{ if(!isSubAccount(p)) return ''; const h=personById(acctHolderId(p)); return (ACCT_REL_NAME[(p.account||{}).rel]||'Family')+(h?' of '+memberName(h):''); };
/* charge privileges, per member (the owner, Nov 24: "turn on and off charge privileges on a per member basis"): `account.charge === false` takes
   the registers, the tee sheet, lessons and guest fees off the account for that person — and, on a holder, for the whole family; dues, a
   posted charge from the office and payments are never gated. The database trigger `acct_items_family` refuses the same sources. */
const chargeOff=p=>!!(p&&p.account&&p.account.charge===false);
function canCharge(x){ const p=typeof x==='string'?personById(x):x; if(!p) return true; if(chargeOff(p)) return false; const hid=acctHolderId(p); return hid===p.id||!chargeOff(personById(hid)); }
/* spending allowances on a family account (the owner, Dec 7, 2026: "a customizable allowance program… I would refuse the transaction… the parent
   should have check boxes on what the allowance can be used for… charge privileges with no allowance set = a free spender; with an allowance,
   the allowance sets how much charging privileges they have"): a sub-account with charge privileges may carry `account.allowance =
   {amount, per:'day'|'week'|'month', sources:[…]}` — set by the holder (or a family member who may manage the account) in the portal, or by
   staff in the hub. `sources` says what it may be used for (ALLOW_SOURCES; [] = anything billable); a charge of a source not ticked is refused,
   and one that would take the period's spend past `amount` is refused — here before it posts (acctPost), and by the database trigger
   acct_items_family on every other path (a station, member_book). The period is the club's day, the week from Monday, or the calendar month;
   the spend is the family member's own charges (`by_member`) of the gated sources in it. Dues, office charges and payments are never counted. */
const ALLOW_SOURCES=[['fnb','Food & beverage'],['proshop','Pro shops'],['tee','Tee times'],['facility','Courts, cabanas & rooms'],['lesson','Lessons'],['guest','Guest fees']];
const ALLOW_SRC_NAME=Object.fromEntries(ALLOW_SOURCES);
const ALLOW_PER=[['week','a week'],['month','a month'],['day','a day']];
const ALLOW_PER_NAME=Object.fromEntries(ALLOW_PER);
const GATED_SOURCES=ALLOW_SOURCES.map(x=>x[0]);
function allowanceOf(x){ const p=typeof x==='string'?personById(x):x; if(!p||!isSubAccount(p)) return null; const a=p.account&&p.account.allowance; if(!a||!(n0(a.amount)>0)) return null; return {amount:Math.round(n0(a.amount)*100)/100,per:['day','week','month'].includes(a.per)?a.per:'week',sources:Array.isArray(a.sources)?a.sources.filter(s=>GATED_SOURCES.includes(s)):[]}; }
function allowPeriodStart(per,d){ d=d||new Date(); const iso=x=>x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); const y=d.getFullYear(),m=d.getMonth(),dd=d.getDate(); if(per==='day') return iso(new Date(y,m,dd)); if(per==='month') return iso(new Date(y,m,1)); return iso(new Date(y,m,dd-((d.getDay()+6)%7))); }
function allowanceSpent(p,a,items){ a=a||allowanceOf(p); if(!a) return 0; const from=allowPeriodStart(a.per); const L=items||(typeof ACCT!=='undefined'&&ACCT.items)||[]; return Math.round(L.filter(i=>i.kind==='charge'&&!i.void_at&&i.by_member===p.id&&GATED_SOURCES.includes(i.source)&&String(i.posted||'')>=from).reduce((s,i)=>s+n0(i.amount),0)*100)/100; }
function allowanceState(x,items){ const p=typeof x==='string'?personById(x):x; const a=allowanceOf(p); if(!a) return null; const spent=allowanceSpent(p,a,items); return Object.assign({},a,{spent,left:Math.max(0,Math.round((a.amount-spent)*100)/100),from:allowPeriodStart(a.per)}); }
function allowanceCheck(x,source,amount){ const p=typeof x==='string'?personById(x):x; const st=allowanceState(p); if(!st||!GATED_SOURCES.includes(source)) return {ok:true,st}; const nm=memberName(p);
  if(st.sources.length&&!st.sources.includes(source)) return {ok:false,why:`${nm}’s allowance doesn’t cover ${(ALLOW_SRC_NAME[source]||source).toLowerCase()}`,st};
  if(n0(amount)>st.left+0.004) return {ok:false,why:`Over ${nm}’s allowance — ${fmt2(st.left)} of ${fmt2(st.amount)} left ${ALLOW_PER_NAME[st.per]==='a day'?'today':ALLOW_PER_NAME[st.per]==='a week'?'this week':'this month'}`,st}; return {ok:true,st}; }
const allowPeriodWord=per=>per==='day'?'today':per==='month'?'this month':'this week';
const allowanceText=st=>st?`${fmt2(st.amount)} ${ALLOW_PER_NAME[st.per]||'a week'} · ${st.sources.length?st.sources.map(s=>ALLOW_SRC_NAME[s]||s).join(', '):'anything billable'}`:'';
/* gender (the owner, Nov 24: "a gender selector of each member"): `p.gender` M | F | X | '' — the tee set a player starts on (M | W ratings) follows it */
const GENDERS=[['','— Not stated —'],['M','Male'],['F','Female'],['X','Nonbinary / other']];
const GENDER_NAME=Object.fromEntries(GENDERS);
const personSet=p=>p&&(p.gender||p.sex)==='F'?'W':'M';
/* `p.dob` (YYYY-MM-DD) — every member and family member should carry one (the owner, Nov 24); the Directory's "No birthday" filter finds the gaps */
function ageOf(dob,on){ if(!dob) return ''; const d=new Date(dob+'T00:00:00'), t=on?new Date(on+'T00:00:00'):new Date(); if(isNaN(d)) return ''; let a=t.getFullYear()-d.getFullYear(); if(t.getMonth()<d.getMonth()||(t.getMonth()===d.getMonth()&&t.getDate()<d.getDate())) a--; return a; }
function memberView(p,ms){
  const v=Object.assign({},p);
  if(!isClub()) Object.assign(v,{status:ms?(ms.status||'Active'):'Inactive',joined:ms?(ms.joined||''):'',notes:ms?(ms.notes||''):''});
  Object.defineProperty(v,'_p',{value:p}); Object.defineProperty(v,'_ms',{value:ms||null}); return v;
}
function members(){
  if(!db) return [];
  if(isClub()) return persons().map(p=>memberView(p,null));
  const by=new Map(persons().map(p=>[p.id,p]));
  return (db.memberships||[]).map(ms=>{ const p=by.get(ms.id); return p?memberView(p,ms):null; }).filter(Boolean);
}
const membershipOf=id=>isClub()||!db?null:(db.memberships||[]).find(m=>m.id===id)||null;
function memberById(id){ const p=personById(id); return p?memberView(p,membershipOf(id)):undefined; }
/* create or update a person (club directory) and, in an association / group, their membership here.
   `data` mixes person fields and status / joined / notes; in the club the latter are the person's club status. */
function upsertMember(id,data,opt){
  const pf={}, mf={};
  for(const k of Object.keys(data||{})){ if(isClub()||PERSON_KEYS.includes(k)) pf[k]=data[k]; else mf[k]=data[k]; }
  let p=id?personById(id):null;
  if(!p){ p=Object.assign({id:id||uid(),status:'Active'},pf); CLUB.members.push(p); } else Object.assign(p,pf);
  if(!isClub()){ let m=membershipOf(p.id); if(!m){ m={id:p.id,status:'Active',joined:'',notes:''}; db.memberships.push(m); Object.assign(m,mf); if(!(opt&&opt.noBill)&&m.status!=='Inactive') billNewMember(p.id); } else Object.assign(m,mf); }
  return p;
}
/* ---------- dues collected by the club ----------
   An association bills dues as charges; the club hub lists every open charge, puts it on the member's club account
   and marks it collected, which records the payment in the association's books. The club keeps none of it. */
const duesDesc=(y,short)=>`${y} ${short} dues`;
function addDuesCharge(s,memberId,amount,desc){ const c={id:uid(),memberId,amount:n0(amount),desc,date:new Date().toISOString().slice(0,10),status:'open',chargedAt:'',collectedAt:''}; s.duesCharges.push(c); return c; }
function billNewMember(memberId){ if(db.kind!=='association') return null; const y=Y(), s=db.seasons[y]; if(!s||!n0(s.dues.amount)||s.dues.autoBill===false) return null;
  if(s.duesCharges.some(c=>c.memberId===memberId&&c.status!=='collected')||memberDues(y,memberId)>=n0(s.dues.amount)) return null;
  return addDuesCharge(s,memberId,s.dues.amount,duesDesc(y,orgShort())); }
const memberCharges=(y,mid)=>{ const s=db.seasons[y]; return s?s.duesCharges.filter(c=>c.memberId===mid):[]; };
/* in an association / group this only ends the membership; the person stays in the club directory */
function removeMember(id){
  if(isClub()) CLUB.members=CLUB.members.filter(p=>p.id!==id); else db.memberships=db.memberships.filter(m=>m.id!==id);
  db.board.forEach(b=>{ if(b.memberId===id) b.memberId=''; }); db.tournaments.forEach(t=>t.field=t.field.filter(p=>p.memberId!==id));
  for(const ss of Object.values(db.seasons)){ ss.duesPayments=ss.duesPayments.filter(p=>p.memberId!==id); ss.duesCharges=(ss.duesCharges||[]).filter(c=>c.memberId!==id||c.status==='collected'); }
}
const memberSnapshot=()=>({persons:clone(CLUB.members),ms:isClub()?null:clone(db.memberships)});
function memberRestore(sn){ CLUB.members=sn.persons; if(sn.ms) db.memberships=sn.ms; }

/* ---------- storage + cloud sync ----------
   Per-row engine. Each open document (DOCS[id]) has its own server copy (base), compare-and-swap save and
   realtime subscription; persist() saves whichever open documents changed. */
const LS_KEY='club_hub_v1';
const store={ load(id){ try{ return JSON.parse(localStorage.getItem(LS_KEY+':'+id)); }catch(_){ return null; } },
              save(id,d){ try{ localStorage.setItem(LS_KEY+':'+id,JSON.stringify(d)); }catch(_){} } };
const CFG=window.MM_CONFIG||{};
const CLOUD=!!(CFG.url&&CFG.anonKey&&window.supabase);
const AUTH_HASH=location.hash;   // kept before supabase-js consumes an invite / reset / one-click sign-in link (logins.js authLanding)
const sb=CLOUD?window.supabase.createClient(CFG.url,CFG.anonKey):null;
const CLIENT=uid();
/* The site root (app.wcccmga.org/). Links to the cashier, check-in and scoring pages and to the Flagstick crest are built from
   it, so they work from any organization's path. */
const HTTP=/^https?:/.test(location.protocol);
const SITE_BASE=HTTP?location.origin+'/':location.href.split('#')[0].split('?')[0].replace(/[^/]*$/,'');
/* Which organization this page is: the first path segment — app.wcccmga.org/ is the club, /mga the MGA, /lga, /smga,
   /<group id> a small group (Render rewrites every path to index.html). ?org= is the fallback for file:// testing. */
/* The organization a bare host opens: app.wcccmga.org → the club; hub.wcccmga.org (the MGA's old address, now the same
   site) → the MGA. On a hub host the club hub lives at /club. */
const HOST_ORG=HTTP&&/^hub\./i.test(location.hostname)?'mga':'club';
/* the public new-member registration page: /<org>/register (or ?register=1 for the file:// tests) — memreg.js takes the whole page over in boot */
const REG_PAGE=(()=>{ const q=new URLSearchParams(location.search); if(q.get('register')) return true; if(!HTTP) return false; const seg=location.pathname.split('/').filter(s=>s&&!/\.html?$/i.test(s)); return seg[0]==='register'||seg[1]==='register'; })();
let ORG_ID=(()=>{ const q=new URLSearchParams(location.search).get('org');
  if(HTTP){ const seg=location.pathname.split('/').filter(s=>s&&!/\.html?$/i.test(s)); if(seg[0]==='register'||seg[0]==='site') return HOST_ORG; return (seg[0]||q||HOST_ORG).toLowerCase(); }   // /register on a bare host = the host organization's registration page (memreg.js)
  return q!=null?q:''; })();
/* Admin links: /<org>#key=TOKEN. The token stays on this device; without a board sign-in the page then reads and
   writes that one organization's row (and reads the directory) through the hub_key_* database functions — nothing
   else is reachable. The club hub creates and revokes these links under Organizations. */
const KEY_LS='club_hub_key';
let HUBKEY=(()=>{ try{ const m=location.hash.match(/key=([A-Za-z0-9_-]{16,})/);
  if(m){ const k={org:ORG_ID,key:m[1]}; localStorage.setItem(KEY_LS,JSON.stringify(k)); try{ history.replaceState(null,'',location.href.split('#')[0]); }catch(_){} return k; }
  return JSON.parse(localStorage.getItem(KEY_LS)||'null'); }catch(_){ return null; } })();
let KEYMODE=false;   // set at boot when there is no board session and a key for this organization
function dropKey(){ try{ localStorage.removeItem(KEY_LS); }catch(_){} HUBKEY=null; }
/* one call to a hub_key_* function; resolves {data,error} like supabase-js */
function keyRPC(fn,args){ return sb.rpc(fn,Object.assign({p_key:HUBKEY&&HUBKEY.key},args||{})); }
const DOCS={};   // id → {id, meta, db, base, pushing, pushAgain, saveT, st, err, chan}
function docState(id,meta){ const D=DOCS[id]||(DOCS[id]={id,meta:null,db:null,base:null,pushing:false,pushAgain:false,saveT:null,st:'local',err:null,chan:null}); if(meta) D.meta=meta; return D; }
const openDocs=()=>Object.values(DOCS).filter(D=>D.db);
function orgMeta(id){ id=id||ORG_ID; if(id==='club') return CLUB_META; return (CLUB&&CLUB.orgs||[]).find(o=>o.id===id)||null; }
let CLUB=null, db=null;
/* local mode (no cloud, or before sign-in): open the device's copies */
function openLocal(){
  const C=docState('club',CLUB_META); if(!C.db) C.db=normalize(store.load('club'),CLUB_META); CLUB=C.db;
  if(!CLOUD){ if(!CLUB.orgs.length) CLUB.orgs=clone(DEFAULT_ORGS); if(!ORG_ID) ORG_ID='mga'; }
  if(ORG_ID==='club'){ db=CLUB; for(const o of CLUB.orgs) if(!o.archived){ const D=docState(o.id,o); if(!D.db) D.db=normalize(store.load(o.id),o); } }
  else if(ORG_ID){ const meta=orgMeta(ORG_ID); if(meta){ const D=docState(ORG_ID,meta); if(!D.db) D.db=normalize(store.load(ORG_ID),meta); db=D.db; } else db=null; }   // unknown here until the club document loads
  else db=null;
}
openLocal();
/* the club hub keeps every organization's document open (read for the calendar and dues collection; the club
   writes to them only to record collected dues) */
const orgDocs=()=>(CLUB&&CLUB.orgs||[]).filter(o=>!o.archived&&DOCS[o.id]&&DOCS[o.id].db).map(o=>({meta:o,db:DOCS[o.id].db}));
async function openOrgDocs(){ if(ORG_ID!=='club'||!CLUB) return; for(const o of CLUB.orgs){ if(o.archived||(DOCS[o.id]&&DOCS[o.id].base)) continue; try{ await loadDoc(o.id,o,{create:true}); }catch(_){} } }
/* choose an organization (reload keeps every module's state clean) */
function chooseOrg(id){ if(HTTP){ location.href=SITE_BASE+(id&&id!==HOST_ORG?encodeURIComponent(id):''); return; } const u=new URL(location.href); if(id) u.searchParams.set('org',id); else u.searchParams.delete('org'); location.href=u.toString(); }
const orgURL=id=>HTTP?SITE_BASE.replace(/^https?:\/\//,'')+(id===HOST_ORG?'':id):'?org='+id;

/* ---------- tenants: one database, many clubs ----------
   A tenant is a client. Its slug is its address (wccc.flagstickhub.com) and every row it owns carries `tenant`
   (tenants-setup.sql: tables, row level security, the tenant-aware functions). The host name decides the tenant
   through tenant_lookup(): the subdomain under BASE_DOMAIN, one of the tenant's extra hosts (app.wcccmga.org), or
   ?tenant=slug when developing. app.<domain> opens Flagstick's own portal (portal.js; www and the bare domain are the website),
   where tenants are created and their modules switched. Until tenants-setup.sql has run, tenant_lookup does not
   exist and the app runs exactly as before (TENANCY=false: no tenant filter, every module on). */
const BASE_DOMAIN=String(CFG.baseDomain||'flagstickhub.com').toLowerCase();
const HOSTNAME=HTTP?location.hostname.toLowerCase():'';
/* the organization's public website (site.js): /<org>/site (or /site on a bare host), ?site=1 on file://, or the organization's own
   host — any www. host that is not under BASE_DOMAIN (www.wcccmga.org); the page then asks site_by_host for the tenant and organization */
const SITE_HOST=HTTP&&/^www\./i.test(location.hostname)&&!location.hostname.toLowerCase().endsWith('.'+BASE_DOMAIN)&&location.hostname.toLowerCase()!=='www.'+BASE_DOMAIN;
const SITE_PAGE=(()=>{ const q=new URLSearchParams(location.search); if(q.get('site')) return true; if(!HTTP) return false; if(SITE_HOST) return true; const seg=location.pathname.split('/').filter(s=>s&&!/\.html?$/i.test(s)); return seg[0]==='site'||seg[1]==='site'; })();
const PORTAL=(()=>{ const q=new URLSearchParams(location.search); if(q.get('portal')) return true; if(!HTTP) return false;
  return HOSTNAME==='app.'+BASE_DOMAIN; })();   // only app.<domain>: the bare domain and www belong to the marketing website
const TENANT_HINT=new URLSearchParams(location.search).get('tenant')||HOSTNAME||'';
let TENANCY=false, TENANT=null, TENANT_INFO=null, ACCESS=null;   // ACCESS = my_access() once signed in
/* The module switchboard: what a tenant's subscription turns on. `golf` is the base every tenant has; the rest are
   boxes ticked per tenant in the portal. Gates live in hasModule(): nav items, organization kinds, whole hubs. */
/* Golf management is THE package — everything built so far: the directory, tournaments, golf, the game library,
   associations and small groups, dues collection, the club's treasury. Club management is the coming tier for running
   the whole club through Flagstick, with its own toggles (member billing, point of sale). */
const MODULE_CATALOG=[
  {id:'golf', name:'Golf management', base:true, desc:'The package: the club directory, tournaments, rounds and results, live scoring and formats, the game library, associations (MGA, LGA, SMGA…), small groups, dues collection, the club’s treasury and budget'},
  {id:'pos',  name:'Point of sale', addon:true, desc:'An add-on for a golf-only client (a municipal course, a pro shop): the register for the shop and the grill — products, stock, tickets as cash / card, and to member accounts where billing is on'},
  {id:'club', name:'Club management', includes:['pos','billing'], desc:'The full club: member accounts & billing (classes, monthly billing, statements, finance charges, the GL), point of sale, bookings (tee sheet, courts, pools, lessons), the member portal with online payment and autopay'},
  {id:'events', name:'Fundraising events', desc:'For a nonprofit: galas and events with tickets and tables, sponsors, a silent auction members bid in from their phones, the live auction by paddle, raffles with a legitimate drawing, checkout and acknowledgement letters'},
];
const PLAN_PRESETS={golf:{golf:true},club:{golf:true,club:true}};
/* the type of client (tenants.kind): what it is decides the plan and modules it starts with, and what the hub calls things.
   The owner, Oct 2026: "ask me the type… and then have feature sets consistent with those types". */
const CLIENT_KINDS=[
  {id:'private',   name:'Private country club',     plan:'club', modules:{golf:true,club:true,pos:true,billing:true}, desc:'Members only: the full club — billing, point of sale, bookings, the member portal, associations and groups'},
  {id:'country',   name:'Country club',             plan:'club', modules:{golf:true,club:true,pos:true,billing:true}, desc:'The full club with a membership and public play'},
  {id:'semi',      name:'Semi-private golf club',   plan:'golf', modules:{golf:true,pos:true}, desc:'A membership and daily-fee play: tournaments, live scoring, the tee sheet, the shop and the grill'},
  {id:'muni',      name:'Municipal course',         plan:'golf', modules:{golf:true,pos:true}, desc:'Daily-fee golf: tournaments and leagues, live scoring, the shop and the grill — no member billing'},
  {id:'nonprofit', name:'Nonprofit organization',   plan:'golf', modules:{golf:true,events:true,pos:true}, desc:'Galas and events, a golf tournament, the silent and live auctions with a cashier, raffle drawings, a register for payments, budgets by event and by year — no club billing, no restaurant'},
  {id:'other',     name:'Other',                    plan:'golf', modules:{golf:true}, desc:'Start from golf management and switch modules on by hand'},
];
const clientKindOf=k=>CLIENT_KINDS.find(x=>x.id===k)||CLIENT_KINDS[0];
const clientKind=()=>(TENANCY&&TENANT_INFO&&TENANT_INFO.kind)||'private';
const isNonprofit=()=>clientKind()==='nonprofit';
/* the switches on the tenant row: golf (always), pos, club. Club management includes billing and point of sale. */
function hasModule(k){ if(k==='golf'||k==='associations'||k==='groups') return true; if(!TENANCY||!TENANT_INFO) return true; const m=TENANT_INFO.modules||{}; if(k==='billing'||k==='pos') return !!(m[k]||m.club); return !!m[k]; }
/* a login's scope inside the tenant (portal-setup.sql): staff see the whole club; an 'org' login only its organizations */
let SCOPED=false, SCOPE_ORGS=[], GRANT=null;
const scopedDB=()=>!!(ACCESS&&ACCESS.grants);          // portal-setup.sql has run
const allowedOrg=id=>!SCOPED||SCOPE_ORGS.includes(id);
const canManageLogins=orgId=>!!(ACCESS&&scopedDB()&&(ACCESS.admin||(GRANT&&(GRANT.role==='staff'||(GRANT.role==='org'&&GRANT.manage&&(!orgId||(GRANT.orgs||[]).includes(orgId)))))));
const tenantStatus=()=>TENANT_INFO&&TENANT_INFO.status||'active';
/* tenant filter / tenant column on row queries (no-ops until tenants-setup.sql has run) */
const tq=q=>TENANCY&&TENANT?q.eq('tenant',TENANT):q;
const trow=o=>TENANCY&&TENANT?Object.assign({tenant:TENANT},o):o;
/* Supabase answers at most 1000 rows a request; a season of accounts, tickets or a big field's scores runs past that.
   selectAll(q) pages a built query with .range() until a short page comes back — the same {data,error} shape. */
/* ---------- the course library (courses-setup.sql) ----------
   One table of courses: tenant null = Flagstick's library (every client reads it), tenant set = a club's own course
   (its staff add it from Golf → Courses; every organization of that club sees it). A document keeps a copy of each
   course it uses (golf.courses, `lib` = the library id), so events, phones and PDFs never depend on this table. */
/* ---------- the course library: searched on the server, never downloaded whole (20,000+ rows after the catalogue import, Nov 2026) ----------
   libCourse(id) is the synchronous cache of full rows (the tenant's defaults are warmed at start-up, anything adopted or edited lands
   here); libGet / libGetMany fetch the rest on demand; libSearch pages a filtered query (name / club / city, country, region, owner,
   verified); libRegions gives the counts by country and region for the pickers. The fake emulates in / or / ilike / not and count. */
const LIB={full:{},miss:new Set(),regions:null,regionsAt:0};
const LIB_COLS='id,tenant,name,club,city,state,country,holes,verified,source,updated_at';
const libOnline=()=>!!(CLOUD&&!KEYMODE&&(sessionOK||(typeof PORTAL!=='undefined'&&PORTAL&&typeof ACCESS!=='undefined'&&ACCESS&&ACCESS.admin)));
const libCourse=id=>(id&&LIB.full[id])||null;
const libVisible=c=>!!c&&(!c.tenant||(typeof PORTAL!=='undefined'&&PORTAL)||c.tenant===TENANT);
function libCache(rows){ (rows||[]).forEach(r=>{ if(r&&r.id&&r.data&&libVisible(r)) LIB.full[r.id]=r; }); }
function libForget(id){ if(id){ delete LIB.full[id]; LIB.miss.delete(id); } LIB.regions=null; }
async function libGetMany(ids){ ids=[...new Set((ids||[]).filter(Boolean))]; const need=ids.filter(id=>!LIB.full[id]);
  if(need.length&&libOnline()){ try{ const r=await sb.from('courses').select('*').eq('status','live').in('id',need); if(!r.error) libCache(r.data||[]); }catch(_){ } }
  return ids.map(id=>LIB.full[id]).filter(Boolean); }
async function libGet(id){ if(!id) return null; if(LIB.full[id]) return LIB.full[id]; const rows=await libGetMany([id]); return rows[0]||null; }
/* warm the cache for ids a synchronous renderer needs (courseById's fallback, the Courses tab's badges): fetch once, then call back */
function libWarm(ids,cb){ const need=[...new Set((ids||[]).filter(id=>id&&!LIB.full[id]&&!LIB.miss.has(id)))]; if(!need.length||!libOnline()) return false;
  need.forEach(id=>LIB.miss.add(id)); libGetMany(need).then(rows=>{ if(rows.length&&cb) cb(); }); return true; }
function libSearchTerm(q){ return String(q||'').replace(/[%,()\\]/g,' ').replace(/\s+/g,' ').trim(); }
async function libSearch(o){ o=o||{}; const lim=Math.max(1,Math.min(200,o.limit||50)), off=Math.max(0,o.offset||0);
  if(!libOnline()) return {rows:[],total:0};
  let q=sb.from('courses').select(LIB_COLS+(o.tees?',tees:data->tees,parM:data->par->M':''),{count:'exact'}).eq('status','live');
  if(!(typeof PORTAL!=='undefined'&&PORTAL)) q=TENANT?q.or('tenant.is.null,tenant.eq.'+TENANT):q.is('tenant',null);
  if(o.tenant) q=q.or('tenant.is.null,tenant.eq.'+o.tenant);
  if(o.country) q=q.eq('country',o.country); if(o.state) q=q.eq('state',o.state);
  if(o.owner==='lib') q=q.is('tenant',null); if(o.owner==='club') q=q.not('tenant','is',null);
  if(o.verified===true) q=q.eq('verified',true); if(o.verified===false) q=q.eq('verified',false);
  const s=libSearchTerm(o.q); if(s) q=q.or(`name.ilike.%${s}%,club.ilike.%${s}%,city.ilike.%${s}%`);
  q=q.order('club').order('name').range(off,off+lim-1);
  try{ const r=await q; if(r.error) return {rows:[],total:0,error:r.error.message}; const rows=(r.data||[]).filter(libVisible); return {rows,total:r.count==null?off+rows.length:r.count}; }
  catch(e){ return {rows:[],total:0,error:String(e&&e.message||e)}; } }
/* counts by country → region: [{country, state, n, own, ver}] (the course_regions function, courses-search-setup.sql), cached a minute */
async function libRegions(force){ if(!libOnline()) return []; if(LIB.regions&&!force&&Date.now()-LIB.regionsAt<60000) return LIB.regions;
  try{ const r=await sb.rpc('course_regions'); LIB.regions=r.error?[]:(r.data||[]); }catch(_){ LIB.regions=[]; } LIB.regionsAt=Date.now(); return LIB.regions; }
/* the tenant's default courses (and Walnut Creek's two) into the cache before the first render — what defaultCourses() reads */
async function loadTenantCourses(){ const ids=tenantCourseIds().slice(); if(!TENANCY||TENANT==='wccc') ids.push('tx-mansfield-walnut-creek-oak','tx-mansfield-walnut-creek-pecan'); if(ids.length) await libGetMany(ids); return ids; }
const COUNTRY_NAMES={US:'United States',CA:'Canada',GB:'United Kingdom',IE:'Ireland',AU:'Australia',NZ:'New Zealand',MX:'Mexico',ZA:'South Africa',FR:'France',ES:'Spain',PT:'Portugal',IT:'Italy',DE:'Germany',AT:'Austria',CH:'Switzerland',NL:'Netherlands',BE:'Belgium',DK:'Denmark',SE:'Sweden',NO:'Norway',FI:'Finland',IS:'Iceland',JP:'Japan',KR:'South Korea',CN:'China',TW:'Taiwan',TH:'Thailand',MY:'Malaysia',SG:'Singapore',ID:'Indonesia',PH:'Philippines',VN:'Vietnam',IN:'India',AE:'United Arab Emirates',QA:'Qatar',SA:'Saudi Arabia',OM:'Oman',TR:'Turkey',GR:'Greece',CY:'Cyprus',CZ:'Czechia',PL:'Poland',HU:'Hungary',HR:'Croatia',SI:'Slovenia',SK:'Slovakia',EE:'Estonia',LV:'Latvia',LT:'Lithuania',BA:'Bosnia and Herzegovina',RS:'Serbia',BG:'Bulgaria',RO:'Romania',UA:'Ukraine',RU:'Russia',LU:'Luxembourg',MC:'Monaco',MT:'Malta',AR:'Argentina',BR:'Brazil',CL:'Chile',CO:'Colombia',PE:'Peru',UY:'Uruguay',PY:'Paraguay',BO:'Bolivia',EC:'Ecuador',VE:'Venezuela',CR:'Costa Rica',PA:'Panama',GT:'Guatemala',HN:'Honduras',NI:'Nicaragua',DO:'Dominican Republic',PR:'Puerto Rico',JM:'Jamaica',BS:'Bahamas',BM:'Bermuda',BB:'Barbados',TT:'Trinidad and Tobago',LC:'Saint Lucia',KY:'Cayman Islands',MA:'Morocco',EG:'Egypt',KE:'Kenya',TZ:'Tanzania',UG:'Uganda',ZM:'Zambia',ZW:'Zimbabwe',MW:'Malawi',NA:'Namibia',BW:'Botswana',SZ:'Eswatini',NG:'Nigeria',GH:'Ghana',MU:'Mauritius',MG:'Madagascar',BI:'Burundi',CD:'DR Congo',SD:'Sudan',IL:'Israel',HK:'Hong Kong',LK:'Sri Lanka',BD:'Bangladesh',PK:'Pakistan',MM:'Myanmar',BN:'Brunei',LA:'Laos',MN:'Mongolia',GU:'Guam',FJ:'Fiji',PG:'Papua New Guinea',MH:'Marshall Islands',XX:'Country unknown'};
const countryName=cc=>COUNTRY_NAMES[cc]||cc||'';
const REGION_NAMES={US:{AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming',PR:'Puerto Rico',GU:'Guam',VI:'U.S. Virgin Islands'},
  CA:{AB:'Alberta',BC:'British Columbia',MB:'Manitoba',NB:'New Brunswick',NL:'Newfoundland and Labrador',NS:'Nova Scotia',NT:'Northwest Territories',NU:'Nunavut',ON:'Ontario',PE:'Prince Edward Island',QC:'Quebec',SK:'Saskatchewan',YT:'Yukon'},
  AU:{ACT:'Australian Capital Territory',NSW:'New South Wales',NT:'Northern Territory',QLD:'Queensland',SA:'South Australia',TAS:'Tasmania',VIC:'Victoria',WA:'Western Australia'}};
const regionName=(cc,st)=>(REGION_NAMES[cc]&&REGION_NAMES[cc][st])||st||'';
const placeText=c=>[c.club,[c.city,regionName(c.country,c.state)].filter(Boolean).join(', '),c.country&&c.country!=='US'?countryName(c.country):''].filter(Boolean).join(' · ');
const tenantCourseIds=()=>(TENANCY&&TENANT_INFO&&Array.isArray(TENANT_INFO.courses))?TENANT_INFO.courses.filter(Boolean):[];
/* a library row → the course shape golfcore reads (WCCC_COURSES is the reference) */
function courseFromLib(row){ const d=row.data||{}; return {id:row.id,lib:row.id,name:row.name,club:row.club||'',city:row.city||'',state:row.state||'',holes:row.holes||18,
  par:{M:(d.par&&d.par.M)||[],W:(d.par&&d.par.W)||(d.par&&d.par.M)||[]},hcp:{M:(d.hcp&&d.hcp.M)||[],W:(d.hcp&&d.hcp.W)||(d.hcp&&d.hcp.M)||[]},
  tees:(d.tees||[]).map(t=>Object.assign({name:t.name,rating:t.rating||{},yards:t.yards||null},t.total?{total:t.total}:{})),geo:row.geo||null,verified:!!row.verified}; }
async function selectAll(q,page){ page=page||1000; const out=[]; for(let i=0;;i+=page){ const r=await q.range(i,i+page-1); if(r.error) return r; const rows=r.data||[]; out.push(...rows); if(rows.length<page) break; } return {data:out,error:null}; }
/* the tenant row is remembered per host so the first paint already knows the client's kind and modules — without it the rail
   flashed the full club management set before tenant_lookup answered (the owner, Oct 29). The lookup still runs and wins. */
const TENANT_CACHE_KEY=()=>'fs_tenant_'+String(TENANT_HINT||'');
function applyTenant(data){ TENANCY=true; if(data&&data.slug){ TENANT=data.slug; TENANT_INFO=data; CLUB_META.name=data.name||CLUB_META.name; if(data.short) CLUB_META.short=data.short;
    if(typeof PORTAL==='undefined'||!PORTAL) document.title=(CLUB_META.name||'Flagstick')+' · Flagstick'; } }   // the tab names the client from the first paint (the sign-in card included); render() refines it once a hub is open
function seedTenantFromCache(){ if(!CLOUD) return false; try{ const d=JSON.parse(localStorage.getItem(TENANT_CACHE_KEY())||'null'); if(d&&d.slug){ applyTenant(d); return true; } }catch(_){} return false; }
async function resolveTenant(){
  if(!CLOUD) return;
  try{ const {data,error}=await sb.rpc('tenant_lookup',{p_host:TENANT_HINT});
    if(error){ if(/does not exist|PGRST202|schema cache|42883|404/i.test((error.message||'')+' '+(error.code||'')+' '+(error.status||''))) return; throw error; }
    const before=JSON.stringify(TENANT_INFO||null); applyTenant(data);
    try{ if(data&&data.slug) localStorage.setItem(TENANT_CACHE_KEY(),JSON.stringify(data)); else localStorage.removeItem(TENANT_CACHE_KEY()); }catch(_){}
    if(JSON.stringify(TENANT_INFO||null)!==before&&typeof render==='function') render();
  }catch(e){ console.warn('tenant lookup failed',e); }
}
/* after sign-in: may this login open this tenant (or the portal)? */
async function checkAccess(){
  if(!TENANCY) return {ok:true};
  const {data,error}=await sb.rpc('my_access'); if(error) return {ok:false,msg:error.message};
  ACCESS=data||{admin:false,tenants:[]};
  GRANT=(ACCESS.grants||[]).find(g=>g.tenant===TENANT)||null; SCOPED=!ACCESS.admin&&!!GRANT&&GRANT.role==='org'; SCOPE_ORGS=SCOPED?(GRANT.orgs||[]):[];
  if(PORTAL) return ACCESS.admin?{ok:true}:{ok:false,msg:'This login is not a Flagstick administrator.'};
  if(ACCESS.admin||(ACCESS.tenants||[]).includes(TENANT)) return {ok:true};
  return {ok:false,msg:'This login does not belong to '+(TENANT_INFO&&TENANT_INFO.name||'this club')+'.'};
}

/* Stable stringify: Postgres jsonb reorders keys, so plain JSON.stringify can't tell "same data" apart. */
function stable(o){ if(Array.isArray(o)) return '['+o.map(stable).join(',')+']';
  if(o&&typeof o==='object') return '{'+Object.keys(o).filter(k=>k!=='_w'&&k!=='_at'&&o[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+stable(o[k])).join(',')+'}';
  return JSON.stringify(o); }
let lastSyncErr='';
/* the status line shows the worst state across the open documents */
function setSyncD(D,s,err){ D.st=s; D.err=err||null; showSync(); }
function showSync(){ const ds=openDocs(); const off=ds.find(D=>D.st==='offline'); paintSync(off?'offline':ds.some(D=>D.st==='saving')?'saving':ds.some(D=>D.st==='local')?'local':'synced',off&&off.err); }
function setSync(s,err){ openDocs().forEach(D=>{ D.st=s; D.err=err||null; }); paintSync(s,err); }
/* the sidebar says nothing while saving works; when a cloud save fails, one red line (tap to retry) and a toast */
function paintSync(s,err){
  const e=$('syncErr'); if(!e) return;
  if(s==='offline'){ const m=err?(err.message||String(err))+(err.code?' ('+err.code+')':''):'Cloud unreachable';
    if(m!==lastSyncErr) toast('Cloud save failed: '+m); lastSyncErr=m; e.textContent='Not saving to cloud — '+m+'. Tap to retry.'; e.hidden=false; }
  else { lastSyncErr=''; e.hidden=true; }
}
/* ---------- collaborative saving ----------
   Several board members can work at once. Each save is a compare-and-swap on a revision number
   kept inside the record (_rev): it only lands if nobody saved since we last saw the server copy.
   If someone did, we fetch theirs, three-way merge (their copy, ours, and the last copy we both
   shared) and try again. Merging works item by item — tournaments, lots, bidders, members, ledger
   lines are matched by id — so edits to different things never collide; when two people change
   the very same field, the later edit wins. Incoming changes merge into ours the same way, so
   unsaved local edits survive. */
const SKIP_KEYS={_w:1,_at:1,_rev:1};
const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const sameJ=(a,b)=>a===b||stable(a)===stable(b);
function byIdList(...arrs){ return arrs.every(a=>a===undefined||(Array.isArray(a)&&a.length>0&&a.every(e=>isObj(e)&&e.id!=null))); }
function merge3(b,l,r){
  if(sameJ(l,r)) return l; if(sameJ(b,l)) return r; if(sameJ(b,r)) return l;
  if(isObj(l)&&isObj(r)){ const out={}, bb=isObj(b)?b:{};
    for(const k of new Set(Object.keys(l).concat(Object.keys(r)))){ if(SKIP_KEYS[k]) continue; const v=merge3(bb[k],l[k],r[k]); if(v!==undefined) out[k]=v; }
    return out; }
  if(Array.isArray(l)&&Array.isArray(r)&&(l.length||r.length)&&byIdList(l.length?l:undefined,r.length?r:undefined,Array.isArray(b)&&b.length?b:undefined)){
    const bm=new Map((Array.isArray(b)?b:[]).map(e=>[e.id,e])), lm=new Map(l.map(e=>[e.id,e])), rm=new Map(r.map(e=>[e.id,e])), out=[];
    const pick=id=>{ const B=bm.get(id), L=lm.get(id), R=rm.get(id);
      if(L&&R) return merge3(B,L,R);
      if(L&&!R) return B&&sameJ(B,L)?undefined:L;           // they deleted it: gone, unless we changed it since
      if(R&&!L) return B&&sameJ(B,R)?undefined:R;           // we deleted it: gone, unless they changed it since
      return undefined; };
    const seen=new Set();
    for(const e of l){ seen.add(e.id); const v=pick(e.id); if(v!==undefined) out.push(v); }
    for(const e of r){ if(seen.has(e.id)) continue; seen.add(e.id); const v=pick(e.id); if(v!==undefined) out.push(v); }
    return out; }
  if(l===undefined) return r; if(r===undefined) return l;   // keep data rather than lose it
  return l;                                                  // same field changed on both sides: ours is the later edit
}
/* Bring `t` to match `s` without replacing objects that already exist: open editors and pending
   saves keep pointing at the live records, so nothing they save goes astray. */
function syncTo(t,s){
  if(t===s) return t;
  for(const k of Object.keys(t)) if(!(k in s)&&!SKIP_KEYS[k]) delete t[k];
  for(const k of Object.keys(s)){ const a=t[k], b=s[k];
    if(Array.isArray(a)&&Array.isArray(b)) syncArr(a,b);
    else if(isObj(a)&&isObj(b)) syncTo(a,b);
    else if(!sameJ(a,b)) t[k]=b; }
  return t;
}
function syncArr(ta,sa){
  if(ta===sa) return ta;
  if(sa.length&&sa.every(e=>isObj(e)&&e.id!=null)){ const m=new Map(ta.filter(e=>isObj(e)&&e.id!=null).map(e=>[e.id,e]));
    const out=sa.map(e=>{ const o=m.get(e.id); return o?syncTo(o,e):e; }); ta.splice(0,ta.length,...out); return ta; }
  if(!sameJ(ta,sa)) ta.splice(0,ta.length,...sa); return ta;
}
/* runs after every local save; the Calcutta cashier link and check-in link modules chain onto it */
function afterPersist(){ if(typeof calcAfterPersist==='function') calcAfterPersist(); }
let lastRemoteAt=0;
const bare=x=>stable(Object.assign({},x,{_w:0,_at:0,_rev:0}));
const docChanged=D=>!D.base||bare(D.db)!==bare(D.base);
function persist(){
  if(PORTAL) return;   // the portal edits tenant rows directly; there is no document to save
  if(typeof calcStampNow==='function') calcStampNow();   // mark what changed in shared Calcuttas before this save goes out
  for(const D of openDocs()){ D.db._w=CLIENT; D.db._at=Date.now(); store.save(D.id,D.db); }
  if(typeof afterPersist==='function') afterPersist();
  if(!CLOUD||!sessionOK){ setSync('local'); return; }
  for(const D of openDocs()){ if(!docChanged(D)) continue; setSyncD(D,'saving'); clearTimeout(D.saveT); D.saveT=setTimeout(()=>{ D.saveT=null; pushCloud(D); },300); }
}
function pushAll(){ openDocs().forEach(D=>pushCloud(D)); }
/* safe to reload for an update: nothing unsaved, not mid-save, no editor open */
window.__canReload=()=>!(typeof drawerOpen==='function'&&drawerOpen())&&!(typeof view!=='undefined'&&view&&view.gdesign)&&!document.querySelector('.rf-show')&&openDocs().every(D=>!D.pushing&&(!CLOUD||!sessionOK||!D.base||!docChanged(D)));
async function fetchRow(id){
  if(KEYMODE){ const {data,error}=await keyRPC('hub_key_read',{p_id:id}); if(error) throw error; return data||null; }
  if(SCOPED&&id==='club'){ const {data,error}=await sb.rpc('scoped_read',{p_tenant:TENANT,p_id:id}); if(error) throw error; return data||null; }   // the cut-down club document
  const {data:row,error}=await tq(sb.from('mga_hub').select('data')).eq('id',id).maybeSingle(); if(error) throw error; return row&&row.data; }
/* key mode: the group may add people to the directory, never change them; the club document itself is read-only */
async function pushPeople(D){
  const have=new Set((D.base&&D.base.members||[]).map(p=>p.id)), add=(D.db.members||[]).filter(p=>!have.has(p.id));
  if(add.length){ const {error}=KEYMODE?await keyRPC('hub_key_people',{p_people:add}):await sb.rpc('scoped_people',{p_tenant:TENANT,p_people:add}); if(error){ setSyncD(D,'offline',error); return; } }
  const remote=await fetchRow('club'); if(remote){ D.base=JSON.parse(JSON.stringify(remote)); syncTo(D.db,normalize(JSON.parse(JSON.stringify(remote)),D.meta)); D.db._rev=remote._rev; store.save(D.id,D.db); }
  setSyncD(D,'synced');
}
async function pushCloud(D){
  if(D.pushing){ D.pushAgain=true; return; }
  if(D.base&&!docChanged(D)){ setSyncD(D,'synced'); return; }        // nothing actually changed: don't write (or ping anyone)
  D.pushing=true;
  try{
    if((KEYMODE||SCOPED)&&D.id==='club'){ await pushPeople(D); return; }   // an admin link or a board login may only add people
    for(let n=0;n<6;n++){
      const rev=D.base&&D.base._rev!=null?+D.base._rev:null;
      // a frozen copy of exactly what we send — edits made while it's in flight must not be mistaken for saved
      const next=JSON.parse(JSON.stringify(Object.assign({},D.db,{_rev:(rev||0)+1,_w:CLIENT,_at:Date.now()})));
      let landed;
      if(KEYMODE){ const {data,error}=await keyRPC('hub_key_write',{p_id:D.id,p_data:next,p_rev:rev}); if(error){ setSyncD(D,'offline',error); return; } landed=!!data; }
      else { let q=tq(sb.from('mga_hub').update({data:next,updated_at:new Date().toISOString()})).eq('id',D.id);
        q=rev==null?q.is('data->>_rev',null):q.eq('data->>_rev',String(rev));
        const {data:rows,error}=await q.select('id');
        if(error){ setSyncD(D,'offline',error); return; }
        landed=!!(rows&&rows.length); }
      if(landed){ D.base=next; D.db._rev=next._rev; store.save(D.id,D.db);
        if(bare(D.db)!==bare(next)){ D.pushAgain=true; setSyncD(D,'saving'); } else setSyncD(D,'synced'); return; }
      // someone saved since we last looked (or the row doesn't exist yet): merge theirs into ours and try again
      const remote=await fetchRow(D.id);
      if(!remote&&KEYMODE){ setSyncD(D,'offline',{message:'This organization has not been set up by the club yet'}); return; }
      if(!remote){ const {error:e2}=await sb.from('mga_hub').upsert(trow({id:D.id,data:next,updated_at:new Date().toISOString()})); if(e2){ setSyncD(D,'offline',e2); return; }
        D.base=JSON.parse(JSON.stringify(next)); D.db._rev=next._rev; store.save(D.id,D.db); setSyncD(D,'synced'); return; }
      mergeIn(D,remote,{quiet:true});
    }
    setSyncD(D,'offline',{message:'Too many people saving at once — retrying'}); setTimeout(()=>pushCloud(D),1500);
  }catch(e){ setSyncD(D,'offline',e); }
  finally{ D.pushing=false; if(D.pushAgain){ D.pushAgain=false; setTimeout(()=>pushCloud(D),50); } }
}
/* bring someone else's saved copy into ours */
function mergeIn(D,remote,opt){
  const before=stable(D.db);
  const merged=normalize(JSON.parse(JSON.stringify(merge3(D.base||remote,D.db,remote))),D.meta);
  D.base=JSON.parse(JSON.stringify(remote));
  syncTo(D.db,merged); D.db._rev=remote._rev; store.save(D.id,D.db);          // same objects, new values
  const changed=stable(D.db)!==before;
  if(changed){ lastRemoteAt=Date.now(); if(!(opt&&opt.noRender)) render(); if(!(opt&&opt.quiet)) noteRemote(); }
  return changed;
}
function noteRemote(){ showSync(); }
function applyRemote(D,remote){
  if(D.base&&remote._rev!=null&&D.base._rev!=null&&+remote._rev<=+D.base._rev) return;   // already have it — or it's an older copy arriving late
  // merged in place, so it's safe even with an editor open: the editor keeps the live record
  const hadLocal=D.base&&stable(D.db)!==stable(Object.assign({},D.base,{_w:D.db._w,_at:D.db._at}));
  mergeIn(D,remote);
  if(hadLocal) persist();                                            // our unsaved edits still need to go up
}
let sessionOK=false, cloudReady=false, setupNeeded=false;
/* table caches (stations, bookings, the ledger…) filled before the session was established read this device's local copy;
   each module registers a reset here and startCloud runs them once the cloud is up, so the page loads the real rows */
const CACHE_RESETS=[];
/* a loader called while its load is in flight hands back a promise that never settles: the first call's .then(render)
   will fire; a second .then(render) on an immediately-resolved promise would re-render, call the loader again, and so on
   in a microtask loop that starves the fetch */
const PENDING=new Promise(()=>{});
/* supabase-js reports a non-2xx answer from an Edge Function as "Edge Function returned a non-2xx status code" and keeps the Response
   in error.context — the function's own {error} is in that body. Every caller goes through this so the provider's words reach the toast. */
async function fnErrMsg(error){ try{ if(error&&error.context&&typeof error.context.json==='function'){ const b=await error.context.clone().json(); if(b&&b.error) return String(b.error); } }catch(_){} try{ if(error&&error.context&&typeof error.context.text==='function'){ const t=await error.context.clone().text(); if(t&&t.length<300) return t; } }catch(_){} return (error&&error.message)||'failed'; }
/* invoke an Edge Function and answer {…} or {error}; never throws */
async function fnCall(name,body){ if(!acctCloud()||!sb.functions) return {error:'Works from the live site'}; try{ const {data,error}=await sb.functions.invoke(name,{body}); if(error) return {error:await fnErrMsg(error)}; return data||{error:'no reply'}; }catch(e){ return {error:e.message||String(e)}; } }
/* open one row: server copy wins over the device's; the row is created when `create` is set */
async function loadDoc(id,meta,opt){
  const D=docState(id,meta);
  const remote=await fetchRow(id);
  if(remote){ D.base=JSON.parse(JSON.stringify(remote)); D.db=normalize(remote,meta); store.save(id,D.db); setSyncD(D,'synced'); }
  else if(opt&&opt.create){ D.db=normalize(null,meta); D.base=null; await pushCloud(D); }
  else return null;
  watchDoc(D); return D.db;
}
function watchDoc(D){
  if(D.chan||!CLOUD||KEYMODE||(SCOPED&&D.id==='club')) return;   // key mode has no realtime (anonymous); a board login gets the club row by RPC: the poll carries both
  D.chan=sb.channel('hub-'+D.id).on('postgres_changes',{event:'*',schema:'public',table:'mga_hub',filter:'id=eq.'+D.id},p=>{
    if(TENANCY&&TENANT&&p.new&&p.new.tenant&&p.new.tenant!==TENANT) return;   // another club's row of the same id
    const r=p.new&&p.new.data; if(!r||r._w===CLIENT&&D.base&&r._rev===D.base._rev) return; applyRemote(D,r);
  }).subscribe();
}
let pollStarted=false;
function startPoll(){
  if(pollStarted) return; pollStarted=true;
  const check=async()=>{ for(const D of openDocs()){ if(D.pushing||!(D.chan||KEYMODE||SCOPED)) continue; try{ const r=await fetchRow(D.id); if(r&&(!D.base||r._rev!==D.base._rev)) applyRemote(D,r); }catch(_){} } };
  document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') check(); });
  setInterval(()=>{ if(document.visibilityState==='visible') check(); },15000);   // a safety net if a live update is missed
}
async function startCloud(){
  paintSync('saving');
  try{
    if(KEYMODE&&ORG_ID!==HUBKEY.org){ chooseOrg(HUBKEY.org); return; }       // the link is for one organization only
    if(SCOPED&&ORG_ID==='club'&&SCOPE_ORGS.length){ chooseOrg(SCOPE_ORGS[0]); return; }   // a board login lands on its own hub
    const [club]=await Promise.all([loadDoc('club',CLUB_META),loadTenantCourses()]);
    cloudReady=true; CACHE_RESETS.forEach(f=>{ try{ f(); }catch(_){} });
    if(!club){ setupNeeded=true; CLUB=null; db=null; render(); return; }          // first run: the club hasn't been set up yet
    setupNeeded=false; CLUB=club;
    if(ORG_ID==='club'&&!SCOPED){ db=CLUB; await openOrgDocs(); }
    else if(ORG_ID&&ORG_ID!=='club'){ const meta=orgMeta(ORG_ID); if(meta&&!meta.archived&&allowedOrg(ORG_ID)) db=await loadDoc(ORG_ID,meta,{create:!KEYMODE}); else db=null; }
    else db=null;
    render(); startPoll();
  }catch(error){
    if(KEYMODE&&/invalid key|not allowed|permission|42501/i.test((error&&(error.message+' '+error.code))||'')){ dropKey(); if(typeof keyRejected==='function') keyRejected(); return; }
    setSync('offline',/relation|does not exist/i.test(error.message||'')?{message:'The mga_hub table is missing — run hub-setup.sql in Supabase'}:error); render(); }
}
/* ---------- one-time set-up / re-import from the MGA Hub (the `main` row) ----------
   Builds the club directory from the MGA's member list (same ids, so fields, boards and Calcuttas keep working),
   registers the default organizations, and copies the MGA Hub's document to the `mga` row with its members turned
   into memberships. Re-running updates the directory and REPLACES the mga row with the Hub's current data. */
async function putDoc(id,data){
  for(let n=0;n<6;n++){
    const cur=await fetchRow(id), rev=cur&&cur._rev!=null?+cur._rev:null;
    const next=Object.assign({},data,{_rev:(rev||0)+1,_w:CLIENT,_at:Date.now()}), stamp=new Date().toISOString();
    if(!cur){ const {error}=await sb.from('mga_hub').upsert(trow({id,data:next,updated_at:stamp})); if(error) throw error; }
    else { let q=tq(sb.from('mga_hub').update({data:next,updated_at:stamp})).eq('id',id); q=rev==null?q.is('data->>_rev',null):q.eq('data->>_rev',String(rev));
      const {data:rows,error}=await q.select('id'); if(error) throw error; if(!rows||!rows.length) continue; }
    const D=DOCS[id]; if(D&&D.db){ D.base=JSON.parse(JSON.stringify(next)); syncTo(D.db,normalize(JSON.parse(JSON.stringify(next)),D.meta)); D.db._rev=next._rev; store.save(id,D.db); }
    return next;
  }
  throw new Error('Could not save '+id+' — try again');
}
