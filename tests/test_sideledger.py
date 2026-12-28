"""Side games count on the Ledger (the owner, Dec 19, 2026: "Any small group game should also count against the ledger… if we're playing a
side game inside a group, that should count for plus and minus money in the ledger"). Against the fake. Run: python3 tests/test_sideledger.py
A cart of five plays a $10 stroke-play pot and sets a 6-4 wolf up on a phone. The hub's Ledger reads the cart's side game, snapshots the money
on the game (one write, zero-sum) and adds it to each player's net; browsing again writes nothing; the next hole and a corrected score follow;
an admin link reads the same through hub_key_side and shows the Side games card; a failed read changes nothing; an old game is not re-read
until it is opened; "End it" on the phone takes the money off the Ledger."""
import asyncio,sys,json,copy,time
from playwright.async_api import async_playwright
from _harness import FakeDB,cloud,local,page
NAMES=['Ann Able','Bo Baker','Cy Cole','Di Dunn','Ed Eng']
async def main():
  bad=0
  def check(name,cond,info=''):
    nonlocal bad; print(('OK   ' if cond else 'FAIL ')+name,info); bad+=(not cond)
  fdb=FakeDB()
  async def wait(fn,timeout=12):
    t0=time.time()
    while time.time()-t0<timeout:
      if fn(): return True
      await asyncio.sleep(0.15)
    return False
  def game(): return (fdb.get('mga_hub','misfits').get('games') or [{}])[0]
  def side(): return copy.deepcopy(game().get('side'))
  async with async_playwright() as p:
    b=await p.chromium.launch()
    # --- the hub in local mode builds the group, the game and its event, so every shape is the real one
    L=await b.new_context(); mk=await L.new_page(); await local(mk)
    await mk.goto(page('index.html')+'?org=club'); await mk.wait_for_function("()=>typeof publicEvent==='function'&&!!db")
    await mk.evaluate("(N)=>{ CLUB.orgs.push({id:'misfits',kind:'group',name:'The Misfits',short:'Misfits'}); N.forEach((x,i)=>{ const [f,l]=x.split(' '); CLUB.members.push({id:'p'+i,first:f,last:l,hcp:'0.0',status:'Active'}); }); persist(); }",NAMES)
    await mk.goto(page('index.html')+'?org=misfits'); await mk.wait_for_function("()=>typeof publicEvent==='function'&&!!db&&db.id==='misfits'")
    built=await mk.evaluate("""()=>{ CLUB.members.forEach(m=>db.memberships.push({id:m.id,status:'Active',joined:'',notes:''})); persist(); go('games'); designGame(null); const d=GD.draft; d.name='Friday game'; d.date=new Date().toISOString().slice(0,10); d.pots[0].entry=10; render(); document.getElementById('gdSave').click();
      const g=GAME(), pot=g.pots[0]; CLUB.members.forEach(m=>{ const p=addPlayer(g,{memberId:m.id}); p.id='gp_'+m.id; pot.inn[p.id]=true; });
      openScoring(g); const ev=gameEvent(g); g.players.forEach(p=>{ const q=evPlayers(ev).find(x=>x.p.id===p.gpid); q.p.id=p.id; p.gpid=p.id; });
      ev.groups=[{id:'g1',code:'ABC12',label:'Group 1',course:'oak',startHole:1,teeTime:'',players:evPlayers(ev).map(x=>x.p)}]; ev.pool=[]; persist();
      return {pub:publicEvent(ev), slug:ev.slug, evId:ev.id, docs:{club:JSON.parse(JSON.stringify(CLUB)), misfits:JSON.parse(JSON.stringify(db))}}; }""")
    for k in ('club','misfits'): d=built['docs'][k]; d['_rev']=1; fdb.seed('mga_hub',k,d)
    fdb._rows('golf_events').append({'id':built['evId'],'slug':built['slug'],'public':copy.deepcopy(built['pub']),'codes':{'ABC12':'g1'}})
    # --- a phone in the cart sets the 6-4 wolf up and plays hole 1: Ann (the wolf) picks Bo, they win → +6 each, −4 the other three
    M=await b.new_context(viewport={'width':390,'height':844}); await cloud(M,fdb,no_session=True)
    A=await M.new_page(); aerr=[]; A.on('pageerror',lambda e:aerr.append(str(e))); A.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await A.goto(page('score.html')+'?e='+built['slug']); await A.wait_for_function("()=>!!pub")
    await A.fill('#code','ABC12'); await A.click('#joinBtn'); await A.wait_for_function("()=>!!groupId&&!!document.getElementById('sgGo')")
    await A.click('#sgGo'); await A.wait_for_selector('#sgStart'); await A.click('[data-me="gp_p0"]'); await A.click('#sgStart'); await A.wait_for_function("()=>!!side&&tab==='score'")
    await A.click('[data-pick="gp_p1"]'); await A.wait_for_function("()=>side.holes&&side.holes[1]&&side.holes[1].pick==='gp_p1'")
    await A.evaluate("()=>{ setStroke('gp_p0',1,4); ['gp_p1','gp_p2','gp_p3','gp_p4'].forEach(id=>setStroke(id,1,5)); renderHole(); }"); await A.wait_for_function("()=>queue.length===0")
    check('the cart’s wolf is one row in golf_side; the game document knows nothing of it yet',len(fdb._rows('golf_side'))==1 and side() is None)
    # --- 1. the hub (a board login) opens the Ledger: the side game is read, snapshotted on the game and counted
    H=await b.new_context(); await cloud(H,fdb); hub=await H.new_page(); herr=[]; hub.on('pageerror',lambda e:herr.append(str(e))); hub.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await hub.goto(page('index.html')+'?org=misfits'); await hub.wait_for_function("()=>cloudReady",timeout=15000); await hub.wait_for_timeout(300)
    w0=fdb.writes['misfits']; await hub.evaluate("()=>go('ledger')")
    ok=await wait(lambda: side() is not None)
    s=side() or {}; net=(s.get('g1') or {}).get('net') or {}
    check('the Ledger page reads the cart’s side game and keeps its money on the game: Ann and Bo +6, the other three −4, zero-sum',ok and net=={'gp_p0':6,'gp_p1':6,'gp_p2':-4,'gp_p3':-4,'gp_p4':-4} and s['g1']['game']=='wolf' and s['g1']['played']==1 and s['g1']['v']>=1,json.dumps(s))
    await hub.wait_for_function("()=>!!document.querySelector('[data-lside]')")
    r=await hub.evaluate("()=>{ const rows=ledgerRows('season'), by={}; rows.forEach(x=>by[x.name]=[x.inn,x.out,x.side,x.net]); return {by, txt:[...document.querySelectorAll('.lr')].map(x=>x.innerText.replace(/\\s+/g,' ')).filter(x=>/Ann|Cy/.test(x)), head:document.querySelector('.lr.lh').innerText, sum:rows.reduce((a,x)=>a+x.side,0)}; }")
    check('the Ledger: Ann is in $10, up $6 in the cart → net −$4; Cy in $10, down $4 → −$14; the row says Side games',r['by']['Ann Able']==[10,0,6,-4] and r['by']['Cy Cole']==[10,0,-4,-14] and abs(r['sum'])<0.005 and any('Side games +$6' in x for x in r['txt']) and any('Side games −$4' in x for x in r['txt']) and 'side games' in r['head'].lower(),json.dumps(r))
    check('one write to the group’s row for it',fdb.writes['misfits']==w0+1,(w0,fdb.writes['misfits']))
    # --- 2. browsing again writes nothing
    w1=fdb.writes['misfits']
    await hub.evaluate("async()=>{ SIDE_AT['*']=0; go('dashboard'); await new Promise(r=>setTimeout(r,700)); SIDE_AT['*']=0; go('ledger'); await new Promise(r=>setTimeout(r,700)); }"); await hub.wait_for_timeout(600)
    check('the Ledger and the dashboard read again: the same figures, no write',fdb.writes['misfits']==w1 and side()['g1']['net']['gp_p0']==6,(w1,fdb.writes['misfits']))
    # --- 3. hole 2 on the phone: Bo is the wolf, goes alone at 1x and wins → +16, the others −4; the game page follows
    await A.evaluate("()=>{ holeIdx=1; renderHole(); }"); await A.wait_for_selector('#sgLone'); await A.click('#sgLone'); await A.wait_for_selector('[data-lone="1"]'); await A.click('[data-lone="1"]')
    await A.wait_for_function("()=>side.holes[2]&&side.holes[2].pick==='lone'")
    await A.evaluate("()=>{ setStroke('gp_p1',2,3); ['gp_p0','gp_p2','gp_p3','gp_p4'].forEach(id=>setStroke(id,2,4)); renderHole(); }"); await A.wait_for_function("()=>queue.length===0")
    await hub.evaluate("()=>{ view.gameId=db.games[0].id; go('games'); }")
    ok=await wait(lambda: ((side() or {}).get('g1') or {}).get('played')==2)
    net=side()['g1']['net']
    check('the game page keeps its game current: after hole 2 Ann +2, Bo +22, the others −8',ok and net=={'gp_p0':2,'gp_p1':22,'gp_p2':-8,'gp_p3':-8,'gp_p4':-8},json.dumps(net))
    await hub.wait_for_function("()=>/Side games in the carts/.test(document.body.innerText)")
    check('the Side games card says it counts on the Ledger',await hub.evaluate("()=>/counts on the Ledger/.test(document.body.innerText)&&/Bo Baker/.test(document.body.innerText)"))
    # --- 4. a score corrected on the cards: hole 2 was a tie after all → a push, back to hole 1's figures
    for r_ in fdb._rows('golf_scores'):
      if r_['event_id']==built['evId'] and r_['player_id']=='gp_p1' and r_['hole']==2: r_['strokes']=4
    await hub.evaluate("(id)=>{ SIDE_AT[id]=0; render(); }",built['evId'])
    ok=await wait(lambda: side()['g1']['net'].get('gp_p1')==6)
    check('a corrected card changes the snapshot: hole 2 is a push, Bo is back to +6',ok and side()['g1']['net']=={'gp_p0':6,'gp_p1':6,'gp_p2':-4,'gp_p3':-4,'gp_p4':-4},json.dumps(side()))
    # --- 5. a failed read changes nothing
    w2=fdb.writes['misfits']
    r=await hub.evaluate("async(id)=>{ const keep=sideFetch; sideFetch=async()=>null; SIDE_AT[id]=0; const a=await sideSync([db.games[0]]); sideFetch=keep; return {a, side:JSON.stringify(db.games[0].side)}; }",built['evId'])
    check('a read that fails leaves the snapshot and the Ledger alone',r['a'] is False and '"gp_p0":6' in r['side'] and fdb.writes['misfits']==w2,json.dumps(r))
    # --- 6. an admin link: the same figures through hub_key_side, the card on the game page, nothing written when it already agrees
    cl=await H.new_page(); await cl.goto(page('index.html')+'?org=club'); await cl.wait_for_function("()=>cloudReady",timeout=15000); await cl.wait_for_timeout(300)
    link=await cl.evaluate("()=>newAdminLink(CLUB.orgs.find(o=>o.id==='misfits'),'Dave')"); await cl.close()
    K=await b.new_context(); await cloud(K,fdb,no_session=True); k=await K.new_page(); kerr=[]; k.on('pageerror',lambda e:kerr.append(str(e))); k.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await k.goto(page('index.html')+'?org=misfits#key='+link['token']); await k.wait_for_function("()=>cloudReady",timeout=15000); await k.wait_for_timeout(300)
    w3=fdb.writes['misfits']
    r=await k.evaluate("async()=>{ go('ledger'); await new Promise(r=>setTimeout(r,900)); const rows=ledgerRows('season'), by={}; rows.forEach(x=>by[x.name]=[x.side,x.net]); const raw=await keyRPC('hub_key_side',{p_events:[db.games[0].golfEventId]}), bad=await sb.rpc('hub_key_side',{p_key:'not-a-real-key-000000',p_events:[db.games[0].golfEventId]}); return {key:KEYMODE, by, rows:(raw.data||[]).length, bad:(bad.data||[]).length, lside:!!document.querySelector('[data-lside]')}; }")
    check('admin link: the Ledger shows the side money (read through hub_key_side — a wrong key reads nothing)',r['key'] and r['by']['Ann Able']==[6,-4] and r['by']['Di Dunn']==[-4,-14] and r['rows']==1 and r['bad']==0 and r['lside'],json.dumps(r))
    await k.evaluate("()=>{ view.gameId=db.games[0].id; go('games'); }"); await k.wait_for_function("()=>/Side games in the carts/.test(document.body.innerText)",timeout=8000)
    await k.wait_for_timeout(700)
    check('admin link: the Side games card is on the game page; it already agrees, so nothing is written',fdb.writes['misfits']==w3,(w3,fdb.writes['misfits']))
    # the phone plays hole 3 (Cy the wolf, alone, loses: −16, the others +4): the admin link takes it in with one write
    await A.evaluate("()=>{ holeIdx=2; renderHole(); }"); await A.wait_for_selector('#sgLone'); await A.click('#sgLone'); await A.wait_for_selector('[data-lone="1"]'); await A.click('[data-lone="1"]')
    await A.wait_for_function("()=>side.holes[3]&&side.holes[3].pick==='lone'")
    await A.evaluate("()=>{ setStroke('gp_p2',3,6); ['gp_p0','gp_p1','gp_p3','gp_p4'].forEach(id=>setStroke(id,3,5)); renderHole(); }"); await A.wait_for_function("()=>queue.length===0")
    await hub.evaluate("()=>go('members')")   # only the admin link is on a page that reads it
    await k.evaluate("(id)=>{ SIDE_AT[id]=0; render(); }",built['evId'])
    ok=await wait(lambda: side()['g1']['net'].get('gp_p2')==-20)
    check('admin link: hole 3 is taken in — Cy −20, the others +4 more — with one write',ok and side()['g1']['net']=={'gp_p0':10,'gp_p1':10,'gp_p2':-20} and fdb.writes['misfits']==w3+1,json.dumps([side(),w3,fdb.writes['misfits']]))
    # --- 7. an old game is not read again from the Ledger, only when it is opened
    await hub.evaluate("async()=>{ const g=db.games[0]; g.date=new Date(Date.now()-6*864e5).toISOString().slice(0,10); const ev=gameEvent(g); ev.date=g.date; persist(); await new Promise(r=>setTimeout(r,900)); }")
    for r_ in fdb._rows('golf_scores'):
      if r_['event_id']==built['evId'] and r_['player_id']=='gp_p2' and r_['hole']==3: r_['strokes']=5     # a tie after all
    w4=fdb.writes['misfits']
    await hub.evaluate("async()=>{ SIDE_AT['*']=0; go('ledger'); await new Promise(r=>setTimeout(r,1000)); }")
    check('six days on, the Ledger does not read the cards again (the rows have not changed)',side()['g1']['net'].get('gp_p2')==-20 and fdb.writes['misfits']==w4,json.dumps(side()))
    await hub.evaluate("(id)=>{ SIDE_AT[id]=0; view.gameId=db.games[0].id; go('games'); }",built['evId'])
    ok=await wait(lambda: side()['g1']['net'].get('gp_p2')==-4)
    check('opening the game reads the cards fresh: hole 3 is a push, back to hole 1’s figures',ok,json.dumps(side()))
    # --- 8. the cart ends its side game: the money leaves the Ledger
    ended=await A.evaluate("async()=>{ const ok=await putSide(null); return ok; }")
    await hub.evaluate("async()=>{ SIDE_AT['*']=0; go('ledger'); }")
    ok=await wait(lambda: side() is None)
    r=await hub.evaluate("()=>{ const rows=ledgerRows('season'), by={}; rows.forEach(x=>by[x.name]=[x.side,x.net]); return {by, lside:!!document.querySelector('[data-lside]')}; }")
    check('“End it” on the phone deletes the cart’s row; the snapshot goes and the Ledger is the pot alone',ended and ok and len(fdb._rows('golf_side'))==0 and r['by']['Ann Able']==[0,-10] and not r['lside'],json.dumps(r))
    check('no script errors on the hub, the admin link or the phone',not herr and not kerr and not aerr,json.dumps([herr[:2],kerr[:2],aerr[:2]]))
    await b.close()
  print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
asyncio.run(main())
