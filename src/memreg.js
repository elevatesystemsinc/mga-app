/* ============ New member registration (memreg.js) ============
   The owner, Dec 1, 2026: "a MGA New Member registration page… customizable from the settings in the org. I need to be able to set
   the annual dues, force SMS opt in, send a band invite via text message and make them fill out all their info. They can search when
   registering for MGA from the Club Roster to find their name. And edit and update information from there. wccc.flagstickhub.com/mga/register"
   Decided with the owner the same day: a roster name is unlocked for editing by the e-mail or mobile the club has on file (the page is
   public — a name alone shows nothing); the dues are shown and billed when the board approves, behind a box the member ticks agreeing
   to be billed to their club member account; a registration waits for the board (Members → New member registrations: Approve / Decline).
   Associations only (`regOn()`). Settings → Member registration (`vRegSettings`): on / off, the link, the intro, the annual dues (the
   season's `s.dues.amount`), which fields are required, texts required, the BAND invite link + the text that carries it, the agreement
   wording — `db.reg`. `regPub()` is what the page shows (member-reg-setup.sql, table `member_reg`: the roster as names only);
   `regPublishIfChanged()` keeps it current from the Members page and Settings. The page (`memberRegPage`, /<org>/register, no sign-in):
   find your name → confirm with the e-mail or mobile on file (`mreg_unlock`, checked in SQL) → every detail prefilled for editing, or
   "I'm not on the roster" → a blank form; the dues and the agreement; texts (required when the organization says so, with the disclosure);
   `mreg_submit` → a `member_reg_entries` row. Approve (`regApprove`): the person is written to the directory and joined as Active
   (`upsertMember` → `billNewMember` raises the season's dues, collected by the club as always), the texting consent is recorded with
   source 'registration' (the opt-in confirmation goes out), the BAND invite is texted, the row is marked. Decline keeps the row with a note. */
const REG={rows:null,loaded:false,loading:false,at:0}; CACHE_RESETS.push(()=>{ REG.rows=null; REG.loaded=false; REG.at=0; });
let REG_SIG=null, REG_BUSY=false;
const regOn=()=>!!(db&&db.kind==='association'&&!KEYMODE);
const REG_DEFAULT={on:false,intro:'',sms:true,band:{link:'',text:''},require:{ghin:true,dob:true,address:true},agree:''};
function regSettings(){ const r=db.reg||{}; return {on:!!r.on,intro:r.intro||'',sms:r.sms!==false,band:Object.assign({},REG_DEFAULT.band,r.band||{}),require:Object.assign({},REG_DEFAULT.require,r.require||{}),agree:r.agree||''}; }
const regDues=()=>{ const s=db.seasons[Y()]; return s?n0(s.dues.amount):0; };
const regAgreeText=R=>(R||regSettings()).agree||`I agree that my ${orgShort()} annual dues of ${fmt(regDues())} will be billed to my club member account.`;
const regBandText=R=>((R||regSettings()).band.text||`Welcome to the ${orgShort()}! Join our BAND group for pairings, scores and news: {link}`);
const regLink=()=>HTTP?SITE_BASE+(ORG_ID===HOST_ORG?'':encodeURIComponent(ORG_ID)+'/')+'register':location.href.split('#')[0].split('?')[0]+'?org='+encodeURIComponent(ORG_ID)+'&register=1';
/* what the page shows — names only on the roster; whether a contact is on file (so the page knows a confirmation is possible) and whether already a member */
function regPub(){ const R=regSettings(), mem=new Set((db.memberships||[]).filter(m=>m.status!=='Inactive').map(m=>m.id));
  const roster=persons().filter(p=>p.status!=='Inactive'&&(p.first||p.last)).map(p=>({id:p.id,first:p.first||'',last:p.last||'',proof:!!(String(p.email||'').trim()||(typeof smsE164==='function'&&smsE164(p.phone))),member:mem.has(p.id)})).sort((a,b)=>a.last.localeCompare(b.last)||a.first.localeCompare(b.first));
  return {v:1,org:{id:ORG_ID,name:db.name,short:orgShort()},club:(CLUB&&CLUB.name)||'',brand:(typeof brandLogo==='function'&&brandLogo())||null,year:Y(),dues:regDues(),intro:R.intro,require:R.require,sms:R.sms,smsFrom:typeof smsSender==='function'?smsSender():'Flagstick Golf',smsHouse:typeof smsOnHouse==='function'?smsOnHouse():true,agree:regAgreeText(R),roster,at:new Date().toISOString()}; }
