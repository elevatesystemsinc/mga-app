"""A tournament round's secondary competition: team net skins for one set pot.
Run: python3 tests/test_skins.py
Against the fake: a four-man scramble / shamble (best 2 of 4, net). The event page's Add skins sets net skins with a $1,000 pot;
the published copy carries the competition and never the pot; the phone opens on the leaderboard with a skins chip beside it and
no Finish tab; a net stroke wins a hole, a tied hole is nobody's, a team with a ball still to come only leads; the hub's card
splits the pot to the cent over the skins won and totals it by team; hiding it and removing it take it off the phones."""
import asyncio,sys,json,os
from playwright.async_api import async_playwright
from _harness import page,FakeDB,cloud
BUILD="""()=>{ const t=newTournament({season:Y(),name:'Fall Bash',days:1,startDate:new Date().toISOString().slice(0,10),venue:'',teamSize:4}); t.course='pecan'; db.tournaments.push(t);
  for(let i=0;i<24;i++) t.field.push({id:uid(),memberId:'q'+i,team:Math.floor(i/4)+1,paid:true,skins:false,answers:{}});
  t.rounds=defaultRounds(t); Object.assign(t.rounds[0],{game:'split',format:'split',front:'scramble',back:'shamble',count:2,teamSize:4,scoring:'net'});
  ensureTournamentScoring(t); const ev=roundEvent(t.rounds[0]); ev.allow={shamble2of4:50}; syncRoundEvent(t,ev);
  const byT={}; ev.pool.forEach(p=>{ (byT[p.team]=byT[p.team]||[]).push(p); }); ev.pool=[];
  Object.keys(byT).sort((a,b)=>+a.slice(1)-+b.slice(1)).forEach((k,i)=>{ ev.groups.push({id:uid(),code:'G'+(i+1)+'XQZ',label:'Pecan '+(i+1),course:'pecan',startHole:1,teeTime:'',players:byT[k]}); });
  ev.status='live'; golfSave(ev); view.geid=ev.id; view.getab='board'; go('golf');
  const pub=publicEvent(ev), c=pub.courses.pecan, T6=eventTeams(pub).find(x=>x.key==='T6'), tph=teamPH(pub,'scramble',T6.members), k=h=>strokesAt(pub,c,'M',h,tph);
  const front=[1,2,3,4,5,6,7,8,9], give=front.filter(h=>k(h)>0), none=front.filter(h=>!k(h));
  return {n:evPlayers(ev).length, slug:ev.slug, id:ev.id, teams:ev.groups.map(g=>g.players.map(p=>p.id)), tph, give, none, par:c.par.M}; }"""
T="const t=db.tournaments.find(x=>x.name==='Fall Bash'), ev=roundEvent(t.rounds[0]);"
CARD="""()=>{ const c=document.querySelector('[data-sidekind="skins"]'); if(!c) return null; return {head:c.querySelector('.cardhead').textContent.replace(/\\s+/g,' ').trim(),
  rows:[...c.querySelectorAll('[data-skg]')].map(r=>[...r.children].map(x=>x.textContent.replace(/\\s+/g,' ').trim())), pay:[...c.querySelectorAll('[data-skpay]')].map(r=>[...r.children].map(x=>x.textContent.replace(/\\s+/g,' ').trim())), foot:c.querySelector('[data-skfoot]').textContent}; }"""
