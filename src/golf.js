/* =====================================================================
   MGA Hub — Golf: courses, live-scoring events, groups with custom IDs,
   share link for the public scoring page, and live leaderboards.
   Event setup lives in the hub's data; when an event is saved it's published
   to golf_events (public info + group IDs). Scores live in golf_scores.
   ===================================================================== */
I.golf=svg('<path d="M12 21V3l7 3.5-7 3.5"/><ellipse cx="12" cy="21" rx="6" ry="1.5"/>');
NAV.splice(2,0,['golf','Golf',I.golf]);
view.gtab='events'; view.geid=null; view.getab='groups'; view.gcourse='';

/* ---------- data ---------- */
function golfData(){
  if(!db.golf) db.golf={courses:defaultCourses(),events:[],localScores:{}};
  const g=db.golf; g.courses=g.courses&&g.courses.length?g.courses:defaultCourses(); g.events=g.events||[]; g.localScores=g.localScores||{};
  if(g.courses.length===1&&g.courses[0].placeholder&&typeof tenantCourseIds==='function'&&tenantCourseIds().some(id=>libCourse(id))) g.courses=defaultCourses();   // the defaults arrived after the stand-in
  if(!TENANCY||TENANT==='wccc') for(const c of g.courses){ if(!c.lib&&LEGACY_LIB[c.id]&&libCourse(LEGACY_LIB[c.id])) c.lib=LEGACY_LIB[c.id]; }   // Walnut Creek's 'oak' / 'pecan' documents predate the library
  if((g.ratingsVersion||0)<RATINGS_VERSION){ for(const c of g.courses){ const seed=WCCC_COURSES.find(x=>x.id===c.id); if(!seed) continue;
      c.tees=seed.tees.map(st=>{ const old=c.tees.find(t=>t.name===st.name); return Object.assign({},clone(st),old&&old.yards&&!st.yards?{yards:old.yards}:{}); }); }
    g.ratingsVersion=RATINGS_VERSION; }
  for(const c of g.courses) for(const t of c.tees) if(!t.rating) t.rating={};
  for(const e of g.events){ migrateAllow(e); if(!e.scoring) e.scoring='gross'; if(!e.format) e.format='stroke'; e.flights=e.flights||{count:0,names:[]}; e.pool=e.pool||[]; }
  return g;
}
/* a course the document knows, else one from the library (an event may name a library course before anyone copied it) */
const courseById=id=>golfData().courses.find(c=>c.id===id)||(libCourse(id)?courseFromLib(libCourse(id)):(libWarm([id],()=>{ try{ render(); }catch(_){} }),undefined));
const homeCourseId=()=>(golfData().courses[0]||{}).id||'oak';
const LEGACY_LIB={oak:'tx-mansfield-walnut-creek-oak',pecan:'tx-mansfield-walnut-creek-pecan'};
/* the courses a new document starts with: the client's defaults from the library; Walnut Creek's own two without tenancy */
function defaultCourses(){ const ids=typeof tenantCourseIds==='function'?tenantCourseIds():[]; const fromLib=ids.map(id=>libCourse(id)).filter(Boolean).map(courseFromLib); if(fromLib.length) return fromLib;
  if(!TENANCY||TENANT==='wccc') return clone(WCCC_COURSES);
  return [{id:'home',name:'Home course',club:(CLUB&&CLUB.name)||'',placeholder:true,par:{M:[4,4,3,5,4,4,3,4,5, 4,4,3,5,4,4,3,4,5],W:[4,4,3,5,4,4,3,4,5, 4,4,3,5,4,4,3,4,5]},hcp:{M:[7,3,17,11,1,9,15,5,13, 8,2,16,12,4,10,18,6,14],W:[7,3,17,11,1,9,15,5,13, 8,2,16,12,4,10,18,6,14]},
    tees:[{name:'White',rating:{M:{cr:70.0,slope:120},W:{cr:75.0,slope:130}},yards:null}]}]; }   // a stand-in until the club picks its course on Golf → Courses
/* copy a library course into this document (ids stay the library's, so geometry and re-syncs keep working) */
function adoptCourse(src){ const g=golfData(); let c=g.courses.find(x=>x.id===src.id); if(c) return c; c=clone(src); g.courses=g.courses.filter(x=>!x.placeholder); g.courses.push(c); persist(); return c; }
/* the one course <select>: the document's courses, then "Other course…" which opens the library picker right under it */
function courseOptionsHTML(sel){ return golfData().courses.map(c=>`<option value="${esc(c.id)}"${c.id===sel?' selected':''}>${esc(c.name)}${c.club&&c.club!==(CLUB&&CLUB.name)?' · '+esc(c.club):''}</option>`).join('')+(libOnline()||!CLOUD?'<option value="__lib__">Other course…</option>':''); }
function wireCourseSelect(sel,onPicked){ if(!sel||sel._cw) return; sel._cw=true; let prev=sel.value;
  sel.addEventListener('change',e=>{ if(sel.value!=='__lib__'){ prev=sel.value; return; } e.stopImmediatePropagation(); sel.value=prev;
    coursePickerInline(sel,c=>{ sel.innerHTML=courseOptionsHTML(c.id); prev=c.id; if(onPicked) onPicked(c.id); else sel.dispatchEvent(new Event('change',{bubbles:true})); }); },true); }
/* the inline picker: a search box and the library under the select; a tap copies the course into the document */
function coursePickerInline(anchor,onPick){ let box=anchor.parentElement.querySelector('.cpick'); if(box) box.remove();
  box=document.createElement('div'); box.className='cpick mini'; box.style.cssText='position:absolute;left:0;top:100%;margin-top:6px;z-index:40;background:#fff;box-shadow:0 14px 40px rgba(15,42,56,.18);min-width:min(420px,92vw);max-width:560px'; if(getComputedStyle(anchor.parentElement).position==='static') anchor.parentElement.style.position='relative';
  let seq=0, timer=null;
  const paint=(rows,q,total)=>{ const L=box.querySelector('.cpl'); if(!L) return;
    L.innerHTML=rows.length?rows.map(r=>`<button type="button" class="tr click" data-cp="${esc(r.id)}" style="grid-template-columns:minmax(0,1fr) auto;text-align:left;width:100%"><div class="cell2"><b>${esc(r.name)}</b><small>${esc(placeText(r))}${r.tenant?' · this club’s':''}</small></div><span class="muted" style="font-size:12px">${(r.tees||(r.data&&r.data.tees)||[]).length} tees${r.verified?' · verified':''}</span></button>`).join('')+(total>rows.length?`<div class="tr"><span class="muted" style="font-size:12.5px">${total-rows.length} more — narrow the search.</span></div>`:''):`<div class="tr"><span class="muted">${q?'Nothing in the library matches.':'Type a course, club or city.'} ${iAmStaffish()?'Add it with <b>New course</b> on Golf → Courses.':''}</span></div>`;
    L.querySelectorAll('[data-cp]').forEach(b=>b.onclick=async()=>{ b.disabled=true; const row=await libGet(b.dataset.cp); if(!row){ toast('Could not load that course'); b.disabled=false; return; } const c=adoptCourse(courseFromLib(row)); box.remove(); onPick(c); }); };
  const list=()=>{ const q=(box.querySelector('input')||{}).value||''; const my=++seq; const have=new Set(golfData().courses.flatMap(c=>[c.id,c.lib].filter(Boolean)));
    searchLibrary(q).then(r=>{ if(my!==seq||!box.isConnected) return; const rows=r.rows.filter(x=>!have.has(x.id)); paint(rows,libSearchTerm(q),r.total-(r.rows.length-rows.length)); }); };
  box.innerHTML=`<div style="display:flex;gap:8px;align-items:center;padding:8px"><input class="inp" placeholder="Search the course library — name, club or city" aria-label="Search courses" style="flex:1"><button type="button" class="btn sm" data-cpx>Cancel</button></div><div class="cpl" style="max-height:260px;overflow:auto"><div class="tr"><span class="muted">Searching…</span></div></div>`;
  anchor.insertAdjacentElement('afterend',box); box.querySelector('input').oninput=()=>{ clearTimeout(timer); timer=setTimeout(list,180); }; box.querySelector('[data-cpx]').onclick=()=>box.remove(); list(); setTimeout(()=>box.querySelector('input').focus(),30); }
const iAmStaffish=()=>typeof iAmStaff==='function'?iAmStaff():true;
/* the library search behind the picker: the club's own courses first when nothing is typed, then the tenant's region */
async function searchLibrary(q,limit){ const s=libSearchTerm(q); if(!libOnline()) return {rows:[],total:0};
  if(!s){ const r=await libSearch({limit:limit||40,tees:true}); r.rows.sort((a,b)=>(b.tenant?1:0)-(a.tenant?1:0)||a.name.localeCompare(b.name)); return r; }
  return libSearch({q:s,limit:limit||40,tees:true}); }
/* ---------- the course editor: one drawer for the hub (a club's own course) and the portal (the library) ----------
   course = the document shape; onSave(course) decides where it goes. */
function courseEditorDrawer(course,opt){ opt=opt||{}; const c=course?clone(course):{id:'',name:'',club:(CLUB&&CLUB.name)||'',city:'',state:'',holes:18,par:{M:Array(18).fill(4),W:[]},hcp:{M:[...Array(18).keys()].map(i=>i+1),W:[]},tees:[{name:'White',rating:{M:{},W:{}},yards:null}]};   // women's rows start blank = the men's
  c.par=c.par||{M:[],W:[]}; c.hcp=c.hcp||{M:[],W:[]}; c.tees=c.tees||[];
  const nums=(a,n)=>Array.from({length:n||18},(_,i)=>a&&a[i]!=null?a[i]:'');
  const rowIn=(k,vals,ph)=>`<div class="tr num" style="grid-template-columns:110px repeat(18,minmax(28px,1fr));gap:3px;min-height:34px"><span style="font-size:12.5px">${k}</span>${vals.map((v,i)=>`<input class="inp r" data-cr="${esc(k)}|${i}" value="${esc(v)}" inputmode="numeric" style="height:30px;padding:0 2px;font-size:12.5px" aria-label="${k} hole ${i+1}" placeholder="${ph||''}">`).join('')}</div>`;
  const teeRow=(t,i)=>`<div class="card pad" data-tee="${i}" style="display:flex;flex-direction:column;gap:8px;padding:10px 12px"><div style="display:flex;gap:8px;align-items:end;flex-wrap:wrap">${field('Tee','ctN'+i,t.name,{ph:'White'})}${field('Men · rating','ctMC'+i,(t.rating&&t.rating.M&&t.rating.M.cr)||'',{type:'number'})}${field('Men · slope','ctMS'+i,(t.rating&&t.rating.M&&t.rating.M.slope)||'',{type:'number'})}${field('Women · rating','ctWC'+i,(t.rating&&t.rating.W&&t.rating.W.cr)||'',{type:'number'})}${field('Women · slope','ctWS'+i,(t.rating&&t.rating.W&&t.rating.W.slope)||'',{type:'number'})}<button type="button" class="btn sm danger" data-teex="${i}" style="margin-bottom:6px">${I.trash}</button></div>
      ${field('Yardage, 18 holes','ctY'+i,(t.yards||[]).join(' '),{ph:'525 379 523 … — paste the row from the card, or leave blank',hint:(t.yards&&t.yards.length===18)?G_SUM(t.yards).toLocaleString()+' yards':''})}</div>`;
  openDrawer({kicker:opt.kicker||'Course',title:course?(course.name||'Course'):'New course',saveLabel:opt.saveLabel||'Save course',wide:'x',
    body:pair(field('Course name','cName',c.name,{ph:'e.g. Oak Course'}),field('Club or facility','cClub',c.club||'',{ph:'e.g. Walnut Creek Country Club'}))+pair(field('City','cCity',c.city||''),field('State','cState',c.state||'',{ph:'TX'}))+
      (opt.idField?field('Library id','cId',c.id||'',{ph:'tx-mansfield-walnut-creek-oak',hint:'Letters, numbers and dashes. Fixed once saved.',disabled:!!course}):'')+
      `<div class="fld"><span class="lbl">The card</span><div class="mini" style="overflow:auto"><div class="t" style="min-width:860px"><div class="tr th num" style="grid-template-columns:110px repeat(18,minmax(28px,1fr));gap:3px;min-height:30px"><span>Hole</span>${[...Array(18).keys()].map(i=>`<span class="r">${i+1}</span>`).join('')}</div>
        ${rowIn('Par (men)',nums(c.par.M))}${rowIn('Hcp (men)',nums(c.hcp.M))}${rowIn('Par (women)',nums(JSON.stringify(c.par.W)===JSON.stringify(c.par.M)?[]:c.par.W),'')}${rowIn('Hcp (women)',nums(JSON.stringify(c.hcp.W)===JSON.stringify(c.hcp.M)?[]:c.hcp.W),'')}</div></div><p class="hint">Women’s rows may be left blank to follow the men’s. Paste works: copy a row of 18 numbers from a spreadsheet into the first box.</p></div>
      <div class="fld"><div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl">Tees</span><button type="button" class="btn sm" id="cAddTee">${I.plus}Add tee</button></div><div id="cTees" style="display:flex;flex-direction:column;gap:8px">${c.tees.map(teeRow).join('')}</div></div>
      ${opt.extra||''}`,
    wire:r=>{ r.querySelectorAll('[data-cr]').forEach(inp=>inp.addEventListener('paste',e=>{ const txt=(e.clipboardData||window.clipboardData).getData('text'); const parts=txt.trim().split(/[\s,;\t]+/).filter(Boolean); if(parts.length<2) return; e.preventDefault(); const [k,i0]=inp.dataset.cr.split('|'); parts.forEach((v,j)=>{ const el=r.querySelector(`[data-cr="${k}|${+i0+j}"]`); if(el) el.value=v; }); }));
      const addTee=()=>{ const i=r.querySelectorAll('[data-tee]').length; r.querySelector('#cTees').insertAdjacentHTML('beforeend',teeRow({name:'',rating:{M:{},W:{}},yards:null},i)); wireX(); };
      const wireX=()=>r.querySelectorAll('[data-teex]').forEach(b=>b.onclick=()=>{ b.closest('[data-tee]').remove(); });
      r.querySelector('#cAddTee').onclick=addTee; wireX(); },
    save:()=>{ const read=k=>[...document.querySelectorAll(`[data-cr^="${k}|"]`)].map(i=>i.value.trim()===''?null:+i.value); const pm=read('Par (men)'), hm=read('Hcp (men)'), pw=read('Par (women)'), hw=read('Hcp (women)');
      const name=fv('cName').trim(); if(!name){ toast('Name the course'); return false; }
      if(pm.some(v=>!(v>=3&&v<=6))){ toast('Par needs 18 holes of 3–6'); return false; } if(hm.some(v=>!(v>=1&&v<=18))||new Set(hm).size!==18){ toast('Men’s handicap row needs 1–18, each once'); return false; }
      const W=pw.every(v=>v==null)?pm:pw, HW=hw.every(v=>v==null)?hm:hw; if(W.some(v=>!(v>=3&&v<=6))||HW.some(v=>!(v>=1&&v<=18))){ toast('Women’s rows: par 3–6, handicap 1–18, or blank'); return false; }
      const tees=[...document.querySelectorAll('[data-tee]')].map(el=>{ const i=el.dataset.tee, num=id=>{ const v=fv(id); return v===''?null:+v; }; const y=fv('ctY'+i).trim().split(/[\s,;]+/).filter(Boolean).map(Number);
        const t={name:fv('ctN'+i).trim(),rating:{M:{},W:{}},yards:y.length===18&&y.every(v=>v>0)?y:null}; const mc=num('ctMC'+i),ms=num('ctMS'+i),wc=num('ctWC'+i),ws=num('ctWS'+i); if(mc!=null) t.rating.M.cr=mc; if(ms!=null) t.rating.M.slope=ms; if(wc!=null) t.rating.W.cr=wc; if(ws!=null) t.rating.W.slope=ws; return t; }).filter(t=>t.name);
      if(!tees.length){ toast('Add at least one tee'); return false; } const bad=tees.find(t=>['M','W'].some(s=>(t.rating[s].slope!=null&&(t.rating[s].slope<55||t.rating[s].slope>155))||(t.rating[s].cr!=null&&(t.rating[s].cr<50||t.rating[s].cr>85)))); if(bad){ toast(bad.name+': slope is 55–155, rating 50–85'); return false; }
      const out=Object.assign({},c,{name,club:fv('cClub').trim(),city:fv('cCity').trim(),state:fv('cState').trim().toUpperCase(),par:{M:pm,W:W},hcp:{M:hm,W:HW},tees,holes:18}); delete out.placeholder;
      if(opt.idField&&!course){ const id=slugify(fv('cId')||[out.state,out.city,out.club,out.name].filter(Boolean).join(' ')).slice(0,80); if(!id){ toast('Give it an id'); return false; } out.id=id; }
      if(!out.id) out.id=slugify([out.club,out.name].filter(Boolean).join(' '))||uid();
      return opt.onSave?opt.onSave(out):undefined; },
    del:opt.onDelete});
}
/* the hub saves a club's own course to the courses table (the whole club sees it) when it can, else into this document */
async function saveClubCourse(out,existing){ const row={id:out.id,tenant:TENANT,name:out.name,club:out.club||'',city:out.city||'',state:out.state||'',holes:18,data:{par:out.par,hcp:out.hcp,tees:out.tees},source:'club',verified:false,status:'live',updated_at:new Date().toISOString(),updated_by:(ACCESS&&ACCESS.email)||''};
  if(CLOUD&&sessionOK&&!KEYMODE&&TENANCY&&typeof iAmStaff==='function'&&iAmStaff()){ const r=await sb.from('courses').upsert(row); if(r.error){ toast('Kept in this hub only — '+r.error.message); } else { row.country=row.country||'US'; libCache([row]); libForget(null); } }
  const g=golfData(); const i=g.courses.findIndex(x=>x.id===out.id); const doc=Object.assign({},out,{lib:TENANCY?out.id:undefined}); if(i>=0) Object.assign(g.courses[i],doc); else { g.courses=g.courses.filter(x=>!x.placeholder); g.courses.push(doc); }
  golfData().events.forEach(e=>{ if(e.groups.some(gr=>gr.course===out.id)) publishEvent(e); }); view.gcourse=out.id; }

/* formats + allowances per event (USGA defaults; an older single allowance carries over to its format) */
function migrateAllow(e){ if(!e.allow){ e.allow={}; if(e.allowance!=null&&e.allowance!==100&&(e.format==='stroke'||e.format==='bestball')) e.allow[e.format]=+e.allowance; }
  for(const k of Object.keys(e.allow)){ const d=USGA_ALLOW[k]; if(d!=null&&JSON.stringify(d)===JSON.stringify(e.allow[k])) delete e.allow[k]; }   // older events saved every default
  if(!e.front) e.front='scramble'; if(!e.back) e.back='shamble'; if(!e.teamSize) e.teamSize=isTeamEvent(e)?Math.max(2,...e.groups.map(g=>Math.max(0,...groupTeams(g).map(t=>t.members.length)))):1; if(!e.count) e.count=1; }
const evFormats=ev=>eventFormats(ev);
const evTeam=ev=>isTeamEvent(ev)||(ev.format==='match'&&teamSizeOf(ev)>=2);
const evPlayerFmt=ev=>playerFormatOf(ev);
const evSummary=ev=>formatSummary(ev);
const evOneBall=ev=>evFormats(ev).some(f=>FORMATS[f]&&FORMATS[f].entry==='team');   // scramble / foursomes / greensome: one score per team
const GEV=()=>golfData().events.find(e=>e.id===view.geid);
const FORMAT_GROUPS=[['Individual',['stroke','stableford','modstable','quota','parbogey','match']],['Team — everyone plays their own ball',['bestball','aggregate','shamble','teamstable']],['Team — one ball',['scramble','foursomes','greensome']],['Mixed',['split']]];
/* the game picker: the club's enabled catalog (main games only), grouped; value = catalog id */
function gameOptions(selectedId){ const gs=enabledGames().filter(g=>!g.side&&!g.tool); { const cur=catalogById(selectedId); if(cur&&cur.legacy&&!gs.includes(cur)) gs.push(cur); }   /* a game stored with a retired entry keeps showing it */ const groups=[...new Set(gs.map(g=>g.group))];
  return groups.map(gr=>`<optgroup label="${esc(gr)}">${gs.filter(g=>g.group===gr).map(g=>`<option value="${g.id}"${g.id===selectedId?' selected':''}>${esc(g.name)}</option>`).join('')}</optgroup>`).join(''); }
/* an event's format fields from a catalog entry + the editor's team size / balls that count */
/* the "no pops on par 3s" switch, the same wording in every editor (event, tournament round, game) */
const noPar3Box=(id,on)=>`<label class="check" style="margin-top:2px"><input type="checkbox" id="${id}"${on?' checked':''}>No pops on par 3s — a stroke that falls on a par 3 is lost, the other holes are unchanged</label>`;
/* Points per score for Stableford / modified Stableford / quota — the same small table in the event editor, the round
   editor and a game competition. pointsEditor(id,fmt,table) draws it; readPoints(root,id,fmt) reads it back (null when it
   is the standard table, so nothing is stored). */
function pointsEditor(id,fmt,table){ const t=Object.assign({},PTS[fmt]||{},table||{});
  return `<div class="fld" data-pts="${id}"><span class="lbl">Points per score${fmt==='quota'?' (gross)':''}</span><div class="ptsgrid">${PTS_ROWS.map(([k,l])=>`<label><small>${l}</small><input class="inp r num" id="${id}_${k}" value="${t[k]??0}" inputmode="numeric" aria-label="${l} points"></label>`).join('')}</div>
    <p class="hint">Standard: ${PTS_ROWS.map(([k,l])=>`${l.toLowerCase().replace(' or worse','+')} ${PTS[fmt][k]}`).join(' · ')}. <a href="#" data-ptsreset="${id}">Reset</a></p></div>`; }
function readPoints(root,id,fmt){ const t={}; let diff=false; for(const [k] of PTS_ROWS){ const el=root.querySelector('#'+id+'_'+k); if(!el) return null; const v=parseFloat(el.value); t[k]=isFinite(v)?v:0; if(t[k]!==+(PTS[fmt]||{})[k]) diff=true; } return diff?t:null; }
function wirePointsReset(root,id,fmt){ const a=root.querySelector(`[data-ptsreset="${id}"]`); if(a) a.onclick=e=>{ e.preventDefault(); for(const [k] of PTS_ROWS){ const el=root.querySelector('#'+id+'_'+k); if(el) el.value=PTS[fmt][k]??0; } root.querySelectorAll(`[data-pts="${id}"] input`).forEach(i=>i.dispatchEvent(new Event('input'))); }; }
/* the nines of a front / back round that count balls (a shamble, best ball…): the round's Balls that count is theirs (the owner, Dec 9, on a
   scramble / shamble round stuck at best 1 of 4: "i need to make sure that i can select how many balls of 4 are in the shamble") */
const splitCounts=(fr,bk)=>[...new Set([fr,bk])].filter(f=>(FORMATS[f]||{}).count);
const cntLabel=(sel,fs)=>{ const l=sel.parentElement.querySelector('.lbl'); if(l) l.textContent=fs.length?`Balls that count — ${fs.map(f=>FORMAT_LABEL[f].toLowerCase()).join(' & ')}`:'Balls that count'; };
/* `variant` = the id of one of the game's variants (the waltz: '123' | '234' | '321' | '432'); none = the first */
const variantOf=(C,variant)=>C.variants?(C.variants.find(v=>v.id===variant)||C.variants[0]):null;
/* the variant select of an editor: hidden unless the game has variants */
const variantOptions=(C,cur)=>(C&&C.variants||[]).map(v=>`<option value="${v.id}"${v.id===cur?' selected':''}>${esc(v.label)} — ${esc(waltzSeqText(v))}${v.id==='321'?' (the reverse waltz)':''}</option>`).join('');
function engineFrom(C,teamSize,count,variant){ const e=C.engine, F=FORMATS[e.format]||FORMATS.stroke; const sizes=C.sizes||null; let ts=sizes?Math.min(Math.max(+teamSize||e.teamSize||sizes[0],sizes[0]),sizes[sizes.length-1]):(e.teamSize||1); if(e.format==='match'&&!e.teamSize&&!sizes) ts=1;
  return {game:C.id,format:e.format,teamSize:ts,count:C.count||e.format==='split'?Math.max(1,Math.min(ts-1,+count||1)):1,countPattern:C.variants?variantOf(C,variant).countPattern:(e.countPattern||''),quotaBase:e.quotaBase||36,cap:e.cap||'',matchScoring:e.matchScoring||'holes',matchForm:e.matchForm||'',matchBy:e.matchBy||'holes',all918:!!e.all918}; }
const EV_GAME_KEYS=['game','format','teamSize','count','countPattern','quotaBase','cap','matchScoring','matchForm','matchBy','noPar3','points','all918'];
const CODE_CHARS='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode(ev){ let c; do{ c=Array.from({length:5},()=>CODE_CHARS[Math.floor(Math.random()*CODE_CHARS.length)]).join(''); }while(ev.groups.some(g=>g.code===c)); return c; }
const slugify=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'event';
function scoringLink(ev){ return SITE_BASE+'score.html?e='+encodeURIComponent(ev.slug); }
function rulesLink(ev){ return ((typeof ownSiteBase==='function'&&ownSiteBase())||SITE_BASE)+'rules.html?e='+encodeURIComponent(ev.slug); }   // the rules & pairings page: public, names only, there whether live scoring is on or off. Its own file (the scoring page under another name) so a link preview reads Rules & pairings; score.html?…&view=rules still opens it
const gamecastLink=ev=>SITE_BASE+'gamecast.html?e='+encodeURIComponent(ev.slug);   // follow along, no group ID
function playerIndex(p){ const own=p.index!=null&&String(p.index).trim()!==''?p.index:null; const m=p.memberId?memberById(p.memberId):null; return parseIndex(own!=null?own:(m?m.hcp:null)); }
/* the index a player plays off in an event: the tournament's partner differential cap (e.g. 10 strokes) pulls the
   higher partner's index down to the lowest partner's index + cap before the course handicap is worked out */
function effIndex(ev,p){ const raw=playerIndex(p); const t=ev&&ev.tournamentId?db.tournaments.find(x=>x.id===ev.tournamentId):null, cap=t?+t.hcpDiff||0:0;
  if(!cap||raw==null||!p.team) return {idx:raw,raw,capped:false,cap};
  const mates=evPlayers(ev).map(x=>x.p).filter(x=>x.team===p.team&&x.id!==p.id).map(playerIndex).filter(v=>v!=null); if(!mates.length) return {idx:raw,raw,capped:false,cap};
  const low=Math.min(raw,...mates), idx=raw>low+cap?Math.round((low+cap)*10)/10:raw; return {idx,raw,capped:idx!==raw,cap}; }
function playerHcp(ev,grp,p){ const c=courseById(grp.course); const e=effIndex(ev,p), idx=e.idx; const ch=c?courseHcp(idx,c,p.tee||ev.defaultTee||'White',p.set||'M'):null;
  return {idx,raw:e.raw,capped:e.capped,cap:e.cap,ch,ph:phFromCH(ev,ch),missing:idx==null?'index':ch==null?'rating':''}; }
/* every player in the event: in a group, or on the roster waiting for one */
function evPlayers(ev){ return ev.groups.flatMap(grp=>grp.players.map(p=>({p,grp}))).concat((ev.pool||[]).map(p=>({p,grp:null}))); }
function courseFor(ev,p,grp){ if(grp) return grp.course; const F=ev.flights||{}; return (F.courseOf&&F.courseOf[p.flight])||(F.courses&&F.courses!=='split'?F.courses:'')||ev.defaultCourse||homeCourseId(); }
const hcpOf=(ev,p,grp)=>playerHcp(ev,{course:courseFor(ev,p,grp)},p);
/* Other competitions on a round — scored from the same cards, added in Event details (`ev.sides`). Each one comes from
   the game catalog: **Skins** between the round's own units (teams in a team format, players otherwise) for one set pot
   split evenly over the skins won, or any catalog game the round's cards can score (an individual stroke-play or
   Stableford competition beside a best ball, another best-ball count…) with its own board. A round with a one-ball nine
   (scramble, alternate shot) has no balls of its own to score another format from, so it takes skins only. Never on a
   small group's game (its pots are the competitions) and never on a match. `ev.skins` is the first cut's shape, read as
   one skins entry until Event details is saved. The phones get `sides` — a pot is never published. */
/* holes scored as one team score whatever their nine's format (Event details → One team score on holes): a team event only */
const evTeamHoles=ev=>evTeam(ev)&&!ev.gameId&&!isMatchEvent(ev)&&Array.isArray(ev.teamHoles)?ev.teamHoles.filter(h=>h>=1&&h<=18):[];
const evOwnBall=ev=>evFormats(ev).every(f=>(FORMATS[f]||FORMATS.stroke).entry==='player')&&!evTeamHoles(ev).length;   // every hole has every player's own score
function sideGames(ev){ const own=evOwnBall(ev), team=evTeam(ev), ts=teamSizeOf(ev), en=enabledGames(), out=[];
  const sk=en.find(C=>C.id==='skins'); if(sk) out.push(sk);
  if(own) en.forEach(C=>{ const e=C.engine||{}, F=FORMATS[e.format]; if(C.tool||C.manual||e.draw||!F||F.entry!=='player'||F.team==='match'||e.format==='match'||e.format==='split') return;
    if(F.team){ if(!team||(C.sizes&&!C.sizes.includes(ts))||(e.teamSize&&e.teamSize!==ts)) return; } out.push(C); });
  return out; }
function evSideList(ev){ if(!ev||ev.gameId||isMatchEvent(ev)) return []; const raw=Array.isArray(ev.sides)?ev.sides:(ev.skins&&ev.skins.on?[Object.assign({id:'skins',kind:'skins'},ev.skins)]:[]), team=evTeam(ev);
  const fits=new Set(sideGames(ev).map(C=>C.id));   // a format added before the round's own game changed no longer shows when the cards cannot score it
  return raw.map(x=>{ const net=x.kind==='skins'?x.net!==false:x.scoring!=='gross';
    if(x.kind!=='skins'&&!fits.has(x.game)) return null;
    if(x.kind==='skins') return {id:x.id,kind:'skins',game:'skins',net,pot:Math.max(0,+x.pot||0),live:x.live!==false,team,name:(team?'Team ':'')+(team?(net?'net':'gross'):(net?'Net':'Gross'))+' skins'};
    const C=catalogById(x.game); if(!C||!C.engine||!C.engine.format) return null; const E=engineFrom(C,teamSizeOf(ev),x.count);
    return Object.assign({id:x.id,kind:'format',live:x.live!==false,net,name:C.name+' · '+(net?'net':'gross')},E,{scoring:net?'net':'gross'}); }).filter(Boolean); }
/* what the phones get: skins as the round's own units, a format with everyone in it and the round's teams */
function evSides(ev,groups){ const L=evSideList(ev); if(!L.length) return []; const ps=(groups||[]).flatMap(g=>g.players||[]);
  return L.map(s=>s.kind==='skins'?{id:s.id,kind:'skins',unit:'round',name:s.name,skins:{net:s.net},live:s.live}
    :Object.assign({id:s.id,kind:'format',name:s.name,live:s.live,players:ps.map(p=>p.id),teams:(FORMATS[s.format]||{}).team?Object.fromEntries(ps.filter(p=>p.team).map(p=>[p.id,p.team])):null},Object.fromEntries(COMP_KEYS.filter(k=>s[k]!==undefined).map(k=>[k,s[k]])))); }
function evSkinsRule(ev,net){ const team=evTeam(ev), fs=evFormats(ev), F=f=>FORMATS[f]||FORMATS.stroke, one=f=>F(f).entry==='team'?'the team’s one ball':F(f).count?`the team’s counting ball${(ev.count||1)>1?'s':''}`:'the team’s score';
  const what=!team?'A skin goes to the player with the outright lowest '+(net?'net ':'')+'score on a hole.'
    :'A skin goes to the team with the outright lowest '+(net?'net ':'')+'team score on a hole — '+(ev.format==='split'?`${one(ev.front)} on the front nine, ${one(ev.back)} on the back`:one(fs[0]))+(teamHolesTxt(Object.assign({},ev,{teamHoles:evTeamHoles(ev)}))?' ('+teamHolesTxt(Object.assign({},ev,{teamHoles:evTeamHoles(ev)}))+')':'')+'.';
  return what+' A tied hole is nobody’s. The pot is split evenly over the skins won.'; }
/* the Competitions block of Event details: the round itself, then what has been added; Add a competition picks from the catalog */
function sidesEditorHTML(ev){ if(!ev||ev.gameId||isMatchEvent(ev)) return '';
  return `<div class="fld" id="geSidesBox"><span class="lbl">Other competitions on this round</span><div class="mini" id="geSides"></div>
    <select class="inp" id="geSideAdd" style="margin-top:8px" aria-label="Add a competition"></select><p class="hint" id="geSideHint"></p></div>`; }
function wireSidesEditor(r,ev){ const box=r.querySelector('#geSidesBox'); if(!box) return; const games=sideGames(ev), own=evOwnBall(ev), ts=teamSizeOf(ev);
  const D=(Array.isArray(ev.sides)?ev.sides:(ev.skins&&ev.skins.on?[Object.assign({id:'skins',kind:'skins'},ev.skins)]:[])).map(x=>Object.assign({},x)); r._sides=D;
  const read=()=>{ D.forEach(x=>{ const q=k=>box.querySelector(`[data-sd="${x.id}|${k}"]`); const sc=q('sc'), pot=q('pot'), cnt=q('cnt'), lv=q('live'); if(sc){ if(x.kind==='skins') x.net=sc.value!=='gross'; else x.scoring=sc.value; } if(pot) x.pot=Math.max(0,n0(pot.value)); if(cnt) x.count=+cnt.value||1; if(lv) x.live=lv.checked; }); };
  const draw=()=>{ box.querySelector('#geSides').innerHTML=D.length?D.map(x=>{ const C=catalogById(x.kind==='skins'?'skins':x.game)||{name:'Competition'}, net=x.kind==='skins'?x.net!==false:x.scoring!=='gross';
      return `<div class="mr" data-sdrow="${esc(x.id)}" style="grid-template-columns:minmax(0,1fr) auto;align-items:start;gap:8px 12px"><div style="min-width:0"><b>${esc(x.kind==='skins'?(evTeam(ev)?'Team skins':'Skins'):C.name)}</b>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px"><select class="inp" style="width:auto;height:34px" data-sd="${esc(x.id)}|sc" aria-label="Scored"><option value="net"${net?' selected':''}>Net</option><option value="gross"${net?'':' selected'}>Gross</option></select>
          ${x.kind==='skins'?`<span class="muted">Pot $</span><input class="inp r num" style="width:96px;height:34px" data-sd="${esc(x.id)}|pot" value="${x.pot||''}" inputmode="decimal" placeholder="0" aria-label="Pot">`:''}
          ${x.kind!=='skins'&&C.count&&ts>=2?`<select class="inp" style="width:auto;height:34px" data-sd="${esc(x.id)}|cnt" aria-label="Balls that count">${Array.from({length:Math.max(1,ts-1)},(_,i)=>`<option value="${i+1}"${(+x.count||1)===i+1?' selected':''}>Best ${i+1} of ${ts}</option>`).join('')}</select>`:''}
          <label class="check" style="margin:0"><input type="checkbox" data-sd="${esc(x.id)}|live"${x.live===false?'':' checked'}><span>On the live leaderboard</span></label></div>
        <small class="muted" style="display:block;margin-top:6px">${esc(x.kind==='skins'?evSkinsRule(ev,net)+' The dollar amounts show in the hub only.':(C.desc||'')+' Everyone in the round is in'+((FORMATS[(C.engine||{}).format]||{}).team?', on the round’s teams.':'.'))}</small></div>
        <button class="ib" type="button" data-sdx="${esc(x.id)}" aria-label="Remove this competition">${I.x}</button></div>`; }).join(''):'<div class="mr"><span class="muted">None — the round’s own game is the only competition.</span></div>';
    const sel=box.querySelector('#geSideAdd'), groups=[...new Set(games.map(g=>g.group))];
    sel.innerHTML='<option value="">+ Add a competition…</option>'+groups.map(gr=>`<optgroup label="${esc(gr)}">${games.filter(g=>g.group===gr).map(g=>`<option value="${g.id}">${esc(g.name)}</option>`).join('')}</optgroup>`).join('');
    box.querySelector('#geSideHint').textContent=own?'Scored from the same cards as the round. Each one gets its own board beside the leaderboard.':'This round has holes with one score per team, so there are no balls of their own to score another format from on those holes — skins on the team’s score is the one that fits.';
    box.querySelectorAll('[data-sdx]').forEach(b=>b.onclick=()=>{ read(); const i=D.findIndex(x=>x.id===b.dataset.sdx); if(i>=0) D.splice(i,1); draw(); });
    sel.onchange=()=>{ const id=sel.value; if(!id) return; read(); D.push(id==='skins'?{id:uid(),kind:'skins',net:true,pot:0,live:true}:{id:uid(),kind:'format',game:id,scoring:'net',count:1,live:true}); draw(); const row=box.querySelector('[data-sdrow]:last-child input, [data-sdrow]:last-child select'); if(row) row.focus(); }; };
  r._sidesRead=read; draw(); }
