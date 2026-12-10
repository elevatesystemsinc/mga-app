"""New member registration (memreg.js, member-reg-setup.sql) against the fake: the MGA board turns the page on under Settings → Member
registration (dues, required fields, texts required, the BAND invite); a member on the club roster finds their name, is refused with the
wrong proof, unlocks their record with the e-mail on file, updates it and registers; someone new fills everything; the board sees both on
the Members page and approves: the directory and the membership are written, the dues are billed, the texting consent is recorded with the
opt-in confirmation, the BAND invite is texted; a decline keeps the row with a note; the page off says so.
Run: python3 tests/test_memreg.py"""
import asyncio,sys,json
from playwright.async_api import async_playwright
from _harness import FakeDB,cloud,page
def check(label,ok,r,errs=None):
    print(('OK  ' if ok else 'FAIL'),label,r,errs or ''); return 0 if ok else 1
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
  people=[{'id':'p1','first':'Ann','last':'Able','email':'ann@x.org','phone':'(806) 500-0001','status':'Active'},{'id':'p2','first':'Bo','last':'Baker','email':'bo@x.org','phone':'8065000002','ghin':'1234567','status':'Active'},{'id':'p3','first':'Cy','last':'Cole','email':'','phone':'','status':'Active'},{'id':'p9','first':'Pat','last':'Prez','email':'mgaboard@x.org','phone':'8065005222','status':'Active'}]
  fdb.seed('mga_hub','club',{'v':2,'id':'club','kind':'club','name':'Walnut Creek Country Club','short':'WCCC','members':people,'orgs':[{'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA'}],'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[],'board':[],'_rev':2,'_w':'x','_at':1})
  fdb.seed('mga_hub','mga',{'v':2,'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA','memberships':[{'id':'p1','status':'Active','joined':'2026-01-01'},{'id':'p9','status':'Active','joined':'2026-01-01'}],'board':[{'id':'b1','role':'President','memberId':'p9'}],'activeSeason':'2026','seasons':{'2026':{'dues':{'amount':0,'installments':1}}},'tournaments':[],'_rev':2,'_w':'x','_at':1})
  fdb.seed_login('mgaboard@x.org','wccc','org',['mga'],manage=True,name='Pat Prez')
  fdb._rows('sms_numbers').append({'id':'n-house','tenant':None,'number':'+18335550000','sid':'PN0','kind':'tollfree','status':'verified','verification_sid':'HH0','verification':{},'note':'','created_at':'2026-11-01T00:00:00Z','updated_at':'2026-11-01T00:00:00Z'})
  async with async_playwright() as pw:
    b=await pw.chromium.launch()
    # ---- 1. the board sets the page up
    fdb.me='u-mgaboard@x.org'
    c1=await b.new_context(); await cloud(c1,fdb)
    p1,e1=await open_page(c1,'?org=mga&tenant=wccc')
    p1.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    r=await p1.evaluate("()=>{ go('settings'); return new Promise(res=>setTimeout(()=>{ const t=[...document.querySelectorAll('.tab')].find(x=>x.textContent==='Member registration'); t&&t.click(); setTimeout(()=>res({tabs:[...document.querySelectorAll('.tab')].map(x=>x.textContent), h2:[...document.querySelectorAll('.h2')].map(x=>x.textContent), link:(document.querySelector('.kv b')||{}).textContent, on:document.getElementById('rgOn').textContent}),500); },400)); }")
    bad+=check('Settings → Member registration: the page is off, the link reads …?org=mga&register=1 (/mga/register on the web)','Member registration' in r['tabs'] and r['on']=='Turn on' and r['link'].endswith('?org=mga&register=1') and 'What the page asks' in r['h2'] and not e1,r,e1)
    await p1.evaluate("()=>{ rgDues.value='150'; rgIntro.value='Welcome to the MGA.'; rgBand.value='https://band.us/n/abc123'; document.getElementById('rgGhin').checked=true; document.getElementById('rgDob').checked=false; document.getElementById('rgAddr').checked=true; document.getElementById('rgSms').checked=true; document.getElementById('rgSave').click(); }"); await p1.wait_for_timeout(500)
    await p1.evaluate("()=>document.getElementById('rgOn').click()"); await p1.wait_for_timeout(700)
    row=next((x for x in fdb._rows('member_reg') if x['org']=='mga'),None); doc=(row or {}).get('doc') or {}
    bad+=check('Save + Turn on: the member_reg row carries the dues, the required fields, texts required, the roster as names only (contact on file flagged, members flagged)',row and row['status']=='open' and doc['dues']==150 and doc['sms'] and doc['require']=={'ghin':True,'dob':False,'address':True} and doc['intro']=='Welcome to the MGA.' and '$150' in doc['agree'] and [ (x['last'],x['proof'],x['member']) for x in doc['roster']]==[('Able',True,True),('Baker',True,False),('Cole',False,False),('Prez',True,True)] and not any('email' in x or 'phone' in x for x in doc['roster']) and 'band' not in doc,(row and row['status'],doc.get('roster')))
    # ---- 2. the public page: no sign-in
    M=await b.new_context(); await cloud(M,fdb,no_session=True)
    pg=await M.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(page('index.html')+'?org=mga&tenant=wccc&register=1'); await pg.wait_for_function("()=>!!document.getElementById('rpQ')",timeout=15000)
    r=await pg.evaluate("()=>({h1:document.querySelector('.pubband h1').textContent, side:!!document.getElementById('side'), intro:document.body.textContent.includes('Welcome to the MGA.')})")
    bad+=check('the page loads without a sign-in: the organization on the band, the welcome text, no hub chrome',r['h1']=='Men’s Golf Association' and not r['side'] and r['intro'] and not errs,(r,errs))
    await pg.evaluate("()=>{ const q=document.getElementById('rpQ'); q.value='bak'; q.dispatchEvent(new Event('input')); }"); await pg.wait_for_timeout(200)
    r=await pg.evaluate("()=>[...document.querySelectorAll('[data-pick]')].map(x=>x.textContent.replace(/\\s+/g,' ').trim())")
    bad+=check('find your name: a search over the roster',r==['Bo Baker'],r)
    await pg.evaluate("()=>document.querySelector('[data-pick]').click()"); await pg.wait_for_timeout(200)
    await pg.evaluate("()=>{ document.getElementById('rpProof').value='wrong@x.org'; document.getElementById('rpGo').click(); }"); await pg.wait_for_timeout(500)
    r=await pg.evaluate("()=>({err:(document.querySelector('.hint.neg')||{}).textContent||'', form:!!document.getElementById('rp_email')})")
    bad+=check('the wrong e-mail unlocks nothing',"doesn’t match" in r['err'] and not r['form'],r)
    await pg.evaluate("()=>{ document.getElementById('rpProof').value='BO@x.org'; document.getElementById('rpGo').click(); }"); await pg.wait_for_timeout(600)
    r=await pg.evaluate("()=>({h2:document.querySelector('.pubwrap .h2').textContent, email:rp_email.value, phone:rp_phone.value, ghin:rp_ghin.value, first:rp_first.value, req:[...document.querySelectorAll('.req')].length, agree:document.querySelector('label.check.big').textContent.trim()})")
    bad+=check('the e-mail on file (any case) unlocks the record: every detail prefilled for editing; the required marks; the dues agreement names $150',r['h2']=='Welcome back, Bo' and r['email']=='bo@x.org' and r['phone']=='8065000002' and r['ghin']=='1234567' and r['first']=='Bo' and r['req']>=8 and 'annual dues of $150' in r['agree'],r)
    await pg.evaluate("()=>{ document.getElementById('rpSubmit').click(); }"); await pg.wait_for_timeout(300)
    r=await pg.evaluate("()=>(document.querySelector('.hint.neg')||{}).textContent||''")
    bad+=check('Register refuses with the address missing and names what is still needed',r.startswith('Still needed:') and 'address' in r and 'ZIP' in r,r)
    await pg.evaluate("()=>{ const set=(k,v)=>{ const e=document.getElementById('rp_'+k); e.value=v; e.dispatchEvent(new Event('input')); }; set('phone','(806) 500-0002'); set('address1','12 Oak Ln'); set('city','Lubbock'); set('state','TX'); set('zip','79401'); set('email','bo.baker@x.org'); document.getElementById('rpAgree').checked=true; document.getElementById('rpAgree').dispatchEvent(new Event('change')); document.getElementById('rpSubmit').click(); }"); await pg.wait_for_timeout(300)
    r=await pg.evaluate("()=>(document.querySelector('.hint.neg')||{}).textContent||''")
    bad+=check('texts are required by the organization: no registration without the box','Text messages are part of joining' in r,r)
    r=await pg.evaluate("()=>{ const b=document.getElementById('rpSms'); let n=b; while(n&&!/STOP/.test(n.textContent||'')) n=n.parentElement; return (n||document.body).textContent.replace(/\\s+/g,' '); }")
    row=next((x for x in fdb._rows('member_reg') if x['org']=='mga'),None)
    bad+=check('on the house number the consent box names Flagstick Golf as the sender (the published copy says so: smsHouse, smsFrom), with STOP / HELP and the rates line','Flagstick Golf' in r and 'STOP' in r and 'HELP' in r and row['doc'].get('smsHouse') is True and row['doc'].get('smsFrom')=='Flagstick Golf',(r[:400],row['doc'].get('smsHouse'),row['doc'].get('smsFrom')))
    await pg.evaluate("()=>{ document.getElementById('rpSms').checked=true; document.getElementById('rpSms').dispatchEvent(new Event('change')); document.getElementById('rpSubmit').click(); }"); await pg.wait_for_timeout(700)
    ents=[e for e in fdb._rows('member_reg_entries') if e['org']=='mga']
    r=await pg.evaluate("()=>document.querySelector('.pubwrap .h2').textContent")
    bad+=check('registered: one pending entry tied to the roster record with the updated e-mail, the E.164 mobile, texts yes, the agreement; the thank-you names the dues and the BAND text',len(ents)==1 and ents[0]['person_id']=='p2' and ents[0]['status']=='pending' and ents[0]['data']['email']=='bo.baker@x.org' and ents[0]['data']['phone']=='+18065000002' and ents[0]['data']['sms'] is True and ents[0]['data']['agree'] is True and ents[0]['data']['zip']=='79401' and r=='Thank you, Bo',(len(ents),ents and ents[0]['data'],r))
    # a second registration for Bo is refused; someone new registers fresh
    p2=await M.new_page(); await p2.goto(page('index.html')+'?org=mga&tenant=wccc&register=1'); await p2.wait_for_function("()=>!!document.getElementById('rpQ')",timeout=15000)
    await p2.evaluate("()=>{ document.getElementById('rpNew').click(); }"); await p2.wait_for_timeout(200)
    await p2.evaluate("()=>{ const set=(k,v)=>{ const e=document.getElementById('rp_'+k); e.value=v; e.dispatchEvent(new Event('input')); }; set('first','Dan'); set('last','New'); set('email','dan@x.org'); set('phone','8065000009'); set('ghin','7654321'); set('address1','1 Elm'); set('city','Lubbock'); set('state','TX'); set('zip','79401'); ['rpAgree','rpSms'].forEach(id=>{ const c=document.getElementById(id); c.checked=true; c.dispatchEvent(new Event('change')); }); document.getElementById('rpSubmit').click(); }"); await p2.wait_for_timeout(700)
    ents=[e for e in fdb._rows('member_reg_entries') if e['org']=='mga']
    bad+=check('someone not on the roster registers fresh: a second pending entry with no roster record',len(ents)==2 and ents[1]['person_id'] is None and ents[1]['data']['first']=='Dan' and ents[1]['data']['ghin']=='7654321',(len(ents),ents[-1]['person_id'] if ents else None))
    r=await pg.evaluate("()=>sb.rpc('mreg_submit',{p_tenant:'wccc',p_org:'mga',p_person:'p2',p_proof:'bo@x.org',p_data:{first:'Bo',last:'Baker',email:'bo@x.org',phone:'+18065000002',agree:true,sms:true}}).then(x=>(x.error||{}).message||'ok')")
    bad+=check('the same roster person cannot register twice while pending',r=='already registered',r)
    # ---- 3. the board approves and declines
    r=await p1.evaluate("()=>{ go('members'); return regLoad(true).then(()=>{ render(); return new Promise(res=>setTimeout(()=>res({chip:(document.querySelector('.card .chip.gold')||{}).textContent, rows:[...document.querySelectorAll('[data-rga]')].length, who:[...document.querySelectorAll('.card .t .cell2 b')].slice(0,2).map(x=>x.textContent), sub:[...document.querySelectorAll('.card .t .cell2 small')].slice(0,1).map(x=>x.textContent)}),600)); }); }")
    bad+=check('Members: the registrations card with both waiting — Bo updates his roster record, Dan is new',r['chip']=='2 waiting' and r['rows']==2 and r['who']==['Bo Baker','Dan New'] and 'Updates the roster record' in r['sub'][0],r)
    await p1.evaluate("()=>document.querySelector('[data-rga]').click()"); await p1.wait_for_timeout(2500)
    mga=fdb.get('mga_hub','mga','wccc'); club=fdb.get('mga_hub','club','wccc'); bo=next(x for x in club['members'] if x['id']=='p2'); mem=next((m for m in mga['memberships'] if m['id']=='p2'),None)
    charges=mga['seasons']['2026'].get('duesCharges',[]); cons=[c for c in fdb._rows('sms_consent') if c['phone']=='+18065000002']; texts=[x for x in fdb._rows('sms_messages') if x['to_n']=='+18065000002' and x['dir']=='out']
    e0=next(e for e in fdb._rows('member_reg_entries') if e.get('person_id')=='p2')
    bad+=check('Approve Bo: the directory record updated (new e-mail, address, GHIN kept), joined as Active, $150 dues charge raised, consent in with source registration + the opt-in confirmation, the BAND invite texted with the link, the entry approved by the board login',
      bo['email']=='bo.baker@x.org' and bo['address1']=='12 Oak Ln' and bo['ghin']=='1234567' and mem and mem['status']=='Active' and [ (c['memberId'],c['amount']) for c in charges]==[('p2',150)] and cons and cons[0]['status']=='in' and cons[0]['source']=='registration' and len(texts)==2 and any(t['template']=='optin' for t in texts) and any('https://band.us/n/abc123' in t['body'] and t['body'].startswith('Flagstick Golf: Welcome to MGA at Walnut Creek Country Club. Join the members') and t['template']=='band' for t in texts) and any(t['template']=='optin' and t['body'].startswith("Flagstick Golf: You're signed up for Flagstick Golf texts about your golf at ") for t in texts) and e0['status']=='approved' and e0['decided_by']=='mgaboard@x.org',(bo.get('email'),mem,charges,[(c['status'],c['source']) for c in cons],[t['body'][:40] for t in texts],e0['status']))
    await p1.evaluate("()=>{ window.prompt=()=>'Not a club member'; document.querySelector('[data-rgd]').click(); }"); await p1.wait_for_timeout(900)
    e1r=next(e for e in fdb._rows('member_reg_entries') if (e['data'] or {}).get('first')=='Dan')
    r=await p1.evaluate("()=>({rows:[...document.querySelectorAll('[data-rga]')].length, text:(document.querySelector('.card .t .tr .muted')||{}).textContent})")
    bad+=check('Decline Dan: the entry is kept with the note, nothing waiting, Dan is not on the directory',e1r['status']=='declined' and e1r['note']=='Not a club member' and r['rows']==0 and not any(x.get('first')=='Dan' for x in fdb.get('mga_hub','club','wccc')['members']),(e1r['status'],e1r['note'],r))
    # ---- 4. off: the page says so
    await p1.evaluate("()=>{ view.stab='reg'; go('settings'); return new Promise(res=>setTimeout(()=>{ document.getElementById('rgOn').click(); setTimeout(res,700); },500)); }")
    p3=await M.new_page(); await p3.goto(page('index.html')+'?org=mga&tenant=wccc&register=1'); await p3.wait_for_function("()=>document.body.textContent.includes('Registration is not open')||!!document.getElementById('rpQ')",timeout=15000)
    r=await p3.evaluate("()=>document.body.textContent.includes('Registration is not open right now')")
    bad+=check('turned off: the page says registration is not open',r,r)
    await b.close()
  print('ALL OK' if not bad else '%d FAILED'%bad); sys.exit(1 if bad else 0)
asyncio.run(main())
