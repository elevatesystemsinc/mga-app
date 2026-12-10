"""The Communications hub (notices.js) against the fake: a board member of the MGA composes a rich e-mail to the membership,
the signature comes from their board seat, the message goes out through the mail function's broadcast action in the organization's
template, the notice is logged and listed; the club hub carries the same hub; Settings holds the Communications tab. Second pass: one
notice with the channels ticked — e-mail, a separate short text message, a BAND post — BAND connected on Settings → Communications
through the sign-in popup (the code comes back by postMessage) and the band picked; the log shows what each channel did.
Run: python3 tests/test_notices.py"""
import asyncio,sys,json
from playwright.async_api import async_playwright
from _harness import FakeDB,cloud,page
def check(label,ok,r,errs=None):
    print(('OK  ' if ok else 'FAIL'),label,r,errs or ''); return 0 if ok else 1
def club_doc(name,short,members,orgs):
    return {'v':2,'id':'club','kind':'club','name':name,'short':short,'members':members,'orgs':orgs,'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[],'board':[],'_rev':2,'_w':'x','_at':1}
def org_doc(id,name,short,ids,board):
    return {'v':2,'id':id,'kind':'association','name':name,'short':short,'memberships':[{'id':i,'status':'Active','joined':'2026-01-01'} for i in ids],'board':board,'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[{'id':'t1','name':'Member-Member','season':'2026','days':2,'field':[{'id':'f1','memberId':'p1','team':1},{'id':'f2','memberId':'p2','team':1}]}],'_rev':2,'_w':'x','_at':1}
async def open_page(ctx,q,ready="()=>cloudReady"):
    pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(page('index.html')+q)
    try: await pg.wait_for_function(ready,timeout=15000)
    except Exception: pass
    await pg.wait_for_timeout(400); return pg,errs
async def main():
  bad=0
  fdb=FakeDB()
  fdb.seed_tenant('wccc','Walnut Creek Country Club',{'golf':True,'club':True,'billing':True},login_email='pro@wccc.org',plan='club')
  people=[{'id':'p1','first':'Ann','last':'Able','email':'ann@x.org','phone':'(806) 500-0001','status':'Active'},{'id':'p2','first':'Bo','last':'Baker','email':'bo@x.org','status':'Active'},{'id':'p3','first':'Cy','last':'Cole','email':'','status':'Active'},{'id':'p4','first':'Di','last':'Dunn','email':'di@x.org','status':'Inactive'},{'id':'p9','first':'Pat','last':'Prez','email':'mgaboard@x.org','phone':'8065005222','status':'Active'},{'id':'p5','first':'Ed','last':'Ndr','email':'ed.ndr@x.org','status':'Active'}]
  fdb.seed('mga_hub','club',club_doc('Walnut Creek Country Club','WCCC',people,[{'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA'}]))
  fdb.seed('mga_hub','mga',org_doc('mga','Men’s Golf Association','MGA',['p1','p2','p3','p4','p9','p5'],[{'id':'b1','role':'President','memberId':'p9'}]))
  fdb._rows('mail_settings').append({'tenant':'wccc','org':'mga','mode':'own','provider':'m365','from_name':'MGA','from_email':'notifications@wcccmga.org','mailbox':'notifications@wcccmga.org','m365_tenant':'t','m365_client':'c','m365_secret':'s','updated_at':'2026-11-01T00:00:00Z'})
  fdb.seed_login('pro@wccc.org','wccc','staff',name='Head Pro'); fdb.seed_login('mgaboard@x.org','wccc','org',['mga'],manage=True,name='Pat Prez')
  fdb._rows('sms_numbers').append({'id':'n-house','tenant':None,'number':'+18335550000','sid':'PN0','kind':'tollfree','status':'verified','verification_sid':'HH0','verification':{},'note':'','created_at':'2026-11-01T00:00:00Z','updated_at':'2026-11-01T00:00:00Z'})
  fdb._rows('sms_consent').append({'id':'c1','tenant':'wccc','phone':'+18065000001','person_id':'p1','status':'in','source':'portal','created_at':'2026-11-01T00:00:00Z','updated_at':'2026-11-01T00:00:00Z'})
  fdb._rows('integrations').append({'id':'i-band','scope':'flagstick','org':'club','provider':'band','data':{'client_id':'123456','client_secret':'band-secret-1'},'label':'app 123456','status':'ok','message':'Saved','checked_at':'2026-12-01T00:00:00Z','updated_at':'2026-12-01T00:00:00Z','updated_by':'zach@flagstick.test'})
  async with async_playwright() as pw:
    b=await pw.chromium.launch()
    # ---- 1. the MGA board member: the hub under Membership, the composer, the signature from the board seat
    fdb.me='u-mgaboard@x.org'
    c1=await b.new_context(); await cloud(c1,fdb)
    p1,e1=await open_page(c1,'?org=mga&tenant=wccc')
    p1.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    r=await p1.evaluate("()=>{ go('notices'); return new Promise(res=>setTimeout(()=>res({h1:document.querySelector('#main h1').textContent, nav:[...document.querySelectorAll('#nav [data-go]')].map(b=>b.dataset.go), label:(document.querySelector('#nav [data-go=notices] span')||{}).textContent, sec:(document.querySelector('#nav [data-go=notices]')&&document.querySelector('#nav [data-go=notices]').closest('.navsecbody,#nav')&&[...document.querySelectorAll('#nav .navsec')].map(x=>x.textContent)), kpi:[...document.querySelectorAll('.kpi .v')].map(x=>x.textContent)}),700)); }")
    bad+=check('the MGA hub has the Communications hub on the rail (no Communications entry — that is a Settings tab now)','notices' in r['nav'] and 'comms' not in r['nav'] and r['label']=='Communications hub' and r['h1']=='Communications hub' and r['kpi'][0]=='5' and not e1,r,e1)
    await p1.evaluate("()=>document.getElementById('ntNew').click()"); await p1.wait_for_timeout(300)
    r=await p1.evaluate("()=>({h1:document.querySelector('#main h1').textContent, name:NT.draft.sig.name, title:NT.draft.sig.title, phone:NT.draft.sig.phone, email:NT.draft.sig.email, sigLine:document.getElementById('ntSigLine').textContent, count:document.getElementById('ntCount').textContent, aud:[...document.querySelectorAll('#ntAud option')].map(o=>o.textContent), ch:[...document.querySelectorAll('#ntChs input')].map(c=>[c.id,c.checked,c.disabled]), subs:[...document.querySelectorAll('#ntChs small')].map(x=>x.textContent), sms:document.getElementById('ntSmsBox').hidden, band:document.getElementById('ntBandBox').hidden})")
    bad+=check('the composer: Send new notice → the channels on top (e-mail ticked, text possible, BAND greyed until connected), the signature from the directory record and the board seat, everyone by default',r['h1']=='New notice' and r['name']=='Pat Prez' and r['title']=='President' and r['phone']=='(806) 500-5222' and r['email']=='mgaboard@x.org' and r['sigLine']=='Signed Pat Prez, President, Men’s Golf Association' and r['count']=='5 by e-mail.' and r['aud'][0]=='Everyone (6)' and r['aud'][2]=='The board (1)' and r['ch']==[['ntCh_email',True,False],['ntCh_sms',False,False],['ntCh_band',False,True]] and 'not connected' in r['subs'][2] and r['sms'] and r['band'],r)
    # write it like Outlook: a heading, bold, a list, a picture; the preview carries the template and the signature
    await p1.evaluate("""()=>{ ntSub.value='Pairings for Saturday'; ntSub.dispatchEvent(new Event('input')); const ed=document.getElementById('ntEd'); ed.innerHTML='<h2 onclick="alert(1)">Member-Member</h2><p>Pairings are <b>posted</b>. <a href="javascript:alert(1)">bad</a> <a href="https://wccc.flagstickhub.com/mga">Open the hub</a></p><ul><li>8:00 shotgun</li><li>Lunch after</li></ul><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="">'; ed.dispatchEvent(new Event('input')); document.getElementById('ntPrev').click(); }"""); await p1.wait_for_timeout(300)
    r=await p1.evaluate("()=>{ const f=document.querySelector('#dBody iframe'); const d=f.getAttribute('srcdoc'); document.getElementById('dSave').click(); return d; }")
    bad+=check('the preview is the branded template: subject as the title, the body with inline styles, scripts and bad links gone, the signature block',('Pairings for Saturday' in r) and ('onclick' not in r) and ('javascript:' not in r) and ('https://wccc.flagstickhub.com/mga' in r) and ('<h2 style="margin:18px 0 8px' in r) and ('Pat Prez' in r and 'President, Men’s Golf Association' in r and '(806) 500-5222 · mgaboard@x.org' in r),r[:300])
    # HTML on: a whole HTML e-mail pasted as source; HTML off: the body is in the editor, the head, style and script gone; the preview carries it
    await p1.evaluate("""()=>{ document.getElementById('ntHtmlT').click(); }"""); await p1.wait_for_timeout(250)
    r=await p1.evaluate("""()=>{ const t=document.getElementById('ntSrc'); const on=!t.hidden&&document.getElementById('ntEd').hidden&&document.getElementById('ntHtmlT').textContent==='Back to the editor'; t.value='<!doctype html><html><head><title>x</title><style>p{color:red}</style></head><body><h2>From a file</h2><p>Pasted <b>HTML</b>.</p><script>alert(1)</script></body></html>'; t.dispatchEvent(new Event('input')); document.getElementById('ntHtmlT').click(); return new Promise(res=>setTimeout(()=>res({on, ed:document.getElementById('ntEd').innerHTML, srcHidden:document.getElementById('ntSrc').hidden, btn:document.getElementById('ntHtmlT').textContent}),250)); }""")
    bad+=check('the HTML toggle: the source box replaces the editor; a pasted HTML document comes back into the editor as its body only (no head, style or script)',r['on'] and r['srcHidden'] and r['btn']=='HTML' and r['ed'].startswith('<h2>From a file</h2>') and 'Pasted <b>HTML</b>' in r['ed'] and 'script' not in r['ed'] and 'style' not in r['ed'] and 'title' not in r['ed'],r)
    await p1.evaluate("""()=>{ const ed=document.getElementById('ntEd'); ed.innerHTML='<h2 onclick="alert(1)">Member-Member</h2><p>Pairings are <b>posted</b>. <a href="javascript:alert(1)">bad</a> <a href="https://wccc.flagstickhub.com/mga">Open the hub</a></p><ul><li>8:00 shotgun</li><li>Lunch after</li></ul><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="">'; ed.dispatchEvent(new Event('input')); }""")
    # who it is from: the login first, the board, a typed sender; replies to a typed address (kept as Pat here, the address typed)
    await p1.evaluate("()=>document.getElementById('ntSigEdit').click()"); await p1.wait_for_timeout(200)
    r=await p1.evaluate("""()=>{ const w=document.getElementById('ntSWho'), opts=[...w.options].map(o=>o.textContent); const R=document.getElementById('ntSR'); R.value='pro@'; document.getElementById('dSave').click(); const refused=document.getElementById('drawer').classList.contains('show'), why=document.getElementById('toast').textContent;
      R.value='reese@proshop.example'; document.getElementById('dSave').click(); return {val:w.value, opts, refused, why, open:document.getElementById('drawer').classList.contains('show'), line:document.getElementById('ntSigLine').textContent, rt:NT.draft.sig.replyTo, nm:NT.draft.sig.name}; }""")
    bad+=check('the signature drawer is “who it is from”: the login first, someone else last; a half-typed reply address is refused, a full one is kept and the composer says where replies go',
      r['val']=='me' and r['opts'][0].startswith('Pat Prez') and r['opts'][-1].startswith('Someone else') and r['refused'] and 'full e-mail address' in r['why'] and not r['open'] and 'replies go to reese@proshop.example' in r['line'] and r['rt']=='reese@proshop.example' and r['nm']=='Pat Prez',r)
    n0=len(fdb.mails); await p1.evaluate("()=>document.getElementById('ntMe').click()"); await p1.wait_for_timeout(500)
    tm=fdb.mails[n0:]
    bad+=check('Send to me goes to the reply address — the person really sending it — and carries it as the reply-to',len(tm)==1 and tm[0]['to']=='reese@proshop.example' and tm[0].get('reply_to')=='reese@proshop.example' and not tm[0].get('broadcast'),[ (m.get('to'),m.get('reply_to')) for m in tm])
    # a tournament's field as the audience, then send
    await p1.evaluate("()=>{ ntAud.value='field'; ntAud.dispatchEvent(new Event('change')); }"); await p1.wait_for_timeout(200)
    r=await p1.evaluate("()=>document.getElementById('ntCount').textContent")
    bad+=check('a tournament’s field: the two in the field with an e-mail',r=='2 by e-mail.',r)
    await p1.evaluate("()=>{ ntAud.value='all'; ntAud.dispatchEvent(new Event('change')); document.getElementById('ntSend').click(); }"); await p1.wait_for_function("()=>!NT.draft",timeout=8000); await p1.wait_for_timeout(400)
    sent=[m for m in fdb.mails if m.get('broadcast')]
    row=next((x for x in fdb._rows('notices') if x.get('org')=='mga'),None)
    r=await p1.evaluate("()=>({h1:document.querySelector('#main h1').textContent, rows:[...document.querySelectorAll('[data-nt]')].map(t=>t.textContent.replace(/\\s+/g,' ').trim())})")
    rc=[x for x in fdb._rows('notice_recipients') if row and x['notice_id']==row['id']]
    bad+=check('Send: one message per member with an e-mail through the MGA’s sender, the notice logged with the audience, counts, the signature and the sender, and listed; a tracking row per recipient and the open pixel in each message',len(sent)==5 and sorted(m['to'] for m in sent)==['ann@x.org','bo@x.org','di@x.org','ed.ndr@x.org','mgaboard@x.org'] and all(m.get('reply_to')=='reese@proshop.example' and m['subject']=='Pairings for Saturday' and 'Pat Prez' in m['html'] and m['org']=='mga' and ('mail-open?n='+row['id']) in m['html'] for m in sent) and row and row['kind']=='email' and row['channels']==['email'] and row['results']['email']['sent']==5 and row['sent']==5 and row['failed']==0 and row['to_count']==5 and row['audience']['label']=='Everyone' and row['signature']['title']=='President' and row['sent_by']=='mgaboard@x.org' and 'posted' in row['text'] and r['h1']=='Communications hub' and len(r['rows'])==1 and 'Pairings for Saturday' in r['rows'][0] and '5 e-mailed' in r['rows'][0] and 'Pat Prez' in r['rows'][0] and len(rc)==5 and all(x['status']=='sent' for x in rc),(len(sent),row and {k:row[k] for k in ('sent','failed','to_count','sent_by')},r,len(rc)))
    # the Delivery panel: every recipient listed; Check for bounces reads the Microsoft 365 mailbox's NDRs (the fake: an 'ndr' address); the log line follows
    await p1.evaluate("()=>document.querySelector('[data-nt]').click()"); await p1.wait_for_timeout(500)
    r=await p1.evaluate("()=>({sum:document.getElementById('ntDvSum').textContent, rows:[...document.querySelectorAll('#ntDvList .mr')].map(x=>x.textContent.replace(/\\s+/g,' ').trim())})")
    bad+=check('the Delivery panel: 5 e-mailed, each recipient with a Sent chip',r['sum'].startswith('5 e-mailed') and len(r['rows'])==5 and all(x.endswith('Sent') for x in r['rows']) and any(x.startswith('Ed Ndr') for x in r['rows']),r)
    # an opened pixel (the mail-open function, here a direct row update) + the bounce check
    rc_ann=next(x for x in rc if x['email']=='ann@x.org'); rc_ann.update(opens=1,opened_at='2026-12-01T20:00:00Z')
    await p1.evaluate("()=>document.getElementById('ntDvBounce').click()"); await p1.wait_for_timeout(700)
    r=await p1.evaluate("()=>({sum:document.getElementById('ntDvSum').textContent, chips:[...document.querySelectorAll('#ntDvList .chip')].map(x=>x.textContent), opened:[...document.querySelectorAll('#ntDvList .mr')].filter(x=>x.textContent.includes('opened')).length})")
    rcb=next(x for x in fdb._rows('notice_recipients') if x['email']=='ed.ndr@x.org')
    bad+=check('Check for bounces: Ed’s address came back as undeliverable → Bounced with the reason; Ann’s open counted; the summary reads 5 e-mailed · 1 bounced · 1 opened',rcb['status']=='bounced' and 'Undeliverable' in rcb['error'] and r['sum'].startswith('5 e-mailed') and '1 bounced' in r['sum'] and '1 opened' in r['sum'] and r['chips'].count('Bounced')==1 and r['chips'].count('Sent')==4 and r['opened']==1,(rcb['status'],r))
    await p1.evaluate("()=>{ document.getElementById('dSave').click(); }"); await p1.wait_for_timeout(300)
    await p1.evaluate("()=>{ document.getElementById('ntBack').click(); }"); await p1.wait_for_timeout(300)
    r=await p1.evaluate("()=>{ NT.deliv=null; NT.delivAt=0; return ntDelivLoad(true).then(()=>{ render(); return [...document.querySelectorAll('[data-nt]')].map(t=>t.textContent.replace(/\\s+/g,' ').trim())[0]; }); }")
    bad+=check('the log line carries the delivery figures','5 e-mailed' in r and '1 bounced' in r and '1 opened' in r,r)
    await p1.evaluate("()=>document.querySelector('[data-nt]').click()"); await p1.wait_for_timeout(300)
    # read it again; Send again reopens the composer with the content
    await p1.evaluate("()=>document.querySelector('[data-nt]').click()"); await p1.wait_for_timeout(300)
    r=await p1.evaluate("()=>{ const t=document.getElementById('dTitle').textContent; document.getElementById('dSave').click(); return new Promise(res=>setTimeout(()=>res({t, h1:document.querySelector('#main h1').textContent, sub:ntSub.value, ed:document.getElementById('ntEd').innerHTML}),300)); }")
    bad+=check('a sent notice opens to read; Send again brings its subject and body back into the composer',r['t']=='Pairings for Saturday' and r['h1']=='New notice' and r['sub']=='Pairings for Saturday' and 'posted' in r['ed'],r)
    await p1.evaluate("()=>{ document.getElementById('ntBack').click(); }"); await p1.wait_for_timeout(300)
    # ---- 1b. BAND: connected on Settings → Communications — the sign-in popup hands its code back, the band is picked
    r=await p1.evaluate("()=>{ go('settings'); return new Promise(res=>setTimeout(()=>{ [...document.querySelectorAll('.tab')].find(x=>x.textContent==='Communications').click(); setTimeout(()=>{ const c=[...document.querySelectorAll('.card')].find(x=>(x.querySelector('h2')||{}).textContent==='BAND'); res({card:!!c, txt:c&&c.textContent.replace(/\\s+/g,' ').trim(), connect:!!document.getElementById('bdConnect')}); },900); },400)); }")
    bad+=check('Settings → Communications has a BAND card: not connected, Connect BAND offered (Flagstick’s app is on file)',r['card'] and 'Not connected' in r['txt'] and r['connect'],r)
    await p1.evaluate("()=>{ window.__opened=null; window.open=(u)=>{ window.__opened=u; return {closed:false,close(){}}; }; document.getElementById('bdConnect').click(); setTimeout(()=>window.postMessage({bandcb:true,code:'code-ok'},'*'),100); }"); await p1.wait_for_timeout(900)
    r=await p1.evaluate("()=>({url:window.__opened, drawer:document.getElementById('dTitle').textContent, opts:[...document.querySelectorAll('#bdPick option')].map(o=>o.textContent)})")
    bad+=check('Connect BAND opens auth.band.us with the house client id and our redirect; the code from the popup is swapped for a token and the account’s bands are offered',r['url'].startswith('https://auth.band.us/oauth2/authorize?response_type=code&client_id=123456&redirect_uri=') and 'bandcb%3D1' in r['url'] and r['drawer']=='Which band?' and r['opts']==['Golf Club · 100 members','Baseball team · 32 members'],r)
    await p1.evaluate("()=>document.getElementById('dSave').click()"); await p1.wait_for_timeout(700)
    brow=next((x for x in fdb._rows('integrations') if x['scope']=='wccc' and x['provider']=='band'),None)
    r=await p1.evaluate("()=>{ const c=[...document.querySelectorAll('.card')].find(x=>(x.querySelector('h2')||{}).textContent==='BAND'); return c&&c.textContent.replace(/\\s+/g,' ').trim(); }")
    bad+=check('the band is chosen: the token and the band on the MGA’s own row (never the hub), the card reads connected and posting to Golf Club',brow and brow['org']=='mga' and brow['data']['band_key']=='AzIEz54gxWeSAB_nwygZ84' and brow['data']['access_token'].startswith('tok-') and brow['status']=='ok' and 'Jordan Lee' in r and 'Golf Club' in r and 'Connected' in r,(brow and brow['label'],r))
    # ---- 1c. one notice on every channel: the e-mail, a shorter text of its own, the BAND post
    r=await p1.evaluate("()=>{ go('notices'); return new Promise(res=>setTimeout(()=>{ document.getElementById('ntNew').click(); setTimeout(()=>res({kpi:[...document.querySelectorAll('.kpi .v')].map(x=>x.textContent)}),300); },500)); }")
    r=await p1.evaluate("""()=>{ ntSub.value='Thursday night golf'; ntSub.dispatchEvent(new Event('input')); const ed=document.getElementById('ntEd'); ed.innerHTML='<p>Sign-up is <b>open</b> for Thursday. <a href="https://wccc.flagstickhub.com/mga">Sign up here</a></p>'; ed.dispatchEvent(new Event('input'));
      ['ntCh_sms','ntCh_band'].forEach(id=>{ const c=document.getElementById(id); c.checked=true; c.dispatchEvent(new Event('change')); });
      document.getElementById('ntSmsFromMail').click(); const sms=document.getElementById('ntSms').value; document.getElementById('ntSms').value='Thursday night sign-up is open — https://wccc.flagstickhub.com/mga'; document.getElementById('ntSms').dispatchEvent(new Event('input'));
      return {sms, smsBox:document.getElementById('ntSmsBox').hidden, bandBox:document.getElementById('ntBandBox').hidden, prev:document.getElementById('ntSmsPrev').textContent, cnt:document.getElementById('ntSmsCount').textContent, count:document.getElementById('ntCount').textContent, ph:document.getElementById('ntBand').placeholder}; }""")
    bad+=check('ticking Text message and BAND opens their own boxes: the text starts from the e-mail (subject + first line) and is written separately with the prefix preview; the count names every channel',not r['smsBox'] and not r['bandBox'] and r['sms'].startswith('Thursday night golf Sign-up is open for Thursday.') and r['prev'].startswith('MGA: Thursday night sign-up') and '1 text' in r['cnt'] and r['count']=='5 by e-mail · 1 by text (1 have not said yes) (4 without a mobile) · one post in Golf Club.' and 'empty' in r['ph'],r)
    await p1.evaluate("()=>document.getElementById('ntPrev').click()"); await p1.wait_for_timeout(300)
    r=await p1.evaluate("()=>{ const t=document.getElementById('dBody').textContent; const f=!!document.querySelector('#dBody iframe'); document.getElementById('dSave').click(); return {t:t.replace(/\\s+/g,' '),f}; }")
    bad+=check('the preview shows all three: the branded e-mail, the text with the prefix, the BAND post built from the subject, the e-mail’s text and the signature',r['f'] and 'MGA: Thursday night sign-up is open' in r['t'] and 'BAND post in Golf Club' in r['t'] and 'Thursday night golf Sign-up is open for Thursday. Sign up here' in r['t'] and '— Pat Prez President, Men’s Golf Association' in r['t'],r['t'][:400])
    await p1.evaluate("()=>document.getElementById('ntSend').click()"); await p1.wait_for_function("()=>!NT.draft",timeout=8000); await p1.wait_for_timeout(500)
    row=next((x for x in fdb._rows('notices') if x.get('org')=='mga' and x['subject']=='Thursday night golf'),None)
    texts=[x for x in fdb._rows('sms_messages') if x['dir']=='out' and x.get('org')=='mga']
    r=await p1.evaluate("()=>({rows:[...document.querySelectorAll('[data-nt]')].map(t=>t.textContent.replace(/\\s+/g,' ').trim()), chips:[...document.querySelectorAll('[data-nt] .chip')].map(c=>c.textContent)})")
    bad+=check('Send: 4 e-mails, one text to the one who said yes with the organization’s name in front, one post in the band with a push; one row with the channels, each message and the per-channel results; the log shows a chip per channel',
      len([m for m in fdb.mails if m.get('broadcast') and m['subject']=='Thursday night golf'])==5 and len(texts)==1 and texts[0]['to_n']=='+18065000001' and texts[0]['body']=='MGA: Thursday night sign-up is open — https://wccc.flagstickhub.com/mga' and len(fdb.band_posts)==1 and fdb.band_posts[0]['org']=='mga' and fdb.band_posts[0]['do_push'] and fdb.band_posts[0]['content'].startswith('Thursday night golf\n\nSign-up is open for Thursday. Sign up here') and '— Pat Prez' in fdb.band_posts[0]['content']
      and row and row['channels']==['email','sms','band'] and row['kind']=='email+sms+band' and row['results']['email']['sent']==5 and row['results']['sms']=={'sent':1,'skipped':1,'failed':0} and row['results']['band']['post_key'] and row['results']['band']['band_name']=='Golf Club' and row['sms_text'].startswith('Thursday night sign-up') and row['band_text'].startswith('Thursday night golf') and row['sent']==7 and row['failed']==0
      and r['chips'][:3]==['E-mail','Text','BAND'] and '1 texted · 1 skipped' in r['rows'][0] and 'posted to Golf Club' in r['rows'][0],(row and {k:row.get(k) for k in ('channels','sent','failed','results')},len(texts),len(fdb.band_posts),r))
    await p1.evaluate("()=>document.querySelector('[data-nt]').click()"); await p1.wait_for_timeout(300)
    r=await p1.evaluate("()=>{ const k=document.getElementById('dKicker')?document.getElementById('dKicker').textContent:''; const t=document.getElementById('dBody').textContent.replace(/\\s+/g,' '); document.getElementById('dSave').click(); return new Promise(res=>setTimeout(()=>res({k,t, ch:[...document.querySelectorAll('#ntChs input')].map(c=>c.checked), sms:document.getElementById('ntSms').value, band:document.getElementById('ntBand').value.slice(0,19)}),300)); }")
    bad+=check('read again shows the e-mail, the text and the BAND post with what each did; Send again brings all three channels and texts back',r['k']=='E-mail · Text · BAND' and 'Text message · 1 sent · 1 skipped' in r['t'] and 'BAND · posted to Golf Club' in r['t'] and r['ch']==[True,True,True] and r['sms'].startswith('Thursday night sign-up') and r['band']=='Thursday night golf',r)
    await p1.evaluate("()=>{ document.getElementById('ntBack').click(); }"); await p1.wait_for_timeout(300)
    # ---- 2. Settings → Communications tab holds the sender set-up
    r=await p1.evaluate("()=>{ go('settings'); return new Promise(res=>setTimeout(()=>{ const tabs=[...document.querySelectorAll('.tab')].map(t=>t.textContent); const t=[...document.querySelectorAll('.tab')].find(x=>x.textContent==='Communications'); t&&t.click(); setTimeout(()=>res({tabs, h1:document.querySelector('#main h1').textContent, kv:[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim()).slice(0,2)}),700); },400)); }")
    bad+=check('Settings has a Communications tab with the e-mail and texting set-up','Communications' in r['tabs'] and r['h1']=='Settings' and any(x.startswith('Sending from') for x in r['kv']),r)
    # ---- 3. the club hub has the same hub under Membership, over the whole directory
    fdb.me='u-pro@wccc.org'
    c2=await b.new_context(); await cloud(c2,fdb)
    p2,e2=await open_page(c2,'?org=club&tenant=wccc')
    r=await p2.evaluate("()=>{ go('notices'); return new Promise(res=>setTimeout(()=>{ document.getElementById('ntNew').click(); setTimeout(()=>res({h1:document.querySelector('#main h1').textContent, sec:[...document.querySelectorAll('#nav .navsec')].map(x=>x.textContent.trim()), count:document.getElementById('ntCount').textContent, name:NT.draft.sig.name, title:NT.draft.sig.title, band:document.getElementById('ntCh_band').disabled}),300); },600)); }")
    bad+=check('the club hub: Communications hub under Membership, the whole directory as the audience; staff sign as Staff; the MGA’s band is not the club’s',r['h1']=='New notice' and r['count']=='4 by e-mail.' and r['title']=='Staff' and r['band'] and not e2,(r,e2))
    await b.close()
  print('ALL OK' if not bad else '%d FAILED'%bad); sys.exit(1 if bad else 0)
asyncio.run(main())
