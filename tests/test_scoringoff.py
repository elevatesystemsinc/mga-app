"""Live scoring is a switch, and the link does nothing while it is off.
Run: python3 tests/test_scoringoff.py
Against the fake: a tournament round starts with live scoring OFF — the scoring link (with or without a group's code), the leaderboard screen and
GameCast read “Live scoring is not active yet for this event.” and offer nothing else, and the server refuses a join and a score; the hub says so on
the Rounds tab, the event page, the dashboard on the day and the e-mail drawer; turning it on opens the waiting phones (the one whose link carried a
group goes straight to its group); turning it off mid-round keeps the scores and holds a phone's unsent score until it is back on; a closed round can
be put back to off; a new Golf event starts off."""
import asyncio,sys,json
from playwright.async_api import async_playwright
from _harness import page,FakeDB,cloud
MSG='Live scoring is not active yet for this event.'
BUILD="""()=>{ const t=newTournament({season:Y(),name:'Fall Bash',days:1,startDate:new Date().toISOString().slice(0,10),venue:'',teamSize:2}); t.course='pecan'; db.tournaments.push(t);
  for(let i=0;i<8;i++) t.field.push({id:uid(),memberId:'q'+i,team:Math.floor(i/2)+1,paid:true,skins:false,answers:{}});
  t.rules='SPECIAL HOLES\\nHole #7 - Worst Drive: Use the team’s worst drive.\\nOne mulligan per player.\\nHAVE FUN!'; t.teeMix={per:'nine',tees:[{name:'Gold',n:1},{name:'White',n:8}]};
  t.rounds=defaultRounds(t); Object.assign(t.rounds[0],{game:'bestball',format:'bestball',count:1,teamSize:2,scoring:'net'});
  ensureTournamentScoring(t); const ev=roundEvent(t.rounds[0]); syncRoundEvent(t,ev);
  const ps=ev.pool.slice(); ev.pool=[]; for(let i=0;i<2;i++) ev.groups.push({id:uid(),code:'G'+(i+1)+'XQZ',label:'Pecan '+(i+1),course:'pecan',startHole:1,teeTime:'',players:ps.slice(i*4,i*4+4)});
  golfSave(ev); go('tournament',{tid:t.id,ttab:'rounds'}); return {n:evPlayers(ev).length, groups:ev.groups.length, slug:ev.slug, id:ev.id, status:ev.status, rid:t.rounds[0].id}; }"""
