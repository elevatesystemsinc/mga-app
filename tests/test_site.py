"""The organization's website (site.js, org-site-setup.sql) against the fake: the MGA board turns the page on under Settings → Website,
names its own domain, writes the welcome, uploads a document and adds a date; the org_sites row carries the board (names and roles only),
the documents, the events with a tournament's open sign-up link, the members off; the public page (no sign-in) shows the hero, the chip
nav, Next up with Register, the board, the calendar by month, the documents, Join with the registration link; the host lookup answers for
www.wcccmga.org and the bare domain; Members on → names only; off → not published.
Run: python3 tests/test_site.py"""
import asyncio,sys,json,os,tempfile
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
  bad=0; Y='2027'
  fdb=FakeDB()
  fdb.seed_tenant('wccc','Walnut Creek Country Club',{'golf':True,'club':True,'billing':True},login_email='pro@wccc.org',plan='club')
  people=[{'id':'p1','first':'Ann','last':'Able','email':'ann@x.org','phone':'(806) 500-0001','ghin':'111','status':'Active'},{'id':'p2','first':'Bo','last':'Baker','email':'bo@x.org','status':'Active'},{'id':'p9','first':'Pat','last':'Prez','email':'mgaboard@x.org','phone':'8065005222','status':'Active'}]
  t=lambda tid,name,d,days,reg:{'id':tid,'name':name,'season':Y,'startDate':d,'days':days,'venue':'Walnut Creek Country Club','field':[],'sponsors':[],'tiers':[],'income':[],'perPlayer':[],'lines':[],'dayItems':[[]]*days,'actuals':{},'schedule':[],'decisions':[],'reg':({'token':'tok-'+tid,'status':'open','openedAt':'x'} if reg else None)}
  fdb.seed('mga_hub','club',{'v':2,'id':'club','kind':'club','name':'Walnut Creek Country Club','short':'WCCC','members':people,'orgs':[{'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA'}],'activeSeason':Y,'seasons':{Y:{}},'tournaments':[],'board':[],'_rev':2,'_w':'x','_at':1})
  fdb.seed('mga_hub','mga',{'v':2,'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA','memberships':[{'id':'p1','status':'Active','joined':'2026-01-01'},{'id':'p9','status':'Active','joined':'2026-01-01'}],'board':[{'id':'b1','role':'President','memberId':'p9'},{'id':'b2','role':'Treasurer','memberId':'p1'},{'id':'b3','role':'Secretary','memberId':''}],'activeSeason':Y,'seasons':{Y:{'dues':{'amount':150,'installments':1}}},'tournaments':[t('T1','Spring Member-Guest',Y+'-04-17',2,True),t('T2','Member-Member',Y+'-10-01',3,False)],'reg':{'on':True,'intro':'','sms':True,'band':{'link':'https://band.us/n/abc','text':''},'require':{},'agree':''},'_rev':2,'_w':'x','_at':1})
  fdb.seed_login('mgaboard@x.org','wccc','org',['mga'],manage=True,name='Pat Prez')
  async with async_playwright() as pw:
    b=await pw.chromium.launch()
    # ---- 1. the board sets the website up
    fdb.me='u-mgaboard@x.org'
    c1=await b.new_context(); await cloud(c1,fdb)
    p1,e1=await open_page(c1,'?org=mga&tenant=wccc')
    p1.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    r=await p1.evaluate("()=>{ go('settings'); return new Promise(res=>setTimeout(()=>{ const t=[...document.querySelectorAll('.tab')].find(x=>x.textContent==='Website'); t&&t.click(); setTimeout(()=>res({tabs:[...document.querySelectorAll('.tab')].map(x=>x.textContent), h2:[...document.querySelectorAll('.h2')].map(x=>x.textContent), link:(document.querySelector('.kv b')||{}).textContent, on:document.getElementById('stOn').textContent, rows:(fdb=>fdb)(0)}),500); },400)); }")
    bad+=check('Settings → Website: the page is off, the Flagstick address reads …?org=mga&site=1 (/mga/site on the web), the four cards','Website' in r['tabs'] and r['on']=='Turn on' and r['link'].endswith('?org=mga&site=1') and all(h in r['h2'] for h in ('The website','What the page says','Documents','Other dates')) and not e1,r,e1)
    await p1.evaluate("()=>{ stHosts.value='https://www.wcccmga.org/'; document.getElementById('stSaveHost').click(); }"); await p1.wait_for_timeout(300)
    await p1.evaluate("()=>{ stTag.value='Golf, friends and a full season.'; stAbout.value='The MGA is the men’s golf association at Walnut Creek.'; stEmail.value='board@wcccmga.org'; stPhone.value='(806) 555-0100'; document.getElementById('stSecMembers').checked=false; document.getElementById('stSave').click(); }"); await p1.wait_for_timeout(300)
    await p1.evaluate("()=>{ stXDate.value='%s-01-22'; stXTime.value='6:00 pm'; stXName.value='Spring membership meeting'; stXWhere.value='The Grill'; document.getElementById('stXAdd').click(); }"%Y); await p1.wait_for_timeout(300)
    tmp=os.path.join(tempfile.gettempdir(),'bylaws.pdf'); open(tmp,'wb').write(b'%PDF-1.4 bylaws'*100)
    await p1.set_input_files('#stDocFile',tmp)
    await p1.evaluate("()=>{ stDocKind.value='bylaws'; stDocTitle.value='MGA Bylaws'; document.getElementById('stDocUp').click(); }"); await p1.wait_for_timeout(700)
    await p1.evaluate("()=>document.getElementById('stOn').click()"); await p1.wait_for_timeout(2200)
    row=next((x for x in fdb._rows('org_sites') if x['org']=='mga'),None); doc=(row or {}).get('doc') or {}
    stored=[x for x in fdb._rows('_storage') if x['bucket']=='sites']
    bad+=check('Turn on: the org_sites row — on, the host, the board as names and roles only (the empty seat left out), the document in the public bucket, the events with the open sign-up link, the extra date, no members, the registration link and BAND',
      row and row['status']=='on' and row['hosts']==['www.wcccmga.org'] and [(x['role'],x['name'],x['email']) for x in doc['board']]==[('President','Pat Prez',''),('Treasurer','Ann Able','')] and len(doc['documents'])==1 and doc['documents'][0]['title']=='MGA Bylaws' and doc['documents'][0]['url'].startswith('https://fake.local/storage/v1/object/public/sites/wccc/mga/') and len(stored)==1
      and [(e['kind'],e['name'],e['date'],bool(e.get('reg'))) for e in doc['events']]==[('date','Spring membership meeting',Y+'-01-22',False),('tournament','Spring Member-Guest',Y+'-04-17',True),('tournament','Member-Member',Y+'-10-01',False)] and 'register.html?k=tok-T1' in doc['events'][1]['reg'] and doc['events'][1]['end']==Y+'-04-18'
      and doc['members']==[] and doc['join'] and doc['join']['url'].endswith('?org=mga&register=1') and doc['join']['dues']==150 and doc['band']=='https://band.us/n/abc' and doc['tagline']=='Golf, friends and a full season.' and doc['contact']['email']=='board@wcccmga.org' and not any('email' in x and x['email'] for x in doc['board']),(row and row['status'],row and row['hosts'],doc.get('board'),doc.get('events'),stored))
    # a board change reaches the page without Save: fill the empty seat
    await p1.evaluate("()=>{ go('board'); const b=db.board.find(x=>x.role==='Secretary'); b.memberId='p2'; persist(); render(); }"); await p1.wait_for_timeout(2300)
    doc=next(x for x in fdb._rows('org_sites') if x['org']=='mga')['doc']
    bad+=check('a seat filled on the Board page is on the website a moment later (no Save)',[x['name'] for x in doc['board']]==['Pat Prez','Ann Able','Bo Baker'],[x['name'] for x in doc['board']])
    # ---- 2. the public page, no sign-in
    M=await b.new_context(); await cloud(M,fdb,no_session=True)
    pg=await M.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(page('index.html')+'?org=mga&tenant=wccc&site=1'); await pg.wait_for_function("()=>!!document.querySelector('.st-hero h1')",timeout=15000); await pg.wait_for_timeout(300)
    r=await pg.evaluate("""()=>({title:document.title, h1:document.querySelector('.st-hero h1').textContent, k:document.querySelector('.st-k').textContent, tag:document.querySelector('.st-lede').textContent, side:!!document.getElementById('side'),
      chips:[...document.querySelectorAll('.st-chip')].map(x=>x.textContent), cta:[...document.querySelectorAll('.st-hero .st-btn')].map(x=>[x.textContent,x.getAttribute('href')]),
      next:[...document.querySelectorAll('#next .st-ev')].map(x=>[x.querySelector('b').textContent,x.querySelector('.st-date .m').textContent+' '+x.querySelector('.st-date .d').textContent,x.getAttribute('href')]),
      board:[...document.querySelectorAll('#board .st-seat')].map(x=>[x.querySelector('b').textContent,x.querySelector('.st-role').textContent,x.querySelector('.st-av').textContent]),
      months:[...document.querySelectorAll('.st-month h3')].map(x=>x.textContent.replace(/\\s+/g,' ')), rows:[...document.querySelectorAll('.st-row')].map(x=>x.querySelector('.st-row-b b').textContent), regs:[...document.querySelectorAll('.st-row a')].map(x=>x.getAttribute('href')),
      docs:[...document.querySelectorAll('.st-doc')].map(x=>[x.querySelector('b').textContent,x.getAttribute('href')]), members:!!document.getElementById('members'), join:document.querySelector('#join .st-btn.gold').getAttribute('href'), band:document.querySelector('#join .st-btn:not(.gold)').getAttribute('href'), dues:document.querySelector('#join .st-ev-s').textContent,
      mail:document.querySelector('#about .st-btn.line').getAttribute('href'), chipHrefs:[...document.querySelectorAll('.st-chip')].map(x=>x.getAttribute('href')), foot:document.querySelector('.st-foot').textContent, emails:[...document.querySelectorAll('.st-mail')].length})""")
    location_path='/home/user/mga-app/index.html?org=mga&tenant=wccc&site=1'
    bad+=check('the page: hero with the club, the organization and the tagline, Join / calendar / documents buttons, the chip nav, Next up (the meeting, the Member-Guest with Register, the Member-Member), the board with initials, the calendar by month, the documents, Join with the registration link and BAND, no hub chrome, no e-mails on the board',
      r['title'].startswith('Men’s Golf Association') and r['h1']=='Men’s Golf Association' and r['k'].startswith('Walnut Creek Country Club') and r['tag']=='Golf, friends and a full season.' and not r['side'] and r['chips']==['About','Next up','The board','Calendar','Documents','Stay in touch','Join'] and all(h.startswith(location_path) and h.endswith('#'+k) for h,k in zip(r['chipHrefs'],['about','next','board','calendar','documents','touch','join']))
      and r['cta'][0][0]=='Join the MGA' and r['cta'][0][1].endswith('?org=mga&register=1') and [x[0] for x in r['next']]==['Spring membership meeting','Spring Member-Guest','Member-Member'] and r['next'][0][1]=='Jan 22' and 'register.html?k=tok-T1' in r['next'][1][2] and r['next'][0][2].endswith('#calendar')
      and r['board']==[['Pat Prez','President','PP'],['Ann Able','Treasurer','AA'],['Bo Baker','Secretary','BB']] and r['months']==['January '+Y,'April '+Y,'October '+Y] and r['rows']==['Spring membership meeting','Spring Member-Guest','Member-Member'] and len(r['regs'])==1 and 'tok-T1' in r['regs'][0]
      and r['docs'][0][0]=='MGA Bylaws' and '/public/sites/wccc/mga/' in r['docs'][0][1] and not r['members'] and r['join'].endswith('?org=mga&register=1') and r['band']=='https://band.us/n/abc' and '$150' in r['dues'] and r['mail']=='mailto:board@wcccmga.org' and 'Powered by' in r['foot'] and r['emails']==0 and not errs,(r,errs))
    r=await pg.evaluate("()=>{ document.querySelector('.st-chip[data-go=calendar]').click(); return new Promise(res=>setTimeout(()=>res([location.pathname, location.hash, !!document.querySelector('.st-hero h1'), window.scrollY>100]),400)); }")
    bad+=check('a chip stays on the page (no trip to the hub through <base href>): the hash is set and the page scrolled',r[0]=='/home/user/mga-app/index.html' and r[1]=='#calendar' and r[2] and r[3],r)
    r=await pg.evaluate("()=>{ const d=document.getElementById('ev-T1'); d.open=true; return {open:d.open, facts:[...d.querySelectorAll('.st-facts b')].map(x=>x.textContent), reg:(d.querySelector('.st-row-d .st-btn')||{}).textContent}; }")
    bad+=check('a tournament row opens to its details: when, where, the Register button',r['open'] and r['facts'][0].startswith('April 17–18') and 'Walnut Creek Country Club' in r['facts'] and r['reg']=='Register for Spring Member-Guest',r)
    r=await pg.evaluate("async()=>{ const a=await sb.rpc('site_by_host',{p_host:'www.wcccmga.org'}), b=await sb.rpc('site_by_host',{p_host:'wcccmga.org'}), c=await sb.rpc('site_by_host',{p_host:'www.other.org'}); return [a.data&&a.data.org,b.data&&b.data.org,c.data]; }")
    bad+=check('site_by_host answers the organization for www.wcccmga.org and the bare domain, nothing for a stranger',r==['mga','mga',None],r)
    B=await M.new_page(); berr=[]; B.on('pageerror',lambda e:berr.append(str(e))); await B.goto(page('index.html')+'?tenant=wcccmga.org'); await B.wait_for_function("()=>!!document.querySelector('.st-hero h1')||document.body.textContent.includes('No club at this address')",timeout=15000); await B.wait_for_timeout(300)
    r=await B.evaluate("()=>({h1:(document.querySelector('.st-hero h1')||{}).textContent, noclub:document.body.textContent.includes('No club at this address'), side:!!document.getElementById('side')})")
    bad+=check('the bare domain (a host tenant_lookup does not know) shows the website, not "No club at this address"',r['h1']=='Men’s Golf Association' and not r['noclub'] and not r['side'] and not berr,(r,berr))
    # phone width: no horizontal overflow
    P=await M.new_page(); await P.set_viewport_size({'width':390,'height':844}); await P.goto(page('index.html')+'?org=mga&tenant=wccc&site=1'); await P.wait_for_function("()=>!!document.querySelector('.st-hero h1')",timeout=15000); await P.wait_for_timeout(300)
    r=await P.evaluate("()=>[document.documentElement.scrollWidth, window.innerWidth, getComputedStyle(document.querySelector('.st-hero-in')).flexDirection]")
    bad+=check('at 390 px: no horizontal overflow, the hero stacks',r[0]<=r[1] and r[2]=='column',r)
    # ---- 3. members on → names only; the board's e-mails on request; off → not published
    await p1.evaluate("()=>{ view.stab='site'; go('settings'); }"); await p1.wait_for_timeout(300)
    await p1.evaluate("()=>{ document.getElementById('stSecMembers').checked=true; document.getElementById('stBoardEmails').checked=true; document.getElementById('stSave').click(); }"); await p1.wait_for_timeout(600)
    doc=next(x for x in fdb._rows('org_sites') if x['org']=='mga')['doc']
    bad+=check('Members on: first and last names only (nothing else about a member); the board e-mails only when ticked',doc['members']==[{'first':'Ann','last':'Able'},{'first':'Pat','last':'Prez'}] and doc['board'][0]['email']=='mgaboard@x.org',(doc['members'],doc['board'][0]))
    await pg.reload(); await pg.wait_for_function("()=>!!document.getElementById('members')",timeout=15000)
    r=await pg.evaluate("()=>({names:[...document.querySelectorAll('.st-letter div')].map(x=>x.textContent), letters:[...document.querySelectorAll('.st-letter h4')].map(x=>x.textContent), mails:[...document.querySelectorAll('.st-mail')].map(x=>x.textContent)})")
    bad+=check('the page lists the members by letter and the board e-mail',r['names']==['Able, Ann','Prez, Pat'] and r['letters']==['A','P'] and r['mails']==['mgaboard@x.org','ann@x.org','bo@x.org'],r)
    await p1.evaluate("()=>document.getElementById('stOn').click()"); await p1.wait_for_timeout(700)
    row=next(x for x in fdb._rows('org_sites') if x['org']=='mga')
    await pg.reload(); await pg.wait_for_function("()=>!!document.querySelector('.st-hero h1')",timeout=15000)
    r=await pg.evaluate("()=>({tag:document.querySelector('.st-lede').textContent, secs:document.querySelectorAll('.st-sec').length})")
    bad+=check('Turn off: the row is off and the page says it is not published',row['status']=='off' and 'not published' in r['tag'] and r['secs']==0,(row['status'],r))
    await b.close()
  print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
asyncio.run(main())
