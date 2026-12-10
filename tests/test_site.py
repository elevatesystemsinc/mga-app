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
    await p1.evaluate("()=>{ go('settings'); view.stab='general'; render(); }"); await p1.wait_for_timeout(200)
    await p1.evaluate("()=>{ const c=document.createElement('canvas'); c.width=120; c.height=60; const g=c.getContext('2d'); g.fillStyle='#D8B75F'; g.fillRect(10,10,100,40); db.brand={logo:c.toDataURL('image/png'),w:120,h:60,at:'x'}; persist(); SITE_SIG=null; sitePublishIfChanged(); }"); await p1.wait_for_timeout(2500)
    row=next((x for x in fdb._rows('org_sites') if x['org']=='mga'),None); doc=(row or {}).get('doc') or {}
    bad+=check('a logo on the organization: the row carries the brand, the app icon (the logo on a navy square) and the preview card (the logo large on navy, 1200×630) rendered from it',doc.get('brand','').startswith('data:image/png') and doc.get('icon','').startswith('data:image/png;base64,') and doc['icon']!=doc['brand'] and doc.get('card','').startswith('data:image/png;base64,') and doc['card']!=doc['icon'],(len(doc.get('icon','')),len(doc.get('card',''))))
    await p1.evaluate("()=>{ go('settings'); view.stab='general'; render(); }"); await p1.wait_for_timeout(200)
    await p1.set_input_files('#stIcon',{'name':'icon.png','mimeType':'image/png','buffer':bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005fe02fe0d7f2a5d0000000049454e44ae426082')}); await p1.wait_for_timeout(2600)
    r=await p1.evaluate("()=>({has:!!(db.brand&&db.brand.icon), card:[...document.querySelectorAll('.h2')].map(x=>x.textContent).includes('Secondary logo'), who:(document.querySelector('.brandbox+ .actions, .card .brandbox')||{}).textContent})")
    doc=next(x for x in fdb._rows('org_sites') if x['org']=='mga')['doc']
    bad+=check('Settings → Secondary logo: an uploaded square PNG is the app icon as given (512 px), and the website publishes exactly it',r['card'] and r['has'] and doc.get('icon')==await p1.evaluate("()=>db.brand.icon") and doc['icon']!=doc['brand'],(r['card'],r['has'],len(doc.get('icon',''))))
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
      tabs:[...document.querySelectorAll('.st-top-nav a')].map(x=>[x.textContent,x.getAttribute('href'),x.classList.contains('on')]), chips:[...document.querySelectorAll('.st-chip')].map(x=>x.textContent), chipsShown:getComputedStyle(document.querySelector('.st-nav')).display,
      cta:[...document.querySelectorAll('.st-hero .st-btn')].map(x=>[x.textContent.trim(),x.getAttribute('href')]), stats:document.querySelectorAll('.st-stat').length,
      next:[...document.querySelectorAll('#next .st-ev')].map(x=>[x.querySelector('b').textContent,x.querySelector('.st-date .m').textContent+' '+x.querySelector('.st-date .d').textContent,x.getAttribute('href')]),
      panes:[...document.querySelectorAll('.st-pane')].map(x=>[x.id,x.classList.contains('hide')]), about:document.querySelector('#about .st-copy p').textContent.slice(0,40), glance:[...document.querySelectorAll('#about .st-kv b')].map(x=>x.textContent),
      board:[...document.querySelectorAll('#board .st-seat')].map(x=>[x.querySelector('b').textContent,x.querySelector('.st-role').textContent,x.querySelector('.st-av').textContent]),
      months:[...document.querySelectorAll('.st-mm')].map(x=>x.querySelector('.st-mm-h b').textContent), marked:[...document.querySelectorAll('.st-mm-g a.on')].map(x=>[x.closest('.st-mm').querySelector('.st-mm-h b').textContent+' '+x.textContent,x.classList.contains('tn'),x.dataset.go]),
      rows:[...document.querySelectorAll('.st-row')].map(x=>x.querySelector('.st-row-b b').textContent), regs:[...document.querySelectorAll('.st-row a')].map(x=>x.getAttribute('href')),
      docs:[...document.querySelectorAll('.st-doc')].map(x=>[x.querySelector('b').textContent,x.getAttribute('href')]), members:!!document.getElementById('members'), join:document.querySelector('#join .st-btn.gold').getAttribute('href'), band:document.querySelector('#join .st-btn.ghost').getAttribute('href'), dues:document.querySelector('#join .st-ev-s').textContent,
      regs2:[...document.querySelectorAll('#home .st-reg')].map(x=>[x.querySelector('b').textContent,x.getAttribute('href')]), regsSeason:document.querySelectorAll('#season .st-reg').length, touch:[...document.querySelectorAll('#touch .st-tile b')].map(x=>x.textContent), mail:document.querySelector('#about .st-btn.line').getAttribute('href'), foot:document.querySelector('.st-foot').textContent, emails:[...document.querySelectorAll('.st-mail')].length})""")
    P='/home/user/mga-app/index.html?org=mga&tenant=wccc&site=1'
    bad+=check('the page: the navy top bar carries the tabs (Home on; the chip row is the phone nav, hidden on a desktop), no stat tiles, the hero with Join / the season / Register for the open tournament, the Registration-is-open strip under the hero (and on Season), Upcoming events (the meeting → its date, the Member-Guest → Register, the Member-Member), About with the default copy and At a glance, the stay-in-touch tiles, the board, At a glance from the hub (the two courses at the club, this season’s two tournaments), the 12-month grid with the dates marked (tournaments navy), every date in full, the documents, Join with the registration link and BAND, no hub chrome, no e-mails on the board',
      r['title'].startswith('Men’s Golf Association') and r['h1']=='Men’s Golf Association' and r['k'].startswith('Walnut Creek Country Club') and r['tag']=='Golf, friends and a full season.' and not r['side']
      and [x[0] for x in r['tabs']]==['Home','Season','The board','Documents','Join'] and all(x[1]==P+'#'+k for x,k in zip(r['tabs'],['home','season','board','documents','join'])) and r['tabs'][0][2] and r['chips']==['Home','Season','The board','Documents','Join'] and r['chipsShown']=='none' and r['stats']==0
      and [x[0] for x in r['cta']]==['Join the MGA','The 2027 season','Register for Spring Member-Guest'] and r['cta'][0][1].endswith('?org=mga&register=1') and r['cta'][1][1]==P+'#season' and 'tok-T1' in r['cta'][2][1]
      and [x[0] for x in r['next']]==['Spring membership meeting','Spring Member-Guest','Member-Member'] and r['next'][0][1]=='Jan 22' and r['next'][0][2]==P+'#ev-'+r['next'][0][2].split('#ev-')[1] and 'register.html?k=tok-T1' in r['next'][1][2]
      and r['panes']==[['home',False],['season',True],['board',True],['documents',True],['join',True]] and r['about'].startswith('The MGA is the men’s golf association') and r['glance'][0]=='Oak Course & Pecan Course at Walnut Creek Country Club' and r['glance'][1]=='2 tournaments · 1 open for registration' and r['touch']==['E-mail','Text messages','BAND'] and r['regs2']==[['Spring Member-Guest',r['regs2'][0][1]]] and 'tok-T1' in r['regs2'][0][1] and r['regsSeason']==1
      and r['board']==[['Pat Prez','President','PP'],['Ann Able','Treasurer','AA'],['Bo Baker','Secretary','BB']] and r['months']==['January','February','March','April','May','June','July','August','September','October','November','December']
      and [m[0] for m in r['marked']]==['January 22','April 17','April 18','October 1','October 2','October 3'] and [m[1] for m in r['marked']]==[False,True,True,True,True,True] and r['marked'][1][2]=='ev-T1'
      and r['rows']==['Spring membership meeting','Spring Member-Guest','Member-Member'] and len(r['regs'])==1 and 'tok-T1' in r['regs'][0]
      and r['docs'][0][0]=='MGA Bylaws' and '/public/sites/wccc/mga/' in r['docs'][0][1] and not r['members'] and r['join'].endswith('?org=mga&register=1') and r['band']=='https://band.us/n/abc' and '$150' in r['dues'] and r['mail']=='mailto:board@wcccmga.org' and 'Powered by' in r['foot'] and r['emails']==0 and not errs,(r,errs))
    r=await pg.evaluate("()=>{ document.querySelector('.st-top-nav a[data-go=season]').click(); return new Promise(res=>setTimeout(()=>res({path:location.pathname, hash:location.hash, panes:[...document.querySelectorAll('.st-pane')].map(x=>[x.id,x.classList.contains('hide')]), on:[...document.querySelectorAll('.st-top-nav a.on')].map(x=>x.textContent), h1:document.querySelector('#season .st-phead h1').textContent}),400)); }")
    bad+=check('Season in the top bar switches the pane and sets the hash — the address never leaves the page (<base href> used to send a bare #id to the hub)',r['path']=='/home/user/mga-app/index.html' and r['hash']=='#season' and r['panes']==[['home',True],['season',False],['board',True],['documents',True],['join',True]] and r['on']==['Season'] and r['h1']=='The 2027 MGA calendar',r)
    r=await pg.evaluate("()=>{ document.querySelector('.st-mm-g a[data-go=\"ev-T1\"]').click(); return new Promise(res=>setTimeout(()=>{ const d=document.getElementById('ev-T1'); res({hash:location.hash, open:d.open, facts:[...d.querySelectorAll('.st-facts b')].map(x=>x.textContent), reg:(d.querySelector('.st-row-d .st-btn')||{}).textContent}); },400)); }")
    bad+=check('a marked day on the grid opens that date in full: when, where, the Register button',r['hash']=='#ev-T1' and r['open'] and r['facts'][0].startswith('April 17–18') and 'Walnut Creek Country Club' in r['facts'] and r['reg']=='Register for Spring Member-Guest',r)
    r=await pg.evaluate("()=>{ document.querySelector('.st-top-nav a[data-go=home]').click(); return new Promise(res=>setTimeout(()=>res([location.hash, document.getElementById('home').classList.contains('hide'), document.getElementById('season').classList.contains('hide')]),300)); }")
    bad+=check('Home brings the hero back',r==['#home',False,True],r)
    H=await M.new_page(); await H.goto(page('index.html')+'?org=mga&tenant=wccc&site=1#board'); await H.wait_for_function("()=>!!document.querySelector('.st-hero h1')",timeout=15000); await H.wait_for_timeout(300)
    r=await H.evaluate("()=>[...document.querySelectorAll('.st-pane')].filter(x=>!x.classList.contains('hide')).map(x=>x.id)")
    bad+=check('a link straight to #board opens on that tab',r==['board'],r)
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
    doc=next(x for x in fdb._rows('org_sites') if x['org']=='mga')['doc']
    r=await p1.evaluate("()=>[rulesLink({slug:'fall-bash-d1'}), ownSiteBase()]")
    bad+=check('the website publishes a link-preview strip of the logo (a JPEG, 1200 × 420), and the rules & pairings link is on the organization’s own domain while the website is on',
        str(doc.get('strip') or '').startswith('data:image/jpeg;base64,') and r==['https://www.wcccmga.org/rules.html?e=fall-bash-d1','https://www.wcccmga.org/'],(str(doc.get('strip'))[:40],r))
    await p1.evaluate("()=>{ view.stab='site'; go('settings'); }"); await p1.wait_for_timeout(300)
    await p1.evaluate("()=>{ document.getElementById('stSecMembers').checked=true; document.getElementById('stBoardEmails').checked=true; document.getElementById('stSave').click(); }"); await p1.wait_for_timeout(600)
    doc=next(x for x in fdb._rows('org_sites') if x['org']=='mga')['doc']
    bad+=check('Members on: first and last names only (nothing else about a member); the board e-mails only when ticked',doc['members']==[{'first':'Ann','last':'Able'},{'first':'Pat','last':'Prez'}] and doc['board'][0]['email']=='mgaboard@x.org',(doc['members'],doc['board'][0]))
    await pg.reload(); await pg.wait_for_function("()=>!!document.getElementById('members')",timeout=15000); await pg.evaluate("()=>spGo('members',true)")
    r=await pg.evaluate("()=>({names:[...document.querySelectorAll('.st-letter div')].map(x=>x.textContent), letters:[...document.querySelectorAll('.st-letter h4')].map(x=>x.textContent), mails:[...document.querySelectorAll('.st-mail')].map(x=>x.textContent)})")
    bad+=check('the Members tab lists the members by letter; the board e-mails show when ticked',r['names']==['Able, Ann','Prez, Pat'] and r['letters']==['A','P'] and r['mails']==['mgaboard@x.org','ann@x.org','bo@x.org'],r)
    await p1.evaluate("()=>{ db.seasons['2028']={dues:{amount:175,installments:1}}; db.tournaments.push({id:'T9',name:'Opening Day 2028',season:'2028',startDate:'2028-03-04',days:1,venue:'',field:[],sponsors:[],tiers:[],income:[],perPlayer:[],lines:[],dayItems:[[]],actuals:{},schedule:[],decisions:[]}); persist(); render(); stYear.value='2028'; document.getElementById('stSaveHost').click(); }"); await p1.wait_for_timeout(700)
    doc=next(x for x in fdb._rows('org_sites') if x['org']=='mga')['doc']
    bad+=check('the year switcher: the page shows 2028 — its tournament count and its dues — while the rail stays on 2027',doc['year']=='2028' and doc['season']=={'year':'2028','tournaments':1} and doc['join']['dues']==175,(doc.get('year'),doc.get('season'),doc.get('join')))
    await p1.evaluate("()=>{ db.seasons['2029']={dues:{amount:0,installments:1}}; persist(); render(); stYear.value='2029'; document.getElementById('stSaveHost').click(); }"); await p1.wait_for_timeout(700)
    doc=next(x for x in fdb._rows('org_sites') if x['org']=='mga')['doc']
    bad+=check('a year with nothing loaded yet: no tournaments and no dues carried over from an earlier season',doc['year']=='2029' and doc['season']['tournaments']==0 and doc['join']['dues']==0,(doc.get('season'),doc.get('join')))
    E=await b.new_context(); await cloud(E,fdb,no_session=True); ep=await E.new_page(); await ep.goto(page('index.html')+'?org=mga&tenant=wccc&site=1#season'); await ep.wait_for_function("()=>!!document.querySelector('#season .st-phead h1')",timeout=15000); await ep.wait_for_timeout(300)
    r=await ep.evaluate("()=>({h1:document.querySelector('#season .st-phead h1').textContent, sub:document.querySelector('#season .st-phead .st-lede').textContent, marked:document.querySelectorAll('.st-mm-g a.on').length, eyebrows:[...document.querySelectorAll('#season .st-eyebrow')].map(x=>x.textContent), rows:[...document.querySelectorAll('#season .st-row')].length, up:[...document.querySelectorAll('#season .st-ev b')].map(x=>x.textContent), glance:[...document.querySelectorAll('#about .st-kv b')].map(x=>x.textContent)})")
    bad+=check('the Season tab shows the page’s year even with nothing dated in it: an empty 2029 grid, no other year’s rows, but Upcoming events (the next three from today, whatever the year) above it; At a glance says the calendar is being set',r['h1']=='The 2029 MGA calendar' and 'being set' in r['sub'] and r['marked']==0 and 'Also on the calendar' not in r['eyebrows'] and 'Coming up' in r['eyebrows'] and r['rows']==0 and r['up']==['Spring membership meeting','Spring Member-Guest','Member-Member'] and any('being set' in g for g in r['glance']),r)
    await E.close()
    await p1.evaluate("()=>{ stYear.value=''; document.getElementById('stSaveHost').click(); }"); await p1.wait_for_timeout(700)
    doc=next(x for x in fdb._rows('org_sites') if x['org']=='mga')['doc']
    bad+=check('Follow the hub’s season brings it back to 2027',doc['year']=='2027' and doc['join']['dues']==150,(doc.get('year'),doc.get('join')))
    await p1.evaluate("()=>document.getElementById('stOn').click()"); await p1.wait_for_timeout(700)
    row=next(x for x in fdb._rows('org_sites') if x['org']=='mga')
    await pg.reload(); await pg.wait_for_function("()=>!!document.querySelector('.st-hero h1')",timeout=15000)
    r=await pg.evaluate("()=>({tag:document.querySelector('.st-lede').textContent, secs:document.querySelectorAll('.st-sec').length})")
    bad+=check('Turn off: the row is off and the page says it is not published',row['status']=='off' and 'not published' in r['tag'] and r['secs']==0,(row['status'],r))
    await b.close()
  print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
asyncio.run(main())
