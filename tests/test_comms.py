"""Communications against the fake (comms-setup.sql, the sms / sms-inbound / mail functions in miniature).
Run: python3 tests/test_comms.py
Checks: the Communications page on the club hub (e-mail from Flagstick by default); the club verifies its own domain
through Flagstick's mailer (DNS records → verified) and allows its organizations to use it; the MGA picks the club's
domain and its mail resolves to the club's sender with the MGA's name — and falls back to Flagstick once the club turns
the consent off; texting: the club buys a number, submits the verification, it is approved; the directory editor's
Texts OK records consent; a send goes to the consented members only, prefixed with the organization's name; the MGA
texts from the club's number with its own prefix; a reply is routed to the organization that last texted the phone and
answered from the thread; STOP opts the phone out and the next send skips it; a club with no number of its own texts
from the house number; an unknown phone lands in Flagstick's inbox and is routed by hand; a phone two clubs know gets
the prompt and a digit routes it; the member turns texts on from the portal."""
import asyncio,sys,json
from playwright.async_api import async_playwright
from _harness import FakeDB,cloud,page
def check(label,ok,r,errs=None):
    print(('OK  ' if ok else 'FAIL'),label,r,errs or ''); return 0 if ok else 1
def club_doc(name,short,members,orgs):
    return {'v':2,'id':'club','kind':'club','name':name,'short':short,'members':members,'orgs':orgs,'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[],'_rev':2,'_w':'x','_at':1}
def org_doc(id,name,short,ids):
    return {'v':2,'id':id,'kind':'association','name':name,'short':short,'memberships':[{'id':i,'status':'Active','joined':'2026-01-01'} for i in ids],'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[{'id':'t1','name':'Member-Member','season':'2026','days':2,'startDate':'2026-10-02','field':[{'id':'f1','memberId':'p1','team':1},{'id':'f2','memberId':'p2','team':1}]}],'_rev':2,'_w':'x','_at':1}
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
  fdb.seed_tenant('pines','The Pines Golf Club',{'golf':True},login_email='gm@pines.org')
  people=[{'id':'p1','first':'Ann','last':'Able','email':'ann@x.org','phone':'(806) 500-0001','status':'Active'},{'id':'p2','first':'Bo','last':'Baker','email':'bo@x.org','phone':'806-500-0002','status':'Active'},{'id':'p3','first':'Cy','last':'Cole','email':'cy@x.org','phone':'8065000003','status':'Active'},{'id':'p4','first':'Di','last':'Dunn','email':'di@x.org','phone':'','status':'Active'},{'id':'p5','first':'Flo','last':'Fox','email':'flo@x.org','phone':'(806) 500-0005','status':'Active'}]
  fdb.seed('mga_hub','club',club_doc('Walnut Creek Country Club','WCCC',people,[{'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA'}]))
  fdb.seed('mga_hub','mga',org_doc('mga','Men’s Golf Association','MGA',['p1','p2','p3']))
  fdb.seed('mga_hub','club',club_doc('The Pines Golf Club','Pines',[{'id':'q1','first':'Flo','last':'Fox','email':'flo@x.org','phone':'(806) 500-0005','status':'Active'},{'id':'q2','first':'Ed','last':'Eng','email':'ed@x.org','phone':'(806) 500-0009','status':'Active'}],[]),tenant='pines')
  fdb.seed_login('pro@wccc.org','wccc','staff',name='Head Pro'); fdb.seed_login('gm@pines.org','pines','staff',name='GM'); fdb.seed_login('mgaboard@x.org','wccc','org',['mga'],manage=True,name='MGA President')
  fdb.seed_login('zach@flagstick.test',admin=True,name='Zach'); fdb.seed_login('ann@x.org',name='Ann Able')
  # Flagstick's house number, verified
  fdb._rows('sms_numbers').append({'id':'n-house','tenant':None,'number':'+18335550000','sid':'PN0','kind':'tollfree','status':'verified','verification_sid':'HH0','verification':{},'note':'','created_at':'2026-11-01T00:00:00Z','updated_at':'2026-11-01T00:00:00Z'})
  async with async_playwright() as pw:
    b=await pw.chromium.launch()
    # ---- 1. the club hub: Communications
    fdb.me='u-pro@wccc.org'
    c1=await b.new_context(); await cloud(c1,fdb)
    p1,e1=await open_page(c1,'?org=club&tenant=wccc')
    r=await p1.evaluate("()=>{ go('comms'); return new Promise(res=>setTimeout(()=>res({h1:document.querySelector('#main h1').textContent, nav:[...document.querySelectorAll('#nav [data-go]')].map(b=>b.dataset.go).includes('notices'), kv:[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())}),900)); }")
    bad+=check('the club hub has Communications (a Settings tab): e-mail from Flagstick, texting from the house number, consent counted',r['h1']=='Settings' and r['nav'] and any(x.startswith('Sending fromFlagstick') for x in r['kv']) and any('Flagstick’s house number' in x for x in r['kv']) and any(x.startswith('Consent0 of 4') for x in r['kv']) and not e1,r,e1)
    # the club's own domain through Flagstick's mailer: add → DNS records → verify → share with the organizations
    await p1.evaluate("""()=>{ document.getElementById('cmMail').click(); document.querySelector('#mlMode [data-v=resend]').click(); mlDom.value='walnutcreekcc.com'; document.getElementById('mlDomAdd').click(); }"""); await p1.wait_for_timeout(500)
    r=await p1.evaluate("()=>({rows:document.querySelectorAll('#mlDns .mr').length-1, from:mlF.value, status:MAILS.row.domain_status})")
    bad+=check('Add domain: Resend’s DNS records appear, the from address is suggested',r['rows']==2 and r['from']=='noreply@walnutcreekcc.com' and r['status']=='pending',r)
    fdb.domain_ok=True
    await p1.evaluate("""()=>{ mlN.value='Walnut Creek Country Club'; mlF.value='office@walnutcreekcc.com'; mlR.value='office@walnutcreekcc.com'; mlShare.checked=true; document.getElementById('dSave').click(); }"""); await p1.wait_for_timeout(500)
    await p1.evaluate("()=>{ document.getElementById('cmMail').click(); document.getElementById('mlDomChk').click(); }"); await p1.wait_for_timeout(400); await p1.evaluate("()=>document.getElementById('dSave').click()"); await p1.wait_for_timeout(500)
    row=next(x for x in fdb._rows('mail_settings') if x['tenant']=='wccc' and x['org']=='club')
    r=await p1.evaluate("()=>[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())")
    bad+=check('the club sends from its own verified domain and lets its organizations use it',row['mode']=='own' and row['share_domain'] and row['domain_status']=='verified' and row['from_email']=='office@walnutcreekcc.com' and any('May send from this domain' in x for x in r) and any('Verified' in x for x in r),(row['mode'],row['share_domain'],row['domain_status']))
    # ---- 2. the MGA: the club's domain, then the club withdraws the consent
    fdb.me='u-mgaboard@x.org'
    c2=await b.new_context(); await cloud(c2,fdb)
    p2,e2=await open_page(c2,'?org=mga&tenant=wccc',ready="()=>cloudReady&&db&&db.id==='mga'"); p2.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await p2.evaluate("()=>go('comms')"); await p2.wait_for_timeout(900)
    await p2.evaluate("""()=>{ document.getElementById('cmMail').click(); document.querySelector('#mlMode [data-v=club]').click(); mlCN.value='Walnut Creek MGA'; mlCF.value='mga@walnutcreekcc.com'; mlCR.value='president@wcccmga.org'; document.getElementById('dSave').click(); }"""); await p2.wait_for_timeout(500)
    r=await p2.evaluate("async()=>{ const r=await sendMail({to:'ann@x.org',subject:'Test',text:'hi'}); return {r, kv:[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())}; }")
    m=fdb.mails[-1]
    bad+=check('the MGA sends from the club’s domain with its own name and reply-to',r['r'].get('from')=='mga@walnutcreekcc.com' and r['r'].get('viaClub') and m['resolved_from']=='mga@walnutcreekcc.com' and any('the club’s domain' in x for x in r['kv']) and not e2,(r['r'],e2))
    r=await p2.evaluate("""()=>{ document.getElementById('cmMail').click(); mlCF.value='mga@gmail.com'; document.getElementById('dSave').click(); return document.getElementById('toast').textContent; }""")
    bad+=check('an address off the club’s domain is refused','must be on the club’s domain' in r,r); await p2.evaluate("()=>closeDrawer()")
    row['share_domain']=False
    r=await p2.evaluate("async()=>{ await mailLoadAll(true); render(); await new Promise(r=>setTimeout(r,200)); const r2=await sendMail({to:'ann@x.org',subject:'Test',text:'hi'}); return {r:r2, kv:[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())}; }")
    bad+=check('the club withdraws the consent: the MGA falls back to Flagstick’s house address and the page says why',r['r'].get('from')=='statements@flagstickhub.com' and not r['r'].get('viaClub') and any('has not allowed' in x for x in r['kv']),r['r'])
    row['share_domain']=True
    # ---- 3. texting: the club gets its own number (the fake's signed-in user is global: back to the pro)
    fdb.me='u-pro@wccc.org'
    await p1.evaluate("()=>{ render(); }"); await p1.wait_for_timeout(200)
    p1.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await p1.evaluate("()=>document.getElementById('cmBuy').click()"); await p1.wait_for_function("()=>SMS.numbers&&SMS.numbers.some(n=>n.tenant==='wccc')",timeout=8000); await p1.wait_for_timeout(300)
    await p1.evaluate("""()=>{ document.getElementById('cmTfv').click(); tfEin.value='75-1234567'; tfW.value='https://walnutcreekcc.com'; tfA1.value='1 Club Way'; tfCity.value='Mansfield'; tfSt.value='TX'; tfZip.value='76063'; tfCF.value='Head'; tfCL.value='Pro'; tfCE.value='pro@wccc.org'; document.getElementById('dSave').click(); }"""); await p1.wait_for_timeout(500)
    n=next(x for x in fdb._rows('sms_numbers') if x.get('tenant')=='wccc')
    r=await p1.evaluate("()=>[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())")
    bad+=check('Get our own number → the verification form → pending',n['status']=='pending' and n['verification']['submitted']['business_name']=='Walnut Creek Country Club' and n['verification']['submitted']['ein']=='75-1234567' and any('Verification pending' in x for x in r) and any('texts move to it when approved' in x for x in r),(n['status'],r[-1] if r else r))
    fdb.tfv_ok=True
    await p1.evaluate("()=>document.getElementById('cmTfvStatus').click()"); await p1.wait_for_function("()=>SMS.numbers.find(n=>n.tenant==='wccc').status==='verified'",timeout=8000); await p1.wait_for_timeout(300)
    r=await p1.evaluate("()=>[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())")
    bad+=check('approved: the club texts from its own number',any('the club’s own number' in x for x in r),r[:2])
    # consent from the directory editor (staff), then a send to everyone who said yes
    await p1.evaluate("""()=>{ go('members'); return new Promise(res=>setTimeout(res,400)); }""")
    for pid in ('p1','p2'):
        await p1.evaluate("(pid)=>{ editMember(personById(pid)); }",pid); await p1.wait_for_timeout(200)
        await p1.evaluate("()=>{ document.getElementById('mfSms').checked=true; document.getElementById('dSave').click(); }"); await p1.wait_for_timeout(400)
    cons=sorted((c['phone'],c['status'],c['source']) for c in fdb._rows('sms_consent'))
    bad+=check('Texts OK on two directory records → two consent rows from staff',cons==[('+18065000001','in','staff'),('+18065000002','in','staff')],cons)
    await p1.evaluate("()=>go('comms')"); await p1.wait_for_timeout(900)
    await p1.evaluate("""()=>{ document.getElementById('cmSend').click(); smB.value='The course opens at 8 tomorrow.'; document.getElementById('dSave').click(); }"""); await p1.wait_for_timeout(600)
    outs=[m for m in fdb._rows('sms_messages') if m['dir']=='out' and m.get('template')!='optin']
    conf=[m for m in fdb._rows('sms_messages') if m.get('template')=='optin']
    bad+=check('each opt-in got a confirmation text at once, from the club’s number',len(conf)==2 and all(m['from_n']=='+18335550001' and m['body'].startswith('WCCC: You\'re signed up for texts from WCCC') and 'STOP' in m['body'] for m in conf),[(m['to_n'],m['body']) for m in conf])
    r=await p1.evaluate("()=>({toast:document.getElementById('toast').textContent, rows:document.querySelectorAll('[data-th]').length})")
    bad+=check('Send a text: the two who said yes get it with the club’s prefix from the club’s number; Cy (no consent) is skipped',len(outs)==2 and all(m['body']=='WCCC: The course opens at 8 tomorrow.' and m['from_n']==n['number'] and m['org']=='club' for m in outs) and sorted(m['to_n'] for m in outs)==['+18065000001','+18065000002'] and 'Sent to 2' in r['toast'] and r['rows']==4,(len(outs),r))
    # ---- 4. the MGA texts from the club's number with its own prefix; a reply routes to the MGA; the thread; STOP
    fdb.me='u-mgaboard@x.org'
    await p2.evaluate("async()=>{ await smsLoad(true); render(); }"); await p2.wait_for_timeout(300)
    await p2.evaluate("""()=>{ document.getElementById('cmSend').click(); document.querySelector('#smTo [data-v=field]').click(); smB.value='Pairings are posted.'; document.getElementById('dSave').click(); }"""); await p2.wait_for_timeout(600)
    outs=[m for m in fdb._rows('sms_messages') if m['dir']=='out' and m['org']=='mga']
    bad+=check('the MGA texts a tournament’s field from the club’s number with “MGA:” in front',len(outs)==2 and all(m['body']=='MGA: Pairings are posted.' and m['from_n']==n['number'] for m in outs),[(m['to_n'],m['body']) for m in outs])
    twiml=fdb.sms_inbound('+18065000001',n['number'],'Can I move to the afternoon?')
    inb=[m for m in fdb._rows('sms_messages') if m['dir']=='in'][-1]
    bad+=check('Ann’s reply is filed under the MGA (the last to text her), on her record, as a new message',twiml=='' and inb['tenant']=='wccc' and inb['org']=='mga' and inb['person_id']=='p1' and inb['raw'].get('routed')=='thread' and not inb['read_at'],(inb['org'],inb['raw']))
    await p2.evaluate("async()=>{ await smsLoad(true); render(); }"); await p2.wait_for_timeout(300)
    r=await p2.evaluate("()=>({unread:document.querySelector('.cardhead .muted b')&&document.querySelector('.cardhead .muted b').textContent, first:document.querySelector('[data-th] b').textContent})")
    bad+=check('the MGA inbox shows one new reply from Ann',r['unread']=='1' and r['first']=='Ann Able',r)
    await p2.evaluate("()=>{ document.querySelector('[data-th]').click(); }"); await p2.wait_for_timeout(300)
    await p2.evaluate("()=>{ thReply.value='Sure, 1:10 works.'; document.getElementById('thSend').click(); }"); await p2.wait_for_timeout(600)
    rep=[m for m in fdb._rows('sms_messages') if m.get('reply_to')==inb['id']]
    bad+=check('a reply from the thread goes back from the same number with the MGA prefix and marks the message read',len(rep)==1 and rep[0]['body']=='MGA: Sure, 1:10 works.' and rep[0]['to_n']=='+18065000001' and rep[0]['from_n']==n['number'] and inb['read_at'],rep and rep[0]['body'])
    await p2.evaluate("()=>closeDrawer()")
    fdb.sms_inbound('+18065000002',n['number'],'STOP')
    c2row=next(c for c in fdb._rows('sms_consent') if c['phone']=='+18065000002')
    await p2.evaluate("""async()=>{ await smsLoad(true); render(); document.getElementById('cmSend').click(); smB.value='Second notice.'; document.getElementById('dSave').click(); }"""); await p2.wait_for_timeout(600)
    outs=[m for m in fdb._rows('sms_messages') if m['dir']=='out' and m['body']=='MGA: Second notice.']
    r=await p2.evaluate("()=>document.getElementById('toast').textContent")
    bad+=check('STOP opts Bo out by keyword; the next send skips him',c2row['status']=='out' and c2row['source']=='keyword' and [m['to_n'] for m in outs]==['+18065000001'] and 'Sent to 1' in r,(c2row['status'],r))
    # ---- 5. a club with no number of its own texts from the house number; unknown and ambiguous phones
    fdb.me='u-gm@pines.org'
    c3=await b.new_context(); await cloud(c3,fdb)
    p3,e3=await open_page(c3,'?org=club&tenant=pines'); p3.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await p3.evaluate("()=>{ go('comms'); }"); await p3.wait_for_timeout(900)
    await p3.evaluate("(pid)=>{ editMember(personById(pid)); }",'q2'); await p3.wait_for_timeout(300)
    r=await p3.evaluate("""async()=>{ const c=document.getElementById('mfSms'), t=document.getElementById('mfSmsBox').textContent.replace(/\\s+/g,' '); const ui={off:!c.checked&&c.disabled, says:/Flagstick Golf/.test(t)&&/START/.test(t)&&/555-0000/.test(t)}; closeDrawer();
      const x=await smsFn({action:'consent',ok:true,phone:'+18065000009',person_id:'q2',source:'staff'}); return Object.assign(ui,{err:x.error||''}); }""")
    bad+=check('on Flagstick’s number the office cannot sign a golfer up: the editor’s Texts line is off and says how a golfer signs up (Flagstick’s forms, or START to the number), and the server refuses a staff opt-in',r['off'] and r['says'] and 'signs up' in r['err'] and not [c for c in fdb._rows('sms_consent') if c['tenant']=='pines'],r)
    fdb.sms_inbound('+18065000009','+18335550000','START')
    c9=[(c['status'],c['source']) for c in fdb._rows('sms_consent') if c['tenant']=='pines' and c['phone']=='+18065000009']
    bad+=check('Ed texts START to Flagstick’s number: his consent is recorded for the club that knows his phone, by keyword',c9==[('in','keyword')],c9)
    await p3.evaluate("""async()=>{ await smsLoad(true); go('comms'); return new Promise(res=>setTimeout(res,600)); }""")
    r=await p3.evaluate("""()=>{ const kv=[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim()); document.getElementById('cmSend').click(); const d=document.querySelector('.drawer')||document.body;
      return {kv, pick:!!document.getElementById('smHT'), opts:[...document.querySelectorAll('#smHT option')].map(o=>o.value), free:(x=>!x||x.offsetParent===null)(document.getElementById('smB')), blanks:['smHEvF','smHLkF','smHWhF','smHMoF'].map(id=>document.getElementById(id).offsetParent!==null), note:/Flagstick Golf/.test(d.textContent)}; }""")
    bad+=check('on the house number the page says every text starts “Flagstick Golf:” and Send a text is a pick of Flagstick’s notices — no box to type in, no BAND invite in the list',any('Flagstick Golf:' in x for x in r['kv']) and r['pick'] and r['free'] and r['note'] and r['blanks']==[True,True,False,False] and r['opts']==['tee','pairings','scoring','reg','results','statement','dues'],r)
    await p3.evaluate("""()=>{ const set=(id,v)=>{ const e=document.getElementById(id); e.value=v; e.dispatchEvent(new Event('change')); }; set('smHT','tee'); set('smHD','2026-12-12'); set('smHTm','10:00'); document.getElementById('dSave').click(); }"""); await p3.wait_for_timeout(700)
    outs=[m for m in fdb._rows('sms_messages') if m['dir']=='out' and m.get('tenant')=='pines' and m.get('template')!='optin']
    bad+=check('the Pines notice goes from Flagstick’s number as Flagstick Golf, in Flagstick’s words, naming the club',len(outs)==1 and outs[0]['from_n']=='+18335550000' and outs[0]['template']=='tee' and outs[0]['body']=='Flagstick Golf: Reminder: your tee time at The Pines Golf Club is Saturday, Dec 12 at 10:00 AM.' and not e3,(outs and (outs[0]['from_n'],outs[0]['body']),e3))
    r=await p3.evaluate("""async()=>{ const a=await smsFn({action:'send',to:[{phone:'+18065000009',person_id:'q2'}],body:'Frost delay until 9.'}); const b=await smsFn({action:'send',to:[{phone:'+18065000009',person_id:'q2'}],template:'pairings',vars:{event:'Not a real event',link:'https://pines.flagstickhub.com/rules.html?e=x'}});
      const c=await smsFn({action:'send',to:[{phone:'+18065000009',person_id:'q2'}],template:'statement',vars:{month:'2026-12',link:'https://evil.example.com/pay'}}); return [a.error||'',b.error||'',c.error||'']; }""")
    n5=len([m for m in fdb._rows('sms_messages') if m['dir']=='out' and m.get('tenant')=='pines' and m.get('template')!='optin'])
    bad+=check('the server refuses the rest on the house number: a typed message, an event that is not the club’s, a link off the club’s own pages — nothing goes out',all(r) and 'Flagstick' in r[0] and 'event' in r[1] and 'link' in r[2].lower() and n5==1,(r,n5))
    fdb.sms_inbound('+18065000009','+18335550000','Thanks!')
    inb=[m for m in fdb._rows('sms_messages') if m['dir']=='in'][-1]
    bad+=check('a reply on the house number is routed to the club that texted the phone',inb['tenant']=='pines' and inb['person_id']=='q2' and inb['raw'].get('routed')=='thread',inb['raw'])
    auto=[m for m in fdb._rows('sms_messages') if m.get('template')=='noreply' and m['to_n']=='+18065000009']
    await p3.evaluate("async()=>{ await smsLoad(true); render(); }"); await p3.wait_for_timeout(300)
    await p3.evaluate("()=>{ const t=[...document.querySelectorAll('[data-th]')].find(x=>/Ed Eng/.test(x.textContent)); t.click(); }"); await p3.wait_for_timeout(300)
    r=await p3.evaluate("""async()=>{ const box=document.getElementById('thReply'), btn=document.getElementById('thSend'); const ui={box:!box||box.disabled, btn:!btn||btn.disabled, note:/own number/.test((document.querySelector('.drawer')||document.body).textContent)};
      const m=SMS.msgs.find(x=>x.dir==='in'&&x.body==='Thanks!'); const x=await smsFn({action:'reply',message_id:m.id,body:'You bet.'}); closeDrawer(); return Object.assign(ui,{err:x.error||''}); }""")
    bad+=check('the house number takes no typed reply: the member is told once that it only sends notices, the thread’s reply box is off and the server refuses one',len(auto)==1 and auto[0]['body'].startswith('Flagstick Golf:') and 'notices only' in auto[0]['body'] and r['box'] and r['btn'] and r['note'] and r['err'] and not any(m['body'].endswith('You bet.') for m in fdb._rows('sms_messages')),(auto and auto[0]['body'],r))
    fdb.sms_inbound('+18065000009','+18335550000','One more thing')
    bad+=check('a second text the same day gets no second automatic note',len([m for m in fdb._rows('sms_messages') if m.get('template')=='noreply' and m['to_n']=='+18065000009'])==1,None)
    twiml=fdb.sms_inbound('+18065550123','+18335550000','Who is this?')
    unk=[m for m in fdb._rows('sms_messages') if m['dir']=='in'][-1]
    bad+=check('an unknown phone on the house number waits in Flagstick’s inbox',unk['tenant'] is None and twiml=='',unk['raw'])
    twiml=fdb.sms_inbound('+18065000005','+18335550000','Hello?')   # Flo is on two directories and nobody has texted her
    amb=[m for m in fdb._rows('sms_messages') if m['dir']=='in'][-1]
    bad+=check('a phone two clubs know gets the prompt',amb['tenant'] is None and len(amb['raw'].get('candidates',[]))==2 and twiml.startswith('Flagstick Golf: which club is this for? Reply 1 for'),twiml)
    twiml=fdb.sms_inbound('+18065000005','+18335550000','2')
    bad+=check('a digit routes the waiting text to that club',amb['tenant']==amb['raw']['candidates'][1]['tenant'] and twiml.startswith('Flagstick Golf: Thanks') and 'passed to The Pines Golf Club' in twiml and 'notices only' in twiml,(amb['tenant'],twiml))
    # the Flagstick portal: the unknown one is routed by hand
    fdb.me='u-zach@flagstick.test'; fdb.admin=True
    c4=await b.new_context(); await cloud(c4,fdb)
    pp,ep=await open_page(c4,'?portal=1',ready="()=>PS.tenants&&PS.tenants.length&&OF.loaded")
    await pp.evaluate("()=>{ document.querySelector('[data-pv=comms]').click(); }"); await pp.wait_for_function("()=>PS.cm.house&&PS.cm.inbox",timeout=8000); await pp.wait_for_timeout(300)
    r=await pp.evaluate("()=>({h1:document.querySelector('#main h1').textContent, inbox:document.querySelectorAll('[data-route]').length, kv:[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())})")
    bad+=check('the portal’s Communications: the house number verified, one text waiting',r['h1']=='Communications' and r['inbox']==1 and any('(833) 555-0000' in x and 'Verified' in x for x in r['kv']) and not ep,r,ep)
    await pp.evaluate("()=>{ document.querySelector('[data-route]').click(); opT.value='pines'; document.getElementById('dSave').click(); }"); await pp.wait_for_timeout(600)
    bad+=check('routed by hand to a club',unk['tenant']=='pines',unk['tenant'])
    r=await pp.evaluate("()=>{ openClient('wccc'); return new Promise(res=>setTimeout(()=>res([...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())),300)); }")
    bad+=check('the client record shows the club’s e-mail domain and its verified number',any('office@walnutcreekcc.com' in x and 'verified' in x and 'organizations may use it' in x for x in r) and any(n['number'] in x and 'verified' in x for x in r),[x for x in r if 'mail' in x.lower() or 'Texting' in x])
    # ---- 6. the member portal: Ann turns texts on herself
    fdb.me='u-ann@x.org'; fdb.admin=False
    c5=await b.new_context(); await cloud(c5,fdb)
    pm=await c5.new_page(); errs=[]; pm.on('pageerror',lambda e:errs.append(str(e)))
    await pm.goto(page('member.html')+'?tenant=wccc'); await pm.wait_for_function("()=>typeof ME!=='undefined'&&ME&&ME.member",timeout=15000); await pm.wait_for_timeout(500)
    r=await pm.evaluate("()=>({has:!!document.getElementById('smsTog'), txt:document.getElementById('smsTog')&&document.getElementById('smsTog').textContent, state:ME.sms&&ME.sms.status})")
    bad+=check('the portal shows Ann her texting state (on, from the staff tick)',r['has'] and r['txt']=='Turn off' and r['state']=='in' and not errs,r,errs)
    await pm.evaluate("()=>document.getElementById('smsTog').click()"); await pm.wait_for_function("()=>ME.sms.status==='out'",timeout=8000)
    c1row=next(c for c in fdb._rows('sms_consent') if c['phone']=='+18065000001' and c['tenant']=='wccc')
    bad+=check('she turns them off: the consent row flips to out, source portal',c1row['status']=='out' and c1row['source']=='portal',(c1row['status'],c1row['source']))
    # ---- 7. API keys entered in the software (integrations-setup.sql): no Render / Supabase secret per club
    fdb.twilio=False   # the function has no TWILIO_* secrets any more: everything comes from the integrations table
    fdb.me='u-zach@flagstick.test'; fdb.admin=True
    await pp.evaluate("()=>{ PS.cm.house=null; document.querySelector('[data-pv=comms]').click(); }"); await pp.wait_for_function("()=>PS.cm.house&&PS.cm.keys",timeout=8000); await pp.wait_for_timeout(300)
    r=await pp.evaluate("()=>[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())")
    bad+=check('the portal’s API keys card: nothing entered, the house number reads not configured',any(x.startswith('Resend (e-mail)Not entered') for x in r) and any(x.startswith('Twilio (texting)Not entered') for x in r) and any('TwilioNot configured' in x and 'API keys above' in x for x in r),r)
    await pp.evaluate("()=>{ document.querySelector('[data-key=resend]').click(); ik_api_key.value='re_badkey_0000'; document.getElementById('dSave').click(); }"); await pp.wait_for_timeout(500)
    k=next((x for x in fdb._rows('integrations') if x['scope']=='flagstick' and x['provider']=='resend'),None)
    bad+=check('a Resend key that fails the live check is kept and marked failed, with the provider’s word',k and k['status']=='failed' and 'refused' in k['message'] and k['label']=='re_…0000',k)
    await pp.evaluate("()=>{ document.querySelector('[data-key=resend]').click(); ik_api_key.value='re_live_7Hq2ab12'; document.getElementById('dSave').click(); }"); await pp.wait_for_timeout(500)
    await pp.evaluate("()=>{ document.querySelector('[data-key=twilio]').click(); ik_account_sid.value='AC'+'0123456789abcdef'.repeat(2); ik_auth_token.value='tok_0123456789abcdef'; document.getElementById('dSave').click(); }"); await pp.wait_for_timeout(600)
    r=await pp.evaluate("()=>[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())")
    keys={(x['scope'],x['provider']):x for x in fdb._rows('integrations')}
    bad+=check('the house keys are in: Resend and Twilio connected, the house number configured again, only the masked label on the page',keys[('flagstick','resend')]['status']=='ok' and keys[('flagstick','twilio')]['status']=='ok' and any('Resend (e-mail)re_…ab12 Connected' in x for x in r) and any('Twilio (texting)AC…cdef Connected' in x for x in r) and any('TwilioConnected' in x for x in r) and 're_live_7Hq2ab12' not in ' '.join(r) and 'tok_0123' not in ' '.join(r),r)
    # the MGA board: its own Microsoft 365 — the secret goes through the function, never into mail_settings
    fdb.me='u-mgaboard@x.org'; fdb.admin=False
    c7=await b.new_context(); await cloud(c7,fdb)
    p7,e7=await open_page(c7,'?org=mga&tenant=wccc')
    await p7.evaluate("()=>go('comms')"); await p7.wait_for_function("()=>MAILS.allLoaded&&INTEG.loaded&&!INTEG.loading",timeout=8000); await p7.wait_for_timeout(200)
    await p7.evaluate("""()=>{ document.getElementById('cmMail').click(); document.querySelector('#mlMode [data-v=m365]').click(); mlBox.value='board@wcccmga.org'; mlT.value='tenant-guid'; mlC.value='client-guid'; mlS.value='bad-secret-9f3Q'; mlN.value='WCCC MGA'; mlF.value='board@wcccmga.org'; document.getElementById('dSave').click(); }"""); await p7.wait_for_timeout(600)
    ms=next(x for x in fdb._rows('mail_settings') if x['tenant']=='wccc' and x['org']=='mga'); k=next((x for x in fdb._rows('integrations') if x['scope']=='wccc' and x['org']=='mga' and x['provider']=='m365'),None)
    bad+=check('the secret is on the server, not on the mail row; the ids are; Microsoft refused this one',k and k['data']['secret']=='bad-secret-9f3Q' and k['status']=='failed' and 'Invalid client secret' in k['message'] and ms['m365_secret'] is None and ms['m365_tenant']=='tenant-guid' and ms['provider']=='m365' and ms['mode']=='own',(k and k['status'],ms))
    r=await p7.evaluate("()=>[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())")
    bad+=check('the page says so',any(x.startswith('Microsoft 365Secret on file') and 'Not connected' in x for x in r),r)
    await p7.evaluate("""()=>{ document.getElementById('cmMail').click(); mlS.value='good-secret-Z8kq'; document.getElementById('dSave').click(); }"""); await p7.wait_for_timeout(600)
    r=await p7.evaluate("async()=>{ const m=await sendMail({to:'ann@x.org',subject:'Minutes',text:'hi'}); return {m, kv:[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim()), ph:(document.getElementById('cmMail').click(), mlS.placeholder)}; }")
    k=next(x for x in fdb._rows('integrations') if x['scope']=='wccc' and x['org']=='mga' and x['provider']=='m365')
    bad+=check('a new secret replaces it, connects, and the MGA’s mail goes out through its Microsoft 365',k['status']=='ok' and k['data']['secret']=='good-secret-Z8kq' and r['m'].get('via')=='m365' and fdb.mails[-1]['via']=='m365' and any('Microsoft 365Secret on file · Connected' in x for x in r['kv']) and 'saved · secret ending Z8kq' in r['ph'] and not e7,(k['status'],r['m'],r['ph'],e7))
    # the club: its own Twilio account from the hub; a number bought afterwards sits on it
    fdb.me='u-pro@wccc.org'
    await p1.evaluate("()=>{ INTEG.loaded=false; MAILS.allLoaded=false; go('comms'); }"); await p1.wait_for_function("()=>MAILS.allLoaded&&INTEG.loaded&&!INTEG.loading",timeout=8000); await p1.wait_for_timeout(200)
    r=await p1.evaluate("()=>[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())")
    bad+=check('the club hub: texting rides Flagstick’s Twilio account, nothing to set up',any(x.startswith('Twilio accountFlagstick’s — nothing to set up') for x in r),[x for x in r if 'Twilio' in x])
    await p1.evaluate("()=>{ document.getElementById('cmTw').click(); ik_account_sid.value='AC'+'fedcba9876543210'.repeat(2); ik_auth_token.value='tok_fedcba9876543210'; document.getElementById('dSave').click(); }"); await p1.wait_for_timeout(600)
    r=await p1.evaluate("()=>[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())")
    k=next((x for x in fdb._rows('integrations') if x['scope']=='wccc' and x['provider']=='twilio'),None)
    bad+=check('the club’s own Twilio account is in and connected',k and k['status']=='ok' and k['org']=='club' and any('Twilio accountOur own · AC…3210 Connected' in x for x in r),(k and k['status'],[x for x in r if 'Twilio' in x]))
    wn=next(x for x in fdb._rows('sms_numbers') if x['tenant']=='wccc')
    bad+=check('the number bought earlier stays on the account that bought it (Flagstick’s)',wn.get('account_sid')=='ACenv',wn.get('account_sid'))
    r=await p1.evaluate("()=>[...document.querySelectorAll('#mlMode button')].map(b=>b.dataset.v)") if False else await p1.evaluate("()=>{ document.getElementById('cmMail').click(); const v=[...document.querySelectorAll('#mlMode button')].map(b=>b.dataset.v); document.getElementById('dCancel').click(); return v; }")
    bad+=check('a club chooses Flagstick house · Microsoft 365 · Resend',r==['flagstick','m365','resend'],r)
    # ---- 8. the house e-mail is Flagstick's Microsoft 365: every club on the house setting sends through it
    fdb.me='u-zach@flagstick.test'; fdb.admin=True
    await pp.evaluate("()=>{ PS.cm.house=null; document.querySelector('[data-pv=comms]').click(); }"); await pp.wait_for_function("()=>PS.cm.house&&PS.cm.keys",timeout=8000); await pp.wait_for_timeout(300)
    r=await pp.evaluate("()=>[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())")
    bad+=check('the portal’s House e-mail card says Microsoft 365 is the house mailer and nothing is set up',any(x.startswith('Sent throughNot set up') and 'Microsoft 365 is the house mailer' in x for x in r),r)
    await pp.evaluate("""()=>{ document.getElementById('cmMailEdit').click(); hmBox.value='noreply@flagstickhub.com'; hmT.value='fs-tenant-guid'; hmC.value='fs-client-guid'; hmS.value='house-secret-Q7pL'; hmN.value='Flagstick'; hmR.value='hello@flagstickhub.com'; document.getElementById('dSave').click(); }"""); await pp.wait_for_timeout(700)
    hm=next(x for x in fdb._rows('fs_settings') if x['key']=='mail')['value']; k=next((x for x in fdb._rows('integrations') if x['scope']=='flagstick' and x['provider']=='m365'),None)
    r=await pp.evaluate("()=>[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())")
    await pp.evaluate("()=>{ document.getElementById('cmSmsTest').click(); stTo.value='(806) 500-5222'; document.getElementById('dSave').click(); }"); await pp.wait_for_timeout(500)
    tm=[m for m in fdb._rows('sms_messages') if m.get('template')=='test']
    r2=await pp.evaluate("()=>document.getElementById('stOut').textContent")
    bad+=check('a test text goes out from the house number to the phone typed, and the drawer reports Twilio’s answer',len(tm)==1 and tm[0]['to_n']=='+18065005222' and tm[0]['from_n']=='+18335550000' and tm[0]['tenant'] is None and 'Flagstick Golf: This is a test text' in tm[0]['body'] and 'Sent' in r2 and 'Twilio took it' in r2,(len(tm),r2))
    await pp.evaluate("()=>document.getElementById('dCancel').click()")
    bad+=check('the house mailbox, the Azure ids and the secret (server-side, checked) are in',hm['provider']=='m365' and hm['mailbox']=='noreply@flagstickhub.com' and hm['m365_tenant']=='fs-tenant-guid' and k and k['status']=='ok' and k['data']['secret']=='house-secret-Q7pL' and any('Sent throughFlagstick’s Microsoft 365' in x for x in r) and any('Mailboxnoreply@flagstickhub.com' in x for x in r) and any('Azure appids on file · secret secret ending Q7pL Connected' in x for x in r),(hm,k and k['status'],r))
    # The Pines never set e-mail up: its mail now goes out of Flagstick's Microsoft 365 mailbox
    fdb.me='u-gm@pines.org'; fdb.admin=False
    c8=await b.new_context(); await cloud(c8,fdb)
    p8,e8=await open_page(c8,'?org=club&tenant=pines')
    r=await p8.evaluate("async()=>{ go('comms'); await new Promise(r=>setTimeout(r,600)); const m=await sendMail({to:'ed@x.org',subject:'Hi',text:'t'}); return {m, kv:[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())}; }")
    bad+=check('a club on the house setting sends through Flagstick’s Microsoft 365 from the house mailbox, and its page says so',r['m'].get('via')=='m365' and r['m'].get('house') and r['m'].get('from')=='noreply@flagstickhub.com' and fdb.mails[-1]['via']=='m365' and any('Flagstick’s house e-mail (Microsoft 365 · noreply@flagstickhub.com)' in x for x in r['kv']) and not e8,(r['m'],[x for x in r['kv'] if 'Sender' in x],e8))
    # ---- 9. the house number's verification was rejected (30474): the portal resubmits it as an EDIT of the same verification
    import re as _re
    blk=lambda path:_re.sub(r'\s+','',open(path).read().split('/*HOUSE_TEMPLATES*/')[1])
    bad+=check('the notices are one list: the block in src/comms.js is the block in the sms function',blk('../src/comms.js')==blk('../supabase/functions/sms/index.ts') and len(json.loads(open('../src/comms.js').read().split('/*HOUSE_TEMPLATES*/')[1]))==8,None)
    fdb.me='u-zach@flagstick.test'; fdb.admin=True; fdb.tfv_calls=[]
    hn=next(x for x in fdb._rows('sms_numbers') if x.get('tenant') is None); hn.update({'status':'rejected','verification_sid':'HH0','verification':{'twilio':{'sid':'HH0','status':'TWILIO_REJECTED','rejection_reason':'End Business Details Must Be Accurate and Complete','error_code':30474,'edit_allowed':True}}})
    await pp.evaluate("()=>{ PS.cm.house=null; document.querySelector('[data-pv=comms]').click(); }"); await pp.wait_for_function("()=>PS.cm.house&&PS.cm.keys",timeout=8000); await pp.wait_for_timeout(300)
    r=await pp.evaluate("""()=>{ const kv=[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim()).filter(x=>/555-0000/.test(x)); const btn=document.getElementById('cmTfv'); const label=btn&&btn.textContent.trim(); btn.click();
      const v=id=>(document.getElementById(id)||{}).value||''; return {kv,label,dba:v('tfDba'),use:v('tfUse'),sample:v('tfSample'),why:v('tfWhy'),conf:v('tfConf'),help:v('tfHelp'),urls:v('tfOptU'),priv:v('tfPriv'),terms:v('tfTerms'),name:v('tfN')}; }""")
    bad+=check('the portal shows the rejection with Twilio’s code and offers Resubmit; the form is prefilled as Flagstick Golf’s own programme — its name on the texts, its use case, samples that start “Flagstick Golf:”, the confirmation, HELP, the opt-in page, privacy and terms, and what changed',
      any('Rejected' in x and '30474' in x for x in r['kv']) and r['label']=='Resubmit verification' and r['dba']=='Flagstick Golf' and 'Flagstick Golf' in r['use'] and 'on behalf of' not in r['use'] and all(x.strip().startswith('Flagstick Golf:') for x in r['sample'].split('\n') if x.strip()) and r['conf'].startswith("Flagstick Golf: You're signed up") and 'STOP' in r['help'] and 'sms-opt-in' in r['urls'] and r['priv'].startswith('https://') and r['terms'].startswith('https://') and 40<len(r['why'])<=100 and len(r['use'])<=500,r)
    await pp.evaluate("""()=>{ tfEin.value='99-0000001'; tfA1.value=''; tfCity.value=''; document.getElementById('dSave').click(); }"""); await pp.wait_for_timeout(700)
    c=fdb.tfv_calls[-1] if fdb.tfv_calls else {}; f=c.get('form') or {}
    bad+=check('Submit edits the rejected verification (same sid, with the reason for the edit, no address needed and none of the approved profile’s fields sent) instead of opening a second one; the number reads pending again',len(fdb.tfv_calls)==1 and c.get('edit') is True and c.get('sid')=='HH0' and f.get('dba')=='Flagstick Golf' and f.get('edit_reason') and f.get('business_type') and f.get('optin_message') and f.get('help_message') and f.get('privacy_url') and not any(k in (c.get('sent') or {}) for k in ('street','city','contact_email')) and (c.get('sent') or {}).get('use_case') and hn['status']=='pending' and hn['verification'].get('edited') is True,(len(fdb.tfv_calls),c.get('edit'),c.get('sid'),hn['status']))
    r=await pp.evaluate("async()=>{ const {data}=await sb.functions.invoke('sms',{body:{action:'verify',tenant:null,form:{business_name:'Flagstick LLC',sample:'x'}}}); return (data||{}).error||''; }")
    bad+=check('while Twilio is reviewing it a second submission is refused','still reviewing' in r and len(fdb.tfv_calls)==1,r)
    # ---- 10. the house number OPENED for a club: its staff write their own texts, answer replies, record a consent on file
    hrow=next(x for x in fdb._rows('sms_numbers') if x.get('tenant') is None); hrow['status']='verified'
    fdb.me='u-zach@flagstick.test'; fdb.admin=True
    await pp.evaluate("()=>{ PS.cm.house=null; document.querySelector('[data-pv=comms]').click(); }"); await pp.wait_for_function("()=>PS.cm.house&&PS.cm.keys",timeout=8000); await pp.wait_for_timeout(300)
    await pp.evaluate("()=>{ document.getElementById('cmOpen').click(); document.querySelector('[data-ho=pines]').checked=true; document.getElementById('dSave').click(); }"); await pp.wait_for_function("()=>PS.cm.house&&PS.cm.house.number&&(PS.cm.house.number.open_to||[]).length",timeout=8000); await pp.wait_for_timeout(300)
    r=await pp.evaluate("()=>[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim())")
    bad+=check('the portal opens the house number for one club: The Pines is listed as writing its own texts, nobody else',hrow.get('open_to')==['pines'] and any(x.startswith('Clubs that write their own texts') and 'The Pines Golf Club' in x and 'Walnut' not in x for x in r),(hrow.get('open_to'),[x for x in r if 'write their own' in x]))
    fdb.me='u-gm@pines.org'; fdb.admin=False
    c10=await b.new_context(); await cloud(c10,fdb)
    p10,e10=await open_page(c10,'?org=club&tenant=pines'); p10.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    r=await p10.evaluate("async()=>{ const x=await smsFn({action:'house_open',club:'pines',open:false}); return x.error||''; }")
    bad+=check('only Flagstick opens or closes it: the club’s own login is refused','administrators only' in r and hrow.get('open_to')==['pines'],r)
    await p10.evaluate("()=>{ go('comms'); }"); await p10.wait_for_timeout(900)
    r=await p10.evaluate("""()=>{ const kv=[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim()); document.getElementById('cmSend').click(); const box=document.getElementById('smB');
      return {kv, free:!!box&&box.offsetParent!==null, pick:!!document.getElementById('smHT'), onfile:!!document.getElementById('cmOnFile')}; }""")
    bad+=check('the opened club’s page: every text starts “Flagstick Golf (Pines):”, Send a text has the box to write in (no notice picker), and Consent offers the record-on-file button',any('Flagstick Golf (Pines):' in x and 'administrator of Flagstick Golf' in x for x in r['kv']) and r['free'] and not r['pick'] and r['onfile'],r)
    await p10.evaluate("()=>{ smB.value='Frost delay until 9.'; document.getElementById('dSave').click(); }"); await p10.wait_for_timeout(700)
    typed=[m for m in fdb._rows('sms_messages') if m['dir']=='out' and m['body'].endswith('Frost delay until 9.')]
    bad+=check('a typed text goes from Flagstick’s number as “Flagstick Golf (Pines):”, logged with the login, only to the one who said yes',len(typed)==1 and typed[0]['body']=='Flagstick Golf (Pines): Frost delay until 9.' and typed[0]['from_n']=='+18335550000' and typed[0]['to_n']=='+18065000009' and typed[0]['by']=='gm@pines.org' and not e10,(typed and typed[0]['body'],e10))
    r=await p10.evaluate("async()=>{ const x=await smsFn({action:'send',to:[{phone:'+18065000009',person_id:'q2'}],template:'tee',vars:{date:'2026-12-13',time:'09:00'}}); return x.body||x.error; }")
    bad+=check('one of Flagstick’s notices still goes out in Flagstick’s words',r=='Flagstick Golf: Reminder: your tee time at The Pines Golf Club is Sunday, Dec 13 at 9:00 AM.',r)
    n_auto=len([m for m in fdb._rows('sms_messages') if m.get('template')=='noreply'])
    tw=fdb.sms_inbound('+18065000009','+18335550000','On my way')
    await p10.evaluate("async()=>{ await smsLoad(true); render(); }"); await p10.wait_for_timeout(300)
    await p10.evaluate("()=>{ const t=[...document.querySelectorAll('[data-th]')].find(x=>/On my way/.test(x.textContent)); t.click(); }"); await p10.wait_for_timeout(300)
    r=await p10.evaluate("()=>{ const box=document.getElementById('thReply'); const on=!!box&&!box.disabled; if(on){ box.value='See you then.'; document.getElementById('thSend').click(); } return on; }"); await p10.wait_for_timeout(700)
    rep=[m for m in fdb._rows('sms_messages') if m['dir']=='out' and m['body'].endswith('See you then.')]
    await p10.evaluate("()=>{ closeDrawer(); }")
    bad+=check('a golfer’s reply gets no “notices only” note, and the club answers in the thread as “Flagstick Golf (Pines):”',tw=='' and len([m for m in fdb._rows('sms_messages') if m.get('template')=='noreply'])==n_auto and r and len(rep)==1 and rep[0]['body']=='Flagstick Golf (Pines): See you then.' and rep[0]['from_n']=='+18335550000',(tw,r,rep and rep[0]['body']))
    await p10.evaluate("(pid)=>{ editMember(personById(pid)); }",'q1'); await p10.wait_for_timeout(300)
    r=await p10.evaluate("()=>{ const c=document.getElementById('mfSms'), t=document.getElementById('mfSmsBox').textContent; const o={on:!c.disabled&&!c.checked, says:/membership form/.test(t)&&/Flagstick Golf/.test(t)}; closeDrawer(); return o; }")
    bad+=check('the directory editor’s Texts OK can be ticked again at the opened club, and says what it is for',r['on'] and r['says'],r)
    await p10.evaluate("()=>{ go('comms'); }"); await p10.wait_for_timeout(500)
    r=await p10.evaluate("""async()=>{ document.getElementById('cmOnFile').click(); const names=[...document.querySelectorAll('#ofL label')].map(x=>x.textContent.replace(/\\s+/g,' ').trim()); document.getElementById('dSave').click(); await new Promise(z=>setTimeout(z,300)); return {names, toast:document.getElementById('toast').textContent, text:document.getElementById('dBody').textContent}; }""")
    none=not [c for c in fdb._rows('sms_consent') if c['tenant']=='pines' and c['phone']=='+18065000005']
    bad+=check('Consent on file lists the members with a mobile and no record (Flo, not Ed), shows the confirmation they will get, and will not save without where it is on file',len(r['names'])==1 and 'Flo Fox' in r['names'][0] and 'where the consent is on file' in r['toast'] and "You're signed up for Flagstick Golf texts" in r['text'] and none,(r['names'],r['toast']))
    await p10.evaluate("()=>{ ofNote.value='Pines membership sign-up form, 2019'; document.getElementById('dSave').click(); }"); await p10.wait_for_timeout(900)
    cf=[c for c in fdb._rows('sms_consent') if c['tenant']=='pines' and c['phone']=='+18065000005']; oi=[m for m in fdb._rows('sms_messages') if m.get('template')=='optin' and m['to_n']=='+18065000005' and m.get('tenant')=='pines']
    r=await p10.evaluate("()=>({toast:document.getElementById('toast').textContent, btn:!!document.getElementById('cmOnFile')})")
    bad+=check('recording it: Flo is in with source “on file”, the form named, the login that recorded it, and she is texted the confirmation; nobody is left to record',len(cf)==1 and cf[0]['status']=='in' and cf[0]['source']=='on_file' and cf[0]['note']=='Pines membership sign-up form, 2019' and cf[0]['by']=='gm@pines.org' and len(oi)==1 and oi[0]['body'].startswith("Flagstick Golf: You're signed up") and 'recorded for 1' in r['toast'] and not r['btn'] and not e10,(cf,len(oi),r,e10))
    fdb.sms_inbound('+18065000005','+18335550000','STOP')
    r=await p10.evaluate("""async()=>{ const a=await smsFn({action:'consent',ok:true,phone:'+18065000005',person_id:'q1',source:'staff'}); const b=await smsFn({action:'consent_bulk',note:'Pines membership form',people:[{person_id:'q1',phone:'+18065000005'},{person_id:'q2',phone:'+18065000009'}]}); return {a:a.error||'',b}; }""")
    cf=[c for c in fdb._rows('sms_consent') if c['tenant']=='pines' and c['phone']=='+18065000005']
    bad+=check('STOP wins: after Flo texts STOP neither the Texts OK tick nor a second record-on-file brings her back',cf and cf[0]['status']=='out' and 'START' in r['a'] and r['b'].get('added')==0 and r['b'].get('optedOut')==1 and r['b'].get('already')==1,(cf and cf[0]['status'],r))
    fdb.me='u-zach@flagstick.test'; fdb.admin=True
    await pp.evaluate("async()=>{ await fnCall('sms',{action:'house_open',club:'pines',open:false}); }")
    fdb.me='u-gm@pines.org'; fdb.admin=False
    r=await p10.evaluate("async()=>{ const x=await smsFn({action:'send',to:[{phone:'+18065000009',person_id:'q2'}],body:'One more.'}); return x.error||''; }")
    bad+=check('closed again by Flagstick: a typed text is refused, the notices remain',hrow.get('open_to')==[] and 'notices only' in r,(hrow.get('open_to'),r))
    await b.close()
  print('ALL OK' if not bad else '%d FAILED'%bad); sys.exit(1 if bad else 0)
asyncio.run(main())
