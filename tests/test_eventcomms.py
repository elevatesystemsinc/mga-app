"""A tournament's own Communications tab (notices.js tComms) against the fake: the tab on the tournament page, the templates written for that
tournament (its name, date, fee and links), the tournament's own audiences (the field with a guest from outside the association, entry fee not paid,
said yes to a sign-up question, members not signed up, sponsors' contacts), a notice sent from it filed under the tournament — listed on the
tournament and, with the tournament's name, in the Communications hub; another tournament's tab does not show it; a general notice never shows on a
tournament; a template saved for the tournament; a blank left in [brackets] asks first; an older notice to the field still shows; a phone.
Run: python3 tests/test_eventcomms.py"""
import asyncio,sys,json
from playwright.async_api import async_playwright
from _harness import FakeDB,cloud,page
def check(label,ok,r,errs=None):
    print(('OK  ' if ok else 'FAIL'),label,r if not ok else '',errs or ''); return 0 if ok else 1
async def open_page(ctx,q,ready="()=>cloudReady"):
    pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(page('index.html')+q)
    try: await pg.wait_for_function(ready,timeout=15000)
    except Exception: pass
    await pg.wait_for_timeout(400); return pg,errs
async def main():
  bad=0
  fdb=FakeDB()
  fdb.seed_tenant('wccc','Walnut Creek Country Club',{'golf':True},login_email='pro@wccc.org',plan='golf')
  people=[{'id':'p1','first':'Ann','last':'Able','email':'ann@x.org','phone':'(806) 500-0001','status':'Active'},{'id':'p2','first':'Bo','last':'Baker','email':'bo@x.org','phone':'(806) 500-0002','status':'Active'},
    {'id':'p3','first':'Cy','last':'Cole','email':'cy@x.org','status':'Active'},{'id':'p4','first':'Di','last':'Dunn','email':'di@x.org','status':'Active'},
    {'id':'p5','first':'Pat','last':'Prez','email':'mgaboard@x.org','phone':'(806) 500-5222','status':'Active'},{'id':'p6','first':'Ed','last':'East','email':'','status':'Active'},
    {'id':'p7','first':'Gus','last':'Guest','email':'gus@elsewhere.test','status':'Active'}]
  fdb.seed('mga_hub','club',{'v':2,'id':'club','kind':'club','name':'Walnut Creek Country Club','short':'WCCC','members':people,'orgs':[{'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA'}],'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[],'board':[],'_rev':2,'_w':'x','_at':1})
  t1={'id':'t1','name':'Fall Bash','season':'2026','days':1,'startDate':'2026-12-12','venue':'Oak Course','entryFee':60,'teamSize':1,'reg':{'token':'REGTOK','status':'open'},
      'fieldQuestions':[{'key':'q1','label':'Staying for lunch'}],'sponsors':[{'id':'s1','company':'Acme Bank','contact':'Sue Sponsor','email':'sue@acme.test','tier':'','pledged':500}],
      'field':[{'id':'f1','memberId':'p1','team':1,'paid':True,'answers':{'q1':'Yes'}},{'id':'f2','memberId':'p2','team':2,'paid':False,'answers':{'q1':'No'}},{'id':'f3','memberId':'p7','team':3,'paid':False,'answers':{}}]}
  t2={'id':'t2','name':'Spring Fling','season':'2026','days':1,'startDate':'2026-04-10','teamSize':1,'field':[{'id':'g1','memberId':'p3','team':1,'paid':True}]}
  fdb.seed('mga_hub','mga',{'v':2,'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA','memberships':[{'id':i,'status':'Active','joined':'2026-01-01'} for i in ['p1','p2','p3','p4','p5','p6']],
    'board':[{'id':'b1','role':'President','memberId':'p5'}],'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[t1,t2],'_rev':2,'_w':'x','_at':1})
  fdb._rows('mail_settings').append({'tenant':'wccc','org':'mga','mode':'own','provider':'m365','from_name':'MGA','from_email':'notifications@wcccmga.org','mailbox':'notifications@wcccmga.org','m365_tenant':'t','m365_client':'c','m365_secret':'s','updated_at':'2026-11-01T00:00:00Z'})
  fdb.seed_login('mgaboard@x.org','wccc','org',['mga'],manage=True,name='Pat Prez')
  fdb._rows('sms_numbers').append({'id':'n-house','tenant':None,'number':'+18335550000','sid':'PN0','kind':'tollfree','status':'verified','verification_sid':'HH0','verification':{},'note':'','open_to':['wccc'],'created_at':'2026-11-01T00:00:00Z','updated_at':'2026-11-01T00:00:00Z'})
  fdb._rows('sms_consent').append({'id':'c2','tenant':'wccc','phone':'+18065000002','person_id':'p2','status':'in','source':'portal','created_at':'2026-11-01T00:00:00Z','updated_at':'2026-11-01T00:00:00Z'})
  # a notice sent to this field before notices carried the tournament: it still belongs on the tournament's tab
  fdb._rows('notices').append({'id':'old-1','tenant':'wccc','org':'mga','kind':'email','channels':['email'],'subject':'Fall Bash — pairings (the old way)','html':'<p>old</p>','audience':{'kind':'field','label':'Fall Bash — the field'},'to_count':3,'sent':3,'failed':0,'sent_by':'mgaboard@x.org','sent_name':'Pat Prez','created_at':'2026-12-09T15:00:00Z'})
  async with async_playwright() as pw:
    b=await pw.chromium.launch()
    fdb.me='u-mgaboard@x.org'
    c1=await b.new_context(); await cloud(c1,fdb)
    p1,e1=await open_page(c1,'?org=mga&tenant=wccc')
    said=[]
    def on_dialog(d):
        said.append(d.message); asyncio.ensure_future(d.accept('Cart path only') if d.type=='prompt' else d.accept())
    p1.on('dialog',on_dialog)
    openT="(tid)=>{ view.tid=tid; view.ttab='comms'; go('tournament'); return new Promise(r=>setTimeout(r,500)); }"
    # ---- 1. the tab
    await p1.evaluate(openT,'t1')
    r=await p1.evaluate("()=>({tabs:[...document.querySelectorAll('.tabs .tab')].map(b=>b.textContent), on:(document.querySelector('.tabs .tab.on')||{}).textContent, h1:document.querySelector('#main h1').textContent, h2:[...document.querySelectorAll('#tbody h2')].map(h=>h.textContent), stat:document.querySelector('.tcstat').textContent.replace(/\\s+/g,' ').trim(), tiles:[...document.querySelectorAll('[data-tpl]')].map(x=>x.dataset.tpl), tileTxt:[...document.querySelectorAll('[data-tpl]')].map(x=>x.textContent.replace(/\\s+/g,' ').trim()), rows:[...document.querySelectorAll('#tcRows [data-nt]')].map(x=>x.textContent.replace(/\\s+/g,' ').trim()), pair:!!document.getElementById('tcPair')})")
    bad+=check('the tournament has a Communications tab: the field counted (a guest from outside the association included), the templates for this tournament, and the older notice to its field',
      r['tabs'][r['tabs'].index('Rounds & results')+1]=='Communications' and r['on']=='Communications' and r['h1']=='Fall Bash' and r['h2']==['Communications','Sent about this tournament'] and '3 in the field' in r['stat'] and '3 with an e-mail' in r['stat'] and '1 OK to text' in r['stat'] and '2 entry fees due' in r['stat']
      and r['tiles']==['regopen','lastcall','details','pairings','payment','change','live','results','thanks'] and len(r['rows'])==1 and 'the old way' in r['rows'][0] and not r['pair'] and not e1,r,e1)
    # ---- 2. a template opens the composer inside the tournament, written for it
    await p1.evaluate("()=>document.querySelector('[data-tpl=pairings]').click()"); await p1.wait_for_timeout(300)
    r=await p1.evaluate("()=>({h1:document.querySelector('#main h1').textContent, h2:document.querySelector('#tbody h2').textContent, tab:(document.querySelector('.tabs .tab.on')||{}).textContent, scope:NT.draft.scope, aud:NT.draft.aud, opts:[...document.getElementById('ntAud').options].map(o=>o.value+'|'+o.textContent), sub:document.getElementById('ntSub').value, ed:document.getElementById('ntEd').innerHTML, fieldBox:document.getElementById('ntFieldBox').hidden, tpl:document.getElementById('ntTpl').value, count:document.getElementById('ntCount').textContent})")
    bad+=check('a template opens the composer on the tournament’s own page: its audiences with their counts, the subject and the words already about this tournament',
      r['h1']=='Fall Bash' and r['h2']=='New notice about Fall Bash' and r['tab']=='Communications' and r['scope']=='t1' and r['aud']=='field' and r['fieldBox'] and r['tpl']=='pairings'
      and r['opts']==['field|Everyone in the field (3)','unpaid|In the field — entry fee not paid (2)','q:q1|Said yes — Staying for lunch (1)','notin|Active members not signed up (4)','sponsors|Sponsors’ contacts (1)','active|All active members (6)','all|Everyone (6)','board|The board (1)','pick|Pick people']
      and r['sub']=='Fall Bash — pairings and hole assignments' and 'Fall Bash' in r['ed'] and 'golf shop' in r['ed'] and r['count']=='3 by e-mail.',r)
    r=await p1.evaluate("()=>{ const ed=document.getElementById('ntEd'); ed.focus(); const tn=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT).nextNode(), rg=document.createRange(); rg.setStart(tn,9); rg.collapse(true); const s=getSelection(); s.removeAllRanges(); s.addRange(rg); const before=caretOffset(ed); render(); const n=document.getElementById('ntEd'); return {same:n===ed, focus:document.activeElement===n, before, after:caretOffset(n), poll:scoresShown()}; }")
    bad+=check('a background render while the notice is being written keeps the cursor where it was, and the live-score poll holds off',r['same'] is False and r['focus'] and r['before']==9 and r['after']==9 and r['poll'] is False,r)
    # ---- 3. another template from the Start from box: registration is open → the members not in the field, with the sign-up link
    await p1.evaluate("()=>{ const s=document.getElementById('ntTpl'); s.value='regopen'; s.dispatchEvent(new Event('change')); }"); await p1.wait_for_timeout(300)
    r=await p1.evaluate("()=>({aud:NT.draft.aud, sub:document.getElementById('ntSub').value, ed:document.getElementById('ntEd').innerHTML, count:document.getElementById('ntCount').textContent, sms:NT.draft.sms})")
    bad+=check('Start from → Registration is open: asked before replacing, then to the active members not signed up, with the date, the course, the fee and the sign-up link',
      any('Replace what is written' in x for x in said) and r['aud']=='notin' and r['sub']=='Fall Bash — registration is open' and 'register.html?k=REGTOK' in r['ed'] and 'Oak Course' in r['ed'] and '$60' in r['ed'] and '2026' in r['ed'] and r['count']=='3 by e-mail.' and 'register.html?k=REGTOK' in r['sms'],r)
    n0=len(fdb.mails); await p1.evaluate("()=>document.getElementById('ntSend').click()"); await p1.wait_for_function("()=>!NT.draft",timeout=8000); await p1.wait_for_timeout(400)
    sent=[m for m in fdb.mails[n0:] if m.get('broadcast')]; row=next((x for x in fdb._rows('notices') if x.get('subject')=='Fall Bash — registration is open'),{})
    r=await p1.evaluate("()=>({tab:(document.querySelector('.tabs .tab.on')||{}).textContent, rows:[...document.querySelectorAll('#tcRows [data-nt]')].map(x=>x.textContent.replace(/\\s+/g,' ').trim()), chips:document.querySelectorAll('#tcRows [data-ntt]').length})")
    bad+=check('Send: one e-mail each to the three members not in the field; the notice is filed under the tournament and listed on its tab, newest first',
      sorted(m['to'] for m in sent)==['cy@x.org','di@x.org','mgaboard@x.org'] and row.get('tid')=='t1' and row.get('audience')=={'kind':'notin','label':'Active members not signed up for Fall Bash'} and r['tab']=='Communications' and len(r['rows'])==2 and 'registration is open' in r['rows'][0] and r['chips']==0,[r,row.get('tid'),row.get('audience'),[m['to'] for m in sent]])
    # ---- 4. the entry fee reminder: e-mail and a text, to those not marked paid (the guest too)
    await p1.evaluate("()=>document.querySelector('[data-tpl=payment]').click()"); await p1.wait_for_timeout(300)
    await p1.evaluate("()=>{ const c=document.getElementById('ntCh_sms'); c.checked=true; c.dispatchEvent(new Event('change')); }"); await p1.wait_for_timeout(200)
    r=await p1.evaluate("()=>({aud:NT.draft.aud, count:document.getElementById('ntCount').textContent, sms:document.getElementById('ntSms').value, prev:document.getElementById('ntSmsPrev').textContent})")
    n0=len(fdb.mails); m0=len(fdb._rows('sms_messages')); await p1.evaluate("()=>document.getElementById('ntSend').click()"); await p1.wait_for_function("()=>!NT.draft",timeout=8000); await p1.wait_for_timeout(400)
    sent=[m for m in fdb.mails[n0:] if m.get('broadcast')]; row2=next((x for x in fdb._rows('notices') if x.get('subject')=='Fall Bash — entry fee'),{}); tx=fdb._rows('sms_messages')[m0:]
    bad+=check('the entry fee reminder goes to the two not marked paid — the guest included — by e-mail, and by text to the one who said yes; filed under the tournament',
      r['aud']=='unpaid' and r['count'].startswith('2 by e-mail · 1 by text') and '$60' in r['sms'] and 'Fall Bash' in r['prev'] and sorted(m['to'] for m in sent)==['bo@x.org','gus@elsewhere.test'] and row2.get('tid')=='t1' and (row2.get('results') or {}).get('sms',{}).get('sent')==1 and len(tx)==1 and 'Fall Bash entry fee' in tx[0]['body'],[r,[m['to'] for m in sent],row2.get('results'),[x.get('body') for x in tx]])
    # ---- 5. a blank left in [brackets] asks before it goes; sponsors' contacts as an audience
    await p1.evaluate("()=>document.querySelector('[data-tpl=change]').click()"); await p1.wait_for_timeout(300)
    await p1.evaluate("()=>{ const a=document.getElementById('ntAud'); a.value='sponsors'; a.dispatchEvent(new Event('change')); }"); await p1.wait_for_timeout(150)
    cnt=await p1.evaluate("()=>document.getElementById('ntCount').textContent")
    said.clear(); n0=len(fdb.mails); await p1.evaluate("()=>document.getElementById('ntSend').click()"); await p1.wait_for_function("()=>!NT.draft",timeout=8000); await p1.wait_for_timeout(300)
    sent=[m for m in fdb.mails[n0:] if m.get('broadcast')]
    bad+=check('the schedule-change template still has its blank in [brackets]: Send asks first; the sponsor’s contact is an audience of the tournament',
      cnt=='1 by e-mail.' and any('blank in [brackets]' in x for x in said) and [m['to'] for m in sent]==['sue@acme.test'],[cnt,said,[m['to'] for m in sent]])
    # ---- 6. a template saved for this tournament
    await p1.evaluate("()=>document.getElementById('tcNew').click()"); await p1.wait_for_timeout(300)
    await p1.evaluate("()=>{ ntSub.value='Fall Bash — cart path only'; ntSub.dispatchEvent(new Event('input')); const ed=document.getElementById('ntEd'); ed.innerHTML='<p>Carts stay on the path on Saturday.</p>'; ed.dispatchEvent(new Event('input')); document.getElementById('ntTplSave').click(); }"); await p1.wait_for_timeout(600)
    doc=fdb.get('mga_hub','mga') if hasattr(fdb,'get') else None
    r=await p1.evaluate("()=>({saved:(db.tournaments.find(t=>t.id==='t1').commsTpl||[]).map(x=>x.name), opt:[...document.querySelectorAll('#ntTpl optgroup')].map(g=>g.label+':'+g.children.length), sel:document.getElementById('ntTpl').value===NT.draft.tpl})")
    await p1.evaluate("()=>document.getElementById('ntBack').click()"); await p1.wait_for_timeout(300)
    r2=await p1.evaluate("()=>({tiles:[...document.querySelectorAll('[data-tpl]')].map(x=>x.querySelector('b').textContent), rm:document.querySelectorAll('[data-tplrm]').length, other:(db.tournaments.find(t=>t.id==='t2').commsTpl||[]).length})")
    bad+=check('Save as a template keeps the notice with this tournament: under Start from, and as a tile on its tab — not on another tournament',
      r['saved']==['Cart path only'] and r['opt']==['For this tournament:9','Saved for this tournament:1'] and r['sel'] and r2['tiles'][-1]=='Cart path only' and r2['rm']==1 and r2['other']==0,[r,r2])
    await p1.wait_for_timeout(900)
    # ---- 7. another tournament's tab shows none of it; its templates are its own
    await p1.evaluate(openT,'t2')
    r=await p1.evaluate("()=>({rows:document.querySelectorAll('#tcRows [data-nt]').length, tiles:[...document.querySelectorAll('[data-tpl]')].map(x=>x.dataset.tpl), stat:document.querySelector('.tcstat').textContent.replace(/\\s+/g,' ').trim(), empty:document.getElementById('tcRows').textContent})")
    await p1.evaluate("()=>document.querySelector('[data-tpl=thanks]').click()"); await p1.wait_for_timeout(300)
    r3=await p1.evaluate("()=>({sub:document.getElementById('ntSub').value, opts:[...document.getElementById('ntAud').options].map(o=>o.value), h2:document.querySelector('#tbody h2').textContent})")
    await p1.evaluate("()=>document.getElementById('ntBack').click()"); await p1.wait_for_timeout(200)
    bad+=check('another tournament’s tab shows nothing of the first one’s notices; its templates and audiences are its own (no fee, no questions, no sponsors, no saved template)',
      r['rows']==0 and 'Nothing sent about this tournament yet' in r['empty'] and r['tiles']==['regopen','lastcall','details','pairings','change','live','results','thanks'] and '1 in the field' in r['stat'] and r3['sub']=='Thank you — Spring Fling' and r3['opts']==['field','notin','active','all','board','pick'] and r3['h2']=='New notice about Spring Fling',[r,r3])
    # ---- 8. the main hub lists everything, naming the tournament; a general notice from there never shows on a tournament
    await p1.evaluate("()=>{ go('notices'); return new Promise(r=>setTimeout(r,400)); }")
    await p1.evaluate("()=>document.getElementById('ntNew').click()"); await p1.wait_for_timeout(300)
    await p1.evaluate("()=>{ ntSub.value='Board meeting Thursday'; ntSub.dispatchEvent(new Event('input')); const ed=document.getElementById('ntEd'); ed.innerHTML='<p>7 pm in the card room.</p>'; ed.dispatchEvent(new Event('input')); ntAud.value='board'; ntAud.dispatchEvent(new Event('change')); document.getElementById('ntSend').click(); }"); await p1.wait_for_function("()=>!NT.draft",timeout=8000); await p1.wait_for_timeout(400)
    r=await p1.evaluate("()=>({h1:document.querySelector('#main h1').textContent, rows:[...document.querySelectorAll('[data-nt]')].map(x=>({s:x.querySelector('b').textContent, t:(x.querySelector('[data-ntt]')||{}).textContent||''}))})")
    gen=next((x for x in fdb._rows('notices') if x.get('subject')=='Board meeting Thursday'),{})
    await p1.evaluate(openT,'t1')
    r4=await p1.evaluate("()=>[...document.querySelectorAll('#tcRows [data-nt]')].map(x=>x.querySelector('b').textContent)")
    bad+=check('the Communications hub lists every notice and names the tournament on the ones about it; the board notice carries no tournament and is not on the tournament’s tab',
      r['h1']=='Communications hub' and len(r['rows'])==5 and r['rows'][0]=={'s':'Board meeting Thursday','t':''} and [x['t'] for x in r['rows'][1:4]]==['Fall Bash','Fall Bash','Fall Bash'] and r['rows'][4]['t']=='' and not gen.get('tid')
      and r4==['Fall Bash — schedule change','Fall Bash — entry fee','Fall Bash — registration is open','Fall Bash — pairings (the old way)'],[r,r4,gen.get('tid')])
    # ---- 9. Send again from the tournament's tab opens the composer on the tournament; the hub's own “a tournament's field” files under it too
    await p1.evaluate("()=>document.querySelector('#tcRows [data-nt]').click()"); await p1.wait_for_timeout(300)
    await p1.evaluate("()=>document.getElementById('dSave').click()"); await p1.wait_for_timeout(300)
    r=await p1.evaluate("()=>({scope:NT.draft&&NT.draft.scope, h2:document.querySelector('#tbody h2').textContent, sub:document.getElementById('ntSub').value, aud:NT.draft.aud})")
    await p1.evaluate("()=>document.getElementById('ntBack').click()"); await p1.wait_for_timeout(200)
    await p1.evaluate("()=>{ go('notices'); return new Promise(r=>setTimeout(r,300)); }"); await p1.evaluate("()=>document.getElementById('ntNew').click()"); await p1.wait_for_timeout(300)
    await p1.evaluate("()=>{ ntSub.value='See you Saturday'; ntSub.dispatchEvent(new Event('input')); const ed=document.getElementById('ntEd'); ed.innerHTML='<p>Bring a jacket.</p>'; ed.dispatchEvent(new Event('input')); ntAud.value='field'; ntAud.dispatchEvent(new Event('change')); ntTid.value='t2'; ntTid.dispatchEvent(new Event('change')); document.getElementById('ntSend').click(); }"); await p1.wait_for_function("()=>!NT.draft",timeout=8000); await p1.wait_for_timeout(300)
    hub=next((x for x in fdb._rows('notices') if x.get('subject')=='See you Saturday'),{})
    bad+=check('Send again on the tournament’s tab reopens the notice there; a notice written in the hub to a tournament’s field is filed under that tournament',
      r['scope']=='t1' and r['h2']=='New notice about Fall Bash' and r['sub']=='Fall Bash — schedule change' and r['aud']=='sponsors' and hub.get('tid')=='t2',[r,hub.get('tid')])
    # ---- 10. the saved template survives a reload; removed, it is gone; a phone
    p2,e2=await open_page(c1,'?org=mga&tenant=wccc'); p2.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await p2.set_viewport_size({'width':390,'height':800}); await p2.evaluate(openT,'t1')
    r=await p2.evaluate("()=>({tiles:[...document.querySelectorAll('[data-tpl]')].map(x=>x.querySelector('b').textContent), over:document.documentElement.scrollWidth>document.documentElement.clientWidth+1, rows:document.querySelectorAll('#tcRows [data-nt]').length})")
    await p2.evaluate("()=>document.querySelector('[data-tplrm]').click()"); await p2.wait_for_timeout(1200)
    r5=await p2.evaluate("()=>({tiles:document.querySelectorAll('[data-tpl]').length, saved:(db.tournaments.find(t=>t.id==='t1').commsTpl||[]).length})")
    await p2.evaluate("()=>document.querySelector('[data-tpl=details]').click()"); await p2.wait_for_timeout(300)
    r6=await p2.evaluate("()=>({over:document.documentElement.scrollWidth>document.documentElement.clientWidth+1, h2:document.querySelector('#tbody h2').textContent})")
    bad+=check('after a reload the saved template and the tournament’s notices are still there; removing the template takes it away; no sideways scroll on a phone, in the list or the composer',
      r['tiles'][-1]=='Cart path only' and not r['over'] and r['rows']==4 and r5=={'tiles':9,'saved':0} and not r6['over'] and r6['h2']=='New notice about Fall Bash' and not e2,[r,r5,r6],e2)
    await b.close()
  print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
asyncio.run(main())
