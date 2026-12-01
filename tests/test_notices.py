"""The Communications hub (notices.js) against the fake: a board member of the MGA composes a rich e-mail to the membership,
the signature comes from their board seat, the message goes out through the mail function's broadcast action in the organization's
template, the notice is logged and listed; the club hub carries the same hub; Settings holds the Communications tab.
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
  people=[{'id':'p1','first':'Ann','last':'Able','email':'ann@x.org','phone':'(806) 500-0001','status':'Active'},{'id':'p2','first':'Bo','last':'Baker','email':'bo@x.org','status':'Active'},{'id':'p3','first':'Cy','last':'Cole','email':'','status':'Active'},{'id':'p4','first':'Di','last':'Dunn','email':'di@x.org','status':'Inactive'},{'id':'p9','first':'Pat','last':'Prez','email':'mgaboard@x.org','phone':'8065005222','status':'Active'}]
  fdb.seed('mga_hub','club',club_doc('Walnut Creek Country Club','WCCC',people,[{'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA'}]))
  fdb.seed('mga_hub','mga',org_doc('mga','Men’s Golf Association','MGA',['p1','p2','p3','p4','p9'],[{'id':'b1','role':'President','memberId':'p9'}]))
  fdb.seed_login('pro@wccc.org','wccc','staff',name='Head Pro'); fdb.seed_login('mgaboard@x.org','wccc','org',['mga'],manage=True,name='Pat Prez')
  async with async_playwright() as pw:
    b=await pw.chromium.launch()
    # ---- 1. the MGA board member: the hub under Membership, the composer, the signature from the board seat
    fdb.me='u-mgaboard@x.org'
    c1=await b.new_context(); await cloud(c1,fdb)
    p1,e1=await open_page(c1,'?org=mga&tenant=wccc')
    p1.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    r=await p1.evaluate("()=>{ go('notices'); return new Promise(res=>setTimeout(()=>res({h1:document.querySelector('#main h1').textContent, nav:[...document.querySelectorAll('#nav [data-go]')].map(b=>b.dataset.go), label:(document.querySelector('#nav [data-go=notices] span')||{}).textContent, sec:(document.querySelector('#nav [data-go=notices]')&&document.querySelector('#nav [data-go=notices]').closest('.navsecbody,#nav')&&[...document.querySelectorAll('#nav .navsec')].map(x=>x.textContent)), kpi:[...document.querySelectorAll('.kpi .v')].map(x=>x.textContent)}),700)); }")
    bad+=check('the MGA hub has the Communications hub on the rail (no Communications entry — that is a Settings tab now)','notices' in r['nav'] and 'comms' not in r['nav'] and r['label']=='Communications hub' and r['h1']=='Communications hub' and r['kpi'][0]=='4' and not e1,r,e1)
    await p1.evaluate("()=>document.getElementById('ntMail').click()"); await p1.wait_for_timeout(300)
    r=await p1.evaluate("()=>({h1:document.querySelector('#main h1').textContent, name:ntSN.value, title:ntST.value, phone:ntSP.value, email:ntSE.value, count:document.getElementById('ntCount').textContent, aud:[...document.querySelectorAll('#ntAud option')].map(o=>o.textContent)})")
    bad+=check('the composer: the signature comes from the directory record and the board seat; everyone with an e-mail by default',r['h1']=='New e-mail' and r['name']=='Pat Prez' and r['title']=='President' and r['phone']=='(806) 500-5222' and r['email']=='mgaboard@x.org' and r['count'].startswith('4 people') and r['aud'][0]=='Everyone with an e-mail (4)' and r['aud'][2]=='The board (1)',r)
    # write it like Outlook: a heading, bold, a list, a picture; the preview carries the template and the signature
    await p1.evaluate("""()=>{ ntSub.value='Pairings for Saturday'; ntSub.dispatchEvent(new Event('input')); const ed=document.getElementById('ntEd'); ed.innerHTML='<h2 onclick="alert(1)">Member-Member</h2><p>Pairings are <b>posted</b>. <a href="javascript:alert(1)">bad</a> <a href="https://wccc.flagstickhub.com/mga">Open the hub</a></p><ul><li>8:00 shotgun</li><li>Lunch after</li></ul><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="">'; ed.dispatchEvent(new Event('input')); document.getElementById('ntPrev').click(); }"""); await p1.wait_for_timeout(300)
    r=await p1.evaluate("()=>{ const f=document.querySelector('#dBody iframe'); const d=f.getAttribute('srcdoc'); document.getElementById('dSave').click(); return d; }")
    bad+=check('the preview is the branded template: subject as the title, the body with inline styles, scripts and bad links gone, the signature block',('Pairings for Saturday' in r) and ('onclick' not in r) and ('javascript:' not in r) and ('https://wccc.flagstickhub.com/mga' in r) and ('<h2 style="margin:18px 0 8px' in r) and ('Pat Prez' in r and 'President, Men’s Golf Association' in r and '(806) 500-5222 · mgaboard@x.org' in r),r[:300])
    # a tournament's field as the audience, then send
    await p1.evaluate("()=>{ ntAud.value='field'; ntAud.dispatchEvent(new Event('change')); }"); await p1.wait_for_timeout(200)
    r=await p1.evaluate("()=>document.getElementById('ntCount').textContent")
    bad+=check('a tournament’s field: the two in the field with an e-mail',r.startswith('2 people'),r)
    await p1.evaluate("()=>{ ntAud.value='all'; ntAud.dispatchEvent(new Event('change')); document.getElementById('ntSend').click(); }"); await p1.wait_for_function("()=>!NT.draft",timeout=8000); await p1.wait_for_timeout(400)
    sent=[m for m in fdb.mails if m.get('broadcast')]
    row=next((x for x in fdb._rows('notices') if x.get('org')=='mga'),None)
    r=await p1.evaluate("()=>({h1:document.querySelector('#main h1').textContent, rows:[...document.querySelectorAll('[data-nt]')].map(t=>t.textContent.replace(/\\s+/g,' ').trim())})")
    bad+=check('Send: one message per member with an e-mail through the MGA’s sender, the notice logged with the audience, counts, the signature and the sender, and listed',len(sent)==4 and sorted(m['to'] for m in sent)==['ann@x.org','bo@x.org','di@x.org','mgaboard@x.org'] and all(m['subject']=='Pairings for Saturday' and 'Pat Prez' in m['html'] and m['org']=='mga' for m in sent) and row and row['kind']=='email' and row['sent']==4 and row['failed']==0 and row['to_count']==4 and row['audience']['label']=='Everyone with an e-mail' and row['signature']['title']=='President' and row['sent_by']=='mgaboard@x.org' and 'posted' in row['text'] and r['h1']=='Communications hub' and len(r['rows'])==1 and 'Pairings for Saturday' in r['rows'][0] and '4 sent' in r['rows'][0] and 'Pat Prez' in r['rows'][0],(len(sent),row and {k:row[k] for k in ('sent','failed','to_count','sent_by')},r))
    # read it again; Send again reopens the composer with the content
    await p1.evaluate("()=>document.querySelector('[data-nt]').click()"); await p1.wait_for_timeout(300)
    r=await p1.evaluate("()=>{ const t=document.getElementById('dTitle').textContent; document.getElementById('dSave').click(); return new Promise(res=>setTimeout(()=>res({t, h1:document.querySelector('#main h1').textContent, sub:ntSub.value, ed:document.getElementById('ntEd').innerHTML}),300)); }")
    bad+=check('a sent notice opens to read; Send again brings its subject and body back into the composer',r['t']=='Pairings for Saturday' and r['h1']=='New e-mail' and r['sub']=='Pairings for Saturday' and 'posted' in r['ed'],r)
    await p1.evaluate("()=>{ document.getElementById('ntBack').click(); }"); await p1.wait_for_timeout(300)
    # ---- 2. Settings → Communications tab holds the sender set-up
    r=await p1.evaluate("()=>{ go('settings'); return new Promise(res=>setTimeout(()=>{ const tabs=[...document.querySelectorAll('.tab')].map(t=>t.textContent); const t=[...document.querySelectorAll('.tab')].find(x=>x.textContent==='Communications'); t&&t.click(); setTimeout(()=>res({tabs, h1:document.querySelector('#main h1').textContent, kv:[...document.querySelectorAll('.kv')].map(k=>k.textContent.replace(/\\s+/g,' ').trim()).slice(0,2)}),700); },400)); }")
    bad+=check('Settings has a Communications tab with the e-mail and texting set-up','Communications' in r['tabs'] and r['h1']=='Settings' and any(x.startswith('Sending from') for x in r['kv']),r)
    # ---- 3. the club hub has the same hub under Membership, over the whole directory
    fdb.me='u-pro@wccc.org'
    c2=await b.new_context(); await cloud(c2,fdb)
    p2,e2=await open_page(c2,'?org=club&tenant=wccc')
    r=await p2.evaluate("()=>{ go('notices'); return new Promise(res=>setTimeout(()=>{ document.getElementById('ntMail').click(); setTimeout(()=>res({h1:document.querySelector('#main h1').textContent, sec:[...document.querySelectorAll('#nav .navsec')].map(x=>x.textContent.trim()), count:document.getElementById('ntCount').textContent, name:ntSN.value, title:ntST.value}),300); },600)); }")
    bad+=check('the club hub: Communications hub under Membership, the whole directory as the audience; staff sign as Staff',r['h1']=='New e-mail' and r['count'].startswith('3 people') and r['title']=='Staff' and not e2,(r,e2))
    await b.close()
  print('ALL OK' if not bad else '%d FAILED'%bad); sys.exit(1 if bad else 0)
asyncio.run(main())