/* a skins competition's card under the hub's leaderboard: every skin by hole, what each is worth, and the money by team */
function skinsCardHTML(ev,pub,k){ const R=unitSkins(pub,scoresFor(ev),{net:k.net}), M=skinsPurse(k.pot,R.wins), won=R.wins.filter(w=>w.status==='won');
  const cols='grid-template-columns:56px minmax(0,1fr) 110px 110px 90px', who=w=>w.label?`<b class="trunc">${esc(w.label)}</b><small class="trunc">${esc(w.name)}</small>`:`<b class="trunc">${esc(w.name)}</b>`;
  const by=Object.entries(R.per).map(([key,n])=>({key,n,w:R.wins.find(x=>x.pid===key),amt:M.units[key]||0})).sort((a,b)=>b.n-a.n||String(a.w.label||a.w.name).localeCompare(String(b.w.label||b.w.name),undefined,{numeric:true}));
  const wait=R.waitingOn?`hole ${R.waitingOn.hole} waits on ${R.waitingOn.names.length<=3?R.waitingOn.names.join(', '):R.waitingOn.names.length+(k.team?' teams':' players')}`:'';
  return `<div class="card" data-side="${esc(k.id)}" data-sidekind="skins" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">${esc(k.name)}</h2><p class="muted" style="margin:4px 0 0;font-size:13px">${k.pot?`${fmt2(k.pot)} pot · `:''}${won.length} skin${won.length===1?'':'s'} won${k.pot&&won.length?` · ${fmt2(M.each)} each`:''}${R.leading?` · ${R.leading} leading`:''}${R.ties.length?` · ${R.ties.length} hole${R.ties.length===1?'':'s'} tied`:''}${ev.status==='final'?' · final':''}${k.live?'':' · not on the live leaderboard'}</p></div></div>
    ${R.wins.length?`<div class="t"><div class="tr th" style="${cols}"><span>Hole</span><span>${k.team?'Team':'Player'}</span><span class="r">Score</span><span class="r">Skin</span><span class="r">Worth</span></div>
      ${R.wins.map(w=>`<div class="tr num${w.groupId?' click':''}" data-skg="${esc(w.groupId)}" data-skp="${esc(w.members[0]||'')}" style="${cols}"><b>${w.hole}</b><div class="cell2">${who(w)}</div><span class="r">${w.score}${k.net&&w.net!==w.score?` <small class="muted">(net ${w.net})</small>`:''}</span><span class="r">${w.status==='won'?'<span class="chip ok">Won</span>':`<span class="chip" title="${w.open} still to play this hole">Leading · ${w.open} to play</span>`}</span><b class="r">${w.status==='won'&&k.pot?fmt2(M.by[w.hole]):'<span class="muted">—</span>'}</b></div>`).join('')}</div>`
      :`<div class="empty"><b>No skins yet</b><span>${esc(evSkinsRule(ev,k.net))}</span></div>`}
    ${by.length?`<div class="t" style="border-top:1px solid var(--line)"><div class="tr th" style="grid-template-columns:minmax(0,1fr) 90px 110px"><span>${k.team?'By team':'By player'}</span><span class="r">Skins</span><span class="r">Pays</span></div>
      ${by.map(x=>`<div class="tr num" data-skpay="${esc(x.key)}" style="grid-template-columns:minmax(0,1fr) 90px 110px"><div class="cell2">${who(x.w)}</div><span class="r">${x.n}</span><b class="r">${k.pot?fmt2(x.amt):'—'}</b></div>`).join('')}</div>`:''}
    <p class="muted" data-skfoot style="margin:0;padding:10px 16px 14px;font-size:12.5px">${esc(evSkinsRule(ev,k.net))}${wait?' · '+esc(wait):''}${R.notStarted.length?` · ${R.notStarted.length} not started`:''}${ev.status!=='final'&&won.length?' · the amounts move until the round is final':''}${ev.tournamentId&&by.length?' · <a href="#" data-skpage>Who is paid what — the skins payout page</a>':''}</p></div>`; }
/* another format on the same cards: its own standings, the event cut down to it exactly as the phones do (compPub) */
function sideBoardHTML(ev,pub,k){ const side=(pub.sides||[]).find(x=>x.id===k.id); if(!side) return ''; const cp=compPub(pub,side), unit=unitOf(cp), net=k.net, lb=eventBoard(cp,scoresFor(ev),{sort:net?'net':'gross',view:'teams'});
  const val=r=>!r.n?'—':unit==='points'?ptsTxt(r):unit==='holes'?(r.holesUp>0?'+':'')+r.holesUp:toParTxt(net&&r.netToPar!=null?r.netToPar:r.toPar), cols='grid-template-columns:44px minmax(0,1fr) 56px 80px';
  return `<div class="card" data-side="${esc(k.id)}" data-sidekind="format" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">${esc(k.name)}</h2><p class="muted" style="margin:4px 0 0;font-size:13px">${esc(formatSummary(cp))} · scored from the same cards${k.live?'':' · not on the live leaderboard'}</p></div></div>
    ${lb.length?`<div class="t"><div class="tr th" style="${cols}"><span>Pos</span><span>${isTeamEvent(cp)?'Team':'Player'}</span><span class="r">Thru</span><span class="r">${unit==='points'?'Points':unit==='holes'?'Holes':net?'Net':'To par'}</span></div>
      ${lb.map(r=>`<div class="tr num${r.groupId?' click':''}" data-skg="${esc(r.groupId||'')}" data-skp="${esc(r.team?(r.members||[])[0]:r.id)}" style="${cols}"><b>${r.posTxt}</b><div class="cell2"><b class="trunc">${esc(r.name)}</b></div><span class="r">${r.n?r.thru:'—'}</span><b class="r" style="font-size:15px">${val(r)}</b></div>`).join('')}</div>`
      :'<div class="empty"><b>No scores yet</b></div>'}</div>`; }
function sidesBoardHTML(ev,pub){ const L=evSideList(ev); if(!L.length) return ''; return L.map(k=>k.kind==='skins'?skinsCardHTML(ev,pub,k):sideBoardHTML(ev,pub,k)).join('')+`<p class="muted" style="margin:-6px 2px 0;font-size:12.5px">Competitions are added and changed in <a href="#" id="sdEdit">Details</a>.</p>`; }
/* a skins pot paid out: every unit's skins money and each player's share of it, to the cent (the odd cents to the first names on the team).
   settled = nothing on any hole can still change: the round is final, or every unit has played all eighteen. Paid marks live on the event (never published). */
const SKIN_PAY=['Cash','Shop credit','Club account','Check','Zelle'];
function skinsPayout(ev,k,pub){ pub=pub||publicEvent(ev); const R=unitSkins(pub,scoresFor(ev),{net:k.net}), M=skinsPurse(k.pot,R.wins), won=R.wins.filter(w=>w.status==='won');
  const nm={}; (pub.groups||[]).forEach(g=>g.players.forEach(p=>{ nm[p.id]=p.name; }));
  const marks=((ev.sidePaid||{})[k.id])||{}, final=ev.status==='final', settled=final||(R.units>0&&R.started===R.units&&!R.leading&&!R.waitingOn&&!R.incomplete);
  const units=Object.keys(R.per).map(key=>{ const ws=won.filter(w=>w.pid===key), w0=ws[0], amt=M.units[key]||0, ids=w0.members.slice(), c=Math.round(amt*100), base=Math.floor(c/Math.max(1,ids.length)); let rem=c-base*ids.length;
    const players=ids.map(id=>{ const a=(base+(rem>0?1:0))/100; if(rem>0) rem--; const pd=marks[id]||null; return {id,name:nm[id]||'',amt:a,paid:pd,stale:!!(pd&&k.pot&&Math.round((+pd.amt||0)*100)!==Math.round(a*100))}; });
    return {key,label:w0.label||'',name:w0.name,team:ids.length>1,holes:ws.map(w=>w.hole),n:ws.length,amt,groupId:w0.groupId,players}; })
    .sort((a,b)=>b.n-a.n||String(a.label||a.name).localeCompare(String(b.label||b.name),undefined,{numeric:true}));
  const ps=units.flatMap(u=>u.players), paid=ps.filter(p=>p.paid);
  return {R,M,won,units,final,settled,pot:k.pot,each:M.each,total:Math.round(units.reduce((a,u)=>a+u.amt,0)*100)/100,players:ps.length,paidN:paid.length,paidAmt:Math.round(paid.reduce((a,p)=>a+p.amt,0)*100)/100,stale:ps.filter(p=>p.stale).length}; }
function setSkinPaid(ev,k,ids,method){ const P=skinsPayout(ev,k), by=new Map(P.units.flatMap(u=>u.players).map(p=>[p.id,p])); ev.sidePaid=Object.assign({},ev.sidePaid||{}); const o=ev.sidePaid[k.id]=Object.assign({},ev.sidePaid[k.id]||{});
  ids.forEach(id=>{ const p=by.get(id); if(method&&p) o[id]={method,amt:p.amt,at:new Date().toISOString()}; else delete o[id]; }); persist(); }
function wireSidesBoard(el,ev){ const e=el.querySelector('#sdEdit'); if(e) e.onclick=x=>{ x.preventDefault(); editEvent(ev); }; el.querySelectorAll('[data-skpage]').forEach(l=>l.onclick=x=>{ x.preventDefault(); go('tournament',{tid:ev.tournamentId,ttab:'skins'}); }); el.querySelectorAll('[data-skg]').forEach(r=>{ if(r.dataset.skg) r.onclick=()=>viewCard(ev,ev.groups.find(g=>g.id===r.dataset.skg),r.dataset.skp); }); }
function publicEvent(ev){
  const courses={}; const tt=db.tournaments.find(x=>x.id===ev.tournamentId); const ftm=new Map(tt?tt.field.map(p=>[p.memberId,'T'+(p.team||0)]):[]);
  for(const g of ev.groups){ if(!courses[g.course]){ const c=courseById(g.course); if(c) courses[g.course]=Object.assign({name:c.name,par:c.par,hcp:c.hcp,tees:Object.fromEntries(c.tees.map(t=>[t.name,t.yards||null]))},c.geo?{geo:c.geo}:{}); } }
  const P=Object.assign({slug:ev.slug,name:ev.name,date:ev.date,status:ev.status,club:(CLUB&&CLUB.name)||CLUB_META.name,org:ORG_ID,courses,
    groups:ev.groups.map(g=>({id:g.id,label:g.label||'',course:g.course,startHole:+g.startHole||1,teeTime:g.teeTime||'',players:g.players.map(p=>{ const h=playerHcp(ev,g,p); return {id:p.id,name:p.name,tee:p.tee||ev.defaultTee||'White',set:p.set||'M',ch:h.ch,ph:h.ph,flight:ev.flights&&(ev.flights.names||[]).length>1?p.flight||'':'',team:evTeam(ev)?(p.team||ftm.get(p.memberId)||''):''}; })})),
    format:ev.format||'stroke',front:ev.front,back:ev.back,teamSize:ev.teamSize||(isTeamEvent(ev)||ev.format==='match'&&ev.teamSize>=2?2:1),count:ev.count||1,countPattern:ev.countPattern||'',quotaBase:ev.quotaBase||36,cap:ev.cap||'',matchScoring:ev.matchScoring||'holes',matchForm:ev.matchForm||'',matchBy:ev.matchBy||'holes',all918:!!ev.all918,noPar3:!!ev.noPar3,points:ev.points||{},game:ev.game||'',allow:Object.assign({},ev.allow||{}),scoring:ev.scoring||'gross',teamHoles:evTeamHoles(ev),flights:ev.flights&&(ev.flights.names||[]).length>1?ev.flights.names:[],
    comps:ev.gameId&&typeof gameComps==='function'?gameComps(ev):[],game:ev.gameId&&typeof gameInfo==='function'?gameInfo(ev):null},
    tt&&tt.teeMix&&tt.teeMix.track&&Array.isArray(tt.teeMix.tees)&&tt.teeMix.tees.length?{teeMix:{per:tt.teeMix.per==='round'?'round':'nine',tees:tt.teeMix.tees.map(x=>({name:x.name,n:+x.n||0})),track:true}}:{},   // the tee box challenge, only when the scoring page tracks it (tee-box-setup.sql)
    tt&&typeof tourneySheet==='function'?(s=>s?{sheet:s}:{})(tourneySheet(tt,ev)):{});   // the rules and the pairings in words, for the page a link in BAND opens (score.html?view=rules)
  P.sides=evSides(ev,P.groups); return P;   // other competitions on the round (Event details): skins, another format on the same cards
}

/* ---------- publishing + scores ---------- */
const golfScores={}; let golfSub=null;
async function publishEvent(ev,retry){
  if(!CLOUD||!sessionOK) return; let sig=''; try{ sig=JSON.stringify(publicEvent(ev)); }catch(_){}
  const codes=Object.fromEntries(ev.groups.map(g=>[String(g.code).toUpperCase(),g.id]));
  const {error}=KEYMODE?await keyRPC('hub_key_golf_event',{p_id:ev.id,p_slug:ev.slug.toLowerCase(),p_public:publicEvent(ev),p_codes:codes})
    :await sb.from('golf_events').upsert(trow({id:ev.id,slug:ev.slug.toLowerCase(),public:publicEvent(ev),codes,updated_at:new Date().toISOString()}));
  if(!error){ PUB_SIG[ev.id]=sig; return true; }   // the signature is only remembered once the copy is on the server, so a failed publish is retried on the next render
  /* the link is held by another row. A game deleted while its row delete did not land (offline, a closed tab) leaves an ORPHAN
     holding the slug; the next game of the day takes the same slug and every publish then fails silently while the phones keep
     reading the orphan's old group IDs ("That group ID isn't in this event" — the Shitbirds, Nov 25, 2026). An orphan is a row of
     this organization whose id no open document knows: take it out and publish again, once. */
  if(/duplicate|unique/i.test(error.message)&&!retry&&!KEYMODE){
    try{ const {data:row}=await tq(sb.from('golf_events').select('id, public').eq('slug',ev.slug.toLowerCase())).maybeSingle();
      const known=new Set(orgDocs().flatMap(o=>(((o.db||{}).golf||{}).events||[]).map(e=>e.id)).concat((golfData().events||[]).map(e=>e.id)));
      if(row&&row.id!==ev.id&&!known.has(row.id)&&(!row.public||!row.public.org||row.public.org===ORG_ID)){ await deleteEventRow(row.id); return publishEvent(ev,true); }
    }catch(_){}
  }
  toast(/duplicate|unique/i.test(error.message)?'That link is already used by another event — pick a different one':/relation|does not exist/i.test(error.message)?'Run golf-setup.sql in Supabase to turn on live scoring':'Couldn’t publish the event: '+error.message);
  return false;
}
function golfSave(ev){ persist(); publishEvent(ev); }
/* The published copy carries derived data (handicaps, competitions, the format fields), so a change in how those are
   computed — a new build, a corrected index, a rule — must reach the phones without anyone pressing Save: every render
   of an event's page republishes when the public shape differs from what this session last sent. */
const PUB_SIG={};
function publishIfChanged(ev){ if(!CLOUD||!sessionOK||!ev) return; let sig; try{ sig=JSON.stringify(publicEvent(ev)); }catch(_){ return; }
  if(PUB_SIG[ev.id]===sig) return; PUB_SIG[ev.id]=sig; publishEvent(ev); }
/* A player who is deleted leaves the leaderboard and live scoring with them: their scores go too (board session: one
   delete; admin link: hub_key_score per hole; local mode: the local map). The caller republishes with golfSave. */
function dropPlayerScores(ev,pid){ if(!ev||!pid) return;
  if(CLOUD&&sessionOK){ const m=golfScores[ev.id]; const holes=m?Object.keys(m[pid]||{}).map(Number):Array.from({length:18},(_,i)=>i+1); if(m) delete m[pid];
    if(KEYMODE) holes.forEach(h=>keyRPC('hub_key_score',{p_event:ev.id,p_player:pid,p_hole:h,p_strokes:null}).then(()=>{},()=>{}));
    else sb.from('golf_scores').delete().eq('event_id',ev.id).eq('player_id',pid).then(r=>{ if(r&&r.error) toast('Couldn’t clear their scores: '+r.error.message); },()=>{});
  } else { const L=golfData().localScores; if(L[ev.id]) delete L[ev.id][pid]; } }
function removeEventPlayer(ev,pid){ let found=false;
  ev.groups.forEach(grp=>{ const n=grp.players.length; grp.players=grp.players.filter(x=>x.id!==pid); found=found||grp.players.length<n; });
  const n=(ev.pool||[]).length; ev.pool=(ev.pool||[]).filter(x=>x.id!==pid); found=found||ev.pool.length<n;
  if(found) dropPlayerScores(ev,pid); return found; }
function deleteEventRow(id){ return KEYMODE?keyRPC('hub_key_golf_delete',{p_id:id}):sb.from('golf_events').delete().eq('id',id); }
function scoresFor(ev){ return CLOUD&&sessionOK?(golfScores[ev.id]||{}):(golfData().localScores[ev.id]||{}); }
const SCORE_PAGES=['golf','dash','game','games','tournament','tournaments'];   // the pages that show live scores
const scoresShown=()=>SCORE_PAGES.includes(view.page)&&!drawerOpen()&&!(document.activeElement&&(/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)||document.activeElement.isContentEditable));
/* fetch an event's scores; answers true when they differ from what the hub holds */
async function fetchScores(ev){
  const {data,error}=await selectAll(sb.from('golf_scores').select('player_id,hole,strokes').eq('event_id',ev.id));
  if(error) return false;
  const m={}; for(const r of data||[]) (m[r.player_id]=m[r.player_id]||{})[r.hole]=r.strokes;
  const changed=JSON.stringify(m)!==JSON.stringify(golfScores[ev.id]||null); golfScores[ev.id]=m; const tch=await fetchTees(ev); return changed||tch;
}
/* the tee boxes the teams marked on their phones (golf_events.tee_picks, tee-box-setup.sql) — read with the scores, shown on the hub's scorecard */
const golfTees={};
const teeTrackEv=ev=>{ const t=evTourney(ev); return !!(t&&teeMixOf(t)&&t.teeMix.track); };
async function fetchTees(ev){ if(!teeTrackEv(ev)) return false; let m=null;
  try{ if(KEYMODE){ const r=await sb.rpc('golf_event',Object.assign({p_slug:ev.slug.toLowerCase()},typeof TENANT!=='undefined'&&TENANT?{p_tenant:TENANT}:{})); m=r&&r.data&&r.data.teePicks; }
    else { const r=await sb.from('golf_events').select('tee_picks').eq('id',ev.id).maybeSingle(); m=r&&r.data&&r.data.tee_picks; } }catch(_){}
  if(!m||typeof m!=='object') return false; const ch=JSON.stringify(m)!==JSON.stringify(golfTees[ev.id]||null); golfTees[ev.id]=m; return ch; }
function clearTees(ev){ delete golfTees[ev.id]; if(!CLOUD||!sessionOK||KEYMODE) return; sb.from('golf_events').update({tee_picks:{}}).eq('id',ev.id).then(()=>{},()=>{}); }
async function loadScores(ev){
  if(!CLOUD||!sessionOK) return;
  await fetchScores(ev);
  if(!golfSub){ golfSub=sb.channel('golf-scores').on('postgres_changes',{event:'*',schema:'public',table:'golf_scores'},p=>{
      const r=p.new&&p.new.event_id?p.new:p.old; if(!r||!golfScores[r.event_id]) return;
      const m2=golfScores[r.event_id]; if(p.eventType==='DELETE'){ if(m2[r.player_id]) delete m2[r.player_id][r.hole]; } else (m2[r.player_id]=m2[r.player_id]||{})[r.hole]=r.strokes;
      if(scoresShown()) render(); }).subscribe();
    startScorePoll(); }
  if(!drawerOpen()) render();
}
/* realtime is a push that can be missed — a phone or laptop that slept, an admin link's anonymous channel, a dropped socket —
   so the hub also re-reads the live events' scores every 20 s while it is on screen and whenever it comes back into view
   (the Shitbirds, Dec 5, 2026: the game page sat on the scores it loaded first, with no way to catch up but a reload) */
let scorePollOn=false, scorePolling=false;
function startScorePoll(){
  if(scorePollOn) return; scorePollOn=true;
  const tick=async()=>{ if(document.visibilityState!=='visible'||scorePolling||!CLOUD||!sessionOK) return; scorePolling=true;
    try{ let changed=false; for(const ev of liveEvents()){ if(!golfScores[ev.id]) continue; if(await fetchScores(ev)) changed=true; } if(changed&&scoresShown()) render(); }
    catch(_){} finally{ scorePolling=false; } };
  setInterval(tick,20000); document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') tick(); });
}
async function setScore(ev,pid,hole,strokes){
  if(CLOUD&&sessionOK){
    const q=KEYMODE?keyRPC('hub_key_score',{p_event:ev.id,p_player:pid,p_hole:hole,p_strokes:strokes||null})
      :strokes?sb.from('golf_scores').upsert(trow({event_id:ev.id,player_id:pid,hole,strokes,updated_at:new Date().toISOString()})):sb.from('golf_scores').delete().eq('event_id',ev.id).eq('player_id',pid).eq('hole',hole);
    const {error}=await q; if(error){ toast('Couldn’t save score: '+error.message); return false; }
    const m=(golfScores[ev.id]=golfScores[ev.id]||{}); m[pid]=m[pid]||{}; if(strokes) m[pid][hole]=strokes; else delete m[pid][hole]; return true;
  }
  const L=golfData().localScores, m=(L[ev.id]=L[ev.id]||{}); m[pid]=m[pid]||{}; if(strokes) m[pid][hole]=strokes; else delete m[pid][hole]; persist(); return true;
}
/* open events on the day (yesterday → tomorrow, or undated): what the nav and dashboards call live */
const isLiveNow=e=>{ if(e.status!=='live') return false; if(!e.date) return true; const d=parseD(e.date); if(!d) return true; const now=new Date(); now.setHours(0,0,0,0); const diff=Math.round((d-now)/864e5); return diff>=-1&&diff<=1; };
const liveEvents=()=>golfData().events.filter(isLiveNow);

/* ---------- page ---------- */
function vGolf(m){
  golfData();
  if(view.geid&&GEV()) return vGolfEvent(m,GEV());
  view.geid=null;
  m.innerHTML=head('Golf','Live scoring and leaderboards on '+(golfData().courses.filter(c=>!c.placeholder).map(c=>c.name).slice(0,3).join(', ')||'your courses')+'.',btn('New scoring event','gNew','pri',I.plus))+
    `<div class="tabs">${[['events','Scoring events']].concat(hasModule('courses')?[['courses','Courses']]:[]).map(([k,l])=>`<button class="tab${view.gtab===k?' on':''}" data-gt="${k}">${l}</button>`).join('')}</div><div id="gbody" style="display:flex;flex-direction:column;gap:20px"></div>`;
  m.querySelectorAll('[data-gt]').forEach(b=>b.onclick=()=>{ view.gtab=b.dataset.gt; render(); });
  $('gNew').onclick=()=>editEvent(null);
  (view.gtab==='courses'&&hasModule('courses')?gCourses:gEvents)($('gbody'));
}
function evStatusChip(e){ return e.status==='live'?'<span class="chip ok">● Live</span>':e.status==='final'?'<span class="chip navy">Final</span>':'<span class="chip">Scoring off</span>'; }
/* Live scoring is a switch (the owner, Dec 10, 2026: "the live scoring link does not work unless live scoring is turned on… it should say live scoring is
   not active yet for this event"). An event's status: 'draft' = OFF (the link, the leaderboard screen and GameCast show that one sentence and nothing
   else; golf_join / golf_submit / golf_tee refuse), 'live' = ON, 'final' = closed. A tournament round and a Golf event START OFF; a small group's game
   starts on (it is made on the day it is played). setScoring is the one writer; it answers false when nothing changed. */
const scoringIsOff=ev=>!!ev&&ev.status!=='live'&&ev.status!=='final';
function setScoring(ev,on,o){ o=o||{}; if(!ev) return false;
  if(on){ if(ev.status==='live') return false; if(!ev.groups.length){ toast('Build the groups first — there is nobody to score yet'); return false; }
    const was=ev.status; ev.status='live'; if(ev.gameId&&was==='final'&&typeof wrapReset==='function'){ const g=(db.games||[]).find(x=>x&&x.id===ev.gameId); if(g) wrapReset(g,ev); }
    golfSave(ev); if(!o.quiet) toast(was==='final'?'Scoring is open again':'Live scoring is on — the link works now'); return true; }
  if(scoringIsOff(ev)) return false;
  const n=Object.values(scoresFor(ev)||{}).reduce((a,m)=>a+Object.keys(m||{}).length,0);
  if(!o.sure&&n&&!confirm(`Turn live scoring off for ${ev.name}?\n\nThe ${n} score${n===1?'':'s'} already entered stay${n===1?'s':''} — nobody can see or enter anything until you turn it back on.`)) return false;
  ev.status='draft'; golfSave(ev); if(!o.quiet) toast('Live scoring is off — the link says it is not active yet'); return true; }
const isToday=d=>{ const x=parseD(d); if(!x) return false; const n=new Date(); return x.getFullYear()===n.getFullYear()&&x.getMonth()===n.getMonth()&&x.getDate()===n.getDate(); };
/* rounds being played today whose live scoring is still off: the dashboard and the Rounds tab say so, with the switch */
const offToday=()=>golfData().events.filter(e=>scoringIsOff(e)&&e.groups.length&&isToday(e.date));
function gEvents(el){
  const yr=String(Y()), evs=golfData().events.filter(e=>!e.date||String(e.date).slice(0,4)===yr||isLiveNow(e)).sort((a,b)=>(b.date||'').localeCompare(a.date||''));   // the rail's year, plus anything undated or live right now
  const cols='grid-template-columns:minmax(0,1.6fr) 110px minmax(0,1fr) 110px 100px';
  el.innerHTML=`<div class="card" style="overflow:hidden">${evs.length?`<div class="tw"><div class="t" style="min-width:720px"><div class="tr th" style="${cols}"><span>Event</span><span>Date</span><span>Courses</span><span>Field</span><span>Status</span></div>
    ${evs.map(e=>`<div class="tr click" data-ge="${e.id}" style="${cols}"><div class="cell2"><b class="trunc" style="color:var(--navy)">${esc(e.name)}</b><small class="trunc">${esc(scoringLink(e).replace(/^https?:\/\//,''))}</small></div><span class="num">${e.date?shortDate(e.date):'—'}</span><span class="muted trunc">${[...new Set(e.groups.map(g=>courseById(g.course)?.name.replace(' Course','')))].join(' + ')||'—'}</span><span class="num">${e.groups.length} group${e.groups.length===1?'':'s'} · ${sum(e.groups,g=>g.players.length)}</span><span>${evStatusChip(e)}</span></div>`).join('')}</div></div>`
    :`<div class="empty"><b>No scoring events in ${Y()}</b><span>${golfData().events.length?'Other years have some — the year in the rail moves the whole hub. ':''}Create one, add groups with their own group IDs, then share the link. Players open it on their phones and enter their group ID to keep score.</span><button class="btn pri" id="gNew2">${I.plus}New scoring event</button></div>`}</div>`;
  el.querySelectorAll('[data-ge]').forEach(r=>r.onclick=()=>{ view.geid=r.dataset.ge; view.getab='field'; render(); loadScores(GEV()); });
  const n2=$('gNew2'); if(n2) n2.onclick=()=>editEvent(null);
}
const shortDate=s=>{ const d=parseD(s); return d?MONTHS[d.getMonth()]+' '+d.getDate()+', '+d.getFullYear():s; };

/* Courses: scorecards */
function gCourses(el){
  const g=golfData(), c=g.courses.find(x=>x.id===view.gcourse)||g.courses[0];
  if(!c){ el.innerHTML='<div class="empty"><b>No courses yet</b><span>Add one from the library or set up your own.</span></div>'; return; }
  const nine=(arr,a,b)=>arr.slice(a,b);
  const rowH=(label,vals,cls='',tot=true)=>`<tr class="${cls}"><th scope="row">${label}</th>${nine(vals,0,9).map(v=>`<td>${v}</td>`).join('')}<td class="st">${tot?G_SUM(nine(vals,0,9)):''}</td>${nine(vals,9,18).map(v=>`<td>${v}</td>`).join('')}<td class="st">${tot?G_SUM(nine(vals,9,18)):''}</td><td class="st">${tot?G_SUM(vals):''}</td></tr>`;
  libWarm(g.courses.map(x=>x.lib),()=>{ if(view.page==='golf'&&view.gtab==='courses') render(); });
  const used=g.events.filter(e=>e.groups.some(gr=>gr.course===c.id)).length, own=!!(c.lib&&libCourse(c.lib)&&libCourse(c.lib).tenant), fromLib=!!(c.lib&&libCourse(c.lib)&&!libCourse(c.lib).tenant);
  el.innerHTML=`<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between"><div class="seg">${g.courses.map(x=>`<button class="${x.id===c.id?'on':''}" data-gc="${x.id}">${esc(x.name)}</button>`).join('')}</div>
    <div class="actions"><button class="btn" id="gcAdd">${I.plus}Add from the library</button><button class="btn pri" id="gcNew">${I.plus}New course</button></div></div>
  ${c.placeholder?`<div class="banner">This is a stand-in card until the club picks its course: <b>Add from the library</b>, or <b>New course</b> to type the card in.</div>`:''}
  <div class="card" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">${esc(c.name)}</h2><span class="muted">${c.club&&c.club!==(CLUB&&CLUB.name)?esc(c.club)+' · ':''}Men’s par ${G_SUM(c.par.M)} · women’s par ${G_SUM(c.par.W)} · ${c.tees.map(t=>t.name+' '+(t.yards?G_SUM(t.yards):G_SUM(t.total||[])).toLocaleString()).join(' · ')}${fromLib?' · from the Flagstick library':own?' · this club’s own':''}</span></div>
    <div class="actions">${(!fromLib||!CLOUD)?`<button class="btn sm" id="gcEdit">${I.edit}Edit the card</button>`:''}<button class="btn sm${used?'':' danger'}" id="gcRemove" ${used?'disabled title="Used by '+used+' scoring event'+(used>1?'s':'')+'"':''}>${I.trash}Remove from this hub</button></div></div>
   <div class="tw"><table class="scard num"><thead><tr><th scope="col">Hole</th>${[1,2,3,4,5,6,7,8,9].map(h=>`<th scope="col">${h}</th>`).join('')}<th scope="col" class="st">Out</th>${[10,11,12,13,14,15,16,17,18].map(h=>`<th scope="col">${h}</th>`).join('')}<th scope="col" class="st">In</th><th scope="col" class="st">Tot</th></tr></thead><tbody>
   ${c.tees.map(t=>t.yards?rowH(t.name,t.yards,'tee tee-'+t.name.toLowerCase().replace('/','-')):`<tr class="tee"><th scope="row">${esc(t.name)}</th>${'<td class="muted">·</td>'.repeat(9)}<td class="st">${t.total?t.total[0]:''}</td>${'<td class="muted">·</td>'.repeat(9)}<td class="st">${t.total?t.total[1]:''}</td><td class="st">${t.total?G_SUM(t.total):''}</td></tr>`).join('')}
   ${rowH('Par',c.par.M,'par')}${rowH('Men’s hcp',c.hcp.M,'hcp',false)}${rowH('Women’s par',c.par.W,'par2')}${rowH('Women’s hcp',c.hcp.W,'hcp',false)}
   </tbody></table></div></div>
   <p class="hint">Transcribed from the club’s printed scorecards. Oak White/Red hole yardages aren’t printed, so only its nine totals show.</p>
  <div class="card" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">Course rating &amp; slope</h2><span class="muted">From the club’s printed rating card. Used for course handicaps and flights.</span></div><button class="btn sm pri" id="crSave">Save ratings</button></div>
   <div class="tw"><table class="scard num" style="min-width:560px"><thead><tr><th scope="col">Tee</th><th scope="col">Men · rating</th><th scope="col">Men · slope</th><th scope="col">Women · rating</th><th scope="col">Women · slope</th></tr></thead><tbody>
   ${c.tees.map((t,ti)=>`<tr class="tee tee-${t.name.toLowerCase()}"><th scope="row">${esc(t.name)}</th>${['M','W'].map(s=>`<td><input class="inp r" style="height:34px;width:84px" inputmode="decimal" data-cr="${ti}|${s}|cr" value="${(t.rating&&t.rating[s]&&t.rating[s].cr)||''}" aria-label="${t.name} ${s==='M'?'men':'women'} course rating"></td><td><input class="inp r" style="height:34px;width:70px" inputmode="numeric" data-cr="${ti}|${s}|slope" value="${(t.rating&&t.rating[s]&&t.rating[s].slope)||''}" aria-label="${t.name} ${s==='M'?'men':'women'} slope"></td>`).join('')}</tr>`).join('')}
   </tbody></table></div></div>
`;
  $('crSave').onclick=()=>{ let bad=0; el.querySelectorAll('[data-cr]').forEach(i=>{ const [ti,s,k]=i.dataset.cr.split('|'); const t=c.tees[+ti]; t.rating=t.rating||{}; t.rating[s]=t.rating[s]||{};
      const v=i.value.trim(); if(!v){ delete t.rating[s][k]; return; } const n=parseFloat(v); if(!isFinite(n)||(k==='slope'&&(n<55||n>155))||(k==='cr'&&(n<50||n>85))){ bad++; return; } t.rating[s][k]=n; });
    if(bad){ toast(bad+' value'+(bad>1?'s look':' looks')+' off — slope is 55–155, rating 50–85'); return; }
    persist(); golfData().events.forEach(e=>{ if(e.groups.some(gr=>gr.course===c.id)) publishEvent(e); }); toast('Ratings saved'); render(); };
  el.querySelectorAll('[data-gc]').forEach(b=>b.onclick=()=>{ view.gcourse=b.dataset.gc; render(); });
  $('gcAdd').onclick=()=>{ const seg=el.querySelector('.seg'); coursePickerInline(seg,cc=>{ view.gcourse=cc.id; render(); toast(cc.name+' added — every event here can pick it now'); }); };
  $('gcNew').onclick=()=>courseEditorDrawer(null,{kicker:'Golf · Courses',onSave:out=>saveClubCourse(out).then(()=>{ toast('Course saved'); })});
  const ed=$('gcEdit'); if(ed) ed.onclick=()=>courseEditorDrawer(c,{kicker:'Golf · Courses',onSave:out=>saveClubCourse(out,c).then(()=>{ toast('Course saved'); })});
  $('gcRemove').onclick=()=>{ if(used) return; if(g.courses.length<=1){ toast('Keep at least one course — add another first'); return; } g.courses=g.courses.filter(x=>x!==c); view.gcourse=g.courses[0].id; persist(); render(); toast(c.name+' removed from this hub'); };
}