T="const t=db.tournaments.find(x=>x.name==='Fall Bash'), ev=roundEvent(t.rounds[0]);"
OFF="()=>({msg:(document.getElementById('offMsg')||{}).textContent||'', code:!!document.getElementById('code'), join:!!document.getElementById('joinBtn'), lb:!!document.getElementById('lbBtn'), tabs:document.getElementById('tabs')?document.getElementById('tabs').hidden:null, pill:(document.getElementById('sync')||{}).textContent||'', rows:document.querySelectorAll('.lb,.pl,.hole,.wc').length, wide:document.documentElement.scrollWidth>innerWidth+1})"
async def main():
  bad=0
  def check(name,cond,info=''):
    nonlocal bad; print(('OK   ' if cond else 'FAIL ')+name,'' if cond else info); bad+=(not cond)
  async with async_playwright() as p:
    b=await p.chromium.launch()
    fdb=FakeDB(); fdb.seed_tenant('wccc','Walnut Creek Country Club',{'golf':True},login_email='pro@wccc.org',plan='golf')
    people=[{'id':'q%d'%i,'first':'P%02d'%i,'last':'Player','email':'p%d@example.com'%i,'hcp':str(((i*37)%260)/10),'status':'Active'} for i in range(8)]
    fdb.seed('mga_hub','club',{'v':2,'id':'club','kind':'club','name':'Walnut Creek Country Club','short':'WCCC','members':people,'orgs':[{'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA'}],'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[],'board':[],'_rev':2,'_w':'x','_at':1})
    fdb.seed('mga_hub','mga',{'v':2,'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA','memberships':[{'id':x['id'],'status':'Active','joined':'2026-01-01'} for x in people],'board':[],'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[],'_rev':2,'_w':'x','_at':1})
    fdb.seed_login('pro@wccc.org','wccc','staff',name='Head Pro'); fdb.me='u-pro@wccc.org'
    c1=await b.new_context(viewport={'width':1280,'height':900}); await cloud(c1,fdb); hub=await c1.new_page(); e1=[]; hub.on('pageerror',lambda e:e1.append(str(e))); hub.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await hub.goto(page('index.html')+'?org=mga&tenant=wccc')
    try: await hub.wait_for_function("()=>cloudReady",timeout=15000)
    except Exception: pass
    await hub.wait_for_timeout(500)
    ev=await hub.evaluate(BUILD); await hub.wait_for_timeout(500)
    row=lambda:next(r for r in fdb._rows('golf_events') if r['id']==ev['id'])
    # ---- 1. a round starts off, and the hub says so
    r=await hub.evaluate("()=>({chip:[...document.querySelectorAll('[data-rnd] .chip')].map(x=>x.textContent), btn:[...document.querySelectorAll('[data-rlive]')].map(x=>[x.textContent,x.dataset.on]), banner:(document.getElementById('rndOff')||{}).textContent||''})")
    check('a new tournament round starts with live scoring off, published that way',ev['status']=='draft' and row()['public']['status']=='draft' and ev['groups']==2,json.dumps(ev))
    check('the Rounds tab: a “Scoring off” chip, the banner with the sentence the players read, and Turn live scoring on',r['chip']==['Scoring off'] and r['btn']==[['Turn live scoring on','1']] and MSG[:-1] in r['banner'] and 'today' in r['banner'],json.dumps(r))
    # ---- 2. every link reads the one sentence
    P=await b.new_context(viewport={'width':390,'height':844}); await cloud(P,fdb,no_session=True)
    ph=await P.new_page(); e2=[]; ph.on('pageerror',lambda e:e2.append(str(e))); alerts=[]; ph.on('dialog',lambda d:(alerts.append(d.message),asyncio.ensure_future(d.accept())))
    await ph.goto(page('score.html')+'?e='+ev['slug']+'&g=G1XQZ'); await ph.wait_for_function("()=>!!pub&&!!document.getElementById('offCard')")
    r=await ph.evaluate(OFF); g=await ph.evaluate("()=>({groupId, pend:pendJoin, h1:document.querySelector('#offCard h1').textContent, url:location.search})")
    check('a group’s own link (the QR, the e-mail button): the sentence and nothing else — no ID box, no scores, no leaderboard, no tabs',r['msg']==MSG and not r['code'] and not r['join'] and not r['lb'] and r['tabs'] is True and r['rows']==0 and r['pill']=='Not active' and not r['wide'] and g['groupId'] is None and g['pend']=='G1XQZ' and 'Fall Bash' in g['h1'],json.dumps([r,g]))
    P2=await b.new_context(viewport={'width':390,'height':844}); await cloud(P2,fdb,no_session=True)
    ph2=await P2.new_page(); e3=[]; ph2.on('pageerror',lambda e:e3.append(str(e))); alerts2=[]; ph2.on('dialog',lambda d:(alerts2.append(d.message),asyncio.ensure_future(d.accept())))
    await ph2.goto(page('score.html')+'?e='+ev['slug']); await ph2.wait_for_function("()=>!!pub&&!!document.getElementById('offCard')")
    r=await ph2.evaluate(OFF)
    check('the plain scoring link: the same',r['msg']==MSG and not r['code'] and not r['lb'] and r['rows']==0,json.dumps(r))
    P3=await b.new_context(viewport={'width':1280,'height':800}); await cloud(P3,fdb,no_session=True)
    tv=await P3.new_page(); e4=[]; tv.on('pageerror',lambda e:e4.append(str(e)))
    await tv.goto(page('score.html')+'?e='+ev['slug']+'&view=board'); await tv.wait_for_function("()=>!!pub&&!!document.getElementById('offCard')")
    r=await tv.evaluate(OFF)
    check('the leaderboard screen (the rules sheet’s QR): the same, no board',r['msg']==MSG and r['rows']==0,json.dumps(r))
    gc=await P3.new_page(); e5=[]; gc.on('pageerror',lambda e:e5.append(str(e)))
    await gc.goto(page('gamecast.html')+'?e='+ev['slug']); await gc.wait_for_function("()=>!!pub&&!!document.getElementById('offCard')")
    r=await gc.evaluate("()=>({msg:document.getElementById('offMsg').textContent, holes:document.querySelectorAll('.hole').length, feed:!!document.querySelector('.feed'), pill:document.getElementById('sync').textContent})")
    check('GameCast: the same, no course, no feed, no board',r['msg']==MSG and r['holes']==0 and not r['feed'] and r['pill']=='Not active',json.dumps(r))
    # ---- 2b. the rules & pairings page is there all the same: a link for BAND, nothing to score
    P4=await b.new_context(viewport={'width':390,'height':844}); await cloud(P4,fdb,no_session=True)
    rp=await P4.new_page(); e6=[]; rp.on('pageerror',lambda e:e6.append(str(e)))
    await rp.goto(page('rules.html')+'?e='+ev['slug']); await rp.wait_for_function("()=>!!pub&&!!document.querySelector('.sh')")
    r=await rp.evaluate("""()=>({off:!!document.getElementById('offCard'), h1:document.querySelector('.sh h1').textContent, heads:[...document.querySelectorAll('.sh-h')].map(x=>x.textContent), rows:[...document.querySelectorAll('.sh-rows>div')].map(x=>x.querySelector('b').textContent),
      tees:[...document.querySelectorAll('.sh-tees>div')].map(x=>x.querySelector('b').textContent+' '+x.querySelector('span').textContent), li:[...document.querySelectorAll('.sh-ul li')].map(x=>x.textContent), sign:(document.querySelector('.sh-sign')||{}).textContent||'',
      groups:[...document.querySelectorAll('.sh-g')].map(g=>({h:g.querySelector('.sh-gh b').textContent, id:g.querySelector('.sh-gh span').textContent, n:g.querySelectorAll('.sh-t div').length})), text:document.getElementById('main').textContent, code:!!document.getElementById('code'), tabs:document.getElementById('tabs').hidden, wide:document.documentElement.scrollWidth>innerWidth+1})""")
    check('the rules & pairings link opens while live scoring is off: the format, the tee box challenge, the rule sheet with its sign-off',not r['off'] and r['h1']=='Fall Bash' and r['heads'][:3]==['Tournament format','Tee box challenge','SPECIAL HOLES'] and 'Format' in r['rows'] and r['tees']==['1 Gold','8 White'] and r['li'][0].startswith('Hole #7 - Worst Drive: Use the team') and r['sign']=='HAVE FUN!',json.dumps(r)[:900])
    check('…and both groups by starting hole with their IDs — names only, no index, nothing to enter, nothing wider than a phone',[g['h'] for g in r['groups']]==['Hole 1A','Hole 1B'] and [g['id'] for g in r['groups']]==['ID G1XQZ','ID G2XQZ'] and [g['n'] for g in r['groups']]==[4,4] and 'P00 Player' in r['text'] and '11.1' not in r['text'] and 'ndex' not in r['text'] and not r['code'] and r['tabs'] and not r['wide'],json.dumps(r)[:900])
    await rp.fill('#shQ','p05'); await rp.wait_for_timeout(150)
    r=await rp.evaluate("()=>({groups:document.querySelectorAll('.sh-g').length, hit:[...document.querySelectorAll('.sh-t .hit')].map(x=>x.textContent), focus:document.activeElement.id})")
    check('Find your name narrows the groups to yours and keeps the cursor',r=={'groups':1,'hit':['P05 Player'],'focus':'shQ'},json.dumps(r))
    import re as _re
    html=open(page('rules.html').replace('file://',''),encoding='utf-8').read(); og=dict(_re.findall(r'<meta property="og:([a-z_:]+)" content="([^"]*)"',html))
    old=await rp.context.new_page(); await old.goto(page('score.html')+'?e='+ev['slug']+'&view=rules'); await old.wait_for_function("()=>!!pub&&!!document.querySelector('.sh')")
    lk=await rp.evaluate("()=>[...document.querySelectorAll('#main a.btn')].map(a=>a.getAttribute('href'))")
    check('the link has its own file so a preview in BAND reads Rules & pairings with a picture, never “Loading…”; the first address still opens the page; its buttons go to the scoring page',
      og.get('title')=='Rules, pairings &amp; hole assignments' and 'starting hole' in og.get('description','') and og.get('image','').endswith('/og-rules.png') and '<title>Rules &amp; pairings · Flagstick</title>' in html and 'Walnut Creek' not in html[:html.index('<script>',html.index('</style>'))] and all('score.html?e=' in x for x in lk) and len(lk)==2,json.dumps([og,lk]))
    r=await hub.evaluate("()=>{ "+T+""" go('tournament',{tid:t.id,ttab:'rounds'}); document.getElementById('rndRules').click(); const m=[...document.querySelectorAll('.pmenu button')].map(x=>x.textContent); closePopMenu(); return {m, link:rulesLink(ev), sheet:!!publicEvent(ev).sheet}; }""")
    check('the hub’s Rules sheet menu: PDF, image, and Copy the link',len(r['m'])==3 and r['m'][2]=='Copy the link — rules & pairings page' and r['link'].endswith('rules.html?e='+ev['slug']) and r['sheet'] and bool(row()['public'].get('sheet')),json.dumps(r))
    # ---- 3. the server refuses whatever a phone sends
    r=await ph2.evaluate("""async()=>{ const pid=pub.groups[0].players[0].id; const j=await sb.rpc('golf_join',{p_slug:SLUG,p_code:'G1XQZ'}), s=await sb.rpc('golf_submit',{p_event:pub.id,p_code:'G1XQZ',p_player:pid,p_hole:1,p_strokes:4});
      const ok=await join('G1XQZ'); pendJoin=''; return {join:j.data, submit:(s.error||{}).message||'ok', ok, groupId}; }""")
    check('golf_join answers nothing and golf_submit refuses with the sentence; the page’s own join does not join',r['join'] is None and r['submit']==MSG[:-1] and r['ok'] is False and r['groupId'] is None and not fdb._rows('golf_scores'),json.dumps(r))
    # ---- 4. the hub's other places: the event page, the dashboard on the day, the e-mail drawer
    r=await hub.evaluate("()=>{ "+T+""" emailFieldDrawer(t,ev); const off=(document.getElementById('fmOff')||{}).textContent||''; closeDrawer();
      view.geid=ev.id; view.getab='groups'; go('golf'); const st=document.getElementById('gLinkSt').textContent, btn=document.getElementById('gOpen').textContent, chip=document.querySelector('.phead .chip').textContent, noOff=!document.getElementById('gOff')&&!document.getElementById('gClose');
      go('dash'); const card=(document.getElementById('offToday')||{}).textContent||'', on=!!document.querySelector('#offToday [data-liveon]'), nav=!!document.querySelector('.livelink'); return {off,st,btn,chip,noOff,card,on,nav}; }""")
    check('the e-mail drawer warns that the link will say so; the event page reads Scoring off with one button, Turn live scoring on',MSG[:-1] in r['off'] and MSG[:-1] in r['st'] and r['btn']=='Turn live scoring on' and r['chip']=='Scoring off' and r['noOff'],json.dumps(r))
    check('the dashboard on the day of the round: “Live scoring is off” with the switch, and no live leaderboard link in the rail',r['card'].startswith('Live scoring is off') and 'Fall Bash' in r['card'] and r['on'] and not r['nav'],json.dumps(r))
    # ---- 5. turned on: the waiting phones open by themselves
    await hub.evaluate("()=>{ "+T+" go('tournament',{tid:t.id,ttab:'rounds'}); document.querySelector('[data-rlive]').click(); }"); await hub.wait_for_timeout(500)
    r=await hub.evaluate("()=>({chip:[...document.querySelectorAll('[data-rnd] .chip')].map(x=>x.textContent.trim()), btn:[...document.querySelectorAll('[data-rlive]')].map(x=>[x.textContent,x.dataset.on]), banner:!!document.getElementById('rndOff')})")
    check('Turn live scoring on from the Rounds tab: Live, published, the banner gone, the button now turns it off',row()['public']['status']=='live' and r['chip']==['● Live'] and r['btn']==[['Turn live scoring off','0']] and not r['banner'],json.dumps([r,row()['public']['status']]))
    await ph.evaluate("()=>refresh()"); await ph.wait_for_function("()=>!!groupId&&tab==='score'&&!!document.querySelector('.holehead')")
    r=await ph.evaluate("()=>({off:!!document.getElementById('offCard'), hole:document.querySelector('.holehead .n').textContent, rows:document.querySelectorAll('.pl').length, url:location.search, tabs:document.getElementById('tabs').hidden, pill:document.getElementById('sync').textContent})")
    check('the phone that came by its group’s link goes straight to its group, hole 1, four players',not r['off'] and r['hole']=='Hole 1' and r['rows']==4 and 'g=' not in r['url'] and r['tabs'] is False,json.dumps(r))
    await ph2.evaluate("()=>refresh()"); await ph2.wait_for_function("()=>!!document.getElementById('code')")
    await tv.evaluate("()=>refresh()"); await tv.wait_for_function("()=>!document.getElementById('offCard')")
    await gc.evaluate("()=>refresh()"); await gc.wait_for_function("()=>document.querySelectorAll('.hole').length===18")
    check('the plain link now asks for a group ID, the leaderboard screen and GameCast open',True)
    # ---- 6. turned off mid-round: scores stay, a phone's unsent score waits
    await ph.evaluate("()=>{ const g=group(); setStroke(g.players[0].id,1,4); }"); await ph.wait_for_timeout(300)
    await ph2.fill('#code','G2XQZ'); await ph2.click('#joinBtn'); await ph2.wait_for_function("()=>!!groupId&&tab==='score'")
    check('a score lands while it is on',len(fdb._rows('golf_scores'))==1)
    await hub.evaluate("()=>{ "+T+" view.geid=ev.id; view.getab='groups'; go('golf'); document.getElementById('gOff').click(); }"); await hub.wait_for_timeout(500)
    r=await hub.evaluate("()=>({btn:document.getElementById('gOpen').textContent, chip:document.querySelector('.phead .chip').textContent})")
    check('Turn live scoring off on the event page (it asks, a score is in): off again, the score kept',row()['public']['status']=='draft' and r['btn']=='Turn live scoring on' and r['chip']=='Scoring off' and len(fdb._rows('golf_scores'))==1,json.dumps([r,row()['public']['status']]))
    await ph2.evaluate("()=>{ const g=group(); setStroke(g.players[0].id,1,5); }"); await ph2.wait_for_function("()=>!!document.getElementById('offCard')")
    r=await ph2.evaluate("()=>({msg:document.getElementById('offMsg').textContent, q:queue.length, status:pub.status})")
    check('a phone that had not heard yet: its score is refused, it shows the sentence, and the score waits on the phone — no “closed” alert',r['msg']==MSG and r['q']==1 and r['status']=='draft' and len(fdb._rows('golf_scores'))==1 and not alerts2,json.dumps([r,alerts2]))
    await ph.evaluate("()=>refresh()"); await ph.wait_for_function("()=>!!document.getElementById('offCard')")
    await hub.evaluate("()=>document.getElementById('gOpen').click()"); await hub.wait_for_timeout(400)
    await ph2.evaluate("()=>refresh().then(()=>flush())"); await ph2.wait_for_function("()=>!queue.length&&!document.getElementById('offCard')")
    await ph.evaluate("()=>refresh()"); await ph.wait_for_function("()=>!document.getElementById('offCard')&&!!document.querySelector('.holehead')")
    check('back on: both phones are on their cards again and the waiting score went up',row()['public']['status']=='live' and len(fdb._rows('golf_scores'))==2,json.dumps(fdb._rows('golf_scores')))
    # ---- 7. closed, then put back to off; a new Golf event starts off
    await hub.evaluate("()=>document.getElementById('gClose').click()"); await hub.wait_for_timeout(300)
    r1=await hub.evaluate("()=>({st:GEV().status, off:!!document.getElementById('gOff'), open:document.getElementById('gOpen').textContent})")
    await hub.evaluate("()=>document.getElementById('gOff').click()"); await hub.wait_for_timeout(400)
    await ph.evaluate("()=>refresh()"); await ph.wait_for_function("()=>!!document.getElementById('offCard')")
    check('a round closed by mistake before it is played goes back to off, and the link reads the sentence again, not “final”',r1=={'st':'final','off':True,'open':'Reopen scoring'} and row()['public']['status']=='draft' and (await ph.evaluate("()=>document.getElementById('offMsg').textContent"))==MSG,json.dumps(r1))
    r=await hub.evaluate("""()=>{ view.geid=null; go('golf'); document.getElementById('gNew').click(); document.getElementById('geN').value='Stag scramble'; document.getElementById('dSave').click(); const e=golfData().events.find(x=>x.name==='Stag scramble'); return e?{status:e.status}:{err:[...document.querySelectorAll('#drawer input')].map(i=>i.id)}; }""")
    await hub.wait_for_timeout(300); r2=await hub.evaluate("()=>{ const o=document.getElementById('gOpen'); o.click(); return {st:GEV().status, toast:(document.querySelector('.toast')||{}).textContent||''}; }")
    check('a new Golf event starts off, and it will not turn on with no groups',r.get('status')=='draft' and r2['st']=='draft',json.dumps([r,r2]))
    errs=e1+e2+e3+e4+e5+e6
    check('no script errors on the hub, the phones, the leaderboard screen or GameCast',not errs,json.dumps(errs))
    await b.close()
  print('\nFAILED' if bad else '\nALL OK'); sys.exit(1 if bad else 0)
asyncio.run(main())
