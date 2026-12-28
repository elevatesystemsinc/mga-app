"""Cart signs: half-letter signs (8.5 x 5.5 in, two to an upright letter page) for the groups ticked in the Groups list.
Run: python3 tests/test_cartsigns.py
Against the fake: the Groups list has a Cart sign column; with nothing ticked the button says what to do; two groups ticked give
four signs (a cart is two players of a team, lowest index first) on two pages; the sign's data carries the hole, the tee and no
index; the header box ticks and clears every group; the button downloads the PDF."""
import asyncio,sys,json
from playwright.async_api import async_playwright
from _harness import page,FakeDB,cloud
BUILD="""()=>{ const t=newTournament({season:Y(),name:'Fall Bash',days:1,startDate:new Date().toISOString().slice(0,10),venue:'',teamSize:4}); t.course='pecan'; db.tournaments.push(t);
  for(let i=0;i<24;i++) t.field.push({id:uid(),memberId:'q'+i,team:Math.floor(i/4)+1,paid:true,skins:false,answers:{}});
  t.rounds=defaultRounds(t); Object.assign(t.rounds[0],{game:'split',format:'split',front:'scramble',back:'shamble',count:2,teamSize:4,scoring:'net'});
  ensureTournamentScoring(t); const ev=roundEvent(t.rounds[0]); syncRoundEvent(t,ev);
  const byT={}; ev.pool.forEach(p=>{ (byT[p.team]=byT[p.team]||[]).push(p); }); ev.pool=[];
  Object.keys(byT).sort((a,b)=>+a.slice(1)-+b.slice(1)).forEach((k,i)=>{ ev.groups.push({id:uid(),code:'G'+(i+1)+'XQZ',label:'Pecan '+(i+1),course:'pecan',startHole:i+1,teeTime:'',players:byT[k].slice().reverse()}); });
  golfSave(ev); view.geid=ev.id; view.getab='groups'; view.ggv='list'; go('golf'); return {n:evPlayers(ev).length, id:ev.id}; }"""
