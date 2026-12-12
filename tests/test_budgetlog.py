"""The budget change log against the fake (budget-log-setup.sql, src/budgetlog.js). Run: python3 tests/test_budgetlog.py
Two board members on two devices: a line added, its budget changed, an actual typed, the entry fee, a sponsor's pledge, an organization
line and the dues — each lands as a row in budget_log under the login that made it, once, with what it was and what it is; opening and
browsing log nothing; a change that is not a budget figure logs nothing; one edit is still one write to the organization's row; the
Change log card on the tournament's Budget tab and on the Budget page, on the other device too; the CSV; an admin link signs with its
label; a fundraising event's goal, plan and expenses, an event from before the one expense list, and a very large save (the pure diff)."""
import asyncio,sys,json,time
from playwright.async_api import async_playwright
from _harness import FakeDB,cloud,page,seed_from_main
from test_sync import seed_main
async def open_hub(ctx,org,extra=''):
    pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(page('index.html')+'?org='+org+'&tenant=wccc'+extra); await pg.wait_for_function("()=>cloudReady",timeout=15000); await pg.wait_for_timeout(300); return pg,errs
async def settled(pgs,timeout=30):
    t0=time.time()
    while time.time()-t0<timeout:
        if all([await pg.evaluate("()=>openDocs().every(D=>D.st==='synced'&&!D.pushing&&!D.saveT)") for pg in pgs]):
            if len(set([await pg.evaluate("()=>openDocs().filter(D=>D.id!=='club').map(D=>D.id+':'+bare(D.db)).sort().join('|')") for pg in pgs]))==1: await pgs[0].wait_for_timeout(150); return
        await asyncio.sleep(0.25)
    raise AssertionError('devices did not settle')
