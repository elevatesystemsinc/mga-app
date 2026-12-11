/* ============ Communications hub (notices.js) ============
   The owner, Dec 1, 2026: "a communications hub under membership… allow any board member to send out notifications, whether it be
   via text message or email to the membership. The email formatter should be a rich HTML email, just like Outlook… style and add
   images… go out using the notification template… branded… sign off using a signature of the board member that sent it out."
   Then: "send new notice… a page that has checkboxes for whether it should be email, text message, or both. If it's both, the text
   message obviously is going to have to be shorter, so it should have a separate field… build a band integration as an extra
   communications option."
   The page (rail: Membership → Communications hub, key 'notices') lists what went out and composes the next one — ONE notice, one
   audience (everyone · active members · the board · a tournament's field · picked people), the CHANNELS ticked at the top
   (`d.ch`: email / sms / band; a channel that cannot send is greyed with the reason), each with its own message:
     • E-MAIL: the subject, a rich editor (bold / italic / underline, headings, lists, links, pictures, alignment) whose HTML is cleaned
       and given inline styles (`mailBody`: e-mail clients drop stylesheets), the sender's SIGNATURE (`mySignature`: the signed-in
       e-mail → the directory person → their board seat; every line editable), the preview of the branded message (mailHTML with the
       organization's logo in the band), Send → the `mail` function's `broadcast` action in chunks, one message per recipient, through
       whatever sender Communications is set to. Goes to everyone in the audience with an address (`ntRecipients`).
     • TEXT MESSAGE: its own short box (a template, or "From the e-mail" = the subject and the first lines, cut to 150), the preview
       with the organization's name in front and the segment count; `smsFn send` to the audience's mobiles that said yes
       (`ntTextRecipients`; the rest are counted — "3 have not said yes", "2 without a mobile").
     • BAND: a plain-text post in the organization's band (comms.js `bandFn post`; empty = the subject + the e-mail's text + the
       signature), with or without a push to the band's members. Only offered once Settings → Communications has connected a BAND
       account and picked the band (`bandOn()`).
   Pictures go to the public bucket `notices` (<tenant>/<org>/<id>.jpg, downscaled to 1200 px) and ride as URLs; local mode embeds them.
   A row per notice in `notices` (notices-setup.sql + notices-channels.sql): channels, subject, the e-mail body, the text, the BAND post,
   the audience, the per-channel results, the signature, who sent it; the log shows a chip per channel and what each one did. */
const NT={rows:null,loaded:false,loading:false,draft:null,deliv:null,delivAt:0}; CACHE_RESETS.push(()=>{ NT.rows=null; NT.loaded=false; });
const ntKey=()=>'fs_notices_'+((typeof TENANT!=='undefined'&&TENANT)||'local')+'_'+ORG_ID;
async function ntLoad(force){ if(NT.loading) return PENDING; if(NT.loaded&&!force) return NT.rows; NT.loaded=true; NT.loading=true;
  try{ if(!acctCloud()){ try{ NT.rows=JSON.parse(localStorage.getItem(ntKey())||'[]'); }catch(_){ NT.rows=[]; } return NT.rows; }
    const r=await tq(sb.from('notices').select('*').eq('org',ORG_ID).order('created_at',{ascending:false}).limit(200)); NT.rows=r.error?[]:(r.data||[]); return NT.rows; } finally{ NT.loading=false; } }
async function ntSaveRow(row){ row=Object.assign({id:uid(),org:ORG_ID,created_at:new Date().toISOString()},row);
  if(!acctCloud()){ NT.rows=[row].concat(NT.rows||[]); try{ localStorage.setItem(ntKey(),JSON.stringify(NT.rows.slice(0,200))); }catch(_){} return row; }
  const {data,error}=await sb.from('notices').insert(trow(row)).select('*'); if(error){ toast('The notice went out but could not be logged: '+error.message); return row; } NT.rows=[data&&data[0]||row].concat(NT.rows||[]); return data&&data[0]||row; }
/* ---------- delivery tracking (notice-tracking.sql): a row per recipient — sent · failed · delivered · bounced · complained, opens ---------- */
const ntDelivOn=()=>typeof acctCloud==='function'&&acctCloud();
async function ntDelivLoad(force){ if(!ntDelivOn()){ NT.deliv=NT.deliv||{}; return NT.deliv; } if(NT.deliv&&!force&&Date.now()-NT.delivAt<15000) return NT.deliv;
  const r=await selectAll(tq(sb.from('notice_recipients').select('notice_id,status,opens')).eq('org',ORG_ID)); const D={}; (r.error?[]:(r.data||[])).forEach(x=>{ const d=D[x.notice_id]||(D[x.notice_id]={n:0,sent:0,failed:0,delivered:0,bounced:0,complained:0,opened:0}); d.n++; d[x.status]=(d[x.status]||0)+1; if(x.opens>0) d.opened++; }); NT.deliv=D; NT.delivAt=Date.now(); return D; }
const ntDeliv=x=>(NT.deliv||{})[x.id]||null;
/* the words for one notice: what the mailer took, what came back */
function ntDelivText(d,R){ if(!d||!d.n) return R&&R.email?`<b>${R.email.sent||0}</b> e-mailed${R.email.failed?` · <span class="neg">${R.email.failed} failed</span>`:''}`:'';
  const ok=d.n-d.failed, bad=d.bounced+d.complained; const parts=[`<b>${ok}</b> e-mailed`]; if(d.delivered) parts.push(`<b>${d.delivered}</b> delivered`); if(bad) parts.push(`<span class="neg">${bad} bounced</span>`); if(d.failed) parts.push(`<span class="neg">${d.failed} refused</span>`); if(d.opened) parts.push(`<b>${d.opened}</b> opened`); return parts.join(' · '); }
