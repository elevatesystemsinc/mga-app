"""Tee boxes played, marked on the scoring page (tee-box-setup.sql).
Run: python3 tests/test_teebox.py
Against the fake: a four-man scramble / shamble with a tee box challenge (1 Gold, 3 Red, 3 White, 2 Blue on each nine). Tournament
details switches the tracking on; the phone asks for the tee box before a hole takes a score, shows what is left on the nine, strikes a
box that is used up, and the server refuses a box past its count (a stale second phone, another group's code); the back nine starts
fresh; a pick can be changed; the scorecard on the phone and in the hub carries a tee box row; switching it off takes it all away."""
import asyncio,sys,json
from playwright.async_api import async_playwright
from _harness import page,FakeDB,cloud
BUILD="""()=>{ const t=newTournament({season:Y(),name:'Fall Bash',days:1,startDate:new Date().toISOString().slice(0,10),venue:'',teamSize:4}); t.course='pecan'; db.tournaments.push(t);
  for(let i=0;i<24;i++) t.field.push({id:uid(),memberId:'q'+i,team:Math.floor(i/4)+1,paid:true,skins:false,answers:{}});
  t.rounds=defaultRounds(t); Object.assign(t.rounds[0],{game:'split',format:'split',front:'scramble',back:'shamble',count:2,teamSize:4,scoring:'net'});
  ensureTournamentScoring(t); const ev=roundEvent(t.rounds[0]); ev.allow={shamble2of4:50}; syncRoundEvent(t,ev);
  const byT={}; ev.pool.forEach(p=>{ (byT[p.team]=byT[p.team]||[]).push(p); }); ev.pool=[];
  Object.keys(byT).sort((a,b)=>+a.slice(1)-+b.slice(1)).forEach((k,i)=>{ ev.groups.push({id:uid(),code:'G'+(i+1)+'XQZ',label:'Pecan '+(i+1),course:'pecan',startHole:1,teeTime:'',players:byT[k]}); });
  ev.status='live'; golfSave(ev); go('tournament',{tid:t.id,ttab:'overview'}); return {n:evPlayers(ev).length, groups:ev.groups.length, slug:ev.slug, id:ev.id, teams:[...new Set(ev.groups[0].players.map(p=>p.team))]}; }"""
