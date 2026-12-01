/* ============ Communications hub (notices.js) ============
   The owner, Dec 1, 2026: "a communications hub under membership… allow any board member to send out notifications, whether it be
   via text message or email to the membership. The email formatter should be a rich HTML email, just like Outlook… style and add
   images… go out using the notification template… branded… sign off using a signature of the board member that sent it out."
   The page (rail: Membership → Communications hub, key 'notices') lists what went out and composes the next one:
     • an E-MAIL: subject, the audience (everyone with an e-mail · active members · the board · a tournament's field · picked people),
       a rich editor (bold / italic / underline, headings, lists, links, pictures, alignment) whose HTML is cleaned and given inline
       styles (`mailBody`: e-mail clients drop stylesheets), the sender's SIGNATURE (`mySignature`: the signed-in e-mail → the
       directory person → their board seat → "Zach Walls · President, Men's Golf Association · (806) 500-5222"; every line editable),
       a preview of the whole branded message (mailHTML with the organization's logo in the band) and Send → the `mail` function's
       `broadcast` action in chunks, one message per recipient, through whatever sender Communications is set to.
     • a TEXT: the existing smsSendDrawer (consent, templates, the prefix), logged here too.
   Pictures go to the public bucket `notices` (<tenant>/<org>/<id>.jpg, downscaled to 1200 px) and ride as URLs; local mode embeds them.
   A row per blast in `notices` (notices-setup.sql): kind, subject, the body as sent, the audience, counts, the signature, who sent it. */
const NT={rows:null,loaded:false,loading:false,draft:null}; CACHE_RESETS.push(()=>{ NT.rows=null; NT.loaded=false; });
const ntKey=()=>'fs_notices_'+((typeof TENANT!=='undefined'&&TENANT)||'local')+'_'+ORG_ID;
async function ntLoad(force){ if(NT.loading) return PENDING; if(NT.loaded&&!force) return NT.rows; NT.loaded=true; NT.loading=true;
  try{ if(!acctCloud()){ try{ NT.rows=JSON.parse(localStorage.getItem(ntKey())||'[]'); }catch(_){ NT.rows=[]; } return NT.rows; }
    const r=await tq(sb.from('notices').select('*').eq('org',ORG_ID).order('created_at',{ascending:false}).limit(200)); NT.rows=r.error?[]:(r.data||[]); return NT.rows; } finally{ NT.loading=false; } }
async function ntSaveRow(row){ row=Object.assign({id:uid(),org:ORG_ID,created_at:new Date().toISOString()},row);
  if(!acctCloud()){ NT.rows=[row].concat(NT.rows||[]); try{ localStorage.setItem(ntKey(),JSON.stringify(NT.rows.slice(0,200))); }catch(_){} return row; }
  const {data,error}=await sb.from('notices').insert(trow(row)).select('*'); if(error){ toast('The notice went out but could not be logged: '+error.message); return row; } NT.rows=[data&&data[0]||row].concat(NT.rows||[]); return data&&data[0]||row; }
