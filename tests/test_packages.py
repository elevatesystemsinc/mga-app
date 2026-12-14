"""The four packages and their sub-modules (modcore.js), against the fake.
Run: python3 tests/test_packages.py
A golf-only club (the old row shape) sees golf, the directory, the calendar and no facility, billing or fundraising pages; a club on
Facility management without billing sees its bookings and registers, Online payments in place of Billing setup, only the facilities
of the sub-modules it has, and no member accounts; a nonprofit on the old row shape keeps every fundraising tab, on the new shape
with auctions off loses the auction tabs and Contacts; the member portal and the public booking page refuse when their switch is off;
the normalizer reads the old rows and locks billing to facility."""
import asyncio,sys
from playwright.async_api import async_playwright
from _harness import FakeDB,cloud,page
def club_doc(name='Oak Ridge Golf Club',orgs=None):
    return {'v':2,'id':'club','kind':'club','name':name,'short':'ORGC','members':[{'id':'p1','first':'Ann','last':'Able','email':'ann@x.org','status':'Active'}],'orgs':orgs or [{'id':'mga','kind':'association','name':'MGA','short':'MGA'}],
            'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[],'_rev':3,'_w':'x','_at':1}
async def open_page(ctx,q,ready="()=>cloudReady"):
    pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(page('index.html')+q)
    try: await pg.wait_for_function(ready,timeout=15000)
    except Exception: pass
    await pg.wait_for_timeout(400); return pg,errs
def check(label,ok,r,errs=None):
    print(('OK  ' if ok else 'FAIL'),label,r,errs or ''); return 0 if ok else 1
NAV="()=>[...document.querySelectorAll('#nav .nav[data-go]')].map(b=>b.dataset.go)"
async def main():
    bad=0; fdb=FakeDB()
    fdb.seed_tenant('golfonly','Oak Ridge Golf Club',{'golf':True},hosts=['golfonly.flagstickhub.com'],login_email='pro@golfonly.org'); fdb.seed('mga_hub','club',club_doc(),'golfonly'); fdb.seed_login('pro@golfonly.org','golfonly','staff',name='Pro')
    FAC={'golf':True,'facility':{'teesheet':True,'lessons':True,'pos':True,'closeout':True,'golfshop':True,'staff':True,'payments':True,'reports':True}}
    fdb.seed_tenant('semi','Pines Golf Club',FAC,hosts=['semi.flagstickhub.com'],login_email='pro@semi.org'); fdb.seed('mga_hub','club',club_doc('Pines Golf Club'),'semi'); fdb.seed_login('pro@semi.org','semi','staff',name='Pro')
    fdb.seed_tenant('np','Caddie Fund',{'golf':True,'events':True,'pos':True},hosts=['np.flagstickhub.com'],login_email='ed@np.org',kind='nonprofit'); fdb.seed('mga_hub','club',dict(club_doc('Caddie Fund',orgs=[]),fund={'events':[{'id':'e1','name':'Gala','kind':'gala','date':'2026-10-10'}]}),'np'); fdb.seed_login('ed@np.org','np','staff',name='ED')
    fdb.seed_tenant('np2','Caddie Fund 2',{'golf':{'tournaments':True,'golfevents':True},'fund':{'fundevents':True,'raffles':True,'checkout':True},'facility':{'pos':True}},hosts=['np2.flagstickhub.com'],login_email='ed@np2.org',kind='nonprofit'); fdb.seed('mga_hub','club',dict(club_doc('Caddie Fund 2',orgs=[]),fund={'events':[{'id':'e1','name':'Gala','kind':'gala','date':'2026-10-10'}]}),'np2'); fdb.seed_login('ed@np2.org','np2','staff',name='ED')
    fdb.seed_tenant('noportal','Elm Club',{'golf':True,'facility':True,'billing':{'accounts':True,'family':False,'portal':False}},hosts=['noportal.flagstickhub.com'],login_email='pro@noportal.org'); fdb.seed('mga_hub','club',club_doc('Elm Club'),'noportal'); fdb.seed_login('pro@noportal.org','noportal','staff',name='Pro')
    async with async_playwright() as p:
        b=await p.chromium.launch()
        # ---- 1. a golf-only club on the old row shape: no facility, billing or fundraising pages; the calendar and Dues collection stay
        fdb.me='u-pro@golfonly.org'; c1=await b.new_context(); await cloud(c1,fdb); h1,e1=await open_page(c1,'?org=club&tenant=golfonly.flagstickhub.com')
        r=await h1.evaluate("()=>({nav:"+NAV[4:]+", mods:['facility','teesheet','pos','accounts','portal','fundevents','associations','groups','tournaments','club','events','billing'].map(k=>hasModule(k)), plan:planOf(TENANT_INFO.modules)})")
        bad+=check('golf-only club: the rail is golf, the directory, communications, dues collection, the calendar and the club pages — no facility, billing or fundraising',r['nav']==['dash','tournaments','golf','library','members','companies','notices','collections','logins','calendar','events','orgs','treasury','budget','surveys','settings'] and r['mods']==[False,False,False,False,False,False,True,True,True,False,False,False] and r['plan']=='golf' and not e1,r,e1)
        r=await h1.evaluate("""async()=>{ go('billsetup'); await new Promise(r=>setTimeout(r,200)); const a=view.page; go('accounts'); await new Promise(r=>setTimeout(r,200)); const b=view.page; go('bookings'); await new Promise(r=>setTimeout(r,200)); const c=view.page; go('settings'); await new Promise(r=>setTimeout(r,300));
          const st=[...document.querySelectorAll('#main .setupcard b .chip')].map(x=>x.textContent); return {a,b,c,whats:!![...document.querySelectorAll('#main h2')].find(h=>h.textContent.includes('What’s on')),st}; }""")
        bad+=check('its gated pages bounce to the dashboard; Settings → What’s on names Golf management on and the other three off',r['a']=='dash' and r['b']=='dash' and r['c']=='dash' and r['whats'] and r['st']==['on','off','off','off'],r)
        # ---- 2. Facility management without billing, racket sports and aquatics off
        fdb.me='u-pro@semi.org'; c2=await b.new_context(); await cloud(c2,fdb); h2,e2=await open_page(c2,'?org=club&tenant=semi.flagstickhub.com')
        r=await h2.evaluate("()=>({nav:"+NAV[4:]+", label:(document.querySelector('#nav [data-go=billsetup] span')||{}).textContent, facs:bookFacilities().map(f=>f.id), kinds:facKinds().map(k=>k[0]), pub:pubOn(), fam:familyOn(), portal:portalOn(), acct:acctOn(), pay:payModule(), plan:planOf(TENANT_INFO.modules)})")
        bad+=check('facility without billing: tee sheet, golf shop, registers, staff, reports and Online payments on the rail; no racket / aquatics sheets, no member accounts',r['nav']==['dash','tournaments','golf','teesheet','library','proshop','golfstaff','pos','postickets','closeout','posmenu','fnbstaff','members','companies','notices','collections','billsetup','logins','calendar','events','bookings','staff','reports','orgs','treasury','budget','surveys','settings'] and r['label']=='Online payments' and r['facs']==['tee','lessons'] and r['kinds']==['tee','lesson'] and not r['pub'] and not r['fam'] and not r['portal'] and not r['acct'] and r['pay'] and r['plan']=='club' and not e2,r,e2)
        r=await h2.evaluate("""async()=>{ go('billsetup'); await new Promise(r=>setTimeout(r,300)); const h=document.querySelector('#main h1').textContent, card=document.querySelector('#main h2').textContent, classes=!!document.getElementById('bsNewC'); go('booksetup'); await new Promise(r=>setTimeout(r,300));
          const cards=[...document.querySelectorAll('#main .grid .card.pad b')].map(x=>x.textContent), pubCard=!![...document.querySelectorAll('#main h2')].find(x=>x.textContent==='Public booking'); facilityDrawer(null); await new Promise(r=>setTimeout(r,200)); const kinds=[...document.querySelectorAll('#fK option')].map(o=>o.value), pubBox=!!document.getElementById('fPub'); closeDrawer(); return {h,card,classes,cards,pubCard,kinds,pubBox}; }""")
        bad+=check('Billing setup is the Online payments card alone; Facilities lists the tee sheet and golf lessons only, no Public booking card, New facility offers only those kinds',r['h']=='Online payments' and r['card'].startswith('Online payments') and not r['classes'] and r['cards']==['Tee sheet','Golf lessons'] and not r['pubCard'] and r['kinds']==['tee','lesson'] and not r['pubBox'],r)
        # ---- 3. a nonprofit on the old row shape keeps every fundraising tab; on the new shape with auctions off the auction tabs and Contacts go
        fdb.me='u-ed@np.org'; c3=await b.new_context(); await cloud(c3,fdb); h3,e3=await open_page(c3,'?org=club&tenant=np.flagstickhub.com')
        r=await h3.evaluate("()=>({fund:fundOn(), tabs:fundTabs({kind:'gala'}).map(t=>t[0]), contacts:contactsOn(), nav:"+NAV[4:]+", staff:staffOn(), pos:posOn()})")
        bad+=check('nonprofit on the old row (golf + events + pos): fundraising with every tab, Contacts, the register and Users',r['fund'] and r['tabs']==['overview','guests','sponsors','silent','live','raffles','checkout','budget','money'] and r['contacts'] and r['nav'][:2]==['dash','fund'] and 'pos' in r['nav'] and r['staff'] and r['pos'] and not e3,r,e3)
        fdb.me='u-ed@np2.org'; c4=await b.new_context(); await cloud(c4,fdb); h4,e4=await open_page(c4,'?org=club&tenant=np2.flagstickhub.com')
        r=await h4.evaluate("""async()=>{ view.fid='e1'; go('fundev'); await new Promise(r=>setTimeout(r,300)); return {tabs:[...document.querySelectorAll('#main .tab[data-ft]')].map(x=>x.dataset.ft), contacts:contactsOn(), nav:"""+NAV[4:]+""", staff:staffOn(), lib:hasModule('library'), closeout:closeoutOn()}; }""")
        bad+=check('nonprofit on the new shape, auctions and contacts off, no staff or close-out: the event page has no auction tabs, Contacts is off, the rail loses the game library and the close-out',r['tabs']==['overview','guests','sponsors','raffles','checkout','budget','money'] and not r['contacts'] and 'library' not in r['nav'] and 'closeout' not in r['nav'] and 'pos' in r['nav'] and not r['staff'] and not r['lib'] and not r['closeout'] and not e4,r,e4)
        # ---- 4. the member portal and the public booking page read the switches
        c5=await b.new_context(); await cloud(c5,fdb,no_session=True); p5=await c5.new_page(); await p5.goto(page('member.html')+'?tenant=noportal.flagstickhub.com'); await p5.wait_for_timeout(1200)
        r=await p5.evaluate("()=>document.body.innerText")
        bad+=check('the member portal refuses when the Member portal switch is off',"not on at this club" in r,r[:120])
        p6=await c5.new_page(); await p6.goto(page('book.html')+'?c=golfonly'); await p6.wait_for_timeout(1200)
        r=await p6.evaluate("()=>document.body.innerText")
        bad+=check('the public booking page refuses when Public booking is off',"not open here" in r,r[:120])
        # ---- 5. the normalizer: old rows, billing locked to facility, a subscription keeps a club's sub-module settings
        r=await h2.evaluate("""()=>{ const N=normModules; return {club:N({golf:true,club:true,pos:true,billing:true}), pos:N({golf:true,pos:true}).facility, ev:N({golf:true,events:true}).fund, billAlone:N({golf:true,billing:true}).billing, golfOff:N({golf:false}).golf, partial:N({facility:{teesheet:true}}).facility,
          keep:applyPackages({golf:true,facility:{teesheet:true,pos:true}},catalogPackages('club')), addon:applyPackages({golf:true},catalogPackages('pos')).facility, cat:[catalogPackages('club').map(x=>x[0]),catalogPackages('events').map(x=>x[0]),catalogPackages('billing').map(x=>x[0])], names:[moduleName('club'),moduleName('teesheet'),moduleName('fund')]}; }""")
        allon=lambda o:isinstance(o,dict) and all(o.values())
        bad+=check('normModules: club → facility + billing whole, pos → the registers only, events → fundraising, billing alone stays off, golf:false off, a partial facility keeps its boxes',
            allon(r['club']['golf']) and allon(r['club']['facility']) and allon(r['club']['billing']) and r['club']['fund'] is False and r['pos']['pos'] and r['pos']['teesheet'] is False and allon(r['ev']) and r['billAlone'] is False and r['golfOff'] is False and r['partial']['teesheet'] and r['partial']['racket'] is False,r)
        bad+=check('applyPackages: a club already on Facility keeps its sub-module choices when the contract adds billing; the pos add-on gives the registers alone; catalog values map to packages',
            r['keep']['facility']['teesheet'] and r['keep']['facility']['racket'] is False and allon(r['keep']['billing']) and r['addon']['pos'] and r['addon']['teesheet'] is False and r['cat']==[['facility','billing'],['fund'],['billing']] and r['names']==['Facility + billing','Tee sheet','Fundraising / nonprofit'],{k:r[k] for k in ('keep','addon','cat','names')})
        await b.close()
    print('ALL OK' if not bad else f'{bad} FAILED'); return bad
if __name__=='__main__': sys.exit(asyncio.run(main()))
