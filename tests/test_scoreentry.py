"""Scores entered in the hub, a card at a time (the owner, Dec 14, 2026: "go player by player and go through their whole card before going to
the next player… MUCH cleaner… the same for Any live scoring event"): one player's card on screen, a typed score moves to the next hole, 10 and
up, an ace, back with Backspace, every hole saved as it is left, Next player, the tabs, a bad score refused, Done repaints the page, Close keeps
the last score, a phone-width drawer; a scramble has a card per team, a round with one-ball holes locks them on the partners' cards; against the
fake a score lands in golf_scores. Run: python3 tests/test_scoreentry.py"""
import asyncio,sys,json,copy,os
from playwright.async_api import async_playwright
from _harness import FakeDB,cloud,local,page
SHOT=os.environ.get('SHOT')
NAMES=['Rob Tobey 1.0','Ron Fellows 10.5','Jim Allen 27.9','Bill Fortune 7.2','Mark Garza 11.8','Sam Stone 15.0']
async def main():
  bad=0
  def check(name,cond,info=''):
    nonlocal bad; print(('OK   ' if cond else 'FAIL ')+name,info); bad+=(not cond)
  fdb=FakeDB()
  async with async_playwright() as p:
    b=await p.chromium.launch()
    L=await b.new_context(viewport={'width':390,'height':844}); hub=await L.new_page(); errs=[]; hub.on('pageerror',lambda e:errs.append(str(e))); hub.on('dialog',lambda d:asyncio.ensure_future(d.accept())); await local(hub)
    await hub.goto(page('index.html')+'?org=club'); await hub.wait_for_function("()=>typeof publicEvent==='function'&&!!db")
    await hub.evaluate("(N)=>{ CLUB.orgs.push({id:'misfits',kind:'group',name:'The Misfits',short:'Misfits'}); N.forEach((x,i)=>{ const [f,l,h]=x.split(' '); CLUB.members.push({id:'p'+i,first:f,last:l,hcp:h,status:'Active'}); }); persist(); }",NAMES)
    await hub.goto(page('index.html')+'?org=misfits'); await hub.wait_for_function("()=>typeof publicEvent==='function'&&!!db&&db.id==='misfits'")
    await hub.evaluate("""()=>{ CLUB.members.forEach(m=>db.memberships.push({id:m.id,status:'Active',joined:'',notes:''})); persist(); go('games'); designGame(null); const d=GD.draft; d.name='Tuesday game'; d.date=new Date().toISOString().slice(0,10); d.pots[0].entry=20; d.pots[0].rules.scoring='net'; render(); document.getElementById('gdSave').click();
      const g=GAME(); CLUB.members.forEach(m=>{ const p=addPlayer(g,{memberId:m.id}); p.id='gp_'+m.id; g.pots[0].inn[p.id]=true; }); openScoring(g); const ev=gameEvent(g); g.players.forEach(p=>{ const q=evPlayers(ev).find(x=>x.p.id===p.gpid); q.p.id=p.id; p.gpid=p.id; });
      const P=evPlayers(ev).map(x=>x.p); ev.groups=[{id:'g1',code:'VT7LA',label:'Group 1',course:'oak',startHole:1,teeTime:'',players:P.slice(0,4)},{id:'g2',code:'KD3PX',label:'Group 2',course:'oak',startHole:10,teeTime:'',players:P.slice(4)}]; ev.pool=[]; persist(); render(); }""")
    sc="()=>{ const g=GAME(), ev=gameEvent(g); return JSON.parse(JSON.stringify(scoresFor(ev)||{})); }"
    # 1. the drawer: one card, the tabs, 18 boxes, nothing wider than the phone
    await hub.click('[data-gsheet="g1"]'); await hub.wait_for_selector('.se-i')
    r=await hub.evaluate("""()=>{ const d=document.getElementById('drawer').getBoundingClientRect(), B=[...document.querySelectorAll('.se-i')], T=x=>x.textContent.replace(/\\s+/g,' ').trim();
      return {title:document.getElementById('dTitle').textContent, tabs:[...document.querySelectorAll('.se-tab')].map(T), on:T(document.querySelector('.se-tab.on')), name:T(document.querySelector('.se-name')), boxes:B.length, order:B.map(x=>+x.dataset.h).join(','),
        inside:B.every(x=>{ const q=x.getBoundingClientRect(); return q.left>=d.left&&q.right<=d.right&&q.width>=28; }), rowY:new Set(B.slice(0,9).map(x=>Math.round(x.getBoundingClientRect().top))).size, over:document.getElementById('dBody').scrollWidth-document.getElementById('dBody').clientWidth,
        save:T(document.getElementById('dSave')), close:T(document.getElementById('dCancel')), focus:document.activeElement&&document.activeElement.dataset.h, table:!!document.querySelector('#dBody table')}; }""")
    await hub.wait_for_function("()=>document.activeElement&&document.activeElement.dataset.h==='1'")
    check('one card on screen: the first player, a tab per player, eighteen boxes in card order, nine to a row inside a phone-width drawer, no table',r['title']=='Enter scores' and len(r['tabs'])==4 and r['on'].startswith('Rob') and r['name']=='Rob Tobey' and r['boxes']==18 and r['order']==','.join(str(i) for i in range(1,19)) and r['inside'] and r['rowY']==1 and r['over']<=1 and r['save']=='Next player ›' and r['close']=='Close' and not r['table'],json.dumps(r))
    if SHOT: await hub.screenshot(path=SHOT+'/entry-phone-empty.png')
    # 2. typing: each digit moves on and is saved; 10 takes two digits; an ace is 1 then Enter; Backspace on an empty box goes back
    await hub.keyboard.type('454345444'); await hub.wait_for_timeout(150)
    r=await hub.evaluate("()=>({focus:document.activeElement.dataset.h, out:document.getElementById('seF').textContent, tot:document.getElementById('seTot').textContent, tp:document.getElementById('seTP').textContent, tab:document.querySelector('.se-tab.on span').textContent})"); s=await hub.evaluate(sc)
    check('nine digits fill the front nine and land on hole 10; each hole is already saved; Out, the total and to-par follow',r['focus']=='10' and r['out']=='37' and r['tot']=='37' and 'thru 9' in r['tp'] and r['tab']=='9 of 18' and [s['gp_p0'][str(h)] for h in range(1,10)]==[4,5,4,3,4,5,4,4,4],json.dumps([r,s.get('gp_p0')]))
    await hub.keyboard.type('1'); f1=await hub.evaluate("()=>document.activeElement.dataset.h"); await hub.keyboard.type('0'); await hub.wait_for_timeout(80); f2=await hub.evaluate("()=>document.activeElement.dataset.h")
    await hub.keyboard.type('1'); await hub.keyboard.press('Enter'); await hub.wait_for_timeout(80); f3=await hub.evaluate("()=>document.activeElement.dataset.h")
    await hub.keyboard.press('Backspace'); await hub.wait_for_timeout(60); f4=await hub.evaluate("()=>document.activeElement.dataset.h"); await hub.keyboard.press('ArrowRight'); s=await hub.evaluate(sc)
    check('a 1 waits: 1-0 is a ten on hole 10, 1 then Enter an ace on 11; Backspace in an empty box steps back',f1=='10' and f2=='11' and f3=='12' and f4=='11' and s['gp_p0']['10']==10 and s['gp_p0']['11']==1,json.dumps([f1,f2,f3,f4,s['gp_p0']]))
    await hub.keyboard.type('5435444'); await hub.wait_for_timeout(150)
    r=await hub.evaluate("()=>({onSave:document.activeElement.id, tab:document.querySelector('.se-tab.on').textContent.replace(/\\s+/g,' ').trim(), done:document.querySelector('.se-tab.on').classList.contains('done'), st:document.getElementById('seSt').textContent})"); s=await hub.evaluate(sc)
    check('after hole 18 the focus is on Next player; the tab shows the total; all saved',r['onSave']=='dSave' and r['done'] and r['tab'].endswith(str(sum(s['gp_p0'].values()))) and len(s['gp_p0'])==18 and r['st']=='All scores saved',json.dumps([r,sum(s['gp_p0'].values())]))
    if SHOT: await hub.screenshot(path=SHOT+'/entry-phone-filled.png')
    # 3. Next player, the tabs, Previous
    await hub.keyboard.press('Enter'); await hub.wait_for_function("()=>document.querySelector('.se-name').textContent==='Ron Fellows'")
    r=await hub.evaluate("""async()=>{ const out={empty:[...document.querySelectorAll('.se-i')].every(x=>!x.value)}; document.querySelectorAll('.se-tab')[3].click(); await new Promise(r=>setTimeout(r,80)); out.jump=document.querySelector('.se-name').textContent; out.last=document.getElementById('dSave').textContent; out.nextG=(document.getElementById('seNextG')||{}).textContent||'';
      document.getElementById('sePrev').click(); await new Promise(r=>setTimeout(r,80)); out.prev=document.querySelector('.se-name').textContent; document.querySelectorAll('.se-tab')[0].click(); await new Promise(r=>setTimeout(r,80)); out.back=[...document.querySelectorAll('.se-i')].map(x=>x.value).join(' '); out.prevOff=document.getElementById('sePrev').disabled; return out; }""")
    check('Next player opens an empty card; a tab jumps; the last card says Done and offers the next group; Previous steps back; the first card still holds its scores',r['empty'] and r['jump']=='Bill Fortune' and r['last']=='Done' and 'KD3PX' in r['nextG'] and r['prev']=='Jim Allen' and r['back'].startswith('4 5 4 3 4 5 4 4 4 10 1') and r['prevOff'],json.dumps(r))
    # 4. a bad score is refused, a hole cleared is removed
    r=await hub.evaluate("""async()=>{ const B=[...document.querySelectorAll('.se-i')]; B[0].focus(); B[0].value='0'; B[0].dispatchEvent(new Event('input',{bubbles:true})); await new Promise(r=>setTimeout(r,80)); const bad=B[0].classList.contains('bad'); document.getElementById('dSave').click(); await new Promise(r=>setTimeout(r,60)); const still=document.querySelector('.se-name').textContent;
      const b0=document.querySelectorAll('.se-i')[0]; b0.focus(); b0.value=''; b0.dispatchEvent(new Event('input',{bubbles:true})); b0.blur(); await new Promise(r=>setTimeout(r,80)); return {bad, still, cleared:!document.querySelector('.se-i.bad')}; }"""); s=await hub.evaluate(sc)
    check('a 0 turns the box red, is not saved and holds the card; clearing the box removes the hole',r['bad'] and r['still']=='Rob Tobey' and r['cleared'] and '1' not in s['gp_p0'] and len(s['gp_p0'])==17,json.dumps([r,s['gp_p0']]))
    # 5. Close (the X) with a score typed and the box still focused: saved, and the page behind repaints
    r=await hub.evaluate("""async()=>{ const b0=document.querySelectorAll('.se-i')[0]; b0.focus(); b0.value='1'; b0.dispatchEvent(new Event('input',{bubbles:true})); document.getElementById('dClose').click(); await new Promise(r=>setTimeout(r,150)); return {open:drawerOpen(), main:document.getElementById('main').textContent.replace(/\\s+/g,' ')}; }"""); s=await hub.evaluate(sc)
    check('closing with the X keeps the score being typed, and the game page shows the card',not r['open'] and s['gp_p0']['1']==1 and len(s['gp_p0'])==18 and 'Rob Tobey' in r['main'],json.dumps([s['gp_p0'].get('1'),r['open']]))
    # 6. Done on the last card closes; Next group opens the other group's first card
    await hub.click('[data-gsheet="g1"]'); await hub.wait_for_selector('.se-i')
    r=await hub.evaluate("""async()=>{ document.querySelectorAll('.se-tab')[3].click(); await new Promise(r=>setTimeout(r,80)); document.getElementById('seNextG').click(); await new Promise(r=>setTimeout(r,100)); const out={kick:document.getElementById('dKicker').textContent, name:document.querySelector('.se-name').textContent, tabs:document.querySelectorAll('.se-tab').length};
      document.getElementById('dSave').click(); await new Promise(r=>setTimeout(r,60)); out.second=document.querySelector('.se-name').textContent; out.btn=document.getElementById('dSave').textContent; document.getElementById('dSave').click(); await new Promise(r=>setTimeout(r,100)); out.open=drawerOpen(); return out; }""")
    check('Next group opens the other group (two cards); Next player, then Done closes the drawer','KD3PX' in r['kick'] and r['name']=='Mark Garza' and r['tabs']==2 and r['second']=='Sam Stone' and r['btn']=='Done' and not r['open'],json.dumps(r))
    # 7. one-ball formats: a scramble is a card per team (the score on the team's first player); a scramble front / shamble back locks the front on the partner's card
    r=await hub.evaluate("""async()=>{ const g=GAME(), ev=gameEvent(g), grp=ev.groups[0], keep={format:ev.format,teamSize:ev.teamSize,front:ev.front,back:ev.back}; grp.players.forEach((p,i)=>{ p.team=i<2?'T1':'T2'; });
      ev.format='scramble'; ev.teamSize=2; const pub=publicEvent(ev); const out={fmt:pub.format}; scoreSheet(ev,grp); await new Promise(r=>setTimeout(r,80));
      out.tabs=[...document.querySelectorAll('.se-tab b')].map(x=>x.textContent); out.name=document.querySelector('.se-name').textContent; out.ids=[...new Set([...document.querySelectorAll('.se-i')].map(x=>x.dataset.sp))]; out.btn=document.getElementById('dSave').textContent; out.sub=document.querySelector('.se-head .muted').textContent;
      ev.format='split'; ev.front='scramble'; ev.back='shamble'; scoreSheet(ev,grp,'gp_p1'); await new Promise(r=>setTimeout(r,80));
      out.splitName=document.querySelector('.se-name').textContent; out.splitTabs=document.querySelectorAll('.se-tab').length; const B=[...document.querySelectorAll('.se-i')]; out.locked=B.filter(x=>x.disabled).map(x=>+x.dataset.h).join(','); out.lockedIds=[...new Set(B.filter(x=>x.disabled).map(x=>x.dataset.sp))]; out.focus=document.activeElement.dataset.h; out.hint=document.querySelector('.se-card .hint').textContent;
      closeDrawer(); Object.assign(ev,keep); grp.players.forEach(p=>{ delete p.team; }); render(); return out; }""")
    check('a scramble: a card per team named by last names, every box on the team’s first player',r['fmt']=='scramble' and r['tabs']==['Tobey / Fellows','Allen / Fortune'] and r['name']=='Tobey / Fellows' and r['ids']==['gp_p0'] and r['btn']=='Next team ›' and 'one score for the team' in r['sub'],json.dumps({k:r[k] for k in ('fmt','tabs','name','ids','btn','sub')}))
    check('scramble front, shamble back: a card per player, opened on the one asked for; the partner’s front nine is locked (the first player’s), typing starts on 10',r['splitTabs']==4 and r['splitName']=='Ron Fellows' and r['locked']=='1,2,3,4,5,6,7,8,9' and r['lockedIds']==['gp_p0'] and r['focus']=='10' and 'Rob Tobey' in r['hint'],json.dumps({k:r[k] for k in ('splitName','splitTabs','locked','lockedIds','focus','hint')}))
    # 8. desktop width
    await hub.set_viewport_size({'width':1440,'height':900}); await hub.evaluate("()=>render()"); await hub.click('[data-gsheet="g1"]'); await hub.wait_for_selector('.se-i'); await hub.wait_for_timeout(120)
    if SHOT: await hub.screenshot(path=SHOT+'/entry-desktop.png')
    await hub.evaluate("()=>closeDrawer()")
    built=await hub.evaluate("""()=>{ const g=GAME(), ev=gameEvent(g); return {pub:publicEvent(ev), slug:ev.slug, evId:ev.id, gameId:g.id, docs:{club:JSON.parse(JSON.stringify(CLUB)), misfits:JSON.parse(JSON.stringify(db))}}; }""")
    # 9. against the fake: a hole typed in the hub is a row in golf_scores, a cleared one is deleted
    for k in ('club','misfits'): d=built['docs'][k]; d['_rev']=1; fdb.seed('mga_hub',k,d)
    fdb._rows('golf_events').append({'id':built['evId'],'slug':built['slug'],'public':copy.deepcopy(built['pub']),'codes':{'VT7LA':'g1','KD3PX':'g2'}})
    H=await b.new_context(viewport={'width':1280,'height':800}); await cloud(H,fdb); h=await H.new_page(); herr=[]; h.on('pageerror',lambda e:herr.append(str(e)))
    await h.goto(page('index.html')+'?org=misfits'); await h.wait_for_function("()=>cloudReady",timeout=15000)
    await h.evaluate("(gid)=>{ view.gameId=gid; go('games'); }",built['gameId']); await h.wait_for_selector('[data-gsheet="g2"]'); await h.click('[data-gsheet="g2"]'); await h.wait_for_selector('.se-i'); await h.wait_for_function("()=>document.activeElement&&document.activeElement.dataset.h==='1'")
    await h.keyboard.type('45'); await h.wait_for_function("()=>document.getElementById('seSt').textContent==='All scores saved'&&document.getElementById('seTot').textContent==='9'")
    rows=sorted((x['player_id'],x['hole'],x['strokes']) for x in fdb._rows('golf_scores') if x['event_id']==built['evId'])
    await h.evaluate("()=>{ const b=document.querySelectorAll('.se-i')[1]; b.focus(); b.value=''; b.dispatchEvent(new Event('input',{bubbles:true})); b.blur(); }"); await h.wait_for_function("()=>document.getElementById('seTot').textContent==='4'")
    rows2=sorted((x['player_id'],x['hole'],x['strokes']) for x in fdb._rows('golf_scores') if x['event_id']==built['evId'])
    check('cloud: two holes typed are two rows in golf_scores; a cleared hole’s row is deleted',rows==[('gp_p4',1,4),('gp_p4',2,5)] and rows2==[('gp_p4',1,4)],json.dumps([rows,rows2]))
    check('no script errors',not errs and not herr,json.dumps(errs+herr))
    await b.close()
  print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
asyncio.run(main())