const regCloud=()=>typeof acctCloud==='function'&&acctCloud()&&!KEYMODE;
async function regPush(){ if(!regCloud()) return; const R=regSettings(); REG_BUSY=true;
  try{ const row={tenant:TENANT,org:ORG_ID,status:R.on?'open':'closed',doc:regPub(),updated_at:new Date().toISOString()}; const r=await sb.from('member_reg').upsert(row,{onConflict:'tenant,org'}); if(r.error) throw r.error; }
  catch(e){ REG_SIG=null; toast('Registration page not saved: '+(e.message||e)); } finally{ REG_BUSY=false; } }
function regPublishIfChanged(){ if(!regOn()||!regCloud()||REG_BUSY) return; if(typeof SMS!=='undefined'&&!SMS.loaded&&typeof smsLoad==='function'){ const p=smsLoad(); if(p&&p!==PENDING){ p.then(()=>regPublishIfChanged(),()=>{}); return; } }   /* the page's consent wording names who texts: Flagstick Golf, or the club once it has its own number */
  const R=regSettings(); if(!R.on&&REG_SIG==null) { REG_SIG='off'; }
  const doc=regPub(), sig=JSON.stringify(Object.assign({},doc,{at:null,on:R.on})); if(sig===REG_SIG) return; REG_SIG=sig; regPush(); }
/* the registrations waiting for the board */
async function regLoad(force){ if(REG.loading) return PENDING; if(REG.loaded&&!force&&Date.now()-REG.at<10000) return REG.rows; REG.loading=true;
  try{ if(!regCloud()){ try{ REG.rows=JSON.parse(localStorage.getItem('fs_memreg_'+ORG_ID)||'[]'); }catch(_){ REG.rows=[]; } REG.loaded=true; REG.at=Date.now(); return REG.rows; }
    const r=await tq(sb.from('member_reg_entries').select('*').eq('org',ORG_ID).order('at',{ascending:true})); REG.rows=r.error?[]:(r.data||[]); REG.loaded=true; REG.at=Date.now(); return REG.rows; } finally{ REG.loading=false; } }
const regPending=()=>(REG.rows||[]).filter(e=>e.status==='pending');
function regSync(){ if(!regOn()) return; regPublishIfChanged(); if(!REG.loaded||Date.now()-REG.at>10000){ const p=regLoad(); if(p&&p!==PENDING) p.then(rows=>{ if(rows) render(); }); } }
/* ---------- the Members page card ---------- */
function regCard(){ if(!regOn()) return ''; const R=regSettings(), rows=regPending();
  const who=e=>{ const d=e.data||{}; const p=e.person_id?personById(e.person_id):null; return `<div class="cell2"><b>${esc([d.first,d.last].filter(Boolean).join(' '))}</b><small>${p?'Updates the roster record'+(membershipOf(p.id)&&membershipOf(p.id).status!=='Inactive'?' · already a member':''):'New to the club directory'}${d.ghin?' · GHIN '+esc(d.ghin):''}</small></div>`; };
  const row=e=>{ const d=e.data||{}; return `<div class="tr" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1.6fr) 110px auto"><span>${who(e)}</span><div class="cell2"><small>${esc(d.email||'')}</small><small>${esc(typeof smsPretty==='function'?smsPretty(d.phone||''):d.phone||'')}${d.sms?' · texts OK':' · no texts'}</small></div><span class="muted" style="font-size:12.5px">${fwhen(e.at)}</span><span class="actions"><button class="btn sm pri" data-rga="${esc(e.id)}">Approve</button><button class="btn sm" data-rgd="${esc(e.id)}">Decline</button></span></div>`; };
  return `<div class="card" style="overflow:hidden;margin-bottom:16px"><div class="cardhead"><div><h2 class="h2">New member registrations${rows.length?` <span class="chip gold">${rows.length} waiting</span>`:''}</h2><span class="muted">${R.on?`The page is on — ${esc(regLink())}`:'The page is off — turn it on under Settings → Member registration'}</span></div><div class="actions">${R.on?btn('Copy link','rgCopy',''):''}${btn('Settings','rgSet','')}</div></div>
    <div class="t fit">${rows.length?rows.map(row).join(''):'<div class="tr"><span class="muted">Nobody waiting. A registration from the page lands here for the board to approve.</span></div>'}</div></div>`; }