BOARD="()=>({chips:[...document.querySelectorAll('.chips:not(.sub) button')].map(b=>[b.textContent,b.classList.contains('on')]), rows:[...document.querySelectorAll('#uskins .lb.num')].map(r=>r.textContent.replace(/\\s+/g,' ').trim()), foot:[...document.querySelectorAll('#main p.muted')].map(p=>p.textContent).join(' | '), all:document.getElementById('main').textContent, wide:document.documentElement.scrollWidth>document.documentElement.clientWidth})"
async def main():
  bad=0
  def check(name,cond,info=''):
    nonlocal bad; print(('OK   ' if cond else 'FAIL ')+name,'' if cond else info); bad+=(not cond)
  async with async_playwright() as p:
    b=await p.chromium.launch()
    fdb=FakeDB(); fdb.seed_tenant('wccc','Walnut Creek Country Club',{'golf':True},login_email='pro@wccc.org',plan='golf')
    # teams 1-5 play off scratch, team 6 off 20s: the one team that gets strokes
    people=[{'id':'q%d'%i,'first':'P%02d'%i,'last':'Player%02d'%i,'hcp':('20.0' if i>=20 else '0.0'),'status':'Active'} for i in range(24)]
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
    X,Z=ev['give'][0],ev['give'][1]; Yh=ev['none'][0]
    check('the round is built: six teams, team 6 gets strokes on some front holes and not on others',ev['n']==24 and len(ev['teams'])==6 and len(ev['give'])>=2 and len(ev['none'])>=1 and row()['public'].get('sides')==[],json.dumps(ev)[:400])
    # ---- 1. the hub: Event details → Other competitions
    r=await hub.evaluate("()=>({btn:!!document.getElementById('gSkins'), card:!!document.querySelector('[data-side]'), chip:!!document.querySelector('[data-sidechip]'), actions:[...document.querySelectorAll('.phead .actions button')].map(b=>b.textContent.trim())})")
    check('no extra button up top: the header has the scoring switch and Details only; no competition card or chip yet',not r['btn'] and not r['card'] and not r['chip'] and r['actions'][-1]=='Details' and len(r['actions'])==3,json.dumps(r))
    await hub.click('#gEdit'); await hub.wait_for_timeout(200)
    r=await hub.evaluate("()=>({lbl:document.querySelector('#geSidesBox .lbl').textContent, none:document.getElementById('geSides').textContent.trim(), opts:[...document.querySelectorAll('#geSideAdd option')].map(o=>o.textContent), hint:document.getElementById('geSideHint').textContent})")
    check('Event details has “Other competitions on this round”; with a scramble nine it offers skins only and says why',r['lbl']=='Other competitions on this round' and r['none'].startswith('None') and r['opts']==['+ Add a competition…','Skins'] and 'one score per team' in r['hint'],json.dumps(r))
    await hub.select_option('#geSideAdd','skins'); await hub.wait_for_timeout(150)
    r=await hub.evaluate("()=>{ const row=document.querySelector('[data-sdrow]'); return {name:row.querySelector('b').textContent, sc:row.querySelector('[data-sd$=\"|sc\"]').value, live:row.querySelector('[data-sd$=\"|live\"]').checked, hint:row.querySelector('small').textContent}; }")
    check('Skins added: Team skins, net, on the live leaderboard, with how a team skin is won on each nine',r['name']=='Team skins' and r['sc']=='net' and r['live'] and 'one ball on the front nine' in r['hint'] and 'counting balls on the back' in r['hint'] and 'A tied hole is nobody' in r['hint'] and 'split evenly' in r['hint'],json.dumps(r))
    await hub.fill('[data-sdrow] [data-sd$="|pot"]','1000'); await hub.click('#dSave'); await hub.wait_for_timeout(500)
    r=await hub.evaluate("()=>{ "+T+" return {sk:ev.sides, old:ev.skins, chip:document.querySelector('[data-sidechip]').textContent, card:("+CARD+")()}; }")
    SID=r['sk'][0]['id'] if r['sk'] else ''
    check('saved: Team net skins with a $1,000 pot on the event, a chip in the header, an empty card under the leaderboard',len(r['sk'])==1 and {k:v for k,v in r['sk'][0].items() if k!='id'}=={'kind':'skins','net':True,'pot':1000,'live':True} and r['old'] is None and r['chip']=='Team net skins · $1,000 pot' and r['card'] and '$1,000.00 pot' in r['card']['head'] and '0 skins won' in r['card']['head'] and r['card']['rows']==[],json.dumps(r))
    pubj=json.dumps(row()['public'])
    check('the phones get the competition — and never the pot',row()['public']['sides']==[{'id':SID,'kind':'skins','unit':'round','name':'Team net skins','skins':{'net':True},'live':True}] and row()['public']['comps']==[] and '1000' not in pubj and 'pot' not in pubj,json.dumps(row()['public']['sides']))
    r=await hub.evaluate("()=>{ "+T+" go('tournament',{tid:t.id,ttab:'rounds'}); const x=document.querySelector('[data-rnd] .cell2 small').textContent; view.geid=ev.id; view.getab='board'; go('golf'); return x; }")
    check('the Rounds tab names it on the round',r.endswith('team net skins'),r)
    # ---- 2. scores (straight into the table, as six phones would)
    S=fdb._rows('golf_scores'); par=ev['par']
    def put(team,h,vals):
      ids=ev['teams'][team-1]
      for i,v in enumerate(vals):
        if v: S[:]=[x for x in S if not(x['player_id']==ids[i] and x['hole']==h)]; S.append({'event_id':ev['id'],'player_id':ids[i],'hole':h,'strokes':v})
    for tm in range(1,7):
      put(tm,X,[par[X-1]])                                   # everyone the same gross: team 6's stroke wins it net
      put(tm,Yh,[par[Yh-1]-1 if tm==1 else par[Yh-1]])       # no stroke for team 6 here: team 1's birdie stands
      put(tm,Z,[par[Z-1]+1 if tm==6 else par[Z-1]])          # team 6's bogey with a stroke ties the pars: nobody's
      put(tm,10,[3,3,6,6] if tm==2 else [7,7,7,7] if tm==6 else [4,4,4,4])   # shamble, two balls: team 2's 6 against 8s
      put(tm,11,[2,0,0,0] if tm==3 else [3,4,4,4] if tm==4 else [7,7,7,7] if tm==6 else [4,4,4,4])   # team 3 has one ball in
    r=await hub.evaluate("async()=>{ "+T+" await fetchScores(ev); render(); return ("+CARD+")(); }")
    rows={x[0]:x for x in r['rows']}
    check('a net stroke takes a hole: team 6 wins hole %d with the same gross (net one less)'%X,rows[str(X)][1].startswith('Team 6') and rows[str(X)][2]=='%d (net %d)'%(par[X-1],par[X-1]-1) and rows[str(X)][3]=='Won',json.dumps(r['rows']))
    check('team 1’s birdie on hole %d stands; the tied hole %d is nobody’s and is not listed'%(Yh,Z),rows[str(Yh)][1].startswith('Team 1') and rows[str(Yh)][2]==str(par[Yh-1]-1) and str(Z) not in rows and '1 hole tied' in r['head'],json.dumps(r))
    check('the shamble nine counts the two balls: team 2 wins hole 10 with 6',rows['10'][1].startswith('Team 2') and rows['10'][2]=='6' and rows['10'][3]=='Won',json.dumps(rows.get('10')))
    check('hole 11: team 4 only leads while team 3 has one ball in — no money on it yet',rows['11'][1].startswith('Team 4') and rows['11'][3]=='Leading · 1 to play' and rows['11'][4]=='—' and '3 skins won' in r['head'] and '1 leading' in r['head'] and 'hole 11 waits on Team 3' in r['foot'],json.dumps([rows.get('11'),r['head'],r['foot']]))
    amts=sorted([rows[str(X)][4],rows[str(Yh)][4],rows['10'][4]])
    check('$1,000 over three skins to the cent: $333.34 on the earliest hole, $333.33 on the others',amts==['$333.33','$333.33','$333.34'] and rows[str(min(X,Yh))][4]=='$333.34' and len(r['pay'])==3 and all(x[1]=='1' for x in r['pay']),json.dumps([r['rows'],r['pay']]))
    # ---- 3. the phone
    P=await b.new_context(viewport={'width':390,'height':844}); await cloud(P,fdb,no_session=True)
    ph=await P.new_page(); e2=[]; ph.on('pageerror',lambda e:e2.append(str(e))); ph.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await ph.goto(page('score.html')+'?e='+ev['slug']); await ph.wait_for_function("()=>!!pub&&!!document.getElementById('code')")
    await ph.fill('#code','G6XQZ'); await ph.click('#joinBtn'); await ph.wait_for_function("()=>!!groupId&&tab==='score'")
    r=await ph.evaluate("()=>{ tab='board'; render(); const tabs=[...document.querySelectorAll('#tabs button')].filter(b=>!b.hidden&&b.offsetParent).map(b=>b.textContent.trim()); return Object.assign(("+BOARD+")(),{tabs, lb:document.querySelectorAll('#main .lb.num').length, isGame:isGame()}); }")
    check('the phone opens on the leaderboard, with Team net skins as a second chip and no Finish tab',r['chips']==[['Leaderboard',True],['Team net skins',False]] and r['lb']==6 and not r['isGame'] and not any('Finish' in x for x in r['tabs']),json.dumps(r)[:500])
    await ph.click('.chips button[data-comp="'+SID+'"]'); await ph.wait_for_timeout(150)
    r=await ph.evaluate(BOARD)
    check('the skins board: four holes, team 6’s own skin marked, hole 11 leading',len(r['rows'])==4 and any(x.startswith(str(X)+' Team 6') or x.startswith(str(X)+'Team 6') for x in r['rows']) and any('leading · 1 still to play' in x for x in r['rows']) and '3 skins' in r['foot'] and '1 leading' in r['foot'] and '1 hole tied' in r['foot'] and 'a tied hole is nobody’s' in r['foot'],json.dumps(r)[:700])
    check('no dollar figure anywhere on it, and nothing overflows a phone','$' not in r['all'] and not r['wide'],r['all'][:300])
    # ---- 4. team 3's other balls come in: its 2 + 4 takes hole 11 from team 4
    put(3,11,[2,4,4,4])
    r=await hub.evaluate("async()=>{ "+T+" await fetchScores(ev); render(); return ("+CARD+")(); }")
    rows={x[0]:x for x in r['rows']}
    check('hole 11 goes to team 3 once its balls are in; four skins at $250.00 each, one per team',rows['11'][1].startswith('Team 3') and rows['11'][2]=='6' and rows['11'][3]=='Won' and '4 skins won · $250.00 each' in r['head'] and all(x[4]=='$250.00' for x in r['rows']) and sorted(x[0][:6] for x in r['pay'])==['Team 1','Team 2','Team 3','Team 6'] and all(x[2]=='$250.00' for x in r['pay']),json.dumps(r))
    r=await ph.evaluate("()=>refresh().then(()=>("+BOARD+")())")
    check('the phone follows: hole 11 is team 3’s, four skins',any(x.startswith('11') and 'Team 3' in x for x in r['rows']) and '4 skins' in r['foot'] and 'leading' not in r['foot'].split('·')[1],json.dumps(r)[:500])
    if os.environ.get('SHOT'):
      await hub.locator('[data-side]').first.scroll_into_view_if_needed(); await hub.screenshot(path=os.environ['SHOT']+'/hub.png',full_page=True); await ph.screenshot(path=os.environ['SHOT']+'/phone.png',full_page=True)
    await ph.click('#uskins .lb.num'); await ph.wait_for_timeout(200)
    check('a skin opens that team’s scorecard',await ph.evaluate("()=>!!document.getElementById('cardBack')&&!!document.querySelector('.wc')"))
    # ---- 4b. special holes: one team score on 1 and 18 (18 sits in the shamble nine)
    await hub.click('#gEdit'); await hub.wait_for_timeout(200)
    r=await hub.evaluate("()=>({shown:document.getElementById('geTHBox').style.display!=='none', lbl:document.querySelector('#geTHBox .lbl').textContent, val:document.getElementById('geTH').value})")
    check('Event details has “One team score on holes” on a round with an own-ball nine',r['shown'] and r['lbl']=='One team score on holes' and r['val']=='',json.dumps(r))
    await hub.fill('#geTH','1, 18'); await hub.click('#dSave'); await hub.wait_for_timeout(500)
    r=await hub.evaluate("()=>{ "+T+" const pub=publicEvent(ev); return {ev:ev.teamHoles, round:t.rounds[0].teamHoles, sum:formatSummary(pub), f1:holeFormat(pub,1), f17:holeFormat(pub,17), f18:holeFormat(pub,18), chip:document.querySelector('.phead').textContent.includes('one team score on 18')}; }")
    check('saved on the event and its round and published; hole 18 scores as the team’s one ball, 17 stays a shamble, and the format line says so',r['ev']==[1,18] and r['round']==[1,18] and row()['public']['teamHoles']==[1,18] and r['f1']=='scramble' and r['f17']=='shamble' and r['f18']=='scramble' and r['sum'].endswith('one team score on 18') and r['chip'],json.dumps(r))
    before=await hub.evaluate("()=>{ "+T+" const b=teamBoard(publicEvent(ev),scoresFor(ev)); return Object.fromEntries(b.map(x=>[x.id,[x.n,x.gross]])); }")
    for tm in range(1,7): put(tm,18,[par[17]-2 if tm==5 else par[17]])     # one score a team on 18: team 5's eagle
    put(1,18,[par[17],9,9,9])                                              # stray own-ball scores on 18 count for nothing
    r=await hub.evaluate("async()=>{ "+T+" await fetchScores(ev); render(); const b=teamBoard(publicEvent(ev),scoresFor(ev)); return {after:Object.fromEntries(b.map(x=>[x.id,[x.n,x.gross]])), card:("+CARD+")()}; }")
    rows={x[0]:x for x in r['card']['rows']}
    check('the leaderboard adds ONE score for 18 — team 5 +%d, team 1 +%d whatever else is on its card'%(par[17]-2,par[17]),r['after']['T5']==[before['T5'][0]+1,before['T5'][1]+par[17]-2] and r['after']['T1']==[before['T1'][0]+1,before['T1'][1]+par[17]],json.dumps([before,r['after']]))
    check('and the skins count it: team 5 wins hole 18 with its team score',rows.get('18') and rows['18'][1].startswith('Team 5') and rows['18'][2].startswith(str(par[17]-2)) and rows['18'][3]=='Won' and 'one team score on 18' in r['card']['foot'],json.dumps([rows.get('18'),r['card']['foot']]))
    r=await ph.evaluate("()=>refresh().then(()=>{ const g=group(), order=playOrder(g.startHole); tab='score'; holeIdx=order.indexOf(18); render(); const a={rows:document.querySelectorAll('.pl').length, pill:document.querySelector('.fmtpill').textContent}; holeIdx=order.indexOf(17); render(); a.rows17=document.querySelectorAll('.pl').length; a.pill17=document.querySelector('.fmtpill').textContent; tab='card'; render(); a.hatch=[...document.querySelectorAll('.wc tr')].map(tr=>tr.querySelectorAll('td.wc-x').length).filter(n=>n); tab='board'; render(); return a; })")
    check('the phone takes one score for the team on 18 (“Special hole”), four on 17, and its card hatches 18 on every player’s row',r['rows']==1 and r['pill']=='Special hole · one score for the team' and r['rows17']==4 and 'Shamble' in r['pill17'] and r['hatch']==[9,9,9,9,1,1,1,1],json.dumps(r))
    r=await hub.evaluate("()=>{ "+T+" const pub=publicEvent(ev), d=document.createElement('div'); d.innerHTML=printCardHTML(ev,pub,ev.groups[0],null,{tees:'played'}); return d.querySelector('tr.fm').textContent; }")
    check('the printed card says it over the back nine','one team score on 18' in r and 'everyone plays their own ball' in r,r)
    # ---- 5. gross, hidden, removed — all from Event details
    async def details(fn):
      await hub.click('#gEdit'); await hub.wait_for_timeout(200); await fn(); await hub.click('#dSave'); await hub.wait_for_timeout(450)
    await details(lambda: hub.select_option('[data-sdrow] [data-sd$="|sc"]','gross'))
    r=await hub.evaluate(CARD)
    check('switched to gross: team 6’s stroke no longer wins hole %d (a tie), the card reads Team gross skins'%X,str(X) not in {x[0] for x in r['rows']} and r['head'].startswith('Team gross skins') and row()['public']['sides'][0]['name']=='Team gross skins' and row()['public']['sides'][0]['skins']=={'net':False},json.dumps(r))
    async def hide():
      await hub.select_option('[data-sdrow] [data-sd$="|sc"]','net'); await hub.uncheck('[data-sdrow] [data-sd$="|live"]')
    await details(hide)
    r=await ph.evaluate("()=>refresh().then(()=>{ tab='board'; render(); return {chips:document.querySelectorAll('.chips:not(.sub) button').length, lb:document.querySelectorAll('#main .lb.num').length, comp:lbComp}; })")
    check('hidden from the live leaderboard: the phone is back on the leaderboard with no chips; the hub still has the card',row()['public']['sides'][0]['live'] is False and r['chips']==0 and r['lb']==6 and r['comp']=='' and (await hub.evaluate("()=>!!document.querySelector('[data-side]')")),json.dumps(r))
    await details(lambda: hub.click('[data-sdx]'))
    r=await hub.evaluate("()=>{ "+T+" return {sk:ev.sides, card:!!document.querySelector('[data-side]'), chip:!!document.querySelector('[data-sidechip]')}; }")
    check('removed in Event details: off the event, the page and the published copy',r['sk']==[] and not r['card'] and not r['chip'] and row()['public']['sides']==[],json.dumps(r))
    # ---- 6. an own-ball round takes other formats: a best ball with an individual net stroke play beside it
    r=await hub.evaluate("()=>{ "+T+""" Object.assign(ev,{game:'bestball',format:'bestball',teamSize:4,count:2,scoring:'net',teamHoles:[]}); ev.skins={on:true,net:true,pot:500,live:true}; delete ev.sides; golfSave(ev); render();
      editEvent(ev); const opts=[...document.querySelectorAll('#geSideAdd option')].map(o=>o.value).filter(Boolean), rows=[...document.querySelectorAll('[data-sdrow] b')].map(b=>b.textContent); return {opts, rows, hint:document.getElementById('geSideHint').textContent}; }""")
    check('a best-ball round offers the own-ball games too (no match play, no one-ball games), and skins saved the first way still read',
      all(x in r['opts'] for x in ['skins','stroke','stableford','bestball','lowgross']) and not any(x in r['opts'] for x in ['scramble','match','nassau','foursomes','split','ctp','blinddraw']) and r['rows']==['Team skins'] and 'same cards' in r['hint'],json.dumps(r))
    await hub.select_option('#geSideAdd','stroke'); await hub.wait_for_timeout(150); await hub.select_option('#geSideAdd','bestball'); await hub.wait_for_timeout(150)
    if os.environ.get('SHOT'): await hub.locator('#geSidesBox').screenshot(path=os.environ['SHOT']+'/details.png')
    await hub.click('#dSave'); await hub.wait_for_timeout(500)
    if os.environ.get('SHOT'): await hub.screenshot(path=os.environ['SHOT']+'/hub2.png',full_page=True)
    sides=row()['public']['sides']
    check('three competitions published: the skins, Stroke play · net for all 24 as individuals, Best ball · net on the round’s teams (best 1 of 4)',
      [x['name'] for x in sides]==['Team net skins','Stroke play · net','Best ball (four-ball) · net'] and sides[1]['kind']=='format' and sides[1]['format']=='stroke' and len(sides[1]['players'])==24 and sides[1]['teams'] is None and sides[2]['format']=='bestball' and sides[2]['count']==1 and sides[2]['teams'][ev['teams'][5][0]]=='T6' and 'pot' not in json.dumps(sides),json.dumps(sides)[:600])
    r=await hub.evaluate("()=>{ "+T+" return {sides:ev.sides.map(x=>x.kind+':'+(x.game||'')), old:ev.skins, cards:[...document.querySelectorAll('[data-side]')].map(c=>[c.dataset.sidekind,c.querySelector('h2').textContent,c.querySelectorAll('.tr.num').length]), chips:[...document.querySelectorAll('[data-sidechip]')].map(c=>c.textContent)}; }")
    check('the hub shows a card each: the skins, 24 players in the stroke play, 6 teams in the best ball',r['sides']==['skins:','format:stroke','format:bestball'] and r['old'] is None and [c[0] for c in r['cards']]==['skins','format','format'] and r['cards'][1][2]==24 and r['cards'][2][2]==6 and r['chips'][0]=='Team net skins · $500 pot' and len(r['chips'])==3,json.dumps(r))
    r=await ph.evaluate("()=>refresh().then(()=>{ tab='board'; lbComp=null; render(); const chips=[...document.querySelectorAll('.chips:not(.sub) button')].map(b=>b.textContent); const b=[...document.querySelectorAll('.chips:not(.sub) button')].find(x=>x.textContent==='Stroke play · net'); b.click(); return {chips, rows:document.querySelectorAll('#main .lb.num').length, ttl:document.querySelector('#main h1').textContent, isGame:isGame()}; })")
    check('the phone has a chip each after Leaderboard; the stroke play board lists the 24 players; still no Finish tab',r['chips']==['Leaderboard','Team net skins','Stroke play · net','Best ball (four-ball) · net'] and r['rows']==24 and 'Stroke play · net' in r['ttl'] and not r['isGame'],json.dumps(r))
    check('no page errors (hub, phone)',not e1 and not e2,str(e1+e2)[:500])
    await b.close()
  sys.exit(1 if bad else 0)
asyncio.run(main())