T="const t=db.tournaments.find(x=>x.name==='Fall Bash'), ev=roundEvent(t.rounds[0]);"
async def main():
  bad=0
  def check(name,cond,info=''):
    nonlocal bad; print(('OK   ' if cond else 'FAIL ')+name,'' if cond else info); bad+=(not cond)
  async with async_playwright() as p:
    b=await p.chromium.launch()
    fdb=FakeDB(); fdb.seed_tenant('wccc','Walnut Creek Country Club',{'golf':True},login_email='pro@wccc.org',plan='golf')
    people=[{'id':'q%d'%i,'first':'P%02d'%i,'last':'Player%02d'%i,'hcp':'%d.0'%(23-i),'status':'Active'} for i in range(24)]
    fdb.seed('mga_hub','club',{'v':2,'id':'club','kind':'club','name':'Walnut Creek Country Club','short':'WCCC','members':people,'orgs':[{'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA'}],'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[],'board':[],'_rev':2,'_w':'x','_at':1})
    fdb.seed('mga_hub','mga',{'v':2,'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA','memberships':[{'id':x['id'],'status':'Active','joined':'2026-01-01'} for x in people],'board':[],'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[],'_rev':2,'_w':'x','_at':1})
    fdb.seed_login('pro@wccc.org','wccc','staff',name='Head Pro'); fdb.me='u-pro@wccc.org'
    c1=await b.new_context(viewport={'width':1280,'height':900},accept_downloads=True); await cloud(c1,fdb); hub=await c1.new_page(); e1=[]; hub.on('pageerror',lambda e:e1.append(str(e))); hub.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await hub.goto(page('index.html')+'?org=mga&tenant=wccc')
    try: await hub.wait_for_function("()=>cloudReady",timeout=15000)
    except Exception: pass
    await hub.wait_for_timeout(500)
    ev=await hub.evaluate(BUILD); await hub.wait_for_timeout(400)
    r=await hub.evaluate("()=>({btn:document.getElementById('ggCart').textContent.trim(), head:[...document.querySelectorAll('.tr.th span')].map(x=>x.textContent.trim()).filter(Boolean), boxes:[...document.querySelectorAll('[data-ggcs]')].map(x=>x.checked), all:document.getElementById('ggCsAll').checked})")
    check('the Groups list has a Cart sign column with a box per group, none ticked, and a Cart signs button',r['btn']=='Cart signs' and 'Cart sign' in r['head'] and r['boxes']==[False]*6 and not r['all'],json.dumps(r))
    await hub.click('#ggCart'); await hub.wait_for_timeout(300)
    r=await hub.evaluate("()=>(document.getElementById('toast')||document.querySelector('.toast')||{}).textContent||''")
    check('with nothing ticked the button says to tick the groups first','Tick the groups that need a cart sign' in r,r)
    boxes=hub.locator('[data-ggcs]'); await boxes.nth(0).check(); await hub.wait_for_timeout(200); await hub.locator('[data-ggcs]').nth(2).check(); await hub.wait_for_timeout(300)
    r=await hub.evaluate("()=>{ "+T+" return {btn:document.getElementById('ggCart').textContent.trim(), on:ev.groups.map(g=>!!g.cartSign), open:!!document.querySelector('#drawer.open, .drawer.open'), signs:cartSigns(ev).map(s=>({names:s.names,team:s.team,cart:s.cart,where:s.where,tees:s.tees,keys:Object.keys(s).sort()})), ix:n=>playerIndex(ev.groups.flatMap(g=>g.players).find(p=>p.name===n))}; }")
    check('two groups ticked (the row did not open): the button counts them and they are saved on the groups',r['btn']=='Cart signs · 2 groups' and r['on']==[True,False,True,False,False,False] and not r['open'],json.dumps(r)[:300])
    S=r['signs']
    check('four signs — two carts a team, two players each, the hole they start on and the tee',len(S)==4 and all(len(s['names'])==2 for s in S) and [s['where'] for s in S]==['Hole 1','Hole 1','Hole 3','Hole 3'] and [s['team'] for s in S]==[1,1,3,3] and [s['cart'] for s in S]==['Cart 1 of 2','Cart 2 of 2']*2 and all(s['tees']==['White'] for s in S),json.dumps(S))
    check('a cart is the team’s players in the order of the pairings sheet (lowest index first), though the group seats them the other way',S[0]['names']==['P03 Player03','P02 Player02'] and S[1]['names']==['P01 Player01','P00 Player00'],json.dumps(S[:2]))
    check('nothing but names, the start and the tee rides on a sign — no index, no handicap',all(set(s['keys'])=={'names','tees','team','cart','where','time','hole','course','multi','sg','g'} for s in S),json.dumps(S[0]['keys']))
    r=await hub.evaluate("async()=>{ "+T+" const d=await cartSignsPDF(ev,{returnDoc:true}), ps=d.internal.pageSize; t.teeMix={per:'nine',tees:[{name:'Gold',n:1},{name:'Red',n:3},{name:'White',n:3},{name:'Blue',n:2}]}; const d2=await cartSignsPDF(ev,{returnDoc:true}); delete t.teeMix; return {n:d.getNumberOfPages(), w:ps.getWidth(), h:ps.getHeight(), n2:d2.getNumberOfPages(), size:d.output('arraybuffer').byteLength}; }")
    check('the PDF is two upright letter pages — two 8.5 × 5.5 in signs a page — with or without a tee box challenge',r['n']==2 and r['w']==612 and r['h']==792 and r['n2']==2 and r['size']>20000,json.dumps(r))
    async with hub.expect_download() as dl:
      await hub.click('#ggCart')
    d=await dl.value
    check('the button downloads it',d.suggested_filename=='fall-bash-cart-signs.pdf',d.suggested_filename)
    await hub.check('#ggCsAll'); await hub.wait_for_timeout(300)
    r=await hub.evaluate("async()=>{ "+T+" const d=await cartSignsPDF(ev,{returnDoc:true}); return {btn:document.getElementById('ggCart').textContent.trim(), on:ev.groups.filter(g=>g.cartSign).length, signs:cartSigns(ev).length, pages:d.getNumberOfPages()}; }")
    check('the header box ticks every group: twelve signs on six pages',r['btn']=='Cart signs · 6 groups' and r['on']==6 and r['signs']==12 and r['pages']==6,json.dumps(r))
    await hub.uncheck('#ggCsAll'); await hub.wait_for_timeout(300)
    r=await hub.evaluate("()=>{ "+T+" return {btn:document.getElementById('ggCart').textContent.trim(), on:ev.groups.filter(g=>g.cartSign).length, keys:ev.groups.some(g=>'cartSign' in g)}; }")
    pub=next(x for x in fdb._rows('golf_events') if x['id']==ev['id'])['public']
    check('and clears them; the ticks are never part of the published copy',r['btn']=='Cart signs' and r['on']==0 and not r['keys'] and 'cartSign' not in json.dumps(pub),json.dumps(r))
    check('no page errors',not e1,str(e1)[:400])
    await b.close()
  sys.exit(1 if bad else 0)
asyncio.run(main())