function wireRegCard(m){ if(!regOn()) return; const c=$('rgCopy'); if(c) c.onclick=()=>{ navigator.clipboard&&navigator.clipboard.writeText(regLink()); toast('Link copied'); }; const s=$('rgSet'); if(s) s.onclick=()=>{ view.stab='reg'; go('settings'); };
  m.querySelectorAll('[data-rga]').forEach(b=>b.onclick=()=>{ const e=regPending().find(x=>x.id===b.dataset.rga); if(e) regApprove(e); });
  m.querySelectorAll('[data-rgd]').forEach(b=>b.onclick=()=>{ const e=regPending().find(x=>x.id===b.dataset.rgd); if(e) regDecline(e); }); }
const REG_FIELDS=['first','last','email','phone','ghin','dob','address1','address2','city','state','zip'];
async function regMark(e,status,note){ e.status=status; e.decided_at=new Date().toISOString(); e.decided_by=whoAmI(); e.note=note||null;
  if(!regCloud()){ try{ localStorage.setItem('fs_memreg_'+ORG_ID,JSON.stringify(REG.rows||[])); }catch(_){} return; }
  const r=await tq(sb.from('member_reg_entries').update({status,decided_at:e.decided_at,decided_by:e.decided_by,note:e.note})).eq('id',e.id); if(r.error) toast('Could not mark the registration: '+r.error.message); }
async function regApprove(e){ const d=e.data||{}, R=regSettings(), name=[d.first,d.last].filter(Boolean).join(' ');
  const p0=e.person_id?personById(e.person_id):null;
  if(!confirm(`Approve ${name}? ${p0?'Their directory record is updated and they join':'They are added to the directory and join'} the ${orgShort()} as an active member${regDues()?`; ${fmt(regDues())} dues are billed`:''}${d.sms&&R.band.link?'; the BAND invite is texted':''}.`)) return;
  const fields={}; REG_FIELDS.forEach(k=>{ if(d[k]!=null&&String(d[k]).trim()!=='') fields[k]=String(d[k]).trim(); });
  let pid=p0?p0.id:null;
  if(regCloud()){   // the directory is written on the server (a board login may not change records itself; these came from the member), then re-read
    const {data,error}=await sb.rpc('mreg_approve',{p_id:e.id}); if(error){ toast('Could not approve: '+error.message); return; } pid=data.person_id;
    try{ const D=docState('club'); const r=await fetchRow('club'); if(r) applyRemote(D,r); }catch(_){}
    if(!personById(pid)) CLUB.members.push(Object.assign({id:pid,status:'Active'},fields)); }
  const was=pid?membershipOf(pid):null;
  const p=upsertMember(pid,Object.assign(regCloud()?{}:fields,{status:'Active',joined:(was&&was.joined)||new Date().toISOString().slice(0,10)}));
  persist(); const done=[p0?'record updated':'added to the directory','joined as Active'];
  const phone=typeof smsE164==='function'?smsE164(d.phone):'';
  if(d.sms&&phone){ const r=typeof smsConsentStaff==='function'?await smsConsentWith(p,'registration'):{error:'no texting'}; done.push(r.error?'texts: '+r.error:'texts on'); }
  if(d.sms&&phone&&R.band.link){ const body=regBandText(R).replace(/\{link\}/g,R.band.link).replace(/\{org\}/g,orgShort()); const who=[{person_id:p.id,phone,name:memberName(p)}]; const r=regCloud()?await smsFn(typeof smsOnHouse==='function'&&smsOnHouse()?{action:'send',to:who,template:'band',vars:{link:R.band.link}}:{action:'send',to:who,body,template:'band'}):{sent:1,local:true}; done.push(r.error?'BAND text: '+r.error:r.sent?'BAND invite texted':'BAND text skipped'); }
  if(regCloud()){ e.status='approved'; e.decided_by=whoAmI(); } else await regMark(e,'approved'); REG_SIG=null; regPublishIfChanged(); toast(`${name}: ${done.join(' · ')}`); render(); }