/* ---------- who is sending: the signed-in login → the directory → the board seat ---------- */
function mySignature(){ const email=(typeof whoAmI==='function'?whoAmI():'')||''; const p=persons().find(x=>String(x.email||'').toLowerCase()===email.toLowerCase())||null;
  const seats=(db.board||[]).filter(b=>p&&b.memberId===p.id).map(b=>b.role).filter(Boolean);
  const g=(typeof ACCESS!=='undefined'&&ACCESS&&(ACCESS.grants||[]).find(x=>x.tenant===TENANT))||null;
  return {name:p?memberName(p):(g&&g.name)||'',title:seats.join(', ')||(iAmStaffHere()?'Staff':''),org:db.name,phone:p&&p.phone?smsPretty(p.phone):'',email};
}
const iAmStaffHere=()=>typeof iAmStaff==='function'&&iAmStaff();
/* ---------- the audiences ---------- */
function ntAudiences(){ const all=members().filter(m=>m.status!=='Inactive'), withMail=all.filter(m=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m.email||''));
  const board=(db.board||[]).map(b=>memberById(b.memberId)).filter(m=>m&&m.email);
  const T=(db.tournaments||[]).slice().sort((a,b)=>(b.startDate||'').localeCompare(a.startDate||''));
  return {all:withMail,active:withMail.filter(m=>m.status==='Active'),board,tournaments:T,people:withMail};
}
function ntRecipients(kind,opt){ const A=ntAudiences(); const rec=m=>({id:m.id,email:String(m.email).trim(),name:memberName(m)});
  if(kind==='all') return A.all.map(rec); if(kind==='active') return A.active.map(rec); if(kind==='board') return A.board.map(rec);
  if(kind==='field'){ const t=A.tournaments.find(x=>x.id===opt.tid); const ids=new Set(((t&&t.field)||[]).map(f=>f.memberId).filter(Boolean)); return A.all.filter(m=>ids.has(m.id)).map(rec); }
  if(kind==='pick') return (opt.picked||[]).map(rec); return [];
}
const ntAudienceLabel=(kind,opt)=>({all:'Everyone with an e-mail',active:'Active members',board:'The board',field:'The field of '+(((db.tournaments||[]).find(x=>x.id===opt.tid)||{}).name||'a tournament'),pick:(opt.picked||[]).length+' picked'})[kind]||kind;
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
function vNotices(m){
  if(KEYMODE){ go('dash'); return; }
  if(!NT.loaded){ ntLoad().then(()=>render()); }
  if(NT.draft) return ntComposer(m);
  const rows=NT.rows||[], A=ntAudiences(), {n:num}=typeof smsNumberInUse==='function'?smsNumberInUse():{n:null};
  const row=x=>`<div class="tr click" data-nt="${esc(x.id)}" style="grid-template-columns:90px minmax(0,2fr) minmax(0,1.3fr) 110px minmax(0,1fr)"><span>${x.kind==='sms'?'<span class="chip">Text</span>':'<span class="chip navy">E-mail</span>'}</span><div class="cell2"><b>${esc(x.subject||(x.text||'').slice(0,60)||'(no subject)')}</b><small>${esc(mailText(x.html||x.text||'').slice(0,90))}</small></div><span style="font-size:13px">${esc((x.audience&&x.audience.label)||'')}</span><span style="font-size:13px"><b>${x.sent||0}</b> sent${x.failed?` · <span class="neg">${x.failed} failed</span>`:''}</span><div class="cell2"><small>${esc(x.sent_name||x.sent_by||'')}</small><small>${fwhen(x.created_at)}</small></div></div>`;
  m.innerHTML=head('Communications hub',`Notices to the membership of ${esc(db.name)} — e-mail with the organization’s look, texts from its number.`,btn('New e-mail','ntMail','pri',I.plus)+btn('New text','ntSms','',I.chat))+
    `<div class="grid g3" style="margin-bottom:16px">${kpi('Reachable by e-mail',String(A.all.length),'members with an address')}${kpi('Texts',num?smsPretty(num.number):'—',num?'the number in use':'no verified number yet')}${kpi('Sent',String(rows.length),'notices on record')}</div>
    <div class="card" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">Sent</h2><span class="muted">Every notice, newest first — tap one to read it again or send it to someone else</span></div></div>
      <div class="t fit">${rows.length?rows.map(row).join(''):'<div class="tr"><span class="muted">Nothing sent yet. New e-mail opens the composer; New text sends from the organization’s number to everyone who said yes.</span></div>'}</div></div>`;
  $('ntMail').onclick=()=>{ NT.draft={kind:'email',subject:'',html:'',aud:'all',tid:(A.tournaments[0]||{}).id||'',picked:[],sig:mySignature(),withSig:true}; render(); };
  $('ntSms').onclick=()=>{ if(typeof smsSendDrawer!=='function') return; if(!num){ toast('No verified number to text from yet — see Settings → Communications'); return; } smsSendDrawer({onSent:async(r,to,body)=>{ await ntSaveRow({kind:'sms',subject:body.slice(0,80),text:body,audience:{kind:'sms',label:to.length+' who said yes'},to_count:to.length,sent:r.sent||0,failed:r.failed||0,sent_by:whoAmI(),sent_name:mySignature().name}); render(); }}); };
  m.querySelectorAll('[data-nt]').forEach(x=>x.onclick=()=>ntView(rows.find(y=>y.id===x.dataset.nt)));
}
/* a sent notice, read again; Send again opens the composer with its content */
function ntView(x){ if(!x) return;
  openDrawer({kicker:x.kind==='sms'?'Text':'E-mail',title:x.subject||'(no subject)',wide:true,saveLabel:'Send again',
    body:`<p class="hint" style="margin:0 0 10px">${esc((x.audience&&x.audience.label)||'')} · ${x.sent||0} sent${x.failed?' · '+x.failed+' failed':''} · by ${esc(x.sent_name||x.sent_by||'')} · ${fwhen(x.created_at)}</p>${x.kind==='sms'?`<div class="card pad" style="background:var(--ivory)">${esc(x.text||'')}</div>`:`<iframe style="width:100%;height:60vh;border:1px solid var(--line);border-radius:10px;background:#F4F0E6" srcdoc="${esc(mailHTML({title:x.subject,html:x.html,signature:x.signature}))}"></iframe>`}${x.errors&&x.errors.length?`<p class="hint neg">Failed: ${x.errors.map(e=>esc(e.to+' — '+e.error)).join('; ')}</p>`:''}`,
    save:()=>{ if(x.kind==='sms'){ closeDrawer(); smsSendDrawer({body:x.text||''}); return false; } NT.draft={kind:'email',subject:x.subject||'',html:x.html||'',aud:'all',tid:'',picked:[],sig:mySignature(),withSig:!!x.signature}; render(); }}); }
