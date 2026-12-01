/* ============ The organization's website (site.js) ============
   The owner, Dec 1, 2026: "a web page for the MGA. You'll navigate to www.wcccmga.org. Every organization and every club should have
   this option to add as well… talks about the current board members… a place for us to upload the bylaws and code of conduct and a
   membership directory, as well as upcoming events, the year calendar… inviting for members… easy to digest on both mobile and desktop…
   a new members registration link on it as well."
   Every hub (the club, an association, a group) has Settings → Website (`vSiteSettings`): on / off, the Flagstick address
   (<slug>.flagstickhub.com/<org>/site), the organization's own domain (www.wcccmga.org — `org_sites.hosts`, the DNS note), the tagline and
   the welcome text, the contact line, which sections show, the documents (uploaded to the public bucket `sites`), extra dates for the
   calendar — `db.site`. `sitePub()` is the page's copy (org-site-setup.sql, table `org_sites`): the board from `db.board` (names and
   roles; e-mails only when the board says so), the documents, the events (the tournaments from this year on, the club's public events,
   the extra dates) with the registration link of a tournament whose sign-up is open, the members as names only when that section is on,
   the new-member registration link when that page is on, the BAND invite. `siteAfterRender()` republishes a changed copy a moment after
   any render, so a board seat filled or a tournament dated reaches the page without anyone pressing Save. The page (`orgSitePage`:
   /<org>/site, or the organization's own host — `SITE_PAGE` / `SITE_HOST` in core.js; `?site=1` on file://) reads `site_get` or
   `site_by_host` without a sign-in and renders the hero, the chip nav, Next up, the board, the calendar by month, the documents, the
   members and Join. */