/* consent recorded from a registration (the sms function's staff path, with the source that says so) */
async function smsConsentWith(p,source){ const phone=smsE164(p.phone); if(!phone) return {error:'A ten-digit mobile number is needed'};
  if(!regCloud()){ SMS.consent=(SMS.consent||[]).filter(x=>x.phone!==phone).concat([{tenant:TENANT||'local',phone,person_id:p.id,status:'in',source,org:ORG_ID,at:new Date().toISOString()}]); smsLocalSave(); return {ok:true}; }
  const r=await smsFn({action:'consent',ok:true,phone,person_id:p.id,source}); if(!r.error) SMS.consent=(SMS.consent||[]).filter(x=>x.phone!==phone).concat([{tenant:TENANT,phone,person_id:p.id,status:'in',source,org:ORG_ID,at:new Date().toISOString()}]); return r; }
async function regDecline(e){ const d=e.data||{}; const why=prompt(`Decline ${[d.first,d.last].filter(Boolean).join(' ')}? A word on why (kept on the record):`,''); if(why===null) return; await regMark(e,'declined',why.trim()); toast('Declined'); render(); }
/* ---------- Settings → Member registration ---------- */
function vRegSettings(m,opt){ const R=regSettings(), s=db.seasons[Y()], pend=regPending().length; if(!REG.loaded) regLoad().then(()=>render());
  m.innerHTML=(opt.head||'')+`<div class="grid g2" style="align-items:start">
    <div class="card"><div class="cardhead"><div><h2 class="h2">The registration page</h2><span class="muted">Where a new member joins the ${esc(orgShort())}</span></div><div class="actions">${btn(R.on?'Turn off':'Turn on','rgOn',R.on?'':'pri')}</div></div>
      <div style="padding:0 22px 18px"><div class="kv"><span class="muted">Status</span><span>${R.on?'<span class="chip ok">On</span> — anyone with the link can register':'<span class="chip">Off</span> — the page says registration is closed'}</span></div>
        <div class="kv"><span class="muted">Link</span><span><b style="word-break:break-all">${esc(regLink())}</b><div class="actions" style="margin-top:6px">${btn('Copy link','rgCopy2','')}<a class="btn" href="${esc(regLink())}" target="_blank" rel="noopener">Open the page</a></div></span></div>
        <div class="kv"><span class="muted">Waiting</span><span>${pend?`<b>${pend}</b> registration${pend===1?'':'s'} for the board — on the Members page`:'Nobody waiting'}</span></div>
        <p class="hint">A member finds their name on the club roster and confirms it with the e-mail or mobile the club has on file before their details are shown; someone not on the roster fills everything in. Every registration waits for the board: Approve adds them as an active member, bills the dues, records their texting consent and texts the BAND invite.</p></div></div>
    <div class="card"><div class="cardhead"><div><h2 class="h2">What the page asks</h2><span class="muted">The dues, the fields, texts and BAND</span></div></div>
      <div style="padding:0 22px 18px">
        ${field('Welcome text (optional)','rgIntro',R.intro,{type:'textarea',ph:`A few words about the ${orgShort()} — what membership includes, when the season starts.`})}
        <div class="frow2">${field(`Annual dues for ${Y()} ($)`,'rgDues',regDues()||'',{type:'number'})}<div class="fld"><span class="lbl">Required details</span><label class="check"><input type="checkbox" id="rgGhin"${R.require.ghin?' checked':''}>GHIN number</label><label class="check"><input type="checkbox" id="rgDob"${R.require.dob?' checked':''}>Date of birth</label><label class="check"><input type="checkbox" id="rgAddr"${R.require.address?' checked':''}>Home address</label></div></div>
        <p class="hint" style="margin-top:-4px">Name, e-mail and mobile are always required. The dues are the season's figure (also under Members → Dues settings) and are billed on approval.</p>
        ${field('Dues agreement the member ticks','rgAgree',R.agree,{type:'textarea',ph:regAgreeText(Object.assign({},R,{agree:''}))})}
        <label class="check" style="margin:4px 0 10px"><input type="checkbox" id="rgSms"${R.sms?' checked':''}>Texts are required — the member must agree to text messages to register</label>
        ${field('BAND invite link','rgBand',R.band.link,{ph:'https://band.us/n/…'})}
        ${field('The text that carries it ({link} = the invite)','rgBandText',R.band.text,{type:'textarea',ph:regBandText(Object.assign({},R,{band:{link:R.band.link,text:''}}))})}
        <p class="hint">On approval, a member who agreed to texts gets this message from the organization's number with the BAND invite. Leave the link empty to send nothing.</p>
        <div class="actions">${btn('Save','rgSave','pri')}</div></div></div></div>`;
  const c=$('rgCopy2'); if(c) c.onclick=()=>{ navigator.clipboard&&navigator.clipboard.writeText(regLink()); toast('Link copied'); };
  $('rgOn').onclick=()=>{ db.reg=Object.assign({},db.reg||{},{on:!R.on}); persist(); REG_SIG=null; regPublishIfChanged(); toast(R.on?'Registration is off':'Registration is on'); render(); };
  $('rgSave').onclick=()=>{ const dues=n0(fv('rgDues')); if(s){ s.dues.amount=dues; } db.reg=Object.assign({},db.reg||{},{intro:fv('rgIntro'),agree:fv('rgAgree'),sms:$('rgSms').checked,band:{link:fv('rgBand'),text:fv('rgBandText')},require:{ghin:$('rgGhin').checked,dob:$('rgDob').checked,address:$('rgAddr').checked}}); persist(); REG_SIG=null; regPublishIfChanged(); toast('Saved'); render(); };
}
/* ---------- the public page: /<org>/register ---------- */
const RP={doc:null,status:'',step:'find',q:'',person:null,unlocked:null,form:{},agree:false,sms:false,done:false,err:'',busy:false};
async function memberRegPage(){ document.body.classList.add('pubbody'); document.body.innerHTML='<div class="pubwrap" id="pub"><div class="card pad"><p class="muted">Loading…</p></div></div>';
  try{ if(!CLOUD){ const R=regSettings(); RP.status=R.on?'open':'closed'; RP.doc=regPub(); }
    else{ await resolveTenant(); const {data,error}=await sb.rpc('mreg_get',{p_tenant:TENANT,p_org:ORG_ID}); if(error) throw error; RP.status=data?data.status:'none'; RP.doc=data?data.doc:null; } }
  catch(e){ RP.status='error'; RP.err=e.message||String(e); }
  rpRender(); }