/* ---------- the composer: a full page, the draft survives every render (NT.draft) ---------- */
function ntComposer(m){ const d=NT.draft, A=ntAudiences(); const recips=()=>ntRecipients(d.aud,{tid:d.tid,picked:d.picked});
  const tb=(cmd,label,title,arg)=>`<button type="button" class="btn sm" data-cmd="${cmd}"${arg?` data-arg="${esc(arg)}"`:''} title="${esc(title)}">${label}</button>`;
  m.innerHTML=head('New e-mail',`From ${esc(db.name)} — the organization’s logo on top, your signature at the end.`,btn('Back','ntBack','')+btn('Preview','ntPrev','')+btn('Send to me','ntMe','')+btn('Send','ntSend','pri'))+
    `<div class="grid g2" style="align-items:start;grid-template-columns:minmax(0,2fr) minmax(0,1fr)">
      <div class="card" style="padding:18px 22px">
        ${field('Subject','ntSub',d.subject,{ph:'Member-Member pairings are posted'})}
        <div class="fld"><span class="lbl">Message</span>
          <div class="edtb" id="ntTb">${tb('bold','<b>B</b>','Bold')}${tb('italic','<i>I</i>','Italic')}${tb('underline','<u>U</u>','Underline')}<span class="sep"></span>${tb('formatBlock','Heading','Heading','h2')}${tb('formatBlock','Text','Normal text','p')}<span class="sep"></span>${tb('insertUnorderedList','• List','Bulleted list')}${tb('insertOrderedList','1. List','Numbered list')}<span class="sep"></span>${tb('justifyLeft','Left','Align left')}${tb('justifyCenter','Center','Centre')}<span class="sep"></span>${tb('link','Link','Insert a link')}<label class="btn sm" style="cursor:pointer" title="Insert a picture">Picture<input type="file" id="ntImg" accept="image/*" hidden></label>${tb('hr','—','A rule')}<span class="sep"></span>${tb('removeFormat','Clear','Clear formatting')}${tb('undo','Undo','Undo')}</div>
          <div class="ed" id="ntEd" contenteditable="true" spellcheck="true">${d.html||''}</div>
          <p class="hint">Write it as you would in Outlook. Pictures are uploaded and sized for e-mail; the message goes out in the organization’s template with the logo on top.</p></div>
      </div>
      <div class="stack">
        <div class="card" style="padding:18px 22px"><span class="lbl">To</span>
          ${field('','ntAud',d.aud,{type:'select',options:[['all','Everyone with an e-mail ('+A.all.length+')'],['active','Active members ('+A.active.length+')'],['board','The board ('+A.board.length+')'],['field','A tournament’s field'],['pick','Pick people']]})}
          <div id="ntFieldBox"${d.aud==='field'?'':' hidden'}>${field('Tournament','ntTid',d.tid,{type:'select',options:A.tournaments.map(t=>[t.id,t.name+(t.season?' ('+t.season+')':'')])})}</div>
          <div id="ntPickBox"${d.aud==='pick'?'':' hidden'}><input class="inp" id="ntQ" placeholder="Type a name" autocomplete="off"><div class="mini" style="max-height:200px;overflow:auto;margin-top:6px" id="ntL"></div><div class="chips" id="ntChosen" style="margin-top:6px"></div></div>
          <p class="hint" id="ntCount"></p></div>
        <div class="card" style="padding:18px 22px"><label class="check" style="margin:0 0 8px"><input type="checkbox" id="ntWithSig"${d.withSig?' checked':''}>Sign off with my signature</label>
          <div id="ntSigBox"${d.withSig?'':' hidden'}>${field('Name','ntSN',d.sig.name)}${field('Title','ntST',d.sig.title,{ph:'President'})}${field('Phone','ntSP',d.sig.phone,{ph:'(806) 500-5222'})}${field('E-mail','ntSE',d.sig.email)}<p class="hint">Taken from your record on the directory and your seat on the Board page; change it here for this message.</p></div></div>
      </div>
    </div>`;
  const ed=$('ntEd'); const save=()=>{ d.subject=fv('ntSub'); d.html=ed.innerHTML; d.aud=fv('ntAud'); d.tid=fv('ntTid')||d.tid; d.withSig=$('ntWithSig').checked; d.sig={name:fv('ntSN'),title:fv('ntST'),phone:fv('ntSP'),email:fv('ntSE'),org:db.name}; };
  const paintCount=()=>{ save(); const n=recips().length; $('ntCount').textContent=n?`${n} ${n===1?'person':'people'} will receive it.`:'Nobody yet.'; };
  ['ntSub','ntSN','ntST','ntSP','ntSE'].forEach(id=>{ const el=$(id); if(el) el.oninput=save; }); ed.oninput=save;
  $('ntAud').onchange=()=>{ save(); $('ntFieldBox').hidden=d.aud!=='field'; $('ntPickBox').hidden=d.aud!=='pick'; paintCount(); }; $('ntTid').onchange=paintCount; $('ntWithSig').onchange=()=>{ save(); $('ntSigBox').hidden=!d.withSig; };
  const L=$('ntL'), Q=$('ntQ'), CH=$('ntChosen'); const paintChosen=()=>{ CH.innerHTML=d.picked.map(p=>`<span class="chip">${esc(memberName(p))} <button class="ib" data-rm="${esc(p.id)}" style="width:18px;height:18px">×</button></span>`).join(''); CH.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{ d.picked=d.picked.filter(p=>p.id!==b.dataset.rm); paintChosen(); paintCount(); }); };
  Q.oninput=()=>{ const q=Q.value.trim().toLowerCase(); L.innerHTML=q?A.people.filter(p=>memberName(p).toLowerCase().includes(q)&&!d.picked.some(x=>x.id===p.id)).slice(0,8).map(p=>`<div class="mr" style="grid-template-columns:1fr auto;cursor:pointer" data-add="${esc(p.id)}"><span>${esc(memberName(p))}</span><span class="muted" style="font-size:12px">${esc(p.email)}</span></div>`).join('')||'<div class="mr muted">No one by that name with an e-mail</div>':''; L.querySelectorAll('[data-add]').forEach(x=>x.onclick=()=>{ const p=A.people.find(y=>y.id===x.dataset.add); if(p) d.picked.push(p); Q.value=''; L.innerHTML=''; paintChosen(); paintCount(); }); };
  paintChosen(); paintCount();
  // the toolbar: execCommand is what every browser still runs contenteditable on
  $('ntTb').querySelectorAll('[data-cmd]').forEach(b=>b.onmousedown=e=>{ e.preventDefault(); const c=b.dataset.cmd; ed.focus();
    if(c==='link'){ const u=prompt('Link address','https://'); if(u&&u!=='https://') document.execCommand('createLink',false,u); }
    else if(c==='hr') document.execCommand('insertHorizontalRule');
    else if(c==='formatBlock') document.execCommand('formatBlock',false,'<'+b.dataset.arg+'>');
    else document.execCommand(c,false,null); save(); });
  $('ntImg').onchange=async()=>{ const f=$('ntImg').files[0]; if(!f) return; try{ const url=await ntUploadImage(f); ed.focus(); document.execCommand('insertHTML',false,`<img src="${esc(url)}" alt="" style="max-width:100%;height:auto"><p><br></p>`); save(); }catch(e){ toast(e.message||'Couldn’t add that picture'); } $('ntImg').value=''; };
  ed.addEventListener('paste',e=>{ const t=e.clipboardData&&e.clipboardData.getData('text/html'); if(t){ e.preventDefault(); document.execCommand('insertHTML',false,mailBody(t)); save(); } });
  $('ntBack').onclick=()=>{ save(); if((d.html&&mailText(d.html))||d.subject){ if(!confirm('Leave this e-mail? The draft is kept until you leave the page.')) return; } NT.draft=null; render(); };
  const built=()=>{ save(); const sig=d.withSig?Object.assign({},d.sig,{org:db.name}):null; const body=mailBody(d.html); return {subject:d.subject.trim(),html:mailHTML({title:d.subject.trim(),html:body,signature:sig}),text:mailText(body)+signatureText(sig),sig,body}; };
  $('ntPrev').onclick=()=>{ const b=built(); openDrawer({kicker:'Preview',title:b.subject||'(no subject)',wide:true,saveLabel:'Close',body:`<iframe style="width:100%;height:66vh;border:1px solid var(--line);border-radius:10px;background:#F4F0E6" srcdoc="${esc(b.html)}"></iframe>`,save:()=>{}}); };
  $('ntMe').onclick=async()=>{ const b=built(); const to=whoAmI(); if(!/@/.test(to)){ toast('No e-mail on this login'); return; } if(!b.subject){ toast('Give it a subject'); return; } const r=await sendMail({to,subject:b.subject,text:b.text,html:b.html}); toast(r.error?r.error:'Sent to '+to+' from '+(r.from||'the sender')); };
  $('ntSend').onclick=async()=>{ const b=built(); const to=recips(); if(!b.subject){ toast('Give it a subject'); return; } if(!mailText(b.body)){ toast('Write the message'); return; } if(!to.length){ toast('No one to send to'); return; }
    if(!confirm(`Send “${b.subject}” to ${to.length} ${to.length===1?'person':'people'}?`)) return;
    const btn=$('ntSend'); btn.disabled=true; btn.textContent='Sending…';
    const r=await mailBroadcast(to,b); btn.disabled=false; btn.textContent='Send';
    if(r.error&&!r.sent){ toast(r.error); return; }
    const row=await ntSaveRow({kind:'email',subject:b.subject,html:b.body,text:b.text,audience:{kind:d.aud,label:ntAudienceLabel(d.aud,{tid:d.tid,picked:d.picked})},to_count:to.length,sent:r.sent||0,failed:r.failed||0,errors:(r.errors||[]).slice(0,50),signature:b.sig,sent_by:whoAmI(),sent_name:(b.sig&&b.sig.name)||mySignature().name});
    toast(`Sent to ${r.sent}${r.failed?' · '+r.failed+' failed':''}`); NT.draft=null; render(); if(r.failed) ntView(row); };
}
/* one call per chunk of recipients; the mail function sends one message each through the organization's sender */
async function mailBroadcast(to,b){ if(!acctCloud()||!sb.functions){ return {sent:to.length,failed:0,local:true}; }
  let sent=0, failed=0, errors=[], from='', lastErr='';
  for(let i=0;i<to.length;i+=60){ const chunk=to.slice(i,i+60); const r=await fnCall('mail',{tenant:TENANT,org:ORG_ID,action:'broadcast',to:chunk,subject:b.subject,text:b.text,html:b.html});
    if(r.error&&r.sent==null){ failed+=chunk.length; errors.push({to:chunk.length+' recipients',error:r.error}); lastErr=r.error; continue; }
    sent+=r.sent||0; failed+=r.failed||0; errors=errors.concat(r.errors||[]); from=r.from||from; }
  return {sent,failed,errors,from,error:lastErr}; }
