/* ============ Flagstick client portal (app.flagstickhub.com) + the screens a tenant shows instead of a hub ============
   Flagstick's back office, on the same static site. PORTAL (core.js) is true on app.<domain> only (www and the bare
   domain are the marketing website), or with ?portal=1. Only a Flagstick admin (flagstick_admins) gets past the
   sign-in; row level security enforces the same thing on every table, the screens just mirror it.
   Pages: Clients (every tenant, by status, with search) → a client record (subscription + modules, club details,
   points of contact, STAFF logins, the board logins the club manages itself, hosts, notes, activity) · Team
   (Flagstick's own administrators) · Activity (the log the portal writes to tenant_events).
   Flagstick administers a client's staff logins only (role 'staff' = the whole club); the club's staff invite
   board logins for their associations from the club hub, and board administrators manage their own board's
   (logins.js). Account actions that need the service role go through the Edge Function admin-users; without it
   the portal falls back to what the browser can do alone and says so. Tables: tenants-setup.sql, portal-setup.sql. */
const PS={view:'clients',slug:null,filter:'active',q:'',tenants:null,users:[],contacts:[],events:[],admins:[],auth:{},clubs:{},err:null};
const PORTAL_STATE=PS;
const STATUS_LABEL={prospect:'Prospect',trial:'Trial',active:'Active',suspended:'Suspended',inactive:'Inactive'};
const STATUS_CHIP={prospect:'',trial:'gold',active:'ok',suspended:'warn',inactive:'inact'};
const tStatusChip=s=>`<span class="chip ${STATUS_CHIP[s]||''}">${esc(STATUS_LABEL[s]||s||'')}</span>`;
const planLabel=p=>({club:'Club management',golf:'Golf management'}[p]||p||'—');
const kindLabel=k=>clientKindOf(k||'private').name;
const tenantURL=slug=>'https://'+slug+'.'+BASE_DOMAIN+'/';
const modulesOf=t=>normModules(t&&t.modules);
/* the Clients list: a chip per package on besides golf, "· partial" when not every sub-module is */
const modChips=t=>{ const m=modulesOf(t), preset=PLAN_PRESETS[t&&t.plan]||PLAN_PRESETS.golf; return PACKAGES.filter(p=>p.id!=='golf'&&m[p.id]).map(p=>{ const on=p.subs.filter(s=>m[p.id][s[0]]).length; return preset[p.id]&&on===p.subs.length?'':`<span class="chip gold">${esc(p.short)}${on<p.subs.length?' · '+on+' of '+p.subs.length:''}</span>`; }).filter(Boolean).join(' '); };
/* the four package cards with their sub-module boxes: a package box switches the package, its sub-modules say what the club
   sees; Member billing is locked until Facility is on (the owner, Dec 8, 2026) */
function pkgCards(m,attr){ const M=normModules(m);
  return `<div class="pkgs">`+PACKAGES.map(p=>{ const on=!!M[p.id], locked=p.needs&&!M[p.needs]; const n=on?p.subs.filter(s=>M[p.id][s[0]]).length:0;
    return `<div class="pkg${on?' on':''}${locked?' locked':''}" data-pkg="${p.id}">
      <div class="pkgh"><label class="sw"><input type="checkbox" ${attr}="${p.id}"${on?' checked':''}${locked?' disabled':''}><span></span></label>
        <div class="pkgt"><b>${esc(p.name)}</b><small>${esc(p.desc)}</small></div>
        <span class="pkgn" data-count="${p.id}">${p.needs?`<span class="chip${locked?' warn':''}" data-needs="${p.id}">needs ${esc(PKG_BY_ID[p.needs].short)}</span>`:''}<span data-n="${p.id}">${on?n+' of '+p.subs.length:'off'}</span></span></div>
      <div class="pkgf" data-subs="${p.id}">${p.subs.map(([k,nm,d])=>`<label class="pill" title="${esc(d||'')}"><input type="checkbox" ${attr}s="${k}"${on&&M[p.id][k]?' checked':''}${on?'':' disabled'}><i></i>${esc(nm)}</label>`).join('')}</div></div>`; }).join('')+`</div>`; }
function wirePkgCards(root,attr){ const box=id=>root.querySelector(`[${attr}="${id}"]`);
  const sync=()=>{ PACKAGES.forEach(p=>{ const pb=box(p.id); if(!pb) return; const card=pb.closest('.pkg'); const subs=root.querySelectorAll(`[data-subs="${p.id}"] [${attr}s]`);
      if(p.needs){ const nb=box(p.needs); const locked=!(nb&&nb.checked); if(locked&&pb.checked) pb.checked=false; pb.disabled=locked; const chip=root.querySelector(`[data-needs="${p.id}"]`); if(chip) chip.classList.toggle('warn',locked); if(card) card.classList.toggle('locked',locked); }
      const on=pb.checked; subs.forEach(c=>{ c.disabled=!on; }); if(card) card.classList.toggle('on',on);
      const cnt=root.querySelector(`[data-n="${p.id}"]`); if(cnt) cnt.textContent=on?[...subs].filter(c=>c.checked).length+' of '+subs.length:'off'; }); };
  PACKAGES.forEach(p=>{ const pb=box(p.id); if(!pb) return; pb.onchange=()=>{ if(pb.checked) root.querySelectorAll(`[data-subs="${p.id}"] [${attr}s]`).forEach(c=>{ c.checked=true; }); sync(); }; root.querySelectorAll(`[data-subs="${p.id}"] [${attr}s]`).forEach(c=>{ c.onchange=sync; }); }); sync(); }
function readPkgCards(root,attr){ const m={}; PACKAGES.forEach(p=>{ const pb=root.querySelector(`[${attr}="${p.id}"]`); if(!pb||!pb.checked){ m[p.id]=false; return; } m[p.id]={}; p.subs.forEach(([k])=>{ const c=root.querySelector(`[${attr}s="${k}"]`); m[p.id][k]=!!(c&&c.checked); }); }); return normModules(m); }
/* a client type's starting set, painted onto the cards */
function paintPkgCards(root,attr,m){ const M=normModules(m); PACKAGES.forEach(p=>{ const pb=root.querySelector(`[${attr}="${p.id}"]`); if(!pb) return; pb.checked=!!M[p.id]; p.subs.forEach(([k])=>{ const c=root.querySelector(`[${attr}s="${k}"]`); if(c) c.checked=!!(M[p.id]&&M[p.id][k]); }); }); wirePkgCards(root,attr); }
const pkgSummary=m=>{ const M=normModules(m); return PACKAGES.filter(p=>M[p.id]).map(p=>{ const on=p.subs.filter(s=>M[p.id][s[0]]).length; return p.name+(on<p.subs.length?' ('+on+' of '+p.subs.length+')':''); }).join(', ')||'nothing'; };
const addrLine=a=>{ a=a||{}; return [a.line1,a.line2,[a.city,a.state].filter(Boolean).join(', ')+(a.zip?' '+a.zip:''),a.country].map(x=>String(x||'').trim()).filter(Boolean); };
const tenantOf=slug=>(PS.tenants||[]).find(t=>t.slug===slug)||null;
const usersOf=slug=>PS.users.filter(u=>u.tenant===slug);
const contactsOf=slug=>PS.contacts.filter(c=>c.tenant===slug).sort((a,b)=>(b.is_primary?1:0)-(a.is_primary?1:0)||a.name.localeCompare(b.name));
const eventsOf=slug=>PS.events.filter(e=>e.tenant===slug);
const orgsOf=slug=>((PS.clubs[slug]||{}).orgs||[]).filter(o=>!o.archived);
const orgNames=(slug,ids)=>(ids||[]).map(id=>{ const o=orgsOf(slug).find(x=>x.id===id); return o?(o.short||o.name):id; }).join(', ');

/* ---------- boot / data ---------- */
function portalBoot(){
  $('side').classList.add('portal'); $('seasonBox').hidden=true; 
  $('brandName').textContent='Flagstick'; $('brandSub').textContent='Client portal'; $('topName').textContent='Flagstick'; document.title='Portal · Flagstick';
  const lc=$('loginClub'); if(lc) lc.textContent='Flagstick'; const ls=$('loginSub'); if(ls){ ls.textContent='Administrator sign-in'; ls.hidden=false; }
  if(!TENANCY){ $('nav').innerHTML=''; $('main').innerHTML=head('Flagstick portal','')+`<div class="banner">The database has not been prepared for tenants yet — run <b>tenants-setup.sql</b> and <b>portal-setup.sql</b> in the Supabase SQL editor, then reload.</div>`; return; }
  if(!sessionOK){ $('nav').innerHTML=''; $('login').classList.add('show'); setTimeout(()=>{ const e=$('loginEmail'); if(e&&!e.value) e.focus(); else $('loginPw').focus(); },100); return; }
  $('btnSignOut').hidden=false; paintWho(); portalNav(); vPortal($('main')); loadPortal();
}
function portalNav(){
  const secs=[['Sales',[['pipeline','Pipeline',I.users],['estimates','Proposals',I.survey]]],['Clients',[['clients','Clients',I.org],['contracts','Contracts',I.shield],['invoices','Invoices',I.coins]]],['Library',[['courses','Courses',I.flag]]],['Flagstick',[['catalog','Price book',I.gear],['comms','Communications',I.chat],['team','Team',I.users],['activity','Activity',I.ledger],['profile','My profile',I.shield]]]];
  const on=k=>PS.view===k||(k==='clients'&&PS.view==='client')||(k==='estimates'&&PS.view==='estimate')||(k==='contracts'&&PS.view==='contract')||(k==='invoices'&&PS.view==='invoice');
  $('nav').innerHTML=secs.map(([title,items])=>`<div class="navsec" style="cursor:default"><span>${esc(title)}</span></div>`+items.map(([k,l,ic])=>`<button class="nav${on(k)?' on':''}" data-pv="${k}">${ic}<span>${l}</span></button>`).join('')).join('');
  $('nav').querySelectorAll('[data-pv]').forEach(b=>b.onclick=()=>{ PS.view=b.dataset.pv; PS.slug=null; OF.id=null; OF.q=''; $('side').classList.remove('open'); portalNav(); vPortal($('main')); window.scrollTo(0,0); });
}
async function loadPortal(){
  PS.err=null;
  const q=async t=>{ const {data,error}=await sb.from(t).select('*'); if(error){ PS.err=(PS.err?PS.err+' · ':'')+t+': '+error.message; return []; } return data||[]; };
  const [tenants,users,contacts,admins,events,mails,nums]=await Promise.all([q('tenants'),q('tenant_users'),q('tenant_contacts'),q('flagstick_admins'),q('tenant_events'),q('mail_settings'),q('sms_numbers')]); PS.mail=mails; PS.sms=nums;
  PS.tenants=tenants.sort((a,b)=>a.name.localeCompare(b.name)); PS.users=users; PS.contacts=contacts; PS.admins=admins; PS.events=events.sort((a,b)=>new Date(b.at)-new Date(a.at));
  const ids=[...new Set([...users.map(u=>u.user_id),...admins.map(a=>a.user_id)])].filter(Boolean);
  if(ids.length){ try{ const {data}=await sb.rpc('admin_users_info',{p_ids:ids}); PS.auth={}; (data||[]).forEach(x=>PS.auth[x.id]=x); }catch(_){} }
  try{ await libGetMany(tenants.flatMap(t=>t.courses||[])); }catch(_){}   // the clients' default courses, for their records
  try{ await loadOffice(); }catch(e){ PS.err=(PS.err?PS.err+' · ':'')+'office: '+e.message; }   // the back office (office.js): leads, estimates, contracts, invoices — and the billing run
  try{ const {data}=await sb.from('mga_hub').select('tenant,id,data').eq('id','club'); (data||[]).forEach(r=>{ if(r.tenant) PS.clubs[r.tenant]={orgs:(r.data&&r.data.orgs)||[],name:r.data&&r.data.name}; }); }catch(_){}
  paintWho(); vPortal($('main'));
}
/* the rail's footer: the signed-in person — photo, name, title — and a tap opens My profile */
const myAdmin=()=>PS.admins.find(a=>a.user_id===(ACCESS&&ACCESS.user_id))||null;
const adminName=a=>(a&&a.name)||((PS.auth[a&&a.user_id]||{}).name)||(a&&a.email)||(ACCESS&&ACCESS.email)||'Flagstick admin';
const avatarHTML=(a,size)=>{ const n=adminName(a), ini=n.split(/[\s@]+/).filter(Boolean).slice(0,2).map(x=>x[0].toUpperCase()).join(''); return a&&a.photo?`<img src="${esc(a.photo)}" alt="" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;display:block;border:2px solid #D8B75F">`:`<span style="width:${size}px;height:${size}px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:#D8B75F;color:#0F2A38;font-weight:800;font-size:${Math.round(size*0.38)}px;border:2px solid #D8B75F">${esc(ini||'F')}</span>`; };
function paintWho(){ const w=$('who'); if(!w) return; const a=myAdmin(); w.hidden=false; w.innerHTML=`<button type="button" id="whoBtn" style="display:flex;align-items:center;gap:10px;background:none;border:0;padding:0;color:inherit;cursor:pointer;text-align:left;font:inherit">${avatarHTML(a,40)}<span style="min-width:0"><b style="display:block;color:#fff;font-size:13px;line-height:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(adminName(a))}</b><span style="display:block;font-size:11.5px;line-height:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc((a&&a.title)||(ACCESS&&ACCESS.email)||'')}</span></span></button>`; $('whoBtn').onclick=()=>{ PS.view='profile'; PS.slug=null; $('side').classList.remove('open'); portalNav(); vPortal($('main')); window.scrollTo(0,0); }; }
async function logEvent(tenant,kind,text){
  const ev={tenant:tenant||null,actor:(ACCESS&&ACCESS.email)||'',kind,text,at:new Date().toISOString()};
  PS.events.unshift(ev);
  try{ await sb.from('tenant_events').insert({tenant:ev.tenant,actor:ev.actor,kind,text}); }catch(_){}
}
/* the admin's one-click sign-in into a client's hub: a one-time token the hub verifies on arrival */
async function openHub(t,path){
  const url=tenantURL(t.slug)+(path||'');
  const w=window.open('about:blank','_blank');
  try{ const r=await adminFn('sso',{redirect:url}); const u=url+'#sso='+encodeURIComponent(r.token_hash); if(w) w.location=u; else location.href=u; }
  catch(e){ if(w) w.location=url; else location.href=url; if(e.message!=='FN_MISSING') toast(e.message); else toast('Opened without one-click sign-in (deploy admin-users) — sign in with your Flagstick login'); }
}