/* Event editor */
function editEvent(ev){
  const g=golfData(), ts=seasonTournaments(Y());
  openDrawer({kicker:'Golf · Scoring event',title:ev?'Event details':'New scoring event',saveLabel:ev?'Save':'Create event',
    body:field('Name','geN',ev?.name||'',{ph:'e.g. Member-Member · Saturday'})+pair(field('Date','geD',ev?.date||'',{type:'date'}),field('Tees for handicaps','geT',ev?(hcpTeeOf(ev)||ev.defaultTee||'White'):'White',{type:'select',options:teeNamesFor(ev?evCourseIds(ev):[homeCourseId()],ev?(hcpTeeOf(ev)||ev.defaultTee):'White')}))+
      `<div class="fld"><span class="lbl">Game</span><select class="inp" id="geF">${gameOptions(ev?(ev.game||catalogOf(ev).id):'stroke')}</select></div>
       <div id="geTeamRow" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">${field('Team size','geTS',ev?.teamSize||2,{type:'select',options:[2,3,4,5,6].map(n=>[n,n+' players'])})}${field('Balls that count','geCnt',ev?.count||1,{type:'select',options:[1,2,3,4,5].map(n=>[n,'Best '+n])})}</div>
       <div id="geSplit" style="display:${(ev?.format)==='split'?'grid':'none'};grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">${field('Front nine (1–9)','geFr',ev?.front||'scramble',{type:'select',options:TEAM_FORMATS.map(f=>[f,FORMAT_LABEL[f]])})}${field('Back nine (10–18)','geBk',ev?.back||'shamble',{type:'select',options:TEAM_FORMATS.map(f=>[f,FORMAT_LABEL[f]])})}</div>
       <div class="fld" id="geWzBox" hidden><span class="lbl">Balls that count, hole by hole</span><select class="inp" id="geWz" data-cur="${ev&&waltzOf(ev.countPattern)?waltzOf(ev.countPattern).id:''}"></select></div>
       <p class="hint" id="geFmtHint"></p><div id="gePts"></div>`+
      (ev&&!ev.gameId?`<div id="geTHBox">${field('One team score on holes','geTH',holesTxt((ev.teamHoles||[]).slice().sort((a,b)=>a-b)),{ph:'e.g. 1, 18',hint:'Special holes played as one ball — a round robin or alternate-shot hole — whatever the nine’s format: the scoring page takes one score for the team on them, on the team handicap, and the leaderboard, the scorecards and skins count that score. Leave blank for none.'})}</div>`:'')+
      field('Leaderboard ranks by','geSc',ev?.scoring||'gross',{type:'select',options:[['gross','Gross'],['net','Net']]})+noPar3Box('geNP3',ev?.noPar3)+
      `<div class="fld"><div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl">Handicap allowances</span><button class="btn sm" type="button" id="geUsga">Reset to defaults</button></div><div class="mini" id="geAllow"></div><p class="hint">Defaults follow the USGA Rules of Handicapping (Appendix C); where the USGA publishes none (5- and 6-player scrambles, 3-player best ball, shamble, quota) a common club setting is used. See docs/formats.md for every format’s math.</p></div>`+
      sidesEditorHTML(ev)+
      field('Custom link','geS',ev?.slug||'',{ph:'e.g. mm2026-sat',hint:'Players open <b>…/score.html?e=</b><i>this</i>. Letters, numbers and dashes.'})+
      field('Tournament (optional)','geTour',ev?.tournamentId||'',{type:'select',options:[['','— Not linked —']].concat(ts.map(t=>[t.id,t.name+' · '+dateRange(t)])),hint:'Linking lets you build groups straight from that tournament’s field.'}),
    wire:r=>{ const n=r.querySelector('#geN'), s=r.querySelector('#geS'); let touched=!!ev; s.oninput=()=>touched=true; n.oninput=()=>{ if(!touched) s.value=slugify(n.value); };
      const A=clone(ev?.allow||{});   // overrides only; anything not set falls back to the default for its key
      const PT=clone(ev?.points||{}); r._pts=PT;   // point tables that differ from the standard ones, by format
      const cur=()=>{ const C=catalogById(r.querySelector('#geF').value)||catalogById('stroke'), E=engineFrom(C,+r.querySelector('#geTS').value,+r.querySelector('#geCnt').value,r.querySelector('#geWz').value||r.querySelector('#geWz').dataset.cur), fr=r.querySelector('#geFr').value, bk=r.querySelector('#geBk').value; if(E.format==='split'&&!splitCounts(fr,bk).length) E.count=1; return Object.assign(E,{C,front:fr,back:bk,allow:A}); };
      const drawAllow=()=>{ { const C0=catalogById(r.querySelector('#geF').value)||catalogById('stroke'), wz=r.querySelector('#geWz'), was=wz.value||wz.dataset.cur; r.querySelector('#geWzBox').hidden=!C0.variants; wz.innerHTML=variantOptions(C0,was); }
        const P=cur(), C=P.C, F=FORMATS[P.format]||FORMATS.stroke, sizes=C.sizes||null, team=!!sizes||P.format==='split'; const fixed=C.engine.teamSize||F.size;
        r.querySelector('#geTeamRow').style.display=team?'grid':'none'; const tsSel=r.querySelector('#geTS'); tsSel.disabled=!!fixed||(sizes&&sizes.length===1); [...tsSel.options].forEach(o=>{ o.hidden=sizes?!sizes.includes(+o.value):false; }); if(fixed) tsSel.value=fixed; else if(sizes&&!sizes.includes(+tsSel.value)) tsSel.value=sizes[0];
        const ts=fixed||+tsSel.value, sc=P.format==='split'?splitCounts(P.front,P.back):[]; r.querySelector('#geCnt').parentElement.style.display=C.count||sc.length?'':'none'; cntLabel(r.querySelector('#geCnt'),sc);
        [...r.querySelector('#geCnt').options].forEach(o=>{ o.disabled=+o.value>=ts; }); if(+r.querySelector('#geCnt').value>=ts) r.querySelector('#geCnt').value=1;
        const P2=cur(); const rows=[]; const fs=[...new Set(eventFormats(P2))];
        fs.forEach(f=>{ const key=allowKey(P2,f), v=pctFor(P2,key), usga=USGA_ALLOW[key]!=null&&!/^(scramble[56]|bestball[12]of3|shamble|teamstable|quota|match)$/.test(key.replace(/\dof\d$/,'')) , custom=A[key]!=null;
          const label=`${f==='match'?(teamSizeOf(P2)>=2?'Four-ball match play':'Singles match play'):FORMAT_LABEL[f]}${/of/.test(key)?' · '+key.replace(/^\D+/,'best ').replace('of',' of '):f==='scramble'?' · '+teamSizeOf(P2)+' players (low → high)':''} <span class="muted">${custom?'(set for this event)':usga?'(USGA)':'(club default)'}</span>`;
          if(Array.isArray(v)) rows.push(`<div class="mr num" style="grid-template-columns:minmax(0,1fr) auto"><span>${label}</span><span style="display:flex;gap:6px;flex-wrap:wrap">${v.map((x,i)=>`<input class="inp r" style="width:52px;height:32px" data-al="${key}|${i}" value="${x}" inputmode="decimal" aria-label="${key} ${i+1} %">`).join('')}<span class="muted" style="align-self:center">%</span></span></div>`);
          else rows.push(`<div class="mr num" style="grid-template-columns:minmax(0,1fr) auto"><span>${label}</span><span style="display:flex;gap:6px"><input class="inp r" style="width:64px;height:32px" data-al="${key}" value="${v}" inputmode="decimal" aria-label="${key} allowance %"><span class="muted" style="align-self:center">%</span></span></div>`); });
        r.querySelector('#geAllow').innerHTML=rows.join('');
        r.querySelectorAll('[data-al]').forEach(inp=>inp.oninput=()=>{ const [k,i]=inp.dataset.al.split('|'); const v=parseFloat(inp.value); if(!isFinite(v)) return; if(i!=null){ if(!Array.isArray(A[k])) A[k]=clone(pctFor(P2,k)); A[k][+i]=v; } else A[k]=v; });
        r.querySelector('#geSplit').style.display=P.format==='split'?'grid':'none';
        { const th=r.querySelector('#geTHBox'); if(th) th.style.display=team&&eventFormats(P).some(f=>(FORMATS[f]||{}).team===true&&(FORMATS[f]||{}).entry!=='team')?'':'none'; }   // only where a nine has everyone on their own ball
        const hints={scramble:'One team score per hole; the team plays off a handicap built from everyone’s course handicaps.',foursomes:'Partners alternate shots on one ball; team handicap is 50% of the combined course handicaps.',greensome:'Both drive, pick one, then alternate; team handicap 60% of the low course handicap + 40% of the high.',bestball:'Everyone plays their own ball; the best balls that count are added each hole.',shamble:'Team drive, then own ball in; the best balls that count are added each hole.',aggregate:'Every player’s net score counts each hole.',teamstable:'Each player’s Stableford points; the best that count are added each hole.',stableford:'Points per hole: albatross 5, eagle 4, birdie 3, par 2, bogey 1.',modstable:'Points per hole: albatross 8, eagle 5, birdie 2, par 0, bogey −1, double or worse −3.',quota:'Gross points (eagle 8, birdie 4, par 2, bogey 1) against a quota of 36 − playing handicap.',parbogey:'Each hole won, halved or lost against net par.',match:'The two sides in a group play hole by hole; everyone plays off the lowest handicap in the match.',stroke:''};
        r.querySelector('#geFmtHint').textContent=P.format==='split'?(hints[P.front]||'')+' Back: '+(hints[P.back]||''):C.variants?'Team against team. '+waltzText(P.countPattern,P.all918,teamSizeOf(P)):(C.desc||hints[P.format]||'');
        const pe=r.querySelector('#gePts'); if(!POINT_FORMATS.includes(P.format)){ pe.innerHTML=''; delete pe.dataset.f; } else if(pe.dataset.f!==P.format){ pe.dataset.f=P.format; pe.innerHTML=pointsEditor('gePt',P.format,PT[P.format]); pe.querySelectorAll('input').forEach(i=>i.oninput=()=>{ const t=readPoints(pe,'gePt',P.format); if(t) PT[P.format]=t; else delete PT[P.format]; }); wirePointsReset(pe,'gePt',P.format); } };
      ['#geF','#geFr','#geBk','#geTS','#geCnt','#geWz'].forEach(id=>{ r.querySelector(id).onchange=drawAllow; });
      r.querySelector('#geUsga').onclick=()=>{ Object.keys(A).forEach(k=>delete A[k]); drawAllow(); toast('Default allowances restored'); };
      r._allow=A; drawAllow(); if(ev) wireSidesEditor(r,ev); },
    save:()=>{ const name=fv('geN'); if(!name){ toast('Name the event'); return false; }
      const slug=slugify(fv('geS')||name);
      if(g.events.some(e=>e!==ev&&e.slug===slug)){ toast('Another event already uses that link'); return false; }
      const C=catalogById(fv('geF'))||catalogById('stroke'), E=engineFrom(C,+fv('geTS'),+fv('geCnt'),fv('geWz')); if(E.format==='split'&&!splitCounts(fv('geFr'),fv('geBk')).length) E.count=1; if(E.format==='split'&&fv('geFr')===fv('geBk')){ toast('Front and back use the same format — pick it as the game instead'); return false; }
      if(E.format==='split') E.teamSize=+fv('geTS')||2;
      const data=Object.assign({name,date:fv('geD'),defaultTee:fv('geT'),slug,tournamentId:fv('geTour'),front:fv('geFr'),back:fv('geBk'),scoring:fv('geSc'),allow:clone($('dBody')._allow||{})},E,{noPar3:$('geNP3').checked,points:clone($('dBody')._pts||{})});
      const tee0=ev?(hcpTeeOf(ev)||ev.defaultTee||'White'):null;
      if(ev&&$('geTH')){ const th=fv('geTH').trim()?[...new Set(parseHoles(fv('geTH')))].sort((a,b)=>a-b):[];   /* parseHoles reads blank as every hole (the shotgun's default) */ if(th.length||ev.teamHoles) data.teamHoles=th; }
      if(ev&&$('geSidesBox')){ const B=$('dBody'); B._sidesRead(); const L=B._sides.map(x=>x.kind==='skins'?{id:x.id,kind:'skins',net:x.net!==false,pot:Math.max(0,+x.pot||0),live:x.live!==false}:{id:x.id,kind:'format',game:x.game,scoring:x.scoring==='gross'?'gross':'net',count:+x.count||1,live:x.live!==false});
        if(L.length||Array.isArray(ev.sides)||ev.skins){ ev.sides=L; delete ev.skins; } }
      if(ev) Object.assign(ev,data); else { const e=Object.assign({id:uid(),status:'draft',groups:[],pool:[],flights:{count:0,names:[]},createdAt:new Date().toISOString()},data); g.events.push(e); view.geid=e.id; view.getab='field'; ev=e; }
      if(tee0!=null&&data.defaultTee!==tee0) setHcpTee(ev,data.defaultTee);   // the tee is the whole field's, not just the next player's
      { const tt=evTourney(ev), rr=tt&&ev.roundId?(tt.rounds||[]).find(x=>x.id===ev.roundId):null; if(rr&&typeof ROUND_KEYS!=='undefined') ROUND_KEYS.forEach(k=>{ if(ev[k]!==undefined) rr[k]=clone(ev[k]); }); }   // a round edited on its event: the round reads the same (the Rounds tab, the registration page, the rules sheet)
      golfSave(ev); toast('Saved'); return undefined; },
    del:ev?()=>{ const game=ev.gameId&&typeof gamesData==='function'?gamesData().find(x=>x.id===ev.gameId):null, tt=ev.tournamentId?db.tournaments.find(x=>x.id===ev.tournamentId):null, rnd=tt&&ev.roundId?(tt.rounds||[]).find(x=>x.id===ev.roundId):null;
      const what=game?`This is ${game.name||'a game'}’s scoring event — deleting it deletes the game and its money record too.`:rnd?`This is a round of ${tt.name} — deleting it removes that round from the tournament too.`:'Its groups and scores are removed.';
      if(!confirm(`Delete ${ev.name}? ${what}`)) return false;
      if(game) db.games=db.games.filter(x=>x!==game); if(rnd) tt.rounds=tt.rounds.filter(x=>x!==rnd);
      g.events=g.events.filter(x=>x!==ev); view.geid=null; if(CLOUD&&sessionOK) deleteEventRow(ev.id); }:null,delLabel:'Delete event'});
}

/* Event detail */
function vGolfEvent(m,ev){
  if(ev.gameId&&view.getab==='flights') view.getab='groups';   // small-group games never have flights (the owner, Oct 2026)
  if(view.getab==='teams'&&!needsTeams(ev)) view.getab='groups';
  publishIfChanged(ev);
  const pub=publicEvent(ev), lb=leaderboard(pub,scoresFor(ev)), link=scoringLink(ev);
  const t=db.tournaments.find(x=>x.id===ev.tournamentId);
  m.innerHTML=`<div class="crumb"><button id="gBack">Golf</button><span class="muted">/</span><span class="muted">${esc(ev.name)}</span></div>
  <div class="phead"><div><h1 class="h1">${esc(ev.name)}</h1><div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">${evStatusChip(ev)}<span class="chip">${ev.date?shortDate(ev.date):'Date TBD'}</span><span class="chip">${evSummary(ev)} · ${ev.scoring==='net'?'net':'gross'}</span>${ev.flights.count>1?`<span class="chip gold">${ev.flights.count} flights</span>`:ev.flights.count?`<span class="chip">One flight</span>`:''}${needsTeams(ev)?(()=>{ const U=teamUnits(ev); return U.multi.length?`<span class="chip">${U.multi.length} teams</span>`:''; })():''}<span class="chip">${evPlayers(ev).length} players · ${ev.groups.length} groups</span>${t?`<span class="chip">${esc(t.name)}</span>`:''}${evSideList(ev).map(k=>`<span class="chip gold" data-sidechip="${esc(k.id)}">${esc(k.name)}${k.pot?' · '+fmt(k.pot)+' pot':''}</span>`).join('')}</div></div>
    <div class="actions">${ev.status==='live'?`<button class="btn" id="gOff">Turn live scoring off</button><button class="btn" id="gClose">Close scoring</button>`:ev.status==='final'?`<button class="btn" id="gOff">Turn live scoring off</button><button class="btn pri" id="gOpen">Reopen scoring</button>`:`<button class="btn pri" id="gOpen">Turn live scoring on</button>`}<button class="btn" id="gEdit">${I.edit}Details</button></div></div>
  <div class="card pad" style="display:flex;gap:12px 20px;align-items:center;flex-wrap:wrap"><div class="cell2" style="flex:1 1 320px;min-width:0"><span class="lbl">Scoring link</span><a href="${esc(link)}" target="_blank" rel="noopener" class="trunc" style="font-weight:600;font-size:15px">${esc(link)}</a><small class="muted" id="gLinkSt">${ev.status==='live'?'Live scoring is on — groups can enter scores now.':ev.status==='final'?'Closed — the leaderboard is final. Scorers can still view it.':'Live scoring is off — anyone who opens this link reads “Live scoring is not active yet for this event.” Turn it on when the round is ready to start.'}</small></div>
    <div class="actions"><button class="btn sm" id="gCopy">Copy link</button><a class="btn sm" href="${esc(link)}" target="_blank" rel="noopener">Open scoring page</a><a class="btn sm" href="${esc(gamecastLink(ev))}" target="_blank" rel="noopener">GameCast</a><a class="btn sm" href="${esc(link)}&view=board" target="_blank" rel="noopener">Leaderboard screen</a></div></div>
  ${!CLOUD||!sessionOK?`<div class="banner">This device isn’t signed in to the cloud, so the public scoring page can’t see this event. Scores you enter here stay on this device.</div>`:''}
  <div class="tabs">${evSteps(ev).map(([k,l])=>`<button class="tab${view.getab===k?' on':''}" data-get="${k}">${l}</button>`).join('')}</div><div id="gebody" style="display:flex;flex-direction:column;gap:16px"></div>`;
  $('gBack').onclick=()=>{ view.geid=null; render(); };
  $('gEdit').onclick=()=>editEvent(ev);
  const op=$('gOpen'); if(op) op.onclick=()=>{ if(setScoring(ev,true)) render(); };
  const of=$('gOff'); if(of) of.onclick=()=>{ if(setScoring(ev,false)) render(); };
  const cl=$('gClose'); if(cl) cl.onclick=()=>{ ev.status='final'; golfSave(ev); render(); toast('Scoring closed — leaderboard is final'); };
  $('gCopy').onclick=async()=>{ try{ await navigator.clipboard.writeText(link); toast('Link copied'); }catch(_){ prompt('Copy this link:',link); } };
  m.querySelectorAll('[data-get]').forEach(b=>b.onclick=()=>{ view.getab=b.dataset.get; render(); });
  ({field:gField,board:gBoard,flights:gFlights,teams:gTeams,groups:gGroups}[view.getab]||gField)($('gebody'),ev,lb);
}
function editGroup(ev,grp){
  const g=golfData(), t=db.tournaments.find(x=>x.id===ev.tournamentId);
  const players=grp?clone(grp.players):[];
  const inOther=new Set(ev.groups.filter(x=>x!==grp).flatMap(x=>x.players.map(p=>p.memberId).filter(Boolean)));
  const fieldIds=new Set(t?t.field.map(p=>p.memberId):[]);
  const pool=members().sort((a,b)=>(fieldIds.has(b.id)-fieldIds.has(a.id))||memberName(a).localeCompare(memberName(b)));
  const opts=`<option value="">— Add a member —</option>`+(t?`<optgroup label="${esc(t.name)} field">${pool.filter(m=>fieldIds.has(m.id)).map(m=>`<option value="${m.id}">${esc(memberName(m))}${inOther.has(m.id)?' (in another group)':''}</option>`).join('')}</optgroup><optgroup label="All members">`:'')+pool.filter(m=>!t||!fieldIds.has(m.id)).map(m=>`<option value="${m.id}">${esc(memberName(m))}${inOther.has(m.id)?' (in another group)':''}</option>`).join('')+(t?'</optgroup>':'');
  const tees=c=>(courseById(c)||g.courses[0]).tees.map(x=>x.name); setTimeout(()=>wireCourseSelect($('ggC')),0);
  const chTxt=p=>{ const c=courseById(($('ggC')&&$('ggC').value)||grp?.course||homeCourseId())||g.courses[0]; const idx=parseIndex(p.index!=null&&String(p.index).trim()!==''?p.index:(memberById(p.memberId)||{}).hcp); const ch=c?courseHcp(idx,c,p.tee||ev.defaultTee,p.set||'M'):null; return ch==null?(idx==null?'no index':'no rating'):'CH '+ch; };
  const rows=()=>players.map((p,i)=>`<div class="mr" style="grid-template-columns:minmax(0,1fr) 64px 84px 66px 64px 28px"><input class="inp" data-pi="${i}" data-k="name" value="${esc(p.name)}" aria-label="Player name"><input class="inp r" data-pi="${i}" data-k="index" value="${esc(p.index!=null&&p.index!==''?p.index:((memberById(p.memberId)||{}).hcp||''))}" placeholder="12.4 / +1.2" aria-label="${esc(p.name)} handicap index" autocomplete="off" autocapitalize="off"><span class="muted" style="font-size:12px" data-ch="${i}">${chTxt(p)}</span><select class="inp" data-pi="${i}" data-k="tee" aria-label="Tee">${tees(fv('ggC')||grp?.course||'oak').map(x=>`<option${x===(p.tee||ev.defaultTee)?' selected':''}>${x}</option>`).join('')}</select><select class="inp" data-pi="${i}" data-k="set" aria-label="Par set"><option value="M"${p.set!=='W'?' selected':''}>Men</option><option value="W"${p.set==='W'?' selected':''}>Women</option></select><button class="ib" type="button" data-pdel="${i}" aria-label="Remove ${esc(p.name)}">${I.x}</button></div>`).join('')||'<div class="mr"><span class="muted">No players yet.</span></div>';
  const rowsHead='<div class="mr h" style="grid-template-columns:minmax(0,1fr) 64px 84px 66px 64px 28px"><span>Player</span><span class="r">Index</span><span>Course hcp</span><span>Tee</span><span>Par</span><span></span></div>';
  const BB=evTeam(ev), fieldTeam=new Map(t?t.field.map(p=>[p.memberId,'T'+(p.team||0)]):[]);
  const tsz=ev.format==='match'?Math.max(1,teamSizeOf(ev)):teamSizeOf(ev);
  const teamOpts=()=>{ const ks=[...new Set(players.map(p=>p.team).filter(Boolean))]; while(ks.length<Math.max(ev.format==='match'?2:1,Math.ceil(players.length/Math.max(1,tsz)))) ks.push('G'+(ks.length+1)+'-'+uid().slice(0,4)); return ks; };
  const teamLabel=(k,ks)=>'Team '+(ks.indexOf(k)+1)+(k.startsWith('T')&&t?' (field team '+k.slice(1)+')':'');
  const teamsHTML=()=>{ if(!BB) return ''; players.forEach((p,i)=>{ if(!p.team) p.team=fieldTeam.get(p.memberId)||teamOpts()[Math.floor(i/Math.max(1,tsz))]; }); const ks=teamOpts();
    return `<div class="fld"><span class="lbl">${ev.format==='match'?'Sides (first two teams play each other)':`Teams of ${tsz} · ${esc(evSummary(ev))}`}</span><div class="mini">${players.map((p,i)=>`<div class="mr" style="grid-template-columns:minmax(0,1fr) 200px"><span class="trunc">${esc(p.name||'(new player)')}</span><select class="inp" data-team="${i}" aria-label="${esc(p.name)} team">${ks.map(k=>`<option value="${esc(k)}"${k===p.team?' selected':''}>${esc(teamLabel(k,ks))}</option>`).join('')}</select></div>`).join('')||'<div class="mr"><span class="muted">Add players first.</span></div>'}</div></div>`; };
  openDrawer({kicker:ev.name+' · Group',title:grp?'Group '+grp.code:'Add group',wide:true,
    body:pair(field('Group ID','ggCode',grp?.code||newCode(ev),{hint:'What players type on the scoring page. Make it anything unique — a tee time, a cart number, or leave the random one.'}),field('Label (optional)','ggL',grp?.label||'',{ph:'e.g. 8:10 · Oak 1'}))+
      pair(`<div class="fld"><label class="lbl" for="ggC">Course</label><select class="inp" id="ggC">${courseOptionsHTML(grp?.course||homeCourseId())}</select></div>`,field('Starting hole','ggS',grp?.startHole||1,{type:'select',options:Array.from({length:18},(_,i)=>[i+1,'Hole '+(i+1)])}))+
      field('Tee time (optional)','ggTT',grp?.teeTime||'',{type:'time',hint:'Leave blank for a shotgun start.'})+
      `<div class="fld"><span class="lbl">Players</span><div class="mini">${rowsHead}<div id="ggRows">${rows()}</div></div><p class="hint">Index comes from the member’s profile (Golf Genius import). Type over it for a guest or a one-off change.</p></div><div id="ggTeams">${teamsHTML()}
       <div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px"><select class="inp" id="ggPick" aria-label="Add a member">${opts}</select><button class="btn" type="button" id="ggGuest">+ Guest</button></div></div>
      ${grp?`<div class="actions"><button class="btn" type="button" id="ggCard">View scorecard</button><button class="btn" type="button" id="ggScores">Enter or correct scores</button></div>`:''}`,
    wire:r=>{ const bind=()=>{ r.querySelectorAll('[data-pi]').forEach(e=>e.oninput=e.onchange=()=>{ const i=+e.dataset.pi; players[i][e.dataset.k]=e.value; const s=r.querySelector(`[data-ch="${i}"]`); if(s) s.textContent=chTxt(players[i]); }); r.querySelectorAll('[data-pdel]').forEach(b=>b.onclick=()=>{ players.splice(+b.dataset.pdel,1); redraw(); });
        r.querySelectorAll('[data-team]').forEach(s=>s.onchange=()=>{ players[+s.dataset.team].team=s.value; }); };
      const redraw=()=>{ r.querySelector('#ggRows').innerHTML=rows(); r.querySelector('#ggTeams').innerHTML=teamsHTML(); bind(); }; bind();
      r.querySelector('#ggPick').onchange=e=>{ const m=memberById(e.target.value); e.target.value=''; if(!m) return; if(players.some(p=>p.memberId===m.id)) return;
        players.push({id:uid(),memberId:m.id,name:memberName(m),tee:ev.defaultTee||'White',set:personSet(m),team:fieldTeam.get(m.id)||''}); redraw(); };
      r.querySelector('#ggGuest').onclick=()=>{ players.push({id:uid(),memberId:'',name:'',tee:ev.defaultTee||'White',set:'M'}); redraw(); const ins=r.querySelectorAll('[data-k=name]'); ins[ins.length-1].focus(); };
      r.querySelector('#ggC').onchange=redraw;
      const sc=r.querySelector('#ggScores'); if(sc) sc.onclick=()=>{ closeDrawer(); scoreSheet(ev,grp); };
      const vc=r.querySelector('#ggCard'); if(vc) vc.onclick=()=>{ closeDrawer(); setTimeout(()=>viewCard(ev,grp),0); }; },
    save:()=>{ const code=fv('ggCode').toUpperCase().replace(/\s+/g,''); if(!code){ toast('Give the group an ID'); return false; }
      if(!/^[A-Z0-9-]{2,20}$/.test(code)){ toast('Group ID: 2–20 letters, numbers or dashes'); return false; }
      if(ev.groups.some(x=>x!==grp&&x.code===code)){ toast('Another group already uses '+code); return false; }
      const ps=players.filter(p=>p.name.trim()).map(p=>{ const prof=(memberById(p.memberId)||{}).hcp; const idx=String(p.index??'').trim(); return {...p,name:p.name.trim(),index:idx&&idx!==String(prof??'')?idx:''}; });
      if(!ps.length){ toast('Add at least one player'); return false; }
      const data={code,label:fv('ggL'),course:fv('ggC'),startHole:+fv('ggS')||1,teeTime:fv('ggTT'),players:ps};
      if(grp){ const keep=new Set(ps.map(p=>p.id)); grp.players.filter(p=>!keep.has(p.id)).forEach(p=>dropPlayerScores(ev,p.id)); Object.assign(grp,data); } else ev.groups.push(Object.assign({id:uid()},data));
      const inG=new Set(ps.map(p=>p.id)), inM=new Set(ps.map(p=>p.memberId).filter(Boolean)); ev.pool=(ev.pool||[]).filter(p=>!inG.has(p.id)&&!(p.memberId&&inM.has(p.memberId)));
      golfSave(ev); toast(grp?'Group saved':'Group '+code+' added'); return undefined; },
    del:grp?()=>{ ev.pool=(ev.pool||[]).concat(grp.players); ev.groups=ev.groups.filter(x=>x!==grp); golfSave(ev); toast('Group removed — its players are back on the Field'); }:null,delLabel:'Remove group'});
}
/* Scores entered in the hub — a card at a time (the owner, Dec 14, 2026: "if they arent gonna do live scoring. I need to be able to go player by
   player and go through their whole card before going to the next player. This screen needs to be MUCH cleaner. This should be the same for Any live
   scoring event"). One player's card on screen: the two nines as a row of boxes each, in card order (1–18, as the paper card reads, wherever the group
   started). A typed score moves to the next hole by itself (a 1 waits for a second digit — 10 and up — or Enter), every hole is saved the moment it is
   left (exactly what a phone does: one row in golf_scores), and the button at the foot goes to the next player. A hole the format scores as ONE team
   ball (a scramble, alternate shot, a "one team score" hole) is entered once, on the card of the team's first player; a round that is one ball all the
   way round has a card per team. Every scoring event uses this drawer: a game's Enter scores, an event's group editor, Correct scores on a scorecard. */