async function ntDelivRows(x){ if(!ntDelivOn()) return []; const r=await selectAll(tq(sb.from('notice_recipients').select('*')).eq('notice_id',x.id).order('email')); return r.error?[]:(r.data||[]); }
/* ---------- who is sending: the signed-in login → the directory → the board seat ---------- */
function mySignature(){ const email=(typeof whoAmI==='function'?whoAmI():'')||''; const p=persons().find(x=>String(x.email||'').toLowerCase()===email.toLowerCase())||null;
  const seats=(db.board||[]).filter(b=>p&&b.memberId===p.id).map(b=>b.role).filter(Boolean);
  const g=(typeof ACCESS!=='undefined'&&ACCESS&&(ACCESS.grants||[]).find(x=>x.tenant===TENANT))||null;
  return {name:p?memberName(p):(g&&g.name)||'',title:seats.join(', ')||(iAmStaffHere()?'Staff':''),org:db.name,phone:p&&p.phone?smsPretty(p.phone):'',email};
}
const iAmStaffHere=()=>typeof iAmStaff==='function'&&iAmStaff();
/* ---------- the audiences: people first, then what each channel can reach (an e-mail address; a mobile that said yes to texts) ---------- */
const ntMailOK=m=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(m.email||'').trim());
function ntAudiences(){ const all=members().filter(m=>m.status!=='Inactive');
  const board=(db.board||[]).map(b=>memberById(b.memberId)).filter(Boolean).filter((m,i,a)=>a.findIndex(x=>x.id===m.id)===i);
  const T=(db.tournaments||[]).slice().sort((a,b)=>(b.startDate||'').localeCompare(a.startDate||''));
  return {all,active:all.filter(m=>m.status==='Active'),board,tournaments:T,people:all,withMail:all.filter(ntMailOK)};
}
/* the people an audience names (members, whatever they can be reached by) */
function ntPeople(kind,opt){ const A=ntAudiences();
  if(kind==='all') return A.all; if(kind==='active') return A.active; if(kind==='board') return A.board;
  if(kind==='field'){ const t=A.tournaments.find(x=>x.id===opt.tid); const ids=new Set(((t&&t.field)||[]).map(f=>f.memberId).filter(Boolean)); return A.all.filter(m=>ids.has(m.id)); }
  if(kind==='pick') return (opt.picked||[]).map(p=>memberById(p.id)||p).filter(Boolean); return [];
}
/* by e-mail: everyone in the audience with an address */
function ntRecipients(kind,opt){ return ntPeople(kind,opt).filter(ntMailOK).map(m=>({id:m.id,email:String(m.email).trim(),name:memberName(m)})); }
/* by text: those with a mobile who said yes (the rest are counted so the sender knows) */
function ntTextRecipients(kind,opt){ const people=ntPeople(kind,opt); if(typeof smsE164!=='function') return {to:[],noPhone:people.length,noConsent:0};
  const to=[], out={to,noPhone:0,noConsent:0}; people.forEach(m=>{ const ph=smsE164(m.phone); if(!ph){ out.noPhone++; return; } if(smsConsentOf(ph)!=='in'){ out.noConsent++; return; } to.push({person_id:m.id,phone:ph,name:memberName(m)}); }); return out; }
const ntAudienceLabel=(kind,opt)=>({all:'Everyone',active:'Active members',board:'The board',field:'The field of '+(((db.tournaments||[]).find(x=>x.id===opt.tid)||{}).name||'a tournament'),pick:(opt.picked||[]).length+' picked'})[kind]||kind;
/* a pasted HTML document → what belongs in the message: the body's inside, without scripts, styles and head */
function ntBodyOnly(html){ const h=String(html||''); const m=h.match(/<body[^>]*>([\s\S]*?)<\/body>/i); const inner=m?m[1]:h.replace(/<!doctype[^>]*>/i,'').replace(/<\/?(html|head)[^>]*>/gi,'').replace(/<title[\s\S]*?<\/title>/gi,'').replace(/<meta[^>]*>/gi,''); return inner.replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<style[\s\S]*?<\/style>/gi,'').trim(); }
/* ---------- the e-mail body: the editor's HTML cleaned and given inline styles (clients strip <style>) ---------- */
const NT_STYLE={p:'margin:0 0 12px;font:15px/1.55 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#14222B',h2:'margin:18px 0 8px;font:700 21px Georgia,serif;color:#0F2A38',h3:'margin:16px 0 6px;font:700 17px Georgia,serif;color:#0F2A38',ul:'margin:0 0 12px;padding-left:22px',ol:'margin:0 0 12px;padding-left:22px',li:'margin:0 0 4px;font:15px/1.55 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#14222B',a:'color:#0F2A38;text-decoration:underline',img:'max-width:100%;height:auto;border-radius:8px;display:block;margin:6px 0 12px',blockquote:'margin:0 0 12px;padding:8px 14px;border-left:3px solid #C7A13A;color:#3C4A52;font:15px/1.55 -apple-system,Segoe UI,Helvetica,Arial,sans-serif',hr:'border:none;border-top:1px solid #E3DCC9;margin:16px 0',div:'font:15px/1.55 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#14222B',table:'border-collapse:collapse',td:'padding:4px 8px;font:14px -apple-system,Segoe UI,Helvetica,Arial,sans-serif'};
function mailBody(html){ const doc=new DOMParser().parseFromString('<div id="r">'+(html||'')+'</div>','text/html'); const root=doc.getElementById('r');
  root.querySelectorAll('script,style,iframe,object,embed,form,input,button,meta,link').forEach(x=>x.remove());
  root.querySelectorAll('*').forEach(el=>{ [...el.attributes].forEach(a=>{ const n=a.name.toLowerCase(); if(n.startsWith('on')||n==='class'||n==='id'||(n==='href'&&/^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name); });
    const t=el.tagName.toLowerCase(); const keepAlign=/text-align:\s*(center|right)/.exec(el.getAttribute('style')||''); const base=NT_STYLE[t]; if(base) el.setAttribute('style',base+(keepAlign?';text-align:'+keepAlign[1]:'')); else if(t!=='b'&&t!=='strong'&&t!=='i'&&t!=='em'&&t!=='u'&&t!=='br'&&t!=='span') el.removeAttribute('style');
    if(t==='a'){ el.setAttribute('target','_blank'); el.setAttribute('rel','noopener'); } if(t==='img'&&!el.getAttribute('alt')) el.setAttribute('alt',''); });
  return root.innerHTML; }
const mailText=html=>{ const d=document.createElement('div'); d.innerHTML=(html||'').replace(/<\/(p|div|h[1-6]|li|br)>/gi,'\n').replace(/<br\s*\/?>/gi,'\n'); return d.textContent.replace(/\n{3,}/g,'\n\n').trim(); };
function signatureHTML(s){ if(!s||!(s.name||s.title)) return ''; const line=[s.title,s.org].filter(Boolean).join(', '), c=[s.phone,s.email].filter(Boolean).join(' · ');
  return `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px 0 4px;border-top:1px solid #E3DCC9;padding-top:12px;width:100%"><tr><td style="padding-top:12px"><div style="font:700 15px Georgia,serif;color:#0F2A38">${esc(s.name||'')}</div>${line?`<div style="font:13px -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#3C4A52;margin-top:2px">${esc(line)}</div>`:''}${c?`<div style="font:12.5px -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#56626A;margin-top:2px">${esc(c)}</div>`:''}</td></tr></table>`; }
const signatureText=s=>s&&(s.name||s.title)?'\n\n— '+[s.name,[s.title,s.org].filter(Boolean).join(', '),[s.phone,s.email].filter(Boolean).join(' · ')].filter(Boolean).join('\n'):'';
/* a picture into the e-mail: downscaled, uploaded to the public bucket (local mode: embedded) */
function ntImageFromFile(file){ return new Promise((res,rej)=>{ if(file.size>12e6) return rej(new Error('That picture is over 12 MB')); const url=URL.createObjectURL(file), img=new Image();
  img.onload=()=>{ const k=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight)); const w=Math.max(1,Math.round(img.naturalWidth*k)), h=Math.max(1,Math.round(img.naturalHeight*k)); const c=document.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,w,h); g.drawImage(img,0,0,w,h); URL.revokeObjectURL(url);
    c.toBlob(b=>b?res({blob:b,w,h,dataUrl:c.toDataURL('image/jpeg',.86)}):rej(new Error('Couldn’t read that picture')),'image/jpeg',.86); };
  img.onerror=()=>{ URL.revokeObjectURL(url); rej(new Error('Couldn’t read that picture')); }; img.src=url; }); }
