"""The event builder: Field → Flights → Teams → Groups (local mode). Run: python3 tests/test_teams.py
A tournament whose players signed up one by one for a four-man scramble / shamble: one flight (index or not), the teams built in
one go (one from each handicap tier), kept through a tournament render, changed by hand, the groups built one team each on the
tournament's course; Teams = the groups; two flights with the teams made inside each; a Golf event of its own with two-man teams."""
import asyncio,sys,json
from playwright.async_api import async_playwright
from _harness import local,page
async def main():
  bad=0
  def check(name,cond,info=''):
    nonlocal bad; print(('OK   ' if cond else 'FAIL ')+name,info); bad+=(not cond)
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1280,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await local(pg); await pg.goto(page('index.html')+'?org=mga'); await pg.wait_for_timeout(600)
    # ---- 1. twelve players, each signed up alone, for a four-man team format
    r=await pg.evaluate("""()=>{ const t=newTournament({season:Y(),name:'Fall Bash',days:1,startDate:Y()+'-12-12',venue:'',teamSize:4}); t.course='pecan'; db.tournaments.push(t);
      const idx=[1.2,3.4,5.6, 9.1,10.2,11.3, 15.5,16.6,17.7, 22.1,24.2,''];
      idx.forEach((h,i)=>{ const id='m'+i; CLUB.members.push({id,first:'P'+String(i).padStart(2,'0'),last:'Player',hcp:String(h),status:'Active'}); db.memberships.push({id,status:'Active',joined:'',notes:''}); t.field.push({id:uid(),memberId:id,team:i+1,paid:true,skins:false,answers:{}}); });
      t.rounds=defaultRounds(t); Object.assign(t.rounds[0],{game:'split',format:'split',front:'scramble',back:'shamble',count:1,teamSize:4,scoring:'net'}); persist();
      go('tournament',{tid:t.id,ttab:'field'}); const banner=!!document.getElementById('fTeams');
      view.ttab='rounds'; render(); const btn=[...document.querySelectorAll('[data-rgo]')].map(x=>x.textContent.trim());
      document.querySelector('[data-rgo]').click();
      const ev=GEV(); return {banner, btn, page:view.page, tab:view.getab, tabs:[...document.querySelectorAll('[data-get]')].map(x=>x.textContent), players:evPlayers(ev).length, body:document.getElementById('gebody').textContent.length, hasCard:!!document.getElementById('tfSet'), sel:document.getElementById('tfN')&&document.getElementById('tfN').value}; }""")
    check('the Field tab offers Build teams; the round has one button into the builder, which opens on Flights; the steps are Field · Flights · Teams · Groups',
      r['banner'] and r['btn']==['Set up: flights, teams & groups'] and r['page']=='golf' and r['tab']=='flights' and r['tabs']==['1 · Field','2 · Flights','3 · Teams','4 · Groups','Leaderboard'] and r['players']==12,json.dumps(r))
    check('the Flights step renders (it threw for every event with players) and starts on One flight',r['body']>100 and r['hasCard'] and r['sel']=='1' and not errs,json.dumps(r)+str(errs)[:200])
    # ---- 2. one flight: everyone, with or without an index
    r=await pg.evaluate("""()=>{ document.getElementById('tfSet').click(); const ev=GEV(), t=db.tournaments.find(x=>x.name==='Fall Bash');
      return {count:t.flights.count, evCount:ev.flights.count, flights:evPlayers(ev).map(x=>x.p.flight).join(''), chips:[...document.querySelectorAll('.phead .chip')].map(x=>x.textContent), pub:publicEvent(ev).flights, next:document.querySelector('[data-step]').textContent.trim(), cards:document.querySelectorAll('[data-tmv]').length, txt:document.getElementById('gebody').textContent.replace(/\\s+/g,' ').slice(0,120)}; }""")
    check('one flight takes all twelve (the player without an index too), reaches the event at once, and is not published as a flight',
      r['count']==1 and r['evCount']==1 and r['flights']=='A'*12 and 'One flight' in r['chips'] and r['pub']==[] and r['cards']==0 and 'everyone competes together' in r['txt'],json.dumps(r))
    # ---- 3. teams: built in one go
    r=await pg.evaluate("""()=>{ document.querySelector('[data-step]').click(); const empty=document.getElementById('gebody').textContent.replace(/\\s+/g,' ');
      document.getElementById('tmBuild').click(); const method=document.getElementById('btM').value, sum=document.getElementById('btSum').textContent, rows=document.querySelectorAll('#btPrev .mr').length, how=document.getElementById('btHow').textContent, opt=document.getElementById('btM').selectedOptions[0].textContent, prev1=document.querySelector('#btPrev .mr').textContent.replace(/\\s+/g,' ');
      document.getElementById('dSave').click(); const ev=GEV(), t=db.tournaments.find(x=>x.name==='Fall Bash');
      const by={}; t.field.forEach(f=>{ (by[f.team]=by[f.team]||[]).push(+f.memberId.slice(1)); });
      return {tab:view.getab, empty:empty.slice(0,160), method, sum, rows, how, opt, prev1, nums:Object.keys(by).map(Number).sort((a,b)=>a-b), sizes:Object.values(by).map(a=>a.length), tiers:Object.values(by).map(a=>a.map(i=>Math.floor(i/3)).sort().join('')), who:Object.keys(by).sort((a,b)=>a-b).map(k=>by[k].slice().sort((a,b)=>a-b)), evTeams:[...new Set(evPlayers(ev).map(x=>x.p.team))].sort(), cards:document.querySelectorAll('[data-tm]').length, status:document.querySelector('.toolbar .muted').textContent, flights:evPlayers(ev).map(x=>x.p.flight).join(''), of:t.flights.of}; }""")
    check('Build teams starts on the A-B-C-D snake: the best A with the worst D (and the worst B, the best C), said in words, with the tier letters and indexes in the preview',
      r['who']==[[0,5,6,11],[1,4,7,10],[2,3,8,9]] and 'A-B-C-D snake' in r['opt'] and 'best A with the worst D' in r['opt'] and 'the best A, the worst B, the best C, the worst D' in r['how'] and 'A P00 Player 1.2' in r['prev1'] and 'D P11 Player' in r['prev1'],json.dumps({k:r[k] for k in ('who','opt','how','prev1')}))
    check('the Teams step says what is needed; Build teams proposes one from each handicap tier and previews three teams of four',
      r['tab']=='teams' and 'No teams yet' in r['empty'] and '12 players make 3 teams of 4' in r['empty'] and r['method']=='snake' and '3 teams of 4' in r['sum'] and r['rows']==3,json.dumps(r)[:400])
    check('saved: the field carries teams 1–3 of four, one player from each tier on every team; the event follows; the flight stays',
      r['nums']==[1,2,3] and r['sizes']==[4,4,4] and r['tiers']==['0123']*3 and r['evTeams']==['T1','T2','T3'] and r['cards']==3 and '3 teams' in r['status'] and r['flights']=='A'*12 and r['of']=={'T1':'A','T2':'A','T3':'A'},json.dumps(r)[:500])
    r=await pg.evaluate("""()=>{ const t=db.tournaments.find(x=>x.name==='Fall Bash'); const before=evPlayers(GEV()).map(x=>x.p.team).join(); go('tournament',{tid:t.id,ttab:'field'}); const rows=document.querySelectorAll('[data-team]').length, banner=!!document.getElementById('fTeams');
      const ev=roundEvent(t.rounds[0]); return {same:before===evPlayers(ev).map(x=>x.p.team).join(), rows, banner}; }""")
    check('a render of the tournament keeps the teams (they used to be put back from the field); its Field tab shows three teams and no hint',r['same'] and r['rows']==3 and not r['banner'],json.dumps(r))
    # ---- 4. by hand: take a player off, see them listed, put them on another team
    r=await pg.evaluate("""()=>{ const t=db.tournaments.find(x=>x.name==='Fall Bash'), ev=roundEvent(t.rounds[0]); view.geid=ev.id; view.getab='teams'; go('golf');
      document.querySelector('[data-tm="T1"]').click(); const who=document.querySelector('#etRows .mr span').textContent; document.querySelector('[data-trm="0"]').click(); document.getElementById('dSave').click();
      const U=teamUnits(ev), solo=U.solo.map(u=>u.members[0].p.name), banner=(document.querySelector('#gebody .banner')||{}).textContent||'', soloCard=document.querySelectorAll('[data-solo]').length, t1=U.multi.find(u=>u.key==='T1').members.length;
      document.querySelector('[data-tm="T2"]').click(); const sel=document.getElementById('etAdd'); const opt=[...sel.options].find(o=>o.textContent.startsWith(who)); sel.value=opt.value; sel.dispatchEvent(new Event('change')); const lbl=document.getElementById('etL').textContent; document.getElementById('dSave').click();
      const U2=teamUnits(ev); return {who, solo, banner:banner.slice(0,80), soloCard, t1, lbl, sizes:U2.multi.map(u=>[u.key,u.members.length]), solo2:U2.solo.length, fieldT2:t.field.filter(f=>f.team===2).length}; }""")
    check('a player taken off Team 1 is listed as not on a team and the short team is flagged; added to Team 2 from its drawer',
      r['solo']==[r['who']] and 'not 4 players' in r['banner'] and r['soloCard']==1 and r['t1']==3 and r['lbl']=='Players · 5 of 4' and r['sizes']==[['T1',3],['T2',5],['T3',4]] and r['solo2']==0 and r['fieldT2']==5,json.dumps(r))
    # ---- 5. groups: one team each, on the tournament's course
    r=await pg.evaluate("""()=>{ const ev=GEV(); document.getElementById('tmBuild').click(); document.getElementById('btM').value='hcp'; document.getElementById('btM').dispatchEvent(new Event('change')); document.getElementById('dSave').click();
      document.querySelector('[data-step]').click(); const tab=view.getab, empty=document.getElementById('gebody').textContent.replace(/\\s+/g,' ');
      document.getElementById('ggBuild').click(); const sum=document.getElementById('bgSum').textContent.replace(/\\s+/g,' '), size=document.getElementById('bgN').value, orders=[...document.getElementById('bgO').options].map(o=>o.value);
      document.getElementById('bgO').value='team'; document.getElementById('bgO').dispatchEvent(new Event('change')); document.getElementById('dSave').click();
      const gs=ev.groups.slice().sort((a,b)=>a.startHole-b.startHole);
      return {tab, empty:empty.slice(0,400), sum, size, orders, groups:gs.map(g=>[g.startHole,g.course,g.label,[...new Set(g.players.map(p=>p.team))].join()]), sizes:gs.map(g=>g.players.length), pool:ev.pool.length, teams:eventTeams(publicEvent(ev)).map(t=>t.members.length), rows:document.querySelectorAll('[data-gg]').length, sub:document.querySelector('[data-gg] small').textContent}; }""")
    check('Build groups reads the teams: three groups, one team each, by team number on holes 1–3 of the tournament’s course, no “Flight A” in the label',
      r['tab']=='groups' and 'from the 3 teams' in r['empty'] and '3 groups · one team each' in r['sum'] and r['size']=='4' and r['orders']==['hcp','team','random'] and r['groups']==[[1,'pecan','Pecan 1','T1'],[2,'pecan','Pecan 2','T2'],[3,'pecan','Pecan 3','T3']] and r['sizes']==[4,4,4] and r['pool']==0 and r['teams']==[4,4,4] and r['rows']==3 and 'Team 1' in r['sub'],json.dumps(r))
    # ---- 6. Teams = the groups, after clearing
    r=await pg.evaluate("""()=>{ const ev=GEV(), t=db.tournaments.find(x=>x.name==='Fall Bash'); view.getab='teams'; render(); document.getElementById('tmClear').click();
      const cleared=teamUnits(ev).multi.length, nums=new Set(t.field.map(f=>f.team)).size, hint=document.getElementById('gebody').textContent.includes('No teams yet');
      view.getab='groups'; render(); const warn=!!document.getElementById('ggTeams'); view.getab='teams'; render();
      document.getElementById('tmGroups').click(); const U=teamUnits(ev);
      const same=ev.groups.every(g=>new Set(g.players.map(p=>p.team)).size===1); return {cleared, nums, hint, warn, teams:U.multi.length, same, solo:U.solo.length}; }""")
    check('Clear teams puts everyone on their own (twelve numbers) and the Groups step says the teams are not set; Teams = the groups makes each group a team',
      r['cleared']==0 and r['nums']==12 and r['hint'] and r['warn'] and r['teams']==3 and r['same'] and r['solo']==0,json.dumps(r))
    # ---- 7. two flights: the teams are made inside each flight and the groups stay inside them
    r=await pg.evaluate("""()=>{ const ev=GEV(), t=db.tournaments.find(x=>x.name==='Fall Bash'); view.getab='teams'; render(); document.getElementById('tmClear').click();
      CLUB.members.find(m=>m.id==='m11').hcp='30.0'; view.getab='flights'; render(); document.getElementById('tfN').value='2'; document.getElementById('tfSet').click();
      const fl=evPlayers(ev).map(x=>[+x.p.memberId.slice(1),x.p.flight]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join(''), cards=document.querySelectorAll('[data-tmv]').length;
      view.getab='teams'; render(); document.getElementById('tmBuild').click(); document.getElementById('dSave').click();
      const U=teamUnits(ev), mixed=U.multi.filter(u=>new Set(u.members.map(m=>m.p.flight)).size>1).length, fl2=evPlayers(ev).map(x=>[+x.p.memberId.slice(1),x.p.flight]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join('');
      view.getab='groups'; render(); document.getElementById('ggBuild').click(); const sum=document.getElementById('bgSum').textContent.replace(/\\s+/g,' '); document.getElementById('dSave').click();
      return {fl, cards, teams:U.multi.map(u=>u.members.length), mixed, fl2, sum, groups:ev.groups.map(g=>[g.label,[...new Set(g.players.map(p=>p.flight))].join(),[...new Set(g.players.map(p=>p.team))].length]), pub:publicEvent(ev).flights}; }""")
    check('two flights by index in whole groups (8 and 4); every player can be moved; the teams are drawn inside each flight and keep it',
      r['fl']=='AAAAAAAABBBB' and r['cards']==12 and r['teams']==[4,4,4] and r['mixed']==0 and r['fl2']==r['fl'] and r['pub']==['A','B'],json.dumps(r)[:400])
    check('the groups stay inside the flights, one team each, labelled with the flight',
      'Flight A' in r['sum'] and 'Flight B' in r['sum'] and sorted(g[1] for g in r['groups'])==['A','A','B'] and all(g[2]==1 for g in r['groups']) and all('Flight' in g[0] for g in r['groups']) and all(g[0].startswith('Pecan') for g in r['groups']) and 'Holes 1B' not in r['sum'],json.dumps(r)[-300:])
    # ---- 8. a Golf event of its own: two-man best ball, eight players, two flights, teams, two teams a group
    r=await pg.evaluate("""()=>{ const g=golfData(); const ev={id:'solo1',slug:'solo1',name:'Saturday best ball',date:Y()+'-12-20',status:'live',game:'bestball',format:'bestball',teamSize:2,count:1,scoring:'net',defaultTee:'White',defaultCourse:'oak',allow:{},groups:[],flights:{count:0,names:[]},
        pool:[2.1,4.0,6.3,8.8,12.5,14.0,18.2,21.9].map((h,i)=>({id:'s'+i,memberId:'',name:'Guest '+i,tee:'White',set:'M',team:'',index:String(h),flight:''}))}; g.events.push(ev); view.geid=ev.id; view.getab='flights'; go('golf');
      const steps=[...document.querySelectorAll('[data-get]')].map(x=>x.textContent), rendered=!!document.getElementById('flGo');
      document.getElementById('flN').value='2'; document.getElementById('flB').value='index'; document.getElementById('flGo').click(); document.getElementById('dSave').click();
      const fl=evPlayers(ev).map(x=>x.p.flight).join('');
      view.getab='teams'; render(); document.getElementById('tmBuild').click(); const hasSize=document.getElementById('btN').tagName; document.getElementById('btM').value='random'; document.getElementById('btM').dispatchEvent(new Event('change')); document.getElementById('dSave').click();
      const U=teamUnits(ev), mixed=U.multi.filter(u=>new Set(u.members.map(m=>m.p.flight)).size>1).length;
      view.getab='groups'; render(); document.getElementById('ggBuild').click(); const sum=document.getElementById('bgSum').textContent.replace(/\\s+/g,' '); document.getElementById('dSave').click();
      return {steps, rendered, fl, hasSize, teams:U.multi.map(u=>u.members.length), keys:U.multi.map(u=>u.key), mixed, sum, groups:ev.groups.map(x=>[x.players.length,new Set(x.players.map(p=>p.team)).size,new Set(x.players.map(p=>p.flight)).size])}; }""")
    check('a Golf event of its own: the Flights step renders, two flights of four; four teams of two inside the flights; two teams a group',
      r['steps']==['1 · Field','2 · Flights','3 · Teams','4 · Groups','Leaderboard'] and r['rendered'] and r['fl']=='AAAABBBB' and r['hasSize']=='SELECT' and r['teams']==[2,2,2,2] and r['mixed']==0 and '2 teams each' in r['sum'] and r['groups']==[[4,2,1],[4,2,1]],json.dumps(r))
    # ---- 9. an individual event has no Teams step; a small group's game has neither
    r=await pg.evaluate("""()=>{ const ev=GEV(); Object.assign(ev,{game:'stroke',format:'stroke',teamSize:1}); view.getab='teams'; render(); return {steps:[...document.querySelectorAll('[data-get]')].map(x=>x.textContent), tab:view.getab}; }""")
    check('stroke play: Field · Flights · Groups, and a stale Teams tab falls back to Groups',r['steps']==['1 · Field','2 · Flights','3 · Groups','Leaderboard'] and r['tab']=='groups',json.dumps(r))
    check('no page errors',not errs,str(errs)[:400])
    await b.close()
  sys.exit(1 if bad else 0)
asyncio.run(main())