let SE_TOKEN=null;   /* the sheet on screen: a save that lands after another group's sheet opened must not paint into it */
function scoreSheet(ev,grp,startPid){
  const tok=SE_TOKEN={};
  const pub=publicEvent(ev), pg=(pub.groups||[]).find(x=>x.id===grp.id)||{players:[]}, c=pub.courses[grp.course]||pub.courses[Object.keys(pub.courses)[0]], teams=groupTeams(pg);
  const H=Array.from({length:18},(_,i)=>i+1), teamH=h=>(FORMATS[holeFormat(pub,h)]||{}).entry==='team', allTeam=H.every(teamH), anyTeam=H.some(teamH);
  const capOf=new Map(); teams.forEach(t=>t.members.forEach(m=>capOf.set(m.id,t.captain.id)));
  const last=n=>String(n||'').trim().split(' ').slice(-1)[0], teamNo=t=>/^T\d+$/.test(t.key)?'Team '+t.key.slice(1):(t.members.length>1?'Team':'');
  /* the cards: a team each when every hole is one ball, else a player each */
  const cards=allTeam?teams.map(t=>({id:t.captain.id,p:t.captain,name:t.members.length>1?t.members.map(m=>last(m.name)).join(' / '):t.captain.name,sub:teamNo(t),team:true}))
                     :pg.players.map(p=>({id:p.id,p,name:p.name,sub:'',team:false}));
  if(!cards.length){ toast('Nobody is in this group yet'); return; }
  const parOf=p=>c.par[p.set||'M']||c.par.M, sc=()=>scoresFor(ev)||{}, val=(pid,h)=>+((sc()[pid]||{})[h])||0;
  const pidFor=(cd,h)=>teamH(h)?(capOf.get(cd.id)||cd.id):cd.id, locked=(cd,h)=>!allTeam&&teamH(h)&&capOf.get(cd.id)!==cd.id;   /* a one-ball hole is the first player's to enter */
  let cur=Math.max(0,cards.findIndex(x=>x.id===startPid||(allTeam&&capOf.get(startPid)===x.id))), saving=0, failed=false;
  const filled=cd=>H.filter(h=>val(pidFor(cd,h),h)).length, tot=(cd,hs)=>hs.reduce((a,h)=>a+val(pidFor(cd,h),h),0);
  const toPar=cd=>{ const hs=H.filter(h=>val(pidFor(cd,h),h)); if(!hs.length) return ''; const d=tot(cd,hs)-hs.reduce((a,h)=>a+parOf(cd.p)[h-1],0); return d===0?'E':(d>0?'+':'−')+Math.abs(d); };
  const cls=(v,par)=>!v?'':v<par?' u':v===par?'':v===par+1?' o':' oo';
  const nineHTML=(cd,hs,lbl,k)=>`<div class="se-nine"><div class="se-nh"><span>${lbl}</span><span class="muted">par ${hs.reduce((a,h)=>a+parOf(cd.p)[h-1],0)} · <b id="se${k}">${tot(cd,hs)||'—'}</b></span></div><div class="se-grid">${hs.map(h=>{ const v=val(pidFor(cd,h),h), par=parOf(cd.p)[h-1], lk=locked(cd,h);
      return `<label class="se-c${lk?' lk':''}"><span class="se-h">${h}</span><input class="se-i${cls(v,par)}" inputmode="numeric" pattern="[0-9]*" maxlength="2" autocomplete="off" data-sp="${esc(pidFor(cd,h))}" data-h="${h}" data-par="${par}" value="${v||''}"${lk?' disabled title="One team score on this hole — entered on the first player’s card"':''} aria-label="${esc(cd.name)} hole ${h}, par ${par}"><span class="se-p">${par}</span></label>`; }).join('')}</div></div>`;
  const tabsHTML=()=>cards.map((cd,i)=>{ const n=filled(cd); return `<button type="button" class="se-tab${i===cur?' on':''}${n===18?' done':''}" data-secard="${i}"><b>${esc(cd.team?cd.name:String(cd.name).split(' ')[0]+(cards.filter(x=>String(x.name).split(' ')[0]===String(cd.name).split(' ')[0]).length>1?' '+last(cd.name).charAt(0)+'.':''))}</b><span>${n===18?tot(cd,H):n?n+' of 18':'—'}</span></button>`; }).join('');
  const others=ev.groups.filter(x=>x.players&&x.players.length), gi=others.indexOf(grp), nextG=gi>=0&&others.length>1?others[(gi+1)%others.length]:null;
  const cardHTML=()=>{ const cd=cards[cur], h=cd.p.ch, t=tot(cd,H), tp=toPar(cd), n=filled(cd);
    return `<div class="se-tabs" id="seTabs">${tabsHTML()}</div>
      <div class="se-card"><div class="se-head"><div style="min-width:0"><div class="se-name">${esc(cd.name)}</div><div class="muted" style="font-size:12.5px">${cd.team?(cd.sub?esc(cd.sub)+' · ':'')+'one score for the team':(typeof h==='number'?'Course handicap '+(h<0?'+'+(-h):h)+' · ':'')+esc(cd.p.tee||ev.defaultTee||'')+' tees'} · ${cur+1} of ${cards.length}</div></div><div class="se-total"><b id="seTot">${t||'—'}</b><span id="seTP">${n?tp+(n<18?' thru '+n:''):'no scores yet'}</span></div></div>
      ${nineHTML(cd,H.slice(0,9),'Front nine','F')}${nineHTML(cd,H.slice(9),'Back nine','B')}
      ${anyTeam&&!allTeam?`<p class="hint" style="margin-top:10px">${H.some(h=>locked(cd,h))?'The greyed holes are one score for the team — they are entered on '+esc((pg.players.find(p=>p.id===capOf.get(cd.id))||{}).name||'the first player')+'’s card.':'The holes scored as one team ball are entered here, once for the team.'}</p>`:''}</div>
      <div class="se-foot"><button type="button" class="btn sm" id="sePrev"${cur?'':' disabled'}>‹ Previous</button><span class="se-st" id="seSt"></span>${cur===cards.length-1&&nextG?`<button type="button" class="btn sm" id="seNextG">Next group · ${esc(nextG.code)} ›</button>`:''}</div>
      <p class="hint" style="margin-top:10px">Type the score — it moves to the next hole by itself, and every hole is saved as you go. A 1 waits for a second digit (10 or more) or Enter. Leave a hole blank if it was not played.</p>`; };
  const status=()=>{ const e=$('seSt'); if(e){ e.textContent=failed?'A score did not save — check the red box':saving?'Saving…':'All scores saved'; e.className='se-st'+(failed?' bad':''); } };
  const sums=()=>{ const cd=cards[cur], n=filled(cd), set=(id,v)=>{ const e=$(id); if(e) e.textContent=v; }; set('seF',tot(cd,H.slice(0,9))||'—'); set('seB',tot(cd,H.slice(9))||'—'); set('seTot',tot(cd,H)||'—'); set('seTP',n?toPar(cd)+(n<18?' thru '+n:''):'no scores yet'); const tb=$('seTabs'); if(tb){ tb.innerHTML=tabsHTML(); wireTabs(); } };
  /* one hole: saved when the box is left, if it changed */
  const commit=inp=>{ const pid=inp.dataset.sp, h=+inp.dataset.h, raw=inp.value.trim(), v=raw===''?0:parseInt(raw,10), was=val(pid,h);
    if(raw!==''&&!(v>=1&&v<=20)){ inp.classList.add('bad'); toast('A score is 1 to 20'); return; }
    inp.classList.remove('bad'); inp.className='se-i'+cls(v,+inp.dataset.par); if(v===was) return;
    saving++; status(); setScore(ev,pid,h,v||null).then(ok=>{ saving--; if(ok===false){ failed=true; inp.classList.add('bad'); } else failed=!!document.querySelector('#dBody .se-i.bad'); if(tok!==SE_TOKEN) return; if(!$('seSt')||!drawerOpen()){ if(!drawerOpen()) render(); return; } status(); sums(); }); };
  const boxes=()=>[...document.querySelectorAll('#dBody .se-i:not([disabled])')];
  const move=(inp,d)=>{ const B=boxes(), i=B.indexOf(inp)+d; if(i>=0&&i<B.length){ B[i].focus(); B[i].select(); } else if(i>=B.length){ const b=$('dSave'); if(b) b.focus(); } };
  const label=()=>{ const b=$('dSave'); if(b) b.textContent=cur<cards.length-1?'Next '+(allTeam?'team':'player')+' ›':'Done'; };
  const go=i=>{ const a=document.activeElement; if(a&&a.classList&&a.classList.contains('se-i')) a.blur(); cur=Math.max(0,Math.min(cards.length-1,i)); paint(); };
  function wireTabs(){ document.querySelectorAll('#dBody [data-secard]').forEach(b=>b.onclick=()=>go(+b.dataset.secard)); }
  function paint(){ const r=$('dBody'); r.innerHTML=`<div class="se">${cardHTML()}</div>`; wireTabs(); label(); status();
    r.querySelectorAll('.se-i').forEach(inp=>{
      inp.onfocus=()=>inp.select();
      inp.oninput=()=>{ inp.value=inp.value.replace(/\D/g,'').slice(0,2); const v=inp.value; if(v.length===2||(v.length===1&&v!=='1')) move(inp,1); };
      inp.onkeydown=e=>{ if(e.key==='Enter'||e.key==='ArrowRight'||e.key==='ArrowDown'){ e.preventDefault(); move(inp,1); } else if(e.key==='ArrowLeft'||e.key==='ArrowUp'){ e.preventDefault(); move(inp,-1); } else if(e.key==='Backspace'&&inp.value===''){ e.preventDefault(); move(inp,-1); } };
      inp.onblur=()=>commit(inp); });
    const pv=$('sePrev'); if(pv) pv.onclick=()=>go(cur-1); const ng=$('seNextG'); if(ng) ng.onclick=()=>{ const a=document.activeElement; if(a&&a.blur) a.blur(); scoreSheet(ev,nextG); };
    const B=boxes(), first=B.find(b=>!b.value)||B[0]; if(first) setTimeout(()=>{ first.focus(); first.select(); },40);
    const on=r.querySelector('.se-tab.on'); if(on&&on.scrollIntoView) try{ on.scrollIntoView({block:'nearest',inline:'center'}); }catch(_){ } }
  openDrawer({kicker:ev.name+' · Group '+grp.code+(grp.label&&grp.label!==grp.code?' · '+grp.label:''),title:'Enter scores',saveLabel:'Next player ›',
    body:'<div class="se"></div>', wire:()=>{ paint(); const cn=$('dCancel'); if(cn) cn.textContent='Close'; },
    noFocus:true,
    onClose:()=>{ const a=document.activeElement; if(a&&a.classList&&a.classList.contains('se-i')) a.blur(); render(); },
    save:()=>{ const a=document.activeElement; if(a&&a.classList&&a.classList.contains('se-i')) a.blur(); if(document.querySelector('#dBody .se-i.bad')){ toast('Fix the red box first'); return false; }
      if(cur<cards.length-1){ cur++; paint(); return false; } return undefined; }});
}
function gBoard(el,ev){
  view.gflight=view.gflight||''; view.gsort=view.gsort||ev.scoring||'gross';
  const names=(ev.flights&&ev.flights.names)||[], net=view.gsort==='net';
  const BB=evTeam(ev), noPl=evFormats(ev).includes('scramble'); view.gview=BB?(noPl?'teams':(view.gview||'teams')):'players';
  const pubB=publicEvent(ev), unit=unitOf(pubB), MATCH=unit==='match', lb=eventBoard(pubB,scoresFor(ev),{flight:view.gflight,sort:view.gsort,view:view.gview});
  const FL=names.length>0;   // the Flight column only exists on a flighted event — a small group's game never has one
  // fits the screen it is on: the group and course sit under the name, no fixed table width, no sideways scroll
  const cols=`grid-template-columns:44px minmax(0,1fr) ${FL?'52px ':''}48px 64px 60px 68px 32px`;
  const valCols=r=>MATCH?`<span class="r"></span><b class="r" style="font-size:14px;grid-column:span 2;white-space:nowrap">${esc(r.status)}</b>`
    :unit==='points'?`<span class="r">${r.n?(r.quota!=null?r.ptsRaw+' pts':r.gross):'—'}</span><b class="r ${r.quota!=null&&r.n&&r.pts>0?'pos':''}" style="font-size:15px">${ptsTxt(r)}</b><span class="r muted" style="font-size:11.5px;white-space:nowrap">${r.quota!=null&&r.n?(r.n===18?'q '+r.quota:'of '+r.need):''}</span>`
    :unit==='holes'?`<span class="r">${r.n?r.gross:'—'}</span><b class="r ${r.n&&r.holesUp>0?'pos':''}" style="font-size:15px">${r.n?(r.holesUp>0?'+':'')+r.holesUp:'—'}</b><span class="r muted">holes</span>`:null;
  const courses=[...new Set(ev.groups.map(g=>g.course))];
  el.innerHTML=`<div class="toolbar">${BB&&!noPl&&!MATCH?`<div class="seg">${[['teams','Teams'],['players','Players']].map(([k,l])=>`<button class="${view.gview===k?'on':''}" data-gvw="${k}">${l}</button>`).join('')}</div>`:''}${MATCH||unit==='points'||unit==='holes'?'':`<div class="seg">${['gross','net'].map(s=>`<button class="${view.gsort===s?'on':''}" data-gs="${s}">${s==='net'?'Net':'Gross'}</button>`).join('')}</div>`}
    ${names.length>1?`<div class="seg">${['',...names].map(n=>`<button class="${view.gflight===n?'on':''}" data-gf="${n}">${n?'Flight '+n:'All flights'}</button>`).join('')}</div>`:''}
    <span class="muted" style="font-size:13px">${ev.status==='final'?'Final · click any row for the scorecard':(MATCH?'Match status':unit==='points'?(playerFormatOf(pubB)==='quota'?'Points against the quota, pro-rated for holes played':'Points for holes played'):unit==='holes'?'Holes up or down':'To par for holes played')+(courses.length>1?' · both courses':'')+' · live · click a row for the scorecard'}</span><button class="btn sm" id="gbRef" style="margin-left:auto">${I.refresh}Refresh</button></div>
  <div class="card" style="overflow:hidden">${lb.length?`<div class="tw"><div class="t" style="min-width:0"><div class="tr th" style="${cols}"><span>Pos</span><span>${BB&&view.gview==='teams'?'Team':'Player'}</span>${FL?'<span class="r">Flight</span>':''}<span class="r">Thru</span>${MATCH?'<span class="r"></span><span class="r" style="grid-column:span 2">Match</span>':unit!=='strokes'?`<span class="r">Gross</span><span class="r">${unit==='points'?'Points':'Holes'}</span><span></span>`:`<span class="r">Gross</span><span class="r">${net?'Net':'To par'}</span><span class="r">${net?'Net to par':'Net'}</span>`}<span></span></div>
    ${lb.map(r=>`<div class="tr num click" data-lbg="${r.groupId}" data-lbp="${esc(r.team?(r.members||[])[0]:r.id)}" style="${cols}"><b>${r.posTxt}</b><div class="cell2"><b class="trunc">${esc(r.name)}</b><small class="trunc">${esc(r.group||'')}${courses.length>1?' · '+esc(r.courseName.replace(' Course','')):''}</small></div>${FL?`<span class="r muted">${esc(r.flight||'')}</span>`:''}<span class="r">${r.n?r.thru:'—'}</span>${valCols(r)!==null?valCols(r):`<span class="r">${r.n?r.gross+' <small class="muted">('+toParTxt(r.toPar)+')</small>':'—'}</span>`+(net?`<span class="r">${r.n&&r.net!=null?r.net:'—'}</span><b class="r ${r.n&&r.netToPar<0?'pos':''}" style="font-size:15px">${r.n&&r.netToPar!=null?toParTxt(r.netToPar):'—'}</b>`:`<b class="r ${r.n&&r.toPar<0?'pos':''}" style="font-size:15px">${r.n?toParTxt(r.toPar):'—'}</b><span class="r muted">${r.n&&r.netToPar!=null?toParTxt(r.netToPar):'—'}</span>`)}<span class="ib">${I.edit}</span></div>`).join('')}</div></div>`
    :'<div class="empty"><b>No players yet</b><span>Add groups to see the leaderboard.</span></div>'}</div>${sidesBoardHTML(ev,pubB)}`;
  $('gbRef').onclick=()=>loadScores(ev); wireSidesBoard(el,ev);
  el.querySelectorAll('[data-gs]').forEach(b=>b.onclick=()=>{ view.gsort=b.dataset.gs; render(); });
  el.querySelectorAll('[data-gvw]').forEach(b=>b.onclick=()=>{ view.gview=b.dataset.gvw; render(); });
  el.querySelectorAll('[data-gf]').forEach(b=>b.onclick=()=>{ view.gflight=b.dataset.gf; render(); });
  el.querySelectorAll('[data-lbg]').forEach(r=>r.onclick=()=>viewCard(ev,ev.groups.find(g=>g.id===r.dataset.lbg),r.dataset.lbp));
}
/* Leaderboard card for the dashboard + sidebar live link */
function scoringOffCard(){ const off=offToday(); if(!off.length) return '';
  return `<div class="card pad" id="offToday" style="display:flex;flex-direction:column;gap:10px;border-color:#E5CF8E;background:#FBF4DD"><h2 class="h2">Live scoring is off</h2>${off.map(e=>`<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span style="flex:1 1 200px;min-width:0;font-size:13.5px"><b>${esc(e.name)}</b> is today. Players who open the link read “Live scoring is not active yet for this event.”</span><button class="btn pri sm" data-liveon="${e.id}">Turn live scoring on</button></div>`).join('')}</div>`; }
function liveBoardCard(){
  const evs=liveEvents(); if(!evs.length) return scoringOffCard();
  const ev=evs[0], net=ev.scoring==='net', lb=eventBoard(publicEvent(ev),scoresFor(ev),{sort:ev.scoring}).filter(r=>r.n).slice(0,8);
  if(!golfScores[ev.id]&&CLOUD&&sessionOK) setTimeout(()=>loadScores(ev),0);
  return `<div class="card pad" style="display:flex;flex-direction:column;gap:10px"><div style="display:flex;justify-content:space-between;align-items:center"><h2 class="h2">Leaderboard</h2><span class="chip ok">● Live</span></div><span class="muted" style="font-size:13px">${esc(ev.name)} · ${evTeam(ev)?evSummary(ev).toLowerCase()+', ':''}${net?'net':'gross'}</span>
    ${lb.length?lb.map(r=>`<div class="num" data-dbcard="${ev.id}|${esc(r.groupId||'')}|${esc(r.team?(r.members||[])[0]:r.id)}" title="Open the scorecard" style="display:grid;grid-template-columns:34px minmax(0,1fr) 36px 42px;gap:8px;font-size:13.5px;align-items:center;cursor:pointer"><b>${r.posTxt}</b><span class="trunc">${esc(r.name)}</span><span class="muted r">${r.thru}</span><b class="r">${toParTxt(net&&r.netToPar!=null?r.netToPar:r.toPar)}</b></div>`).join(''):'<span class="muted">No scores yet.</span>'}
    <button class="btn sm" data-golfev="${ev.id}">Full leaderboard</button></div>`+scoringOffCard();
}
document.addEventListener('click',e=>{ const lo=e.target.closest('[data-liveon]'); if(lo){ const ev=golfData().events.find(x=>x.id===lo.dataset.liveon); if(ev&&setScoring(ev,true)) render(); return; }
  const b=e.target.closest('[data-golfev]'); if(b){ view.geid=b.dataset.golfev; view.getab='board'; go('golf'); loadScores(GEV()); return; }
  const c=e.target.closest('[data-dbcard]'); if(c){ const [eid,gid,pid]=c.dataset.dbcard.split('|'); const ev=golfData().events.find(x=>x.id===eid), grp=ev&&(ev.groups||[]).find(g=>g.id===gid); if(ev&&grp) viewCard(ev,grp,pid); } });

/* ---------- Flights: evenly filled by handicap ---------- */
const FLIGHT_NAMES='ABCDEFGHIJ'.split('');
function flightUnits(ev,basis,unit,courseOf){
  const t=db.tournaments.find(x=>x.id===ev.tournamentId);
  const teamOf=new Map(t?t.field.map(p=>[p.memberId,p.team||0]):[]);
  const all=[]; for(const {p,grp} of evPlayers(ev)){ const h=playerHcp(ev,{course:(courseOf&&courseOf(p))||courseFor(ev,p,grp)},p); all.push({p,grp,h,val:basis==='index'?h.idx:h.ch}); }
  if(unit==='team'&&(t||evTeam(ev))){ const m=new Map();
    for(const x of all){ const k=x.p.team?'e'+x.p.team:teamOf.has(x.p.memberId)?'t'+teamOf.get(x.p.memberId):'p'+x.p.id; (m.get(k)||m.set(k,[]).get(k)).push(x); }
    return [...m.values()].map(ms=>({members:ms,val:ms.some(x=>x.val==null)?null:ms.reduce((a,x)=>a+x.val,0),label:ms.map(x=>x.p.name).join(' / ')})); }
  return all.map(x=>({members:[x],val:x.val,label:x.p.name}));
}
/* per = units per group (2 teams in a foursome, or 4 players). Flights are sized in whole groups so no
   group mixes flights; group counts differ by at most one, and any leftover units go to the last flight. */
function planFlights(ev,count,basis,unit,per,courseOf){
  per=Math.max(1,per||1);
  const units=flightUnits(ev,basis,unit,courseOf), missing=units.filter(u=>u.val==null);
  const ok=units.filter(u=>u.val!=null).sort((a,b)=>a.val-b.val||a.label.localeCompare(b.label));
  if(count<=1){ ok.push(...missing.splice(0)); }   // one flight is the whole field: nobody is left out for want of an index
  const n=ok.length, G=Math.floor(n/per), left=n%per, k=Math.max(1,Math.min(count,Math.max(1,G))), base=Math.floor(G/k), extra=G%k, flights=[]; let i=0;
  for(let f=0;f<k;f++){ const size=(base+(f<extra?1:0))*per+(f===k-1?left:0); flights.push({name:FLIGHT_NAMES[f],units:ok.slice(i,i+size)}); i+=size; }
  // boundary ties: same handicap on both sides of a split
  const ties=[]; for(let f=0;f<flights.length-1;f++){ const a=flights[f].units, b=flights[f+1].units; if(a.length&&b.length&&a[a.length-1].val===b[0].val) ties.push(`${flights[f].name}/${flights[f+1].name} split at ${fmtH(a[a.length-1].val,basis)}`); }
  return {flights,missing,ties};
}
/* each flight: which course, and shotgun or tee times (first time + gap, off hole 1 or 10) */
function flightPlan(ev){ const F=ev.flights||{}; F.plan=F.plan||{};
  (F.names||[]).forEach(n=>{ const p=F.plan[n]=F.plan[n]||{}; if(!p.course) p.course=(F.courseOf&&F.courseOf[n])||ev.defaultCourse||homeCourseId(); if(!p.start) p.start='shotgun'; if(!p.first) p.first='08:30'; if(p.gap==null) p.gap=8; if(!p.hole) p.hole=1; });
  F.courseOf=Object.fromEntries((F.names||[]).map(n=>[n,F.plan[n].course])); return F.plan; }