async function ntUploadImage(file){ const im=await ntImageFromFile(file); if(!acctCloud()||!sb.storage) return im.dataUrl;
  const path=`${TENANT||'local'}/${ORG_ID}/${uid()}.jpg`; const up=await sb.storage.from('notices').upload(path,im.blob,{contentType:'image/jpeg',upsert:false}); if(up.error) throw new Error(up.error.message);
  const pub=sb.storage.from('notices').getPublicUrl?sb.storage.from('notices').getPublicUrl(path):null; const u=pub&&pub.data&&pub.data.publicUrl; if(u) return u;
  const s=await sb.storage.from('notices').createSignedUrl(path,60*60*24*365*5); return (s&&s.data&&s.data.signedUrl)||im.dataUrl; }
/* ---------- the page ---------- */
const NT_CH={email:'E-mail',sms:'Text',band:'BAND'};
const ntChannels=x=>Array.isArray(x.channels)&&x.channels.length?x.channels:String(x.kind||'email').split('+');
const ntChips=x=>ntChannels(x).map(c=>`<span class="chip ${c==='email'?'navy':c==='band'?'gold':''}">${NT_CH[c]||c}</span>`).join(' ');
function ntNewDraft(seed){ const A=ntAudiences(); return Object.assign({smsT:typeof houseNewPick==='function'?houseNewPick():null,ch:{email:true,sms:false,band:false},subject:'',html:'',src:false,sms:'',band:'',push:true,aud:'all',tid:(A.tournaments[0]||{}).id||'',picked:[],sig:mySignature(),withSig:true},seed||{}); }
function vNotices(m){
  if(KEYMODE){ go('dash'); return; }
  if(!NT.loaded){ ntLoad().then(()=>render()); } if(!BAND.loaded){ bandLoad().then(()=>render()); } if(!NT.deliv&&ntDelivOn()){ ntDelivLoad().then(()=>render()); } if(typeof SMS!=='undefined'&&!SMS.loaded){ smsLoad().then(()=>render()); }
  if(NT.draft) return ntComposer(m);
  const rows=NT.rows||[], A=ntAudiences(), {n:num}=typeof smsNumberInUse==='function'?smsNumberInUse():{n:null};
  const sum=x=>{ const R=x.results||{}; const parts=[]; const d=ntDeliv(x); if(d&&d.n) parts.push(ntDelivText(d,R)); else if(R.email||ntChannels(x).includes('email')&&!x.results) parts.push(`<b>${(R.email||x).sent||0}</b> e-mailed${(R.email||x).failed?` · <span class="neg">${(R.email||x).failed} failed</span>`:''}`); if(R.sms) parts.push(`<b>${R.sms.sent||0}</b> texted${R.sms.skipped?` · ${R.sms.skipped} skipped`:''}${R.sms.failed?` · <span class="neg">${R.sms.failed} failed</span>`:''}`); if(R.band) parts.push(R.band.post_key?`posted to <b>${esc(R.band.band_name||'BAND')}</b>`:`<span class="neg">BAND failed</span>`); return parts.join('<br>')||`<b>${x.sent||0}</b> sent`; };
  const row=x=>`<div class="tr click" data-nt="${esc(x.id)}" style="grid-template-columns:120px minmax(0,2fr) minmax(0,1.2fr) minmax(0,1fr) minmax(0,1fr)"><span>${ntChips(x)}</span><div class="cell2"><b>${esc(x.subject||(x.sms_text||x.text||'').slice(0,60)||'(no subject)')}</b><small>${esc(mailText(x.html||x.text||x.sms_text||'').slice(0,90))}</small></div><span style="font-size:13px">${esc((x.audience&&x.audience.label)||'')}</span><span style="font-size:13px">${sum(x)}</span><div class="cell2"><small>${esc(x.sent_name||x.sent_by||'')}</small><small>${fwhen(x.created_at)}</small></div></div>`;
  m.innerHTML=head('Communications hub',`Notices to the membership of ${esc(db.name)} — by e-mail in the organization’s look, by text from its number${bandOn()?', on its band':''}.`,btn('Send new notice','ntNew','pri',I.plus))+
    `<div class="grid g4" style="margin-bottom:16px">${kpi('Reachable by e-mail',String(A.withMail.length),'members with an address')}${kpi('Texts',num?smsPretty(num.number):'—',num?'the number in use':'no verified number yet')}${kpi('BAND',bandOn()?esc(BAND.st.band_name):'—',bandOn()?'the band notices post to':BAND.st&&BAND.st.connected?'no band picked yet':'not connected (Settings → Communications)')}${kpi('Sent',String(rows.length),'notices on record')}</div>
    <div class="card" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">Sent</h2><span class="muted">Every notice, newest first — tap one to read it again or send it again</span></div></div>
      <div class="t fit">${rows.length?rows.map(row).join(''):'<div class="tr"><span class="muted">Nothing sent yet. Send new notice opens the composer: tick e-mail, text message or BAND — or all three — and write each one.</span></div>'}</div></div>`;
  $('ntNew').onclick=()=>{ NT.draft=ntNewDraft(); render(); };
  m.querySelectorAll('[data-nt]').forEach(x=>x.onclick=()=>ntView(rows.find(y=>y.id===x.dataset.nt)));
}
/* a sent notice, read again; Send again opens the composer with everything it carried */
function ntView(x){ if(!x) return; const ch=ntChannels(x), R=x.results||{};
  const errs=[].concat((R.email&&R.email.errors)||x.errors||[]).slice(0,20);
  openDrawer({kicker:ch.map(c=>NT_CH[c]||c).join(' · '),title:x.subject||'(no subject)',wide:true,saveLabel:'Send again',
    body:`<p class="hint" style="margin:0 0 10px">${esc((x.audience&&x.audience.label)||'')} · by ${esc(x.sent_name||x.sent_by||'')} · ${fwhen(x.created_at)}</p>
      ${ch.includes('email')||x.html?`<p class="lbl" style="margin:0 0 6px">E-mail${R.email?` · ${R.email.sent||0} sent${R.email.failed?' · '+R.email.failed+' failed':''}`:''}</p><iframe style="width:100%;height:46vh;border:1px solid var(--line);border-radius:10px;background:#F4F0E6" srcdoc="${esc(mailHTML({title:x.subject,html:x.html,signature:x.signature}))}"></iframe>`:''}
      ${ch.includes('sms')||x.sms_text?`<p class="lbl" style="margin:12px 0 6px">Text message${R.sms?` · ${R.sms.sent||0} sent${R.sms.skipped?' · '+R.sms.skipped+' skipped (no consent)':''}${R.sms.failed?' · '+R.sms.failed+' failed':''}`:''}</p><div class="card pad" style="background:var(--ivory);white-space:pre-wrap">${esc(x.sms_text||x.text||'')}</div>`:''}
      ${ch.includes('band')||x.band_text?`<p class="lbl" style="margin:12px 0 6px">BAND${R.band?(R.band.post_key?` · posted to ${esc(R.band.band_name||'')}`:` · <span class="neg">${esc(R.band.error||'failed')}</span>`):''}</p><div class="card pad" style="background:var(--ivory);white-space:pre-wrap">${esc(x.band_text||'')}</div>`:''}
      ${errs.length?`<p class="hint neg">Failed: ${errs.map(e=>esc((e.to||'')+' — '+(e.error||''))).join('; ')}</p>`:''}
      ${ch.includes('email')&&ntDelivOn()?`<div class="card pad" style="margin-top:14px" id="ntDv"><div class="cardhead" style="padding:0 0 8px"><div><h2 class="h2" style="font-size:17px">Delivery</h2><span class="muted" id="ntDvSum">Loading…</span></div><div class="actions"><button class="btn sm" id="ntDvBounce">Check for bounces</button></div></div><div id="ntDvList" class="mini" style="max-height:34vh;overflow:auto"></div><p class="hint" style="margin-top:8px">E-mailed = handed to the mailer. Bounced = the mailer or the receiving server sent it back (Microsoft 365 reports these to the sending mailbox; Check for bounces reads them). Delivered is confirmed only on Resend. Opened counts the pictures loaded — mail apps that block images never show here, so it is a floor.</p></div>`:''}`,
    wire:r=>{ if(!ch.includes('email')||!ntDelivOn()) return; const paint=async()=>{ const rows=await ntDelivRows(x); const d={n:rows.length,failed:0,delivered:0,bounced:0,complained:0,opened:0}; rows.forEach(y=>{ d[y.status]=(d[y.status]||0)+1; if(y.opens>0) d.opened++; });
        const S=r.querySelector('#ntDvSum'), L=r.querySelector('#ntDvList'); if(!S) return; S.innerHTML=rows.length?ntDelivText(d,x.results):'No per-recipient record for this one (sent before tracking was on).';
        const word={sent:['Sent',''],delivered:['Delivered','ok'],bounced:['Bounced','warn'],failed:['Refused','warn'],complained:['Marked as spam','warn']};
        L.innerHTML=rows.map(y=>{ const w=word[y.status]||[y.status,'']; const who=persons().find(p=>String(p.email||'').toLowerCase()===y.email)||null; return `<div class="mr" style="grid-template-columns:minmax(0,1.4fr) minmax(0,1.6fr) auto auto"><span>${esc(who?memberName(who):'')}</span><span class="muted" style="overflow:hidden;text-overflow:ellipsis">${esc(y.email)}</span><span class="muted" style="font-size:12px">${y.opens>0?'opened'+(y.opens>1?' ×'+y.opens:''):''}</span><span><span class="chip ${w[1]}" title="${esc(y.error||'')}">${w[0]}</span></span></div>`; }).join('');
        if(NT.deliv){ NT.deliv[x.id]=d; } };
      paint(); const bb=r.querySelector('#ntDvBounce'); if(bb) bb.onclick=async()=>{ bb.disabled=true; bb.textContent='Checking…'; const out=await fnCall('mail',{tenant:TENANT,org:ORG_ID,action:'bounces',notice_id:x.id}); bb.disabled=false; bb.textContent='Check for bounces'; if(out.error){ toast(out.error); return; } toast(out.note?out.note:`${out.bounced} new bounce${out.bounced===1?'':'s'} · ${out.checked} report${out.checked===1?'':'s'} in the mailbox`); await paint(); NT.delivAt=0; }; },
    save:()=>{ NT.draft=ntNewDraft({ch:{email:ch.includes('email'),sms:ch.includes('sms'),band:ch.includes('band')},smsT:R.sms&&R.sms.pick&&typeof houseNewPick==='function'?houseNewPick(R.sms.pick):null,subject:x.subject||'',html:x.html||'',sms:x.sms_text||(ch.includes('sms')?x.text:'')||'',band:x.band_text||'',withSig:!!x.signature}); render(); }}); }