/* ---------- pages ---------- */
function vPortal(m){
  if(!m) return;
  if(PS.view==='client'&&PS.slug) return vClient(m,PS.slug);
  if(typeof vOffice==='function'&&vOffice(m)) return;
  if(PS.view==='team') return vTeam(m);
  if(PS.view==='profile') return vProfile(m);
  if(PS.view==='comms') return vCommsAdmin(m);
  if(PS.view==='courses') return vCourses(m);
  if(PS.view==='activity') return vActivity(m);
  return vClients(m);
}
const openClient=slug=>{ PS.view='client'; PS.slug=slug; portalNav(); vPortal($('main')); window.scrollTo(0,0); };
function vClients(m){
  const T=PS.tenants, counts={all:0};
  (T||[]).forEach(t=>{ counts.all++; counts[t.status]=(counts[t.status]||0)+1; });
  const q=PS.q.trim().toLowerCase();
  const list=(T||[]).filter(t=>PS.filter==='all'||t.status===PS.filter).filter(t=>!q||[t.name,t.short,t.slug,(t.hosts||[]).join(' '),...contactsOf(t.slug).map(c=>c.name+' '+c.email)].join(' ').toLowerCase().includes(q));
  const tabs=[['active','Active'],['trial','Trial'],['prospect','Prospect'],['suspended','Suspended'],['inactive','Inactive'],['all','All']];
  const cols='grid-template-columns:minmax(200px,1.8fr) minmax(190px,1.3fr) minmax(170px,1.2fr) 56px 100px 32px';
  const row=t=>{ const pc=contactsOf(t.slug)[0], n=usersOf(t.slug).filter(u=>u.role==='staff').length;
    return `<div class="tr click" data-t="${esc(t.slug)}" style="${cols}">
      <div class="cell2"><b>${esc(t.name)}</b><small>${esc(t.slug)}.${esc(BASE_DOMAIN)}${addrLine(t.address)[2]?' · '+esc(addrLine(t.address)[2]):''}</small></div>
      <div class="cell2"><b style="font-weight:600">${esc(planLabel(t.plan))}</b>${modChips(t)?`<span style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px">${modChips(t)}</span>`:''}</div>
      <div class="cell2">${pc?`<span>${esc(pc.name)}</span><small>${esc(pc.email||pc.phone||'')}</small>`:'<span class="muted">No contact yet</span>'}</div>
      <span class="num">${n}</span><span>${tStatusChip(t.status)}</span><span class="ib">${I.chev}</span></div>`; };
  m.innerHTML=head('Clients','Every club on Flagstick. A client is a tenant: its own address, its own staff logins, and the modules its subscription turns on.',btn('New client','ptNew','pri',I.plus))+
    (PS.err?`<div class="banner">${esc(PS.err)}</div>`:'')+
    `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px">
      <div class="seg" id="ptFilter">${tabs.map(([k,l])=>`<button type="button" data-v="${k}" class="${PS.filter===k?'on':''}">${l}${counts[k]?' · '+counts[k]:''}</button>`).join('')}</div>
      <div class="search">${I.search}<input class="inp" id="ptQ" placeholder="Search clients, contacts, hosts" value="${esc(PS.q)}" aria-label="Search clients"></div></div>
    <div class="card" style="overflow:hidden"><div class="tw"><div class="t" style="min-width:860px">
      <div class="tr th" style="${cols}"><span>Client</span><span>Plan &amp; modules</span><span>Primary contact</span><span>Staff</span><span>Status</span><span></span></div>
      ${T?(list.map(row).join('')||`<div class="tr"><span class="muted">${q?'Nothing matches.':'No '+(STATUS_LABEL[PS.filter]||'').toLowerCase()+' clients.'}</span></div>`):'<div class="tr"><span class="muted">Loading…</span></div>'}</div></div></div>`;
  $('ptNew').onclick=()=>editClient(null);
  m.querySelectorAll('#ptFilter button').forEach(b=>b.onclick=()=>{ PS.filter=b.dataset.v; vClients(m); });
  const qi=$('ptQ'); qi.oninput=()=>{ PS.q=qi.value; const pos=qi.selectionStart; vClients(m); const n=$('ptQ'); n.focus(); n.setSelectionRange(pos,pos); };
  m.querySelectorAll('[data-t]').forEach(r=>r.onclick=()=>openClient(r.dataset.t));
}
function vClient(m,slug){
  const t=tenantOf(slug); if(!t){ PS.view='clients'; return vClients(m); }
  const mods=modulesOf(t), users=usersOf(slug), staff=users.filter(u=>u.role==='staff'), board=users.filter(u=>u.role!=='staff'), contacts=contactsOf(slug), events=eventsOf(slug).slice(0,30), orgs=orgsOf(slug);
  const card=(title,body,actions='')=>`<div class="card" style="overflow:hidden"><div class="cardhead"><h2 class="h2">${title}</h2><div class="actions">${actions}</div></div>${body}</div>`;
  const kv=(k,v)=>`<div class="kv"><span class="muted">${k}</span><span>${v||'<span class="muted">—</span>'}</span></div>`;
  const urow=u=>{ const a=PS.auth[u.user_id]||{}; return `<div class="tr click" data-u="${esc(u.user_id)}" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1.2fr) 130px 32px">
      <div class="cell2"><b>${esc(u.name||a.name||u.email||'')}</b><small>${esc(u.email||a.email||'')}</small></div>
      <span class="muted" style="font-size:13px">${a.last_sign_in_at?'Signed in '+fwhen(a.last_sign_in_at):u.invited_at?'Invited '+fdate(u.invited_at):'Never signed in'}</span>
      <span>${a.confirmed===false?'<span class="chip warn">Unconfirmed</span>':'<span class="chip gold">Staff</span>'}</span><span class="ib">${I.edit}</span></div>`; };
  const brow=u=>{ const a=PS.auth[u.user_id]||{}; return `<div class="tr" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1.2fr) 130px;min-height:42px"><div class="cell2"><b>${esc(u.name||a.name||u.email||'')}</b><small>${esc(u.email||a.email||'')}</small></div><span style="font-size:13px">${esc(orgNames(slug,u.orgs))||'<span class="muted">no organization</span>'}</span><span>${u.manage?'<span class="chip navy">Board admin</span>':'<span class="chip">Board</span>'}</span></div>`; };
  const crow=c=>`<div class="tr click" data-c="${esc(c.id)}" style="grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) minmax(0,1.4fr) 130px 32px">
      <div class="cell2"><b>${esc(c.name)}${c.is_primary?' <span class="chip gold" style="margin-left:6px">Primary</span>':''}</b><small>${esc(c.title||'')}</small></div>
      <span>${esc(c.phone||'')}</span><span style="min-width:0;overflow:hidden;text-overflow:ellipsis">${c.email?`<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`:''}</span><span class="muted" style="font-size:12.5px">${esc(c.notes||'')}</span><span class="ib">${I.edit}</span></div>`;
  const erow=e=>`<div class="tr" style="grid-template-columns:150px minmax(0,1fr) 160px;min-height:40px"><span class="muted" style="font-size:12.5px">${fwhen(e.at)}</span><span style="font-size:13.5px">${esc(e.text)}</span><span class="muted" style="font-size:12.5px;text-align:right">${esc(e.actor||'')}</span></div>`;
  const addr=addrLine(t.address);
  m.innerHTML=`<div class="phead"><div><p style="margin:0 0 4px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--gold-dk,#7E5F1A);font-weight:700"><a href="#" id="ptBack" style="color:inherit;text-decoration:none">Clients</a> › ${esc(kindLabel(t.kind))} · ${esc(planLabel(t.plan))}</p><h1 class="h1">${esc(t.name)}</h1>
      <p class="sub"><a href="${esc(tenantURL(t.slug))}" target="_blank" rel="noopener">${esc(t.slug)}.${esc(BASE_DOMAIN)}</a>${(t.hosts||[]).length?' · '+(t.hosts||[]).map(esc).join(', '):''} · ${tStatusChip(t.status)}${t.started_on?' · client since '+fdate(t.started_on):''}</p></div>
      <div class="actions">${btn('Open hub','ptOpen','',I.chev)}${btn('Demo','ptDemo','','')}${btn('Status','ptStatus','')}${btn('Edit client','ptEdit','pri',I.edit)}</div></div><div class="rule"></div>
    ${PS.err?`<div class="banner">${esc(PS.err)}</div>`:''}
    <div class="grid g2" style="align-items:start">
      ${card('Subscription',`<div style="padding:0 22px 18px">${kv('Type of client',esc(kindLabel(t.kind)))}${kv('Plan',esc(planLabel(t.plan)))}${kv('Status',tStatusChip(t.status)+(t.ended_on?' <span class="muted" style="font-size:13px">since '+fdate(t.ended_on)+'</span>':''))}${kv('Client since',fdate(t.started_on))}${kv('Renews',fdate(t.renews_on))}${kv('Billing e-mail',t.billing_email?`<a href="mailto:${esc(t.billing_email)}">${esc(t.billing_email)}</a>`:'')}
        <div style="border-top:1px solid var(--line);padding-top:10px;margin-top:4px"><span class="muted" style="font-size:13px">Packages and features</span>
        <div style="margin-top:8px" id="ptMods">${pkgCards(mods,'data-mod')}</div>
        <div class="actions" style="margin-top:10px"><button class="btn pri" id="ptModSave">Save modules</button><span class="hint" style="margin-left:8px">The club’s hub picks changes up on its next load.</span></div></div></div>`)}
      ${card('Club details',`<div style="padding:0 22px 18px">${kv('Address',addr.length?addr.map(esc).join('<br>'):'')}${kv('Phone',esc(t.phone||''))}${kv('Website',t.website?`<a href="${esc(/^https?:/.test(t.website)?t.website:'https://'+t.website)}" target="_blank" rel="noopener">${esc(t.website)}</a>`:'')}${kv('Time zone',esc(t.timezone||''))}${kv('Short name',esc(t.short||''))}${kv('Other hosts',(t.hosts||[]).map(esc).join('<br>'))}${kv('Organizations',orgs.length?orgs.map(o=>esc(o.short||o.name)).join(', '):'')}${kv('Notes',esc(t.notes||'').replace(/\n/g,'<br>'))}</div>`,btn('Edit','ptEdit2','',I.edit))}
    </div>
    ${card('Courses <span class="muted" style="font-size:13px;font-weight:400">· the club’s defaults</span>',`<div class="t">${(t.courses||[]).length?(t.courses||[]).map(id=>{ const c=libCourse(id); return `<div class="tr" style="grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) 120px;min-height:42px"><div class="cell2"><b>${esc(c?c.name:id)}</b><small>${esc(c?[c.club,[c.city,c.state].filter(Boolean).join(', ')].filter(Boolean).join(' · '):'not in the library')}</small></div><span class="muted" style="font-size:13px">${c?((c.data&&c.data.tees)||[]).length+' tees':''}</span><span>${c&&c.verified?'<span class="chip gold">Verified</span>':''}</span></div>`; }).join(''):'<div class="tr"><span class="muted">No default courses yet — a new club document starts with Walnut Creek’s cards until these are set. Pick the club’s own course(s) from the library.</span></div>'}</div>
      <div style="padding:12px 22px 18px"><p class="hint" style="margin:0">These show first everywhere the club picks a course; any event can still reach the whole library. Add the club’s courses to the library on the Courses page first.</p></div>`,btn('Choose courses','ptCourses','',I.edit))}
    ${card('Points of contact',`<div class="t">${contacts.length?contacts.map(crow).join(''):'<div class="tr"><span class="muted">No contacts yet — add the head pro, the GM, the billing contact.</span></div>'}</div>`,btn('Add contact','ptAddC','',I.plus))}
    ${card('Staff logins',`<div class="t"><div class="tr th" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1.2fr) 130px 32px"><span>Login</span><span>Last activity</span><span></span><span></span></div>${staff.length?staff.map(urow).join(''):'<div class="tr"><span class="muted">No staff logins yet.</span></div>'}</div>
      <div style="padding:12px 22px 18px"><p class="hint" style="margin:0">Staff see the whole club and manage their own board logins from the club hub (Logins). Flagstick creates staff logins; the club does the rest.</p>${fnNote()}</div>`,
      btn('Link existing login','ptLink','')+btn('Create staff login','ptAddU','pri',I.plus))}
    ${card('Board logins <span class="muted" style="font-size:13px;font-weight:400">· managed by the club</span>',`<div class="t">${board.length?board.map(brow).join(''):'<div class="tr"><span class="muted">None yet — the club invites its boards from its hub.</span></div>'}</div>`)}
    ${card('Communications',`<div style="padding:0 22px 18px">${(()=>{ const cm=(PS.mail||[]).find(x=>x.tenant===t.slug&&x.org==='club'), nm=(PS.sms||[]).find(x=>x.tenant===t.slug), mode=cm?(cm.mode||((cm.from_email||cm.provider==='m365')?'own':'flagstick')):'flagstick'; return kv('E-mail',mode==='own'?esc((cm.from_name||t.name)+' <'+(cm.from_email||cm.mailbox||'')+'>')+(cm.provider==='m365'?' · Microsoft 365':cm.domain?' · '+esc(cm.domain)+(cm.domain_status==='verified'?' <span class="chip ok">verified</span>':' <span class="chip gold">DNS pending</span>'):'')+(cm.share_domain?' · organizations may use it':''):'Flagstick’s house address')+kv('Texting',nm?esc(nm.number)+' · '+({unverified:'not verified',pending:'verification pending',verified:'verified',rejected:'rejected'}[nm.status]||nm.status):'the house number'); })()}</div>`)}
    ${typeof officeClientCard==='function'?officeClientCard(t):''}
    ${card('Activity',`<div class="t">${events.length?events.map(erow).join(''):'<div class="tr"><span class="muted">Nothing yet.</span></div>'}</div>`)}`;
  if(typeof wireOfficeClientCard==='function') wireOfficeClientCard(m,t);
  $('ptBack').onclick=e=>{ e.preventDefault(); PS.view='clients'; PS.slug=null; portalNav(); vPortal(m); };
  $('ptOpen').onclick=()=>openHub(t); $('ptDemo').onclick=()=>openHub(t,'?demo=1'); $('ptStatus').onclick=()=>statusDrawer(t);   // Demo: the hub with the guided walkthrough running (tour.js) $('ptEdit').onclick=()=>editClient(t); $('ptEdit2').onclick=()=>editClient(t);
  $('ptCourses').onclick=()=>clientCoursesDrawer(t);
  $('ptAddC').onclick=()=>editContact(t,null); $('ptAddU').onclick=()=>staffDrawer(t,null); $('ptLink').onclick=()=>linkDrawer(t);
  wirePkgCards($('ptMods'),'data-mod');
  $('ptModSave').onclick=async()=>{ const nm=readPkgCards($('ptMods'),'data-mod'), plan=planOf(nm); const b=$('ptModSave'); b.disabled=true;
    const {error}=await sb.from('tenants').update({modules:nm,plan,updated_at:new Date().toISOString()}).eq('slug',t.slug); b.disabled=false;
    if(error){ toast(error.message); return; } t.modules=nm; t.plan=plan; toast('Packages saved');
    logEvent(t.slug,'modules','Packages: '+pkgSummary(nm)); vClient(m,slug); };
  m.querySelectorAll('[data-c]').forEach(r=>r.onclick=()=>editContact(t,contacts.find(c=>c.id===r.dataset.c)));
  m.querySelectorAll('[data-u]').forEach(r=>r.onclick=()=>staffDrawer(t,users.find(u=>u.user_id===r.dataset.u)));
}
/* ---------- drawers ---------- */
function moduleBoxes(m){ return `<div class="fld"><span class="lbl">Packages and features</span><div id="ptModsD">${pkgCards(m,'data-modd')}</div><p class="hint">What the club sees. Member billing needs Facility management; a package switched on starts with every feature, untick the ones the club will not use.</p></div>`; }
function readModulesD(root){ return readPkgCards(root.querySelector('#ptModsD')||root,'data-modd'); }
function editClient(t,preset){
  const d=t||preset||{}, a=d.address||{};
  openDrawer({kicker:t?'Client':'New client',title:t?t.name:'New client',wide:true,saveLabel:t?'Save':'Create client',
    body:field('Type of client','ptKind',d.kind||'private',{type:'select',options:CLIENT_KINDS.map(k=>[k.id,k.name]),hint:clientKindOf(d.kind).desc})+
      pair(field('Name','ptN',d.name||'',{ph:'e.g. Walnut Creek Country Club'}),field('Short name','ptS',d.short||'',{ph:'e.g. WCCC'}))+
      (t?'':field('Address (subdomain)','ptSlug','',{ph:'e.g. wccc  →  wccc.'+BASE_DOMAIN})+'<p class="hint">Lower-case letters, digits and dashes. It becomes the club’s address and can’t change later.</p>')+
      moduleBoxes(t?modulesOf(t):(d.modules||clientKindOf(d.kind||'private').modules))+
      (t?'':`<div class="fld"><span class="lbl">Status</span>${seg('ptSt0',[['prospect','Prospect'],['trial','Trial'],['active','Active']],d.status||'active')}</div>`)+
      pair(field('Client since','ptFrom',d.started_on||'',{type:'date'}),field('Renews on','ptRen',d.renews_on||'',{type:'date'}))+
      '<div class="fld"><span class="lbl">Address</span></div>'+field('','ptA1',a.line1||'',{ph:'Street'})+field('','ptA2',a.line2||'',{ph:'Suite, building (optional)'})+
      `<div class="frow2" style="grid-template-columns:2fr 1fr 1fr">${field('','ptCity',a.city||'',{ph:'City'})}${field('','ptState',a.state||'',{ph:'State'})}${field('','ptZip',a.zip||'',{ph:'ZIP'})}</div>`+
      pair(field('Phone','ptPh',d.phone||'',{type:'tel'}),field('Website','ptWeb',d.website||'',{ph:'club.org'}))+
      pair(field('Billing e-mail','ptBE',d.billing_email||'',{type:'email'}),field('Time zone','ptTz',d.timezone||'',{ph:'e.g. America/Chicago'}))+
      field('Other host names','ptH',(d.hosts||[]).join(', '),{ph:'e.g. app.wcccmga.org, hub.wcccmga.org'})+'<p class="hint">Other addresses that open this club (their own domain). Each needs a CNAME to the site and a custom domain on Render.</p>'+
      field('Notes','ptNo',d.notes||'',{type:'textarea'})+
      (t?'':`<div class="fld" style="margin-top:6px"><span class="lbl">First staff login (optional)</span>${pair(field('','ptLE','',{type:'email',ph:'head.pro@club.org'}),field('','ptLN','',{ph:'Name'}))}${seg('ptLMode',[['set','Set a password now'],['invite','E-mail an invite']],'set')}<p class="hint">A staff login for the whole club. With “set a password” the password is generated and shown once; an invite e-mails them a link to choose their own.</p></div>`),
    wire:r=>{ const pk=r.querySelector('#ptModsD'); wirePkgCards(pk,'data-modd'); const ks=r.querySelector('#ptKind'); if(ks) ks.onchange=()=>{ const k=clientKindOf(ks.value); const hint=ks.closest('.fld')&&ks.closest('.fld').querySelector('.hint'); if(hint) hint.textContent=k.desc; if(!t) paintPkgCards(pk,'data-modd',k.modules); }; wireSeg(r,'ptSt0'); wireSeg(r,'ptLMode'); },
    save:()=>{ const name=fv('ptN'); if(!name){ toast('Give the club a name'); return false; }
      const slug=(t?t.slug:fv('ptSlug')).toLowerCase(); if(!/^[a-z0-9][a-z0-9-]{1,30}$/.test(slug)||['app','portal','www','api','admin','mail'].includes(slug)){ toast('Choose a different address: letters, digits and dashes'); return false; }
      const body=$('dBody');
      const mods=readModulesD(body); const rec={name,short:fv('ptS'),kind:fv('ptKind')||'private',plan:planOf(mods),modules:mods,started_on:fv('ptFrom')||null,renews_on:fv('ptRen')||null,
        address:{line1:fv('ptA1'),line2:fv('ptA2'),city:fv('ptCity'),state:fv('ptState'),zip:fv('ptZip')},phone:fv('ptPh'),website:fv('ptWeb'),billing_email:fv('ptBE'),timezone:fv('ptTz'),
        hosts:fv('ptH').split(/[,\s]+/).map(h=>h.trim().toLowerCase()).filter(Boolean),notes:fv('ptNo'),updated_at:new Date().toISOString()};
      const first=t?null:{email:fv('ptLE'),name:fv('ptLN'),mode:body.querySelector('#ptLMode').dataset.val,status:body.querySelector('#ptSt0').dataset.val};
      saveClient(t,slug,rec,first,preset); }});
}
async function saveClient(t,slug,rec,first,preset){
  try{
    if(t){ const {error}=await sb.from('tenants').update(rec).eq('slug',slug); if(error) throw error; Object.assign(t,rec); toast('Saved'); logEvent(slug,'edit','Client details updated'); }
    else {
      const {error}=await sb.from('tenants').insert(Object.assign({slug,status:first.status||'active',login_email:first.email||null},rec)); if(error) throw error;
      // the club's own document, so the hub opens straight onto an empty directory rather than first-run set-up
      const club=normalize(null,{id:'club',kind:'club',name:rec.name,short:rec.short||''}); club.name=rec.name; club.short=rec.short||''; club.orgs=[];
      const {error:e2}=await sb.from('mga_hub').insert({tenant:slug,id:'club',data:Object.assign(club,{_rev:1,_w:CLIENT,_at:Date.now()}),updated_at:new Date().toISOString()}); if(e2) throw e2;
      await logEvent(slug,'created','Client created: '+kindLabel(rec.kind)+' on the '+planLabel(rec.plan)+' plan');
      let made=null; if(first.email){ try{ made=await createLogin({tenant:slug,email:first.email,name:first.name,role:'staff',mode:first.mode,redirect:tenantURL(slug)}); logEvent(slug,'login',(first.mode==='invite'?'Invited staff ':'Created staff login ')+first.email); }catch(e){ toast('Client created, but the login failed: '+e.message); } }
      toast(rec.name+' created');
      if(typeof officeClientCreated==='function') await officeClientCreated(slug,rec,preset);   // a won lead: link it, its contact onto the record
      await loadPortal(); openClient(slug);
      if(made) setTimeout(()=>loginResult(made,tenantURL(slug)),80);
      return;
    }
  }catch(e){ toast(e.message||'That did not save'); }
  loadPortal();
}
function statusDrawer(t){
  openDrawer({kicker:'Client',title:'Status · '+t.name,
    body:`<div class="fld"><span class="lbl">Status</span>${seg('ptSt',[['prospect','Prospect'],['trial','Trial'],['active','Active'],['suspended','Suspended'],['inactive','Inactive']],t.status||'active')}
      <p class="hint"><b>Suspended</b>: the club’s hubs show a paused notice and nothing else; data is kept. <b>Inactive</b>: a former client — same notice, listed under Inactive.</p></div>`+
      field('Effective date','ptEnd',t.ended_on||'',{type:'date'})+field('Reason / note','ptWhy','',{ph:'e.g. non-payment, moved to another system'}),
    wire:r=>wireSeg(r,'ptSt'),
    save:()=>{ const st=$('dBody').querySelector('#ptSt').dataset.val, ended=fv('ptEnd'), why=fv('ptWhy');
      (async()=>{ const rec={status:st,ended_on:(st==='suspended'||st==='inactive')?(ended||new Date().toISOString().slice(0,10)):null,updated_at:new Date().toISOString()};
        const {error}=await sb.from('tenants').update(rec).eq('slug',t.slug); if(error){ toast(error.message); return; }
        Object.assign(t,rec); logEvent(t.slug,'status','Status → '+STATUS_LABEL[st]+(why?' — '+why:'')); toast('Status: '+STATUS_LABEL[st]); vPortal($('main')); })(); }});
}
function editContact(t,c){
  openDrawer({kicker:t.name,title:c?c.name:'New contact',
    body:pair(field('Name','pcN',c?.name||''),field('Title / role','pcT',c?.title||'',{ph:'e.g. Head Golf Professional'}))+pair(field('E-mail','pcE',c?.email||'',{type:'email'}),field('Phone','pcP',c?.phone||'',{type:'tel'}))+
      `<label class="check"><input type="checkbox" id="pcPri"${c?.is_primary?' checked':''}>Primary contact</label>`+field('Notes','pcNo',c?.notes||'',{type:'textarea'}),
    del:c?()=>{ (async()=>{ const {error}=await sb.from('tenant_contacts').delete().eq('id',c.id); if(error){ toast(error.message); return; } PS.contacts=PS.contacts.filter(x=>x.id!==c.id); logEvent(t.slug,'contact','Removed contact '+c.name); vPortal($('main')); })(); }:null,
    save:()=>{ const name=fv('pcN'); if(!name){ toast('Give the contact a name'); return false; }
      const rec={tenant:t.slug,name,title:fv('pcT'),email:fv('pcE'),phone:fv('pcP'),is_primary:$('pcPri').checked,notes:fv('pcNo'),updated_at:new Date().toISOString()};
      (async()=>{ if(rec.is_primary){ for(const o of contactsOf(t.slug)) if(o.is_primary&&(!c||o.id!==c.id)){ o.is_primary=false; await sb.from('tenant_contacts').update({is_primary:false}).eq('id',o.id); } }
        if(c){ const {error}=await sb.from('tenant_contacts').update(rec).eq('id',c.id); if(error){ toast(error.message); return; } Object.assign(c,rec); }
        else { const {data,error}=await sb.from('tenant_contacts').insert(rec).select('*'); if(error){ toast(error.message); return; } PS.contacts.push((data&&data[0])||Object.assign({id:uid()},rec)); logEvent(t.slug,'contact','Added contact '+name+(rec.title?' ('+rec.title+')':'')); }
        toast('Saved'); vPortal($('main')); })(); }});
}
/* a staff login: create (password we set, or invite) or manage (name, password, remove) */
function staffDrawer(t,u){
  const a=u?(PS.auth[u.user_id]||{}):{};
  openDrawer({kicker:t.name,title:u?(u.name||u.email||'Staff login'):'New staff login',wide:true,saveLabel:u?'Save':'Create login',
    body:(u?`<p class="muted" style="margin:0 0 10px">${esc(u.email||a.email||'')} · ${a.last_sign_in_at?'last signed in '+fwhen(a.last_sign_in_at):'never signed in'}${a.confirmed===false?' · <span class="chip warn">e-mail unconfirmed</span>':''}</p>`+field('Name','puN',u.name||a.name||'')
       :pair(field('E-mail','puE','',{type:'email',ph:'head.pro@club.org'}),field('Name','puN','')))+
      '<p class="hint">Staff see the whole club: the club hub, every organization, and the Logins page where they invite their boards.</p>'+
      (u?`<div class="fld" style="margin-top:6px"><span class="lbl">Password</span><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input class="inp" id="puPw" placeholder="New password (8+ characters)" style="flex:1;min-width:200px" autocomplete="new-password"><button class="btn" id="puGen">Generate</button><button class="btn" id="puSet">Set password</button></div>
          <div class="actions" style="margin-top:8px"><button class="btn" id="puReset">E-mail a reset link</button></div><div id="puMsg"></div>${fnNote()}</div>
          <div class="fld" style="margin-top:6px"><span class="lbl">Remove</span><div class="actions"><button class="btn" id="puUnlink">Remove from ${esc(t.short||t.name)}</button><button class="btn danger" id="puDel">Delete the login entirely</button></div><p class="hint">Remove keeps the account (it may belong to another client); delete erases it everywhere.</p></div>`
        :`<div class="fld"><span class="lbl">Password</span>${seg('puMode',[['set','Set a password now'],['invite','E-mail an invite']],'set')}
          <div id="puSetBox" style="display:flex;gap:8px;align-items:center;margin-top:8px"><input class="inp" id="puPw" placeholder="Leave blank to generate one" style="flex:1" autocomplete="new-password"><button class="btn" id="puGen">Generate</button></div>
          <p class="hint">Set now: the password is shown once after creation and you hand it over. Invite: they get an e-mail with a link to ${esc(tenantURL(t.slug))} and choose their own.</p>${fnNote()}</div>`),
    wire:r=>{ wireSeg(r,'puMode',v=>{ r.querySelector('#puSetBox').style.display=v==='set'?'flex':'none'; });
      const g=r.querySelector('#puGen'); if(g) g.onclick=()=>{ r.querySelector('#puPw').value=genPassword(); };
      if(u){ const msg=r.querySelector('#puMsg');
        r.querySelector('#puSet').onclick=async()=>{ const pw=r.querySelector('#puPw').value; if(pw.length<8){ toast('8 characters or more'); return; } try{ await adminFn('set_password',{user_id:u.user_id,password:pw}); msg.innerHTML=`<div class="banner" style="margin-top:8px">Password set for ${esc(u.email||'')}: <code>${esc(pw)}</code> — copy it now.</div>`; logEvent(t.slug,'login','Password set for '+(u.email||'')); }catch(e){ if(e.message==='FN_MISSING'){ msg.innerHTML=fnNote(); } else toast(e.message); } };
        r.querySelector('#puReset').onclick=async()=>{ const out=await sendReset(u,a.email,{tenant:t.slug,redirect:tenantURL(t.slug)}); if(out.error){ toast(out.error); return; } msg.innerHTML=`<div class="banner" style="margin-top:8px">Reset e-mail sent to ${esc(u.email||a.email||'')}${out.note}.</div>`; logEvent(t.slug,'login','Password reset e-mailed to '+(u.email||'')); };
        r.querySelector('#puUnlink').onclick=async()=>{ if(!confirm('Remove this login from '+t.name+'?')) return; const {error}=await sb.from('tenant_users').delete().eq('user_id',u.user_id).eq('tenant',t.slug); if(error){ toast(error.message); return; } PS.users=PS.users.filter(x=>!(x.user_id===u.user_id&&x.tenant===t.slug)); logEvent(t.slug,'login','Removed staff login '+(u.email||'')); closeDrawer(); vPortal($('main')); };
        r.querySelector('#puDel').onclick=async()=>{ if(!confirm('Delete '+(u.email||'this login')+' everywhere? This cannot be undone.')) return; try{ await adminFn('delete',{user_id:u.user_id}); PS.users=PS.users.filter(x=>x.user_id!==u.user_id); logEvent(t.slug,'login','Deleted login '+(u.email||'')); closeDrawer(); vPortal($('main')); }catch(e){ if(e.message==='FN_MISSING') msg.innerHTML=fnNote(); else toast(e.message); } }; } },
    save:()=>{ const name=fv('puN');
      if(u){ (async()=>{ const {error}=await sb.from('tenant_users').update({name}).eq('user_id',u.user_id).eq('tenant',t.slug); if(error){ toast(error.message); return; } u.name=name; toast('Saved'); vPortal($('main')); })(); return; }
      const body=$('dBody'), email=fv('puE'), mode=body.querySelector('#puMode').dataset.val, pw=body.querySelector('#puPw').value;
      (async()=>{ try{ const r=await createLogin({tenant:t.slug,email,name,role:'staff',mode,password:pw||undefined,redirect:tenantURL(t.slug)});
          logEvent(t.slug,'login',(mode==='invite'?'Invited staff ':'Created staff login ')+email);
          await loadPortal(); loginResult(r,tenantURL(t.slug)); }catch(e){ toast(e.message); } })(); }});
}
/* attach a login that already exists (another client's staff, a Flagstick person) as staff here */
function linkDrawer(t){
  openDrawer({kicker:t.name,title:'Link an existing login as staff',saveLabel:'Link',
    body:field('E-mail of the existing login','plE','',{type:'email'})+'<p class="hint">The login keeps its password; it gains staff access to '+esc(t.name)+'.</p>',
    save:()=>{ const email=fv('plE'); if(!email) return false;
      (async()=>{ const {data,error}=await sb.rpc('admin_user_by_email',{p_email:email}); if(error||!data){ toast(error?error.message:'No login with that e-mail — create one instead'); return; }
        try{ await linkUser(data.id,{tenant:t.slug,role:'staff',email:data.email}); logEvent(t.slug,'login','Linked existing login '+data.email+' as staff'); await loadPortal(); toast('Linked'); }catch(e){ toast(e.message); } })(); }});
}
/* ---------- Team ---------- */
/* ---------- the course library ----------
   Flagstick's courses (tenant null) and every client's own (tenant set), one table. A row's data is the card golfcore
   reads; the hub copies a row into a document when a club picks it. */