/* when a shotgun group starts: the time set on its flight's start (blank until someone sets one) */
const shotgunAt=(ev,grp)=>{ const F=ev&&ev.flights, P=F&&F.plan; if(!P||(grp&&grp.teeTime)) return ''; const f=(grp&&(grp.players.find(p=>p.flight)||{}).flight)||(F.names||[])[0], p=P[f]; return p&&p.start!=='tee'&&p.at?p.at:''; };
const fmtTime=t=>{ const [h,m]=String(t||'').split(':').map(Number); if(!isFinite(h)) return t||''; const ap=h>=12?'PM':'AM'; return ((h%12)||12)+':'+String(m||0).padStart(2,'0')+' '+ap; };
const addMin=(t,min)=>{ const [h,m]=String(t).split(':').map(Number); const x=(h*60+(m||0)+min)%1440; return String(Math.floor(x/60)).padStart(2,'0')+':'+String(x%60).padStart(2,'0'); };
/* the club's courses, in order — the first two take a split field; a course's short name labels its groups */
const courseIds=()=>golfData().courses.map(c=>c.id);
const courseShort=cid=>{ const c=courseById(cid); return c?c.name.replace(/\s+(Golf\s+)?Course$/i,''):String(cid||''); };
function buildFlightGroups(ev,plan,per,mode,start,startOf,holes){
  const groups=[], CIDS=courseIds(), c1=ev.defaultCourse||CIDS[0]||'oak', c2=CIDS.find(x=>x!==c1)||c1, oneF=plan.flights.length<2;
  plan.flights.forEach(f=>{ for(let i=0;i<f.units.length;i+=per){ const us=f.units.slice(i,i+per);
    groups.push({flight:f.name,units:us,sum:us.reduce((a,u)=>a+(u.val==null?999:u.val),0)}); } });
  // courses: whole flights go to one course, filling Oak first up to half the groups
  const byFlight=plan.flights.map(f=>({name:f.name,n:groups.filter(x=>x.flight===f.name).length}));
  const courseOf={}; if(mode&&typeof mode==='object'){ byFlight.forEach(f=>{ courseOf[f.name]=mode[f.name]||c1; }); } else if(mode==='split'){ const half=groups.length/2; let acc=0; byFlight.forEach(f=>{ courseOf[f.name]=acc<half&&(acc+f.n<=half+f.n/2)?c1:c2; if(courseOf[f.name]===c1) acc+=f.n; }); }
  else byFlight.forEach(f=>{ courseOf[f.name]=mode; });
  const out=[];
  // tee-time flights: groups off the tee in order of combined handicap
  if(startOf) for(const f of plan.flights){ const sp=startOf[f.name]; if(!sp||sp.start!=='tee') continue;
    groups.filter(x=>x.flight===f.name).sort((a,b)=>a.sum-b.sum).forEach((x,i)=>{ const cid=courseOf[f.name], tt=addMin(sp.first||'08:30',i*(+sp.gap||8));
      out.push({id:uid(),code:newCode({groups:out}),course:cid,startHole:+sp.hole||1,teeTime:tt,flight:x.flight,label:`${courseShort(cid)} ${fmtTime(tt)}${oneF?'':' · Flight '+x.flight}`,
        players:x.units.flatMap(u=>u.members.map(m=>({...m.p,flight:x.flight})))}); }); }
  for(const cid of [...new Set(Object.values(courseOf))]){
    const gs=groups.filter(x=>courseOf[x.flight]===cid&&!(startOf&&startOf[x.flight]&&startOf[x.flight].start==='tee')).sort((a,b)=>a.sum-b.sum);
    const c=courseById(cid); const par5=c?c.par.M.map((p,i)=>p>=5?i+1:0).filter(Boolean):[];
    gs.forEach((x,i)=>{ let hole=1, tag='';
      const st=startOf&&startOf[x.flight]?'shotgun':start;
      const hs=holes&&holes.length?holes:ALL18;   // the holes a shotgun fills, in order; past them the groups double up, par 5s first
      if(st==='shotgun'){ if(i<hs.length) hole=hs[i]; else { const j=i-hs.length, p5=par5.filter(h=>hs.includes(h)), again=p5.length?p5:hs; hole=again[j%again.length]; tag=' B'; } }
      out.push({id:uid(),code:newCode({groups:out}),course:cid,startHole:hole,flight:x.flight,
        label:`${courseShort(cid)} ${st==='shotgun'?hole+tag:'#'+(i+1)}${oneF?'':' · Flight '+x.flight}`,
        players:x.units.flatMap(u=>u.members.map(m=>({...m.p,flight:x.flight})))}); });
  }
  out.courseOf=courseOf; return out;
}
const ALL18=Array.from({length:18},(_,i)=>i+1);
/* "1-6, 8-18" or "10-18, 1-9" → the holes in that order (each once); nothing usable → all eighteen */
function parseHoles(str){ const out=[]; String(str||'').split(/[,;\s]+/).forEach(tok=>{ const m=/^(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?$/.exec(tok.trim()); if(!m) return; const a=+m[1], b=m[2]?+m[2]:a; if(a<1||a>18||b<1||b>18) return;
    for(let h=a;a<=b?h<=b:h>=b;h+=a<=b?1:-1) if(!out.includes(h)) out.push(h); }); return out.length?out:ALL18.slice(); }
function holesTxt(hs){ const out=[]; for(let i=0;i<hs.length;){ let j=i; while(j+1<hs.length&&hs[j+1]===hs[j]+1) j++; out.push(j>i?hs[i]+'–'+hs[j]:String(hs[i])); i=j+1; } return out.join(', '); }
const fmtH=(v,basis)=>v==null?'—':basis==='index'?idxTxt(Math.round(v*10)/10):(v<0?'+'+Math.abs(v):String(v));

/* ============ Step 1 · Field ============ */
function gField(el,ev){
  const t=db.tournaments.find(x=>x.id===ev.tournamentId), all=evPlayers(ev), BB=evTeam(ev);
  const teamN=new Map(); all.forEach(({p})=>{ if(p.team&&!teamN.has(p.team)) teamN.set(p.team,teamN.size+1); });
  const rows=all.slice().sort((a,b)=>(a.p.flight||'~').localeCompare(b.p.flight||'~')||((a.p.team&&teamN.get(a.p.team))||999)-((b.p.team&&teamN.get(b.p.team))||999)||a.p.name.localeCompare(b.p.name));
  const noIdx=all.filter(x=>hcpOf(ev,x.p,x.grp).idx==null).length, hTee=hcpTeeOf(ev);
  const cols='grid-template-columns:minmax(0,1.5fr) 90px 64px 56px 70px 60px 90px 40px';
  el.innerHTML=`<div class="toolbar"><div class="actions">${t?`<button class="btn pri" id="gfImp">${I.down}Import field from ${esc(t.name)}</button>`:''}<button class="btn" id="gfAdd">${I.plus}Add player</button>${all.length>=2&&!needsTeams(ev)&&enabledGames().some(g=>g.tool)?`<button class="btn" id="gfDraw">Draw partners</button>`:''}${all.length&&canResetSetup(t,ev)?`<button class="btn" id="gfReset">Reset setup</button>`:''}</div>
    <div class="hcpt-w">${all.length?`<label class="hcpt" title="Every player’s course handicap is figured from this tee${t&&tournamentRounds(t).length>1?', in every round':''}. One player can differ — tap them.">Handicaps from <select class="inp" id="gfTee" aria-label="Tees for handicaps">${hTee?'':'<option value="" selected>Mixed</option>'}${teeNamesFor(evCourseIds(ev),hTee).map(x=>`<option${x===hTee?' selected':''}>${esc(x)}</option>`).join('')}</select> tees</label>`:''}
    <span class="muted" style="font-size:13px">${all.length} players${BB||t?` · ${new Set(all.map(x=>x.p.team).filter(Boolean)).size} teams`:''}${noIdx?` · <span class="neg">${noIdx} without an index</span>`:''}</span></div></div>
  ${!t&&!all.length?'<div class="banner">Link this event to a tournament in Details to import its field, or add players one at a time.</div>':''}
  <div class="card" style="overflow:hidden">${all.length?`<div class="tw"><div class="t" style="min-width:860px"><div class="tr th" style="${cols}"><span>Player</span><span>Team</span><span class="r">Index</span><span class="r">CH</span><span>Tee</span><span>Flight</span><span>Group</span><span></span></div>
    ${rows.map(({p,grp})=>{ const h=hcpOf(ev,p,grp); return `<div class="tr num click" data-fp="${p.id}" style="${cols}"><div class="cell2"><b class="trunc">${esc(p.name)}</b>${p.memberId?'':'<small>Guest</small>'}</div><span class="muted">${p.team?'Team '+(/^T\d+$/.test(p.team)?p.team.slice(1):teamN.get(p.team)):'—'}</span><span class="r">${h.idx==null?'<span class="neg">—</span>':idxTxt(h.idx)}${h.capped?`<small class="muted" title="Capped from ${idxTxt(h.raw)}: the tournament’s ${h.cap}-stroke partner differential rule"> ↓${idxTxt(h.raw)}</small>`:''}</span><span class="r">${fmtH(h.ch,'course')}</span><span class="muted">${esc(p.tee||ev.defaultTee)}</span><span>${p.flight?`<span class="chip gold">${esc(p.flight)}</span>`:'<span class="muted">—</span>'}</span><span class="muted">${grp?esc(grp.code):'—'}</span><span class="ib">${I.edit}</span></div>`; }).join('')}</div></div>`
    :`<div class="empty"><b>No players yet</b><span>${t?`Import the ${esc(t.name)} field — teams and handicaps come with it.`:'Add players, or link a tournament to import its field.'}</span></div>`}</div>
  ${all.length?`<div style="display:flex;justify-content:flex-end"><button class="btn pri" id="gfNext">Next: ${ev.gameId?'groups':'flights'} ${I.chev}</button></div>`:''}`;
  const imp=$('gfImp'); if(imp) imp.onclick=()=>importFieldToEvent(ev,t);
  const dr=$('gfDraw'); if(dr) dr.onclick=()=>drawPartners(ev);
  const rs=$('gfReset'); if(rs) rs.onclick=()=>resetSetup(t,ev);
  const ht=$('gfTee'); if(ht) ht.onchange=()=>{ const v=ht.value; if(!v) return; const n=hcpTeeEvents(ev).length, undo=setHcpTee(ev,v); render(); toast(`Handicaps now from the ${v} tees — ${all.length} players${n>1?', every round':''}`,undo); };
  $('gfAdd').onclick=()=>editFieldPlayer(ev,null);
  const nx=$('gfNext'); if(nx) nx.onclick=()=>{ view.getab=ev.gameId?'groups':'flights'; render(); };   // a small group's game never has flights
  el.querySelectorAll('[data-fp]').forEach(r=>r.onclick=()=>editFieldPlayer(ev,all.find(x=>x.p.id===r.dataset.fp)));
}
function importFieldToEvent(ev,t){
  const inEv=new Map(evPlayers(ev).filter(x=>x.p.memberId).map(x=>[x.p.memberId,x]));
  const fieldIds=new Set(t.field.map(p=>p.memberId));
  const add=t.field.filter(p=>!inEv.has(p.memberId));
  const gone=evPlayers(ev).filter(x=>x.p.memberId&&!fieldIds.has(x.p.memberId));
  const teamChange=t.field.filter(p=>inEv.has(p.memberId)&&inEv.get(p.memberId).p.team!=='T'+(p.team||0)).length;
  openDrawer({kicker:ev.name+' · Field',title:'Import field',saveLabel:add.length||gone.length||teamChange?'Import':'Close',
    body:`<div class="grid g3" style="gap:10px">${[['In '+t.name,t.field.length],['New to this event',add.length],['Already here',t.field.length-add.length]].map(([l,v])=>`<div class="card pad kpi" style="padding:14px"><span class="lbl">${esc(l)}</span><span class="v num" style="font-size:30px">${v}</span></div>`).join('')}</div>
      <p class="hint">Players come in with their ${esc(t.name)} team and the Handicap Index on their member profile, on the ${esc(ev.defaultTee||'White')} tees (change any player afterward).${teamChange?` ${teamChange} player${teamChange===1?'’s':'s’'} team changed and will be updated.`:''}</p>
      ${gone.length?`<label class="check" style="align-items:flex-start"><input type="checkbox" id="ifRm" checked><span>Remove the ${gone.length} player${gone.length===1?'':'s'} no longer in the ${esc(t.name)} field <span class="muted">(${esc(gone.slice(0,5).map(x=>x.p.name).join(', '))}${gone.length>5?'…':''})</span></span></label>`:''}
      ${ev.flights.count&&add.length?'<div class="banner">Flights are already set. New players come in without a flight — re-run flights afterward.</div>':''}`,
    save:()=>{ if(!add.length&&!gone.length&&!teamChange) return;
      add.forEach(fp=>{ const m=memberById(fp.memberId); ev.pool.push({id:uid(),memberId:fp.memberId,name:m?memberName(m):'Player',tee:ev.defaultTee||'White',set:personSet(m),team:'T'+(fp.team||0),index:'',flight:''}); });
      t.field.forEach(fp=>{ const x=inEv.get(fp.memberId); if(x) x.p.team='T'+(fp.team||0); });
      if(gone.length&&$('ifRm').checked){ const rm=new Set(gone.map(x=>x.p.id)); ev.pool=ev.pool.filter(p=>!rm.has(p.id)); ev.groups.forEach(grp=>{ grp.players=grp.players.filter(p=>!rm.has(p.id)); }); }
      golfSave(ev); toast(`${add.length} player${add.length===1?'':'s'} imported`); }});
}
function editFieldPlayer(ev,x){
  const p=x?x.p:{id:uid(),memberId:'',name:'',tee:ev.defaultTee||'White',set:'M',team:'',index:'',flight:''};
  const teams=[...new Set(evPlayers(ev).map(y=>y.p.team).filter(Boolean))];
  const m=p.memberId?memberById(p.memberId):null, c=courseById(courseFor(ev,p,x&&x.grp))||golfData().courses[0];
  const memOpts=[['','— Guest (not a member) —']].concat(members().sort((a,b)=>memberName(a).localeCompare(memberName(b))).map(mm=>[mm.id,memberName(mm)]));
  openDrawer({kicker:ev.name+' · Field',title:x?p.name:'Add player',
    body:(x?'':field('Member','fpM','',{type:'select',options:memOpts}))+field('Name','fpN',p.name,{ph:'Guest name'})+
      pair(field('Handicap Index','fpI',p.index||(m?m.hcp:'')||'',{hint:m?'From the member profile'+(m.hcp?' ('+esc(m.hcp)+')':'')+'. Type over it for this event only.':'Use + for plus handicaps, e.g. +1.2'}),field('Tee','fpT',p.tee||ev.defaultTee,{type:'select',options:c.tees.map(tt=>tt.name)}))+
      pair(field('Par & handicap set','fpS',p.set||'M',{type:'select',options:[['M','Men'],['W','Women']]}),field('Team','fpTm',p.team||'',{type:'select',options:[['','— No team —']].concat(teams.map((k,i)=>[k,'Team '+(i+1)+(k.startsWith('T')?' (field team '+k.slice(1)+')':'')])).concat([['__new','+ New team']])}))+
      (ev.flights.count?field('Flight','fpF',p.flight||'',{type:'select',options:[['','— None —']].concat(ev.flights.names.map(n=>[n,'Flight '+n]))}):'')+
      (x&&x.grp?`<p class="hint">In group ${esc(x.grp.code)} (${esc(x.grp.label||'')}).</p>`:''),
    wire:r=>{ const mm=r.querySelector('#fpM'); if(mm) mm.onchange=()=>{ const a=memberById(mm.value); if(a){ r.querySelector('#fpN').value=memberName(a); r.querySelector('#fpI').value=a.hcp||''; } }; },
    save:()=>{ const name=fv('fpN'); if(!name){ toast('Enter a name'); return false; }
      const mid=x?p.memberId:fv('fpM'); const prof=mid?(memberById(mid)||{}).hcp:''; const idx=fv('fpI');
      if(!x&&mid&&evPlayers(ev).some(y=>y.p.memberId===mid)){ toast('That member is already in this event'); return false; }
      let team=fv('fpTm'); if(team==='__new') team='G'+uid().slice(0,6);
      Object.assign(p,{memberId:mid,name,index:idx&&idx!==String(prof??'')?idx:'',tee:fv('fpT'),set:fv('fpS'),team});
      if(ev.flights.count) p.flight=fv('fpF');
      if(!x) ev.pool.push(p); golfSave(ev); },
    del:x?()=>{ if(x.grp) x.grp.players=x.grp.players.filter(y=>y!==p); else ev.pool=ev.pool.filter(y=>y!==p); golfSave(ev); toast(p.name+' removed from the event'); }:null,delLabel:'Remove from event'});
}

/* ---------- partner draws ----------
   Teams drawn across the event's players: at random, ABCD (one from each handicap tier), or balanced (snake by
   handicap). Before the round the groups are then built around the teams; after it, the draw is scored from the
   individual rounds (teams may span groups). Re-draw any time; the draw is remembered on the event. */
function drawPartners(ev){
  const all=evPlayers(ev).map(x=>x.p), idxOf=p=>effIndex(ev,p).idx, hasScores=Object.keys(scoresFor(ev)||{}).length>0, tools=enabledGames().filter(g=>g.tool);
  const prev=ev.draw;
  openDrawer({kicker:ev.name,title:'Draw partners',saveLabel:prev?'Re-draw':'Draw',
    body:pair(field('Team size','dpN',ev.teamSize>=2?ev.teamSize:2,{type:'select',options:[2,3,4,5,6].map(n=>[n,n+' players'])}),field('How','dpM',prev?prev.method:'random',{type:'select',options:tools.map(g=>[g.id.replace('draw',''),g.name])}))+
      `<p class="hint">${all.length} players${hasScores?' · scores are already in: this is a post-round draw and the teams will be scored from everyone’s own round':' · before the round: build the groups from the field afterwards and the teams stay together'}.</p>
       ${prev?`<p class="hint">Last drawn ${new Date(prev.at).toLocaleString()} (${esc(prev.method)}).</p>`:''}
       <div class="fld"><span class="lbl">Preview</span><div class="mini" id="dpPrev"></div></div>`,
    wire:r=>{ let teams=[]; const run=()=>{ teams=drawTeams(all,+r.querySelector('#dpN').value,r.querySelector('#dpM').value,idxOf); r.querySelector('#dpPrev').innerHTML=teams.map((t,i)=>`<div class="mr" style="grid-template-columns:70px minmax(0,1fr) 70px"><b>Team ${i+1}</b><span>${esc(t.map(p=>p.name).join(' / '))}</span><span class="r muted">${t.every(p=>idxOf(p)!=null)?idxTxt(Math.round(t.reduce((a,p)=>a+idxOf(p),0)*10)/10):'—'}</span></div>`).join(''); r._teams=teams; };
      r.querySelector('#dpN').onchange=run; r.querySelector('#dpM').onchange=run; const again=document.createElement('button'); again.type='button'; again.className='btn sm'; again.textContent='Shuffle again'; again.onclick=run; r.querySelector('#dpPrev').parentElement.appendChild(again); run(); },
    save:()=>{ const teams=$('dBody')._teams||[]; if(!teams.length) return false; const size=+fv('dpN');
      teams.forEach((t,i)=>t.forEach(p=>{ p.team='D'+(i+1); }));
      ev.draw={method:fv('dpM'),at:new Date().toISOString(),size};
      if(!(FORMATS[ev.format]||{}).team&&ev.format!=='split'){ Object.assign(ev,{game:'bestball',format:'bestball',teamSize:size,count:1}); toast(`Partners drawn — the event is now best ball (1 of ${size}); change the game in Details if you want another team format`); }
      else { ev.teamSize=size; toast('Partners drawn'); }
      golfSave(ev); return undefined; }});
}

/* ============ Step 2 · Flights ============ */
function gFlights(el,ev){
  const t=evTourney(ev), all=evPlayers(ev), g=golfData();
  const teams=all.some(x=>x.p.team)||evTeam(ev);
  const F=ev.flights||{count:0,names:[]};
  if(!all.length){ el.innerHTML=`<div class="card"><div class="empty"><b>No players yet</b><span>Import or add the field first.</span><button class="btn pri" id="flToField">Go to Field</button></div></div>`; $('flToField').onclick=()=>{ view.getab='field'; render(); }; return; }
  if(t) return gFlightsT(el,ev,t,all);   // a tournament's flights are set once for every round
  const withH=all.map(x=>({...x,h:hcpOf(ev,x.p,x.grp)}));
  const noIdx=withH.filter(x=>x.h.idx==null), noRate=withH.filter(x=>x.h.idx!=null&&x.h.ch==null);
  const missingTees=[...new Set(noRate.map(x=>`${courseById(courseFor(ev,x.p,x.grp))?.name.replace(' Course','')} ${x.p.tee||ev.defaultTee} (${(x.p.set||'M')==='W'?'women':'men'})`))];
  const cur=F.count?F.names.map(n=>({n,ps:withH.filter(x=>x.p.flight===n)})):[];
  const val=x=>F.basis==='index'?x.h.idx:x.h.ch;
  el.innerHTML=`<div class="card pad" style="display:flex;flex-direction:column;gap:14px">
    <div><h2 class="h2">Flights</h2><span class="muted">${F.count>1?`${F.count} flights`:F.count?'One flight — everyone competes together':'Who competes against whom. One flight puts the whole field together; more split it by handicap.'}</span></div>
    <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-end">
      <div class="fld" style="width:150px"><label class="lbl" for="flN">How many flights</label><select class="inp" id="flN">${[1,2,3,4,5,6,7,8,9,10].map(n=>`<option value="${n}"${(F.count||1)===n?' selected':''}>${n===1?'One flight':n+' flights'}</option>`).join('')}</select></div>
      <div class="fld" style="width:230px"><label class="lbl" for="flB">Fill by</label><select class="inp" id="flB"><option value="course"${F.basis!=='index'?' selected':''}>Course handicap (rating & slope)</option><option value="index"${F.basis==='index'?' selected':''}>Handicap Index</option></select></div>
      ${teams?`<div class="fld" style="width:220px"><label class="lbl" for="flU">Flight</label><select class="inp" id="flU"><option value="team"${F.unit!=='player'?' selected':''}>Teams (combined handicap)</option><option value="player"${F.unit==='player'?' selected':''}>Individual players</option></select></div>`:''}
      <div class="fld" style="width:120px"><label class="lbl" for="flG">Players per group</label><select class="inp" id="flG">${[2,3,4,5,6].map(n=>`<option value="${n}"${(F.groupSize||4)===n?' selected':''}>${n}</option>`).join('')}</select></div>
      <div class="fld" style="width:260px"><label class="lbl" for="flC">Courses</label><select class="inp" id="flC">${(g.courses.length>1?[['split',`Split flights between ${courseShort(g.courses[0].id)} and ${courseShort(g.courses[1].id)}`]]:[]).concat(g.courses.map(c=>[c.id,'All on '+courseShort(c.id)])).map(([v,l])=>`<option value="${v}"${(F.courses||(g.courses.length>1?'split':g.courses[0].id))===v?' selected':''}>${esc(l)}</option>`).join('')}</select></div>
      <button class="btn pri" id="flGo">${F.count?'Re-flight':'Set flights'}</button>${F.count?`<button class="btn" id="flClear">Remove flights</button>`:''}
    </div>
    <p class="hint" style="margin:0">Lowest handicaps go to Flight A. Flights are sized in whole groups${teams?' — an even number of teams, two per foursome':''} — so groups never mix flights; group counts differ by at most one. Each flight is placed on one course, and everyone is rated on the course they’ll play. Course handicap = Index × Slope ÷ 113 + (Course Rating − Par), with the event’s handicap allowances for net.</p>
    ${noIdx.length?`<div class="banner">${noIdx.length} player${noIdx.length===1?' has':'s have'} no Handicap Index: ${esc(noIdx.slice(0,8).map(x=>x.p.name).join(', '))}${noIdx.length>8?'…':''}. Add it on the Field tab${F.count===1?'':', or they won’t be placed when there is more than one flight'}.</div>`:''}
    ${noRate.length&&F.basis!=='index'?`<div class="banner">No course rating/slope for ${esc(missingTees.join(', '))}. Enter it on Golf → Courses, or fill by Handicap Index.</div>`:''}
  </div>
  ${cur.length?`${(()=>{ const P=flightPlan(ev); const byC={}; F.names.forEach(n=>{ const p=P[n]; (byC[p.course]=byC[p.course]||[]).push(p.start); });
      const clash=Object.entries(byC).filter(([,s])=>s.includes('tee')&&s.includes('shotgun')).map(([c])=>courseById(c).name);
      const anyTee=F.names.some(n=>P[n].start==='tee'), PC=`84px 160px 150px 150px ${anyTee?'90px 80px ':''}minmax(0,1fr)`;   // a shotgun has a time and nothing else
      return `<div class="card" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">Course &amp; start by flight</h2><span class="muted">Pick where each flight plays and how it starts. Changes apply when you build groups.</span></div></div>
      <div class="tw"><div class="t" style="min-width:760px"><div class="tr th" style="grid-template-columns:${PC}"><span>Flight</span><span>Course</span><span>Start</span><span>${F.names.every(n=>P[n].start==='tee')?'First tee time':anyTee?'Start time':'Shotgun time'}</span>${anyTee?'<span>Gap (min)</span><span>Off hole</span>':''}<span></span></div>
      ${F.names.map(n=>{ const p=P[n], ng=Math.ceil(withH.filter(x=>x.p.flight===n).length/(F.groupSize||4)), tee=p.start==='tee';
        return `<div class="tr num" style="grid-template-columns:${PC}"><b>${F.count===1?'Everyone':'Flight '+n}</b>
          <select class="inp" data-fp="${n}|course" aria-label="Flight ${n} course">${golfData().courses.map(c=>`<option value="${c.id}"${c.id===p.course?' selected':''}>${esc(c.name)}</option>`).join('')}</select>
          <select class="inp" data-fp="${n}|start" aria-label="Flight ${n} start"><option value="shotgun"${!tee?' selected':''}>Shotgun</option><option value="tee"${tee?' selected':''}>Tee times</option></select>
          ${tee?`<input class="inp num" type="time" data-fp="${n}|first" value="${esc(p.first)}" aria-label="Flight ${n} first tee time">`:`<input class="inp num" type="time" data-fp="${n}|at" value="${esc(p.at||'')}" aria-label="Flight ${n} shotgun time">`}
          ${anyTee?(tee?`<input class="inp num r" data-fp="${n}|gap" value="${esc(p.gap)}" inputmode="numeric" aria-label="Flight ${n} minutes between groups">
          <select class="inp" data-fp="${n}|hole" aria-label="Flight ${n} starting hole"><option value="1"${+p.hole!==10?' selected':''}>1</option><option value="10"${+p.hole===10?' selected':''}>10</option></select>`:'<span class="muted">—</span><span class="muted">—</span>'):''}
          <span class="muted" style="font-size:12.5px">${tee?`${ng} groups · ${fmtTime(p.first)}–${fmtTime(addMin(p.first,Math.max(0,ng-1)*(+p.gap||8)))}`:`${ng} groups${p.at?' · shotgun at '+fmtTime(p.at):''} · holes are set on the Groups step`}</span></div>`; }).join('')}</div></div>
      ${clash.length?`<div class="banner" style="margin:12px 22px 18px">${esc(clash.join(' and '))} has both a shotgun and tee times — make sure the tee times go off after the shotgun groups clear the first tee.</div>`:''}</div>`; })()}`:''}
  ${cur.length>1?`<div class="grid ${cur.length>=4?'g4':cur.length===3?'g3':'g2'}">${cur.map(f=>{ const vs=f.ps.map(val).filter(v=>v!=null).sort((a,b)=>a-b); const cs=[...new Set(f.ps.map(x=>courseFor(ev,x.p,x.grp)))];
    return `<div class="card" style="overflow:hidden"><div class="cardhead" style="padding-bottom:10px"><div><h2 class="h2">Flight ${f.n}</h2><span class="muted">${f.ps.length} players${teams?' · '+new Set(f.ps.map(x=>x.p.team||x.p.id)).size+' teams':''}${vs.length?` · ${F.basis==='index'?'Index':'CH'} ${fmtH(vs[0],F.basis)}–${fmtH(vs[vs.length-1],F.basis)}`:''} · ${cs.map(c=>courseById(c)?.name.replace(' Course','')).join(' + ')}</span></div></div>
      ${f.ps.sort((a,b)=>(val(a)??99)-(val(b)??99)).map(x=>`<div class="tr num" style="grid-template-columns:minmax(0,1fr) 44px 58px;min-height:40px;font-size:13px"><span class="trunc">${esc(x.p.name)}</span><span class="r muted">${fmtH(val(x),F.basis)}</span><select class="inp" data-mv="${x.p.id}" aria-label="Move ${esc(x.p.name)}" style="height:30px;padding:0 4px;font-size:12px">${F.names.map(n=>`<option${n===f.n?' selected':''}>${n}</option>`).join('')}</select></div>`).join('')}</div>`; }).join('')}</div>
   ${withH.some(x=>!x.p.flight)?`<p class="hint">${withH.filter(x=>!x.p.flight).length} players aren’t in a flight (no handicap). Add their index and re-flight.</p>`:''}`:''}
  ${stepNav(ev,'flights')}`;
  wireStepNav(el);
  $('flGo').onclick=()=>{ const n=parseInt(fv('flN'),10)||1;
    const basis=fv('flB'), unit=teams?fv('flU'):'player', gsize=+fv('flG')||4, cmode=fv('flC');
    const us0=flightUnits(ev,basis,unit), sz={}; us0.forEach(u=>sz[u.members.length]=(sz[u.members.length]||0)+1); const tsz=+Object.entries(sz).sort((a,b)=>b[1]-a[1])[0]?.[0]||1;
    const per=Math.max(1,Math.round(gsize/tsz));
    let plan=planFlights(ev,n,basis,unit,per,p=>cmode==='split'?'':cmode), groups=buildFlightGroups(ev,plan,per,cmode,'shotgun');
    if(basis==='course'){ for(let pass=0;pass<3;pass++){ const cmap=new Map(groups.flatMap(x=>x.players.map(p=>[p.id,x.course])));
      const next=planFlights(ev,n,basis,unit,per,p=>cmap.get(p.id)); const ng=buildFlightGroups(ev,next,per,cmode,'shotgun');
      const same=ng.every(x=>x.players.every(p=>cmap.get(p.id)===x.course)); plan=next; groups=ng; if(same) break; } }
    const courseOf=groups.courseOf;
    const flat=plan.flights.map(f=>`<div class="mr num" style="grid-template-columns:70px minmax(0,1fr) 110px"><b>Flight ${f.name}</b><div class="cell2"><span>${f.units.length} ${unit==='team'?'teams':'players'} · ${f.units.reduce((a,u)=>a+u.members.length,0)} players</span><small>${Math.ceil(f.units.length/per)} group${Math.ceil(f.units.length/per)===1?'':'s'} · ${courseById(courseOf[f.name])?.name||''}</small></div><span class="r muted">${fmtH(f.units[0]?.val,basis)} – ${fmtH(f.units[f.units.length-1]?.val,basis)}</span></div>`).join('');
    openDrawer({kicker:ev.name+' · Flights',title:plan.flights.length>1?`${plan.flights.length} flights`:'One flight',saveLabel:'Set flights',
      body:`<p style="margin:0">${plan.flights.length>1?`Filled by ${basis==='index'?'Handicap Index':'course handicap'}${unit==='team'?', teams kept together (combined handicap)':''}, lowest in Flight A.`:'Everyone competes together in one flight.'}</p><div class="mini">${flat}</div>
        ${plan.ties.length?`<div class="banner">Tied handicaps sit on both sides of a split: ${esc(plan.ties.join('; '))}. Broken alphabetically — move anyone by hand after.</div>`:''}
        ${plan.missing.length?`<div class="banner">${plan.missing.length} ${unit==='team'?'team':'player'}${plan.missing.length===1?'':'s'} without a handicap won’t be flighted: ${esc(plan.missing.slice(0,6).map(u=>u.label).join(', '))}${plan.missing.length>6?'…':''}.</div>`:''}
        ${ev.groups.length?'<p class="hint">Flights don’t move anyone between groups — build groups from flights on the next step.</p>':''}`,
      save:()=>{ evPlayers(ev).forEach(({p})=>{ p.flight=''; }); plan.flights.forEach(f=>f.units.forEach(u=>u.members.forEach(x=>{ x.p.flight=f.name; })));
        const old=(ev.flights&&ev.flights.plan)||{};
        ev.flights={count:plan.flights.length,names:plan.flights.map(f=>f.name),basis,unit,groupSize:gsize,perGroup:per,courses:cmode,courseOf,at:new Date().toISOString(),
          plan:Object.fromEntries(plan.flights.map(f=>[f.name,Object.assign({start:'shotgun',first:'08:30',gap:8,hole:1},old[f.name]||{},{course:courseOf[f.name]})]))};
        if(plan.flights.length>1&&ev.scoring!=='net'&&confirm('Rank the leaderboard by net score? (Flighted events usually do.)')) ev.scoring='net';
        golfSave(ev); toast(plan.flights.length>1?`${plan.flights.length} flights set`:'One flight set'); }}); };
  const clr=$('flClear'); if(clr) clr.onclick=()=>{ if(!confirm('Remove all flights?')) return; evPlayers(ev).forEach(({p})=>{ p.flight=''; }); ev.flights={count:0,names:[]}; golfSave(ev); render(); };
  el.querySelectorAll('[data-fp$="|course"]').forEach(wireCourseSelect);
  el.querySelectorAll('[data-fp]').forEach(inp=>inp.onchange=()=>{ const [n,k]=inp.dataset.fp.split('|'); const P=flightPlan(ev);
    let v=inp.value; if(k==='gap'){ v=Math.max(1,Math.min(30,parseInt(v,10)||8)); } if(k==='hole') v=+v; P[n][k]=v; flightPlan(ev); golfSave(ev); render(); });
  el.querySelectorAll('[data-mv]').forEach(s=>s.onchange=()=>{ const x=all.find(y=>y.p.id===s.dataset.mv); const mates=F.unit==='team'&&x.p.team?all.filter(y=>y.p.team===x.p.team):[x];
    mates.forEach(y=>{ y.p.flight=s.value; }); golfSave(ev); render(); if(mates.length>1) toast(mates.map(y=>y.p.name).join(' & ')+' moved to Flight '+s.value); });
}

/* a tournament's flights: set once on the tournament (t.flights), pushed to every round's event the moment they change */
function gFlightsT(el,ev,t,all){
  const F=ev.flights||{count:0,names:[]}, TF=t.flights&&t.flights.count?t.flights:null, ts=t.teamSize||1;
  const withH=all.map(x=>({...x,h:hcpOf(ev,x.p,x.grp)}));
  const cur=F.count>1?F.names.map(n=>({n,ps:withH.filter(x=>x.p.flight===n)})):[], loose=F.count>1?withH.filter(x=>!x.p.flight):[];
  el.innerHTML=`${TF&&!F.count?`<div class="banner" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><span style="flex:1 1 280px">${esc(t.name)} has ${TF.count>1?TF.count+' flights':'one flight'} set, but this round has not taken them yet.</span><button class="btn sm pri" id="flUseT">Use them here</button></div>`:''}
  ${flightsCard(t)}
  ${cur.length?`<div class="grid ${cur.length>=4?'g4':cur.length===3?'g3':'g2'}">${cur.map(f=>{ const vs=f.ps.map(x=>x.h.idx).filter(v=>v!=null).sort((a,b)=>a-b);
    return `<div class="card" style="overflow:hidden"><div class="cardhead" style="padding-bottom:10px"><div><h2 class="h2">Flight ${f.n}</h2><span class="muted">${f.ps.length} players${ts>1?' · '+new Set(f.ps.map(x=>x.p.team||x.p.id)).size+' teams':''}${vs.length?` · Index ${fmtH(vs[0],'index')}–${fmtH(vs[vs.length-1],'index')}`:''}</span></div></div>
      ${f.ps.sort((a,b)=>(a.h.idx??99)-(b.h.idx??99)).map(x=>`<div class="tr num" style="grid-template-columns:minmax(0,1fr) 44px 58px;min-height:40px;font-size:13px"><span class="trunc">${esc(x.p.name)}</span><span class="r muted">${fmtH(x.h.idx,'index')}</span><select class="inp" data-tmv="${x.p.id}" aria-label="Move ${esc(x.p.name)}" style="height:30px;padding:0 4px;font-size:12px">${F.names.map(n=>`<option${n===f.n?' selected':''}>${n}</option>`).join('')}</select></div>`).join('')}</div>`; }).join('')}</div>`:''}
  ${loose.length?`<p class="hint">${loose.length} player${loose.length===1?' isn’t':'s aren’t'} in a flight (no Handicap Index): ${esc(loose.slice(0,6).map(x=>x.p.name).join(', '))}${loose.length>6?'…':''}. Add the index on the Field step and set the flights again.</p>`:''}
  ${stepNav(ev,'flights')}`;
  wireFlightsCard(el,t); wireStepNav(el);
  const useT=$('flUseT'); if(useT) useT.onclick=()=>{ applyFlightsAll(t); persist(); render(); toast('Flights applied'); };
  el.querySelectorAll('[data-tmv]').forEach(s=>s.onchange=()=>{ const x=all.find(y=>y.p.id===s.dataset.tmv), k=ts>1?x.p.team:x.p.memberId; if(!k){ s.value=x.p.flight; toast('Guests are moved on the Field step'); return; }
    t.flights.of[k]=s.value; applyFlightsAll(t); persist(); render(); const mates=ts>1?all.filter(y=>y.p.team===x.p.team):[x]; if(mates.length>1) toast(mates.map(y=>y.p.name).join(' & ')+' moved to Flight '+s.value); });
}

/* ---------- the steps of an event: Field → Flights → Teams (team formats) → Groups ---------- */
const needsTeams=ev=>!ev.gameId&&evTeam(ev)&&teamSizeOf(ev)>=2;
const evTourney=ev=>ev&&ev.tournamentId?(db.tournaments.find(x=>x.id===ev.tournamentId)||null):null;
/* ---- The tees handicaps are figured from: ONE choice for the whole event — on a tournament, for every round (the owner, Dec 9:
   "we should select what tees are for handicaps for the tournament"). The event's Default tee used to be only what a NEW player
   got, so changing it left the 72 already in the field where they were. One player can still differ: tap them on the Field step. */
function evCourseIds(ev){ const t=evTourney(ev), F=ev.flights||{}, ids=new Set(ev.groups.map(g=>g.course)); Object.values(F.courseOf||{}).forEach(x=>ids.add(x)); if(F.courses&&F.courses!=='split') ids.add(F.courses); if(!ids.size) ids.add(ev.defaultCourse||(t&&t.course)||homeCourseId()); return [...ids].filter(Boolean); }
function teeNamesFor(ids,keep){ const out=[]; (ids||[]).forEach(id=>{ const c=courseById(id); ((c&&c.tees)||[]).forEach(tt=>{ if(!out.includes(tt.name)) out.push(tt.name); }); }); if(!out.length) out.push('White'); if(keep&&!out.includes(keep)) out.push(keep); return out; }
function hcpTeeOf(ev){ const s=[...new Set(evPlayers(ev).map(x=>x.p.tee||ev.defaultTee||'White'))]; return s.length===1?s[0]:s.length?'':(ev.defaultTee||'White'); }   // '' = the players are on different tees
function hcpTeeEvents(ev,t){ t=t||evTourney(ev); const evs=t&&typeof tournamentRounds==='function'?tournamentRounds(t).map(roundEvent).filter(Boolean):[]; if(ev&&!evs.includes(ev)) evs.push(ev); return evs; }
function setHcpTee(ev,tee,t){ t=t||evTourney(ev); const evs=hcpTeeEvents(ev,t), was=evs.map(e=>({e,d:e.defaultTee,ps:evPlayers(e).map(x=>[x.p,x.p.tee])})), had=t&&('hcpTee' in t), tWas=t?t.hcpTee:null;
  evs.forEach(e=>{ e.defaultTee=tee; evPlayers(e).forEach(x=>{ x.p.tee=tee; }); }); if(t) t.hcpTee=tee; evs.forEach(e=>golfSave(e)); if(!evs.length) persist();
  return ()=>{ was.forEach(w=>{ w.e.defaultTee=w.d; w.ps.forEach(([p,v])=>{ if(v===undefined) delete p.tee; else p.tee=v; }); }); if(t){ if(had) t.hcpTee=tWas; else delete t.hcpTee; } was.forEach(w=>golfSave(w.e)); if(!was.length) persist(); render(); }; }
/* ---- The tee box challenge: so many holes from each tee box, on each nine or over the round ("1 gold 3 red 3 white and two blue on each
   side"). It changes no handicap — it is a rule: the rules sheet prints it and the scorecards then carry every tee's yardages.
   t.teeMix = {per:'nine'|'round', tees:[{name,n}]} */
const TEE_WORDS={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
function parseTeeMix(s,courseIds){ const names=teeNamesFor(courseIds||[]), out=[], re=/(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*[x×]?\s*([a-z][a-z\/]*)/gi; let m;
  while((m=re.exec(String(s||'')))){ const n=+m[1]||TEE_WORDS[m[1].toLowerCase()]||0, raw=m[2]; if(!n||/^(tees?|holes?|per|each|on|and)$/i.test(raw)) continue; const hit=names.find(x=>x.toLowerCase()===raw.toLowerCase()), name=hit||raw.charAt(0).toUpperCase()+raw.slice(1).toLowerCase(); const ex=out.find(x=>x.name===name); if(ex) ex.n+=n; else out.push({name,n}); }
  return out; }
function teeMixOf(t){ const m=t&&t.teeMix; return m&&Array.isArray(m.tees)&&m.tees.length?m:null; }
function teeMixText(m,sep){ return m?m.tees.map(x=>x.n+' '+x.name).join(sep||', '):''; }
const teeMixPer=m=>m&&m.per==='round'?'over the round':'on each nine';
/* ---- The rule sheet typed in Tournament details, read as sections: a line in capitals (or starting with #) is a heading, every other
   line a rule; "Hole #7 - Worst Drive: Use the team's worst drive…" keeps what is before the colon as the rule's name. */
function ruleIsHead(l){ return /^#\s*\S/.test(l)||(/[A-Z]{3}/.test(l)&&!/[a-z]/.test(l)&&l.length<=64); }
function ruleBlocks(text){ const out=[]; let cur=null; String(text||'').split('\n').map(x=>x.trim()).filter(Boolean).forEach(l=>{ if(ruleIsHead(l)){ cur={h:l.replace(/^#\s*/,''),items:[]}; out.push(cur); return; } if(!cur){ cur={h:'',items:[]}; out.push(cur); }
    const body=l.replace(/^[-•*]\s*/,''), m=body.match(/^(.{2,60}?):\s+(\S.*)$/); cur.items.push(m?{label:m[1],text:m[2]}:{label:'',text:body}); }); return out; }
function ruleBlocksHTML(text){ return ruleBlocks(text).map(b=>`${b.h?`<div class="lbl" style="margin-top:8px">${esc(b.h)}</div>`:''}${b.items.length?`<ul style="margin:4px 0 0;padding-left:20px">${b.items.map(i=>`<li>${i.label?`<b>${esc(i.label)}:</b> `:''}${esc(i.text)}</li>`).join('')}</ul>`:''}`).join(''); }
function evSteps(ev){ const s=ev.gameId?[['field','Players'],['groups','Groups']]:[['field','Field'],['flights','Flights']].concat(needsTeams(ev)?[['teams','Teams']]:[],[['groups','Groups']]);
  return s.map(([k,l],i)=>[k,(i+1)+' · '+l]).concat([['board','Leaderboard']]); }
/* where the set-up stands: the first step that still needs doing */
function evNextStep(ev){ if(!evPlayers(ev).length) return 'field'; if(ev.groups.length&&!(ev.pool||[]).length) return 'groups';
  if(needsTeams(ev)&&!teamUnits(ev).multi.length) return ev.flights&&ev.flights.count?'teams':'flights'; return ev.gameId||(ev.flights&&ev.flights.count)||needsTeams(ev)?'groups':'flights'; }
function stepNav(ev,here){ const ks=evSteps(ev).map(x=>x[0]), nx=ks[ks.indexOf(here)+1]; return nx&&nx!=='board'?`<div style="display:flex;justify-content:flex-end"><button class="btn pri" data-step="${nx}">Next: ${nx} ${I.chev}</button></div>`:''; }
function wireStepNav(el){ el.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{ view.getab=b.dataset.step; render(); window.scrollTo(0,0); }); }

/* ============ Step 3 · Teams ============
   A team is the `team` key its players share. On a tournament's event the team lives on the tournament's field (one team for
   every round, the number shown on the Field tab and at check-in), so every change is written there and pushed to each
   round's event; on a Golf event of its own it lives on the event's players. */
const teamNo=k=>/^[A-Z]+\d+$/.test(k||'')?+k.replace(/^[A-Z]+/,''):NaN;
function teamUnits(ev){ const m=new Map(); evPlayers(ev).forEach(x=>{ const k=x.p.team||('solo:'+x.p.id); (m.get(k)||m.set(k,[]).get(k)).push(x); });
  const us=[...m.entries()].map(([key,members])=>({key,members})), multi=us.filter(u=>u.members.length>1).sort((a,b)=>(teamNo(a.key)||1e9)-(teamNo(b.key)||1e9));
  multi.forEach((u,i)=>{ u.n=isFinite(teamNo(u.key))?teamNo(u.key):i+1; });
  return {multi,solo:us.filter(u=>u.members.length<2)}; }
function syncTeamsAll(t){ tournamentRounds(t).forEach(r=>{ const e=roundEvent(r); if(!e) return; syncRoundEvent(t,e); if(t.flights&&t.flights.count&&e.flights&&e.flights.count) applyFlights(t,e); publishEvent(e); }); }
/* list = [[player,…],…] (the event's player objects): each inner list becomes a team (a list of one puts that player on
   their own). Everyone not named keeps the team they have. */
function writeTeams(ev,list){
  const t=evTourney(ev), moving=new Set(list.flat().map(p=>p.id));
  if(list.some(x=>x.length>1)){ if(t) t.teamsBuilt=true; else ev.teamsBuilt=true; }   // teams made here, not at sign-up: Reset setup offers to clear them
  if(t){ const tsOld=t.teamSize||1, fl=t.flights&&t.flights.count&&t.flights.of?new Map(t.field.map(f=>[f.id,t.flights.of[tsOld>1?'T'+(f.team||0):f.memberId]])):null;
    if(tsOld<2) t.teamSize=Math.max(2,teamSizeOf(ev));   // a tournament whose round is a team format is a team tournament
    const byM=new Map(t.field.filter(f=>f.memberId).map(f=>[f.memberId,f])), mids=new Set(list.flat().map(p=>p.memberId).filter(Boolean));
    const held=new Set(t.field.filter(f=>!mids.has(f.memberId)).map(f=>f.team||0)); let n=0;
    list.forEach(team=>{ do{ n++; }while(held.has(n)); team.forEach(p=>{ const f=byM.get(p.memberId); if(f) f.team=n; p.team='T'+n; }); });
    if(fl){ const of={}; t.field.forEach(f=>{ const k='T'+(f.team||0), v=fl.get(f.id); if(v&&!of[k]) of[k]=v; }); t.flights.of=of; t.flights.unit='team'; }
    syncTeamsAll(t); return; }
  const held=new Set(evPlayers(ev).filter(x=>!moving.has(x.p.id)).map(x=>x.p.team).filter(Boolean)); let n=0;
  list.forEach(team=>{ if(team.length<2){ team.forEach(p=>{ p.team=''; }); return; } let k; do{ k='D'+(++n); }while(held.has(k)); team.forEach(p=>{ p.team=k; }); });
}
/* one team's members, by hand: the players named join team `key` (or a new team), anyone dropped goes back on their own */
function setTeam(ev,key,members,was){
  const t=evTourney(ev), keep=new Set(members.map(p=>p.id)), out=(was||[]).filter(p=>!keep.has(p.id)).concat(members.length===1?members:[]);
  if(out.length) writeTeams(ev,out.map(p=>[p]));
  if(members.length<2) return;
  if(t&&/^T\d+$/.test(key||'')){ const num=+key.slice(1), byM=new Map(t.field.filter(f=>f.memberId).map(f=>[f.memberId,f])); members.forEach(p=>{ const f=byM.get(p.memberId); if(f) f.team=num; p.team=key; }); syncTeamsAll(t); }
  else if(!t&&key) members.forEach(p=>{ p.team=key; });
  else writeTeams(ev,[members]);
}
/* ---------- Reset setup (the Field step and a tournament's Field tab) ----------
   The owner, Dec 9, 2026: "reset the tournament and clear it out of any groups, etc. That way I can walk through with the pro on
   setting it up from scratch." It clears what was BUILT on the field — groups (with their IDs), teams made in the builder, flights —
   on every round of a tournament, and never the field itself. Sponsors' teams, TBD seats and teams that signed up together stay.
   Scores are only cleared when ticked (they are keyed by player, so they come back with the next groups otherwise). */
function setupState(t,ev){
  const evs=t?tournamentRounds(t).map(roundEvent).filter(Boolean):[ev];
  const S={evs,players:t?t.field.filter(f=>!f.tbd).length:evPlayers(ev).length,groups:evs.reduce((n,e)=>n+e.groups.length,0),teams:0,kept:0,breakable:new Set(),flights:0,scores:0,built:false};
  if(t){ const by=new Map(); t.field.forEach(f=>{ const k=f.team||0; (by.get(k)||by.set(k,[]).get(k)).push(f); });
    by.forEach((fs,n)=>{ if(fs.length<2) return; const reg={}; fs.forEach(f=>{ if(f.reg&&f.reg.id) reg[f.reg.id]=(reg[f.reg.id]||0)+1; });
      if(fs.some(f=>f.tbd||f.sponsorId)||Object.values(reg).some(c=>c>1)) S.kept++; else S.breakable.add(n); });
    S.teams=(t.teamSize||1)>1?S.breakable.size:0; S.flights=t.flights&&t.flights.count||0; S.built=!!t.teamsBuilt||evs.some(e=>e.draw); }
  else { S.teams=teamUnits(ev).multi.length; S.flights=ev.flights&&ev.flights.count||0; S.built=true; }
  S.scores=evs.reduce((n,e)=>n+Object.values(scoresFor(e)).reduce((k,m)=>k+Object.values(m||{}).filter(v=>v!=null).length,0),0);
  S.any=S.groups+S.teams+S.flights+S.scores+S.players>0; return S;
}
const canResetSetup=(t,ev)=>!(ev&&ev.gameId)&&setupState(t,ev).any;
function resetSetup(t,ev){
  if(!t&&ev) t=evTourney(ev);
  let S=setupState(t,ev); const evs=S.evs, many=evs.length>1, pl=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
  const row=(id,on,head,txt,dis)=>`<label class="check" style="align-items:flex-start;margin-top:12px${dis?';opacity:.55':''}"><input type="checkbox" id="${id}"${on&&!dis?' checked':''}${dis?' disabled':''}><span><b>${head}</b><br><span class="muted" style="font-size:13px">${txt}</span></span></label>`;
  const body=()=>`<p class="muted" style="font-size:13.5px">Clears what was built on top of the field so ${esc(t?t.name:ev.name)} can be set up from the start${many?` — on all ${evs.length} rounds`:''}. <b>The ${pl(S.players,'player')} in the field stay</b>${t?', with their entry fees and sign-up answers':''} — unless you tick Players at the bottom.</p>
    ${row('rsG',true,`Groups${S.groups?' — '+S.groups:''}`,S.groups?`Every group, its starting hole and tee time. The group IDs go with them: scoring links and printed cards for these groups stop working.`:'No groups have been built.',!S.groups)}
    ${row('rsT',S.built,`Teams${S.teams?' — '+S.teams:''}`,S.teams?`Each player goes back on their own.${S.kept?` ${pl(S.kept,'team')} stay: sponsors’ teams and teams that signed up together.`:''}${S.built?'':' These teams came with the field (a roster import or sign-ups) — tick this only if you mean to pair everyone again.'}`:(S.kept?`Nothing to clear — the ${pl(S.kept,'team')} here are sponsors’ teams or signed up together, and stay.`:'No teams have been made.'),!S.teams)}
    ${row('rsF',true,`Flights${S.flights>1?' — '+S.flights:''}`,S.flights>1?`The flights, who is in each, and their courses and starts.`:S.flights?'The one flight everyone is in, with its course, start and start time.':'No flights have been set.',!S.flights)}
    ${S.scores?row('rsS',false,`Scores — ${S.scores} hole${S.scores===1?'':'s'} entered`,`Leave this off to keep them: scores belong to the player and come back with the next groups. Ticked, they are deleted for good — that part cannot be undone.`,false):''}
    ${S.players?`<div style="border-top:1px solid var(--line);margin-top:16px"></div>`+row('rsP',false,`Players — remove all ${S.players} from the field`,`Start with an empty field. ${t?'Their entry-fee marks, sign-up answers and check-ins go with them, and so do':'It takes'} the groups, teams, flights and scores${t?'':' with it'}. The people stay in ${isClub()?'the Directory':'Members'}${t&&S.kept?'; sponsors’ seats go back to TBD':''}.`,false):''}`;
  openDrawer({kicker:t?t.name:ev.name,title:'Reset setup',saveLabel:'Reset',body:`<div id="rsBody">${body()}</div>`,
    wire(r){ r.addEventListener('change',e=>{ if(!e.target||e.target.id!=='rsP') return; const on=e.target.checked; ['rsG','rsT','rsF','rsS'].forEach(id=>{ const c=$(id); if(!c) return; if(on){ c.dataset.was=c.checked?'1':''; c.dataset.dis=c.disabled?'1':''; c.checked=true; c.disabled=true; } else { c.checked=!!c.dataset.was; c.disabled=!!c.dataset.dis; if(c.disabled) c.checked=false; } }); });
      if(CLOUD&&sessionOK&&!KEYMODE) Promise.all(evs.map(e=>fetchScores(e))).then(()=>{ const b=$('rsBody'); if(!b) return; const n=setupState(t,ev).scores; if(n===S.scores) return;   // scores the hub had not loaded yet
          const keep=['rsG','rsT','rsF','rsP'].map(id=>$(id)&&$(id).checked); if(keep[3]) return; S=setupState(t,ev); b.innerHTML=body(); ['rsG','rsT','rsF'].forEach((id,i)=>{ const c=$(id); if(c&&!c.disabled) c.checked=keep[i]; }); },()=>{}); },
    save(){ const on=id=>{ const c=$(id); return !!(c&&c.checked&&!c.disabled); }, o={groups:on('rsG'),teams:on('rsT'),flights:on('rsF'),scores:on('rsS'),players:on('rsP')};
      if(o.players){ if(!confirm(`Remove all ${pl(S.players,'player')} from the field${S.scores?` and delete ${S.scores} score${S.scores===1?'':'s'}`:''}?${S.scores?' The scores cannot be brought back.':''}`)) return false; o.scores=S.scores>0; }
      else { if(!o.groups&&!o.teams&&!o.flights&&!o.scores){ toast('Nothing ticked'); return false; }
        if(o.scores&&!confirm(`Delete ${S.scores} score${S.scores===1?'':'s'}? This cannot be undone.`)) return false; }
      const undo=doResetSetup(t,ev,o), did=o.players?['the field']:[o.groups&&'groups',o.teams&&'teams',o.flights&&'flights',o.scores&&'scores'].filter(Boolean);
      if(view.page==='golf') view.getab='field';
      setTimeout(()=>toast(o.players?`Field cleared — ${pl(S.players,'player')} removed`:`Setup reset — ${did.join(', ')} cleared`,o.scores?null:()=>{ undo(); persist(); render(); toast('Setup put back'); }),0); }});
}
/* does the reset; answers a function that puts back what it cleared (never the scores) */
function doResetSetup(t,ev,o){
  const evs=t?tournamentRounds(t).map(roundEvent).filter(Boolean):[ev];
  const snap={all:o.players&&t?clone(t.field):null,field:t?t.field.map(f=>[f.id,f.team]):null,flights:t&&t.flights?clone(t.flights):null,hadF:!!(t&&t.flights),built:t?t.teamsBuilt:ev.teamsBuilt,
    evs:evs.map(e=>({e,groups:clone(e.groups),pool:clone(e.pool||[]),flights:clone(e.flights||null),draw:e.draw?clone(e.draw):null}))};
  if(o.players){   // the whole field: every player out of every round (their scores with them); a sponsor's named seats go back to TBD
    evs.forEach(e=>{ evPlayers(e).forEach(x=>dropPlayerScores(e,x.p.id)); e.groups=[]; e.pool=[]; e.flights={count:0,names:[]}; delete e.draw; delete e.teamsBuilt; });
    if(t){ t.field=t.field.filter(f=>f.tbd); delete t.flights; delete t.teamsBuilt; (t.sponsors||[]).forEach(sp=>{ if(typeof sponsorTeamSync==='function') sponsorTeamSync(t,sp); }); }
    o={players:true}; }
  if(o.scores) evs.forEach(e=>{ evPlayers(e).forEach(x=>dropPlayerScores(e,x.p.id)); clearTees(e); });
  if(o.groups) evs.forEach(e=>{ e.pool=evPlayers(e).map(x=>x.p); e.groups=[]; if(e.flights) delete e.flights.holes; });
  if(o.flights){ if(t) delete t.flights; evs.forEach(e=>{ e.flights={count:0,names:[]}; evPlayers(e).forEach(x=>{ x.p.flight=''; }); }); }
  if(o.teams){
    if(t){ const S=setupState(t,null), ts=t.teamSize||1, F=t.flights&&t.flights.count&&t.flights.of?t.flights:null, was=F?new Map(t.field.map(f=>[f.id,F.of[ts>1?'T'+(f.team||0):f.memberId]])):null;
      const held=new Set(t.field.filter(f=>!S.breakable.has(f.team||0)).map(f=>f.team||0)); let n=0;
      t.field.map((f,i)=>[f,i]).filter(x=>S.breakable.has(x[0].team||0)).sort((a,b)=>(a[0].team||0)-(b[0].team||0)||a[1]-b[1]).forEach(x=>{ do{ n++; }while(held.has(n)); held.add(n); x[0].team=n; });
      if(was&&ts>1){ const of={}; t.field.forEach(f=>{ const v=was.get(f.id); if(v) of['T'+(f.team||0)]=v; }); F.of=of; }
      delete t.teamsBuilt; evs.forEach(e=>{ delete e.draw; syncRoundEvent(t,e); if(F) applyFlights(t,e); }); }
    else { evPlayers(ev).forEach(x=>{ x.p.team=''; }); delete ev.draw; delete ev.teamsBuilt; } }
  persist(); evs.forEach(e=>publishEvent(e));
  return ()=>{ if(t&&snap.all) t.field=snap.all;
    if(t){ const m=new Map(snap.field); t.field.forEach(f=>{ if(m.has(f.id)) f.team=m.get(f.id); }); if(snap.hadF) t.flights=snap.flights; else delete t.flights; if(snap.built) t.teamsBuilt=snap.built; }
    else if(snap.built) ev.teamsBuilt=snap.built;
    snap.evs.forEach(x=>{ const have=o.players?new Set(x.groups.flatMap(g=>g.players).concat(x.pool).map(p=>p.id)):new Set(evPlayers(x.e).map(y=>y.p.id)), back=new Set(x.groups.flatMap(g=>g.players).concat(x.pool).map(p=>p.id)), late=evPlayers(x.e).map(y=>y.p).filter(p=>!back.has(p.id));   // anyone added since stays, in the pool
      x.groups.forEach(g=>{ g.players=g.players.filter(p=>have.has(p.id)); }); x.e.groups=x.groups; x.e.pool=x.pool.filter(p=>have.has(p.id)).concat(late);
      if(x.flights) x.e.flights=x.flights; if(x.draw) x.e.draw=x.draw; if(t) syncRoundEvent(t,x.e); publishEvent(x.e); }); };
}
/* The Teams step shows and builds from each player's FULL Handicap Index (`raw`), never the tournament's adjusted one: the
   partner differential cap depends on who the partners are, so it cannot be what the teams are made from (the owner, Dec 9:
   "the team builder should show full index not adjusted tournament index"). */
let TSW=null;   // Swap players is on for this event: {ev, a: the first player picked | ''}
function gTeams(el,ev){
  const all=evPlayers(ev), size=Math.max(2,teamSizeOf(ev)), t=evTourney(ev), F=ev.flights||{}, U=teamUnits(ev);
  if(TSW&&(TSW.ev!==ev.id||!U.multi.length)) TSW=null; const swap=TSW, list=view.tmv!=='cards', selC=x=>swap&&swap.a===x.p.id?' sel':'';
  if(!all.length){ el.innerHTML=`<div class="card"><div class="empty"><b>No players yet</b><span>Import or add the field first.</span><button class="btn pri" id="tmToField">Go to Field</button></div></div>`; $('tmToField').onclick=()=>{ view.getab='field'; render(); }; return; }
  const idx=x=>hcpOf(ev,x.p,x.grp).raw, sum=u=>{ const v=u.members.map(idx); return v.every(a=>a!=null)?Math.round(v.reduce((a,b)=>a+b,0)*10)/10:null; };
  const full=U.multi.filter(u=>u.members.length===size).length, off=U.multi.filter(u=>u.members.length!==size), need=Math.ceil(all.length/size);
  const fOf=u=>{ const fs=[...new Set(u.members.map(m=>m.p.flight).filter(Boolean))]; return fs.length===1?fs[0]:fs.length?'mixed':''; };
  const canGroups=ev.groups.filter(g=>g.players.length>=2).length>=1;
  const card=u=>{ const s=sum(u), f=F.count>1?fOf(u):'', n=u.members.length;
    return `<div class="card click tmc" data-tm="${esc(u.key)}" data-tmn="${u.n}" style="overflow:hidden;cursor:pointer"><div class="cardhead" style="padding-bottom:8px"><div><h2 class="h2">Team ${u.n}</h2><span class="muted">${n===size?n+' players':`<span class="neg">${n} of ${size}</span>`}${s!=null?' · combined '+fmtH(s,'index'):''}</span></div><div class="actions">${f?`<span class="chip${f==='mixed'?' warn':' gold'}">${f==='mixed'?'Mixed flights':esc(f)}</span>`:''}<span class="ib">${I.edit}</span></div></div>
      ${u.members.slice().sort((a,b)=>(idx(a)??99)-(idx(b)??99)).map(x=>`<div class="tr num tmp${selC(x)}" data-tp="${x.p.id}" data-tpk="${esc(u.key)}" data-tpn="${esc(x.p.name)}" style="grid-template-columns:minmax(0,1fr) 54px;min-height:36px;font-size:13.5px"><span class="trunc"><span class="dh" aria-hidden="true">⋮⋮</span>${esc(x.p.name)}</span><span class="r muted">${idx(x)==null?'—':idxTxt(idx(x))}</span></div>`).join('')}</div>`; };
  /* the list: one line per team, the players across it lowest index first (the owner, Dec 9, with a photo of Golf Genius's pairings grid:
     "Having the team list look like a cleaner version of this… hit swap… and select the two players I want to swap") */
  const cols=Math.max(size,...U.multi.map(u=>u.members.length));
  const row=u=>{ const s=sum(u), f=F.count>1?fOf(u):'', n=u.members.length, ms=u.members.slice().sort((a,b)=>(idx(a)??99)-(idx(b)??99));
    return `<div class="tml-r" data-tm="${esc(u.key)}" data-tmn="${u.n}"><b class="tml-n">${u.n}</b><div class="tml-ps">${ms.map(x=>`<div class="tml-p tmp${selC(x)}" data-tp="${x.p.id}" data-tpk="${esc(u.key)}" data-tpn="${esc(x.p.name)}" title="${esc(x.p.name)}"><span class="dh" aria-hidden="true">⋮⋮</span><span class="trunc">${esc(x.p.name)}</span><small>${idx(x)==null?'—':idxTxt(idx(x))}</small></div>`).join('')}${Array.from({length:Math.max(0,size-n)},()=>'<div class="tml-e">open</div>').join('')}</div>
      <div class="tml-c"><span class="tml-cl">combined</span>${s!=null?`<b>${fmtH(s,'index')}</b>`:'<span class="muted">—</span>'}${n!==size?`<small class="neg">${n} of ${size}</small>`:''}${f?`<span class="chip${f==='mixed'?' warn':' gold'}">${f==='mixed'?'Mixed':esc(f)}</span>`:''}</div><span class="ib" aria-hidden="true">${I.edit}</span></div>`; };
  const pickA=swap&&swap.a?all.find(y=>y.p.id===swap.a):null, uOfP=p=>U.multi.find(u=>u.members.some(m=>m.p.id===p.id))||null;
  el.innerHTML=`<div class="toolbar"><div class="actions"><button class="btn${U.solo.length||!U.multi.length?' pri':''}" id="tmBuild">${U.multi.length?(U.solo.length?'Build the rest':'Re-draw teams'):'Build teams'}</button><button class="btn" id="tmAdd">${I.plus}Team by hand</button>${canGroups?`<button class="btn" id="tmGroups">Teams = the groups</button>`:''}${U.multi.length?`<button class="btn${swap?' pri':''}" id="tmSwap">${swap?'Done swapping':'Swap players'}</button><button class="btn" id="tmClear">Clear teams</button>`:''}</div>
    <span class="muted" style="margin-left:auto;font-size:13px">${U.multi.length?`${U.multi.length} team${U.multi.length===1?'':'s'}${full===U.multi.length?` of ${size}`:` · ${full} with all ${size}`} · ${all.length} players${U.solo.length?` · <span class="neg">${U.solo.length} not on a team</span>`:''}`:`${all.length} players make ${need} team${need===1?'':'s'} of ${size}`}</span></div>
  ${off.length?`<div class="banner">${off.length} team${off.length===1?' is':'s are'} not ${size} players: ${esc(off.slice(0,8).map(u=>'Team '+u.n+' ('+u.members.length+')').join(', '))}${off.length>8?'…':''}. Tap a team to change who is on it.</div>`:''}
  ${swap?`<div class="card tm-swapbar" id="tmSwapBar"><span>${pickA?`<b>${esc(pickA.p.name)}</b>${uOfP(pickA.p)?' · Team '+uOfP(pickA.p).n:' · not on a team'} — now tap the player to swap with`:'<b>Swap players</b> — tap the first player'}</span><button class="btn" id="tmSwapDone">Done</button></div>`:''}
  ${U.multi.length?`<div class="tm-top"><p class="muted tm-hint">${swap?'Tap two players on different teams and they trade places. Each swap can be undone.':'Drag a player onto another team to move them, or use <b>Swap players</b> and tap the two who trade places. Tap a team to edit it.'}</p><div class="seg" id="tmSeg"><button type="button" data-tview="list" class="${list?'on':''}">List</button><button type="button" data-tview="cards" class="${list?'':'on'}">Cards</button></div></div>
    <div class="${swap?'tm-swap':''}">${list?`<div class="card tml" style="--n:${cols};--nm:${Math.min(cols,3)}"><div class="tml-r tml-h"><span>Team</span><span>Players · lowest index first</span><span class="r">Combined</span><span></span></div>${U.multi.map(row).join('')}</div>`:`<div class="grid g3">${U.multi.map(card).join('')}</div>`}</div>`:`<div class="card"><div class="empty"><b>No teams yet</b><span>Every player is on their own. Build the teams of ${size} in one go — one from each handicap tier, balanced, or drawn at random${F.count>1?', inside each flight':''} — or put them together by hand.${t?' The teams are the tournament’s: the same for every round, numbered on its Field tab.':''}</span></div></div>`}
  ${U.multi.length&&!U.solo.length?`<div class="card tm-tray none" data-tmtray="1"><b>Not on a team</b> <span class="muted">— drop here to take a player off their team</span></div>`:''}
  ${U.solo.length&&U.multi.length?`<div class="card tm-tray${swap?' tm-swap':''}" data-tmtray="1" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">Not on a team</h2><span class="muted">${U.solo.length} player${U.solo.length===1?'':'s'} — drag one onto a team, tap one to start a team, or Build the rest</span></div></div>
    ${U.solo.map(u=>u.members[0]).sort((a,b)=>a.p.name.localeCompare(b.p.name)).map(x=>`<div class="tr num click tmp${selC(x)}" data-solo="${x.p.id}" data-tp="${x.p.id}" data-tpk="" data-tpn="${esc(x.p.name)}" style="grid-template-columns:minmax(0,1fr) 70px 54px 40px"><b class="trunc"><span class="dh" aria-hidden="true">⋮⋮</span>${esc(x.p.name)}</b><span class="muted">${F.count>1&&x.p.flight?'Flight '+esc(x.p.flight):''}</span><span class="r muted">${idx(x)==null?'—':idxTxt(idx(x))}</span><span class="ib">${I.plus}</span></div>`).join('')}</div>`:''}
  ${stepNav(ev,'teams')}`;
  wireStepNav(el);
  $('tmBuild').onclick=()=>buildTeams(ev); $('tmAdd').onclick=()=>editEventTeam(ev,null);
  const tg=$('tmGroups'); if(tg) tg.onclick=()=>{ const gs=ev.groups.filter(g=>g.players.length); if(!confirm(`Make each of the ${gs.length} groups a team? Everyone in a group becomes one team${U.multi.length?', replacing the teams there now':''}.`)) return;
    writeTeams(ev,gs.map(g=>g.players.slice())); golfSave(ev); render(); toast(`${gs.length} teams — one per group`); };
  const tc=$('tmClear'); if(tc) tc.onclick=()=>{ if(!confirm('Clear every team? Each player goes back on their own.')) return; writeTeams(ev,all.map(x=>[x.p])); golfSave(ev); render(); toast('Teams cleared'); };
  const drag=wireTeamDrag(el,ev);
  el.querySelectorAll('[data-tm]').forEach(c=>c.onclick=()=>{ if(TSW||drag.just()) return; editEventTeam(ev,U.multi.find(u=>u.key===c.dataset.tm)); });
  el.querySelectorAll('[data-solo]').forEach(r=>r.onclick=()=>{ if(TSW||drag.just()) return; editEventTeam(ev,null,all.find(x=>x.p.id===r.dataset.solo)); });
  el.querySelectorAll('[data-tview]').forEach(b=>b.onclick=()=>{ view.tmv=b.dataset.tview; render(); });
  const sw=$('tmSwap'), sd=$('tmSwapDone'), tog=()=>{ TSW=TSW?null:{ev:ev.id,a:''}; render(); }; if(sw) sw.onclick=tog; if(sd) sd.onclick=tog;
  /* swap mode: the first tap picks a player, the second (someone on another team, or not on one) trades places with them */
  if(swap) el.querySelectorAll('[data-tp]').forEach(c=>c.addEventListener('click',e=>{ if(!TSW) return; e.stopPropagation(); const pid=c.dataset.tp, b=all.find(y=>y.p.id===pid); if(!b) return;
    if(!TSW.a||TSW.a===pid){ TSW.a=TSW.a===pid?'':pid; render(); return; }
    const a=all.find(y=>y.p.id===TSW.a), ua=a?uOfP(a.p):null, ub=uOfP(b.p); if(!a){ TSW.a=pid; render(); return; }
    if(ua===ub){ TSW.a=pid; render(); toast(ua?`Both are on Team ${ua.n} — pick someone on another team`:'Neither is on a team — pick someone on a team'); return; }
    const undo=teamSnap(ev), seats=moveTeams(ev,[[a.p,ub?ub.key:''],[b.p,ua?ua.key:'']]); golfSave(ev); TSW.a=''; render();
    toast(`Swapped — ${a.p.name} → ${ub?'Team '+ub.n:'off Team '+ua.n} · ${b.p.name} → ${ua?'Team '+ua.n:'off Team '+ub.n}${seats?' · group seats moved with them':''}`,()=>{ undo(); persist(); render(); toast('Swap undone'); }); }));
}
/* ---------- drag a player from one team to another ----------
   The owner, Dec 9, 2026: "These players should be drag and drop, so I can drag one player from one team to the other. What it
   should also ask me… is if I want to select a player to replace them on the team I pulled them from." The mouse drags the row,
   a finger drags by the dots (so the page still scrolls). Dropped on a team (or on the Not-on-a-team strip) → teamMove asks who
   takes the place; dropped on a particular player, that player is the one suggested (a straight swap). */
function wireTeamDrag(root,ev){
  let d=null, at=0; const clear=()=>root.querySelectorAll('.dropto').forEach(x=>x.classList.remove('dropto'));
  const target=(x,y)=>{ d.ghost.style.display='none'; const el=document.elementFromPoint(x,y); d.ghost.style.display=''; if(!el||!el.closest) return null;
    const c=el.closest('[data-tm]'); if(c) return c.dataset.tm===d.k?null:{el:c,key:c.dataset.tm,on:(el.closest('[data-tp]')||{dataset:{}}).dataset.tp||''};
    const tr=el.closest('[data-tmtray]'); return tr&&d.k?{el:tr,key:'',on:''}:null; };
  root.querySelectorAll('[data-tp]').forEach(el=>{ el.onpointerdown=e=>{ if(TSW) return; if(e.button!==undefined&&e.button!==0) return; if(e.target.closest('button')) return; if(e.pointerType!=='mouse'&&!e.target.closest('.dh')) return;
      const ghost=document.createElement('div'); ghost.className='gdrag'; ghost.textContent=el.dataset.tpn||''; ghost.style.display='none'; document.body.appendChild(ghost);
      d={pid:el.dataset.tp,k:el.dataset.tpk||'',ghost,to:null,x0:e.clientX,y0:e.clientY,moved:false}; if(e.pointerType!=='mouse') e.preventDefault();
      try{ el.setPointerCapture&&el.setPointerCapture(e.pointerId); }catch(_){}
      el.onpointermove=m=>{ if(!d) return; if(!d.moved){ if(Math.abs(m.clientX-d.x0)+Math.abs(m.clientY-d.y0)<5) return; d.moved=true; document.body.classList.add('dragging'); root.classList.add('tm-drag'); el.classList.add('tm-src'); ghost.style.display=''; }
        ghost.style.left=m.clientX+12+'px'; ghost.style.top=m.clientY-14+'px'; const to=target(m.clientX,m.clientY); if((to&&to.el)!==(d.to&&d.to.el)) clear(); d.to=to; if(to) to.el.classList.add('dropto');
        if(m.clientY<70) window.scrollBy(0,-10); else if(m.clientY>innerHeight-70) window.scrollBy(0,10); };
      const end=()=>{ if(!d) return; const x=d; d=null; x.ghost.remove(); document.body.classList.remove('dragging'); root.classList.remove('tm-drag'); el.classList.remove('tm-src'); clear(); el.onpointermove=null; el.onpointerup=null; el.onpointercancel=null;
        if(x.moved) at=Date.now(); if(x.moved&&x.to) teamMove(ev,x.pid,x.to.key,x.to.on); else if(render.late) render(); };
      el.onpointerup=end; el.onpointercancel=end; }; });
  return {just:()=>Date.now()-at<350};
}
/* what Undo puts back after a move: every player's team and seat, on every round of a tournament */
function teamSnap(ev){
  const t=evTourney(ev), evs=t?tournamentRounds(t).map(roundEvent).filter(Boolean):[ev];
  const S={field:t?t.field.map(f=>[f,f.team]):null,of:t&&t.flights&&t.flights.of?clone(t.flights.of):null,unit:t&&t.flights?t.flights.unit:null,
    evs:evs.map(e=>({e,groups:e.groups.map(g=>[g,g.players.slice()]),pool:(e.pool||[]).slice(),at:evPlayers(e).map(x=>[x.p,x.p.team,x.p.flight])}))};
  return ()=>{ if(t){ S.field.forEach(([f,n])=>{ f.team=n; }); if(S.of&&t.flights){ t.flights.of=S.of; t.flights.unit=S.unit; } }
    S.evs.forEach(x=>{ const here=new Set(evPlayers(x.e).map(y=>y.p)), seen=new Set();
      x.e.groups=x.groups.map(([g,ps])=>{ g.players=ps.filter(p=>here.has(p)); g.players.forEach(p=>seen.add(p)); return g; });
      x.e.pool=x.pool.filter(p=>here.has(p)); x.e.pool.forEach(p=>seen.add(p)); here.forEach(p=>{ if(!seen.has(p)) x.e.pool.push(p); });   // anyone added since stays, in the pool
      x.at.forEach(([p,k,f])=>{ p.team=k; p.flight=f; }); if(t) syncRoundEvent(t,x.e); publishEvent(x.e); }); };
}
/* a moved player's seat follows the team when the groups were built on the teams: they were sitting with their old team (or had
   no team, or no seat) and the new team sits together in one group. Anything less clear is left for the Groups step to flag. */
function groupsFollow(e,ps,was){
  if(!e.groups.length) return 0; const mv=new Set(ps), all=evPlayers(e), plan=[];
  ps.forEach(p=>{ if(!p.team) return; const cur=e.groups.find(g=>g.players.includes(p))||null, old=was.get(p.memberId||p.id)||'';
    const oldM=old?all.filter(y=>y.p.team===old&&!mv.has(y.p)):[]; if(cur&&oldM.length&&!oldM.every(y=>y.grp===cur)) return;   // seated apart from their old team on purpose: leave the seat
    const mates=all.filter(y=>y.p.team===p.team&&!mv.has(y.p)); if(!mates.length||!mates[0].grp||!mates.every(y=>y.grp===mates[0].grp)||mates[0].grp===cur) return;
    plan.push([p,cur,mates[0].grp]); });
  plan.forEach(([p,cur,to])=>{ if(cur) cur.players=cur.players.filter(q=>q!==p); else e.pool=(e.pool||[]).filter(q=>q!==p); to.players.push(p); });
  e.groups=e.groups.filter(g=>g.players.length||!plan.some(x=>x[1]===g)); return plan.length;
}
/* moves = [[player, team key | '' (on their own)]]; on a tournament the teams are the field's, the same on every round */
function moveTeams(ev,moves){
  const t=evTourney(ev), own=moves.filter(m=>!m[1]).map(m=>m[0]), put=moves.filter(m=>m[1]), was=new Map(moves.map(m=>[m[0].memberId||m[0].id,m[0].team||''])); let seats=0;
  if(t){ if(own.length) writeTeams(ev,own.map(p=>[p]));
    if((t.teamSize||1)<2) t.teamSize=Math.max(2,teamSizeOf(ev));
    const byM=new Map(t.field.filter(f=>f.memberId).map(f=>[f.memberId,f])), mids=new Set(moves.map(m=>m[0].memberId));
    put.forEach(([p,k])=>{ const f=byM.get(p.memberId); if(f) f.team=teamNo(k); p.team=k; });
    tournamentRounds(t).forEach(r=>{ const e=roundEvent(r); if(!e) return; syncRoundEvent(t,e); if(t.flights&&t.flights.count&&e.flights&&e.flights.count) applyFlights(t,e);
      const n=groupsFollow(e,evPlayers(e).filter(y=>mids.has(y.p.memberId)).map(y=>y.p),was); if(e===ev) seats=n; publishEvent(e); }); }
  else { put.forEach(([p,k])=>{ p.team=k; }); own.forEach(p=>{ p.team=''; });
    const n={}; evPlayers(ev).forEach(y=>{ if(y.p.team) n[y.p.team]=(n[y.p.team]||0)+1; }); evPlayers(ev).forEach(y=>{ if(y.p.team&&n[y.p.team]<2) y.p.team=''; });   // a team of one is nobody's team
    seats=groupsFollow(ev,moves.map(m=>m[0]),was); }
  return seats;
}
/* a player dropped on team `toKey` ('' = off every team). `hint` = the player they were dropped on, suggested as the swap. */
function teamMove(ev,pid,toKey,hint){
  const all=evPlayers(ev), U=teamUnits(ev), size=Math.max(2,teamSizeOf(ev)), x=all.find(y=>y.p.id===pid); if(!x) return;
  const teamOf=p=>U.multi.find(u=>u.members.some(m=>m.p.id===p.id))||null, from=teamOf(x.p), to=toKey?U.multi.find(u=>u.key===toKey):null;
  if((toKey&&!to)||from===to) return;
  const idx=y=>hcpOf(ev,y.p,y.grp).raw, it=y=>idx(y)==null?'':' · '+idxTxt(idx(y)), sum=ms=>{ const v=ms.map(idx); return ms.length&&v.every(a=>a!=null)?fmtH(Math.round(v.reduce((a,b)=>a+b,0)*10)/10,'index'):null; };
  const go=rep=>{ const undo=teamSnap(ev), moves=[[x.p,to?to.key:'']]; if(rep&&from) moves.push([rep.p,from.key]);
    const seats=moveTeams(ev,moves); golfSave(ev); render();
    toast(`${x.p.name} → ${to?'Team '+to.n:'off Team '+from.n}${rep?` · ${rep.p.name} → Team ${from.n}`:''}${seats?' · group seats moved with them':''}`,()=>{ undo(); persist(); render(); toast('Teams put back'); }); };
  if(!from){ go(null); return; }   // someone on their own joins a team: nobody is left short
  const cand=to?to.members.slice().sort((a,b)=>(idx(a)??99)-(idx(b)??99)):[], solo=U.solo.map(u=>u.members[0]).filter(y=>y.p.id!==pid).sort((a,b)=>a.p.name.localeCompare(b.p.name));
  const other=all.filter(y=>{ const u=teamOf(y.p); return u&&u!==from&&u!==to; }).sort((a,b)=>a.p.name.localeCompare(b.p.name));
  const pre=hint&&cand.some(y=>y.p.id===hint)?hint:'';
  const radio=(v,html,on)=>`<label class="check tmr" style="margin-top:8px"><input type="radio" name="tmR" value="${v}"${on?' checked':''}><span>${html}</span></label>`;
  const after=rid=>{ const rep=rid?all.find(y=>y.p.id===rid):null, ru=rep?teamOf(rep.p):null, line=(u,ms)=>{ const a=sum(ms), b=sum(u.members); return `<div class="mr num" style="grid-template-columns:70px minmax(0,1fr)"><b>Team ${u.n}</b><span>${ms.length===size?ms.length+' players':`<span class="neg">${ms.length} of ${size}</span>`}${a!=null?` · combined ${a}${b!=null&&b!==a?` <span class="muted">(was ${b})</span>`:''}`:''}<br><span class="muted" style="font-size:12.5px">${esc(ms.map(y=>y.p.name).join(', '))||'nobody'}</span></span></div>`; };
    const out=[line(from,from.members.filter(y=>y.p.id!==pid).concat(rep?[rep]:[]))]; if(to) out.push(line(to,to.members.filter(y=>!rep||y.p.id!==rep.p.id).concat([x])));
    if(ru&&ru!==to) out.push(line(ru,ru.members.filter(y=>y.p.id!==rep.p.id))); return out.join(''); };
  openDrawer({kicker:ev.name+' · Teams',title:to?`Move to Team ${to.n}`:`Take off Team ${from.n}`,saveLabel:to?'Move':'Take off',
    body:`<p style="font-size:14.5px;margin:0 0 4px"><b>${esc(x.p.name)}</b>${it(x)} ${to?`moves from Team ${from.n} to <b>Team ${to.n}</b>`:`comes off Team ${from.n}`}.</p>
      <div class="fld"><span class="lbl">Who takes their place on Team ${from.n}?</span>
        ${radio('',`<b>Nobody</b> — Team ${from.n} ${from.members.length-1<2?'is broken up':'has '+(from.members.length-1)}`,!pre)}
        ${cand.length?`<div class="muted" style="font-size:12px;letter-spacing:.06em;text-transform:uppercase;margin-top:14px">Swap with a player on Team ${to.n}</div>`+cand.map(y=>radio(y.p.id,`${esc(y.p.name)}<span class="muted">${it(y)}</span>`,pre===y.p.id)).join(''):''}
        ${solo.length||other.length?`<div class="muted" style="font-size:12px;letter-spacing:.06em;text-transform:uppercase;margin-top:14px">Someone else</div>${radio('*',`<select class="inp" id="tmRSel" style="min-width:0;width:100%"><option value="">— Pick a player —</option>${solo.length?`<optgroup label="Not on a team">${solo.map(y=>`<option value="${y.p.id}">${esc(y.p.name)}${it(y)}</option>`).join('')}</optgroup>`:''}${other.length?`<optgroup label="On another team (moves them)">${other.map(y=>`<option value="${y.p.id}">${esc(y.p.name)}${it(y)} — Team ${teamOf(y.p).n}</option>`).join('')}</optgroup>`:''}</select>`,false)}`:''}</div>
      <div class="fld"><span class="lbl">After the move</span><div class="mini" id="tmAfter"></div></div>`,
    wire:r=>{ const pick=()=>{ const c=r.querySelector('input[name="tmR"]:checked'), v=c?c.value:''; return v==='*'?(r.querySelector('#tmRSel')||{}).value||'':v; }, draw=()=>{ r.querySelector('#tmAfter').innerHTML=after(pick()); };
      r.querySelectorAll('input[name="tmR"]').forEach(c=>c.onchange=draw); const sel=r.querySelector('#tmRSel'); if(sel){ sel.onchange=()=>{ r.querySelector('input[name="tmR"][value="*"]').checked=true; draw(); }; sel.onclick=e=>e.stopPropagation(); } draw(); setTimeout(()=>{ const c=r.querySelector('input[name="tmR"]:checked'); if(c) c.focus(); },90); },
    save:()=>{ const r=$('dBody'), c=r.querySelector('input[name="tmR"]:checked'), v=c?c.value:''; let rid=v;
      if(v==='*'){ rid=(r.querySelector('#tmRSel')||{}).value||''; if(!rid){ toast('Pick the player who takes the place'); return false; } }
      const rep=rid?all.find(y=>y.p.id===rid):null; setTimeout(()=>go(rep),0); }});
}
/* build every team in one go */
function buildTeams(ev){
  const t=evTourney(ev), size0=Math.max(2,teamSizeOf(ev)), all=evPlayers(ev), U=teamUnits(ev), F=ev.flights||{}, byF=F.count>1;
  const ixm=new Map(all.map(x=>[x.p.id,hcpOf(ev,x.p,x.grp).raw])), idxOf=p=>ixm.get(p.id), hasIdx=all.filter(x=>idxOf(x.p)!=null).length;
  const hasScores=Object.keys(scoresFor(ev)||{}).length>0, nSolo=U.solo.length;
  /* the snake is the balanced A-B-C-D: the A's dealt best to worst, the B's back the other way, and so on — the best A plays with the worst D */
  const tierL=n=>TIER_LETTERS.slice(0,n).split(''), methodLabels=n=>{ const L=tierL(n), last=L[L.length-1]; return {snake:`${L.join('-')} snake — balanced: the best A with the worst ${last}`, abcd:`${L.join('-')} draw — one from each tier, drawn at random`}; };
  const methods=[['snake',methodLabels(size0).snake],['abcd',methodLabels(size0).abcd],['random','Random draw'],['hcp','By handicap — lowest together'],['order','In field order']];
  openDrawer({kicker:ev.name+' · Teams',title:'Build teams',saveLabel:'Set teams',wide:true,
    body:pair(t?`<div class="fld"><span class="lbl">Players per team</span><div class="inp" style="display:flex;align-items:center;background:var(--ivory)">${size0} — from the round’s format</div><input type="hidden" id="btN" value="${size0}"></div>`:field('Players per team','btN',size0,{type:'select',options:[2,3,4,5,6].map(n=>[n,n+' players'])}),
        field('How','btM',hasIdx>=all.length*0.8?'snake':'random',{type:'select',options:methods}))+
      `<p class="hint" id="btHow" style="margin:0"></p>`+
      (U.multi.length&&nSolo?`<label class="check" style="align-items:flex-start"><input type="checkbox" id="btKeep" checked><span>Keep the ${U.multi.length} team${U.multi.length===1?'':'s'} already made and only team up the ${nSolo} player${nSolo===1?'':'s'} on their own</span></label>`:'')+
      `<p class="hint" style="margin:0">${byF?'Teams are made inside each flight. ':''}${hasIdx<all.length?`${all.length-hasIdx} player${all.length-hasIdx===1?' has':'s have'} no Handicap Index and ${all.length-hasIdx===1?'is':'are'} treated as the highest. `:''}${t?'These are the tournament’s teams: the same for every round, numbered on its Field tab.':''}${hasScores?' Scores are already in; they stay with each player.':''}</p>
       <div class="fld"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><span class="lbl" id="btSum">Preview</span><button class="btn sm" type="button" id="btAgain">Draw again</button></div><div class="mini" id="btPrev"></div></div>
       ${ev.groups.length?'<p class="hint">The groups are not changed here — rebuild them on the next step so each team plays together.</p>':''}`,
    wire:r=>{ const q=id=>r.querySelector('#'+id);
      const run=()=>{ const size=+q('btN').value||size0, method=q('btM').value, keep=q('btKeep')&&q('btKeep').checked;
        const pool=(keep?U.solo.flatMap(u=>u.members):all).map(x=>x.p), order=new Map(all.map((x,i)=>[x.p.id,i]));
        const fkey=p=>F.names.includes(p.flight)?p.flight:'', buckets=byF?F.names.concat(['']).map(n=>pool.filter(p=>fkey(p)===n)).filter(b=>b.length):[pool];
        const chunk=ps=>{ const out=[]; for(let i=0;i<ps.length;i+=size) out.push(ps.slice(i,i+size)); return out; };
        const make=ps=>method==='hcp'?chunk(ps.slice().sort((a,b)=>(idxOf(a)??99)-(idxOf(b)??99)||a.name.localeCompare(b.name))):method==='order'?chunk(ps.slice().sort((a,b)=>order.get(a.id)-order.get(b.id))):drawTeams(ps,size,method,idxOf).filter(x=>x.length);
        const teams=buckets.flatMap(make); r._teams=teams; r._size=size; r._method=method;
        const L=tierL(size), ML=methodLabels(size), tiered=method==='snake'||method==='abcd'; [...q('btM').options].forEach(o=>{ if(ML[o.value]) o.textContent=ML[o.value]; });
        q('btHow').textContent=method==='snake'?`The ${L[0]}’s are the lowest handicaps. Team 1 gets ${L.map((l,k)=>`the ${k%2?'worst':'best'} ${l}`).join(', ')}; the last team gets it the other way round, so the teams come out even.`
          :method==='abcd'?`Every team gets one ${L.join(', one ')} — which one is drawn at random. Draw again for another draw.`:'';
        const by={}; teams.forEach(x=>{ by[x.length]=(by[x.length]||0)+1; });
        q('btSum').textContent='Preview — '+(Object.keys(by).sort((a,b)=>b-a).map(k=>`${by[k]} team${by[k]===1?'':'s'} of ${k}`).join(', ')||'no players to team up');
        q('btAgain').hidden=method==='hcp'||method==='order'||method==='snake';
        q('btPrev').innerHTML=teams.map((tm,i)=>{ const v=tm.map(idxOf), s=v.every(a=>a!=null)?fmtH(Math.round(v.reduce((a,b)=>a+b,0)*10)/10,'index'):'—';
          return `<div class="mr num" style="grid-template-columns:34px minmax(0,1fr) 60px"><b>${i+1}</b><span>${tm.slice().sort((a,b)=>(idxOf(a)??99)-(idxOf(b)??99)).map((p,k)=>`${tiered&&tm.length<=size?`<b class="muted" style="font-weight:800">${L[k]||''}</b> `:''}${esc(p.name)}${tiered&&idxOf(p)!=null?` <span class="muted">${idxTxt(idxOf(p))}</span>`:''}`).join(' · ')}${byF&&tm[0].flight?` <span class="muted">· ${esc(tm[0].flight)}</span>`:''}</span><span class="r muted">${s}</span></div>`; }).join('')||'<div class="mr"><span class="muted">Everyone is already on a team.</span></div>'; };
      q('btN').onchange=run; q('btM').onchange=run; q('btAgain').onclick=run; const k=q('btKeep'); if(k) k.onchange=run; run(); },
    save:()=>{ const r=$('dBody'), teams=r._teams||[]; if(!teams.length){ toast('Nobody to team up'); return false; }
      writeTeams(ev,teams); if(!t&&r._size!==ev.teamSize) ev.teamSize=r._size; ev.draw={method:r._method,at:new Date().toISOString(),size:r._size};
      golfSave(ev); toast(`${teams.length} team${teams.length===1?'':'s'} set${ev.groups.length?' — rebuild the groups next':''}`); }});
}
/* one team by hand: who is on it */
function editEventTeam(ev,u,start){
  const all=evPlayers(ev), size=Math.max(2,teamSizeOf(ev)), U=teamUnits(ev), was=u?u.members.map(x=>x.p):[];
  const mem=u?was.slice():start?[start.p]:[], idxOf=p=>{ const x=all.find(y=>y.p.id===p.id); return x?hcpOf(ev,x.p,x.grp).raw:null; };
  const teamOf=p=>U.multi.find(x=>x.members.some(m=>m.p.id===p.id));
  const rows=()=>mem.map((p,i)=>`<div class="mr num" style="grid-template-columns:minmax(0,1fr) 54px 28px"><span class="trunc">${esc(p.name)}</span><span class="r muted">${idxOf(p)==null?'—':idxTxt(idxOf(p))}</span><button class="ib" type="button" data-trm="${i}" aria-label="Take ${esc(p.name)} off the team">${I.x}</button></div>`).join('')||'<div class="mr"><span class="muted">Nobody yet — add players below.</span></div>';
  const opts=()=>{ const inM=new Set(mem.map(p=>p.id)), free=all.filter(x=>!inM.has(x.p.id)&&!teamOf(x.p)).sort((a,b)=>a.p.name.localeCompare(b.p.name)), other=all.filter(x=>!inM.has(x.p.id)&&teamOf(x.p)&&teamOf(x.p)!==u).sort((a,b)=>a.p.name.localeCompare(b.p.name));
    const o=x=>`<option value="${x.p.id}">${esc(x.p.name)}${idxOf(x.p)==null?'':' · '+idxTxt(idxOf(x.p))}${teamOf(x.p)&&teamOf(x.p)!==u?' — on Team '+teamOf(x.p).n:''}</option>`;
    return `<option value="">— Add a player —</option>`+(free.length?`<optgroup label="Not on a team">${free.map(o).join('')}</optgroup>`:'')+(other.length?`<optgroup label="On another team (moves them)">${other.map(o).join('')}</optgroup>`:''); };
  openDrawer({kicker:ev.name+' · Teams',title:u?'Team '+u.n:'New team',
    body:`<div class="fld"><span class="lbl" id="etL"></span><div class="mini" id="etRows"></div></div><div class="fld"><label class="lbl" for="etAdd">Add</label><select class="inp" id="etAdd"></select></div>`,
    wire:r=>{ const draw=()=>{ r.querySelector('#etL').textContent=`Players · ${mem.length} of ${size}`; r.querySelector('#etRows').innerHTML=rows(); r.querySelector('#etAdd').innerHTML=opts();
        r.querySelectorAll('[data-trm]').forEach(b=>b.onclick=()=>{ mem.splice(+b.dataset.trm,1); draw(); }); };
      r.querySelector('#etAdd').onchange=e=>{ const x=all.find(y=>y.p.id===e.target.value); if(x) mem.push(x.p); draw(); }; draw(); },
    save:()=>{ if(!u&&mem.length<2){ toast('Pick at least two players'); return false; }
      setTeam(ev,u?u.key:'',mem,was); golfSave(ev); },
    del:u?()=>{ writeTeams(ev,was.map(p=>[p])); golfSave(ev); toast('Team broken up'); }:null,delLabel:'Break up the team'});
}

/* ============ Step 4 · Groups ============ */
let SSW=null;   // Swap is on for the hole-assignments board of this event: {ev, k:'g'|'u'|'' (what is picked), g, u, n}
function gGroups(el,ev){
  const cols='grid-template-columns:100px minmax(0,1.1fr) 110px 96px minmax(0,2fr) 96px 40px', nCS=ev.groups.filter(g=>g.cartSign).length;   // the Cart sign column: the groups that get cart signs
  const F=ev.flights||{}, pool=ev.pool||[], TM=needsTeams(ev), U=TM?teamUnits(ev):null, n=evPlayers(ev).length;
  const oneBall=TM&&eventFormats(ev).some(f=>(FORMATS[f]||{}).entry==='team');
  const split=oneBall?U.multi.filter(u=>u.members.every(m=>m.grp)&&new Set(u.members.map(m=>m.grp.id)).size>1):[];
  const timed=ev.groups.length&&ev.groups.every(g=>g.teeTime), sheetName=timed?'Tee times':ev.groups.some(g=>g.teeTime)?'Tee sheet':'Hole assignments';
  const sheet=view.ggv==='sheet'&&n>0, teamsReady=TM&&U.multi.length>0;
  if(SSW&&(SSW.ev!==ev.id||!sheet||!ev.groups.length)) SSW=null; const swap=SSW, unitW=teamsReady?'team':'player';
  const buildLbl=ev.groups.length?'Rebuild groups':teamsReady?'Build groups from the teams':'Build groups';
  const holeSel=g=>`<select class="inp tsel" data-ggh="${g.id}" aria-label="Starting hole for group ${esc(g.code)}">${Array.from({length:18},(_,i)=>`<option value="${i+1}"${(+g.startHole||1)===i+1?' selected':''}>Hole ${i+1}</option>`).join('')}</select>`;
  el.innerHTML=`<div class="toolbar"><div class="actions"><button class="btn${ev.groups.length&&!pool.length&&!split.length?'':' pri'}" id="ggBuild"${n?'':' disabled'}>${buildLbl}</button><button class="btn" id="ggAdd">${I.plus}Add group</button>${sheet&&ev.groups.length?`<button class="btn${swap?' pri':''}" id="ggSwap">${swap?'Done swapping':'Swap'}</button>`:''}${ev.groups.length?`<button class="btn" id="ggPrint">Print scorecards</button>${typeof cartSignsPDF==='function'?`<button class="btn" id="ggCart">Cart signs${nCS?' · '+nCS+' group'+(nCS===1?'':'s'):''}</button>`:''}`:''}${evTourney(ev)&&typeof rulesSheetPDF==='function'?`<button class="btn" id="ggRules">Rules sheet</button>${ev.groups.length?`<button class="btn" id="ggPair">Pairings sheet</button><button class="btn" id="ggMail">E-mail pairings & rules</button>`:''}`:''}</div>
    ${n?`<div class="seg" style="margin-left:auto">${[['list','List'],['sheet',sheetName]].map(([k,l])=>`<button class="${(sheet?'sheet':'list')===k?'on':''}" data-ggv="${k}">${l}</button>`).join('')}</div>`:''}</div>
  ${TM&&!U.multi.length&&n?`<div class="banner" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><span style="flex:1 1 280px">The teams are not set yet, so groups would only be players in order. Set the teams first and each group is built from whole teams.</span><button class="btn sm pri" id="ggTeams">Set the teams</button></div>`:''}
  ${split.length?`<div class="banner">${split.length} team${split.length===1?' is':'s are'} split across groups (${esc(split.slice(0,6).map(u=>'Team '+u.n).join(', '))}${split.length>6?'…':''}). Put each team back together${sheet?' — drag it onto its group':''}, or rebuild the groups.</div>`:''}
  ${pool.length&&!sheet?`<div class="banner">${pool.length} player${pool.length===1?' isn’t':'s aren’t'} in a group yet. ${ev.groups.length?`Rebuild the groups, or place them on ${sheetName.toLowerCase()}.`:'Build the groups to place them.'}</div>`:''}
  ${swap?`<div class="card tm-swapbar" id="ggSwapBar"><span>${swap.k?`<b>${esc(swap.n)}</b> — now tap the ${swap.k==='g'?'group to trade starts with':unitW+' to trade groups with'}`:`<b>Swap</b> — tap a group’s navy bar to trade starts with another group, or a ${unitW} to trade groups with another ${unitW}`}</span><button class="btn" id="ggSwapDone">Done</button></div>`:''}
  ${sheet?teeSheetHTML(ev):`<div class="card" style="overflow:hidden">${ev.groups.length?`<div class="tw"><div class="t" style="min-width:840px"><div class="tr th" style="${cols}"><span>Group ID</span><span>Group</span><span>Course</span><span>Starts</span><span>Players</span><span><label class="check" style="margin:0;font:inherit" title="Tick the groups that need cart signs; this box ticks or clears them all"><input type="checkbox" id="ggCsAll"${nCS&&nCS===ev.groups.length?' checked':''}><span>Cart sign</span></label></span><span></span></div>
   ${ev.groups.slice().sort((a,b)=>(a.teeTime?1:0)-(b.teeTime?1:0)||a.course.localeCompare(b.course)||(a.teeTime||'').localeCompare(b.teeTime||'')||(+a.startHole-+b.startHole)).map(g=>`<div class="tr click" data-gg="${g.id}" style="${cols}"><b style="letter-spacing:.06em;color:var(--navy)">${esc(g.code)}</b>${(()=>{ const hs=g.players.map(p=>playerHcp(ev,g,p).ch); const tot=hs.every(v=>v!=null)&&hs.length?hs.reduce((a,v)=>a+v,0):null; const tk=TM?[...new Set(g.players.map(p=>p.team).filter(Boolean))].map(teamNo).filter(isFinite):[]; return `<div class="cell2"><span class="trunc">${esc(g.label||'—')}</span><small>${[tk.length&&tk.length<=2&&U.multi.length?'Team '+tk.join(' & '):'',tot!=null?'Combined '+fmtH(tot,'course'):''].filter(Boolean).join(' · ')}</small></div>`; })()}<span class="muted">${esc(courseById(g.course)?.name||'')}</span><span class="num">${g.teeTime?fmtTime(g.teeTime):holeSel(g)}</span><span class="trunc">${g.players.slice().sort((a,b)=>(playerIndex(a)??99)-(playerIndex(b)??99)||a.name.localeCompare(b.name)).map(p=>{ const h=playerHcp(ev,g,p); return esc(p.name)+(h.ch!=null?` <span class="muted">(${fmtH(h.ch,'course')})</span>`:''); }).join(', ')||'<span class="muted">No players</span>'}</span><span><input type="checkbox" data-ggcs="${g.id}"${g.cartSign?' checked':''} aria-label="Group ${esc(g.code)} needs a cart sign" style="width:18px;height:18px"></span><span class="ib">${I.edit}</span></div>`).join('')}</div></div>
   <p class="hint" style="margin:0;padding:10px 22px 14px">Each group gets its own group ID — players enter it on the scoring page. Change a starting hole right here, or open <b>${sheetName}</b> to drag groups and teams into place.</p>`
   :`<div class="empty"><b>No groups yet</b><span>${teamsReady?`The ${U.multi.length} teams are set. Build the groups from them — each team plays together${F.count>1?', inside its flight':''} — then put them on their holes.`:F.count>1?'Build the groups from the flights — groups stay inside each flight.':'Build the groups from the field, or add them by hand.'}</span></div>`}</div>`}`;
  $('ggAdd').onclick=()=>editGroup(ev,null); $('ggBuild').onclick=()=>buildGroups(ev);
  const pr=$('ggPrint'); if(pr) pr.onclick=()=>printScorecards(ev);
  { const cs=$('ggCart'); if(cs) cs.onclick=()=>cartSignsPDF(ev);
    el.querySelectorAll('[data-ggcs]').forEach(b=>{ b.onclick=e=>e.stopPropagation(); b.onchange=()=>{ const g=ev.groups.find(x=>x.id===b.dataset.ggcs); if(!g) return; if(b.checked) g.cartSign=true; else delete g.cartSign; persist(); render(); }; });
    const all=$('ggCsAll'); if(all){ all.parentElement.onclick=e=>e.stopPropagation(); all.onchange=()=>{ ev.groups.forEach(g=>{ if(all.checked) g.cartSign=true; else delete g.cartSign; }); persist(); render(); }; } }
  const rl=$('ggRules'); if(rl) rl.onclick=e=>{ e.stopPropagation(); sheetAsk(rl,evTourney(ev)); };
  { const a=$('ggPair'); if(a) a.onclick=e=>{ e.stopPropagation(); sheetAsk(a,evTourney(ev),{rules:false,pairings:true,ev}); }; const b=$('ggMail'); if(b) b.onclick=()=>emailFieldDrawer(evTourney(ev),ev); }
  const gt=$('ggTeams'); if(gt) gt.onclick=()=>{ view.getab='teams'; render(); };
  el.querySelectorAll('[data-ggv]').forEach(b=>b.onclick=()=>{ view.ggv=b.dataset.ggv; render(); });
  el.querySelectorAll('[data-gg]').forEach(r=>r.onclick=()=>editGroup(ev,ev.groups.find(g=>g.id===r.dataset.gg)));
  el.querySelectorAll('[data-ggh]').forEach(sel=>{ sel.onclick=e=>e.stopPropagation(); sel.onchange=()=>{ const g=ev.groups.find(x=>x.id===sel.dataset.ggh); if(!g) return; g.startHole=+sel.value||1; ev.groups=ev.groups.filter(x=>x!==g).concat([g]);
      const same=ev.groups.filter(x=>!x.teeTime&&x.course===g.course&&(+x.startHole||1)===g.startHole).length; sheetRelabel(ev); golfSave(ev); render(); toast(`${g.code} starts on hole ${g.startHole}${same>1?` — ${same} groups there now`:''}`); }; });
  const sw=$('ggSwap'), sd=$('ggSwapDone'), tog=()=>{ SSW=SSW?null:{ev:ev.id,k:'',g:'',u:'',n:''}; render(); }; if(sw) sw.onclick=tog; if(sd) sd.onclick=tog;
  if(sheet){ el.classList.toggle('ts-swap',!!swap); wireTeeSheet(el,ev); } else el.classList.remove('ts-swap');
}
/* ---- Hole assignments: every group on its hole (a shotgun) or its time, dragged into place; teams dragged between groups ---- */
const TS_AUTO=/^(.*?) (\d{1,2} ?[A-F]?|#\d+|\d{1,2}:\d{2} [AP]M)( · Flight .+)?$/;
function sheetRelabel(ev){ const names=new Set(golfData().courses.map(c=>courseShort(c.id))), at={};   // a label the builder wrote follows the group; one someone typed stays
  ev.groups.forEach(g=>{ if(!g.teeTime){ const k=g.course+'|'+(+g.startHole||1); (at[k]=at[k]||[]).push(g); } });
  ev.groups.forEach(g=>{ const m=TS_AUTO.exec(g.label||''); if(g.label&&!(m&&names.has(m[1]))) return;
    const same=at[g.course+'|'+(+g.startHole||1)]||[], tag=!g.teeTime&&same.length>1?TIER_LETTERS[same.indexOf(g)]||'':'';
    g.label=`${courseShort(g.course)} ${g.teeTime?fmtTime(g.teeTime):(+g.startHole||1)+tag}${m&&m[3]?m[3]:''}`; }); }
function teeSheetHTML(ev){
  const F=ev.flights||{}, TM=needsTeams(ev), U=TM?teamUnits(ev):{multi:[],solo:[]}, tn=new Map(U.multi.map(u=>[u.key,u.n])), pool=ev.pool||[], t=evTourney(ev);
  const unitsOf=ps=>{ const m=new Map(); ps.forEach(p=>{ const k=tn.has(p.team)?p.team:'p~'+p.id; (m.get(k)||m.set(k,[]).get(k)).push(p); }); return [...m.entries()].map(([key,players])=>({key,players,n:tn.get(key)})); };
  const sw=SSW&&SSW.ev===ev.id?SSW:null, selU=(u,gid)=>sw&&sw.k==='u'&&sw.g===gid&&sw.u===u.key?' sel':'', selG=grp=>sw&&sw.k==='g'&&sw.g===grp.id?' sel':'';
  const byIdx=ps=>ps.slice().sort((a,b)=>(playerIndex(a)??99)-(playerIndex(b)??99)||a.name.localeCompare(b.name));   // the A player on top (the owner, Dec 9: "organized by handicap. A player on top")
  const unitHTML=(u,gid)=>`<div class="tsu${selU(u,gid)}" data-dk="u" data-dg="${gid}" data-du="${esc(u.key)}" data-dn="${esc(u.n!=null?'Team '+u.n:u.players[0].name)}" data-tk="unit" data-tg="${gid}" data-tu="${esc(u.key)}"><span class="dh" aria-hidden="true">⋮⋮</span><div>${u.n!=null?`<b>Team ${u.n}</b>`:''}${byIdx(u.players).map(p=>`<span>${esc(p.name)}</span>`).join('')}</div></div>`;
  const groupHTML=(grp,tag)=>`<div class="tsg" data-tk="group" data-tg="${grp.id}"><div class="tsg-h${selG(grp)}" data-dk="g" data-dg="${grp.id}" data-dn="${esc('Group '+grp.code+' · '+(grp.teeTime?fmtTime(grp.teeTime):'hole '+(+grp.startHole||1)))}" title="Drag to another hole · drop on another group to swap"><span class="dh" aria-hidden="true">⋮⋮</span><b>${esc(tag)}</b><span class="tsg-c">${esc(grp.code)}</span><button class="ib" type="button" data-tse="${grp.id}" aria-label="Edit group ${esc(grp.code)}">${I.edit}</button></div>${unitsOf(grp.players).map(u=>unitHTML(u,grp.id)).join('')||'<div class="tsu none"><span class="muted">No players</span></div>'}</div>`;
  const cids=[...new Set(ev.groups.map(g=>g.course).concat(Object.values(F.count?flightPlan(ev):{}).map(p=>p.course)).filter(Boolean))]; if(!cids.length) cids.push((t&&t.course)||ev.defaultCourse||homeCourseId());
  const courseHTML=cid=>{ const c=courseById(cid), on=ev.groups.filter(g=>g.course===cid), shot=on.filter(g=>!g.teeTime), timed=on.filter(g=>g.teeTime), par=c&&c.par?(c.par.M||[]):[];
    const open=Array.from({length:18},(_,i)=>i+1).filter(h=>!shot.some(g=>(+g.startHole||1)===h));
    const grid=shot.length||!timed.length?`<div class="ts-grid">${Array.from({length:18},(_,i)=>{ const h=i+1, gs=shot.filter(g=>(+g.startHole||1)===h);
        return `<div class="ts-hole${gs.length?'':' open'}" data-tk="hole" data-tc="${esc(cid)}" data-th="${h}"><div class="ts-hh"><b>${h}</b><small>${par[i]?'Par '+par[i]:''}${gs.length>1?` · ${gs.length} groups`:''}</small></div>${gs.map((x,k)=>groupHTML(x,h+(gs.length>1?TIER_LETTERS[k]:''))).join('')||'<span class="ts-open">Open</span>'}${gs.length?`<div class="ts-add">+ a second group on ${h}</div>`:''}</div>`; }).join('')}</div>`:'';
    const starts=[...new Set(timed.map(g=>+g.startHole||1))].sort((a,b)=>a-b), gap=+((Object.values(F.plan||{}).find(p=>p.start==='tee')||{}).gap)||8;
    const cols=timed.length?`<div class="ts-cols">${starts.map(h=>{ const gs=timed.filter(g=>(+g.startHole||1)===h).sort((a,b)=>a.teeTime.localeCompare(b.teeTime)), next=addMin(gs[gs.length-1].teeTime,gap);
        return `<div class="ts-col"><div class="ts-colh">Off hole ${h}</div>${gs.map(x=>`<div class="ts-slot"><span class="ts-time num">${fmtTime(x.teeTime)}</span>${groupHTML(x,fmtTime(x.teeTime))}</div>`).join('')}<div class="ts-slot ts-next" data-tk="time" data-tc="${esc(cid)}" data-th="${h}" data-tt="${next}"><span class="ts-time num">${fmtTime(next)}</span><span class="ts-open">Drop here for the next time</span></div></div>`; }).join('')}</div>`:'';
    return `<div class="card" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">${esc(c?c.name:cid)}</h2><span class="muted">${on.length} group${on.length===1?'':'s'} · ${on.reduce((a,g)=>a+g.players.length,0)} players${shot.length&&shotgunAt(ev,shot[0])?` · shotgun at ${fmtTime(shotgunAt(ev,shot[0]))}`:''}${shot.length&&open.length&&open.length<=6?` · open: hole${open.length===1?'':'s'} ${open.join(', ')}`:''}</span></div></div>${grid}${cols}</div>`; };
  if(sw) return `<p class="hint ts-how" style="margin:0">Tap two groups and they trade starting ${ev.groups.some(g=>g.teeTime)?'holes or times':'holes'}; tap two ${TM&&U.multi.length?'teams':'players'} in different groups and they trade groups. Nothing drags while Swap is on.</p>
    ${cids.map(courseHTML).join('')}
    <div class="card ts-tray${pool.length?'':' none'}" data-tk="tray"><b>Not in a group${pool.length?` · ${pool.length} player${pool.length===1?'':'s'}`:''}</b><div class="ts-trayu">${unitsOf(pool).map(u=>unitHTML(u,'pool')).join('')||'<span class="muted">Nobody is waiting for a group.</span>'}</div></div>`;
  return `<p class="hint ts-how" style="margin:0">Drag a group by its navy bar to another hole — drop it on another group and the two swap. Drag a ${TM&&U.multi.length?'team':'player'} onto another group to move ${TM&&U.multi.length?'it':'them'}, onto another ${TM&&U.multi.length?'team':'player'} to swap, or onto an open hole to start a group there. On a phone, drag by the dots — or use <b>Swap</b> and tap the two that trade places.</p>
    ${cids.map(courseHTML).join('')}
    <div class="card ts-tray${pool.length?'':' none'}" data-tk="tray"><b>Not in a group${pool.length?` · ${pool.length} player${pool.length===1?'':'s'}`:''}</b><div class="ts-trayu">${unitsOf(pool).map(u=>unitHTML(u,'pool')).join('')||'<span class="muted">Drop here to take someone out of the groups.</span>'}</div></div>`;
}
const sheetAccepts=(d,t)=>d.k==='g'?(t.tk==='group'||t.tk==='time'||(t.tk==='hole'&&!(t.tc===d.c&&+t.th===d.h)))
  :(t.tk==='unit'?t.tg!==d.g&&t.tg!=='pool':t.tk==='group'||t.tk==='hole'||t.tk==='time'||(t.tk==='tray'&&d.g!=='pool'));
function wireTeeSheet(root,ev){
  root.querySelectorAll('[data-tse]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); editGroup(ev,ev.groups.find(x=>x.id===b.dataset.tse)); });
  let d=null; const clear=()=>root.querySelectorAll('.dropto').forEach(x=>x.classList.remove('dropto'));
  const target=(x,y)=>{ d.ghost.style.display='none'; let el=document.elementFromPoint(x,y); d.ghost.style.display=''; el=el&&el.closest?el.closest('[data-tk]'):null;
    while(el){ const t=el.dataset; if(t.tk==='group'&&t.tg===d.g) return null;   // back on its own group: nothing happens
      if(sheetAccepts(d,t)) return el; el=el.parentElement?el.parentElement.closest('[data-tk]'):null; } return null; };
  /* Swap (the owner, Dec 9: "the same way the team builder has the swap button the hole assignment needs the same thing"): the first tap
     picks a group (its bar) or a team, the second — the same kind — trades places with it through sheetDrop, as a drag would */
  if(SSW&&SSW.ev===ev.id){ root.querySelectorAll('[data-dk]').forEach(el=>{ el.onpointerdown=null; el.onclick=e=>{ if(e.target.closest('button')||!SSW) return; e.stopPropagation(); const k=el.dataset.dk, g=el.dataset.dg, u=el.dataset.du||'', n=el.dataset.dn||'', what=k==='g'?'group':'team or player';
        const take=()=>Object.assign(SSW,{k,g,u,n});
        if(!SSW.k){ take(); render(); return; }
        if(SSW.k===k&&SSW.g===g&&SSW.u===u){ SSW.k=''; render(); return; }   // tapped again: not picked any more
        if(SSW.k!==k){ take(); render(); toast(`Now tap another ${what}`); return; }
        if(k==='u'&&SSW.g===g){ take(); render(); toast(g==='pool'?'Neither is in a group — pick one that is':'Both are in the same group — pick one in another group'); return; }
        let d={k,g:SSW.g,u:SSW.u}, t=k==='g'?{tk:'group',tg:g}:{tk:'unit',tg:g,tu:u}; if(k==='u'&&g==='pool'){ d={k,g,u}; t={tk:'unit',tg:SSW.g,tu:SSW.u}; }   // the one waiting for a group is the one that moves in
        SSW.k=''; sheetDrop(ev,d,t); }; }); return; }
  root.querySelectorAll('[data-dk]').forEach(el=>{ el.onpointerdown=e=>{ if(e.button!==undefined&&e.button!==0) return; if(e.target.closest('button')) return; if(e.pointerType!=='mouse'&&!e.target.closest('.dh')) return;   // a finger drags by the dots, so the page still scrolls
      const src=el.dataset, grp=ev.groups.find(x=>x.id===src.dg); e.preventDefault(); e.stopPropagation();
      const ghost=document.createElement('div'); ghost.className='gdrag'; ghost.textContent=src.dn||''; ghost.style.display='none'; document.body.appendChild(ghost);
      d={k:src.dk,g:src.dg,u:src.du||'',c:grp&&!grp.teeTime?grp.course:'',h:grp&&!grp.teeTime?(+grp.startHole||1):0,ghost,to:null,x0:e.clientX,y0:e.clientY,moved:false}; if(src.dk!=='g'){ d.c=''; d.h=0; }
      el.setPointerCapture&&el.setPointerCapture(e.pointerId);
      el.onpointermove=m=>{ if(!d) return; if(!d.moved){ if(Math.abs(m.clientX-d.x0)+Math.abs(m.clientY-d.y0)<5) return; d.moved=true; document.body.classList.add('dragging'); root.classList.add('ts-drag'); ghost.style.display=''; }
        ghost.style.left=m.clientX+12+'px'; ghost.style.top=m.clientY-14+'px'; const to=target(m.clientX,m.clientY); if(to!==d.to){ clear(); d.to=to; if(to) to.classList.add('dropto'); }
        if(m.clientY<70) window.scrollBy(0,-10); else if(m.clientY>innerHeight-70) window.scrollBy(0,10); };
      const end=()=>{ if(!d) return; const x=d; d=null; x.ghost.remove(); document.body.classList.remove('dragging'); root.classList.remove('ts-drag'); clear(); el.onpointermove=null; el.onpointerup=null; el.onpointercancel=null; if(x.moved&&x.to) sheetDrop(ev,x,x.to.dataset); else if(render.late) render(); };
      el.onpointerup=end; el.onpointercancel=end; }; });
}
function sheetDrop(ev,d,t){
  const G=id=>ev.groups.find(x=>x.id===id), where=g=>`${courseShort(g.course)} ${g.teeTime?fmtTime(g.teeTime):'hole '+(+g.startHole||1)}`; let msg='';
  if(d.k==='g'){ const a=G(d.g); if(!a) return;
    if(t.tk==='group'){ const b=G(t.tg); if(!b||b===a) return; const pa={course:a.course,startHole:a.startHole,teeTime:a.teeTime||''}; Object.assign(a,{course:b.course,startHole:b.startHole,teeTime:b.teeTime||''}); Object.assign(b,pa);
      const i=ev.groups.indexOf(a), j=ev.groups.indexOf(b); ev.groups[i]=b; ev.groups[j]=a; msg=`Swapped — ${a.code} on ${where(a)}, ${b.code} on ${where(b)}`; }
    else { a.course=t.tc; a.startHole=+t.th||1; a.teeTime=t.tk==='time'?t.tt:''; ev.groups=ev.groups.filter(x=>x!==a).concat([a]); msg=`${a.code} → ${where(a)}`; } }
  else { const from=d.g==='pool'?null:G(d.g), is=k=>p=>k.startsWith('p~')?p.id===k.slice(2):p.team===k, mine=is(d.u), ps=(from?from.players:(ev.pool||[])).filter(mine); if(!ps.length) return;
    const take=()=>{ if(from) from.players=from.players.filter(p=>!mine(p)); else ev.pool=(ev.pool||[]).filter(p=>!mine(p)); }, who=ps.length>1&&!d.u.startsWith('p~')?'Team '+teamNo(d.u):ps[0].name;
    if(t.tk==='unit'){ const to=G(t.tg); if(!to) return; const theirs=is(t.tu), qs=to.players.filter(theirs); take(); to.players=to.players.filter(p=>!theirs(p)).concat(ps); if(from) from.players=from.players.concat(qs); else ev.pool=(ev.pool||[]).concat(qs); msg=`${who} swapped into ${to.code}`; }
    else if(t.tk==='group'){ const to=G(t.tg); if(!to) return; take(); to.players=to.players.concat(ps); msg=`${who} → group ${to.code} (${where(to)})`; }
    else if(t.tk==='tray'){ take(); ev.pool=(ev.pool||[]).concat(ps); msg=`${who} is out of the groups`; }
    else { take(); const ng={id:uid(),code:newCode(ev),label:'',course:t.tc,startHole:+t.th||1,teeTime:t.tk==='time'?t.tt:'',players:ps}; ev.groups.push(ng); msg=`${who} → a new group, ${ng.code}, on ${where(ng)}`; }
    if(from&&!from.players.length){ ev.groups=ev.groups.filter(x=>x!==from); msg+=` · group ${from.code} was empty and is gone`; } }
  sheetRelabel(ev); golfSave(ev); render(); if(msg) toast(msg);
}
function groupsConfirmNote(ev){ const hasScores=Object.keys(scoresFor(ev)||{}).length>0;
  return ev.groups.length?`<div class="banner">This replaces the ${ev.groups.length} current groups and their group IDs.${hasScores?' Scores already entered stay with each player.':''}${ev.status==='live'?' Scoring is open — re-share group IDs with players.':''}</div>`:''; }
/* one way in: with flights the groups are built inside each flight on its course and start; without, from the field */
function buildGroups(ev){ if(!evPlayers(ev).length){ toast('Import or add the field first'); return; } const F=ev.flights||{}; return F.count?buildGroupsFromFlights(ev):buildGroupsFromField(ev); }
function buildGroupsFromFlights(ev){
  const F=ev.flights; if(!F||!F.count){ toast('Set flights first'); return; }
  const basis=F.basis||'course', TM=needsTeams(ev)||F.unit==='team', unit=TM?'team':'player', one=F.count<2;
  const units=flightUnits(ev,basis,unit), sz={}; units.forEach(u=>{ sz[u.members.length]=(sz[u.members.length]||0)+1; });
  const typ=+((Object.entries(sz).sort((a,b)=>b[1]-a[1])[0]||[1])[0])||1, size0=Math.max(typ,Math.min(6,F.groupSize||4)), teamsMade=TM&&typ>1;   // the usual team size decides how many teams share a group
  const P=flightPlan(ev), rnd=new Map(units.map(u=>[u,secureInt(1000000)])), nPl=units.reduce((a,u)=>a+u.members.length,0);
  const anyShot=F.names.some(n=>!(P[n]&&P[n].start==='tee')), anyTee=F.names.some(n=>P[n]&&P[n].start==='tee');
  const tnum=u=>{ const n=teamNo(u.members[0].p.team); return isFinite(n)?n:1e6; };
  const build=(size,order,holes)=>{ const per=Math.max(1,Math.round(size/typ)), key=u=>order==='team'?tnum(u):order==='random'?rnd.get(u):(u.val==null?999:u.val);
    const us=units.map(u=>({members:u.members,label:u.label,val:key(u),src:u}));
    const plan={flights:F.names.map(n=>({name:n,units:us.filter(u=>one||u.members.every(m=>m.p.flight===n)).sort((a,b)=>a.val-b.val||a.label.localeCompare(b.label))}))};
    const loose=us.filter(u=>!plan.flights.some(f=>f.units.includes(u)));
    const gs=buildFlightGroups(ev,plan,per,F.courseOf||F.courses||'split','shotgun',P,holes);
    for(let i=0;i<loose.length;i+=per){ const g2=loose.slice(i,i+per); gs.push({id:uid(),code:newCode({groups:gs}),course:ev.defaultCourse||homeCourseId(),startHole:1,label:'Not in a flight',players:g2.flatMap(u=>u.members.map(m=>({...m.p})))}); }
    return {gs,per}; };
  const isB=x=>/\d B( ·|$)/.test(x.label), last=p=>{ const w=String(p.name||'').trim().split(/\s+/); while(w.length>1&&/^(jr|sr|ii|iii|iv|[a-z])\.?$/i.test(w[w.length-1])) w.pop(); return w[w.length-1]||''; };
  const who=x=>{ const ks=[...new Set(x.players.map(p=>p.team).filter(Boolean))].map(teamNo).filter(isFinite); return (teamsMade&&ks.length?`<b>Team ${ks.join(' & ')}</b> `:'')+`<span class="muted">${esc(x.players.map(last).join(', '))}</span>`; };
  const summary=(gs,per,holes)=>F.names.map(n=>{ const fg=gs.filter(x=>x.flight===n), tee=P[n]&&P[n].start==='tee', used=new Set(fg.map(x=>x.startHole)), open=holes.filter(h=>!used.has(h)), off=ALL18.filter(h=>!holes.includes(h));
      return `<div class="mr num" style="grid-template-columns:${one?'':'70px '}minmax(0,1fr)">${one?'':`<b>Flight ${n}</b>`}<div class="cell2"><span>${fg.length} group${fg.length===1?'':'s'}${teamsMade?` · ${per===1?'one team':per+' teams'} each`:''} · ${courseById(fg[0]?.course)?.name||''} · ${tee?'tee times off hole '+P[n].hole:'shotgun'}</span><small>${tee?fg.map(x=>fmtTime(x.teeTime)).join(', '):'Holes '+fg.map(x=>x.startHole+(isB(x)?'B':'')).join(', ')+(one&&open.length&&open.length<=8?` · open: ${open.join(', ')}`:'')+(one&&off.length&&off.length<=8?` · not used: ${off.join(', ')}`:'')}</small></div></div>`; }).join('')
    +`<div class="ts-prev">${gs.slice().sort((a,b)=>(a.teeTime||'').localeCompare(b.teeTime||'')||a.course.localeCompare(b.course)||a.startHole-b.startHole).map(x=>`<div class="mr" style="grid-template-columns:${gs.some(y=>y.teeTime)?'112px':'84px'} minmax(0,1fr)"><b class="num">${x.teeTime?fmtTime(x.teeTime):'Hole '+x.startHole+(isB(x)?'B':'')}${one||!x.flight?'':` <span class="muted" style="font-weight:400">${esc(x.flight)}</span>`}</b><span>${who(x)}</span></div>`).join('')}</div>`;
  const perOpts=[]; for(let k=1;k*typ<=Math.max(6,typ);k++) perOpts.push([k*typ,k===1?`One team — ${typ} players`:`${k} teams — ${k*typ} players`]);
  const first=anyTee&&!anyShot?'first off the tee':'on the first hole';
  const orders=[['hcp',`By handicap — the lowest ${teamsMade?'team':'players'} ${first}`]].concat(teamsMade?[['team',`In team order — Team 1 ${first}, then Team 2…`]]:[],[['random',`Random draw for the ${anyTee&&!anyShot?'tee times':'holes'}`]]);
  openDrawer({kicker:ev.name+' · Groups',title:teamsMade?'Build groups from the teams':'Build groups',saveLabel:ev.groups.length?'Rebuild groups':'Build groups',wide:true,
    body:`<p style="margin:0">${teamsMade?`<b>${units.length} teams</b> are set. Every group is made of whole teams, so a team always plays together`:`<b>${nPl} players</b>, grouped in the order you choose`}${one?'':` — inside each of the ${F.count} flights`}. The course and the start (${anyShot&&anyTee?'shotgun or tee times':anyTee?'tee times':'a shotgun'}) come from the Flights step.</p>`+
      pair(field(teamsMade?'Teams in each group':'Players in each group','bgN',size0,{type:'select',options:teamsMade?perOpts:[2,3,4,5,6].filter(n=>n>=Math.min(typ,6)).map(n=>[n,n+' players'])}),field(anyTee&&!anyShot?'Who goes off first':'Who starts where','bgO',teamsMade?'team':'hcp',{type:'select',options:orders}))+
      (anyShot?field('Shotgun holes to use','bgH',F.holes||'1-18',{ph:'1-18',hint:`The groups fill these holes in this order. Leave a hole out to keep it open (<b>1-6, 8-18</b>) or start on the back (<b>10-18, 1-9</b>). More groups than holes double up as A and B, par 5s first. You can drag any group to another hole afterwards.`}):'')+
      (needsTeams(ev)&&!teamsMade?'<div class="banner">The teams are not set, so these groups are just players in order. Set the teams first (the Teams step) to keep each team together.</div>':'')+
      `<div class="fld"><span class="lbl">What you will get</span><div class="mini" id="bgSum"></div></div><div id="bgOdd"></div>${groupsConfirmNote(ev)}`,
    wire:r=>{ const q=id=>r.querySelector('#'+id), upd=()=>{ const size=+q('bgN').value||size0, holes=parseHoles(q('bgH')?q('bgH').value:''), {gs,per}=build(size,q('bgO').value,holes); r._b={gs,per,size,holes:q('bgH')?q('bgH').value.trim():''}; q('bgSum').innerHTML=summary(gs,per,holes);
        const o=gs.filter(x=>x.players.length!==size); q('bgOdd').innerHTML=o.length?`<div class="banner">${o.length} group${o.length>1?'s':''} won’t be ${size}: ${esc(o.slice(0,8).map(x=>x.players.length+' players'+(one||!x.flight?'':' · Flight '+x.flight)).join('; '))}${o.length>8?'…':''}.</div>`:''; };
      q('bgN').onchange=upd; q('bgO').onchange=upd; if(q('bgH')) q('bgH').oninput=upd; upd(); },
    save:()=>{ const b=$('dBody')._b; if(!b) return false; ev.groups=b.gs.map(({flight,...grp})=>grp); ev.pool=[]; F.groupSize=b.size; F.perGroup=b.per; if(b.holes&&b.holes!=='1-18') F.holes=b.holes; else delete F.holes; sheetRelabel(ev);
      golfSave(ev); toast(`${ev.groups.length} groups built${teamsMade?` — ${b.per===1?'one team':b.per+' teams'} each`:''}`); }});
}
function buildGroupsFromField(ev){
  const all=evPlayers(ev); if(!all.length){ toast('Import or add the field first'); return; }
  const units=[], seen=new Map(); all.forEach(({p})=>{ const k=p.team||('p'+p.id); if(!seen.has(k)){ seen.set(k,[]); units.push(seen.get(k)); } seen.get(k).push(p); });
  openDrawer({kicker:ev.name+' · Groups',title:'Build groups from the field',saveLabel:'Build groups',
    body:`<p style="margin:0">${all.length} players${units.some(u=>u.length>1)?` in ${units.length} teams — teams stay together`:''}. No flights are set, so groups follow field order.</p>`+
      pair(field('Players per group','bgN',Math.max(2,Math.min(6,teamSizeOf(ev)>=3?teamSizeOf(ev):4)),{type:'select',options:[[2,'2'],[3,'3'],[4,'4'],[5,'5'],[6,'6']]}),field('Courses','bgC',(evTourney(ev)||{}).course&&courseById(evTourney(ev).course)?evTourney(ev).course:golfData().courses.length>1?'split':(golfData().courses[0]||{}).id,{type:'select',options:golfData().courses.map(c=>[c.id,'All on '+courseShort(c.id)]).concat(golfData().courses.length>1?[['split',`Split between ${courseShort(golfData().courses[0].id)} and ${courseShort(golfData().courses[1].id)}`]]:[])}))+
      field('Start','bgS','shotgun',{type:'select',options:[['shotgun','Shotgun — groups spread across holes 1–18'],['one','Everyone off hole 1']]})+groupsConfirmNote(ev),
    save:()=>{ const size=+fv('bgN'), mode=fv('bgC'), start=fv('bgS'); const groups=[]; let cur=[];
      for(const u of units){ if(cur.length&&cur.length+u.length>size){ groups.push(cur); cur=[]; } cur=cur.concat(u); } if(cur.length) groups.push(cur);
      const half=Math.ceil(groups.length/2); const out=[];
      const CIDS=courseIds(), c1=ev.defaultCourse||CIDS[0]||'oak', c2=CIDS.find(x=>x!==c1)||c1;
      groups.forEach((ps,i)=>{ const course=mode==='split'?(i<half?c1:c2):mode; const idx=mode==='split'?(i<half?i:i-half):i;
        const startHole=start==='shotgun'?(idx%18)+1:1; const dbl=start==='shotgun'&&idx>=18?' B':'';
        out.push({id:uid(),code:newCode({groups:out}),label:`${courseShort(course)} ${start==='shotgun'?startHole+dbl:'#'+(i+1)}`,course,startHole,players:ps.map(p=>({...p}))}); });
      ev.groups=out; ev.pool=[]; golfSave(ev); toast(`${ev.groups.length} groups built`); }});
}

/* ---------- scorecard viewer ---------- */
function viewCard(ev,grp,highlight){
  const pub=publicEvent(ev), pg=pub.groups.find(x=>x.id===grp.id);
  openDrawer({kicker:ev.name+' · Group '+grp.code,title:'Scorecard',wide:'x',saveLabel:'Correct scores',
    body:scorecardHTML(pub,pg,scoresFor(ev),{highlight,teePicks:golfTees[ev.id]})+`<div class="actions" style="justify-content:flex-end"><button class="btn sm" type="button" id="vcPrint">Print</button></div>`,
    wire:r=>{ r.querySelector('#vcPrint').onclick=()=>{ const html=(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(ev.name)} · ${esc(grp.code)}</title><style>${WC_CSS} body{margin:24px} .wc th:first-child,.wc td:first-child{position:static} @page{size:landscape;margin:12mm}</style></head><body>${scorecardHTML(pub,pg,scoresFor(ev),{teePicks:golfTees[ev.id]})}<script>setTimeout(()=>print(),400)<\/script></body></html>`); const w=window.open(URL.createObjectURL(new Blob([html],{type:'text/html'})),'_blank'); if(!w) toast('Allow pop-ups to print'); }; },
    save:()=>{ setTimeout(()=>scoreSheet(ev,grp,highlight),0); }});
}

/* ============ Printed tournament scorecards (one per group, QR for live scoring) ============ */
const QR_SRC=['https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js','https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'];
const groupLink=(ev,grp)=>scoringLink(ev)+'&g='+encodeURIComponent(grp.code);
/* The Flagstick crest for navy grounds (white and gold), embedded as data so print pages, overlays and PDFs never wait on
   a file. The PNG is loaded once at start-up; until it has arrived (or on file://, where the canvas is tainted) callers
   get its address instead. */
const CREST_URL=SITE_BASE+'flagstick-crest-light.png', CREST_IMG=new Image(); let CREST_DATA='';
try{ CREST_IMG.src=CREST_URL; }catch(_){}
function crestSrc(){ const bl=typeof brandLogo==='function'?brandLogo():null; if(bl) return bl; if(CREST_DATA) return CREST_DATA;
  try{ if(CREST_IMG.complete&&CREST_IMG.naturalWidth){ const c=document.createElement('canvas'); c.width=CREST_IMG.naturalWidth; c.height=CREST_IMG.naturalHeight; c.getContext('2d').drawImage(CREST_IMG,0,0); CREST_DATA=c.toDataURL('image/png'); return CREST_DATA; } }catch(_){}
  return CREST_URL; }
function printCardHTML(ev,pub,grp,teamKeyOnly,opt){ opt=opt||{};
  const pg0=pub.groups.find(x=>x.id===grp.id), c=pub.courses[grp.course]; if(!pg0||!c) return '';
  const allTeams=isTeamEvent(pub)?groupTeams(pg0):[], mine=teamKeyOnly?allTeams.find(t=>t.key===teamKeyOnly):null;
  const pg=mine?{...pg0,players:mine.members}:pg0, markers=mine?allTeams.filter(t=>t!==mine):[];
  /* players print lowest Handicap Index first — the A player on top (the owner, Dec 9: "The score cards should also be in handicap order") */
  const ixOf=new Map(grp.players.map(p=>[p.id,playerIndex(p)])), byH=ps=>ps.slice().sort((a,b)=>(ixOf.get(a.id)??99)-(ixOf.get(b.id)??99)||a.name.localeCompare(b.name));
  const TEAM=isTeamEvent(pub)||isMatchEvent(pub)&&teamSizeOf(pub)>=2, net=pub.scoring==='net', start=+grp.startHole||1, split=pub.format==='split';
  const hc=p=>c.hcp[p.set||'M']||c.hcp.M;
  /* yardage rows: the tees the players are on, or every tee box — the tee box challenge has a team play from all of them, while handicaps stay on one tee */
  const mix=teeMixOf(evTourney(ev)), allT=opt.tees==='all', cTees=Object.keys(c.tees||{}).filter(n=>c.tees[n]), mixN=n=>{ const x=mix&&mix.tees.find(y=>y.name.toLowerCase()===n.toLowerCase()); return x?x.n:0; };
  const mTees=mix?cTees.filter(mixN):[], tees=allT?(mTees.length?mTees:cTees):[...new Set(pg.players.map(p=>p.tee))].filter(t=>c.tees&&c.tees[t]);
  const holes=Array.from({length:18},(_,i)=>i+1), scr=h=>(FORMATS[holeFormat(pub,h)]||{}).entry==='team';
  const cells=(fn,cls='')=>holes.slice(0,9).map(h=>`<td class="${cls}${h===start?' st':''}${typeof cls==='function'?'':''}">${fn(h)}</td>`).join('')+`<td class="sum">${fn('out')}</td>`+holes.slice(9).map(h=>`<td class="${cls}${h===start?' st':''}">${fn(h)}</td>`).join('')+`<td class="sum">${fn('in')}</td><td class="sum">${fn('tot')}</td>`;
  const cellsX=fn=>holes.slice(0,9).map(h=>fn(h,h===start)).join('')+'<td class="sum"></td>'+holes.slice(9).map(h=>fn(h,h===start)).join('')+'<td class="sum"></td><td class="sum"></td>';
  const sumP=(arr,k)=>k==='out'?arr.slice(0,9).reduce((a,b)=>a+b,0):k==='in'?arr.slice(9).reduce((a,b)=>a+b,0):arr.reduce((a,b)=>a+b,0);
  const phTxt=v=>typeof v==='number'?(v<0?'+'+(-v):v):'';
  const plFmt=eventFormats(pub).find(f=>(FORMATS[f]||{}).entry==='player');
  const plPH=p=>plFmt?segPH(pub,p,plFmt):null;
  const anyW=pg.players.some(p=>p.set==='W');
  const dots=k=>k>0?'<i></i>'.repeat(Math.min(k,2)):k<0?'<i class="plus">+</i>':'';
  const pRow=p=>`<tr class="pr"><th><b>${esc(p.name)}</b><span>${allT&&net?'Hcp from ':''}${esc(p.tee)}${p.flight?' · Flight '+esc(p.flight):''}</span></th>${cellsX((h,st)=>{ if(scr(h)) return `<td class="x${st?' st':''}"></td>`;
      const f=holeFormat(pub,h), ph=segPH(pub,p,f); return `<td class="${st?'st':''}">${typeof ph==='number'?dots(strokesAt(pub,c,p.set,h,ph)):''}</td>`; })}<td class="sum hc">${phTxt(plPH(p))}</td><td class="sum"></td></tr>`;
  const teams=TEAM?groupTeams(pg):[];
  const oneBallFmt=eventFormats(pub).find(f=>(FORMATS[f]||{}).entry==='team');
  const tRow=(t,i)=>{ const tph=oneBallFmt?teamPH(pub,oneBallFmt,t.members):null;
    const what=split?`${FORMAT_LABEL[pub.front]} front · ${FORMAT_LABEL[pub.back]} back`:(oneBallFmt?'One team score each hole':unitOf(pub)==='points'?'Best points each hole':(net?'Lowest net score each hole':'Lowest score each hole'));
    return `<tr class="tb"><th><b>${mine?'Team':'Team '+(i+1)}</b><span>${esc(split?what:formatSummary(pub)+' · '+what)}</span></th>${cellsX((h,st)=>`<td class="${st?'st':''}">${scr(h)&&tph!=null?dots(strokesAt(pub,c,t.captain.set,h,tph)):''}</td>`)}<td class="sum hc">${tph!=null?phTxt(tph):''}</td><td class="sum"></td></tr>`; };
  const fmtRow=split?`<tr class="fm"><th>Format</th><td colspan="10">${esc(FORMAT_LABEL[pub.front])}${(FORMATS[pub.front]||{}).entry==='team'?' — one team score':teamHolesExtra(pub).filter(h=>h<=9).length?' · one team score on '+teamHolesExtra(pub).filter(h=>h<=9).join(' & '):''}</td><td colspan="11">${esc(FORMAT_LABEL[pub.back])}${(FORMATS[pub.back]||{}).entry==='team'?' — one team score':' — everyone plays their own ball'}${teamHolesExtra(pub).filter(h=>h>9).length?' · one team score on '+teamHolesExtra(pub).filter(h=>h>9).join(' & '):''}</td><td colspan="2"></td></tr>`:'';
  const allowTxt=eventFormats(pub).map(f=>{ const k=allowKey(pub,f), v=pctFor(pub,k); return `${FORMAT_LABEL[f].toLowerCase()} ${Array.isArray(v)?v.join('/'):v}%`; }).join(' · ');
  const startBig=grp.teeTime?fmtTime(grp.teeTime):'Hole '+start+(grp.label&&/ B /.test(grp.label)?'B':'');
  const sgAt=shotgunAt(ev,grp), startSub=grp.teeTime?(start!==1?'Tee time · off hole '+start:'Tee time'):sgAt?'Shotgun · '+fmtTime(sgAt):'Shotgun start';
  return `<section class="pc${mine?' team':''}">
  <header><img src="${crestSrc()}" alt=""><div class="ttl"><b>${esc(pub.name)}</b><span>${esc([pub.date?new Date(pub.date+'T12:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'}):'',c.name].filter(Boolean).join(' · '))}</span><span>${esc(formatSummary(pub))} · ${net?'Net':'Gross'}${pg.players[0]&&pg.players[0].flight?' · Flight '+esc(pg.players[0].flight):''}</span></div>
    <div class="grp"><span>${esc(startSub)}</span><b class="when">${esc(startBig)}</b><em>Group ${esc(grp.code)}</em></div></header>
  ${mine?`<div class="who"><div><span>Team</span><b>${esc(byH(mine.members).map(p=>p.name).join(' & '))}</b></div>${markers.length?`<div><span>Marker — keeps this card</span><b>${esc(markers.map(t=>byH(t.members).map(p=>p.name).join(' & ')).join(' · '))}</b></div>`:''}</div>`:''}
  <table>
    ${fmtRow}
    <tr class="hd"><th>Hole</th>${cells(h=>typeof h==='number'?h:h==='out'?'Out':h==='in'?'In':'Tot')}<td class="sum">Hcp</td><td class="sum">Net</td></tr>
    ${tees.map(t=>`<tr class="yd"><th>${esc(t)}${allT&&mixN(t)?` <em>× ${mixN(t)}${mix.per==='round'?'':' a nine'}</em>`:''}</th>${cells(h=>typeof h==='number'?c.tees[t][h-1]:sumP(c.tees[t],h))}<td class="sum"></td><td class="sum"></td></tr>`).join('')}
    <tr class="pa"><th>Par</th>${cells(h=>typeof h==='number'?(anyW&&c.par.W[h-1]!==c.par.M[h-1]?c.par.M[h-1]+'/'+c.par.W[h-1]:c.par.M[h-1]):sumP(c.par.M,h))}<td class="sum"></td><td class="sum"></td></tr>
    <tr class="si"><th>Handicap</th>${cells(h=>typeof h==='number'?c.hcp.M[h-1]:'')}<td class="sum"></td><td class="sum"></td></tr>
    ${TEAM&&!isMatchEvent(pub)?teams.map((t,i)=>byH(t.members).map(pRow).join('')+tRow(t,i)).join(''):byH(pg.players).map(pRow).join('')}
    ${anyW?`<tr class="si"><th>Women’s hcp</th>${cells(h=>typeof h==='number'?c.hcp.W[h-1]:'')}<td class="sum"></td><td class="sum"></td></tr>`:''}
  </table>
  <footer><div class="notes"><span><i></i> Stroke received${pg.players.some(p=>typeof p.ph==='number'&&p.ph<0)?' · <i class="plus">+</i> stroke given back':''}${oneBallFmt?' · <b class="xk"></b> team-score hole — one score per team':''} · <b class="stk">▌</b> first hole${net?` · Allowances: ${esc(allowTxt)}`:''}${allT&&mix?` · <b class="mx">Tee boxes ${esc(teeMixPer(mix))}: ${esc(teeMixText(mix,' · '))}</b> — your choice of holes${net&&pg.players[0]?'; strokes are from the '+esc(pg.players[0].tee)+' tees':''}`:''}</span>
      <div class="sig"><span>Scorer</span><span>Attest</span></div></div>
    <div class="qr"><div class="qrc" data-qr="${esc(groupLink(ev,grp))}"></div><div><b>Live scoring</b><span>Scan with your phone camera — opens group ${esc(grp.code)} ready to score.</span></div></div></footer>
</section>`;
}

const PRINT_CSS=`
@page{size:letter portrait;margin:.3in}
*{box-sizing:border-box} body{margin:0;font-family:'Public Sans',Arial,sans-serif;color:#14222B;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.sheet{display:flex;flex-direction:column}
.pc{height:4.98in;border:1.5px solid #0F2A38;border-radius:6px;overflow:hidden;display:flex;flex-direction:column;break-inside:avoid;page-break-inside:avoid;margin-bottom:.2in}
.one .pc{height:auto;min-height:7.4in} .one .pc{break-after:page;page-break-after:always;margin:0}
.two .pc:nth-of-type(2n){break-after:page;page-break-after:always}
.pc header{display:flex;align-items:center;gap:10px;background:#0F2A38;color:#fff;padding:7px 12px;border-bottom:3px solid #C7A13A}
.pc header img{width:30px;height:36px;object-fit:contain}
.pc .ttl{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.2}
.pc .ttl b{font-family:'Cormorant Garamond',Georgia,serif;font-size:20px;font-weight:700;letter-spacing:.01em}
.pc .ttl span{font-size:9.5px;color:#D8C79A}
.pc .grp{display:flex;flex-direction:column;align-items:center;background:#fff;color:#0F2A38;border-radius:4px;padding:3px 10px;min-width:112px}
.pc .grp span{font-size:8px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#8C6A1F}
.pc .grp b{font-size:20px;letter-spacing:.12em;line-height:1.05}
.pc .grp b.when{letter-spacing:.02em;font-size:21px}
.pc .who{display:flex;gap:18px;padding:5px 12px;border-bottom:1px solid #9AA3A8;background:#FBFAF5}
.pc .who div{display:flex;flex-direction:column;min-width:0}.pc .who span{font-size:7.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#8C6A1F}.pc .who b{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pc .grp em{font-style:normal;font-size:8.5px;font-weight:600}
.pc table{border-collapse:collapse;width:100%;table-layout:fixed;font-variant-numeric:tabular-nums;flex:1}
.pc th,.pc td{border:1px solid #9AA3A8;text-align:center;font-size:9px;padding:0}
.pc th{width:1.22in;text-align:left;padding:0 5px;font-weight:600}
.pc td.sum{background:#F2EEE3;font-weight:700;width:.34in}
.pc tr.hd th,.pc tr.hd td{background:#0F2A38;color:#fff;font-weight:700;height:15px}
.pc tr.hd td.sum{background:#1F3F55}
.pc tr.yd td,.pc tr.yd th{height:13px;font-size:8px;color:#56626A}
.pc tr.yd th em{font-style:normal;font-weight:800;color:#8C6A1F;margin-left:3px}.pc .notes .mx{color:#0F2A38}
.pc tr.pa td,.pc tr.pa th{height:14px;font-weight:700;background:#E8EDF0}
.pc tr.si td,.pc tr.si th{height:12px;font-size:7.5px;color:#56626A}
.pc tr.pr th{height:31px;line-height:1.15}
.pc.team tr.pr th,.pc.team tr.pr td{height:44px}.pc.team tr.tb th,.pc.team tr.tb td{height:34px}
.pc tr.pr th b{display:block;font-size:9.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pc tr.pr th span,.pc tr.tb th span{display:block;font-size:7px;color:#56626A;font-weight:500}
.pc tr.pr td{position:relative;height:31px}
.pc tr.pr td i,.pc tr.tb td i{position:absolute;top:2px;width:4.5px;height:4.5px;border-radius:50%;background:#14222B;left:2px}
.pc tr.pr td i+i,.pc tr.tb td i+i{left:8px}
.pc tr.tb td{position:relative}
.pc tr.pr td i.plus,.pc tr.tb td i.plus{background:none;font-style:normal;font-size:8px;font-weight:800;width:auto;height:auto;top:0}
.pc tr.pr td.hc{font-size:11px}
.pc tr.tb th,.pc tr.tb td{height:24px;background:#FBF4E0}
.pc tr.tb th b{font-size:8.5px}
.pc td.st{box-shadow:inset 3px 0 0 #C7A13A}
.pc tr.hd td.st{background:#C7A13A;color:#0F2A38}
.pc tr.fm th,.pc tr.fm td{background:#F6ECCF;color:#6B4F12;font-weight:800;font-size:8.5px;height:14px;letter-spacing:.03em}
.pc td.x{background:repeating-linear-gradient(135deg,#F4F1EA 0 5px,#E4DFD3 5px 6px)}
.pc .notes .xk{display:inline-block;width:12px;height:8px;background:repeating-linear-gradient(135deg,#F4F1EA 0 3px,#E4DFD3 3px 4px);border:1px solid #9AA3A8;vertical-align:0}
.pc footer{display:flex;gap:12px;align-items:stretch;padding:6px 10px;border-top:1px solid #9AA3A8}
.pc .notes{flex:1;display:flex;flex-direction:column;justify-content:space-between;font-size:8px;color:#56626A}
.pc .notes i{display:inline-block;width:5px;height:5px;border-radius:50%;background:#14222B;vertical-align:1px}
.pc .notes i.plus{background:none;font-style:normal;font-weight:800;color:#14222B;width:auto;height:auto}
.pc .notes .stk{color:#C7A13A}
.pc .sig{display:flex;gap:18px}.pc .sig span{flex:1;padding-top:2px;font-size:9px;font-weight:700;color:#14222B;margin-top:14px}
.pc .qr{display:flex;align-items:center;gap:7px;width:2.1in}
.pc .qrc{width:.78in;height:.78in;flex-shrink:0}.pc .qrc svg,.pc .qrc img{width:100%;height:100%;display:block}
.pc .qr b{display:block;font-size:9.5px;color:#0F2A38}.pc .qr span{font-size:7.5px;color:#56626A;line-height:1.25;display:block}
.one .pc th,.one .pc td{font-size:11px}.one .pc tr.pr td,.one .pc tr.pr th{height:44px}.one .pc .qrc{width:1in;height:1in}
@media screen{ body{background:#E9E4D6;padding:20px} .sheet{max-width:8.1in;margin:0 auto} .pc{background:#fff} .bar{max-width:8.1in;margin:0 auto 14px;display:flex;gap:10px;align-items:center;font:14px 'Public Sans',sans-serif} .bar button{height:38px;padding:0 16px;border-radius:8px;border:1px solid #0F2A38;background:#0F2A38;color:#fff;font-weight:700;cursor:pointer} }
@media print{ .bar{display:none} }
`;
/* a card that fits half a letter sheet cut across its middle: the page prints sideways, two cards of 11 × 4.25 in */
const HALF_CSS=`
@page{size:letter landscape;margin:0}
.half .pc{height:3.79in;margin:.22in .28in;border-radius:5px}
.half .pc:nth-of-type(2n){break-after:page;page-break-after:always}
.half .cut{height:0;border-top:1px dashed #9AA3A8;margin:0 .1in}
.half .pc header{padding:4px 12px;gap:9px} .half .pc header img{width:24px;height:29px} .half .pc .ttl b{font-size:17px} .half .pc .ttl span{font-size:9px}
.half .pc .grp{flex-direction:row;align-items:baseline;gap:8px;padding:3px 10px} .half .pc .grp b,.half .pc .grp b.when{font-size:18px}
.half .pc .who{padding:3px 12px;gap:24px} .half .pc .who b{font-size:10.5px}
.half .pc th{width:1.7in} .half .pc td.sum{width:.42in} .half .pc th,.half .pc td{font-size:9.5px}
.half .pc tr.pr th,.half .pc tr.pr td,.half .pc.team tr.pr th,.half .pc.team tr.pr td{height:auto}
.half .pc tr.tb th,.half .pc tr.tb td,.half .pc.team tr.tb th,.half .pc.team tr.tb td{height:auto}
.half .pc tr.pr th b{font-size:10.5px} .half .pc tr.pr th span,.half .pc tr.tb th span{font-size:7.5px} .half .pc tr.tb th b{font-size:9.5px}
.half .pc footer{padding:3px 10px 4px;gap:14px;align-items:center} .half .pc .notes{gap:2px} .half .pc .sig span{margin-top:11px}
.half .pc .qr{width:1.75in;gap:6px} .half .pc .qrc{width:.5in;height:.5in} .half .pc .qr b{font-size:8.5px} .half .pc .qr span{font-size:7px}
@media screen{ .sheet.half{max-width:11in;background:#fff} .half~.x{display:none} }
`;
function printScorecards(ev){
  if(!ev.groups.length){ toast('Build groups first'); return; }
  if(scoringIsOff(ev)) toast('Live scoring is off — turn it on before the round so the QR codes work on the course');
  const flights=(ev.flights&&ev.flights.names)||[];
  openDrawer({kicker:ev.name,title:'Print scorecards',saveLabel:'Open print preview',
    body:`<p style="margin:0">Tournament cards with the event, flight, tee time or starting hole and group ID up top; each player’s playing handicap with dots on the holes they get strokes${ev.format==='bestball'?'; a blank best-ball line per team':''}; and a QR code that opens live scoring with that group already joined.</p>`+
      (evTeam(ev)?field('Cards','pcU','team',{type:'select',options:[['team','One per team — teams swap cards and keep each other’s score'],['group','One per group']],hint:'Team cards print in group order, two to a page.'}):'')+
      field('Yardages','pcY',teeMixOf(evTourney(ev))?'all':'played',{type:'select',options:[['all',teeMixOf(evTourney(ev))?'Every tee box in the tee box challenge ('+teeMixText(teeMixOf(evTourney(ev)))+')':'Every tee box on the course'],['played','Only the tees handicaps are figured from']]})+
      field('Layout','pcL','half',{type:'select',options:[['half','Half sheet — 11 × 4¼ in, two to a letter page, cut across the middle'],['two','Two cards per upright letter page'],['one','One large card per page']],hint:'The half sheet prints sideways (landscape) with a cut line across the middle of the page.'})+
      (flights.length?field('Groups','pcF','',{type:'select',options:[['','All '+ev.groups.length+' groups']].concat(flights.map(f=>[f,'Flight '+f+' only']))}):'')+
      field('Order','pcO','hole',{type:'select',options:[['hole','By course and starting hole'],['flight','By flight'],['code','By group ID']]})+
      `<p class="hint">Printing uses your browser’s print dialog — choose “Save as PDF” to send it to the pro shop. The QR codes point to ${esc(scoringLink(ev).replace(/^https?:\/\//,''))}.</p>`,
    save:()=>{
      const fsel=$('pcF')?fv('pcF'):'', order=fv('pcO'), layout=fv('pcL'), pub=publicEvent(ev), copt={tees:fv('pcY')};
      let gs=ev.groups.filter(g=>!fsel||g.players.some(p=>p.flight===fsel));
      gs=gs.slice().sort(order==='code'?(a,b)=>a.code.localeCompare(b.code):order==='flight'?(a,b)=>((a.players[0]||{}).flight||'~').localeCompare((b.players[0]||{}).flight||'~')||(a.course+a.startHole).localeCompare(b.course+b.startHole,undefined,{numeric:true}):(a,b)=>a.course.localeCompare(b.course)||(+a.startHole-+b.startHole)||a.label.localeCompare(b.label));
      const base=SITE_BASE;
      const team=isTeamEvent(pub)&&fv('pcU')!=='group';
      const cards=gs.flatMap(g=>{ const pg=pub.groups.find(x=>x.id===g.id); return team&&pg?groupTeams(pg).map(t=>printCardHTML(ev,pub,g,t.key,copt)):[printCardHTML(ev,pub,g,null,copt)]; });
      const html=(`<!doctype html><html><head><meta charset="utf-8"><base href="${base}"><title>${esc(ev.name)} · Scorecards</title>
        <style>${PRINT_CSS}${layout==='half'?HALF_CSS:''}</style></head>
        <body><div class="bar"><button onclick="print()">Print</button><span id="st">Preparing ${cards.length} cards…</span></div><div class="sheet ${layout}">${layout==='half'?cards.map((c,i)=>c+(i%2===0&&i<cards.length-1?'<div class="cut"></div>':'')).join(''):cards.join('')}</div>
        <script>
        (function(){ var srcs=${JSON.stringify(QR_SRC)}, i=0;
          var fl=document.createElement('link'); fl.rel='stylesheet'; fl.href='https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@700&family=Public+Sans:wght@400;600;700;800&display=swap'; document.head.appendChild(fl);
          function draw(){ document.querySelectorAll('[data-qr]').forEach(function(el){ var q=qrcode(0,'M'); q.addData(el.getAttribute('data-qr')); q.make(); el.innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true}); });
            document.getElementById('st').textContent='${cards.length} cards ready'; setTimeout(function(){ print(); },500); }
          function load(){ if(i>=srcs.length){ document.getElementById('st').textContent='QR codes couldn’t load — check the connection, then reload'; return; }
            var s=document.createElement('script'); s.src=srcs[i++]; s.onload=draw; s.onerror=load; document.head.appendChild(s); }
          var go=false; function once(){ if(go) return; go=true; load(); }
          if(document.fonts&&document.fonts.ready) document.fonts.ready.then(once); setTimeout(once,1200);
        })();
        <\/script></body></html>`);
      const w=window.open(URL.createObjectURL(new Blob([html],{type:'text/html'})),'_blank'); if(!w){ toast('Allow pop-ups for this site to print'); return false; }
      return undefined; }});
}