/* ---------- the composer: one column, three cards — who and how, the e-mail, then a box per extra channel; the draft survives every render (NT.draft) ---------- */
function ntComposer(m){ const d=NT.draft, A=ntAudiences(); const opt=()=>({tid:d.tid,picked:d.picked});
  const {n:num}=typeof smsNumberInUse==='function'?smsNumberInUse():{n:null}, house=typeof smsHouseLocked==='function'&&smsHouseLocked(), prefix=typeof smsPrefix==='function'?smsPrefix():(db.short||db.name)+': ', canBand=bandOn(); if(house&&!d.smsT) d.smsT=houseNewPick();
  const tb=(cmd,label,title,arg)=>`<button type="button" class="btn sm" data-cmd="${cmd}"${arg?` data-arg="${esc(arg)}"`:''} title="${esc(title)}">${label}</button>`;
  const chk=(k,label,sub,on,dis)=>`<label class="chbox${on?' on':''}${dis?' dis':''}"><input type="checkbox" id="ntCh_${k}"${on?' checked':''}${dis?' disabled':''}><span><b>${label}</b><small>${sub}</small></span></label>`;
  const sigLine=()=>{ const s=d.sig||{}; const who=[s.name,s.title].filter(Boolean).join(', '); return (d.withSig?(who?`Signed <b>${esc(who)}</b>${s.org?', '+esc(s.org):''}`:'<span class="neg">Your name is not on the directory</span> — add it to the signature'):'No signature on this one')+(s.replyTo?` · replies go to <b>${esc(s.replyTo)}</b>`:''); };
  m.innerHTML=head('New notice',`From ${esc(db.name)} — pick who gets it and how, then write it.`,btn('Back','ntBack','')+btn('Preview','ntPrev','')+btn('Send to me','ntMe','')+btn('Send','ntSend','pri'))+
    `<div class="ntc">
      <div class="card" style="padding:18px 22px">
        <div class="frow2 ntrow"><div><span class="lbl">To</span>${field('','ntAud',d.aud,{type:'select',options:[['all','Everyone ('+A.all.length+')'],['active','Active members ('+A.active.length+')'],['board','The board ('+A.board.length+')'],['field','A tournament’s field'],['pick','Pick people']]})}
            <div id="ntFieldBox"${d.aud==='field'?'':' hidden'}>${field('Tournament','ntTid',d.tid,{type:'select',options:A.tournaments.map(t=>[t.id,t.name+(t.season?' ('+t.season+')':'')])})}</div>
            <div id="ntPickBox"${d.aud==='pick'?'':' hidden'}><input class="inp" id="ntQ" placeholder="Type a name" autocomplete="off"><div class="mini" style="max-height:200px;overflow:auto;margin-top:6px" id="ntL"></div><div class="chips" id="ntChosen" style="margin-top:6px"></div></div></div>
          <div><span class="lbl">Send it by</span><div class="chrow" id="ntChs">${chk('email','E-mail','the branded template',d.ch.email)}${chk('sms','Text message',num?'from '+esc(smsPretty(num.number)):'no number yet',d.ch.sms&&!!num,!num)}${chk('band','BAND',canBand?'a post in '+esc(BAND.st.band_name):'not connected',d.ch.band&&canBand,!canBand)}</div></div></div>
        <p class="hint" id="ntCount" style="margin:10px 0 0"></p>
      </div>
      <div class="card" id="ntMailBox" style="padding:18px 22px"${d.ch.email?'':' hidden'}>
        ${field('Subject','ntSub',d.subject,{ph:'Member-Member pairings are posted'})}
        <div class="fld" style="margin-bottom:0"><span class="lbl">E-mail</span>
          <div class="edtb" id="ntTb">${tb('bold','<b>B</b>','Bold')}${tb('italic','<i>I</i>','Italic')}${tb('underline','<u>U</u>','Underline')}<span class="sep"></span>${tb('formatBlock','Heading','A heading','h2')}${tb('formatBlock','Text','Back to normal text','p')}${tb('insertUnorderedList','• List','A bulleted list')}<span class="sep"></span>${tb('link','Link','Insert a link')}<label class="btn sm" style="cursor:pointer" title="Insert a picture">Picture<input type="file" id="ntImg" accept="image/*" hidden></label><span class="sep"></span>${tb('undo','Undo','Undo')}<button type="button" class="btn sm${d.src?' on':''}" id="ntHtmlT" title="Edit the message as HTML — paste an HTML e-mail in" style="margin-left:auto">${d.src?'Back to the editor':'HTML'}</button></div>
          <div class="ed" id="ntEd" contenteditable="true" spellcheck="true"${d.src?' hidden':''}>${d.html||''}</div>
          <textarea class="inp ntsrc" id="ntSrc" spellcheck="false" placeholder="Paste or type the HTML of the message here"${d.src?'':' hidden'}>${d.src?esc(d.html||''):''}</textarea>
          ${d.src?'<p class="hint">Paste a whole HTML e-mail or just the body. Scripts and styling blocks are cleaned out when it is sent; what stays gets the template’s inline styles.</p>':''}</div>
        <div class="ntsig"><label class="check" style="margin:0"><input type="checkbox" id="ntWithSig"${d.withSig?' checked':''}>Sign off</label><span id="ntSigLine">${sigLine()}</span><button type="button" class="btn sm" id="ntSigEdit">${d.sig&&d.sig.name?'Change':'Add my name'}</button></div>
      </div>
      <div class="card" id="ntSmsBox" style="padding:18px 22px"${d.ch.sms?'':' hidden'}>
        <div class="cardhead" style="padding:0 0 10px"><div><h2 class="h2">Text message</h2><span class="muted">${house?'One of Flagstick’s notices, from Flagstick’s number.':'Short — a text, not the e-mail. The organization’s name goes in front.'}</span></div><div class="actions"${house?' hidden style="display:none"':''}><select class="inp" id="ntSmsTpl" title="Template" style="width:auto"><option value="">Template…</option>${(typeof smsTemplates==='function'?smsTemplates():[]).map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select>${btn('From the e-mail','ntSmsFromMail','')}</div></div>
        ${house?`<div style="display:grid;gap:10px;margin-bottom:10px">${housePickHTML('ntH',d.smsT)}</div>`:''}<textarea class="inp" id="ntSms" rows="3" placeholder="Pairings for Saturday are posted — see the hub"${house?' hidden':''}>${esc(d.sms)}</textarea>
        <div class="smsprev"><div id="ntSmsPrev"></div><p class="hint" id="ntSmsCount" style="margin:6px 0 0"></p></div>
      </div>
      <div class="card" id="ntBandBox" style="padding:18px 22px"${d.ch.band?'':' hidden'}>
        <div class="cardhead" style="padding:0 0 10px"><div><h2 class="h2">BAND post${canBand?' <span class="muted" style="font-weight:400;font-size:14px">· '+esc(BAND.st.band_name)+'</span>':''}</h2><span class="muted">Plain text. Leave it empty to post the subject and the e-mail’s text.</span></div><div class="actions">${btn('From the e-mail','ntBandFromMail','')}</div></div>
        <textarea class="inp" id="ntBand" rows="5" placeholder="Leave it empty to post the subject and the e-mail’s text">${esc(d.band)}</textarea>
        <label class="check" style="margin:8px 0 0"><input type="checkbox" id="ntPush"${d.push?' checked':''}>Send a push notification to the band’s members</label>
      </div>
    </div>`;
  const ed=$('ntEd'); const save=()=>{ d.subject=fv('ntSub'); d.html=d.src?$('ntSrc').value:ed.innerHTML; d.sms=fv('ntSms'); d.band=fv('ntBand'); d.push=$('ntPush').checked; d.aud=fv('ntAud'); d.tid=fv('ntTid')||d.tid; d.withSig=$('ntWithSig').checked; ['email','sms','band'].forEach(k=>{ const c=$('ntCh_'+k); d.ch[k]=!!(c&&c.checked&&!c.disabled); }); };
  const sigOf=()=>d.withSig?Object.assign({},d.sig,{org:db.name}):null;
  const paintCount=()=>{ save(); const parts=[]; if(d.ch.email){ const n=ntRecipients(d.aud,opt()).length; parts.push(`<b>${n}</b> by e-mail`); } if(d.ch.sms){ const t=ntTextRecipients(d.aud,opt()); parts.push(`<b>${t.to.length}</b> by text${t.noConsent?` (${t.noConsent} have not said yes)`:''}${t.noPhone?` (${t.noPhone} without a mobile)`:''}`); } if(d.ch.band) parts.push(`one post in <b>${esc(BAND.st.band_name)}</b>`);
    $('ntCount').innerHTML=parts.length?parts.join(' · ')+'.':'Tick e-mail, text message or BAND.'; };
  const paintSms=()=>{ const full=prefix+fv('ntSms'); $('ntSmsPrev').textContent=full.trim()===prefix.trim()?prefix+'…':full; const n=full.length; $('ntSmsCount').textContent=`${n} characters · ${Math.max(1,Math.ceil(n/(n>160?153:160)))} text${n>160?' segments':''}`; };
  const paintCh=()=>{ save(); $('ntMailBox').hidden=!d.ch.email; $('ntSmsBox').hidden=!d.ch.sms; $('ntBandBox').hidden=!d.ch.band; m.querySelectorAll('#ntChs .chbox').forEach(l=>l.classList.toggle('on',l.querySelector('input').checked)); paintCount(); };
  ['ntSub','ntBand'].forEach(id=>{ const el=$(id); if(el) el.oninput=save; }); ed.oninput=save; $('ntSms').oninput=()=>{ save(); paintSms(); }; $('ntPush').onchange=save;
  m.querySelectorAll('#ntChs input').forEach(c=>c.onchange=paintCh);
  // HTML on / off: the same message, as source or in the editor (the owner, Dec 1: "toggle HTML on and off in the email entry to drop HTML emails in")
  $('ntSrc').oninput=save; $('ntHtmlT').onclick=()=>{ save(); if(d.src){ d.html=ntBodyOnly(d.html); } d.src=!d.src; render(); };
  m.querySelectorAll('#ntTb [data-cmd]').forEach(b=>{ b.disabled=!!d.src; }); const pic=m.querySelector('#ntTb label.btn'); if(pic) pic.style.opacity=d.src?'.4':'';
  $('ntAud').onchange=()=>{ save(); $('ntFieldBox').hidden=d.aud!=='field'; $('ntPickBox').hidden=d.aud!=='pick'; paintCount(); }; $('ntTid').onchange=paintCount;
  $('ntWithSig').onchange=()=>{ save(); $('ntSigLine').innerHTML=sigLine(); };
  $('ntSigEdit').onclick=()=>ntSignatureDrawer(d,()=>{ $('ntSigLine').innerHTML=sigLine(); $('ntSigEdit').textContent=d.sig.name?'Change':'Add my name'; });
  const L=$('ntL'), Q=$('ntQ'), CH=$('ntChosen'); const paintChosen=()=>{ CH.innerHTML=d.picked.map(p=>`<span class="chip">${esc(memberName(p))} <button class="ib" data-rm="${esc(p.id)}" style="width:18px;height:18px">×</button></span>`).join(''); CH.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{ d.picked=d.picked.filter(p=>p.id!==b.dataset.rm); paintChosen(); paintCount(); }); };
  Q.oninput=()=>{ const q=Q.value.trim().toLowerCase(); L.innerHTML=q?A.people.filter(p=>memberName(p).toLowerCase().includes(q)&&!d.picked.some(x=>x.id===p.id)).slice(0,8).map(p=>`<div class="mr" style="grid-template-columns:1fr auto;cursor:pointer" data-add="${esc(p.id)}"><span>${esc(memberName(p))}</span><span class="muted" style="font-size:12px">${esc(p.email||(p.phone?smsPretty(p.phone):'no e-mail or mobile'))}</span></div>`).join('')||'<div class="mr muted">No one by that name</div>':''; L.querySelectorAll('[data-add]').forEach(x=>x.onclick=()=>{ const p=A.people.find(y=>y.id===x.dataset.add); if(p) d.picked.push(p); Q.value=''; L.innerHTML=''; paintChosen(); paintCount(); }); };
  paintChosen(); paintCount(); paintSms();
  if(house) houseWire(m,'ntH',d.smsT,()=>{ $('ntSms').value=housePreview(d.smsT); save(); paintSms(); });
  // the toolbar: execCommand is what every browser still runs contenteditable on
  $('ntTb').querySelectorAll('[data-cmd]').forEach(b=>b.onmousedown=e=>{ e.preventDefault(); const c=b.dataset.cmd; ed.focus();
    if(c==='link'){ const u=prompt('Link address','https://'); if(u&&u!=='https://') document.execCommand('createLink',false,u); }
    else if(c==='formatBlock') document.execCommand('formatBlock',false,'<'+b.dataset.arg+'>');
    else document.execCommand(c,false,null); save(); });
  $('ntImg').onchange=async()=>{ const f=$('ntImg').files[0]; if(!f) return; try{ const url=await ntUploadImage(f); ed.focus(); document.execCommand('insertHTML',false,`<img src="${esc(url)}" alt="" style="max-width:100%;height:auto"><p><br></p>`); save(); }catch(e){ toast(e.message||'Couldn’t add that picture'); } $('ntImg').value=''; };
  ed.addEventListener('paste',e=>{ const t=e.clipboardData&&e.clipboardData.getData('text/html'); if(t){ e.preventDefault(); document.execCommand('insertHTML',false,mailBody(t)); save(); } });
  // the short channels can start from the e-mail: the subject, then the first lines of the text
  const mailAsText=()=>{ save(); const body=mailText(mailBody(d.html)); return [d.subject.trim(),body].filter(Boolean).join('\n\n'); };
  $('ntSmsFromMail').onclick=()=>{ const t=mailAsText().replace(/\s+/g,' ').trim(); $('ntSms').value=t.length>150?t.slice(0,147).replace(/\s+\S*$/,'')+'…':t; save(); paintSms(); };
  $('ntBandFromMail').onclick=()=>{ $('ntBand').value=mailAsText()+(signatureText(sigOf())||''); save(); };
  $('ntSmsTpl').onchange=()=>{ const t=(smsTemplates()||[]).find(x=>x.id===fv('ntSmsTpl')); if(t){ $('ntSms').value=t.body; save(); paintSms(); } $('ntSmsTpl').value=''; };
  $('ntBack').onclick=()=>{ save(); if((d.html&&mailText(ntBodyOnly(d.html)))||d.subject||d.sms||d.band){ if(!confirm('Leave this notice? The draft is kept until you leave the page.')) return; } NT.draft=null; render(); };
  const built=()=>{ save(); const sig=sigOf(); const body=mailBody(d.src?ntBodyOnly(d.html):d.html); const subject=d.subject.trim(); const bandText=(d.band.trim()||[subject,mailText(body)].filter(Boolean).join('\n\n')+(signatureText(sig)||'')).trim();
    return {subject,html:mailHTML({title:subject,html:body,signature:sig}),text:mailText(body)+signatureText(sig),sig,body,sms:d.sms.trim(),band:bandText,replyTo:(d.sig&&d.sig.replyTo)||''}; };
  $('ntPrev').onclick=()=>{ const b=built(); openDrawer({kicker:'Preview',title:b.subject||'(no subject)',wide:true,saveLabel:'Close',body:`${d.ch.email?`<iframe style="width:100%;height:${d.ch.sms||d.ch.band?'44vh':'66vh'};border:1px solid var(--line);border-radius:10px;background:#F4F0E6" srcdoc="${esc(b.html)}"></iframe>`:''}${d.ch.sms?`<p class="lbl" style="margin:12px 0 6px">Text message</p><div class="card pad" style="background:var(--ivory);white-space:pre-wrap">${esc(prefix+b.sms)}</div>`:''}${d.ch.band?`<p class="lbl" style="margin:12px 0 6px">BAND post in ${esc(BAND.st.band_name)}</p><div class="card pad" style="background:var(--ivory);white-space:pre-wrap">${esc(b.band)}</div>`:''}`,save:()=>{}}); };
  $('ntMe').onclick=async()=>{ const b=built(); const to=b.replyTo||whoAmI(); if(!d.ch.email){ toast('Send to me sends the e-mail — tick E-mail'); return; } if(!/@/.test(to)){ toast('No e-mail on this login'); return; } if(!b.subject){ toast('Give it a subject'); return; } const r=await sendMail(Object.assign({to,subject:b.subject,text:b.text,html:b.html},b.replyTo?{reply_to:b.replyTo}:{})); /* the test goes to whoever replies go to — the person really sending it */ toast(r.error?r.error:'Sent to '+to+' from '+(r.from||'the sender')); };
  $('ntSend').onclick=async()=>{ const b=built(); const chs=['email','sms','band'].filter(k=>d.ch[k]); if(!chs.length){ toast('Tick e-mail, text message or BAND'); return; }
    if(!b.subject&&(d.ch.email||d.ch.band)){ toast('Give it a subject'); return; } if(d.ch.email&&!mailText(b.body)){ toast('Write the e-mail'); return; } if(d.ch.sms&&house&&houseVars(d.smsT).error){ toast(houseVars(d.smsT).error); return; } if(d.ch.sms&&!b.sms){ toast('Write the text message'); return; }
    const to=d.ch.email?ntRecipients(d.aud,opt()):[], tx=d.ch.sms?ntTextRecipients(d.aud,opt()):{to:[]};
    if(d.ch.email&&!to.length){ toast('No one with an e-mail to send to'); return; } if(d.ch.sms&&!tx.to.length){ toast('No one who said yes to texts in that audience'); return; }
    const what=[d.ch.email?`e-mail ${to.length} ${to.length===1?'person':'people'}`:'',d.ch.sms?`text ${tx.to.length}`:'',d.ch.band?`post in ${BAND.st.band_name}`:''].filter(Boolean).join(', ');
    if(!confirm(`Send “${b.subject||b.sms.slice(0,40)}” — ${what}?`)) return;
    const btn=$('ntSend'); btn.disabled=true; btn.textContent='Sending…';
    const R={}; let failedAll=[]; const nid=uid();
    if(d.ch.email){ const r=await mailBroadcast(to,b,nid); R.email={sent:r.sent||0,failed:r.failed||0,errors:(r.errors||[]).slice(0,50),from:r.from||''}; if(r.error&&!r.sent) failedAll.push('e-mail: '+r.error); }
    if(d.ch.sms){ const hv=house?houseVars(d.smsT):null; const r=await smsFn(house?{action:'send',to:tx.to,template:hv.template,vars:hv.vars}:{action:'send',to:tx.to,body:b.sms}); R.sms=r.error?{sent:0,failed:tx.to.length,error:r.error}:{sent:r.sent||0,skipped:(r.skipped||0)+tx.noConsent,failed:r.failed||0}; if(house&&!r.error){ const k=d.smsT; R.sms.pick={template:k.template,event:k.event,link:k.link,date:k.date,time:k.time,month:k.month}; } if(r.error) failedAll.push('text: '+r.error); }
    if(d.ch.band){ const r=await bandFn({action:'post',content:b.band,do_push:d.push}); R.band=r.error?{error:r.error,band_name:BAND.st.band_name}:{post_key:r.post_key,band_key:r.band_key,band_name:r.band_name||BAND.st.band_name}; if(r.error) failedAll.push('BAND: '+r.error); }
    btn.disabled=false; btn.textContent='Send';
    const nothingWent=!(R.email&&R.email.sent)&&!(R.sms&&R.sms.sent)&&!(R.band&&R.band.post_key); if(nothingWent){ toast(failedAll[0]||'Nothing went out'); return; }
    const row=await ntSaveRow({id:nid,kind:chs.join('+'),channels:chs,subject:b.subject||b.sms.slice(0,80),html:d.ch.email?b.body:null,text:d.ch.email?b.text:null,sms_text:d.ch.sms?b.sms:null,band_text:d.ch.band?b.band:null,results:R,
      audience:{kind:d.aud,label:ntAudienceLabel(d.aud,opt())},to_count:Math.max(to.length,tx.to.length,d.ch.band?1:0),sent:(R.email?R.email.sent:0)+(R.sms?R.sms.sent:0)+(R.band&&R.band.post_key?1:0),failed:(R.email?R.email.failed:0)+(R.sms?R.sms.failed:0)+(R.band&&R.band.error?1:0),errors:R.email?R.email.errors:null,signature:b.sig,sent_by:whoAmI(),sent_name:(b.sig&&b.sig.name)||mySignature().name});
    NT.delivAt=0; NT.deliv=null; if(d.ch.email) mailFromRemember(d.sig);
    toast([R.email?`${R.email.sent} e-mailed${R.email.failed?' · '+R.email.failed+' failed':''}`:'',R.sms?`${R.sms.sent} texted${R.sms.skipped?' · '+R.sms.skipped+' skipped':''}`:'',R.band?(R.band.post_key?'posted to '+R.band.band_name:'BAND failed'):''].filter(Boolean).join(' · '));
    NT.draft=null; render(); if(failedAll.length||(R.email&&R.email.failed)) ntView(row); };
}
/* the signature, edited in a drawer so the page stays short: taken from the directory record and the board seat, changeable for this message */
function ntSignatureDrawer(d,after){ const s=d.sig||{};
  openDrawer({kicker:'Signature',title:'Who the e-mail is from',saveLabel:'Use this',
    body:`<p class="hint" style="margin:0 0 10px">It starts as you: your record on the directory and your seat on the Board page. Pick someone else or type them in for this message — and where replies should go.</p>${mailFromHTML(s,'ntS')}`,
    wire:r=>mailFromWire(r,'ntS'),
    save:()=>{ const F=mailFromRead('ntS'); if(F.error){ toast(F.error); return false; } d.sig=F; if(d.sig.name) d.withSig=true; const c=$('ntWithSig'); if(c) c.checked=d.withSig; after&&after(); }}); }