PS.cq=''; PS.ccountry=''; PS.cstate=''; PS.cown='all'; PS.cpage=0; PS.cseq=0;
const C_PAGE=50;
function vCourses(m){
  const tname=slug=>{ const t=tenantOf(slug); return t?t.short||t.name:slug; };
  const grid='minmax(0,1.7fr) minmax(0,1.1fr) 70px 120px 150px 32px';
  const row=c=>{ const tees=c.tees||(c.data&&c.data.tees)||[], pm=c.parM||(c.data&&c.data.par&&c.data.par.M), par=Array.isArray(pm)?pm.reduce((a,b)=>a+(+b||0),0):''; const club=c.club||c.name, sub=c.club&&c.name&&c.name!==c.club?c.name:'';
    return `<div class="tr click" data-crow="${esc(c.id)}" style="grid-template-columns:${grid}">
      <div class="cell2"><b>${esc(club)}${sub?` <span class="muted" style="font-weight:500">· ${esc(sub)}</span>`:''}</b><small>${esc([[c.city,regionName(c.country,c.state)].filter(Boolean).join(', '),c.country&&c.country!=='US'?countryName(c.country):''].filter(Boolean).join(' · '))}</small></div>
      <span class="muted" style="font-size:13px">${tees.length?tees.map(t=>esc(t.name)).join(' · '):'<span class="neg">no tees</span>'}</span><span class="muted num" style="font-size:13px">${par?'par '+par:''}</span>
      <span>${c.tenant?`<span class="chip">${esc(tname(c.tenant))}</span>`:'<span class="chip gold">Library</span>'}</span><span>${c.verified?'<span class="chip gold">Verified</span>':'<span class="chip warn">Unverified</span>'}</span><span class="ib">${I.edit}</span></div>`; };
  m.innerHTML=head('Courses',`<span id="pcSum">The course library: the cards, tees and ratings every client can pick from.</span>`,btn('Import JSON','pcImport','')+btn('New course','pcNew','pri',I.plus))+
    `<div class="card pad" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px;padding:12px 14px">
      <input class="inp" id="pcQ" placeholder="Search — course, club or city" value="${esc(PS.cq)}" style="flex:1 1 260px;max-width:420px" aria-label="Search courses">
      <select class="inp" id="pcC" style="width:auto;min-width:200px;flex:0 1 auto" aria-label="Country"><option value="">All countries</option></select>
      <select class="inp" id="pcS" style="width:auto;min-width:200px;flex:0 1 auto" aria-label="Region" ${PS.ccountry?'':'disabled'}><option value="">${PS.ccountry?'All regions':'Region — pick a country'}</option></select>
      <div class="seg" id="pcOwn">${[['all','All'],['ver','Verified'],['unver','Unverified'],['club','Clubs’ own']].map(([k,l])=>`<button class="${PS.cown===k?'on':''}" data-own="${k}">${l}</button>`).join('')}</div></div>
    <div class="card" style="overflow:hidden"><div class="cardhead" style="padding:12px 18px"><span class="muted" id="pcN" style="font-size:13px">Loading…</span><span class="muted" style="font-size:12.5px">Sorted by club</span></div>
      <div class="t"><div class="tr th" style="grid-template-columns:${grid}"><span>Course</span><span>Tees</span><span></span><span>Owner</span><span>Status</span><span></span></div><div id="pcL"><div class="tr"><span class="muted">Loading…</span></div></div></div>
      <div id="pcMore" style="padding:10px 18px;display:none"><button class="btn sm" id="pcMoreB">Show ${C_PAGE} more</button></div></div>
    <p class="hint">A club’s own course (added from its hub) shows here too, under its club. <b>Verified</b> means someone checked the card against the printed scorecard or the USGA rating database; imports start unverified.</p>`;
  const regions=()=>libRegions().then(R=>{ if(!$('pcC')) return; const byC={}; R.forEach(r=>{ const c=byC[r.country]||(byC[r.country]={n:0,own:0,ver:0,states:{}}); c.n+=+r.n; c.own+=+r.own; c.ver+=+r.ver; if(r.state) c.states[r.state]=(c.states[r.state]||0)+ +r.n; });
      const tot=Object.values(byC).reduce((a,c)=>a+c.n,0), own=Object.values(byC).reduce((a,c)=>a+c.own,0), ver=Object.values(byC).reduce((a,c)=>a+c.ver,0);
      $('pcSum').textContent=`The course library: the cards, tees and ratings every client can pick from. ${tot.toLocaleString()} courses in ${Object.keys(byC).length} countries · ${ver.toLocaleString()} verified${own?' · '+own+' added by clubs':''}.`;
      const cs=Object.keys(byC).sort((a,b)=>byC[b].n-byC[a].n||countryName(a).localeCompare(countryName(b)));
      $('pcC').innerHTML=`<option value="">All countries (${tot.toLocaleString()})</option>`+cs.map(c=>`<option value="${esc(c)}"${PS.ccountry===c?' selected':''}>${esc(countryName(c))} (${byC[c].n.toLocaleString()})</option>`).join('');
      const S=$('pcS'); if(PS.ccountry&&byC[PS.ccountry]){ const st=byC[PS.ccountry].states; const keys=Object.keys(st).sort((a,b)=>regionName(PS.ccountry,a).localeCompare(regionName(PS.ccountry,b),undefined,{numeric:true})); S.disabled=false;
        S.innerHTML=`<option value="">All of ${esc(countryName(PS.ccountry))} (${byC[PS.ccountry].n.toLocaleString()})</option>`+keys.map(k=>`<option value="${esc(k)}"${PS.cstate===k?' selected':''}>${esc(regionName(PS.ccountry,k))}${regionName(PS.ccountry,k)!==k?' · '+esc(k):''} (${st[k].toLocaleString()})</option>`).join(''); }
      else { S.disabled=true; S.innerHTML='<option value="">Region — pick a country</option>'; } });
  const load=more=>{ const my=++PS.cseq; if(!more) PS.cpage=0; const o={q:PS.cq,country:PS.ccountry,state:PS.cstate,limit:C_PAGE,offset:PS.cpage*C_PAGE,tees:true}; if(PS.cown==='ver') o.verified=true; if(PS.cown==='unver') o.verified=false; if(PS.cown==='club') o.owner='club';
    const L=$('pcL'); if(!more) L.innerHTML='<div class="tr"><span class="muted">Searching…</span></div>';
    libSearch(o).then(r=>{ if(my!==PS.cseq||!$('pcL')) return; const html=r.rows.map(row).join('');
      if(more) L.insertAdjacentHTML('beforeend',html); else L.innerHTML=html||`<div class="tr"><span class="muted">${r.error?'Could not search — '+esc(r.error):r.total===0&&!PS.cq&&!PS.ccountry&&PS.cown==='all'?'The library is empty — add a course or import the JSON from tools/courses.':'Nothing matches.'}</span></div>`;
      const shown=L.querySelectorAll('[data-crow]').length; $('pcN').textContent=r.total?`${shown.toLocaleString()} of ${r.total.toLocaleString()} course${r.total===1?'':'s'}${PS.cq?' for “'+PS.cq+'”':''}${PS.ccountry?' · '+countryName(PS.ccountry)+(PS.cstate?' · '+regionName(PS.ccountry,PS.cstate):''):''}`:'No courses';
      $('pcMore').style.display=shown<r.total?'block':'none';
      L.querySelectorAll('[data-crow]').forEach(x=>x.onclick=async()=>{ const full=await libGet(x.dataset.crow); if(full) libraryCourseDrawer(full); else toast('Could not load that course'); }); }); };
  let timer=null; $('pcQ').oninput=()=>{ PS.cq=$('pcQ').value; clearTimeout(timer); timer=setTimeout(()=>load(false),220); };
  $('pcC').onchange=()=>{ PS.ccountry=$('pcC').value; PS.cstate=''; regions(); load(false); };
  $('pcS').onchange=()=>{ PS.cstate=$('pcS').value; load(false); };
  m.querySelectorAll('[data-own]').forEach(b=>b.onclick=()=>{ PS.cown=b.dataset.own; m.querySelectorAll('[data-own]').forEach(x=>x.classList.toggle('on',x===b)); load(false); });
  $('pcMoreB').onclick=()=>{ PS.cpage++; load(true); };
  $('pcNew').onclick=()=>libraryCourseDrawer(null);
  $('pcImport').onclick=()=>importCoursesDrawer();
  regions(); load(false);
}
/* the editor over a library row (courseEditorDrawer is shared with the hub) */
function libraryCourseDrawer(row){
  const c=row?courseFromLib(row):null;
  const extra=`<div class="fld"><span class="lbl">Library</span><label class="chk"><input type="checkbox" id="cVer"${row&&row.verified?' checked':''}> Verified against the printed card or the USGA rating database</label>${field('Source','cSrc',(row&&row.source)||'scorecard',{ph:'scorecard · golfcourseapi · osm · club'})}${field('Notes','cNotes',(row&&row.notes)||'',{type:'textarea'})}${row&&row.tenant?`<p class="hint">Added by ${esc((tenantOf(row.tenant)||{}).name||row.tenant)} from its hub. Clear the owner to move it into the shared library.</p><label class="chk"><input type="checkbox" id="cShare"> Move into the Flagstick library (every client sees it)</label>`:''}</div>`;
  courseEditorDrawer(c,{kicker:'Course library',idField:true,saveLabel:row?'Save':'Add to the library',extra,
    onSave:async out=>{ const rec={id:out.id,tenant:row?(($('cShare')&&$('cShare').checked)?null:row.tenant):null,name:out.name,club:out.club||'',city:out.city||'',state:out.state||'',country:(row&&row.country)||'US',holes:18,data:{par:out.par,hcp:out.hcp,tees:out.tees},geo:row?row.geo||null:null,source:fv('cSrc')||'scorecard',verified:!!($('cVer')&&$('cVer').checked),status:'live',notes:fv('cNotes')||null,updated_at:new Date().toISOString(),updated_by:(ACCESS&&ACCESS.email)||''};
      const r=await sb.from('courses').upsert(rec); if(r.error){ toast(r.error.message); return false; } libForget(rec.id); libCache([rec]); logEvent(null,'courses',(row?'Updated ':'Added ')+rec.name+(rec.club?' · '+rec.club:'')+' in the course library'); toast('Saved'); vCourses($('main')); },
    onDelete:row?async()=>{ if(!confirm('Remove '+row.name+' from the library? Clubs that already copied it keep their copy.')) return false; const r=await sb.from('courses').delete().eq('id',row.id); if(r.error){ toast(r.error.message); return false; } libForget(row.id); logEvent(null,'courses','Removed '+row.name+' from the course library'); vCourses($('main')); }:undefined});
}
/* paste the importer's JSON (tools/courses) — an array of library rows */
function importCoursesDrawer(){
  openDrawer({kicker:'Course library',title:'Import courses',saveLabel:'Import',wide:true,
    body:`<p style="margin:0 0 8px">Paste the JSON that <code>tools/courses/import_courses.py</code> wrote — an array of rows with <code>id, name, club, city, state, data, geo, source</code>. Existing ids are updated; everything comes in <b>unverified</b> unless the row says otherwise.</p><textarea class="inp" id="pcJ" style="min-height:260px;font-family:ui-monospace,monospace;font-size:12px" placeholder='[{"id":"tx-mansfield-walnut-creek-oak", …}]'></textarea><p class="hint" id="pcJH"></p>`,
    wire:r=>{ r.querySelector('#pcJ').oninput=()=>{ try{ const a=JSON.parse(r.querySelector('#pcJ').value); r.querySelector('#pcJH').textContent=Array.isArray(a)?a.length+' course'+(a.length===1?'':'s')+' ready':'Expected an array'; }catch(_){ r.querySelector('#pcJH').textContent=''; } }; },
    save:async()=>{ let rows; try{ rows=JSON.parse(fv('pcJ')); }catch(e){ toast('That is not valid JSON'); return false; } if(!Array.isArray(rows)||!rows.length){ toast('Expected an array of courses'); return false; }
      const bad=rows.find(r=>!r.id||!r.name||!r.data||!r.data.par||!r.data.hcp); if(bad){ toast('Every row needs id, name and data.par / data.hcp — '+(bad.id||bad.name||'?')); return false; }
      const recs=rows.map(r=>({id:String(r.id).slice(0,80),tenant:r.tenant||null,name:r.name,club:r.club||'',city:r.city||'',state:r.state||'',country:r.country||'US',holes:r.holes||18,data:{par:r.data.par,hcp:r.data.hcp,tees:r.data.tees||[]},geo:r.geo||null,source:r.source||'import',verified:!!r.verified,status:'live',notes:r.notes||null,updated_at:new Date().toISOString(),updated_by:(ACCESS&&ACCESS.email)||''}));
      for(let i=0;i<recs.length;i+=100){ const x=await sb.from('courses').upsert(recs.slice(i,i+100)); if(x.error){ toast(x.error.message); return false; } }
      recs.forEach(x=>libForget(x.id)); logEvent(null,'courses','Imported '+recs.length+' courses into the library'); toast(recs.length+' courses imported'); vCourses($('main')); }});
}
/* a client's default courses: ticked from the library */
function clientCoursesDrawer(t){
  const cur=new Set(t.courses||[]); let q='', seq=0, timer=null; const known={};
  const item=c=>`<label class="tr" style="grid-template-columns:28px minmax(0,1fr) 110px;min-height:40px;cursor:pointer"><input type="checkbox" data-cc="${esc(c.id)}"${cur.has(c.id)?' checked':''}><div class="cell2"><b>${esc(c.name)}</b><small>${esc(placeText(c))}</small></div><span class="muted" style="font-size:12.5px">${c.tenant?'this club’s':c.verified?'verified':''}</span></label>`;
  const list=async()=>{ const my=++seq; const picked=await libGetMany([...cur]); const r=await libSearch({q,tenant:t.slug,limit:80,tees:true}); if(my!==seq) return; const L=$('pccL'); if(!L) return;
    const rows=r.rows.filter(c=>!c.tenant||c.tenant===t.slug); rows.forEach(c=>known[c.id]=c); picked.forEach(c=>known[c.id]=c);
    const top=q?[]:picked, rest=rows.filter(c=>!(q?false:cur.has(c.id)));
    L.innerHTML=(top.length?top.map(item).join(''):'')+(rest.length?rest.map(item).join(''):top.length?'':`<div class="tr"><span class="muted">${q?'Nothing matches.':'The library is empty.'}</span></div>`)+(r.total>rows.length?`<div class="tr"><span class="muted" style="font-size:12.5px">${r.total-rows.length} more — narrow the search.</span></div>`:'');
    L.querySelectorAll('[data-cc]').forEach(cb=>cb.onchange=()=>{ if(cb.checked) cur.add(cb.dataset.cc); else cur.delete(cb.dataset.cc); }); };
  openDrawer({kicker:t.name,title:'Default courses',saveLabel:'Save',
    body:`<input class="inp" id="pccQ" placeholder="Search the library — course, club or city" aria-label="Search"><div class="mini" style="margin-top:8px;max-height:60vh;overflow:auto"><div class="t" id="pccL"><div class="tr"><span class="muted">Loading…</span></div></div></div><p class="hint">Ticked courses come first in every course pick on the club’s hubs, and a new club document starts with them (a hub that already has courses keeps those and can add these from the library).</p>`,
    wire:r=>{ r.querySelector('#pccQ').oninput=e=>{ q=e.target.value.trim(); clearTimeout(timer); timer=setTimeout(list,200); }; list(); },
    save:async()=>{ const ids=[...cur]; const {error}=await sb.from('tenants').update({courses:ids,updated_at:new Date().toISOString()}).eq('slug',t.slug); if(error){ toast(error.message); return false; } t.courses=ids; logEvent(t.slug,'edit','Default courses: '+(ids.map(id=>(known[id]||libCourse(id)||{name:id}).name).join(', ')||'none')); toast('Saved'); vClient($('main'),t.slug); }});
}
const I_MORE='<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
/* a small floating menu under a button: items {t, k (data-mi), run, danger}; one open at a time, closed by a tap anywhere, Escape, or a scroll */
function popMenu(btn,items){
  closePopMenu(); const d=document.createElement('div'); d.className='pmenu'; d.setAttribute('role','menu');
  d.innerHTML=items.map(i=>`<button type="button" role="menuitem" data-mi="${esc(i.k||i.t)}"${i.danger?' class="danger"':''}>${esc(i.t)}</button>`).join('');
  document.body.appendChild(d); const r=btn.getBoundingClientRect(), w=d.offsetWidth, h=d.offsetHeight;
  let left=Math.min(r.right-w, window.innerWidth-w-8), top=r.bottom+6; if(top+h>window.innerHeight-8) top=Math.max(8,r.top-h-6);
  d.style.left=Math.max(8,left)+'px'; d.style.top=top+'px';
  d.querySelectorAll('[data-mi]').forEach((x,i)=>x.onclick=e=>{ e.stopPropagation(); closePopMenu(); items[i].run(); });
  POP.el=d; POP.btn=btn; btn.setAttribute('aria-expanded','true');
  if(!POP.wired){ POP.wired=true; document.addEventListener('click',e=>{ if(POP.el&&!POP.el.contains(e.target)&&!(POP.btn&&POP.btn.contains(e.target))) closePopMenu(); }); window.addEventListener('scroll',()=>closePopMenu(),{capture:true,passive:true}); document.addEventListener('keydown',e=>{ if(e.key==='Escape') closePopMenu(); }); }
}
const POP={el:null,btn:null,wired:false};
function closePopMenu(){ if(POP.el){ POP.el.remove(); POP.el=null; } if(POP.btn){ POP.btn.removeAttribute('aria-expanded'); POP.btn=null; } }
function vTeam(m){
  const row=a=>{ const x=PS.auth[a.user_id]||{}, me=a.user_id===(ACCESS&&ACCESS.user_id); return `<div class="tr" style="grid-template-columns:44px minmax(0,1.6fr) minmax(0,1fr) 140px auto"><span>${avatarHTML(a,36)}</span><div class="cell2"><b>${esc(adminName(a))}${me?' <span class="chip gold" style="margin-left:6px">You</span>':''}</b><small>${esc([a.title,a.email||x.email].filter(Boolean).join(' · '))}</small></div><span class="muted" style="font-size:13px">${x.last_sign_in_at?'Signed in '+fwhen(x.last_sign_in_at):'<span class="chip gold">Invited</span> never signed in'}</span><span class="muted" style="font-size:13px">Added ${fdate(a.created_at)}</span><span style="display:flex;gap:6px;align-items:center;justify-content:flex-end"><button class="btn sm" data-ed="${esc(a.user_id)}">${me?'My profile':'Edit profile'}</button><button class="ib" data-mn="${esc(a.user_id)}" aria-label="More for ${esc(adminName(a))}" title="More">${I_MORE}</button></span></div>`; };
  m.innerHTML=head('Team','Flagstick’s own administrators: everyone here can open the portal and any client’s hub.',btn('Add administrator','ptAddA','pri',I.plus))+
    `<div class="card" style="overflow:hidden"><div class="t">${PS.admins.length?PS.admins.map(row).join(''):'<div class="tr"><span class="muted">Loading…</span></div>'}</div></div>${fnNote()}`;
  $('ptAddA').onclick=()=>openDrawer({kicker:'Team',title:'Add a Flagstick administrator',saveLabel:'Add',
    body:pair(field('E-mail','paE','',{type:'email'}),field('Name','paN',''))+`<div class="fld"><span class="lbl">Account</span>${seg('paMode',[['set','New login, set a password'],['invite','New login, e-mail an invite'],['link','Existing login']],'set')}<div id="paSetBox" style="display:flex;gap:8px;align-items:center;margin-top:8px"><input class="inp" id="paPw" placeholder="Leave blank to generate one" style="flex:1" autocomplete="new-password"><button class="btn" id="paGen">Generate</button></div></div>`,
    wire:r=>{ wireSeg(r,'paMode',v=>{ r.querySelector('#paSetBox').style.display=v==='set'?'flex':'none'; }); r.querySelector('#paGen').onclick=()=>{ r.querySelector('#paPw').value=genPassword(); }; },
    save:()=>{ const email=fv('paE'), name=fv('paN'), body=$('dBody'), mode=body.querySelector('#paMode').dataset.val, pw=body.querySelector('#paPw').value; if(!email) return false;
      (async()=>{ try{
          if(mode==='link'){ const {data,error}=await sb.rpc('admin_user_by_email',{p_email:email}); if(error||!data){ toast('No login with that e-mail'); return; } await linkUser(data.id,{admin:true,email:data.email}); logEvent(null,'team','Added '+data.email+' to the Flagstick team'); await loadPortal(); toast('Added'); return; }
          const r=await createLogin({admin:true,email,name,mode,password:pw||undefined,redirect:'https://app.'+BASE_DOMAIN+'/'}); logEvent(null,'team',(mode==='invite'?'Invited ':'Created ')+email+' as a Flagstick administrator'); await loadPortal(); loginResult(r,'https://app.'+BASE_DOMAIN+'/');
        }catch(e){ toast(e.message); } })(); }});
  m.querySelectorAll('[data-ed]').forEach(b=>b.onclick=()=>{ const a=PS.admins.find(x=>x.user_id===b.dataset.ed); if(!a) return; if(a.user_id===(ACCESS&&ACCESS.user_id)){ PS.view='profile'; portalNav(); vPortal(m); return; } teamProfileDrawer(a,()=>vTeam(m)); });
  const resetPw=async a=>{ const x=PS.auth[a.user_id]||{}, to=a.email||x.email||''; if(!to){ toast('No e-mail on this login'); return; }
    if(!confirm('E-mail '+to+' a link to choose a new password? The link works for one hour.')) return;
    const r=await sendReset({user_id:a.user_id,email:to},to,{admin:true,redirect:'https://app.'+BASE_DOMAIN+'/'});
    if(r.error){ toast(r.error); return; } logEvent(null,'team','Sent a password reset to '+to); toast('Password reset sent to '+to+(r.note||'')); };
  const reinvite=async a=>{ try{ const r=await adminFn('reinvite',{user_id:a.user_id,admin:true,redirect:'https://app.'+BASE_DOMAIN+'/'}); logEvent(null,'team','Re-sent the invite to '+(a.email||'')); toast('Invite sent again to '+(a.email||'')+(r.sent==='supabase'?' — the house sender could not send it ('+(r.mailErr||'')+'); Supabase’s own e-mail went out':'')); }
    catch(e){ toast(e.message==='FN_MISSING'?'The admin-users function is not deployed':e.message); } };
  const remove=async a=>{ if(a.user_id===(ACCESS&&ACCESS.user_id)){ toast('You cannot remove yourself'); return; }
    const x=PS.auth[a.user_id]||{}; if(!confirm('Delete '+(a.email||'this person')+'’s Flagstick login entirely? '+(x.last_sign_in_at?'They have signed in before; the account and its access to every hub are removed.':'They never signed in; the pending invite stops working.'))) return;
    try{ await adminFn('delete',{user_id:a.user_id}); }
    catch(e){ if(e.message!=='FN_MISSING'){ toast(e.message); return; } }   // without the function only the team row can go
    const {error}=await sb.from('flagstick_admins').delete().eq('user_id',a.user_id); if(error&&!/0 rows|no rows/i.test(error.message)){ toast(error.message); return; } PS.admins=PS.admins.filter(x=>x.user_id!==a.user_id); delete PS.auth[a.user_id]; logEvent(null,'team','Deleted the login of '+(a.email||'')); toast('Login deleted'); vTeam(m); };
  m.querySelectorAll('[data-mn]').forEach(b=>b.onclick=()=>{ if(POP.btn===b){ closePopMenu(); return; } const a=PS.admins.find(x=>x.user_id===b.dataset.mn); if(!a) return; const x=PS.auth[a.user_id]||{}, me=a.user_id===(ACCESS&&ACCESS.user_id);
    popMenu(b,[].concat(x.last_sign_in_at||me?[]:[{t:'Resend invite',k:'re',run:()=>reinvite(a)}],[{t:'Reset password',k:'pw',run:()=>resetPw(a)},{t:'Signature',k:'sig',run:()=>signatureDrawer(a)}],me?[]:[{t:'Delete login',k:'rm',danger:true,run:()=>remove(a)}])); });
}
/* ---------- My profile: name, title, mobile, photo — and the house e-mail signature to copy ---------- */
const SIG_HOST='https://app.flagstickhub.com/';
/* phone numbers are always (806) 500-5222 (the owner, Nov 30): ten digits, a leading 1 dropped; anything else is left as typed */
function fmtPhoneUS(v){ const d=String(v||'').replace(/\D/g,''); const n=d.length===11&&d[0]==='1'?d.slice(1):d; return n.length===10?`(${n.slice(0,3)}) ${n.slice(3,6)}-${n.slice(6)}`:String(v||'').trim(); }
function sigPerson(a){ const x=PS.auth[a&&a.user_id]||{}; return {name:adminName(a),title:(a&&a.title)||'',email:(a&&a.email)||x.email||'',phone:fmtPhoneUS(a&&a.phone)}; }
/* the signature every partner uses (the owner, Nov 30: "everyone should use this signature"): the name in Cormorant, the
   crest at the right, a gold rule, the wordmark and the contact line — one table, inline styles, a PNG mark, so Gmail,
   Apple Mail and Outlook keep it */
