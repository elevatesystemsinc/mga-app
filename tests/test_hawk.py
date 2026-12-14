"""Hawk inside one five-man cart on the scoring page, against the fake database. Run: python3 tests/test_hawk.py
The hawk rotates with the tee order; the other four are two pairs by that order (the next two, the last two), so the pairs change
every hole. Before the tee shots the hawk names a partner (two against three at the stake) or goes alone against both pairs — a bet
against each pair, both doubled when he beats both, a tie with a pair a push. Birdies double. Five players only; a second phone
picks the same hawk up; the hub card reads the same ledger."""
import asyncio,sys,json,copy
from playwright.async_api import async_playwright
from _harness import FakeDB,cloud,page
async def main():
  bad=0
  def check(name,cond,info=''):
    nonlocal bad; print(('OK   ' if cond else 'FAIL ')+name,info); bad+=(not cond)
  fdb=FakeDB()
  async with async_playwright() as p:
    b=await p.chromium.launch()
    L=await b.new_context(); hub=await L.new_page(); errs=[]; hub.on('pageerror',lambda e:errs.append(str(e)))
    await hub.route('**/config.js',lambda r:r.fulfill(body="window.MM_CONFIG={};",content_type='text/javascript'))
    await hub.route('**/fonts.googleapis.com/**',lambda r:r.fulfill(body='',content_type='text/css'))
    await hub.goto(page('index.html')+'?org=mga'); await hub.wait_for_function("()=>typeof publicEvent==='function'&&!!db")
    pl=lambda n:[{'id':'p%d'%i,'name':nm,'index':'0.0','tee':'White','set':'M'} for i,nm in enumerate(['Ann Able','Bo Baker','Cy Cole','Di Dunn','Ed Eng'][:n],1)]
    pub=await hub.evaluate("""(pl)=>{ const g=golfData(); const ev={id:'ev1',slug:'hawk-day',name:'Hawk day',date:new Date().toISOString().slice(0,10),status:'live',format:'stroke',scoring:'gross',defaultCourse:'oak',defaultTee:'White',teamSize:1,count:1,allow:{'*':100},
        groups:[{id:'g1',code:'HWK12',label:'Group 1',course:'oak',startHole:1,teeTime:'',players:pl.five},{id:'g2',code:'FOR12',label:'Group 2',course:'oak',startHole:10,teeTime:'',players:pl.four}]};
      g.events.push(ev); window.EV=ev; return publicEvent(ev); }""",{'five':pl(5),'four':pl(4)})
    fdb._rows('golf_events').append(copy.deepcopy({'id':'ev1','slug':'hawk-day','public':pub,'codes':{'HWK12':'g1','FOR12':'g2'}}))
    pars=pub['courses']['oak']['par']['M']
    M=await b.new_context(viewport={'width':390,'height':844}); await cloud(M,fdb,no_session=True)
    A=await M.new_page(); aerr=[]; A.on('pageerror',lambda e:aerr.append(str(e))); A.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    # --- a four-man cart cannot pick Hawk
    await A.goto(page('score.html')+'?e=hawk-day'); await A.wait_for_function("()=>!!pub")
    await A.fill('#code','FOR12'); await A.click('#joinBtn'); await A.wait_for_function("()=>!!groupId&&!!document.getElementById('sgGo')")
    check('the ask names Hawk',await A.evaluate("()=>/Wolf, Hammer, Hawk, Banker, Flip or a round robin/.test(document.body.innerText)"))
    await A.click('#sgGo'); await A.wait_for_selector('#sgStart')
    check('four players: the Hawk chip is disabled and says 5 players',await A.evaluate("()=>{ const b=document.querySelector('[data-game=\"hawk\"]'); return b&&b.disabled&&/5 players/.test(b.textContent); }"))
    # --- the five-man cart sets it up: gross, $5 a man, gross birdies, the order Ann Bo Cy Di Ed
    await A.evaluate("()=>{ localStorage.clear(); }"); await A.goto(page('score.html')+'?e=hawk-day'); await A.wait_for_function("()=>!!pub")
    await A.fill('#code','HWK12'); await A.click('#joinBtn'); await A.wait_for_function("()=>!!groupId&&!!document.getElementById('sgGo')")
    await A.click('#sgGo'); await A.wait_for_selector('#sgStart'); await A.click('[data-game="hawk"]'); await A.wait_for_function("()=>document.querySelector('[data-game=\"hawk\"]').classList.contains('on')")
    txt=await A.evaluate("()=>document.body.innerText")
    check('hawk set-up: the rules, one money box, the preview, the order with the pairs explained',all(x in txt for x in ['Hawk','Before anyone hits','Hawk + partner v 3','each of the three $5 · the pair $7.5 each · $15 a side','Hawk alone','$5 against each pair','Beats both pairs','$10 from each of the four, $40 to the hawk','Splits them','a push','Tee order','the two after the hawk are one pair, the last two the other','1. Ann Able','5. Ed Eng','Start the hawk']),txt[:600])
    await A.click('[data-me="p1"]'); await A.click('[data-sc="gross"]'); await A.click('[data-bd="gross"]'); await A.click('#sgStart'); await A.wait_for_function("()=>!!side&&side.game==='hawk'&&tab==='score'")
    row=fdb._rows('golf_side')[0]['data']
    check('the hawk is on: $5 a man, the order, gross, gross birdies',row['game']=='hawk' and row['stakes']=={'hole':5} and row['order']==['p1','p2','p3','p4','p5'] and row['scoring']=='gross' and row['birdies']=='gross',json.dumps(row))
    st=await A.evaluate("()=>document.querySelector('.sgbar').innerText")
    check('hole 1: Ann is the hawk, the pairs are Bo & Cy and Di & Ed, the call is asked before anyone hits',st.startswith('HAWK · HOLE 1') and 'Hawk: Ann' in st and 'pairs Bo & Cy and Di & Ed' in st and 'Before anyone hits' in st and 'Hawk alone' in st and '$5 against each pair' in st,st)
    check('the partner buttons name the other four',await A.evaluate("()=>[...document.querySelectorAll('[data-pick]')].map(b=>b.dataset.pick).join()")=='p2,p3,p4,p5,lone')
    money=lambda P,h:P.evaluate("(h)=>{ const x=sideLedger(pub,group(),scores,side).holes.find(y=>y.h===h); return {money:x.money,sweep:x.sweep,winner:x.winner,matches:x.matches.map(m=>[m.res,m.amt,m.bonus.txt]),pending:x.pending}; }",h)
    # --- hole 1: Ann + Bo v Cy, Di, Ed; the hawk side wins 4 v 5 → the three pay $5 each, the pair collect $7.50 each
    await A.click('[data-pick="p2"]'); await A.wait_for_function("()=>side.holes[1]&&side.holes[1].pick==='p2'")
    st=await A.evaluate("()=>document.querySelector('.sgbar').innerText")
    check('partner picked: Ann & Bo v Cy & Di & Ed, waiting for the scores, a change link','Ann & Bo' in st and 'Cy & Di & Ed' in st and 'waiting for the scores' in st and await A.evaluate("()=>!!document.getElementById('sgUndo')"),st)
    p1=pars[0]
    await A.evaluate("(p)=>{ setStroke('p1',1,p); setStroke('p2',1,p+1); setStroke('p3',1,p+1); setStroke('p4',1,p+1); setStroke('p5',1,p+1); renderHole(); }",p1)
    m=await money(A,1); st=await A.evaluate("()=>document.querySelector('.sgbar').innerText")
    check('hole 1: hawk side wins, $5 from each of the three, $7.50 each to the pair','Hawk side wins' in st and m['money']=={'p1':7.5,'p2':7.5,'p3':-5,'p4':-5,'p5':-5} and 'Ann +$7.50' in st and 'Cy −$5' in st,(st,m))
    await A.wait_for_function("()=>queue.length===0")
    # --- hole 2: Bo is the hawk, the pairs rotate (Cy & Di, Ed & Ann); alone, beats both → ×2: +$20, −$10 each
    await A.evaluate("()=>{ holeIdx=1; renderHole(); }")
    st=await A.evaluate("()=>document.querySelector('.sgbar').innerText")
    check('hole 2: Bo is the hawk and the pairs rotate to Cy & Di and Ed & Ann','Hawk: Bo' in st and 'pairs Cy & Di and Ed & Ann' in st,st)
    await A.click('[data-pick="lone"]'); await A.wait_for_function("()=>side.holes[2]&&side.holes[2].pick==='lone'")
    st=await A.evaluate("()=>document.querySelector('.sgbar').innerText")
    check('alone: both pair lines up, waiting','Bo alone' in st and '$5 against each pair' in st and 'Bo v Cy & Di' in st and 'Bo v Ed & Ann' in st and 'waiting for the scores' in st,st)
    p2=pars[1]
    await A.evaluate("(p)=>{ setStroke('p2',2,p); ['p1','p3','p4','p5'].forEach(id=>setStroke(id,2,p+1)); renderHole(); }",p2)
    m=await money(A,2); st=await A.evaluate("()=>document.querySelector('.sgbar').innerText")
    check('beat both: both bets double — Bo +$40, the four −$10 each',m['sweep'] and m['money']=={'p2':40,'p1':-10,'p3':-10,'p4':-10,'p5':-10} and 'Beat both' in st and '×2' in st and '+$40 hawk' in st and '+$10 each' in st,(st,m))
    check('totals after two: Ann −2.50, Bo +47.50, Cy −15, Di −15, Ed −15',await A.evaluate("()=>{ const n=sideLedger(pub,group(),scores,side).net; return n.p1===-2.5&&n.p2===47.5&&n.p3===-15&&n.p4===-15&&n.p5===-15; }"))
    await A.wait_for_function("()=>queue.length===0")
    # --- hole 3: Cy alone, beats Di & Ed, loses to Ann & Bo → +$5 −$5, a push overall; a birdie by the pair doubles their bet
    await A.evaluate("()=>{ holeIdx=2; renderHole(); }"); await A.click('[data-pick="lone"]'); await A.wait_for_function("()=>side.holes[3]&&side.holes[3].pick==='lone'")
    p3=pars[2]
    await A.evaluate("(p)=>{ setStroke('p3',3,p); setStroke('p4',3,p+1); setStroke('p5',3,p+1); setStroke('p1',3,p-1); setStroke('p2',3,p+2); renderHole(); }",p3)
    m=await money(A,3); st=await A.evaluate("()=>document.querySelector('.sgbar').innerText")
    check('split: beat Di & Ed for $5 each, lost to Ann & Bo on a birdie for $10 each — Cy −$10, Di −$5, Ed −$5, Ann +$10, Bo +$10',not m['sweep'] and m['matches']==[['H',5,''],['P',10,'birdie ×2']] and m['money']=={'p3':-10,'p4':-5,'p5':-5,'p1':10,'p2':10} and 'birdie ×2' in st and '−$10 hawk' in st,(st,m))
    # --- hole 4: Di alone, ties Ed & Ann, beats Bo & Cy — one push, one win at the stake (no double)
    await A.evaluate("()=>{ holeIdx=3; renderHole(); }"); await A.click('[data-pick="lone"]'); await A.wait_for_function("()=>side.holes[4]&&side.holes[4].pick==='lone'")
    p4=pars[3]
    await A.evaluate("(p)=>{ setStroke('p4',4,p); setStroke('p5',4,p); setStroke('p1',4,p+1); setStroke('p2',4,p+1); setStroke('p3',4,p+1); renderHole(); }",p4)
    m=await money(A,4); st=await A.evaluate("()=>document.querySelector('.sgbar').innerText")
    check('tie with a pair is a push for that pair; the other bet stands at $5, no double',m['matches']==[['push',0,''],['H',5,'']] and m['money']=={'p4':10,'p2':-5,'p3':-5} and 'Push' in st and '+$10 hawk' in st,(st,m))
    check('net zero every hole',await A.evaluate("()=>sideLedger(pub,group(),scores,side).holes.every(x=>Math.abs(Object.values(x.money).reduce((a,b)=>a+b,0))<0.001)"))
    await A.wait_for_function("()=>queue.length===0")
    # --- a second phone in the cart sees the same hawk and is only asked who it is
    N=await b.new_context(viewport={'width':390,'height':844}); await cloud(N,fdb,no_session=True)
    B=await N.new_page(); berr=[]; B.on('pageerror',lambda e:berr.append(str(e)))
    await B.goto(page('score.html')+'?e=hawk-day'); await B.wait_for_function("()=>!!pub")
    await B.fill('#code','HWK12'); await B.click('#joinBtn'); await B.wait_for_function("()=>!!groupId&&!!side")
    st=await B.evaluate("()=>({strip:document.querySelector('.sgbar').innerText, ask:!!document.getElementById('sgGo'), tab:document.getElementById('tabSide').textContent})")
    check('phone B: the same hawk, hole 5 with Ed the hawk, the totals carried, asked who it is; the tab reads Hawk',not st['ask'] and 'HOLE 5' in st['strip'] and 'Hawk: Ed' in st['strip'] and 'Bo +$52.50' in st['strip'] and 'Who are you?' in st['strip'] and st['tab']=='Hawk',st['strip'])
    # --- the ledger and change
    await A.evaluate("()=>{ tab='side'; render(); }")
    txt=await A.evaluate("()=>document.body.innerText")
    check('ledger: per player and per hole — the pick, beat / lost to / tied, ×2, the birdie',all(x in txt for x in ['Hawk','$5 a man','the hawk picks before the tee shots','Ann Able','Bo Baker','+$52.50','4 of 18 holes settled','+ Bo','alone v Cy & Di and Ed & Ann','beat Cy & Di, beat Ed & Ann · ×2','beat Di & Ed, lost to Ann & Bo','birdie ×2','tied Ed & Ann, beat Bo & Cy']),repr(txt[:1500]))
    await A.evaluate("()=>{ tab='score'; holeIdx=0; render(); }"); await A.click('#sgUndo'); await A.wait_for_function("()=>!side.holes[1].pick")
    check('the hawk\'s call can be changed',await A.evaluate("()=>/Before anyone hits/.test(document.querySelector('.sgbar').innerText)"))
    await A.click('[data-pick="p2"]'); await A.wait_for_function("()=>side.holes[1].pick==='p2'")
    # --- the hub card
    r=await hub.evaluate("""()=>{ const sd=%s; SIDE['ev1']={sig:'x',rows:[{group_id:'g1',data:sd}]}; golfScores['ev1']=%s; const d=document.createElement('div'); d.innerHTML=sideGamesCard(window.EV); return d.innerText; }""" % (json.dumps(fdb._rows('golf_side')[0]['data']),json.dumps({pid:{int(h):s for h,s in v.items()} for pid,v in (await A.evaluate("()=>scores")).items()})))
    check('hub card: Group HWK12 · Hawk, the stakes line, the money',all(x in r for x in ['Side games in the carts','Group HWK12 · Hawk','$5 a man','picks before the tee shots','both bets doubled by beating both','gross birdies double','Bo Baker','+$52.50','Cy Cole','−$30','4 of 18 holes settled']),repr(r[:600]))
    check('no script errors (hub / phones)',not errs and not aerr and not berr,json.dumps(errs+aerr+berr))
    await b.close()
  print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
asyncio.run(main())