/* ---------- who a message is from, and where replies go (the owner, Dec 10, 2026: "choose who it's from or type who it's from… a reply as
   address that can be manually typed in… if Reese Carson uses my login to set up this tournament, he can send it as himself with his custom
   email as the reply as address") ----------
   sig = {name, title, phone, email, org, replyTo}: the signature under the message; replyTo rides to the mail function as reply_to (blank = the
   organization's usual reply address). The message still leaves from the organization's own sender. */
const mfLow=x=>String(x||'').trim().toLowerCase(), mfSame=(a,b)=>!!a&&!!b&&mfLow(a.name)===mfLow(b.name)&&mfLow(a.title)===mfLow(b.title)&&mfLow(a.replyTo)===mfLow(b.replyTo);
const mfKey=()=>'fs_mailfrom_'+((typeof TENANT!=='undefined'&&TENANT)||'local')+'_'+ORG_ID;
function mailFromRecent(){ try{ const a=JSON.parse(localStorage.getItem(mfKey())||'[]'); return Array.isArray(a)?a:[]; }catch(_){ return []; } }
function mailFromChoices(){ const me=Object.assign({replyTo:''},mySignature()), out=[{k:'me',label:(me.name||(typeof whoAmI==='function'&&whoAmI())||'Me')+' — this login',sig:me}], seen=new Set([mfLow(me.name)]);
  const byP=new Map(); (db.board||[]).forEach(b=>{ if(!b.memberId||!b.role) return; if(!byP.has(b.memberId)) byP.set(b.memberId,[]); byP.get(b.memberId).push(b.role); });
  byP.forEach((roles,id)=>{ const p=memberById(id)||personById(id); if(!p) return; const nm=memberName(p); if(!nm||seen.has(mfLow(nm))) return; seen.add(mfLow(nm)); const em=ntMailOK(p)?String(p.email).trim():'';
    out.push({k:'p:'+id,label:nm+' — '+roles.join(', '),sig:{name:nm,title:roles.join(', '),org:db.name,phone:p.phone?smsPretty(p.phone):'',email:em,replyTo:em}}); });
  mailFromRecent().forEach((s,i)=>{ if(!s||!s.name||seen.has(mfLow(s.name))) return; seen.add(mfLow(s.name)); out.push({k:'r:'+i,label:s.name+(s.replyTo?' — '+s.replyTo:s.title?' — '+s.title:'')+' (used before)',sig:Object.assign({},s,{org:db.name})}); });
  out.push({k:'other',label:'Someone else — type who it is from'}); return out; }