async def main():
  bad=0
  def check(name,cond,info=''):
    nonlocal bad; print(('OK   ' if cond else 'FAIL ')+name,info); bad+=(not cond)
  fdb=FakeDB(); fdb.seed_tenant('wccc','Walnut Creek Country Club',{'golf':True}); seed_from_main(fdb,seed_main())
  fdb.seed_login('ann@x.org','wccc','staff',name='Ann A.'); fdb.seed_login('bo@x.org','wccc','org',['mga'],name='Bo B.')   # Ann is club staff, Bo a board login of the MGA
  log=lambda:fdb._rows('budget_log')
  slim=lambda r:{k:r.get(k) for k in ('by_email','by_name','year','scope','scope_name','line','what','action','old_v','new_v','money','org')}
  async with async_playwright() as p:
    b=await p.chromium.launch()
    A=await b.new_context(accept_downloads=True); await cloud(A,fdb); B=await b.new_context(); await cloud(B,fdb)
    fdb.me='u-ann@x.org'; a,ea=await open_hub(A,'mga'); fdb.me='u-bo@x.org'; bp,eb=await open_hub(B,'mga')
    check('the two devices are two logins',[await a.evaluate("()=>ACCESS.email"),await bp.evaluate("()=>ACCESS.email")]==['ann@x.org','bo@x.org'])
    # --- 1. opening, the first save that only normalises the seeded rows, and browsing log nothing
    await a.evaluate("()=>persist()"); await settled([a,bp])
    for v in ['dash','tournaments','budget','treasury','members']: await a.evaluate(f"()=>go('{v}')"); await a.wait_for_timeout(40)
    await a.evaluate("()=>{ go('tournament',{tid:db.tournaments[0].id}); for(const [k] of TT){ view.ttab=k; render(); } }"); await a.wait_for_timeout(900)
    check('opening the hub, the normalising save and browsing every page log nothing',log()==[],log()[:3])
    # --- 2. Ann adds an expense line through the Budget tab, then changes its budget
    fdb.writes.clear()
    await a.evaluate("()=>{ go('tournament',{tid:db.tournaments[0].id,ttab:'budget'}); document.querySelector('[data-badd=\"wide\"]').click(); document.getElementById('cw1').click(); document.getElementById('lDesc').value='Prizes'; document.getElementById('lBud').value='500'; document.getElementById('dSave').click(); }")
    await settled([a,bp])
    r=[slim(x) for x in log()]
    check('a line added on the Budget tab is one row: added, Prizes, budget $500, Ann by login and by name, the tournament and its season',
      r==[{'by_email':'ann@x.org','by_name':'Ann Able','year':'2026','scope':'tournament','scope_name':'Member-Member','line':'Prizes','what':'Budget','action':'add','old_v':None,'new_v':'500','money':True,'org':'mga'}],r)
    check('one budget edit is still one write to the organization row, none to the club row',fdb.writes['mga']==1 and fdb.writes['club']==0,dict(fdb.writes))
    await a.evaluate("()=>{ [...document.querySelectorAll('[data-b^=\"ln:\"]')][0].click(); document.getElementById('lBud').value='750'; document.getElementById('dSave').click(); }")
    await settled([a,bp])
    r=[slim(x) for x in log()][1:]
    check('its budget changed 500 → 750 is one row with both figures',len(r)==1 and (r[0]['line'],r[0]['what'],r[0]['action'],r[0]['old_v'],r[0]['new_v'],r[0]['by_email'])==('Prizes','Budget','change','500','750','ann@x.org'),r)
    await a.wait_for_timeout(300)
    card=await a.evaluate("()=>{ const c=document.querySelector('[data-blog]'); return c?{txt:c.textContent.replace(/\\s+/g,' '),rows:c.querySelectorAll('[data-blrow]').length}:null; }")
    check('the Change log card on the Budget tab lists both, newest first, in words, with who',card and card['rows']==2 and 'Ann Able' in card['txt'] and '$500 → $750' in card['txt'] and '(+$250)' in card['txt'] and 'Added Prizes' in card['txt'] and card['txt'].index('$500 → $750')<card['txt'].index('Added Prizes'),card)
    # --- 3. two people at once: Bo raises the entry fee while Ann types an actual — each row under its own login, once
    n0=len(log())
    await bp.evaluate("()=>{ db.tournaments[0].entryFee=275; persist(); }"); await a.evaluate("()=>{ db.tournaments[0].actuals.entryFees=1200; persist(); }")
    await settled([a,bp])
    r=sorted([(x['by_email'],x['line'],x['what'],x['old_v'],x['new_v']) for x in log()[n0:]])
    check('overlapping saves from two logins: the entry fee is Bo’s, the actual is Ann’s, one row each — a change merged in from the other device is never logged twice',
      r==[('ann@x.org','Entry fees','Actual','0','1200'),('bo@x.org','Entry fee','Per player','250','275')],r)
    check('both devices hold both changes',[await pg.evaluate("()=>[db.tournaments[0].entryFee,db.tournaments[0].actuals.entryFees]") for pg in (a,bp)]==[[275,1200],[275,1200]])
    # --- 4. not a budget figure: nothing
    n0=len(log()); await a.evaluate("()=>{ db.tournaments[0].name='Member-Member 2026'; db.tournaments[0].notes='x'; persist(); }"); await settled([a,bp])
    check('renaming the tournament and a note are not budget changes: no row',len(log())==n0,log()[n0:])
    # --- 5. sponsors, per-player, meals; the organization's own line and the dues
    n0=len(log())
    await bp.evaluate("()=>{ const t=db.tournaments[0]; t.sponsors.push({id:'sp1',company:'Acme Bank',tier:'Gold',pledged:2500,payments:[]}); t.perPlayer.push({id:'pp1',desc:'Tee gift',perPlayer:25,actual:0,notes:''}); t.dayItems[0].push({id:'it1',item:'Lunch',qty:150,unitCost:18,actual:0}); persist(); }"); await settled([a,bp])
    await bp.evaluate("()=>{ const t=db.tournaments[0]; t.sponsors[0].pledged=5000; t.sponsors[0].payments.push({id:'p1',amount:1000}); t.dayItems[0][0].qty=160; t.plannedPlayers=160; persist(); }"); await settled([a,bp])
    r=[(x['line'],x['what'],x['action'],x['old_v'],x['new_v'],x['money']) for x in log()[n0:]]
    check('a sponsor, a per-player item and a meal added; then the pledge, the quantity and the planned players changed — a payment received is not logged',
      sorted(r[:3])==sorted([('Sponsor · Acme Bank','Pledged','add',None,'2500',True),('Tee gift','Per player','add',None,'25',True),('Day 1 · Lunch','Unit cost','add',None,'18',True)]) and
      sorted(r[3:])==sorted([('Sponsor · Acme Bank','Pledged','change','2500','5000',True),('Day 1 · Lunch','Quantity','change','150','160',False),('Players','Planned','change','150','160',False)]),r)
    n0=len(log())
    await a.evaluate("()=>{ go('budget'); document.getElementById('sbAdd').click(); document.getElementById('slD').value='Year-end banquet'; document.getElementById('slB').value='3000'; document.getElementById('dSave').click(); }"); await settled([a,bp])
    await a.evaluate("()=>{ db.seasons[Y()].dues.amount=100; persist(); }"); await settled([a,bp])
    r=[(x['scope'],x['year'],x['line'],x['what'],x['action'],x['old_v'],x['new_v']) for x in log()[n0:]]
    check('an organization line added and the dues changed are the organization’s own rows for the season',r==[('org','2026','Year-end banquet','Budget','add',None,'3000'),('org','2026','Annual dues','Per member','change','90','100')],r)
    await a.evaluate("()=>go('budget')"); await a.wait_for_timeout(3200)   # the other login's rows arrive with the merge of its save
    card=await a.evaluate("()=>{ const c=document.querySelector('[data-blog]'); return c?{txt:c.textContent.replace(/\\s+/g,' '),rows:c.querySelectorAll('[data-blrow]').length,more:!!c.querySelector('[data-blmore]'),head:[...c.querySelectorAll('.th span')].map(x=>x.textContent)}:null; }")
    check('the Budget page’s Change log is the whole year: both people, a Program column (the tournament, the MGA’s own lines)',card and card['head']==['When','Who','Program','Change'] and 'Ann Able' in card['txt'] and 'Bo Baker' in card['txt'] and 'MGA lines' in card['txt'] and 'Member-Member' in card['txt'] and card['rows']==len(log()),card and (card['rows'],len(log()),card['txt'][:300]))
    # --- 6. a line removed says what it was; the other device's card picks everything up
    n0=len(log()); await a.evaluate("()=>{ const t=db.tournaments[0]; t.lines=t.lines.filter(l=>l.desc!=='Prizes'); persist(); }"); await settled([a,bp])
    r=[(x['line'],x['action'],x['old_v'],x['new_v']) for x in log()[n0:]]; check('removing the line is one row with the budget it carried',r==[('Prizes','remove','750',None)],r)
    await bp.evaluate("()=>{ go('tournament',{tid:db.tournaments[0].id,ttab:'budget'}); }"); await bp.wait_for_timeout(500)
    card=await bp.evaluate("()=>{ const c=document.querySelector('[data-blog]'); return c?{txt:c.textContent.replace(/\\s+/g,' '),rows:c.querySelectorAll('[data-blrow]').length,more:c.querySelector('[data-blmore]')&&c.querySelector('[data-blmore]').textContent}:null; }")
    nt=len([x for x in log() if x['scope']=='tournament'])
    check('Bo’s Budget tab shows the tournament’s log with Ann’s changes too: the newest eight, and Show all',card and card['rows']==8 and 'Removed Prizes' in card['txt'] and 'was $750' in card['txt'] and card['more']==f'Show all {nt}',card)
    await bp.evaluate("()=>document.querySelector('[data-blmore]').click()"); check('Show all lists every one',await bp.evaluate("()=>document.querySelectorAll('[data-blrow]').length")==nt)
    async with a.expect_download() as dl:
        await a.evaluate("()=>{ go('budget'); }"); await a.wait_for_timeout(3200); await a.evaluate("()=>document.querySelector('[data-blcsv]').click()")
    d=await dl.value; csv=open(await d.path()).read()
    check('the CSV carries when, who, the login, the program, the line, was and now',d.suggested_filename=='budget-changes-2026.csv' and csv.splitlines()[0]=='"When","Who","Login","Year","Program","Line","Figure","Action","Was","Now"' and '"Bo Baker","bo@x.org","2026","Member-Member","Entry fee","Per player","change","250","275"' in csv and len(csv.splitlines())==len(log())+1,(d.suggested_filename,csv[:300]))
    # --- 7. an admin link: the rows are signed with the link's label, written and read through the key
    fdb.me='u-ann@x.org'; cp,ec=await open_hub(A,'club')
    await cp.evaluate("()=>{ CLUB.orgs.push({id:'misfits',kind:'group',name:'The Misfits',short:'Misfits'}); persist(); }"); await settled([cp])
    link=await cp.evaluate("()=>newAdminLink(CLUB.orgs.find(o=>o.id==='misfits'),'Dave')")
    C=await b.new_context(); await cloud(C,fdb,no_session=True); k=await C.new_page(); ek=[]; k.on('pageerror',lambda e:ek.append(str(e)))
    await k.goto(page('index.html')+'?org=misfits&tenant=wccc#key='+link['token']); await k.wait_for_function("()=>cloudReady",timeout=15000); await k.wait_for_timeout(300)
    await k.evaluate("()=>{ const t=newTournament({season:Y(),name:'Misfit Open',days:1,startDate:Y()+'-05-02',venue:'',teamSize:2}); db.tournaments.push(t); persist(); }"); await k.wait_for_function("()=>openDocs().every(D=>D.st==='synced'&&!D.pushing&&!D.saveT)",timeout=15000)
    await k.evaluate("()=>{ db.tournaments[0].lines.push({id:'l9',desc:'Trophies',group:'Prizes',budget:200,actual:0,notes:''}); persist(); }"); await k.wait_for_function("()=>openDocs().every(D=>D.st==='synced'&&!D.pushing&&!D.saveT)",timeout=15000); await k.wait_for_timeout(300)
    r=[(x['by_email'],x['by_name'],x['scope_name'],x['line'],x['action'],x['new_v']) for x in log() if x['org']=='misfits']
    check('on an admin link: the tournament added, then its line — signed “Admin link · Dave”, no e-mail',r==[(None,'Admin link · Dave','Misfit Open','','add',None),(None,'Admin link · Dave','Misfit Open','Trophies','add','200')],r)
    await k.evaluate("()=>go('tournament',{tid:db.tournaments[0].id,ttab:'budget'})"); await k.wait_for_timeout(500)
    card=await k.evaluate("()=>{ const c=document.querySelector('[data-blog]'); return c?c.textContent.replace(/\\s+/g,' '):null; }")
    check('the link’s own Budget tab reads its log through the key, and nobody else’s',card and 'Admin link · Dave' in card and 'Added Trophies' in card and 'Ann Able' not in card,card and card[:300])
    # --- 8. the pure diff: a fundraising event, an event from before the one expense list, a very large save, text and blanks
    r=await a.evaluate("""()=>{ const ev=(x)=>({fund:{events:[Object.assign({id:'e1',name:'Gala',date:'2027-03-06',goal:50000,budget:{streams:{tickets:20000}},expenses:[{id:'x1',name:'Venue',budget:8000,actual:0}]},x)]}});
      const d1=budgetDiff(ev({}),ev({goal:60000,budget:{streams:{tickets:25000,silent:15000}},expenses:[{id:'x1',name:'Venue & staff',budget:9000,actual:8750},{id:'x2',name:'Band',budget:2500,actual:0}]})).map(x=>[x.year,x.scope,x.scope_name,x.line,x.what,x.action,x.old_v,x.new_v]);
      const d2=budgetDiff({fund:{events:[{id:'e1',name:'Gala',date:'2027-03-06',budget:{streams:{},expenses:[{id:'o1',name:'Venue',amount:8000}]},expenses:[]}]}},ev({goal:0,budget:{streams:{}}}));
      const big=n=>({tournaments:[{id:'t1',name:'Open',season:'2027',lines:Array.from({length:n},(_,i)=>({id:'l'+i,desc:'Line '+i,budget:i+1}))}]}); const d3=budgetDiff(big(0),big(200));
      const same=budgetDiff({tournaments:[{id:'t1',name:'Open',season:'2027',entryFee:'',lines:[{id:'a',desc:'Prizes ',budget:'500',actual:null}],actuals:{}}],seasons:{'2027':{lines:[],dues:{amount:'90'}}}},{tournaments:[{id:'t1',name:'Open',season:'2027',entryFee:0,skinsFee:0,plannedPlayers:0,lines:[{id:'a',desc:'Prizes',group:'',budget:500,actual:0,notes:'n'}],income:[],perPlayer:[],dayItems:[[],[],[]],sponsors:[],actuals:{entryFees:0,skins:0,skinsPaid:0}}],seasons:{'2027':{lines:[],dues:{amount:90,installments:1}},'2028':{lines:[],dues:{amount:90}}}});
      return {d1,d2,n3:d3.length,last:d3[d3.length-1],same}; }""")
    check('a fundraising event: the goal, a stream’s plan changed and one planned for the first time, an expense renamed, its budget and actual, a new expense',
      sorted(r['d1'])==sorted([['2027','event','Gala','Goal','Goal','change','50000','60000'],['2027','event','Gala','Income · Tickets','Plan','change','20000','25000'],['2027','event','Gala','Income · Silent auction','Plan','change',None,'15000'],
        ['2027','event','Gala','Venue & staff','Name','change','Venue','Venue & staff'],['2027','event','Gala','Venue & staff','Budget','change','8000','9000'],['2027','event','Gala','Venue & staff','Actual','change','0','8750'],['2027','event','Gala','Band','Budget','add',None,'2500']]),r['d1'])
    check('an event from before the one expense list folding on load is nobody’s change',r['d2']==[],r['d2'])
    check('a save with 200 changes writes 60 rows, the last saying how many more there were',r['n3']==60 and r['last']['action']=='bulk' and r['last']['new_v']=='141 more changes in the same save',(r['n3'],r['last']))
    check('blanks, text numbers, a trailing space and a brand-new season are not changes',r['same']==[],r['same'])
    check('no page errors',not ea and not eb and not ec and not ek,(ea,eb,ec,ek))
    await b.close()
  print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
asyncio.run(main())