T="const t=db.tournaments.find(x=>x.name==='Fall Bash'), ev=roundEvent(t.rounds[0]);"
CHIPS="()=>[...document.querySelectorAll('#tbx [data-tee]')].map(b=>({t:b.dataset.tee,on:b.classList.contains('on'),off:b.disabled,txt:b.querySelector('em').textContent,yds:b.querySelector('span').textContent}))"
async def main():
  bad=0
  def check(name,cond,info=''):
    nonlocal bad; print(('OK   ' if cond else 'FAIL ')+name,'' if cond else info); bad+=(not cond)
  async with async_playwright() as p:
    b=await p.chromium.launch()
    fdb=FakeDB(); fdb.seed_tenant('wccc','Walnut Creek Country Club',{'golf':True},login_email='pro@wccc.org',plan='golf')
    people=[{'id':'q%d'%i,'first':'P%02d'%i,'last':'Player','hcp':str(((i*37)%260)/10),'status':'Active'} for i in range(24)]
    fdb.seed('mga_hub','club',{'v':2,'id':'club','kind':'club','name':'Walnut Creek Country Club','short':'WCCC','members':people,'orgs':[{'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA'}],'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[],'board':[],'_rev':2,'_w':'x','_at':1})
    fdb.seed('mga_hub','mga',{'v':2,'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA','memberships':[{'id':x['id'],'status':'Active','joined':'2026-01-01'} for x in people],'board':[],'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[],'_rev':2,'_w':'x','_at':1})
    fdb.seed_login('pro@wccc.org','wccc','staff',name='Head Pro'); fdb.me='u-pro@wccc.org'
    c1=await b.new_context(viewport={'width':1280,'height':900}); await cloud(c1,fdb); hub=await c1.new_page(); e1=[]; hub.on('pageerror',lambda e:e1.append(str(e))); hub.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await hub.goto(page('index.html')+'?org=mga&tenant=wccc')
    try: await hub.wait_for_function("()=>cloudReady",timeout=15000)
    except Exception: pass
    await hub.wait_for_timeout(500)
    ev=await hub.evaluate(BUILD); await hub.wait_for_timeout(400)
    row=lambda:next(r for r in fdb._rows('golf_events') if r['id']==ev['id'])
    check('the hub built six one-team groups and published the round',ev['n']==24 and ev['groups']==6 and ev['teams']==['T1'] and row()['public']['status']=='live',json.dumps(ev))
    # ---- 1. Tournament details: the challenge and the switch
    r=await hub.evaluate("()=>{ "+T+""" editTournament(t); const sw=document.getElementById('eMixTrack'), was=sw.value, lbl=sw.parentElement.querySelector('.lbl').textContent;
      document.getElementById('eMix').value='1 gold 3 red 3 white and two blue'; document.getElementById('dSave').click(); return {was, lbl, mix:t.teeMix}; }""")
    await hub.wait_for_timeout(500)
    check('Tournament details has “Tee boxes on live scoring”, on for a new challenge, and saves it with the challenge',
      r['lbl']=='Tee boxes on live scoring' and r['was']=='on' and r['mix']=={'per':'nine','tees':[{'name':'Gold','n':1},{'name':'Red','n':3},{'name':'White','n':3},{'name':'Blue','n':2}],'track':True},json.dumps(r))
    check('the published copy carries the challenge for the phones',row()['public'].get('teeMix')=={'per':'nine','tees':[{'name':'Gold','n':1},{'name':'Red','n':3},{'name':'White','n':3},{'name':'Blue','n':2}],'track':True},json.dumps(row()['public'].get('teeMix')))
    # ---- 2. the phone: no score before the tee box
    P=await b.new_context(viewport={'width':390,'height':844}); await cloud(P,fdb,no_session=True)
    ph=await P.new_page(); e2=[]; ph.on('pageerror',lambda e:e2.append(str(e))); alerts=[]
    ph.on('dialog',lambda d:(alerts.append(d.message),asyncio.ensure_future(d.accept())))
    await ph.goto(page('score.html')+'?e='+ev['slug']); await ph.wait_for_function("()=>!!pub&&!!document.getElementById('code')")
    await ph.fill('#code','G1XQZ'); await ph.click('#joinBtn'); await ph.wait_for_function("()=>!!groupId&&tab==='score'")
    r=await ph.evaluate("()=>({chips:("+CHIPS+")(), head:document.querySelector('#tbx .tbx-h').textContent.replace(/\\s+/g,' '), steps:[...document.querySelectorAll('.step')].map(x=>x.disabled), par:document.getElementById('parAll').disabled, rows:document.querySelectorAll('.pl').length, wide:document.documentElement.scrollWidth>window.innerWidth+1, hole:document.querySelector('.holehead .n').textContent, meta:document.querySelector('.holehead .meta').textContent})")
    check('hole 1 asks for the tee box: four boxes with yardages and what is left on the nine, nothing picked',
      r['hole']=='Hole 1' and [c['t'] for c in r['chips']]==['Gold','Red','White','Blue'] and [c['txt'] for c in r['chips']]==['1 of 1 left','3 of 3 left','3 of 3 left','2 of 2 left'] and all('yds' in c['yds'] for c in r['chips']) and not any(c['on'] or c['off'] for c in r['chips']) and 'Pick it to score this hole' in r['head'],json.dumps(r))
    check('the team’s one scramble score is locked until then (− and +, All par), and nothing overflows a phone',r['rows']==1 and r['steps']==[True,True] and r['par'] and not r['wide'],json.dumps(r))
    await ph.click('#nextBtn'); await ph.wait_for_timeout(150)
    r=await ph.evaluate("()=>({hole:document.querySelector('.holehead .n').textContent, warn:document.getElementById('tbx').classList.contains('warn'), scores:Object.keys(scores).length})")
    check('Save & next stays on the hole and points at the tee boxes; no par was written',r['hole']=='Hole 1' and r['warn'] and r['scores']==0 and not fdb._rows('golf_scores'),json.dumps(r))
    await ph.click('#tbx [data-tee="Gold"]'); await ph.wait_for_timeout(300)
    r=await ph.evaluate("()=>({chips:("+CHIPS+")(), steps:[...document.querySelectorAll('.step')].map(x=>x.disabled), meta:document.querySelector('.holehead .meta').textContent, sync:document.getElementById('sync').textContent})")
    check('Gold picked: it reads This hole, the score unlocks, the header shows the Gold yardage, and the server has it',
      r['chips'][0]['on'] and r['chips'][0]['txt']=='This hole' and r['steps']==[False,False] and 'Gold' in r['meta'] and 'yds' in r['meta'] and row().get('tee_picks')=={'T1':{'1':'Gold'}},json.dumps([r,row().get('tee_picks')]))
    await ph.click('.step[data-m]'); await ph.click('#nextBtn'); await ph.wait_for_timeout(300)
    r=await ph.evaluate("()=>({hole:document.querySelector('.holehead .n').textContent, chips:("+CHIPS+")()})")
    sc=[x for x in fdb._rows('golf_scores') if x['hole']==1]
    check('a birdie on 1 saves; on hole 2 Gold is struck out — “Used on 1”',r['hole']=='Hole 2' and r['chips'][0]['off'] and r['chips'][0]['txt']=='Used on 1' and len(sc)==1 and sc[0]['strokes']==row()['public']['courses']['pecan']['par']['M'][0]-1,json.dumps([r,sc]))
    r=await ph.evaluate("()=>sb.rpc('golf_tee',{p_event:pub.id,p_code:code,p_unit:'T1',p_hole:2,p_tee:'Gold'}).then(x=>(x.error||{}).message||'ok')")
    check('the server refuses a second Gold on the front nine whatever a phone sends',r=='No Gold tee boxes left on the front nine',r)
    for h in (2,3,4):
      await ph.click('#tbx [data-tee="Red"]'); await ph.wait_for_timeout(120); await ph.click('#nextBtn'); await ph.wait_for_timeout(150)
    r=await ph.evaluate("()=>({hole:document.querySelector('.holehead .n').textContent, chips:("+CHIPS+")()})")
    check('three Reds later, hole 5 offers White and Blue only',r['hole']=='Hole 5' and [c['off'] for c in r['chips']]==[True,True,False,False] and r['chips'][1]['txt']=='Used on 2, 3, 4' and r['chips'][3]['txt']=='2 of 2 left',json.dumps(r))
    # ---- 3. a second phone in the cart, then a stale one
    P2=await b.new_context(viewport={'width':390,'height':844}); await cloud(P2,fdb,no_session=True)
    ph2=await P2.new_page(); e3=[]; ph2.on('pageerror',lambda e:e3.append(str(e))); ph2.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await ph2.goto(page('score.html')+'?e='+ev['slug']); await ph2.wait_for_function("()=>!!pub&&!!document.getElementById('code')")
    await ph2.fill('#code','G1XQZ'); await ph2.click('#joinBtn'); await ph2.wait_for_function("()=>!!groupId&&tab==='score'")
    r=await ph2.evaluate("()=>({hole:document.querySelector('.holehead .n').textContent, chips:("+CHIPS+")(), strip:[...document.querySelectorAll('.strip button')].slice(0,6).map(b=>b.className.trim())})")
    check('a second phone joins on hole 5 with the same picks behind it (holes 1–4 done on the strip)',r['hole']=='Hole 5' and [c['off'] for c in r['chips']]==[True,True,False,False] and all('done' in c for c in r['strip'][:4]) and 'done' not in r['strip'][4],json.dumps(r))
    await ph.click('#tbx [data-tee="Blue"]'); await ph.wait_for_timeout(120); await ph.click('#nextBtn'); await ph.wait_for_timeout(150)
    await ph.click('#tbx [data-tee="Blue"]'); await ph.wait_for_timeout(200)      # phone 1: Blue on 5 and 6 — both used
    await ph2.evaluate("()=>{ holeIdx=6; renderHole(); }")                         # phone 2 has not refreshed: it still thinks two Blues are left
    r0=await ph2.evaluate(CHIPS); await ph2.click('#tbx [data-tee="Blue"]'); await ph2.wait_for_timeout(700)
    r=await ph2.evaluate("()=>({chips:("+CHIPS+")(), note:(document.querySelector('.tbx-n')||{}).textContent||'', steps:[...document.querySelectorAll('.step')].map(x=>x.disabled), q:tq.length})")
    check('a stale phone’s third Blue is refused by the server: the pick comes off, the box is struck out, and the hole says why',
      r0[3]['txt']=='2 of 2 left' and r['chips'][3]['off'] and r['chips'][3]['txt']=='Used on 5, 6' and not r['chips'][3]['on'] and 'No Blue tee boxes left on the front nine' in r['note'] and 'hole 7' in r['note'] and r['steps']==[True,True] and r['q']==0 and '7' not in row()['tee_picks']['T1'],json.dumps([r0,r]))
    r=await ph.evaluate("()=>sb.rpc('golf_tee',{p_event:pub.id,p_code:'G2XQZ',p_unit:'T1',p_hole:9,p_tee:'White'}).then(x=>(x.error||{}).message||'ok')")
    check('another group’s ID cannot mark this team’s tee box',r=='That team is not in this group',r)
    # ---- 4. a pick can be changed; the back nine starts fresh; own-ball holes lock every player
    await ph.evaluate("()=>{ holeIdx=0; renderHole(); }"); await ph.click('#tbx [data-tee="White"]'); await ph.wait_for_timeout(250)
    r=await ph.evaluate("()=>{ holeIdx=6; renderHole(); return ("+CHIPS+")(); }")
    check('hole 1 changed from Gold to White frees the Gold for hole 7',row()['tee_picks']['T1']['1']=='White' and not r[0]['off'] and r[0]['txt']=='1 of 1 left' and r[2]['txt']=='2 of 3 left',json.dumps(r))
    r=await ph.evaluate("()=>{ holeIdx=9; renderHole(); return {hole:document.querySelector('.holehead .n').textContent, chips:("+CHIPS+")(), rows:document.querySelectorAll('.pl').length, locked:document.querySelectorAll('.pl.lock').length, steps:[...document.querySelectorAll('.step')].every(x=>x.disabled), blocks:document.querySelectorAll('#tbx .tbx-c').length}; }")
    check('hole 10 (the shamble, four balls) starts a new nine — every box back — and all four players wait on the one team pick',
      r['hole']=='Hole 10' and [c['txt'] for c in r['chips']]==['1 of 1 left','3 of 3 left','3 of 3 left','2 of 2 left'] and r['rows']==4 and r['locked']==4 and r['steps'] and r['blocks']==1,json.dumps(r))
    await ph.click('#tbx [data-tee="Red"]'); await ph.wait_for_timeout(200)
    r=await ph.evaluate("()=>({locked:document.querySelectorAll('.pl.lock').length, steps:[...document.querySelectorAll('.step')].some(x=>x.disabled)})")
    check('Red on 10 unlocks all four',r['locked']==0 and not r['steps'] and row()['tee_picks']['T1'].get('10')=='Red',json.dumps(r))
    # ---- 5. the scorecard: on the phone and in the hub
    r=await ph.evaluate("()=>{ tab='card'; render(); const rows=[...document.querySelectorAll('tr.wc-tb')]; return {n:rows.length, front:[...rows[0].querySelectorAll('td')].map(td=>td.textContent.trim()), key:(document.querySelector('.wc-key')||{}).textContent.replace(/\\s+/g,' '), miss:(document.getElementById('teeMiss')||{}).textContent||''}; }")
    check('the phone’s card has a Tee box row — W R R R B B on 1–6, six marked — and the key names the challenge',
      r['n']==2 and r['front'][:6]==['W','R','R','R','B','B'] and r['front'][6:9]==['','',''] and r['front'][9]=='6' and 'Gold × 1' in r['key'] and 'a nine' in r['key'] and r['miss']=='',json.dumps(r))
    r=await hub.evaluate("async()=>{ "+T+""" await fetchScores(ev); viewCard(ev,ev.groups[0]); const row=document.querySelector('#drawer tr.wc-tb'); return {picks:golfTees[ev.id], cells:row?[...row.querySelectorAll('td')].slice(0,11).map(td=>td.textContent.trim()):null}; }""")
    check('the hub’s scorecard for the group shows the same tee boxes',r['cells'] and r['cells'][:6]==['W','R','R','R','B','B'] and r['cells'][9]=='6' and r['cells'][10]=='R' and r['picks']['T1']['10']=='Red',json.dumps(r))
    await hub.evaluate("()=>closeDrawer()")
    # ---- 6. the switch off: nothing asked, nothing refused on the phone, the function closed
    await hub.evaluate("()=>{ "+T+" editTournament(t); document.getElementById('eMixTrack').value='off'; document.getElementById('dSave').click(); }"); await hub.wait_for_timeout(500)
    check('switched off, the published copy drops the challenge',row()['public'].get('teeMix') is None and (await hub.evaluate("()=>{ "+T+" return !!t.teeMix&&!t.teeMix.track; }")),json.dumps(row()['public'].get('teeMix')))
    r=await ph.evaluate("()=>refresh().then(()=>{ tab='score'; holeIdx=7; render(); return {tbx:!!document.getElementById('tbx'), steps:[...document.querySelectorAll('.step')].map(x=>x.disabled), par:document.getElementById('parAll').disabled}; })")
    check('the phone stops asking: no tee boxes on hole 8 and the score is open',not r['tbx'] and r['steps']==[False,False] and not r['par'],json.dumps(r))
    r=await ph.evaluate("()=>sb.rpc('golf_tee',{p_event:pub.id,p_code:code,p_unit:'T1',p_hole:8,p_tee:'White'}).then(x=>(x.error||{}).message||'ok')")
    check('and the function takes no picks for an event that does not track them',r=='Tee boxes are not tracked for this event',r)
    # ---- 7. on again; deleting the scores from Reset setup clears the picks too
    await hub.evaluate("()=>{ "+T+" editTournament(t); document.getElementById('eMixTrack').value='on'; document.getElementById('dSave').click(); }"); await hub.wait_for_timeout(500)
    await hub.evaluate("()=>{ "+T+" doResetSetup(t,ev,{scores:true}); }"); await hub.wait_for_timeout(500)
    check('Reset setup → Scores empties the tee boxes with the scores',row()['public'].get('teeMix',{}).get('track') is True and row().get('tee_picks')=={} and not fdb._rows('golf_scores'),json.dumps([row().get('tee_picks'),len(fdb._rows('golf_scores'))]))
    check('no page errors (hub, phones)',not e1 and not e2 and not e3,str(e1+e2+e3)[:500])
    await b.close()
  sys.exit(1 if bad else 0)
asyncio.run(main())