/* a sender typed here once is offered again on this device; never the default — a message starts as the login's own */
function mailFromRemember(s){ if(!s||!s.name) return; if(mailFromChoices().some(c=>(c.k==='me'||c.k.slice(0,2)==='p:')&&mfSame(c.sig,s))) return;
  const keep={name:s.name,title:s.title||'',phone:s.phone||'',email:s.email||'',replyTo:s.replyTo||''}; try{ localStorage.setItem(mfKey(),JSON.stringify([keep].concat(mailFromRecent().filter(x=>x&&mfLow(x.name)!==mfLow(s.name))).slice(0,5))); }catch(_){} }
/* the fields: Who it is from (the login · a board member · used before · typed) → name, title, (phone, the e-mail in the signature), Replies go to */
function mailFromHTML(s,idp,o){ o=o||{}; s=s||{}; const C=mailFromChoices(), cur=C.find(c=>c.sig&&mfSame(c.sig,s)), k=cur?cur.k:(s.name||s.replyTo?'other':'me'), hid=(id,v)=>`<input type="hidden" id="${idp+id}" value="${esc(v||'')}">`;
  return field('Who it is from',idp+'Who',k,{type:'select',options:C.map(c=>[c.k,c.label]),hint:'Their name signs the message. It still leaves from '+esc(db.name)+'’s own address.'})+
    pair(field('Name',idp+'N',s.name||'',{ph:'Pat Prez'}),field('Title',idp+'T',s.title||'',{ph:'President'}))+
    (o.compact?hid('P',s.phone)+hid('E',s.email):pair(field('Phone',idp+'P',s.phone||'',{ph:'(806) 500-5222'}),field('E-mail shown in the signature',idp+'E',s.email||'')))+
    field('Replies go to',idp+'R',s.replyTo||'',{ph:'name@example.com',hint:'Type any address: a reply to this message goes there. Blank = '+esc(db.name)+'’s usual reply address.'}); }