const rpField=(k,label,o={})=>`<div class="fld"><span class="lbl">${label}${o.req?' <span class="req">*</span>':''}</span><input class="inp" id="rp_${k}" type="${o.type||'text'}" value="${esc(RP.form[k]||'')}" placeholder="${esc(o.ph||'')}" autocomplete="${o.ac||'on'}"${o.im?` inputmode="${o.im}"`:''}></div>`;
function rpRender(){ const D=RP.doc, host=$('pub'); if(!host) return;
  const brand=D&&D.brand?`<img src="${D.brand}" alt="" class="publogo">`:'', name=D?D.org.name:'', short=D?D.org.short:'';
  const band=`<div class="pubband">${brand}<div><div class="pubk">${esc(D?D.club:'')}</div><h1>${esc(name)}</h1><div class="pubsub">New member registration${D&&D.year?' · '+esc(String(D.year)):''}</div></div></div>`;
  if(RP.status!=='open'||!D){ host.innerHTML=band+`<div class="card pad"><b>${RP.status==='error'?'Something went wrong':'Registration is not open right now'}</b><p class="muted" style="margin:6px 0 0">${RP.status==='error'?esc(RP.err):`Ask the ${esc(short||'board')} for the next date, or contact the golf shop.`}</p></div>`; return; }
  if(RP.done){ host.innerHTML=band+`<div class="card pad"><h2 class="h2" style="margin:0 0 8px">Thank you, ${esc(RP.form.first||'')}</h2><p>Your registration is with the ${esc(short)} board. Once it is approved you become an active member${D.dues?`, the ${fmt(D.dues)} dues go on your club account`:''}${RP.sms?', and you’ll get a text with the BAND invite':''}.</p><p class="muted" style="margin-top:8px">Questions? Ask any board member or the golf shop.</p></div>`; return; }
  const roster=D.roster||[], q=RP.q.trim().toLowerCase(), hits=q.length>=2?roster.filter(p=>(p.first+' '+p.last).toLowerCase().includes(q)||(p.last+' '+p.first).toLowerCase().includes(q)).slice(0,8):[];
  const intro=D.intro?`<div class="card pad" style="margin-bottom:14px"><p style="margin:0;white-space:pre-wrap">${esc(D.intro)}</p></div>`:'';
  if(RP.step==='find'){ host.innerHTML=band+intro+`<div class="card pad"><h2 class="h2" style="margin:0 0 4px">Step 1 · Find your name</h2><p class="muted" style="margin:0 0 12px">Start with the club roster so we can bring over what the club already has on file.</p>
      <input class="inp" id="rpQ" placeholder="Type your last name" value="${esc(RP.q)}" autocomplete="off" autofocus>
      <div class="mini" id="rpHits" style="margin-top:8px">${hits.map(p=>`<div class="mr click" data-pick="${esc(p.id)}" style="grid-template-columns:1fr auto;cursor:pointer"><span>${esc(p.first+' '+p.last)}</span><span class="muted" style="font-size:12px">${p.member?'already a member — update your details':p.proof?'':'no contact on file'}</span></div>`).join('')||(q.length>=2?'<div class="mr muted">No one by that name on the roster</div>':'')}</div>
      <p class="hint" style="margin-top:12px">Not on the club roster yet? <button type="button" class="linkbtn" id="rpNew">Register as a new member</button></p></div>`;
    $('rpQ').oninput=()=>{ RP.q=$('rpQ').value; const pos=$('rpQ').selectionStart; rpRender(); const n=$('rpQ'); n.focus(); n.setSelectionRange(pos,pos); };
    host.querySelectorAll('[data-pick]').forEach(x=>x.onclick=()=>{ RP.person=roster.find(p=>p.id===x.dataset.pick); RP.err=''; RP.step=RP.person.proof?'confirm':'form'; if(!RP.person.proof){ RP.form={first:RP.person.first,last:RP.person.last}; } rpRender(); });
    $('rpNew').onclick=()=>{ RP.person=null; RP.unlocked=null; RP.form={}; RP.step='form'; rpRender(); }; return; }
  if(RP.step==='confirm'){ const p=RP.person; host.innerHTML=band+`<div class="card pad"><h2 class="h2" style="margin:0 0 4px">Confirm it’s you</h2><p class="muted" style="margin:0 0 12px">Enter the e-mail address or mobile number the club has on file for <b>${esc(p.first+' '+p.last)}</b>. We’ll show your details for you to check and update.</p>
      <input class="inp" id="rpProof" placeholder="E-mail or mobile number" autocomplete="off" autofocus>${RP.err?`<p class="hint neg" style="margin-top:8px">${esc(RP.err)}</p>`:''}
      <div class="actions" style="margin-top:12px"><button class="btn pri" id="rpGo">Continue</button><button class="btn" id="rpBack">Not me</button></div>
      <p class="hint" style="margin-top:12px">Don’t know what the club has? <button type="button" class="linkbtn" id="rpFresh">Fill everything in instead</button> — the board will match it to your record.</p></div>`;
    const go=async()=>{ const proof=$('rpProof').value.trim(); if(proof.length<5){ RP.err='Enter the e-mail or mobile on file'; rpRender(); return; } $('rpGo').disabled=true;
      try{ let u; if(!CLOUD){ const x=personById(p.id)||{}; const ok=(x.email&&x.email.toLowerCase()===proof.toLowerCase())||(smsE164(x.phone)&&smsE164(x.phone)===smsE164(proof)); if(!ok) throw new Error('no match'); u=Object.assign({},x); }
        else{ const {data,error}=await sb.rpc('mreg_unlock',{p_tenant:TENANT,p_org:ORG_ID,p_person:p.id,p_proof:proof}); if(error) throw error; u=data; }
        RP.unlocked={proof}; RP.form={}; REG_FIELDS.forEach(k=>{ RP.form[k]=u[k]||''; }); RP.err=''; RP.step='form'; rpRender(); }
      catch(e){ RP.err=/no match/i.test(e.message||'')?'That doesn’t match what the club has on file. Try the other one, or fill everything in instead.':(e.message||'Could not check'); rpRender(); } };
    $('rpGo').onclick=go; $('rpProof').onkeydown=e=>{ if(e.key==='Enter') go(); }; $('rpBack').onclick=()=>{ RP.person=null; RP.step='find'; RP.err=''; rpRender(); };
    $('rpFresh').onclick=()=>{ RP.unlocked=null; RP.form={first:p.first,last:p.last}; RP.step='form'; RP.err=''; rpRender(); }; return; }
  // the form
  const req=D.require||{}, p=RP.person;
  host.innerHTML=band+`<div class="card pad"><h2 class="h2" style="margin:0 0 4px">${RP.unlocked?`Welcome back, ${esc(RP.form.first||'')}`:'Step 2 · Your details'}</h2><p class="muted" style="margin:0 0 12px">${RP.unlocked?'Check what the club has and change anything that is out of date.':p?'Fill in your details; the board matches them to your roster record.':'Everything the '+esc(short)+' needs to set you up.'}</p>
    <div class="frow2">${rpField('first','First name',{req:true,ac:'given-name'})}${rpField('last','Last name',{req:true,ac:'family-name'})}</div>
    <div class="frow2">${rpField('email','E-mail',{req:true,type:'email',ac:'email'})}${rpField('phone','Mobile number',{req:true,type:'tel',ac:'tel',im:'tel',ph:'(806) 500-5222'})}</div>
    <div class="frow2">${rpField('ghin','GHIN number',{req:!!req.ghin,im:'numeric'})}${rpField('dob','Date of birth',{req:!!req.dob,type:'date'})}</div>
    ${rpField('address1','Home address',{req:!!req.address,ac:'address-line1'})}
    <div class="frow3">${rpField('city','City',{req:!!req.address,ac:'address-level2'})}${rpField('state','State',{req:!!req.address,ac:'address-level1'})}${rpField('zip','ZIP',{req:!!req.address,ac:'postal-code',im:'numeric'})}</div></div>
    <div class="card pad" style="margin-top:14px"><h2 class="h2" style="margin:0 0 4px">Dues</h2><p style="margin:0 0 10px">${D.dues?`The ${esc(String(D.year))} ${esc(short)} dues are <b>${fmt(D.dues)}</b>, billed to your club member account once the board approves your membership.`:'The board will confirm this season’s dues.'}</p>
      <label class="check big"><input type="checkbox" id="rpAgree"${RP.agree?' checked':''}>${esc(D.agree||'')}</label></div>
    <div class="card pad" style="margin-top:14px"><h2 class="h2" style="margin:0 0 4px">Text messages${D.sms?' <span class="req">*</span>':''}</h2>
      <label class="check big"><input type="checkbox" id="rpSms"${RP.sms?' checked':''}>${D.smsHouse===false?`Yes — I agree to receive text messages from ${esc(D.smsFrom||D.club||short)} and the ${esc(short)} at the mobile number above`:`Yes — I agree to receive text messages from Flagstick Golf, the golf software the ${esc(short)} and ${esc(D.club||'the club')} run on, at the mobile number above`}: tee time reminders, tournament pairings and starting times, live-scoring links, registration confirmations, account notices and the BAND invite.</label>
      <p class="hint" style="margin-top:8px">Message frequency varies; message and data rates may apply. Reply STOP to any text to opt out and HELP for help. Your number is never sold or shared. <a href="https://flagstickhub.com/privacy.html" target="_blank" rel="noopener">Privacy policy</a> · <a href="https://flagstickhub.com/terms.html" target="_blank" rel="noopener">Terms</a> · <a href="https://flagstickhub.com/sms-opt-in.html" target="_blank" rel="noopener">About these texts</a>.${D.sms?' Texts are how the '+esc(short)+' reaches its members, so this is part of joining.':''}</p></div>
    ${RP.err?`<p class="hint neg" style="margin-top:10px">${esc(RP.err)}</p>`:''}
    <div class="actions" style="margin-top:14px"><button class="btn pri big" id="rpSubmit"${RP.busy?' disabled':''}>${RP.busy?'Sending…':'Register'}</button><button class="btn" id="rpBack2">Back</button></div>`;
  REG_FIELDS.forEach(k=>{ const el=$('rp_'+k); if(el) el.oninput=()=>{ RP.form[k]=el.value; }; }); $('rpAgree').onchange=()=>{ RP.agree=$('rpAgree').checked; }; $('rpSms').onchange=()=>{ RP.sms=$('rpSms').checked; };
  $('rpBack2').onclick=()=>{ RP.step=p&&RP.unlocked?'confirm':'find'; RP.err=''; rpRender(); };
  $('rpSubmit').onclick=async()=>{ const f=RP.form, miss=[]; const need=(k,l)=>{ if(!String(f[k]||'').trim()) miss.push(l); };
    need('first','first name'); need('last','last name'); need('email','e-mail'); need('phone','mobile number'); if(req.ghin) need('ghin','GHIN number'); if(req.dob) need('dob','date of birth'); if(req.address){ need('address1','address'); need('city','city'); need('state','state'); need('zip','ZIP'); }
    if(miss.length){ RP.err='Still needed: '+miss.join(', '); rpRender(); return; }
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())){ RP.err='That e-mail doesn’t look right'; rpRender(); return; } if(!smsE164(f.phone)){ RP.err='A ten-digit mobile number is needed'; rpRender(); return; }
    if(!RP.agree){ RP.err='Tick the dues agreement to continue'; rpRender(); return; } if(D.sms&&!RP.sms){ RP.err='Text messages are part of joining — tick the box'; rpRender(); return; }
    const data={}; REG_FIELDS.forEach(k=>{ data[k]=String(f[k]||'').trim(); }); data.phone=smsE164(f.phone); data.email=f.email.trim(); data.agree=true; data.sms=!!RP.sms; data.agreeText=D.agree||''; data.dues=D.dues||0;
    RP.busy=true; RP.err=''; rpRender();
    try{ if(!CLOUD){ const rows=JSON.parse(localStorage.getItem('fs_memreg_'+ORG_ID)||'[]'); rows.push({id:uid(),tenant:'local',org:ORG_ID,person_id:p?p.id:null,data,status:'pending',at:new Date().toISOString()}); localStorage.setItem('fs_memreg_'+ORG_ID,JSON.stringify(rows)); }
      else{ const {error}=await sb.rpc('mreg_submit',{p_tenant:TENANT,p_org:ORG_ID,p_person:p&&RP.unlocked?p.id:null,p_proof:RP.unlocked?RP.unlocked.proof:null,p_data:data}); if(error) throw error; }
      RP.done=true; RP.busy=false; rpRender(); }
    catch(e){ RP.busy=false; RP.err=/already/i.test(e.message||'')?'You’ve already registered — the board has it.':/closed/i.test(e.message||'')?'Registration has just closed.':(e.message||'Could not send'); rpRender(); } };
}
