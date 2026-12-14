"""The Swing (the owner, Dec 13, 2026): two swingers for the whole field play their NET best ball against every two-man team
that can be made from everyone else — a bet with every team on every hole, one stake on the front nine and another on the back.
The designer (two stakes, no entry), Pick the swingers on the game page, the figures from the cards (zero-sum, a tie a push, a bet
open until all four have the hole), a higher handicap changing a hole, Settle The Swing (signed figures, who pays whom), the phone's
board, the Finish tab recording it and the hub taking it in. Run: python3 tests/test_swing.py"""
import asyncio,sys,json,copy,os
SHOT=os.environ.get('SHOT')   # a folder: screenshots of the game page, the designer card and the phone's board
from playwright.async_api import async_playwright
from _harness import FakeDB,cloud,local,page
PAR=[5,4,5,3,4,3,4,4,4, 4,3,5,4,3,4,4,4,4]   # Oak, men
NAMES=['Ann Able','Bo Baker','Cy Cole','Di Dunn','Ed Eads','Flo Fry','Gus Gray']   # Ann and Bo swing; the other five make ten teams
def card(changes,skip=()):
    return {h:(changes.get(h,PAR[h-1])) for h in range(1,19) if h not in skip}
# hole 1 (front, $1): the swingers' ball is Ann's 4. Cy 3 beats it with every partner (4 teams), Di 4 ties with Ed, Flo, Gus (3), the other 3 teams lose
# hole 10 (back, $3): the swingers 4 and 4, the field 5s — every team loses; Gus has not played it yet, so his four teams are open
SC={'gp_p0':card({1:4,10:4}),'gp_p1':card({1:5,10:4}),'gp_p2':card({1:3,10:5}),'gp_p3':card({1:4,10:5}),'gp_p4':card({1:5,10:5}),'gp_p5':card({1:5,10:5}),'gp_p6':card({1:6},skip=(10,))}
EXP1={'gp_p0':17,'gp_p1':17,'gp_p2':-5,'gp_p3':-8,'gp_p4':-10,'gp_p5':-10,'gp_p6':-1}     # Gus still out on 10
EXP2={'gp_p0':29,'gp_p1':29,'gp_p2':-8,'gp_p3':-11,'gp_p4':-13,'gp_p5':-13,'gp_p6':-13}   # Gus in with a 5
async def main():
  bad=0
  def check(name,cond,info=''):
    nonlocal bad; print(('OK   ' if cond else 'FAIL ')+name,info); bad+=(not cond)
  fdb=FakeDB()
  async with async_playwright() as p:
    b=await p.chromium.launch()
    L=await b.new_context(); hub=await L.new_page(); errs=[]; hub.on('pageerror',lambda e:errs.append(str(e))); hub.on('dialog',lambda d:asyncio.ensure_future(d.accept())); await local(hub)
    await hub.goto(page('index.html')+'?org=club'); await hub.wait_for_function("()=>typeof publicEvent==='function'&&!!db")
    await hub.evaluate("(N)=>{ CLUB.orgs.push({id:'misfits',kind:'group',name:'The Misfits',short:'Misfits'}); N.forEach((x,i)=>{ const [f,l]=x.split(' '); CLUB.members.push({id:'p'+i,first:f,last:l,hcp:'10.0',status:'Active'}); }); persist(); }",NAMES)
    await hub.goto(page('index.html')+'?org=misfits'); await hub.wait_for_function("()=>typeof publicEvent==='function'&&!!db&&db.id==='misfits'")
    # 1. the designer: The Swing from the Competition list, a stake for each nine, no entry
    r=await hub.evaluate("""()=>{ CLUB.members.forEach(m=>db.memberships.push({id:m.id,status:'Active',joined:'',notes:''})); persist(); go('games'); designGame(null); const d=GD.draft; d.name='Saturday swing'; d.date=new Date().toISOString().slice(0,10); d.pots[0].entry=20; render();
      const id=d.pots[0].id, sel=document.getElementById('gdG_'+id), has=[...sel.options].some(o=>o.value==='swing'); sel.value='swing'; sel.dispatchEvent(new Event('change',{bubbles:true}));
      const f=document.getElementById('gdSwF_'+id), bk=document.getElementById('gdSwB_'+id), def=[f&&f.value,bk&&bk.value]; f.value='1'; bk.value='3'; document.getElementById('gdSave').click();
      const g=GAME(), pot=g.pots[0]; return {has, def, kind:pot.kind, entry:pot.entry, sw:pot.rules.swing, swingers:pot.swingers, name:pot.name}; }""")
    check('designer: The Swing is in the list, front and back stakes default 1 and 2 and save as typed, no entry fee',r['has'] and r['def']==['1','2'] and r['kind']=='swing' and r['entry']==0 and r['sw']['front']==1 and r['sw']['back']==3 and r['swingers']==[] ,json.dumps(r))
    # 2. the game page: nothing scored until the swingers are picked; pick them in the drawer
    r=await hub.evaluate("""async()=>{ const g=GAME(), pot=g.pots[0]; CLUB.members.forEach(m=>{ const p=addPlayer(g,{memberId:m.id}); p.id='gp_'+m.id; pot.inn[p.id]=true; });
      openScoring(g); const ev=gameEvent(g); g.players.forEach(p=>{ const q=evPlayers(ev).find(x=>x.p.id===p.gpid); q.p.id=p.id; p.gpid=p.id; });
      const P=evPlayers(ev).map(x=>x.p); ev.groups=[{id:'g1',code:'ABC12',label:'Group 1',course:'oak',startHole:1,teeTime:'',players:P.slice(0,5)},{id:'g2',code:'DEF34',label:'Group 2',course:'oak',startHole:10,teeTime:'',players:P.slice(5)}]; ev.pool=[]; persist(); render();
      const need=!!document.querySelector('[data-swneed]'), btn=document.querySelector('[data-swingers]'), txt=btn&&btn.textContent.trim(); btn.click(); await new Promise(r=>setTimeout(r,50));
      const hint=document.getElementById('dBody')?document.getElementById('dBody').textContent:document.getElementById('drawer').textContent; document.getElementById('swA').value='gp_p0'; document.getElementById('swB').value='gp_p0'; document.getElementById('dSave').click(); const same=(pot.swingers||[]).length;
      document.getElementById('swB').value='gp_p1'; document.getElementById('dSave').click(); await new Promise(r=>setTimeout(r,50));
      const pub=publicEvent(ev), c=pub.comps[0]; return {need, txt, teams:/10 teams/.test(hint), same, swingers:pot.swingers, comp:{kind:c.kind,swing:c.swing,entry:c.entry,total:c.total,players:c.players.length}, needAfter:!!document.querySelector('[data-swneed]'), btnAfter:document.querySelector('[data-swingers]').textContent.trim(), finishStep:true}; }""")
    check('game page: a banner until two swingers are picked, the drawer names the ten teams, one player twice is refused, the published competition carries the swingers and the stakes',r['need'] and 'Pick the swingers' in r['txt'] and r['teams'] and r['same']==0 and r['swingers']==['gp_p0','gp_p1'] and r['comp']=={'kind':'swing','swing':{'front':1,'back':3,'net':True,'swingers':['gp_p0','gp_p1']},'entry':0,'total':0,'players':7} and not r['needAfter'] and 'Change' in r['btnAfter'],json.dumps(r))
    # 3. the figures from the cards
    r=await hub.evaluate("""(SC)=>{ const g=GAME(), ev=gameEvent(g), pot=g.pots[0]; golfData().localScores[ev.id]=JSON.parse(JSON.stringify(SC)); persist(); render(); const R=swingCalc(g,pot), by={}; R.rows.forEach(x=>by[x.id]=[x.amt,x.won,x.lost,x.tied,x.frontAmt,x.backAmt]);
      const h1=R.holes[0], h10=R.holes[9]; return {by, teams:R.teams, field:R.field, settled:R.settled, open:R.open, waiting:R.waiting, h1:[h1.won,h1.lost,h1.tied,h1.open,h1.amt,h1.stake,h1.b-h1.a], h10:[h10.won,h10.lost,h10.tied,h10.open,h10.amt,h10.stake],
        chips:[...document.querySelectorAll('[data-swg]')].map(x=>x.textContent.replace(/\\s+/g,' ').trim()), holes:[...document.querySelectorAll('[data-swh]')].length, rows:[...document.querySelectorAll('[data-swp]')].map(x=>x.textContent.replace(/\\s+/g,' ').trim()), head:(document.querySelector('[data-swhead]')||{}).textContent||''}; }""",{k:{str(h):v for h,v in c.items()} for k,c in SC.items()})
    amts={k:v[0] for k,v in r['by'].items()}
    check('the money, bet by bet: the swingers +$17 each (−1 on the front, +18 on the back), Cy −5, Di −8, Ed and Flo −10, Gus −1; it nets to zero',amts==EXP1 and abs(sum(amts.values()))<0.005 and r['by']['gp_p0'][4:]==[-1,18],json.dumps(r['by']))
    check('hole 1: the swingers beat 3 teams, lost to 4, tied 3 (a push) at $1; hole 10 at $3: beat 6, four of Gus’s teams still open',r['h1'][:6]==[3,4,3,0,-1,1] and r['h10']==[6,0,0,4,18,3] and r['teams']==10 and r['field']==5 and r['open']==4 and r['settled']==176 and r['waiting']==['Gus Gray'],json.dumps([r['h1'],r['h10'],r['settled'],r['open'],r['waiting']]))
    check('the card on the game page: both swingers with their figure, the holes, the field with W–L–T and money',len(r['chips'])==2 and all('$17' in c for c in r['chips']) and r['holes']==18 and len(r['rows'])==5 and any('Cy Cole' in x and '$5' in x for x in r['rows']),json.dumps([r['chips'],r['rows'][:2],r['head'][:120]]))
    # 4. it is net: Bo at a 54 index gets two or three more strokes on hole 1, and the hole swings the other way
    r=await hub.evaluate("""()=>{ const g=GAME(), ev=gameEvent(g), pot=g.pots[0]; const q=evPlayers(ev).find(x=>x.p.id==='gp_p1').p; const before=swingCalc(g,pot).holes[0]; q.index='54.0'; const R=swingCalc(g,pot), h=R.holes[0]; delete q.index; const back=swingCalc(g,pot).holes[0];
      return {d:before.b-h.b, a:[before.a,h.a], h:[h.won,h.lost,h.tied,h.amt], back:[back.won,back.lost,back.tied]}; }""")
    d=r['d']; exp=[6,0,4,6] if d==2 else [10,0,0,10]   # Bo's 5 becomes a net 3 (ties Cy's four teams, beats six) or a net 2 (beats all ten)
    check('net: Bo’s strokes at a 54 index take hole 1 from −$1 to a win for the swingers; Ann’s ball is unchanged; back to 10.0 puts it back',d in (2,3) and r['a'][0]==r['a'][1] and r['h']==exp and r['back']==[3,4,3],json.dumps(r))
    # 5. Settle The Swing: signed figures recorded, settlement and the ledger follow, who pays whom
    r=await hub.evaluate("""async()=>{ const g=GAME(), pot=g.pots[0]; document.querySelector('[data-pay="'+pot.id+'"]').click(); await new Promise(r=>setTimeout(r,50)); const title=document.getElementById('drawer').textContent, lines=document.querySelectorAll('#swPay .mr').length; document.getElementById('dSave').click(); await new Promise(r=>setTimeout(r,80));
      const S=settlement(g), pays={}; pot.payouts.forEach(x=>pays[x.pid]=x.amount); const led={}; ledgerRows('season').forEach(x=>{ led[(x.name||'')]=x.net; });
      return {title:/Settle The Swing/.test(title), open:/still open/.test(title), lines, pays, net:S.rows.map(x=>[x.name,x.inn,x.out,x.net]), inn:S.inn, out:S.out, led, swpay:[...document.querySelectorAll('[data-swpay] .mr')].map(x=>x.textContent.replace(/\\s+/g,' ').trim()), main:document.getElementById('main').textContent.includes('−$10')}; }""")
    paid=sum(float(x.split('$')[-1]) for x in r['swpay']) if r['swpay'] else 0
    check('settled from the cards with bets still open (asked first): every player’s signed figure recorded, nothing put in, the game nets to zero',r['title'] and r['open'] and r['lines']==8 and r['pays']==EXP1 and r['inn']==0 and abs(r['out'])<0.005 and all(x[1]==0 and x[2]==x[3] for x in r['net']),json.dumps({k:r[k] for k in ('pays','net','inn','out','lines')}))
    check('who pays whom for The Swing on the game page ($34 changes hands), and the season ledger carries the figures',abs(paid-34)<0.005 and r['main'] and r['led'].get('Ann Able')==17 and r['led'].get('Ed Eads')==-10,json.dumps([r['swpay'],r['led']]))
    if SHOT: await hub.screenshot(path=SHOT+'/swing-hub.png',full_page=True)
    # 6. 390 px: the game page does not overflow
    await hub.set_viewport_size({'width':390,'height':800}); await hub.evaluate("()=>render()")
    r=await hub.evaluate("()=>({over:document.documentElement.scrollWidth-innerWidth})"); check('a phone-width hub: no sideways overflow on the game page',r['over']<=1,json.dumps(r))
    await hub.set_viewport_size({'width':1280,'height':800})
    built=await hub.evaluate("""()=>{ const g=GAME(), ev=gameEvent(g); return {pub:publicEvent(ev), slug:ev.slug, evId:ev.id, gameId:g.id, potId:g.pots[0].id, rules:potRulesText(g.pots[0]), docs:{club:JSON.parse(JSON.stringify(CLUB)), misfits:JSON.parse(JSON.stringify(db))}}; }""")
    check('the sheet’s rules in words: net best ball, every two-man team, both stakes',all(w in built['rules'] for w in ('net','two-man','$1','$3')),built['rules'])
    # ---- the phones: the board, then the Finish tab
    pub=built['pub']
    for k in ('club','misfits'): d=built['docs'][k]; d['_rev']=1; fdb.seed('mga_hub',k,d)
    fdb._rows('golf_events').append({'id':built['evId'],'slug':built['slug'],'public':copy.deepcopy(pub),'codes':{'ABC12':'g1','DEF34':'g2'}})
    for pid,c in SC.items():
        for h,s in c.items(): fdb._rows('golf_scores').append({'event_id':built['evId'],'player_id':pid,'hole':h,'strokes':s})
    P=await b.new_context(viewport={'width':390,'height':800},is_mobile=True,has_touch=True); await cloud(P,fdb,no_session=True)
    A=await P.new_page(); ea=[]; A.on('pageerror',lambda x:ea.append(str(x))); A.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await A.goto(page('score.html')+'?e='+built['slug']); await A.wait_for_function("()=>!!pub&&!!document.getElementById('code')")
    await A.fill('#code','ABC12'); await A.click('#joinBtn'); await A.wait_for_function("()=>!!groupId&&tab==='score'")
    r=await A.evaluate("""async()=>{ tab='board'; await loadScores(); render(); await new Promise(r=>setTimeout(r,60)); const T=x=>x.textContent.replace(/\\s+/g,' ').trim();
      return {chips:[...document.querySelectorAll('[data-comp]')].map(T), on:T(document.querySelector('[data-comp].on')), sw:[...document.querySelectorAll('#swing [data-swp]')].map(T), field:[...document.querySelectorAll('#swfield [data-swp]')].map(T), holes:document.querySelectorAll('#swholes .lb.num').length, h1:T(document.querySelector('#swholes .lb.num')), ttl:T(document.querySelector('h1.ttl')), over:document.documentElement.scrollWidth-innerWidth}; }""")
    check('the phone opens on The Swing’s board: the swingers +$17, the field in order of money, the holes, the stakes in the title, no overflow',r['on']=='The Swing' and len(r['sw'])==2 and all('+$17' in x and 'Swinger' in x for x in r['sw']) and len(r['field'])==5 and r['field'][0].startswith('Gus Gray') and '−$1' in r['field'][0] and '−$10' in r['field'][-1] and r['holes']==18 and 'beat 3 · tied 3 · lost to 4' in r['h1'] and '$1 a hole on the front' in r['ttl'] and r['over']<=1,json.dumps(r))
    if SHOT: await A.screenshot(path=SHOT+'/swing-phone.png',full_page=True)
    r=await A.evaluate("""async()=>{ document.querySelector('#swfield [data-swp]').click(); await new Promise(r=>setTimeout(r,80)); const back=document.getElementById('cardBack'), card=!!document.querySelector('#main table'); if(back) back.click(); await new Promise(r=>setTimeout(r,60)); return {back:!!back, card, again:!!document.getElementById('swing')}; }""")
    check('a name on the Swing board opens the scorecard, and Leaderboard comes back to it',r['back'] and r['card'] and r['again'],json.dumps(r))
    # Gus finishes hole 10; the Finish tab: close scoring → the winners → who's owed what
    fdb._rows('golf_scores').append({'event_id':built['evId'],'player_id':'gp_p6','hole':10,'strokes':5})
    await A.evaluate("()=>{ tab='finish'; return loadScores().then(render); }"); await A.wait_for_function("()=>!!document.getElementById('wfClose')")
    r=await A.evaluate("()=>wrapSteps().steps.map(s=>[s.k,s.state])"); check('Finish: close scoring, the winners, who’s owed what — no skins or draw step for The Swing',r==[['close','now'],['winners','later'],['money','later']],json.dumps(r))
    await A.click('#wfClose'); await A.wait_for_function("()=>wrap&&wrap.closedAt&&!!document.getElementById('wfPay')")
    r=await A.evaluate("()=>({lines:[...document.querySelectorAll('.wstep.now .ln')].map(l=>l.textContent.replace(/\\s+/g,' ').trim()), lbl:document.querySelector('.wstep.now .lbl').textContent.replace(/\\s+/g,' ').trim()})")
    check('the winners step names the swingers with their figure and the stakes, not a pot',any('Ann Able' in l and '$29' in l for l in r['lines']) and any(l.startswith('Changes hands') for l in r['lines']) and 'a hole on the front' in r['lbl'] and 'pot' not in r['lbl'],json.dumps(r))
    await A.click('#wfPay'); await A.wait_for_function("()=>wrap&&wrap.payouts")
    row=next(x for x in fdb._rows('golf_events') if x['id']==built['evId']); W=row['wrap']['payouts']['comps'][built['potId']]; rec={x['pid']:x['amount'] for x in W['rows']}
    check('recorded from the course: every player’s signed figure with Gus in, zero-sum',W['kind']=='swing' and rec==EXP2 and abs(sum(rec.values()))<0.005,json.dumps(W['rows']))
    if SHOT: await A.screenshot(path=SHOT+'/swing-finish.png',full_page=True)
    r=await A.evaluate("()=>{ const T=x=>x.textContent.replace(/\\s+/g,' ').trim(); const st=[...document.querySelectorAll('.wstep')].pop(); const lab=document.getElementById('swPays'); return {done:st.classList.contains('done'), head:T(st.querySelector('.ss')||st), rows:[...st.querySelectorAll('.ln')].filter(x=>x.offsetParent).map(T), pays:!!lab}; }")
    pays=[x for x in r['rows'] if ' pays ' in x]; tot=sum(float(x.split('$')[-1]) for x in pays)
    check('who’s owed what: plus and minus per player, settled between the players — the payments add up to $58',r['done'] and r['pays'] and 'between the players' in r['head'] and abs(tot-58)<0.005 and any('Ann Able' in x and '+$29' in x for x in r['rows']) and not any('paid out' in x or ' in $0' in x for x in r['rows']),json.dumps(r))
    # ---- the hub takes it in
    H=await b.new_context(); await cloud(H,fdb); h=await H.new_page(); herr=[]; h.on('pageerror',lambda e:herr.append(str(e)))
    await h.goto(page('index.html')+'?org=misfits'); await h.wait_for_function("()=>cloudReady",timeout=15000)
    await h.evaluate("(gid)=>{ view.gameId=gid; go('games'); }",built['gameId']); await h.wait_for_function("()=>GAME()&&GAME().wrapV>=2",timeout=15000)
    r=await h.evaluate("""()=>{ const g=GAME(), pot=g.pots[0], m={}; pot.payouts.forEach(x=>m[x.pid]=(m[x.pid]||0)+x.amount); const S=settlement(g); return {m, n:pot.payouts.length, status:gameEvent(g).status, out:S.out, text:document.getElementById('main').textContent.includes('from the course by Group ABC12')}; }""")
    check('the hub: the phone’s record replaces what was settled before — the same seven figures, the event final',r['m']==EXP2 and r['n']==7 and r['status']=='final' and abs(r['out'])<0.005,json.dumps(r))
    # removing a swinger takes them off the competition
    r=await h.evaluate("""()=>{ const g=GAME(), pot=g.pots[0]; removePlayer(g,g.players.find(p=>p.id==='gp_p1')); render(); return {sw:pot.swingers, need:!!document.querySelector('[data-swneed]')}; }""")
    check('a swinger removed from the game: one swinger left, the card asks for the second',r['sw']==['gp_p0'] and r['need'],json.dumps(r))
    # GameCast does not list it
    G=await b.new_context(); await cloud(G,fdb,no_session=True); gc=await G.new_page(); ge=[]; gc.on('pageerror',lambda x:ge.append(str(x)))
    await gc.goto(page('gamecast.html')+'?e='+built['slug']); await gc.wait_for_function("()=>typeof pub!=='undefined'&&!!pub",timeout=15000)
    r=await gc.evaluate("()=>({comps:liveComps().map(c=>c.kind)})"); check('GameCast leaves The Swing out and still loads',r['comps']==[] ,json.dumps(r))
    check('no script errors',not errs and not ea and not herr and not ge,json.dumps(errs+ea+herr+ge))
    await b.close()
  print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
asyncio.run(main())