function fsSignatureHTML(p){
  const F="'Public Sans',-apple-system,'Segoe UI',Helvetica,Arial,sans-serif", SERIF="'Cormorant Garamond',Georgia,'Times New Roman',serif", URL='https://flagstickhub.com';
  const link=(href,t)=>`<a href="${href}" style="color:#0F2A38;text-decoration:none;">${esc(t)}</a>`, dot='<span style="color:#C7A13A;">&nbsp;·&nbsp;</span>';
  const contact=[p.phone?'<span style="white-space:nowrap;">'+link('tel:'+p.phone.replace(/[^\d+]/g,''),p.phone)+'</span>':'',link(URL,'flagstickhub.com')].filter(Boolean).join(dot);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;font-family:${F};color:#14222B;">
  <tr>
    <td style="vertical-align:bottom;padding:0 0 8px;" valign="bottom">
      <div style="font-family:${SERIF};font-size:24px;line-height:26px;font-weight:600;color:#0F2A38;">${esc(p.name)}</div>
      ${p.title?`<div style="font-size:12.5px;line-height:17px;color:#6B6B5E;letter-spacing:.3px;">${esc(p.title)}</div>`:''}
    </td>
    <td style="vertical-align:bottom;padding:0 0 8px 24px;text-align:right;" valign="bottom" align="right"><a href="${URL}"><img src="${SIG_HOST}flagstick-crest.png" width="36" height="43" alt="Flagstick" style="display:inline-block;width:36px;height:43px;border:0;"></a></td>
  </tr>
  <tr><td colspan="2" style="border-top:2px solid #C7A13A;padding:8px 0 0;font-size:0;line-height:0;">&nbsp;</td></tr>
  <tr><td colspan="2" style="padding:0;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;font-family:${F};"><tr>
    <td style="padding:0 14px 0 0;vertical-align:middle;white-space:nowrap;" valign="middle"><span style="font-size:11px;line-height:15px;font-weight:800;letter-spacing:2px;color:#0F2A38;">FLAGSTICK</span> <span style="font-size:8px;letter-spacing:2px;color:#C7A13A;font-weight:700;">GOLF SOFTWARE</span></td>
    <td style="vertical-align:middle;font-size:12.5px;line-height:18px;color:#14222B;" valign="middle">${contact}</td></tr></table></td></tr>
</table>`;
}
async function copySignature(html,el){
  try{ await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim()],{type:'text/plain'})})]); toast('Signature copied — paste it into your mail settings'); }
  catch(_){ try{ const r=document.createRange(); r.selectNodeContents(el); const s=getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand('copy'); s.removeAllRanges(); toast('Signature copied'); }catch(e){ toast('Could not copy — use Copy HTML'); } }
}
async function copyPlain(t){ try{ await navigator.clipboard.writeText(t); }catch(_){ const ta=document.createElement('textarea'); ta.value=t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); } toast('HTML copied'); }
const SIG_HOW='<b>Gmail:</b> Settings → See all settings → Signature → Create new → paste → Save. <b>Apple Mail:</b> Settings → Signatures → + → paste, untick “Always match my default message font”. <b>Outlook (web, new Outlook):</b> Settings → Accounts → Signatures → New → paste. <b>Outlook classic:</b> File → Options → Mail → Signatures → New → paste; if the spacing drifts, use Copy HTML in the signature’s .htm file.';
function signatureCard(a,{title}={}){ const p=sigPerson(a), html=fsSignatureHTML(p);
  return `<div class="card" style="overflow:hidden"><div class="cardhead"><h2 class="h2">${esc(title||'E-mail signature')}</h2><div class="actions"><button class="btn pri" id="sigCopy">Copy signature</button><button class="btn" id="sigHTML">Copy HTML</button></div></div>
    <div style="padding:6px 22px 18px"><div id="sigBox" style="padding:14px 18px;border:1px dashed var(--line);border-radius:10px;background:#fff;overflow-x:auto">${html}</div>${!p.title||!p.phone?`<p class="hint" style="margin-top:10px">${!p.title?'Add your title':'Add your mobile'} on the profile and it appears here.</p>`:''}<p class="hint" style="margin-top:10px">${SIG_HOW}</p></div></div>`; }
function wireSignatureCard(root,a){ const html=fsSignatureHTML(sigPerson(a)); const c=root.querySelector('#sigCopy'), h=root.querySelector('#sigHTML'); if(c) c.onclick=()=>copySignature(html,root.querySelector('#sigBox')); if(h) h.onclick=()=>copyPlain(html); }
function signatureDrawer(a){ openDrawer({kicker:'Team',title:adminName(a)+' · signature',wide:true,saveLabel:'Close',body:`<div id="sigBox" style="padding:14px 18px;border:1px dashed var(--line);border-radius:10px;background:#fff;overflow-x:auto">${fsSignatureHTML(sigPerson(a))}</div><div class="actions" style="margin-top:12px"><button class="btn pri" id="sigCopy">Copy signature</button><button class="btn" id="sigHTML">Copy HTML</button></div><p class="hint" style="margin-top:10px">${SIG_HOW}</p>`,wire:r=>wireSignatureCard(r,a),save:()=>{}}); }
/* a square photo, 256 px, as a small JPEG data URL (the row carries it; the rail and the Team page show it) */
/* a team member's profile, edited from the Team page (the owner, Dec 3, 2026: "a profile edit button for team members"); the same
   fields and the same row as My profile — any Flagstick admin may keep the team's names, titles, mobiles and photos right */
function teamProfileDrawer(a,done){
  const x=PS.auth[a.user_id]||{}; let photo=a.photo||null, photoSet=false;
  openDrawer({kicker:'Team',title:adminName(a)+' · profile',saveLabel:'Save',
    body:`<div style="display:flex;gap:18px;align-items:center;margin-bottom:16px"><span id="tpAv">${avatarHTML(a,72)}</span><div><div class="actions"><button type="button" class="btn sm" id="tpPhoto">${a.photo?'Change photo':'Add a photo'}</button><button type="button" class="btn sm" id="tpPhotoRm"${a.photo?'':' hidden'}>Remove</button></div><p class="hint" style="margin-top:6px">A square headshot works best; it is cropped to a circle.</p><input type="file" id="tpFile" accept="image/*" hidden></div></div>
      ${field('Name','tpN',a.name||x.name||'')}${field('Title','tpT',a.title||'',{ph:'e.g. Chief Technology Officer'})}${pair(field('Mobile','tpP',fmtPhoneUS(a.phone),{type:'tel',ph:'(806) 500-5222'}),field('E-mail (their login)','tpE',a.email||x.email||'',{disabled:true}))}
      <p class="hint">The name, title and mobile go on their e-mail signature; the photo shows in the portal.</p>`,
    wire:r=>{ r.querySelector('#tpPhoto').onclick=()=>r.querySelector('#tpFile').click(); r.querySelector('#tpP').onblur=()=>{ r.querySelector('#tpP').value=fmtPhoneUS(r.querySelector('#tpP').value); };
      r.querySelector('#tpFile').onchange=async()=>{ const f=r.querySelector('#tpFile').files[0]; if(!f) return; try{ photo=await photoFromFile(f); photoSet=true; r.querySelector('#tpAv').innerHTML=avatarHTML(Object.assign({},a,{photo}),72); r.querySelector('#tpPhotoRm').hidden=false; }catch(e){ toast(e.message); } };
      r.querySelector('#tpPhotoRm').onclick=()=>{ photo=null; photoSet=true; r.querySelector('#tpAv').innerHTML=avatarHTML(Object.assign({},a,{photo:null}),72); r.querySelector('#tpPhotoRm').hidden=true; }; },
    save:()=>{ const name=fv('tpN'); if(!name){ toast('Enter their name'); return false; }
      const patch={name,title:fv('tpT'),phone:fmtPhoneUS(fv('tpP')),updated_at:new Date().toISOString()}; if(photoSet) patch.photo=photo;
      return sb.from('flagstick_admins').update(patch).eq('user_id',a.user_id).then(({error})=>{ if(error){ toast(error.message); return false; } Object.assign(a,patch); logEvent(null,'team','Updated the profile of '+(a.email||name)); toast('Profile saved'); if(done) done(); }); }});
}
function photoFromFile(file){ return new Promise((res,rej)=>{ if(file.size>8e6) return rej(new Error('That file is over 8 MB')); const url=URL.createObjectURL(file), img=new Image();
  img.onload=()=>{ const S=256, side=Math.min(img.naturalWidth,img.naturalHeight), sx=(img.naturalWidth-side)/2, sy=(img.naturalHeight-side)/2, c=document.createElement('canvas'); c.width=S; c.height=S; c.getContext('2d').drawImage(img,sx,sy,side,side,0,0,S,S); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg',0.86)); };
  img.onerror=()=>{ URL.revokeObjectURL(url); rej(new Error('Couldn’t read that image')); }; img.src=url; }); }
function vProfile(m){
  const a=myAdmin(); if(!a){ m.innerHTML=head('My profile','')+'<div class="card pad"><p class="muted" style="margin:0">Your login is not on the Flagstick team list.</p></div>'; return; }
  const x=PS.auth[a.user_id]||{};
  m.innerHTML=head('My profile','Who you are to the team and to the clubs: your name, title and mobile go on your e-mail signature; the photo shows in the portal.')+
    `<div class="grid g2" style="align-items:start">
      <div class="card" style="overflow:hidden"><div class="cardhead"><h2 class="h2">Profile</h2></div><div style="padding:0 22px 18px">
        <div style="display:flex;gap:18px;align-items:center;margin-bottom:16px"><span id="pfAv">${avatarHTML(a,88)}</span><div><div class="actions"><button class="btn" id="pfPhoto">${a.photo?'Change photo':'Add a photo'}</button>${a.photo?'<button class="btn" id="pfPhotoRm">Remove</button>':''}</div><p class="hint" style="margin-top:6px">A square headshot works best; it is cropped to a circle.</p><input type="file" id="pfFile" accept="image/*" hidden></div></div>
        ${field('Name','pfN',a.name||x.name||'')}${field('Title','pfT',a.title||'',{ph:'e.g. Chief Technology Officer'})}${pair(field('Mobile','pfP',fmtPhoneUS(a.phone),{type:'tel',ph:'(806) 500-5222'}),field('E-mail (your login)','pfE',a.email||x.email||'',{disabled:true}))}
        <div class="actions" style="margin-top:12px"><button class="btn pri" id="pfSave">Save</button></div></div></div>
      ${signatureCard(a)}</div>`;
  wireSignatureCard(m,a);
  const put=async patch=>{ patch.updated_at=new Date().toISOString(); const {error}=await sb.from('flagstick_admins').update(patch).eq('user_id',a.user_id); if(error){ toast(error.message); return false; } Object.assign(a,patch); paintWho(); return true; };
  $('pfSave').onclick=async()=>{ const name=fv('pfN'); if(!name){ toast('Enter your name'); return; } if(await put({name,title:fv('pfT'),phone:fmtPhoneUS(fv('pfP'))})){ toast('Saved'); vProfile(m); } };
  $('pfP').onblur=()=>{ $('pfP').value=fmtPhoneUS($('pfP').value); };
  $('pfPhoto').onclick=()=>$('pfFile').click();
  $('pfFile').onchange=async()=>{ const f=$('pfFile').files[0]; if(!f) return; try{ const photo=await photoFromFile(f); if(await put({photo})){ toast('Photo saved'); vProfile(m); } }catch(e){ toast(e.message); } };
  const rm=$('pfPhotoRm'); if(rm) rm.onclick=async()=>{ if(await put({photo:null})){ toast('Photo removed'); vProfile(m); } };
}
/* ---------- Communications: the house e-mail address and domain, the house number, the unrouted inbox ---------- */
PS.cm={house:null,inbox:null,keys:null,loading:false};
const cmFn=(name,body)=>fnCall(name,body);
async function cmLoad(){ if(PS.cm.loading) return; PS.cm.loading=true; try{ const [h,i,k]=await Promise.all([cmFn('sms',{action:'house'}),sb.from('sms_messages').select('*').is('tenant',null).order('created_at',{ascending:false}).limit(100),cmFn('integrations',{action:'list'})]); PS.cm.house=h; PS.cm.inbox=i.error?[]:(i.data||[]); PS.cm.keys=k.error?[]:(k.rows||[]); }finally{ PS.cm.loading=false; } }
const cmKey=p=>(PS.cm.keys||[]).find(x=>x.provider===p)||null;
function vCommsAdmin(m){
  if(PS.cm.house==null&&!PS.cm.loading){ cmLoad().then(()=>{ if(PS.view==='comms') vCommsAdmin(m); }); }
  const H=(OF.settings&&OF.settings.mail)||{}, h=PS.cm.house||{}, n=h.number, inbox=PS.cm.inbox||[];
  const pretty=x=>typeof smsPretty==='function'?smsPretty(x):x;
  const st={unverified:'<span class="chip">Not verified</span>',pending:'<span class="chip gold">Verification pending</span>',verified:'<span class="chip ok">Verified</span>',rejected:'<span class="chip warn">Rejected</span>'};
  const irow=x=>`<div class="tr" style="grid-template-columns:130px minmax(0,2fr) 150px 160px;min-height:44px"><span>${esc(pretty(x.from_n))}</span><span style="font-size:13px">${esc(x.body)}${x.raw&&x.raw.candidates?`<br><small class="muted">prompted: ${x.raw.candidates.map(c=>esc(c.club)).join(' / ')}</small>`:''}</span><span class="muted" style="font-size:12.5px">${fwhen(x.created_at)}</span><span><button class="btn sm" data-route="${esc(x.id)}">Route to a club…</button></span></div>`;
  const keyRow=(p,title,what)=>{ const k=cmKey(p); return `<div class="kv"><span class="muted">${title}</span><span>${k?`<b>${esc(k.label)}</b> ${integChip(k)} <span class="muted">${esc(k.message||'')}</span>`:`<span class="neg">Not entered</span> — ${what}`}<div class="actions" style="margin-top:6px"><button class="btn sm${k?'':' pri'}" data-key="${p}">${k?'Change':'Enter the key'}</button></div></span></div>`; };
  m.innerHTML=head('Communications','Flagstick’s own e-mail sender and Flagstick Golf’s number: what every club rides on until it sets up its own.')+
    ofCard('API keys <span class="muted" style="font-size:13px;font-weight:400">· entered here, kept on the server, checked live — nothing to set on Render or Supabase</span>',`<div style="padding:0 22px 18px">${keyRow('resend','Resend (e-mail)','every e-mail goes out through this account; without it the RESEND_API_KEY secret is used, if any')}${keyRow('twilio','Twilio (texting)','the house number is bought, verified and used from this account')}${keyRow('band','BAND (band.us)','the app registered on developers.band.us; every organization connects its own BAND account against it (redirect domain app.'+BASE_DOMAIN+')')}<p class="hint" style="margin-top:8px">A club that wants its own Twilio account or Resend account enters it under Communications in its hub; an organization enters its own Microsoft 365 secret on its e-mail settings. Everything else rides on these house keys.</p></div>`)+
    `<div class="grid g2" style="align-items:start">
      ${ofCard('House e-mail',`<div style="padding:0 22px 18px">${ofKV('Sent through',H.provider==='m365'?'<b>Flagstick’s Microsoft 365</b>':H.provider==='resend'?'Resend':'<span class="neg">Not set up</span> — Microsoft 365 is the house mailer')}${H.provider==='m365'?ofKV('Mailbox',H.mailbox?esc(H.mailbox):'<span class="neg">none yet</span>')+ofKV('Azure app',(H.m365_tenant&&H.m365_client?'ids on file · ':'<span class="neg">ids missing</span> · ')+(cmKey('m365')?`secret ${esc(cmKey('m365').label)} ${integChip(cmKey('m365'))} <span class="muted">${esc(cmKey('m365').message||'')}</span>`:'<span class="neg">no secret yet</span>')):''}${ofKV('Sender',H.from_email||(H.provider==='m365'&&H.mailbox)?`<b>${esc(H.from_name||'Flagstick')}</b> &lt;${esc(H.from_email||H.mailbox)}&gt;`:'<span class="muted">Not set — the MAIL_FROM secret is used</span>')}${ofKV('Replies to',esc(H.reply_to||''))}${H.provider!=='m365'?ofKV('Domain',H.domain?esc(H.domain)+' · '+(H.domain_status==='verified'?'<span class="chip ok">Verified</span>':'<span class="chip gold">DNS pending</span>'):'<span class="muted">none verified here</span>')+(H.dns&&H.dns.length?`<div style="margin-top:8px">${typeof dnsTable==='function'?dnsTable(H):''}</div>`:''):''}<p class="hint" style="margin-top:8px">Every club and organization sends from here until it picks its own Microsoft 365 or Resend under Communications in its hub.</p></div>`,btn('Edit','cmMailEdit','',I.edit)+(H.provider!=='m365'&&H.domain_id?btn('Check DNS','cmMailChk',''):''))}
      ${ofCard('House number',`<div style="padding:0 22px 18px">${ofKV('Twilio',h.error?'<span class="neg">'+esc(h.error)+'</span>':h.configured?'<span class="chip ok">Connected</span>':'<span class="chip warn">Not configured</span> — enter the Twilio account under API keys above')}${ofKV('Number',n?`<b>${esc(pretty(n.number))}</b> ${st[n.status]||''}${n.status==='rejected'&&n.verification&&n.verification.twilio&&n.verification.twilio.rejection_reason?'<br><span class="neg" style="font-size:12.5px">'+(n.verification.twilio.error_code?esc(String(n.verification.twilio.error_code))+' · ':'')+esc(n.verification.twilio.rejection_reason)+'</span>':''}`:'<span class="muted">none yet</span>')}${n?ofKV('Clubs that write their own texts',(()=>{ const O=(n.open_to||[]).map(sl=>{ const t=tenantOf(sl); return t?t.name:sl; }); return (O.length?'<b>'+O.map(esc).join(', ')+'</b>':'<span class="muted">None — every club sends Flagstick’s notices only</span>')+`<div class="actions" style="margin-top:6px"><button class="btn sm" id="cmOpen">Choose clubs…</button></div>`; })()):''}<p class="hint" style="margin-top:8px">Flagstick Golf’s own number: every text from it opens “Flagstick Golf”. A club sends Flagstick’s fixed notices only (tee times, pairings, scoring, registration, statements) and cannot write or reply on it — unless it is ticked above: then its staff and boards write their own texts and answer replies as Flagstick Golf’s administrators (“Flagstick Golf (MGA): …”), and record a consent they hold on file. Open it only for a club you vouch for: one bad sender puts the number every club shares at risk. A club’s own number, verified in its name, is the lasting answer.</p></div>`,
        (!n?btn('Buy a toll-free number','cmBuy','pri'):'')+(n&&(n.status==='unverified'||n.status==='rejected')?btn(n.status==='rejected'?'Resubmit verification':'Submit verification','cmTfv','pri'):'')+(n&&n.status!=='verified'?btn('Check status','cmTfvSt',''):'')+(n?btn('Send a test text','cmSmsTest',''):''))}
    </div>
    ${ofCard('Flagstick inbox <span class="muted" style="font-size:13px;font-weight:400">· texts the house number could not file under a club</span>',`<div class="t">${inbox.length?inbox.map(irow).join(''):'<div class="tr"><span class="muted">Nothing waiting. A reply is filed under the club that last texted the phone, else the club whose directory has it; two clubs get a prompt.</span></div>'}</div>`)}`;
  $('cmMailEdit').onclick=()=>{ const k=cmKey('m365'); openDrawer({kicker:'Communications',title:'House e-mail',saveLabel:'Save & check',wide:true,
    body:field('Sent through','hmP',H.provider||'m365',{type:'select',options:[['m365','Flagstick’s Microsoft 365'],['resend','Resend (a domain verified in Flagstick’s Resend account)']]})+
      `<div id="hmM">${field('Mailbox that sends','hmBox',H.mailbox||'',{ph:'noreply@flagstickhub.com'})}${pair(field('Azure tenant id','hmT',H.m365_tenant||''),field('App (client) id','hmC',H.m365_client||''))}${field('Client secret','hmS','',{type:'password',ph:k?'•••••••• (saved · '+k.label+' — paste a new one to change it)':'from Certificates & secrets'})}<p class="hint">${k?integChip(k)+' '+esc(k.message||''):''} In Azure: App registrations → New → API permissions → Microsoft Graph → Application → <b>Mail.Send</b> → grant admin consent → Certificates &amp; secrets → new client secret. The secret is kept on the server and checked on Save.</p></div>
      <div id="hmRs">${field('Domain to verify with Resend','hmD',H.domain||'',{ph:'flagstickhub.com'})}<div class="actions"><button class="btn sm" id="hmDom">Add / verify domain</button></div><p class="hint">The from address must be on a domain verified in Flagstick’s Resend account; the DNS records appear on the card once the domain is added.</p></div>`+
      pair(field('From name','hmN',H.from_name||'Flagstick'),field('From address','hmF',H.from_email||'',{ph:'blank = the mailbox'}))+field('Replies go to','hmR',H.reply_to||'',{ph:'hello@flagstickhub.com'}),
    wire:r=>{ const paint=()=>{ const p=fv('hmP'); r.querySelector('#hmM').hidden=p!=='m365'; r.querySelector('#hmRs').hidden=p!=='resend'; }; r.querySelector('#hmP').onchange=paint; paint();
      r.querySelector('#hmDom').onclick=async()=>{ const d=fv('hmD').toLowerCase(); if(!d){ toast('Type the domain'); return; } const {data,error}=await sb.functions.invoke('mail',{body:{action:'house_domain',domain:d}}); const out=error?{error:await fnErrMsg(error)}:data; if(!out||out.error){ toast((out&&out.error)||'failed'); return; } OF.settings.mail=out.house; toast('Domain added — add the DNS records, then Check DNS'); }; },
    save:async()=>{ const p=fv('hmP'); const v=Object.assign({},OF.settings.mail||{},{provider:p,from_name:fv('hmN'),from_email:fv('hmF'),reply_to:fv('hmR'),domain:fv('hmD')||((OF.settings.mail||{}).domain||''),mailbox:fv('hmBox')||null,m365_tenant:fv('hmT')||null,m365_client:fv('hmC')||null});
      if(p==='m365'&&!v.mailbox){ toast('Which mailbox sends?'); return false; }
      try{ await saveSetting('mail',v); }catch(e){ toast(e.message); return false; }
      if(p==='m365'&&($('hmS').value.trim()||k)){ const r2=await cmFn('integrations',{tenant:null,org:'club',action:$('hmS').value.trim()?'set':'test',provider:'m365',data:{secret:$('hmS').value.trim(),tenant_id:v.m365_tenant,client_id:v.m365_client,mailbox:v.mailbox}}); if(r2.error){ toast(r2.error); return false; } toast(r2.connected?'Saved — Microsoft 365 connected':'Saved — Microsoft 365 did not sign in: '+(r2.message||'')); }
      else toast('Saved');
      PS.cm.house=null; vCommsAdmin(m); }}); };
  const b=id=>$(id);
  if(b('cmMailChk')) b('cmMailChk').onclick=async()=>{ const {data,error}=await sb.functions.invoke('mail',{body:{action:'house_status',verify:true}}); const out=error?{error:await fnErrMsg(error)}:data; if(!out||out.error){ toast((out&&out.error)||'failed'); return; } OF.settings.mail=out.house; toast(out.house.domain_status==='verified'?'Domain verified':'Not verified yet'); vCommsAdmin(m); };
  if(b('cmBuy')) b('cmBuy').onclick=async()=>{ if(!confirm('Buy Flagstick’s house toll-free number on the Twilio account?')) return; const {data,error}=await sb.functions.invoke('sms',{body:{action:'buy',tenant:null}}); const out=error?{error:await fnErrMsg(error)}:data; if(!out||out.error){ toast((out&&out.error)||'failed'); return; } toast('Bought '+pretty(out.number.number)); PS.cm.house=null; vCommsAdmin(m); };
  if(b('cmTfv')) b('cmTfv').onclick=()=>tfvDrawer({tenant:null,house:true,resubmit:!!(n&&n.status==='rejected'),business:(OF.settings.company||{}).name||'Flagstick LLC',company:OF.settings.company||{},short:'Flagstick',website:'https://'+BASE_DOMAIN,fn:async body=>{ const {data,error}=await sb.functions.invoke('sms',{body}); return error?{error:await fnErrMsg(error)}:(data||{error:'no reply'}); },after:()=>{ PS.cm.house=null; vCommsAdmin(m); }});
  if(b('cmOpen')) b('cmOpen').onclick=()=>{ const cur=new Set((n&&n.open_to)||[]), T=(PS.tenants||[]).filter(t=>t.status!=='inactive').slice().sort((a,c)=>a.name.localeCompare(c.name));
    openDrawer({kicker:'House number',title:'Clubs that write their own texts',saveLabel:'Save',
      body:`<p style="margin:0 0 12px">A club ticked here texts from Flagstick Golf’s number in its own words: its staff and its organizations’ boards write the message, answer replies, and record a consent that is on file (a membership form). Its texts open “Flagstick Golf (the organization):” and every one is logged with the login that sent it. Everyone else sends Flagstick’s fixed notices only.</p><div class="mini" id="hoL">${T.map(t=>`<label class="mr" style="grid-template-columns:22px 1fr auto;cursor:pointer"><input type="checkbox" data-ho="${esc(t.slug)}"${cur.has(t.slug)?' checked':''}><span>${esc(t.name)}</span><span class="muted" style="font-size:12.5px">${esc(t.slug)}</span></label>`).join('')}</div>`,
      save:async()=>{ const want=new Set([...$('dBody').querySelectorAll('[data-ho]:checked')].map(x=>x.dataset.ho)); const ch=T.map(t=>t.slug).filter(sl=>want.has(sl)!==cur.has(sl));
        for(const sl of ch){ const r=await cmFn('sms',{action:'house_open',club:sl,open:want.has(sl)}); if(!r||r.error){ toast((r&&r.error)||'failed'); return false; } if(typeof logEvent==='function'){ try{ logEvent(sl,'sms',want.has(sl)?'House number opened: the club writes its own texts':'House number closed: Flagstick’s notices only'); }catch(_){} } }
        toast(ch.length?'Saved':'Nothing changed'); PS.cm.house=null; vCommsAdmin(m); }}); };
  if(b('cmSmsTest')) b('cmSmsTest').onclick=()=>smsTestDrawer({tenant:null,number:n,fn:body=>cmFn('sms',body),phone:(()=>{ const me=(PS.admins||[]).find(a=>a.user_id===(ACCESS&&ACCESS.user_id)); return me&&me.phone||''; })()});
  if(b('cmTfvSt')) b('cmTfvSt').onclick=async()=>{ const {data,error}=await sb.functions.invoke('sms',{body:{action:'status',tenant:null}}); const out=error?{error:await fnErrMsg(error)}:data; if(!out||out.error){ toast((out&&out.error)||'failed'); return; } toast('Status: '+out.number.status); PS.cm.house=null; vCommsAdmin(m); };
  m.querySelectorAll('[data-key]').forEach(x=>x.onclick=()=>integKeyDrawer({provider:x.dataset.key,tenant:null,org:'club',row:cmKey(x.dataset.key),removeNote:x.dataset.key==='twilio'?'The house number cannot send or be verified without it.':x.dataset.key==='band'?'No organization can connect BAND without it.':'E-mail stops unless the RESEND_API_KEY secret is set.',fn:b=>cmFn('integrations',Object.assign({tenant:null,org:'club'},b)),after:()=>{ PS.cm.house=null; vCommsAdmin(m); }}));
  m.querySelectorAll('[data-route]').forEach(x=>x.onclick=()=>pickClientDrawer('Route this text to a club',async slug=>{ const {data,error}=await sb.functions.invoke('sms',{body:{action:'route',message_id:x.dataset.route,tenant:slug}}); const out=error?{error:await fnErrMsg(error)}:data; if(!out||out.error){ toast((out&&out.error)||'failed'); return; } toast('Routed'); PS.cm.house=null; vCommsAdmin(m); }));
}
function vActivity(m){
  const erow=e=>{ const t=e.tenant?tenantOf(e.tenant):null; return `<div class="tr" style="grid-template-columns:150px 180px minmax(0,1fr) 160px;min-height:40px"><span class="muted" style="font-size:12.5px">${fwhen(e.at)}</span><span>${t?`<a href="#" data-go-t="${esc(t.slug)}">${esc(t.name)}</a>`:'<span class="muted">Flagstick</span>'}</span><span style="font-size:13.5px">${esc(e.text)}</span><span class="muted" style="font-size:12.5px;text-align:right">${esc(e.actor||'')}</span></div>`; };
  m.innerHTML=head('Activity','Everything done from the portal, newest first.')+`<div class="card" style="overflow:hidden"><div class="t">${PS.events.length?PS.events.slice(0,200).map(erow).join(''):'<div class="tr"><span class="muted">Nothing yet.</span></div>'}</div></div>`;
  m.querySelectorAll('[data-go-t]').forEach(a=>a.onclick=e=>{ e.preventDefault(); openClient(a.dataset.goT); });
}
/* ---------- what a tenant's address shows instead of a hub ---------- */
function vNoTenant(m){
  $('nav').innerHTML=''; $('seasonBox').hidden=true; 
  m.innerHTML=head('No club at this address','')+`<div class="card pad" style="max-width:640px"><p style="margin:0 0 8px">Nothing is set up at <b>${esc(HOSTNAME||TENANT_HINT)}</b>.</p><p class="hint" style="margin:0">A club’s hub lives at <i>club</i>.${esc(BASE_DOMAIN)}. If this is your club’s address, ask Flagstick to add it under the client’s host names.</p></div>`;
}
function vSuspended(m){
  $('nav').innerHTML=''; $('seasonBox').hidden=true; 
  m.innerHTML=head(TENANT_INFO&&TENANT_INFO.name||'This club','')+`<div class="card pad" style="max-width:640px"><p style="margin:0 0 8px"><b>This hub is paused.</b></p><p class="hint" style="margin:0">Your data is safe. Please contact Flagstick to reactivate the subscription.</p></div>`;
}
function vLocked(m,kind){
  const mod=kind==='group'?'groups':'associations', name=moduleName(mod);
  m.innerHTML=head('Not included in your plan','')+`<div class="card pad" style="max-width:640px"><p style="margin:0 0 8px"><b>${esc(name)}</b> is not part of ${esc(CLUB&&CLUB.name||CLUB_META.name)}’s Flagstick subscription.</p><p class="hint" style="margin:0">Its data is kept. Contact Flagstick to add it.</p><div class="actions" style="margin-top:12px"><button class="btn" id="lkBack">Back to the club hub</button></div></div>`;
  $('lkBack').onclick=()=>chooseOrg('club');
}
/* a board login landed on a hub it may not open */
function vNotYours(m){
  $('nav').innerHTML=''; $('seasonBox').hidden=true;
  const mine=SCOPE_ORGS.map(id=>(CLUB&&CLUB.orgs||[]).find(o=>o.id===id)).filter(Boolean);
  m.innerHTML=head('Not your hub','')+`<div class="card pad" style="max-width:640px"><p style="margin:0 0 8px">Your login opens ${mine.length?mine.map(o=>'<b>'+esc(o.name)+'</b>').join(', '):'no organizations yet'}.</p>${mine.length?`<div class="actions">${mine.map(o=>`<button class="btn" data-go-org="${esc(o.id)}">Open ${esc(o.short||o.name)}</button>`).join('')}</div>`:'<p class="hint" style="margin:0">Ask the club to give your login an organization.</p>'}</div>`;
  m.querySelectorAll('[data-go-org]').forEach(b=>b.onclick=()=>chooseOrg(b.dataset.goOrg));
}
