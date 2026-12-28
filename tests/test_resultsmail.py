"""The Results template on a tournament's Communications tab fills the top three in by itself, against the fake. Run: python3 tests/test_resultsmail.py
A four-man scramble, six teams, scoring still open (nobody pressed Close scoring): a hub opened straight onto Communications (it has loaded no scores) →
the Results tile → the e-mail carries 1 / T2 / T2 with the team numbers, names and totals, the text names the winners, no blank left; a score that
arrived a second ago is in it; a team with no finished card is named in a [bracket] and left out of the top three; closed → no bracket; Start from in
the composer does the same; nothing scored → the blank, as before."""
import asyncio,sys,json
from playwright.async_api import async_playwright
from _harness import page,FakeDB,cloud
BUILD="""()=>{ const t=newTournament({season:Y(),name:'Fall Bash',days:1,startDate:new Date().toISOString().slice(0,10),venue:'',teamSize:4}); t.course='pecan'; db.tournaments.push(t);
  for(let i=0;i<24;i++) t.field.push({id:uid(),memberId:'q'+i,team:Math.floor(i/4)+1,paid:true,skins:false,answers:{}});
  t.rounds=defaultRounds(t); Object.assign(t.rounds[0],{game:'scramble',format:'scramble',teamSize:4,scoring:'net'});
  ensureTournamentScoring(t); const ev=roundEvent(t.rounds[0]); syncRoundEvent(t,ev);
  const byT={}; ev.pool.forEach(p=>{ (byT[p.team]=byT[p.team]||[]).push(p); }); ev.pool=[];
  Object.keys(byT).sort((a,b)=>+a.slice(1)-+b.slice(1)).forEach((k,i)=>{ ev.groups.push({id:uid(),code:'G'+(i+1)+'XQZ',label:'Pecan '+(i+1),course:'pecan',startHole:1,teeTime:'',players:byT[k]}); });
  ev.status='live'; golfSave(ev); const pub=publicEvent(ev);
  return {id:ev.id, tid:t.id, status:ev.status, teams:ev.groups.map(g=>g.players.map(p=>p.id)), par:pub.courses.pecan.par.M}; }"""