let SITE_SIG=null, SITE_BUSY=false, SITE_TIMER=null;
const siteOn=()=>!!db&&!KEYMODE;
const SITE_DEFAULT={on:false,hosts:'',tagline:'',about:'',email:'',phone:'',sections:{board:true,events:true,calendar:true,documents:true,members:false,join:true},boardEmails:false,docs:[],extra:[]};
const SITE_KINDS=[['bylaws','Bylaws'],['conduct','Code of conduct'],['directory','Membership directory'],['rules','Rules & policies'],['minutes','Meeting minutes'],['other','Other']];
function siteSettings(){ const s=db.site||{}; return {on:!!s.on,hosts:s.hosts||'',tagline:s.tagline||'',about:s.about||'',email:s.email||'',phone:s.phone||'',sections:Object.assign({},SITE_DEFAULT.sections,s.sections||{}),boardEmails:!!s.boardEmails,docs:Array.isArray(s.docs)?s.docs:[],extra:Array.isArray(s.extra)?s.extra:[]}; }
const siteLink=()=>HTTP?SITE_BASE+(ORG_ID===HOST_ORG?'':encodeURIComponent(ORG_ID)+'/')+'site':location.href.split('#')[0].split('?')[0]+'?org='+encodeURIComponent(ORG_ID)+'&site=1';
const siteHosts=S=>String((S||siteSettings()).hosts||'').split(/[\s,]+/).map(h=>h.trim().toLowerCase().replace(/^https?:\/\//,'').replace(/\/.*$/,'')).filter(h=>/^[a-z0-9.-]+\.[a-z]{2,}$/.test(h));
const siteCloud=()=>typeof acctCloud==='function'&&acctCloud()&&!KEYMODE;
const siteWhere=t=>{ if(t.venue) return t.venue; const c=t.course&&typeof courseById==='function'?courseById(t.course):null; return (c&&c.name)||(CLUB&&CLUB.name)||''; };
/* every dated thing the page shows, from this calendar year on: the tournaments (with the sign-up link while it is open), the club's public events, the extra dates */
function siteEvents(S){ S=S||siteSettings(); const y0=String(new Date().getFullYear()), out=[];
  (db.tournaments||[]).forEach(t=>{ const d=t.startDate||''; if(d&&d.slice(0,4)<y0) return; if(!d&&String(t.season||'')<y0) return;
    out.push({id:t.id,kind:'tournament',name:t.name,date:d,end:d?dayDate(t,(t.days||1)-1):'',days:t.days||1,where:siteWhere(t),status:t.status||'',reg:(t.reg&&t.reg.status==='open'&&typeof signupLink==='function')?signupLink(t):''}); });
  if(isClub()&&typeof clubEvents==='function') clubEvents().forEach(e=>{ if(!e.public||!e.date||e.date.slice(0,4)<y0) return; out.push({id:e.id,kind:'event',name:e.name,date:e.date,end:e.end||'',time:e.start||'',where:e.where||'',note:e.descr||''}); });
  S.extra.forEach(x=>{ if(!x.date||x.date.slice(0,4)<y0) return; out.push({id:x.id,kind:'date',name:x.name,date:x.date,end:'',time:x.time||'',where:x.where||'',note:x.note||''}); });
  return out.sort((a,b)=>(a.date||'9').localeCompare(b.date||'9')||a.name.localeCompare(b.name)); }
function sitePub(){ const S=siteSettings(), y=Y();
  const board=(db.board||[]).filter(b=>b.memberId).map(b=>{ const m=memberById(b.memberId)||personById(b.memberId); return m?{role:b.role||'',name:memberName(m),term:b.term||'',email:S.boardEmails?(m.email||''):''}:null; }).filter(Boolean);
  const join=(typeof regOn==='function'&&regOn()&&regSettings().on)?{url:regLink(),dues:regDues(),intro:regSettings().intro||''}:null;
  const band=(typeof regOn==='function'&&regOn()&&regSettings().band.link)||'';
  const members=S.sections.members?members_().filter(m=>m.status!=='Inactive'&&(m.first||m.last)).map(m=>({first:m.first||'',last:m.last||''})).sort((a,b)=>a.last.localeCompare(b.last)||a.first.localeCompare(b.first)):[];
  return {v:1,org:{id:ORG_ID,name:db.name,short:orgShort(),kind:isClub()?'club':(db.kind||'association')},club:(CLUB&&CLUB.name)||'',brand:(typeof brandLogo==='function'&&brandLogo())||null,year:y,
    tagline:S.tagline,about:S.about,contact:{email:S.email,phone:S.phone},sections:S.sections,board,documents:S.docs.map(d=>({id:d.id,kind:d.kind,title:d.title,url:d.url,size:d.size||0,at:d.at||''})),
    events:siteEvents(S),members,join,band,hub:HTTP?SITE_BASE:'',at:new Date().toISOString()}; }
const members_=()=>typeof members==='function'?members():[];
async function sitePush(){ if(!siteCloud()) return; const S=siteSettings(); SITE_BUSY=true;
  try{ const row={tenant:TENANT,org:ORG_ID,status:S.on?'on':'off',hosts:siteHosts(S),doc:sitePub(),updated_at:new Date().toISOString()}; const r=await sb.from('org_sites').upsert(row,{onConflict:'tenant,org'}); if(r.error) throw r.error; }
  catch(e){ SITE_SIG=null; toast('Website not saved: '+(e.message||e)); } finally{ SITE_BUSY=false; } }
function sitePublishIfChanged(){ if(!siteOn()||!siteCloud()||SITE_BUSY) return; const S=siteSettings(); if(!S.on&&SITE_SIG==null){ SITE_SIG='off'; return; }
  const doc=sitePub(), sig=JSON.stringify(Object.assign({},doc,{at:null,on:S.on,hosts:siteHosts(S)})); if(sig===SITE_SIG) return; SITE_SIG=sig; sitePush(); }
function siteAfterRender(){ if(!siteOn()||!siteCloud()) return; clearTimeout(SITE_TIMER); SITE_TIMER=setTimeout(()=>{ try{ sitePublishIfChanged(); }catch(_){} },1500); }
/* ---------- documents ---------- */
const siteSize=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':n>=1024?Math.round(n/1024)+' KB':n+' B';
async function siteUpload(file,kind,title){ if(!file) return; if(file.size>20*1048576){ toast('That file is over 20 MB'); return; }
  const ext=(file.name.split('.').pop()||'pdf').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,5)||'pdf', id=uid(), path=`${TENANT||'local'}/${ORG_ID}/${id}.${ext}`; let url;
  if(siteCloud()&&sb.storage){ const up=await sb.storage.from('sites').upload(path,file,{contentType:file.type||'application/octet-stream',upsert:false}); if(up.error){ toast('Could not upload: '+up.error.message); return; }
    const pub=sb.storage.from('sites').getPublicUrl?sb.storage.from('sites').getPublicUrl(path):null; url=pub&&pub.data&&pub.data.publicUrl; if(!url){ const s=await sb.storage.from('sites').createSignedUrl(path,60*60*24*365*5); url=s&&s.data&&s.data.signedUrl; } }
  else{ if(file.size>1.5*1048576){ toast('Documents over 1.5 MB need the live site'); return; } url=await new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(file); }); }
  const S=siteSettings(); db.site=Object.assign({},db.site||{},{docs:S.docs.concat([{id,kind:kind||'other',title:(title||file.name.replace(/\.[^.]+$/,'')).trim(),name:file.name,path,url,size:file.size,at:new Date().toISOString()}])}); persist(); SITE_SIG=null; toast('Uploaded'); render(); }