function mailFromWire(root,idp,onChange){ const C=mailFromChoices(), q=id=>root.querySelector('#'+idp+id), sel=q('Who'); if(!sel) return;
  const put=(id,v)=>{ const e=q(id); if(e) e.value=v||''; };
  sel.onchange=()=>{ const c=C.find(x=>x.k===sel.value), g=(c&&c.sig)||{}; put('N',g.name); put('T',g.title); put('P',g.phone); put('E',g.email); put('R',g.replyTo); if(!c||!c.sig){ const n=q('N'); if(n) n.focus(); } onChange&&onChange(); };
  ['N','T','P','E','R'].forEach(id=>{ const e=q(id); if(e&&e.type!=='hidden') e.addEventListener('input',()=>{ onChange&&onChange(); }); }); }
function mailFromRead(idp){ const g=x=>{ const e=$(idp+x); return e?String(e.value||'').trim():''; }, r=g('R');
  if(r&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r)) return {error:'“Replies go to” needs a full e-mail address'};
  return {name:g('N'),title:g('T'),phone:g('P'),email:g('E')||(g('Who')!=='me'?r:''),org:db.name,replyTo:r}; }
/* one call per chunk of recipients; the mail function sends one message each through the organization's sender */
async function mailBroadcast(to,b,noticeId){ if(!acctCloud()||!sb.functions){ return {sent:to.length,failed:0,local:true}; }
  let sent=0, failed=0, errors=[], from='', lastErr='';
  for(let i=0;i<to.length;i+=60){ const chunk=to.slice(i,i+60); const r=await fnCall('mail',Object.assign({tenant:TENANT,org:ORG_ID,action:'broadcast',to:chunk,subject:b.subject,text:b.text,html:b.html,notice_id:noticeId||null},b.replyTo?{reply_to:b.replyTo}:{}));
    if(r.error&&r.sent==null){ failed+=chunk.length; errors.push({to:chunk.length+' recipients',error:r.error}); lastErr=r.error; continue; }
    sent+=r.sent||0; failed+=r.failed||0; errors=errors.concat(r.errors||[]); from=r.from||from; }
  return {sent,failed,errors,from,error:lastErr}; }