OPEN="""(a)=>{ go('tournament',{tid:a.tid,ttab:'comms'}); const b=document.querySelector('[data-tpl=results]'); const hint=b.textContent.replace(/\\s+/g,' ').trim(); if(a.click) b.click(); return hint; }"""
READ="""()=>{ const e=document.getElementById('ntEd'); if(!e) return null; return {sub:document.getElementById('ntSub').value, li:[...e.querySelectorAll('li')].map(x=>x.textContent), txt:e.innerText, sms:NT.draft.sms, aud:NT.draft.aud, tpl:NT.draft.tpl}; }"""
async def main():
  bad=0
  def check(name,cond,info=''):
    nonlocal bad; print(('OK   ' if cond else 'FAIL ')+name,'' if cond else info); bad+=(not cond)
  async with async_playwright() as p:
    b=await p.chromium.launch()
    fdb=FakeDB(); fdb.seed_tenant('wccc','Walnut Creek Country Club',{'golf':True},login_email='pro@wccc.org',plan='golf')
    people=[{'id':'q%d'%i,'first':'Pat%02d'%i,'last':'Last%02d'%i,'hcp':'0.0','email':'q%d@x.org'%i,'status':'Active'} for i in range(24)]
    fdb.seed('mga_hub','club',{'v':2,'id':'club','kind':'club','name':'Walnut Creek Country Club','short':'WCCC','members':people,'orgs':[{'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA'}],'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[],'board':[],'_rev':2,'_w':'x','_at':1})
    fdb.seed('mga_hub','mga',{'v':2,'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA','memberships':[{'id':x['id'],'status':'Active','joined':'2026-01-01'} for x in people],'board':[],'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[],'_rev':2,'_w':'x','_at':1})
    fdb.seed_login('pro@wccc.org','wccc','staff',name='Head Pro'); fdb.me='u-pro@wccc.org'
    fdb._rows('sms_numbers').append({'id':'n-house','tenant':None,'number':'+18335550000','sid':'PN0','kind':'tollfree','status':'verified','verification_sid':'HH0','verification':{},'note':'','open_to':['wccc'],'created_at':'2026-11-01T00:00:00Z','updated_at':'2026-11-01T00:00:00Z'})
    errs=[]
    async def hubpage():
      c=await b.new_context(viewport={'width':1280,'height':900}); await cloud(c,fdb); pg=await c.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
      await pg.goto(page('index.html')+'?org=mga&tenant=wccc')
      try: await pg.wait_for_function("()=>cloudReady",timeout=15000)
      except Exception: pass
      await pg.wait_for_timeout(500); return pg
    h0=await hubpage(); ev=await h0.evaluate(BUILD); await h0.wait_for_timeout(600)
    # ---- 0. nothing scored: the blank, as before
    hint=await h0.evaluate(OPEN,{'tid':ev['tid'],'click':True}); await h0.wait_for_timeout(500); r=await h0.evaluate(READ)
    check('nothing scored yet: the Results template keeps its blank and says the top three fill in from the scores',r and '[The winners]' in r['txt'] and r['li']==[] and 'fill in from the scores' in hint and r['sms'].startswith('Results are in for the Fall Bash.') and 'Winners' not in r['sms'],json.dumps([hint,r]))
    await h0.close()
    # ---- the round is played: team 1 −5, teams 2 and 3 −3, team 4 −1, team 5 level, team 6 +1; nobody closes scoring
    S=fdb._rows('golf_scores'); par=ev['par']; under={1:5,2:3,3:3,4:1,5:0,6:-1}
    def card(team,u,skip=()):
      pid=ev['teams'][team-1][0]; S[:]=[x for x in S if x['player_id']!=pid]
      for h in range(1,19):
        if h in skip: continue
        S.append({'event_id':ev['id'],'player_id':pid,'hole':h,'strokes':par[h-1]-(1 if (u>0 and h<=u) else 0)+(1 if (u<0 and h<=-u) else 0)})
    for tm,u in under.items(): card(tm,u)
    # ---- 1. a hub opened straight onto Communications: it has read no scores, the round is still open
    hub=await hubpage()
    st=await hub.evaluate("()=>{ const t=db.tournaments.find(x=>x.name==='Fall Bash'), ev=roundEvent(t.rounds[0]); delete golfScores[ev.id]; return {status:ev.status, held:!!golfScores[ev.id]}; }")
    await hub.evaluate(OPEN,{'tid':ev['tid'],'click':True}); await hub.wait_for_timeout(700); r=await hub.evaluate(READ)
    nm=lambda k:' / '.join('Pat%02d Last%02d'%(i,i) for i in range((k-1)*4,k*4))
    import re
    m=re.search(r'\((.+)\)$',(r or {}).get('li',[''])[0] if (r or {}).get('li') else ''); first=m.group(1) if m else ''
    val=lambda t:0 if t=='E' else int(t.replace('−','-').replace('+',''))
    off=(val(first)+5) if first else 0    # net − gross for a team (everyone is a 0.0 index, so every team gets the same)
    tp=lambda u:(lambda v:'E' if v==0 else ('+%d'%v if v>0 else '−%d'%-v))(-u+off)
    want=['1. Team 1 — '+nm(1)+' ('+tp(5)+')','T2. Team 2 — '+nm(2)+' ('+tp(3)+')','T2. Team 3 — '+nm(3)+' ('+tp(3)+')']
    check('scoring never closed, the hub had no scores loaded: the Results template carries the top three — team, names, total, a tie as T2',
      st['status']=='live' and not st['held'] and r and r['li']==want and r['sub']=='Fall Bash — results' and r['aud']=='active' and r['tpl']=='results',json.dumps([st,r]))
    check('nothing left to fill in: no blank in [brackets]; the text names the winners by last name',
      r and '[' not in r['txt'] and ('Winners: Last00 / Last01 / Last02 / Last03 ('+tp(5)+').') in r['sms'] and abs(off)<=3,json.dumps(r))
    # the tile's hint, once the tab has the scores
    await hub.evaluate("()=>{ NT.draft=null; render(); }"); await hub.wait_for_timeout(300)
    hint=await hub.evaluate(OPEN,{'tid':ev['tid'],'click':False})
    check('the tile says so: with the top three, from the scores','With the top three, from the scores' in hint,hint)
    # ---- 2. a score that landed a second ago is in it: team 4 goes to −7 with no poll in between
    card(4,7)
    await hub.evaluate(OPEN,{'tid':ev['tid'],'click':True}); await hub.wait_for_timeout(700); r=await hub.evaluate(READ)
    check('the scores are read fresh when the template is picked: a card just corrected leads',r and r['li']==['1. Team 4 — '+nm(4)+' ('+tp(7)+')','2. Team 1 — '+nm(1)+' ('+tp(5)+')','T3. Team 2 — '+nm(2)+' ('+tp(3)+')','T3. Team 3 — '+nm(3)+' ('+tp(3)+')'],json.dumps(r))
    # ---- 3. a team with no finished card: named in a bracket, left out of the top three
    card(4,7,skip=(18,)); card(6,-1,skip=tuple(range(1,19)))
    await hub.evaluate("()=>{ NT.draft=null; render(); }"); await hub.wait_for_timeout(200)
    await hub.evaluate(OPEN,{'tid':ev['tid'],'click':True}); await hub.wait_for_timeout(700); r=await hub.evaluate(READ)
    check('a card not finished and a team with no card: both named in a [bracket] to check, the top three from the finished cards',
      r and r['li']==want and '[No finished card yet for Team 4, Team 6 — check the top three before sending]' in r['txt'],json.dumps(r))
    # ---- 4. Start from, inside the composer, does the same; closed scoring → no bracket
    await hub.evaluate("()=>{ const t=db.tournaments.find(x=>x.name==='Fall Bash'), ev=roundEvent(t.rounds[0]); ev.status='final'; golfSave(ev); NT.draft=null; render(); document.querySelector('[data-tpl=thanks]').click(); }"); await hub.wait_for_timeout(400)
    card(5,6)
    await hub.evaluate("()=>{ const s=document.getElementById('ntTpl'); s.value='results'; s.dispatchEvent(new Event('change')); }"); await hub.wait_for_timeout(700); r=await hub.evaluate(READ)
    check('Start from → Results in the composer reads the scores too; a closed round carries no bracket',
      r and r['tpl']=='results' and r['li']==['1. Team 5 — '+nm(5)+' ('+tp(6)+')','2. Team 1 — '+nm(1)+' ('+tp(5)+')','T3. Team 2 — '+nm(2)+' ('+tp(3)+')','T3. Team 3 — '+nm(3)+' ('+tp(3)+')'] and '[' not in r['txt'],json.dumps(r))
    check('no script errors',not errs,errs)
    await b.close()
  print('ALL OK' if not bad else '%d FAILED'%bad); sys.exit(1 if bad else 0)
asyncio.run(main())