async function siteRemoveDoc(id){ const S=siteSettings(), d=S.docs.find(x=>x.id===id); if(!d||!confirm(`Remove “${d.title}” from the website?`)) return;
  db.site=Object.assign({},db.site||{},{docs:S.docs.filter(x=>x.id!==id)}); persist(); SITE_SIG=null; render();
  if(siteCloud()&&sb.storage&&d.path){ try{ await sb.storage.from('sites').remove([d.path]); }catch(_){} } }
/* ---------- Settings → Website ---------- */
function vSiteSettings(m,opt){ const S=siteSettings(), hosts=siteHosts(S), ev=siteEvents(S), who=isClub()?'club':'organization';
  const docRow=d=>`<div class="tr" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr) auto"><div class="cell2"><b>${esc(d.title)}</b><small>${esc((SITE_KINDS.find(k=>k[0]===d.kind)||['','Other'])[1])} · ${siteSize(d.size||0)}${d.at?' · '+fdate(d.at):''}</small></div><span class="muted trunc" style="font-size:12.5px">${esc(d.name||'')}</span><span class="actions"><a class="btn sm" href="${esc(d.url)}" target="_blank" rel="noopener">Open</a><button class="btn sm" data-sdx="${esc(d.id)}">Remove</button></span></div>`;
  const xRow=x=>`<div class="tr" style="grid-template-columns:120px minmax(0,2fr) minmax(0,1fr) auto"><span>${esc(fdate(x.date))}${x.time?' · '+esc(x.time):''}</span><div class="cell2"><b>${esc(x.name)}</b>${x.note?`<small>${esc(x.note)}</small>`:''}</div><span class="muted" style="font-size:12.5px">${esc(x.where||'')}</span><span class="actions"><button class="btn sm" data-sxx="${esc(x.id)}">Remove</button></span></div>`;
  m.innerHTML=(opt.head||'')+`<div class="grid g2" style="align-items:start">
    <div class="card"><div class="cardhead"><div><h2 class="h2">The website</h2><span class="muted">The ${esc(orgShort())}'s public page — members, the board, events and documents</span></div><div class="actions">${btn(S.on?'Turn off':'Turn on','stOn',S.on?'':'pri')}</div></div>
      <div style="padding:0 22px 18px"><div class="kv"><span class="muted">Status</span><span>${S.on?'<span class="chip ok">On</span> — anyone with the address can read it':'<span class="chip">Off</span> — the address says the page is not published'}</span></div>
        <div class="kv"><span class="muted">Address</span><span><b style="word-break:break-all">${esc(siteLink())}</b><div class="actions" style="margin-top:6px">${btn('Copy address','stCopy','')}<a class="btn" href="${esc(siteLink())}" target="_blank" rel="noopener">Open the page</a></div></span></div>
        <div class="kv"><span class="muted">Shows</span><span>${[S.sections.board&&'the board',S.sections.events&&'upcoming events',S.sections.calendar&&'the calendar',S.sections.documents&&'documents',S.sections.members&&'the members',S.sections.join&&'how to join'].filter(Boolean).join(' · ')||'nothing yet'}${ev.length?` · ${ev.length} date${ev.length===1?'':'s'} on the calendar`:''}</span></div>
        ${field('Your own domain (optional)','stHosts',S.hosts,{ph:'www.wcccmga.org',hint:`Point the domain at Flagstick and the page answers there too. At your registrar add a <b>CNAME</b> record for <b>www</b> → <b>app.${esc(BASE_DOMAIN)}</b> (and forward the bare domain to www), then tell Flagstick the domain so it goes on the site's certificate. The Flagstick address above always works.`})}
        ${hosts.length?`<p class="hint">Answering on ${hosts.map(h=>`<b>${esc(h)}</b>`).join(', ')} once the DNS is in place.</p>`:''}
        <div class="actions">${btn('Save','stSaveHost','pri')}</div></div></div>
    <div class="card"><div class="cardhead"><div><h2 class="h2">What the page says</h2><span class="muted">The welcome, the contact line, the sections</span></div></div>
      <div style="padding:0 22px 18px">
        ${field('Tagline','stTag',S.tagline,{ph:`Golf, friends and a full season at ${CLUB&&CLUB.name||'the club'}`})}
        ${field('Welcome text','stAbout',S.about,{type:'textarea',ph:`A few paragraphs about the ${orgShort()} — who it is for, what a season looks like, how to get involved.`})}
        <div class="frow2">${field('Contact e-mail (shown on the page)','stEmail',S.email,{type:'email',ph:'board@…'})}${field('Contact phone (shown on the page)','stPhone',S.phone,{ph:'(806) 555-0100'})}</div>
        <div class="fld"><span class="lbl">Sections</span>
          <label class="check"><input type="checkbox" id="stSecBoard"${S.sections.board?' checked':''}>The board — every filled seat on the Board page, by role</label>
          <label class="check" style="margin-left:26px"><input type="checkbox" id="stBoardEmails"${S.boardEmails?' checked':''}>…with each board member's e-mail address</label>
          <label class="check"><input type="checkbox" id="stSecEvents"${S.sections.events?' checked':''}>Next up — the next few dates, with the sign-up link while a tournament's registration is open</label>
          <label class="check"><input type="checkbox" id="stSecCal"${S.sections.calendar?' checked':''}>The year calendar — every tournament, event and date by month</label>
          <label class="check"><input type="checkbox" id="stSecDocs"${S.sections.documents?' checked':''}>Documents — the bylaws, the code of conduct, the directory and anything else uploaded below</label>
          <label class="check"><input type="checkbox" id="stSecMembers"${S.sections.members?' checked':''}>Members — first and last names only, for anyone to see</label>
          <label class="check"><input type="checkbox" id="stSecJoin"${S.sections.join?' checked':''}>Join — the new-member registration link${typeof regOn==='function'&&regOn()?(regSettings().on?' (registration is on)':' (turn registration on under Member registration first)'):' (associations only)'}</label></div>
        <p class="hint">Nothing else about a member is ever on the page — no e-mail, phone, GHIN or handicap.</p>
        <div class="actions">${btn('Save','stSave','pri')}</div></div></div>
    <div class="card"><div class="cardhead"><div><h2 class="h2">Documents</h2><span class="muted">Bylaws, the code of conduct, the directory — anything uploaded here is public</span></div></div>
      <div style="padding:0 22px 18px"><div class="t fit" style="margin-bottom:12px">${S.docs.length?S.docs.map(docRow).join(''):'<div class="tr"><span class="muted">Nothing uploaded yet.</span></div>'}</div>
        <div class="frow2">${field('Document','stDocKind',S.docs.length?'other':'bylaws',{type:'select',options:SITE_KINDS})}${field('Title on the page','stDocTitle','',{ph:'MGA Bylaws (2027)'})}</div>
        <div class="fld"><span class="lbl">File (PDF, Word or an image, up to 20 MB)</span><input type="file" id="stDocFile" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,application/pdf"></div>
        <div class="actions">${btn('Upload','stDocUp','pri')}</div></div></div>
    <div class="card"><div class="cardhead"><div><h2 class="h2">Other dates</h2><span class="muted">Meetings, the banquet, a social — the tournaments are on the calendar already</span></div></div>
      <div style="padding:0 22px 18px"><div class="t fit" style="margin-bottom:12px">${S.extra.length?S.extra.slice().sort((a,b)=>(a.date||'').localeCompare(b.date||'')).map(xRow).join(''):'<div class="tr"><span class="muted">No extra dates. The calendar shows the tournaments of this year and next.</span></div>'}</div>
        <div class="frow2">${field('Date','stXDate','',{type:'date'})}${field('Time (optional)','stXTime','',{ph:'6:00 pm'})}</div>
        ${field('What','stXName','',{ph:'Spring membership meeting'})}
        <div class="frow2">${field('Where','stXWhere','',{ph:'The Grill'})}${field('A note (optional)','stXNote','',{ph:'Dinner at 6, the meeting at 7'})}</div>
        <div class="actions">${btn('Add to the calendar','stXAdd','pri')}</div></div></div></div>`;
  const set=o=>{ db.site=Object.assign({},db.site||{},o); persist(); SITE_SIG=null; sitePublishIfChanged(); };
  $('stCopy').onclick=()=>{ navigator.clipboard&&navigator.clipboard.writeText(siteLink()); toast('Address copied'); };
  $('stOn').onclick=()=>{ db.site=Object.assign({},db.site||{},{on:!S.on}); persist(); SITE_SIG=null; if(S.on){ SITE_SIG='off'; sitePush(); } else sitePublishIfChanged(); toast(S.on?'The website is off':'The website is on'); render(); };
  $('stSaveHost').onclick=()=>{ set({hosts:fv('stHosts')}); toast('Saved'); render(); };
  $('stSave').onclick=()=>{ set({tagline:fv('stTag'),about:fv('stAbout'),email:fv('stEmail'),phone:fv('stPhone'),boardEmails:$('stBoardEmails').checked,sections:{board:$('stSecBoard').checked,events:$('stSecEvents').checked,calendar:$('stSecCal').checked,documents:$('stSecDocs').checked,members:$('stSecMembers').checked,join:$('stSecJoin').checked}}); toast('Saved'); render(); };
  $('stDocUp').onclick=async()=>{ const f=$('stDocFile').files&&$('stDocFile').files[0]; if(!f){ toast('Choose a file first'); return; } $('stDocUp').disabled=true; try{ await siteUpload(f,fv('stDocKind'),fv('stDocTitle')); } finally{ const b=$('stDocUp'); if(b) b.disabled=false; } };
  m.querySelectorAll('[data-sdx]').forEach(b=>b.onclick=()=>siteRemoveDoc(b.dataset.sdx));
  $('stXAdd').onclick=()=>{ const date=fv('stXDate'), name=fv('stXName'); if(!date||!name){ toast('A date and what it is, at least'); return; } set({extra:S.extra.concat([{id:uid(),date,time:fv('stXTime'),name,where:fv('stXWhere'),note:fv('stXNote')}])}); toast('Added'); render(); };
  m.querySelectorAll('[data-sxx]').forEach(b=>b.onclick=()=>{ set({extra:S.extra.filter(x=>x.id!==b.dataset.sxx)}); render(); });
}
/* ---------- the public page ---------- */
const SP={doc:null,status:'',err:''};
async function orgSitePage(){ document.body.classList.add('pubbody','sitebody'); document.body.innerHTML='<div class="site" id="site"><div class="st-wrap"><div class="card pad"><p class="muted">Loading…</p></div></div></div>';
  try{ if(!CLOUD){ SP.status=siteSettings().on?'on':'off'; SP.doc=sitePub(); }
    else{ let r; if(typeof SITE_HOST!=='undefined'&&SITE_HOST){ r=await sb.rpc('site_by_host',{p_host:location.hostname}); } else { await resolveTenant(); r=await sb.rpc('site_get',{p_tenant:TENANT,p_org:ORG_ID}); }
      if(r.error) throw r.error; SP.status=r.data?r.data.status:'none'; SP.doc=r.data?r.data.doc:null; } }
  catch(e){ SP.status='error'; SP.err=e.message||String(e); }
  spRender(); }
const SP_MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const spDay=s=>{ const d=parseD(s); return d?{mon:MONTHS[d.getMonth()],day:d.getDate(),dow:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()],y:d.getFullYear()}:null; };
const spRange=e=>{ const a=parseD(e.date), b=e.end?parseD(e.end):null; if(!a) return 'Date to come'; const s=`${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][a.getDay()]}, ${MONTHS[a.getMonth()]} ${a.getDate()}`; if(!b||b<=a) return s+(e.time?' · '+esc(e.time):''); return b.getMonth()===a.getMonth()?`${MONTHS[a.getMonth()]} ${a.getDate()}–${b.getDate()}`:`${MONTHS[a.getMonth()]} ${a.getDate()} – ${MONTHS[b.getMonth()]} ${b.getDate()}`; };
const SP_ICON={doc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/></svg>',
  pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6-5.3-6-10a6 6 0 0112 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg>',
  mail:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
  phone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/></svg>'};
function spRender(){ const D=SP.doc, host=$('site'); if(!host) return;
  if(SP.status!=='on'||!D){ host.innerHTML=`<div class="st-wrap"><div class="st-hero"><div class="st-hero-in"><div class="st-k">${esc(D?D.club:'Flagstick')}</div><h1>${esc(D?D.org.name:'This page')}</h1><p class="st-tag">${SP.status==='error'?'Something went wrong loading the page.':'This website is not published right now.'}</p>${SP.status==='error'?`<p class="st-tag" style="opacity:.8">${esc(SP.err)}</p>`:''}</div></div></div>`; document.title=D?D.org.name:'Flagstick'; return; }
  document.title=`${D.org.name}${D.club&&D.club!==D.org.name?' · '+D.club:''}`;
  const S=D.sections||{}, today=todayISO(), evs=(D.events||[]).filter(e=>e.date), up=evs.filter(e=>(e.end||e.date)>=today).slice(0,4);
  const secs=[S.events&&up.length&&['next','Next up'],D.about&&['about','About'],S.board&&(D.board||[]).length&&['board','The board'],S.calendar&&evs.length&&['calendar','Calendar'],S.documents&&(D.documents||[]).length&&['documents','Documents'],S.members&&(D.members||[]).length&&['members','Members'],S.join&&D.join&&['join','Join']].filter(Boolean);
  const nav=`<nav class="st-nav"><div class="st-wrap st-nav-in">${secs.map(([k,l])=>`<a href="#${k}" class="st-chip">${l}</a>`).join('')}</div></nav>`;
  const hero=`<header class="st-hero"><div class="st-wrap st-hero-in">${D.brand?`<img src="${D.brand}" alt="" class="st-logo">`:''}<div><div class="st-k">${esc(D.club||'')}</div><h1>${esc(D.org.name)}</h1>${D.tagline?`<p class="st-tag">${esc(D.tagline)}</p>`:''}
      <div class="st-cta">${S.join&&D.join?`<a class="st-btn gold" href="${esc(D.join.url)}">Join the ${esc(D.org.short)}</a>`:''}${S.calendar&&evs.length?`<a class="st-btn" href="#calendar">The ${esc(String(D.year))} calendar</a>`:''}${S.documents&&(D.documents||[]).length?`<a class="st-btn" href="#documents">Documents</a>`:''}</div></div></div></header>`;
  const evCard=e=>{ const d=spDay(e.date); return `<div class="st-ev"><div class="st-date"><span class="m">${d?d.mon:'—'}</span><span class="d">${d?d.day:''}</span></div><div class="st-ev-b"><b>${esc(e.name)}</b><div class="st-ev-s">${spRange(e)}${e.days>1?` · ${e.days} days`:''}${e.where?` · ${esc(e.where)}`:''}</div>${e.note?`<div class="st-ev-n">${esc(e.note)}</div>`:''}${e.reg?`<a class="st-btn sm" href="${esc(e.reg)}">Register</a>`:e.kind==='tournament'?'<span class="st-kind">Tournament</span>':''}</div></div>`; };
  const next=S.events&&up.length?`<section id="next" class="st-sec"><div class="st-wrap"><h2>Next up</h2><div class="st-grid">${up.map(evCard).join('')}</div></div></section>`:'';
  const about=D.about||D.contact.email||D.contact.phone?`<section id="about" class="st-sec alt"><div class="st-wrap st-two"><div><h2>About the ${esc(D.org.short)}</h2>${D.about?D.about.split(/\n{2,}/).map(p=>`<p>${esc(p).replace(/\n/g,'<br>')}</p>`).join(''):`<p class="muted">A ${D.org.kind==='club'?'club':'member organization'} at ${esc(D.club||'the club')}.</p>`}</div>
      ${D.contact.email||D.contact.phone?`<div class="st-card"><h3>Get in touch</h3>${D.contact.email?`<a class="st-line" href="mailto:${esc(D.contact.email)}">${SP_ICON.mail}<span>${esc(D.contact.email)}</span></a>`:''}${D.contact.phone?`<a class="st-line" href="tel:${esc(String(D.contact.phone).replace(/[^\d+]/g,''))}">${SP_ICON.phone}<span>${esc(D.contact.phone)}</span></a>`:''}${D.club?`<div class="st-line">${SP_ICON.pin}<span>${esc(D.club)}</span></div>`:''}</div>`:''}</div></section>`:'';
  const board=S.board&&(D.board||[]).length?`<section id="board" class="st-sec"><div class="st-wrap"><h2>Your ${esc(String(D.year))} board</h2><div class="st-grid st-board">${D.board.map(b=>`<div class="st-seat"><span class="st-av">${esc(((b.name||'?').split(' ')[0][0]||'')+((b.name||'').split(' ').slice(-1)[0]||'')[0]).toUpperCase()}</span><div><b>${esc(b.name)}</b><div class="st-role">${esc(b.role)}</div>${b.term?`<div class="st-ev-s">Term through ${esc(b.term)}</div>`:''}${b.email?`<a class="st-mail" href="mailto:${esc(b.email)}">${esc(b.email)}</a>`:''}</div></div>`).join('')}</div></div></section>`:'';
  const months={}; evs.forEach(e=>{ const k=e.date.slice(0,7); (months[k]=months[k]||[]).push(e); });
  const cal=S.calendar&&evs.length?`<section id="calendar" class="st-sec alt"><div class="st-wrap"><h2>The calendar</h2><p class="st-sub">${evs.length} date${evs.length===1?'':'s'} — ${esc(String(D.year))}${Object.keys(months).some(k=>k.slice(0,4)!==String(D.year))?' and beyond':''}. Tap a tournament with open registration to sign up.</p>
      <div class="st-months">${Object.keys(months).sort().map(k=>{ const [y,mm]=k.split('-'); return `<div class="st-month"><h3>${SP_MONTHS[+mm-1]} <span>${y}</span></h3>${months[k].map(e=>{ const d=spDay(e.date), past=(e.end||e.date)<today; return `<div class="st-row${past?' past':''}"><span class="st-pill"><b>${d.dow}</b> ${d.mon} ${d.day}</span><div class="st-row-b"><b>${esc(e.name)}</b><span class="st-ev-s">${[e.kind==='tournament'?'<span class="st-kind">Tournament</span>':e.kind==='event'?'<span class="st-kind">Club event</span>':'',e.end&&e.end!==e.date?spRange(e):'',e.time?esc(e.time):'',e.where?esc(e.where):''].filter(Boolean).join(' · ')}</span></div>${e.reg&&!past?`<a class="st-btn sm" href="${esc(e.reg)}">Register</a>`:''}</div>`; }).join('')}</div>`; }).join('')}</div></div></section>`:'';
  const docs=S.documents&&(D.documents||[]).length?`<section id="documents" class="st-sec"><div class="st-wrap"><h2>Documents</h2><div class="st-docs">${D.documents.map(d=>`<a class="st-doc" href="${esc(d.url)}" target="_blank" rel="noopener">${SP_ICON.doc}<div><b>${esc(d.title)}</b><span class="st-ev-s">${esc((SITE_KINDS.find(k=>k[0]===d.kind)||['','Document'])[1])}${d.size?' · '+siteSize(d.size):''}${d.at?' · '+fdate(d.at):''}</span></div><span class="st-open">Open</span></a>`).join('')}</div></div></section>`:'';
  const byL={}; (D.members||[]).forEach(p=>{ const L=(p.last||p.first||'?')[0].toUpperCase(); (byL[L]=byL[L]||[]).push(p); });
  const mem=S.members&&(D.members||[]).length?`<section id="members" class="st-sec alt"><div class="st-wrap"><h2>Members</h2><p class="st-sub">${D.members.length} member${D.members.length===1?'':'s'} of the ${esc(D.org.short)}.</p><div class="st-names">${Object.keys(byL).sort().map(L=>`<div class="st-letter"><h4>${L}</h4>${byL[L].map(p=>`<div>${esc(p.last)}${p.first?', '+esc(p.first):''}</div>`).join('')}</div>`).join('')}</div></div></section>`:'';
  const join=S.join&&D.join?`<section id="join" class="st-sec st-join"><div class="st-wrap st-join-in"><div><h2>Join the ${esc(D.org.short)}</h2><p>${D.join.intro?esc(D.join.intro):`New to the ${esc(D.org.short)}, or need to update what we have on file? Registration takes a couple of minutes — find your name on the club roster and we bring over what the club already has.`}</p>${D.join.dues?`<p class="st-ev-s">${esc(String(D.year))} dues: <b>${fmt(D.join.dues)}</b>, billed to your club member account once the board approves.</p>`:''}</div><div class="st-cta"><a class="st-btn gold" href="${esc(D.join.url)}">Register now</a>${D.band?`<a class="st-btn" href="${esc(D.band)}" target="_blank" rel="noopener">Our BAND group</a>`:''}</div></div></section>`:'';
  const foot=`<footer class="st-foot"><div class="st-wrap st-foot-in"><div><b>${esc(D.org.name)}</b>${D.club&&D.club!==D.org.name?` · ${esc(D.club)}`:''}${D.contact.email?` · <a href="mailto:${esc(D.contact.email)}">${esc(D.contact.email)}</a>`:''}</div><div class="st-pow">Powered by <b>Flagstick</b></div></div></footer>`;
  host.innerHTML=hero+nav+next+about+board+cal+docs+mem+join+foot; }
