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
    r=await pg.evaluate("""()=>{ const t=db.tournaments.find(x=>x.name==='Fall Bash'); const before=evPlayers(GEV()).map(x=>x.p.team).join(); view.fseg='teams'; go('tournament',{tid:t.id,ttab:'field'}); const rows=document.querySelectorAll('[data-team]').length, banner=!!document.getElementById('fTeams');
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
      r['tab']=='groups' and 'The 3 teams are set' in r['empty'] and '3 groups · one team each' in r['sum'] and r['size']=='4' and r['orders']==['hcp','team','random'] and r['groups']==[[1,'pecan','Pecan 1','T1'],[2,'pecan','Pecan 2','T2'],[3,'pecan','Pecan 3','T3']] and r['sizes']==[4,4,4] and r['pool']==0 and r['teams']==[4,4,4] and r['rows']==3 and 'Team 1' in r['sub'],json.dumps(r))
    # ---- 5b. hole assignments: the board, dragged with the mouse; the list's hole select; the holes a shotgun uses
    async def drag(src,dst,dy=0):
      a=await pg.locator(src).first.bounding_box(); b=await pg.locator(dst).first.bounding_box()
      await pg.mouse.move(a['x']+a['width']/2,a['y']+a['height']/2); await pg.mouse.down(); await pg.mouse.move(a['x']+a['width']/2+8,a['y']+a['height']/2+8,steps=2)
      await pg.mouse.move(b['x']+b['width']/2,b['y']+(b['height']-10 if dy else b['height']/2),steps=6); await pg.mouse.up(); await pg.wait_for_timeout(120)
    snap="""()=>{ const ev=GEV(); return {groups:ev.groups.map(g=>[g.startHole,g.label,[...new Set(g.players.map(p=>p.team))].sort().join('+'),g.players.length]).sort((a,b)=>a[0]-b[0]||a[1].localeCompare(b[1])), pool:(ev.pool||[]).length, holes:document.querySelectorAll('.ts-hole').length, open:document.querySelectorAll('.ts-hole.open').length, cards:document.querySelectorAll('.tsg').length, tray:!!document.querySelector('.ts-tray.none'), pub:publicEvent(ev).groups.map(g=>g.startHole).sort((a,b)=>a-b)}; }"""
    await pg.set_viewport_size({'width':1280,'height':2800}); await pg.evaluate("()=>{ scrollTo(0,0); document.querySelectorAll('*').forEach(e=>{ if(e.scrollTop) e.scrollTop=0; }); }")
    await pg.click('[data-ggv="sheet"]'); r=await pg.evaluate(snap)
    check('Hole assignments: eighteen holes, the three groups on 1–3, fifteen open',r['holes']==18 and r['open']==15 and r['cards']==3 and r['tray'],json.dumps(r))
    await drag('.ts-hole[data-th="1"] .tsg-h','.ts-hole[data-th="7"]'); r=await pg.evaluate(snap)
    check('a group dragged by its bar to an open hole starts there; its label follows; the published copy too',r['groups']==[[2,'Pecan 2','T2',4],[3,'Pecan 3','T3',4],[7,'Pecan 7','T1',4]] and r['pub']==[2,3,7],json.dumps(r))
    await drag('.ts-hole[data-th="7"] .tsg-h','.ts-hole[data-th="2"] .tsg-h'); r=await pg.evaluate(snap)
    check('dropped on another group, the two swap holes',r['groups']==[[2,'Pecan 2','T1',4],[3,'Pecan 3','T3',4],[7,'Pecan 7','T2',4]],json.dumps(r))
    await drag('.ts-hole[data-th="3"] .tsu','.ts-hole[data-th="2"] .tsg-h'); r=await pg.evaluate(snap)
    check('a team dragged onto another group joins it; the group it left was empty and is gone',r['groups']==[[2,'Pecan 2','T1+T3',8],[7,'Pecan 7','T2',4]] and r['cards']==2,json.dumps(r))
    await drag('.ts-hole[data-th="2"] .tsu[data-du="T3"]','.ts-hole[data-th="7"] .tsu'); r=await pg.evaluate(snap)
    check('a team dropped on a team in another group swaps the two',r['groups']==[[2,'Pecan 2','T1+T2',8],[7,'Pecan 7','T3',4]],json.dumps(r))
    await drag('.ts-hole[data-th="2"] .tsu[data-du="T2"]','.ts-hole[data-th="5"]'); r=await pg.evaluate(snap)
    check('a team dropped on an open hole starts a new group there',[g[0] for g in r['groups']]==[2,5,7] and r['groups'][1][2:]==['T2',4] and r['groups'][1][1]=='Pecan 5' and r['pool']==0,json.dumps(r))
    await drag('.ts-hole[data-th="5"] .tsg-h','.ts-hole[data-th="5"] .tsu'); r2=await pg.evaluate(snap)
    check('a group dropped back on itself changes nothing',r2['groups']==r['groups'],json.dumps(r2))
    await drag('.ts-hole[data-th="5"] .tsg-h','.ts-hole[data-th="2"] .ts-add'); r=await pg.evaluate(snap)
    check('a group dropped on an occupied hole (not on its group) doubles up there as A and B',[g[:2] for g in r['groups']]==[[2,'Pecan 2A'],[2,'Pecan 2B'],[7,'Pecan 7']],json.dumps(r))
    r=await pg.evaluate("""()=>{ document.querySelector('[data-ggv="list"]').click(); const ev=GEV(), g=ev.groups.find(x=>x.label==='Pecan 2B'), sel=document.querySelector(`[data-ggh="${g.id}"]`); sel.value='9'; sel.dispatchEvent(new Event('change'));
      const open=!!document.querySelector('#drawer.open,.drawer.open'); return {groups:ev.groups.map(x=>[x.startHole,x.label]).sort((a,b)=>a[0]-b[0]), page:view.getab, sels:document.querySelectorAll('[data-ggh]').length, drawer:drawerOpen()}; }""")
    check('the list: a group’s starting hole is a select right on its row; changing it relabels both groups and opens nothing',r['groups']==[[2,'Pecan 2'],[7,'Pecan 7'],[9,'Pecan 9']] and r['sels']==3 and not r['drawer'],json.dumps(r))
    r=await pg.evaluate("""()=>{ const ev=GEV(); document.getElementById('ggBuild').click(); const ttl=document.getElementById('dTitle')?document.getElementById('dTitle').textContent:document.querySelector('#drawer h2').textContent, lbl=[...document.querySelectorAll('#dBody .lbl')].map(x=>x.textContent), nOpt=[...document.getElementById('bgN').options].map(o=>o.textContent), oOpt=document.getElementById('bgO').selectedOptions[0].textContent;
      const h=document.getElementById('bgH'); h.value='10-18, 1-9'; h.dispatchEvent(new Event('input')); const prev=[...document.querySelectorAll('.ts-prev .mr')].map(x=>x.textContent.replace(/\\s+/g,' ').trim()); document.getElementById('dSave').click(); const back=ev.groups.map(g=>[g.startHole,g.label,[...new Set(g.players.map(p=>p.team))].join()]).sort((a,b)=>a[0]-b[0]);
      document.getElementById('ggBuild').click(); const kept=document.getElementById('bgH').value; document.getElementById('bgH').value='1-18'; document.getElementById('bgH').dispatchEvent(new Event('input')); document.getElementById('dSave').click();
      return {ttl, lbl, nOpt, oOpt, prev, back, kept, now:ev.groups.map(g=>[g.startHole,g.label,[...new Set(g.players.map(p=>p.team))].join()]).sort((a,b)=>a[0]-b[0]), holes:ev.flights.holes||''}; }""")
    check('Build groups speaks in teams: “Build groups from the teams”, Teams in each group, Team 1 on the first hole; the holes to use are a list (10-18, 1-9 → 10, 11, 12), previewed group by group and remembered',
      'from the teams' in r['ttl'] and 'Teams in each group' in r['lbl'] and 'Who starts where' in r['lbl'] and 'Shotgun holes to use' in r['lbl'] and r['nOpt'][0].startswith('One team') and 'Team 1 on the first hole' in r['oOpt']
      and r['prev'][0].startswith('Hole 10') and 'Team 1' in r['prev'][0] and r['back']==[[10,'Pecan 10','T1'],[11,'Pecan 11','T2'],[12,'Pecan 12','T3']] and r['kept']=='10-18, 1-9' and r['now']==[[1,'Pecan 1','T1'],[2,'Pecan 2','T2'],[3,'Pecan 3','T3']] and r['holes']=='',json.dumps(r))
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
    # ---- 8b. Reset setup on a Golf event of its own: groups, teams and flights go, the players stay; Undo puts them back
    r=await pg.evaluate("""()=>{ const ev=GEV(); view.getab='field'; render(); const btn=!!document.getElementById('gfReset'), codes=ev.groups.map(g=>g.code).join();
      document.getElementById('gfReset').click(); const txt=document.getElementById('rsBody').textContent.replace(/\\s+/g,' '), ticks=['rsG','rsT','rsF'].map(id=>document.getElementById(id).checked), scoreRow=!!document.getElementById('rsS');
      document.getElementById('dSave').click(); return {btn, codes, txt, ticks, scoreRow, groups:ev.groups.length, pool:ev.pool.length, teams:teamUnits(ev).multi.length, flights:ev.flights.count, fl:evPlayers(ev).map(x=>x.p.flight).join(''), tab:view.getab, again:!!document.getElementById('gfReset')}; }""")
    await pg.wait_for_timeout(80)
    r2=await pg.evaluate("""()=>{ const ev=GEV(), toast=document.getElementById('toast').textContent, u=document.querySelector('#toast button'); if(u) u.click();
      return {toast, undo:!!u, groups:ev.groups.length, codes:ev.groups.map(g=>g.code).join(), teams:teamUnits(ev).multi.length, flights:ev.flights.count, fl:evPlayers(ev).map(x=>x.p.flight).join(''), pool:ev.pool.length}; }""")
    check('a Golf event: Reset setup lists 2 groups, 4 teams and 2 flights, all ticked, and clears them — the eight players stay, in no group, on no team, in no flight',
      r['btn'] and '8 players in the field stay' in r['txt'] and 'Groups — 2' in r['txt'] and 'Teams — 4' in r['txt'] and 'Flights — 2' in r['txt'] and r['ticks']==[True,True,True] and not r['scoreRow']
      and r['groups']==0 and r['pool']==8 and r['teams']==0 and r['flights']==0 and r['fl']=='' and r['tab']=='field' and r['again'],json.dumps(r)[:500])
    check('Undo puts the groups (same IDs), the teams and the flights back',r2['undo'] and 'Setup reset' in r2['toast'] and r2['groups']==2 and r2['codes']==r['codes'] and r2['teams']==4 and r2['flights']==2 and r2['fl']=='AAAABBBB' and r2['pool']==0,json.dumps(r2))
    # ---- 8c. Reset setup on a tournament's Field tab: every round; sponsors' teams and sign-up teams stay; scores only when ticked
    r=await pg.evaluate("""()=>{ const t=db.tournaments.find(x=>x.name==='Fall Bash'), ev=roundEvent(t.rounds[0]);
      ['m20','m21','m22','m23'].forEach((id,i)=>{ CLUB.members.push({id,first:'Q'+i,last:'Extra',hcp:'12.0',status:'Active'}); db.memberships.push({id,status:'Active',joined:'',notes:''}); });
      t.sponsors.push({id:'sp1',company:'Acme',tier:'',amount:0}); t.field.push({id:uid(),memberId:'m20',team:50,sponsorId:'sp1',paid:true},{id:uid(),memberId:'',team:50,tbd:true,name:'TBD',sponsorId:'sp1',paid:true});
      t.field.push({id:uid(),memberId:'m21',team:51,reg:{id:'e1'}},{id:uid(),memberId:'m22',team:51,reg:{id:'e1'}}); persist();
      view.fseg='teams'; go('tournament',{tid:t.id,ttab:'field'}); const pid=ev.groups[0].players[0].id; (golfData().localScores[ev.id]=golfData().localScores[ev.id]||{})[pid]={1:4,2:5}; render();
      const before={groups:ev.groups.length, codes:ev.groups.map(g=>g.code).join(), flights:t.flights.count, of:JSON.stringify(t.flights.of), teams:JSON.stringify(t.field.map(f=>f.team))};
      document.getElementById('fReset').click(); const txt=document.getElementById('rsBody').textContent.replace(/\\s+/g,' '), ticks=['rsG','rsT','rsF','rsS'].map(id=>document.getElementById(id).checked);
      document.getElementById('dSave').click(); const nums=t.field.map(f=>f.team), own=nums.filter(n=>n<50);
      return {before, txt, ticks, built:t.teamsBuilt, groups:ev.groups.length, pool:ev.pool.length, hasF:!!t.flights, evF:ev.flights.count, fl:evPlayers(ev).map(x=>x.p.flight).join(''), own:own.length, distinct:new Set(own).size, sponsor:nums.filter(n=>n===50).length, signup:nums.filter(n=>n===51).length,
        evTeams:new Set(evPlayers(ev).map(x=>x.p.team)).size, scores:Object.keys((golfData().localScores[ev.id]||{})[pid]||{}).length, rows:document.querySelectorAll('[data-team]').length, banner:!!document.getElementById('fTeams'), pid}; }""")
    await pg.wait_for_timeout(80)
    check('a tournament: the drawer counts 3 groups, 3 teams (2 stay: the sponsor’s and the pair that signed up together), 2 flights and 2 scores; scores are not ticked',
      'Groups — 3' in r['txt'] and 'Teams — 3' in r['txt'] and '2 teams stay' in r['txt'] and 'Flights — 2' in r['txt'] and 'Scores — 2 holes entered' in r['txt'] and r['ticks']==[True,True,True,False],json.dumps(r)[:600])
    check('reset: no groups (everyone in the pool), no flights, the twelve back on their own numbers, the sponsor’s team and the sign-up pair untouched, the scores kept, the Field tab offers Build teams again',
      r['groups']==0 and r['pool']==15 and not r['hasF'] and r['evF']==0 and r['fl']=='' and r['own']==12 and r['distinct']==12 and r['sponsor']==2 and r['signup']==2 and r['evTeams']==14 and r['scores']==2 and r['rows']==14 and r['banner'] and not r['built'],json.dumps(r)[-500:])
    r2=await pg.evaluate("""()=>{ const t=db.tournaments.find(x=>x.name==='Fall Bash'), ev=roundEvent(t.rounds[0]); const u=document.querySelector('#toast button'); if(u) u.click();
      return {undo:!!u, groups:ev.groups.length, codes:ev.groups.map(g=>g.code).join(), flights:t.flights&&t.flights.count, of:JSON.stringify(t.flights&&t.flights.of), teams:JSON.stringify(t.field.map(f=>f.team)), evF:ev.flights.count, built:t.teamsBuilt}; }""")
    check('Undo puts the tournament back as it was: groups and their IDs, flights and who is in them, the teams',
      r2['undo'] and r2['groups']==3 and r2['codes']==r['before']['codes'] and r2['flights']==2 and r2['of']==r['before']['of'] and r2['teams']==r['before']['teams'] and r2['evF']==2 and r2['built'],json.dumps(r2)[:400])
    r3=await pg.evaluate("""async()=>{ const t=db.tournaments.find(x=>x.name==='Fall Bash'), ev=roundEvent(t.rounds[0]); render(); document.getElementById('fReset').click(); document.getElementById('rsS').checked=true; document.getElementById('dSave').click();
      await new Promise(r=>setTimeout(r,60)); return {scores:Object.keys(golfData().localScores[ev.id]||{}).length, groups:ev.groups.length, undo:!!document.querySelector('#toast button'), toast:document.getElementById('toast').textContent, btn:!!document.getElementById('fReset')}; }""")
    check('with Scores ticked they are deleted too and there is no Undo; the button stays (the field itself can still be cleared)',r3['scores']==0 and r3['groups']==0 and not r3['undo'] and 'scores' in r3['toast'] and r3['btn'],json.dumps(r3))
    # ---- 8d. the flight's start: a shotgun has a time and nothing else; tee times have first / gap / hole; the time prints on the card
    r=await pg.evaluate("""()=>{ const t=db.tournaments.find(x=>x.name==='Fall Bash'), ev=roundEvent(t.rounds[0]); view.geid=ev.id; view.getab='flights'; go('golf'); const sel=document.getElementById('tfN').value; document.getElementById('tfSet').click();
      const head=()=>[...document.querySelectorAll('#gebody .tr.th span')].map(x=>x.textContent).filter(Boolean), q=s=>document.querySelector(s);
      const h1=head(), at=q('[data-tfp="A|at"]'), dis=at&&at.disabled, gap1=!!q('[data-tfp="A|gap"]'), hole1=!!q('[data-tfp="A|hole"]'), first1=!!q('[data-tfp="A|first"]');
      at.value='08:30'; at.dispatchEvent(new Event('change')); const stored=t.flights.plan.A.at, evAt=ev.flights.plan.A.at, kept=q('[data-tfp="A|at"]').value;
      const st=q('[data-tfp="A|start"]'); st.value='tee'; st.dispatchEvent(new Event('change')); const h2=head(), tee={first:!!q('[data-tfp="A|first"]'),gap:!!q('[data-tfp="A|gap"]'),hole:!!q('[data-tfp="A|hole"]'),at:!!q('[data-tfp="A|at"]'),dis:q('[data-tfp="A|first"]').disabled};
      const st2=q('[data-tfp="A|start"]'); st2.value='shotgun'; st2.dispatchEvent(new Event('change'));
      view.getab='groups'; render(); document.getElementById('ggBuild').click(); document.getElementById('dSave').click(); view.ggv='sheet'; render();
      const card=printCardHTML(ev,publicEvent(ev),ev.groups[0]), boardHead=(document.querySelector('#gebody .cardhead .muted')||{}).textContent||'';
      return {sel, h1, dis, gap1, hole1, first1, stored, evAt, kept, h2, tee, sub:(card.match(/<div class="grp"><span>([^<]*)</)||[])[1], boardHead, groups:ev.groups.length, times:ev.groups.filter(g=>g.teeTime).length}; }""")
    check('after a reset the Flights step is back on One flight; a shotgun row is Course · Start · Shotgun time — the time can be set, there is no gap and no hole',
      r['sel']=='1' and 'Shotgun time' in r['h1'] and 'Gap (min)' not in r['h1'] and 'Off hole' not in r['h1'] and r['dis'] is False and not r['gap1'] and not r['hole1'] and not r['first1'] and r['stored']=='08:30' and r['evAt']=='08:30' and r['kept']=='08:30',json.dumps(r)[:500])
    check('tee times bring First tee time, Gap and Off hole (enabled); the shotgun’s time is on the scorecard and the hole-assignments card, and its groups carry no tee time',
      'First tee time' in r['h2'] and 'Gap (min)' in r['h2'] and 'Off hole' in r['h2'] and r['tee']=={'first':True,'gap':True,'hole':True,'at':False,'dis':False} and r['sub']=='Shotgun · 8:30 AM' and 'shotgun at 8:30 AM' in r['boardHead'] and r['groups']>0 and r['times']==0,json.dumps(r)[-400:])
    # ---- 8e. the tournament's Field tab is the field: a searchable list of players; the team grid is the Teams view
    r=await pg.evaluate("""()=>{ const t=db.tournaments.find(x=>x.name==='Fall Bash'); delete view.fseg; go('tournament',{tid:t.id,ttab:'field'});
      const rows=()=>[...document.querySelectorAll('[data-fpl]')], head=()=>document.querySelector('#fRows .tr.th').textContent.replace(/\\s+/g,' '), q=document.getElementById('fQ');
      const all=rows().length, h0=head(), names=rows().slice(0,3).map(x=>x.querySelector('b').textContent.trim()), grid=document.querySelectorAll('[data-team]').length, seg=[...document.querySelectorAll('[data-fseg]')].map(b=>b.textContent+(b.classList.contains('on')?'*':''));
      const type=v=>{ q.focus(); q.value=v; q.dispatchEvent(new Event('input')); return rows().length; };
      const one=type('p03'), h1=head(), focus=document.activeElement===document.getElementById('fQ'), oneName=rows()[0].querySelector('b').textContent.trim();
      const team=type('team 50'), teamTxt=rows().map(x=>x.textContent.replace(/\\s+/g,' ').trim()), spon=type('acme'), none=type('zzz'), empty=(document.querySelector('#fRows .empty')||{}).textContent||'';
      type('q1'); rows()[0].click(); const ttl=document.getElementById('dTitle').textContent, open=drawerOpen(); closeDrawer();
      render(); const kept=document.getElementById('fQ').value;
      document.querySelector('[data-fseg="teams"]').click(); const tg=document.querySelectorAll('[data-team]').length, hid=document.getElementById('fQ').hidden, add=document.getElementById('fAdd').textContent.trim();
      document.querySelector('[data-fseg="players"]').click(); const add2=document.getElementById('fAdd').textContent.trim(); view.geid='solo1'; go('golf');
      return {all, h0, names, grid, seg, one, h1, focus, oneName, team, teamTxt, spon, none, empty, ttl, open, kept, tg, hid, add, add2}; }""")
    check('the Field tab lists the players A–Z (16 with the sponsor’s TBD seat last), not the team grid; Players | Teams switches',
      r['all']==16 and 'Player · 16' in r['h0'] and r['names']==['Q0 Extra','Q1 Extra','Q2 Extra'] and r['grid']==0 and r['seg']==['Players*','Teams'] and r['tg']==14 and r['hid'] and r['add']=='Add team' and r['add2']=='Add players',json.dumps(r)[:600])
    check('search repaints only the rows (the box keeps the cursor): a name, “team 50” (the sponsor’s player and the TBD seat), the sponsor’s name, an empty result; a row opens its editor; the search survives a render',
      r['one']==1 and '1 of 16' in r['h1'] and r['focus'] and r['oneName'].startswith('P03') and r['team']==2 and any('TBD' in x and 'Acme' in x for x in r['teamTxt']) and r['spon']==2 and r['none']==0 and 'Nobody matches' in r['empty'] and r['open'] and r['ttl']=='Team 51' and r['kept']=='q1',json.dumps(r)[-700:])
    # ---- 8f. the roster import never puts a family member in for the player named: the wife carries his GHIN, the son his father's e-mail
    r=await pg.evaluate("""()=>{ const t=db.tournaments.find(x=>x.name==='Fall Bash');
      const add=(id,first,last,x)=>{ CLUB.members.push(Object.assign({id,first,last,status:'Active',hcp:''},x)); db.memberships.push({id,status:'Active',joined:'',notes:''}); };
      add('h1','Hayes','Harris',{ghin:'1111111',email:'hayes@x.test',hcp:'10.8'}); add('h2','Seth','Harris',{ghin:'1111111',email:'seth@x.test',hcp:'10.8'});
      add('w1','Brody','Witt',{ghin:'2222222',email:'witt@x.test'}); add('w2','Schyler','Witt',{ghin:'',email:''});
      add('n1','Robert','Nickel',{ghin:'3333333'}); add('n2','Ann','Maiden',{ghin:'4444444'}); add('n3','Carol','Solo',{email:'solo@x.test'});
      const M=p=>{ const r=matchPerson(Object.assign({first:'',last:'',ghin:'',email:'',memberNo:'',ggId:''},p),new Set(),true); return r?r.m.id+':'+r.how:null; };
      const m={seth:M({first:'Seth',last:'Harris',ghin:'1111111'}), schyler:M({first:'Schyler',last:'Witt',email:'witt@x.test',ghin:'2222222'}), typo:M({first:'Schuyler',last:'Witt',email:'witt@x.test'}),
        bob:M({first:'Bob',last:'Nickel',ghin:'3333333'}), married:M({first:'Ann',last:'Newname',ghin:'4444444'}), husband:M({first:'Dave',last:'Solo',email:'solo@x.test'}), fit:[firstNamesFit('Bob','Robert'),firstNamesFit('Tom','Thomas'),firstNamesFit('Seth','Hayes'),firstNamesFit('Brody','Schyler'),firstNamesFit('Shannon','Schyler')]};
      const before=t.field.length; previewField(t,{people:[{first:'Seth',last:'Harris',ghin:'1111111',email:'',hcp:'10.8',team:'61',answers:{}},{first:'Schyler',last:'Witt',ghin:'2222222',email:'witt@x.test',hcp:'3.7',team:'61',answers:{}}],questions:[],fileDate:'2026-12-09'},'roster.xlsx');
      const rem=document.getElementById('fiRem'); if(rem) rem.checked=false; document.getElementById('dSave').click();
      const in61=t.field.filter(f=>f.team===61).map(f=>f.memberId).sort(), sch=personById('w2'), brody=personById('w1');
      return {m, in61, added:t.field.length-before, schGhin:sch.ghin, schHcp:sch.hcp, brodyHcp:brody.hcp||'', hayesIn:t.field.some(f=>f.memberId==='h1'||f.memberId==='w1')}; }""")
    check('an identifier decides only when the name agrees: Seth (not Hayes, who carries his GHIN), Schyler (not Brody, who has the e-mail and the GHIN); a name nobody has, on an e-mail that is someone else’s, matches nobody (it is listed as new)',
      r['m']['seth']=='h2:ghin' and r['m']['schyler']=='w2:name' and r['m']['typo'] is None and r['m']['husband'] is None,json.dumps(r['m']))
    check('an identifier alone still matches a nickname (Bob = Robert) and a changed surname; Tom = Thomas, Seth ≠ Hayes, Brody ≠ Schyler, Shannon ≠ Schyler',r['m']['bob']=='n1:ghin' and r['m']['married']=='n2:ghin' and r['m']['fit']==[True,True,False,False,False],json.dumps(r['m']))
    check('the import puts Seth and Schyler in the field, updates Schyler’s index (not Brody’s) and does not copy a GHIN that Brody already carries',
      r['in61']==['h2','w2'] and r['added']==2 and r['schHcp']=='3.7' and r['brodyHcp']=='' and r['schGhin']=='' and not r['hayesIn'],json.dumps(r)[-300:])
    # ---- 8g. Reset setup → Players: the whole field goes (groups, teams, flights with it); a sponsor's seats go back to TBD; Undo
    r=await pg.evaluate("""async()=>{ const t=db.tournaments.find(x=>x.name==='Fall Bash'), ev=roundEvent(t.rounds[0]); t.tiers.push({id:'tz',name:'Title',amt:1,spots:2}); t.sponsors.find(x=>x.id==='sp1').tier='Title'; go('tournament',{tid:t.id,ttab:'field'}); const n0=t.field.length, g0=ev.groups.length, p0=evPlayers(ev).length;
      document.getElementById('fReset').click(); const box=document.getElementById('rsP'), was=box.checked, lbl=box.parentElement.textContent.replace(/\\s+/g,' '); box.click();
      const locked=['rsG','rsT','rsF'].map(id=>{ const c=document.getElementById(id); return c.checked&&c.disabled; }); document.getElementById('dSave').click(); await new Promise(r=>setTimeout(r,60));
      const out={n0,g0,p0,was,lbl:lbl.slice(0,60),locked, field:t.field.length, tbd:t.field.filter(f=>f.tbd).length, evPlayers:evPlayers(ev).length, groups:ev.groups.length, hasF:!!t.flights, toast:document.getElementById('toast').textContent, empty:/No field yet/.test(document.getElementById('main').textContent), members:!!personById('m0')};
      const u=document.querySelector('#toast button'); out.undo=!!u; if(u) u.click(); out.back=[t.field.length,ev.groups.length,evPlayers(ev).length]; return out; }""")
    check('Players is off until ticked; ticked, it takes groups, teams and flights with it and empties the field — the sponsor’s seats stay as TBD, the people stay in Members',
      not r['was'] and 'Players — remove all' in r['lbl'] and r['locked']==[True,True,True] and r['field']==2 and r['tbd']==2 and r['evPlayers']==0 and r['groups']==0 and not r['hasF'] and 'Field cleared' in r['toast'] and r['members'],json.dumps(r))
    check('Undo brings the whole field back, with its groups',r['undo'] and r['back']==[r['n0'],r['g0'],r['p0']],json.dumps(r))
    r=await pg.evaluate("""async()=>{ view.geid='solo1'; view.getab='field'; go('golf'); const ev=GEV(); (golfData().localScores[ev.id]=golfData().localScores[ev.id]||{})[evPlayers(ev)[0].p.id]={1:4}; render();
      document.getElementById('gfReset').click(); document.getElementById('rsP').click(); document.getElementById('dSave').click(); await new Promise(r=>setTimeout(r,60));
      return {players:evPlayers(ev).length, groups:ev.groups.length, scores:Object.keys(golfData().localScores[ev.id]||{}).length, undo:!!document.querySelector('#toast button'), btn:!!document.getElementById('gfReset'), empty:/No players yet/.test(document.getElementById('gebody').textContent)}; }""")
    check('a Golf event: Players empties it, scores and all (no Undo once scores are deleted), and the button goes with the last player',r['players']==0 and r['groups']==0 and r['scores']==0 and not r['undo'] and not r['btn'] and r['empty'],json.dumps(r))
    # ---- 8h. six-person teams: Tournament details and New tournament offer 5 and 6, a split round takes 6, the teams and the groups are sixes
    r=await pg.evaluate("""()=>{ const t=newTournament({season:Y(),name:'Six Pack',days:1,startDate:Y()+'-12-19',venue:'',teamSize:6}); t.course='pecan'; db.tournaments.push(t);
      for(let i=0;i<12;i++){ const id='x'+i; CLUB.members.push({id,first:'S'+String(i).padStart(2,'0'),last:'Sixer',hcp:String(2+i*1.5),status:'Active'}); db.memberships.push({id,status:'Active',joined:'',notes:''}); t.field.push({id:uid(),memberId:id,team:i+1,paid:true,skins:false,answers:{}}); }
      t.rounds=defaultRounds(t); Object.assign(t.rounds[0],{game:'split',format:'split',front:'scramble',back:'shamble',count:2,teamSize:6,scoring:'net'}); persist();
      go('tournament',{tid:t.id,ttab:'field'}); editTournament(t); const det=[...document.getElementById('eTeam').options].map(o=>+o.value), cur=document.getElementById('eTeam').value; closeDrawer();
      const eng=engineFrom(catalogById('split'),6,2).teamSize, yb=engineFrom(catalogById('yellowball'),6,1).teamSize;
      view.ttab='rounds'; render(); document.querySelector('[data-rgo]').click(); document.getElementById('tfSet').click(); const ev=GEV();
      view.getab='teams'; render(); document.getElementById('tmBuild').click(); const sum=document.getElementById('btSum').textContent; document.getElementById('dSave').click();
      view.getab='groups'; render(); document.getElementById('ggBuild').click(); const per=[...document.getElementById('bgN').options].map(o=>o.textContent); document.getElementById('dSave').click();
      const U=teamUnits(ev); view.geid='solo1'; go('golf');
      return {det, cur, eng, yb, sum, per, teams:U.multi.map(u=>u.members.length), solo:U.solo.length, groups:ev.groups.map(g=>[g.players.length,new Set(g.players.map(p=>p.team)).size]), size:teamSizeOf(ev)}; }""")
    check('six-person teams: the details offer 1–6, a scramble / shamble round keeps 6, Build teams makes two teams of six and Build groups puts one team — 6 players — in each group',
      r['det']==[1,2,3,4,5,6] and r['cur']=='6' and r['eng']==6 and r['yb']==6 and '2 teams of 6' in r['sum'] and r['per']==['One team — 6 players'] and r['teams']==[6,6] and r['solo']==0 and r['groups']==[[6,1],[6,1]] and r['size']==6,json.dumps(r))
    # ---- 8i. drag a player from one team to another: the drawer asks who takes their place
    async def drag(src,dst,dy=0):
      a=await pg.locator(src).first.bounding_box()
      await pg.mouse.move(a['x']+a['width']/2,a['y']+a['height']/2); await pg.mouse.down(); await pg.mouse.move(a['x']+a['width']/2+8,a['y']+a['height']/2+8,steps=2)
      c=await pg.locator(dst).first.bounding_box()   # the drop strip only shows once a drag has started
      await pg.mouse.move(c['x']+c['width']/2,c['y']+c['height']/2+dy,steps=6); hot=await pg.evaluate("()=>({drop:[...document.querySelectorAll('.dropto')].map(x=>x.dataset.tm||(x.dataset.tmtray?'tray':'?')),ghost:(document.querySelector('.gdrag')||{}).textContent||'',dragging:document.body.classList.contains('dragging')})")
      await pg.mouse.up(); await pg.wait_for_timeout(120); return hot
    six="const t=db.tournaments.find(x=>x.name==='Six Pack'), ev=roundEvent(tournamentRounds(t)[0]); const nm=p=>p.name.split(' ')[0]; const teams=()=>{ const o={}; t.field.forEach(f=>{ (o[f.team]=o[f.team]||[]).push(f.memberId); }); Object.values(o).forEach(a=>a.sort()); return o; }; const grp=()=>ev.groups.map(g=>g.players.map(p=>p.memberId).sort().join(','));"
    r=await pg.evaluate("()=>{ "+six+" view.tmv='cards'; view.geid=ev.id; view.getab='teams'; go('golf'); const U=teamUnits(ev); window.__T0=JSON.stringify(teams()); window.__G0=JSON.stringify(grp()); return {cards:document.querySelectorAll('[data-tm]').length, rows:document.querySelectorAll('[data-tp]').length, hint:!!document.querySelector('.tm-hint'), tray:getComputedStyle(document.querySelector('[data-tmtray]')).display, a:U.multi[0].members[0].p.id, am:U.multi[0].members[0].p.memberId, b:U.multi[1].members[2].p.id, bm:U.multi[1].members[2].p.memberId, k:[U.multi[0].key,U.multi[1].key]}; }")
    A,B,AM,BM=r['a'],r['b'],r['am'],r['bm']
    check('the Teams step: every player row can be dragged, a line says so, and the Not-on-a-team strip is hidden until a drag starts',r['cards']==2 and r['rows']==12 and r['hint'] and r['tray']=='none' and r['k']==['T1','T2'],json.dumps(r))
    hot=await drag(f'[data-tp="{A}"]','[data-tm="T2"] .cardhead')
    r=await pg.evaluate("()=>{ const d=document.getElementById('drawer'), b=document.getElementById('dBody'); return {open:d.classList.contains('show'), title:document.getElementById('dTitle').textContent, save:document.getElementById('dSave').textContent, q:b.querySelector('.lbl').textContent, radios:b.querySelectorAll('input[name=tmR]').length, picked:b.querySelector('input[name=tmR]:checked').value, after:b.querySelector('#tmAfter').textContent.replace(/\\s+/g,' ')}; }")
    check('dragging a player onto another team lights that team up and opens "Move to Team 2", asking who takes their place on Team 1 — Nobody by default, with the teams as they would be',
      hot['drop']==['T2'] and hot['dragging'] and 'Sixer' in hot['ghost'] and r['open'] and r['title']=='Move to Team 2' and r['save']=='Move' and r['q']=='Who takes their place on Team 1?' and r['radios']==7 and r['picked']=='' and '5 of 6' in r['after'] and '7 of 6' in r['after'],json.dumps([hot,r]))
    r=await pg.evaluate("()=>{ "+six+" const b=document.getElementById('dBody'); const c=b.querySelector('input[name=tmR][value=\""+B+"\"]'); c.checked=true; c.onchange(); const after=b.querySelector('#tmAfter').textContent.replace(/\\s+/g,' '); document.getElementById('dSave').click(); return new Promise(res=>setTimeout(()=>{ const T=teams(); res({after, t1:T[1].includes('"+BM+"')&&!T[1].includes('"+AM+"'), t2:T[2].includes('"+AM+"')&&!T[2].includes('"+BM+"'), sizes:[T[1].length,T[2].length], evTeams:evPlayers(ev).filter(x=>['"+AM+"','"+BM+"'].includes(x.p.memberId)).map(x=>x.p.memberId+':'+x.p.team).sort(), groups:ev.groups.map(g=>[g.players.length,new Set(g.players.map(p=>p.team)).size]), toast:document.getElementById('toast').textContent, undo:!!document.querySelector('#toast button,#toast a,#toast [data-undo]'), open:document.getElementById('drawer').classList.contains('show')}); },80)); }")
    check('picking a Team 2 player makes it a swap: both teams stay six, the field and the round carry it, and each player takes the other’s seat in the groups',
      '6 players' in r['after'] and 'of 6' not in r['after'] and r['t1'] and r['t2'] and r['sizes']==[6,6] and r['evTeams']==sorted([AM+':T2',BM+':T1']) and r['groups']==[[6,1],[6,1]] and 'Team 2' in r['toast'] and 'Team 1' in r['toast'] and 'group seats moved' in r['toast'] and not r['open'],json.dumps(r))
    r=await pg.evaluate("()=>{ "+six+" const u=document.querySelector('#toast button'); u.click(); return {same:JSON.stringify(teams())===window.__T0, grp:JSON.stringify(grp())===window.__G0, ev:[...new Set(ev.groups[0].players.map(p=>p.team))].length}; }")
    check('Undo puts the teams and the group seats back',r['same'] and r['grp'] and r['ev']==1,json.dumps(r))
    hot=await drag(f'[data-tp="{A}"]',f'[data-tp="{B}"]')
    r=await pg.evaluate("()=>{ const b=document.getElementById('dBody'); const v=b.querySelector('input[name=tmR]:checked').value; closeDrawer(); return {picked:v}; }")
    check('dropped on a particular player, that player is the one suggested for the swap; Cancel changes nothing',r['picked']==B and hot['drop']==['T2'],json.dumps([hot,r]))
    hot=await drag(f'[data-tp="{A}"]','[data-tm="T2"] .cardhead')
    r=await pg.evaluate("()=>{ "+six+" document.getElementById('dSave').click(); return new Promise(res=>setTimeout(()=>{ const T=teams(); res({sizes:[T[1].length,T[2].length], groups:ev.groups.map(g=>g.players.length), banner:[...document.querySelectorAll('.banner')].map(x=>x.textContent).join(' | '), tray:!!document.querySelector('[data-tmtray]')}); },80)); }")
    check('Nobody: the player moves, Team 1 plays five and Team 2 seven (the page says so), and the seat goes with them',r['sizes']==[5,7] and r['groups']==[5,7] and 'not 6 players' in r['banner'],json.dumps(r))
    hot=await drag(f'[data-tp="{A}"]','[data-tmtray]')
    r=await pg.evaluate("()=>{ "+six+" const title=document.getElementById('dTitle').textContent, radios=document.getElementById('dBody').querySelectorAll('input[name=tmR]').length; document.getElementById('dSave').click(); return new Promise(res=>setTimeout(()=>{ const U=teamUnits(ev); res({title, radios, solo:U.solo.map(u=>u.members[0].p.memberId), sizes:U.multi.map(u=>u.members.length), row:!!document.querySelector('[data-solo]')}); },80)); }")
    check('dropped on the Not-on-a-team strip (it appears while dragging) the player comes off the team',hot['drop']==['tray'] and r['title']=='Take off Team 2' and r['solo']==[AM] and r['sizes']==[5,6] and r['row'],json.dumps([hot,r]))
    hot=await drag(f'[data-solo="{A}"]','[data-tm="T1"] .cardhead')
    r=await pg.evaluate("()=>{ "+six+" return {open:document.getElementById('drawer').classList.contains('show'), same:JSON.stringify(teams())===window.__T0, toast:document.getElementById('toast').textContent}; }")
    check('a player on their own dragged onto a team joins it with no question asked',hot['drop']==['T1'] and not r['open'] and r['same'] and 'Team 1' in r['toast'],json.dumps([hot,r]))
    await pg.locator(f'[data-tp="{A}"]').first.click(); await pg.wait_for_timeout(80)
    r=await pg.evaluate("()=>{ const t=document.getElementById('dTitle').textContent, o=document.getElementById('drawer').classList.contains('show'); closeDrawer(); return {t,o}; }")
    check('a plain tap on a player still opens the team',r['o'] and r['t']=='Team 1',json.dumps(r))
    # a Golf event of its own: someone from a third team takes the place; a team left with one is nobody's team
    r=await pg.evaluate("""()=>{ const g=golfData(), P=(i,k)=>({id:'d'+i,memberId:'',name:'Duo '+i,tee:'White',set:'M',team:k,index:String(3+i*2),flight:''});
      const ev={id:'duo1',slug:'duo1',name:'Duo day',date:Y()+'-12-21',status:'live',game:'bestball',format:'bestball',teamSize:2,count:1,scoring:'net',defaultTee:'White',defaultCourse:'oak',allow:{},flights:{count:0,names:[]},
        groups:[{id:'ga',code:'AAAA',label:'',course:'oak',startHole:1,teeTime:'',players:[P(0,'D1'),P(1,'D1'),P(2,'D2'),P(3,'D2')]},{id:'gb',code:'BBBB',label:'',course:'oak',startHole:2,teeTime:'',players:[P(4,'D3'),P(5,'D3')]}],pool:[P(6,'')]};
      g.events.push(ev); view.geid='duo1'; view.getab='teams'; go('golf'); teamMove(ev,'d0','D2','');
      const b=document.getElementById('dBody'), sel=b.querySelector('#tmRSel'), opts=[...sel.options].map(o=>o.value).filter(Boolean); sel.value='d4'; sel.onchange(); const star=b.querySelector('input[name=tmR]:checked').value, after=b.querySelector('#tmAfter').textContent.replace(/\\s+/g,' ');
      document.getElementById('dSave').click(); return new Promise(res=>setTimeout(()=>{ const tm=Object.fromEntries(evPlayers(ev).map(x=>[x.p.id,x.p.team])); res({opts, star, after, tm, groups:ev.groups.map(g=>g.players.map(p=>p.id).join('')), pool:ev.pool.map(p=>p.id)}); },80)); }""")
    check('on a Golf event of its own: the picker offers the players not on a team and those on other teams; a player from a third team takes the place, and the teammate left alone is on nobody’s team',
      r['opts']==['d6','d4','d5'] and r['star']=='*' and 'Team 3' in r['after'] and r['tm']=={'d0':'D2','d1':'D1','d2':'D2','d3':'D2','d4':'D1','d5':'','d6':''},json.dumps(r))
    # ---- 8j. the Teams step shows the full Handicap Index, whatever the partner differential rule does to the playing index
    r=await pg.evaluate("""()=>{ const t=db.tournaments.find(x=>x.name==='Six Pack'), ev=roundEvent(tournamentRounds(t)[0]); t.hcpDiff=8; view.geid=ev.id; view.getab='teams'; go('golf');
      const U=teamUnits(ev), hi=U.multi[0].members.slice().sort((a,b)=>playerIndex(b.p)-playerIndex(a.p))[0], h=hcpOf(ev,hi.p,hi.grp), row=document.querySelector(`[data-tp="${hi.p.id}"]`).textContent.replace(/\\s+/g,' ');
      const raw=U.multi[0].members.reduce((n,x)=>n+playerIndex(x.p),0), head=document.querySelector('[data-tm="T1"] .cardhead').textContent.replace(/\\s+/g,' ');
      document.getElementById('tmBuild').click(); const prev=document.getElementById('btPrev').textContent.replace(/\\s+/g,' '); closeDrawer();
      editEventTeam(ev,U.multi[0]); const ed=document.getElementById('etRows').textContent.replace(/\\s+/g,' '); closeDrawer();
      view.getab='field'; render(); const fld=document.querySelector(`[data-fp="${hi.p.id}"]`).textContent.replace(/\\s+/g,' '); t.hcpDiff=0; persist(); view.geid='solo1'; go('golf');
      return {capped:h.capped, adj:idxTxt(h.idx), full:idxTxt(h.raw), row, head, sum:(Math.round(raw*10)/10).toFixed(1), prev:prev.includes(idxTxt(h.raw)), ed:ed.includes(idxTxt(h.raw)), fld}; }""")
    check('with the partner cap on, a capped player’s team card, the team total, the Build teams preview and the team editor all show the full index; the Field step still shows what they play off',
      r['capped'] and r['adj']!=r['full'] and r['full'] in r['row'] and r['adj'] not in r['row'] and ('combined '+r['sum']) in r['head'] and r['prev'] and r['ed'] and r['adj'] in r['fld'],json.dumps(r))
    # ---- 8k. the team list (one line per team) and Swap players: tap two players and they trade places
    r=await pg.evaluate("()=>{ "+six+""" delete view.tmv; view.geid=ev.id; view.getab='teams'; go('golf'); window.__T0=JSON.stringify(teams()); window.__G0=JSON.stringify(grp()); const U=teamUnits(ev);
      const rows=[...document.querySelectorAll('.tml-r[data-tm]')], first=rows[0], names=[...first.querySelectorAll('.tml-p .trunc')].map(x=>x.textContent), ix=[...first.querySelectorAll('.tml-p small')].map(x=>parseFloat(x.textContent));
      return {seg:[...document.querySelectorAll('[data-tview]')].map(b=>b.textContent+(b.classList.contains('on')?'*':'')), rows:rows.length, n:first.querySelector('.tml-n').textContent, cells:first.querySelectorAll('.tml-p').length, sorted:ix.every((v,i)=>!i||v>=ix[i-1]), comb:first.querySelector('.tml-c b').textContent, cards:document.querySelectorAll('.tmc').length, swapBtn:document.getElementById('tmSwap').textContent,
        a:U.multi[0].members[0].p.id, am:U.multi[0].members[0].p.memberId, b:U.multi[1].members[3].p.id, bm:U.multi[1].members[3].p.memberId, c:U.multi[0].members[2].p.id}; }""")
    A,B,C,AM,BM=r['a'],r['b'],r['c'],r['am'],r['bm']
    check('the Teams step opens on the list: one line per team with its number, the six players across lowest index first, and the combined index; Cards is the other view',
      r['seg']==['List*','Cards'] and r['rows']==2 and r['n']=='1' and r['cells']==6 and r['sorted'] and r['comb']=='61.5' and r['cards']==0 and r['swapBtn']=='Swap players',json.dumps(r))
    await pg.click('#tmSwap'); await pg.click(f'.tml-p[data-tp="{A}"]')
    r1=await pg.evaluate("()=>({bar:(document.getElementById('tmSwapBar')||{}).textContent||'', sel:[...document.querySelectorAll('.tmp.sel')].map(x=>x.dataset.tp), btn:document.getElementById('tmSwap').textContent, open:document.getElementById('drawer').classList.contains('show')})")
    await pg.click(f'.tml-p[data-tp="{C}"]')
    r2=await pg.evaluate("()=>({sel:[...document.querySelectorAll('.tmp.sel')].map(x=>x.dataset.tp), toast:document.getElementById('toast').textContent, same:JSON.stringify((()=>{ const t=db.tournaments.find(x=>x.name==='Six Pack'); const o={}; t.field.forEach(f=>{ (o[f.team]=o[f.team]||[]).push(f.memberId); }); Object.values(o).forEach(a=>a.sort()); return o; })())===window.__T0})")
    check('Swap players: the first tap picks a player (no drawer, no team editor) and the bar says who; a teammate tapped next is refused and becomes the pick',
      'Swap players'.lower() not in r1['btn'].lower() and r1['btn']=='Done swapping' and 'now tap the player to swap with' in r1['bar'] and 'Team 1' in r1['bar'] and r1['sel']==[A] and not r1['open'] and r2['sel']==[C] and 'Both are on Team 1' in r2['toast'] and r2['same'],json.dumps([r1,r2]))
    await pg.click(f'.tml-p[data-tp="{A}"]'); await pg.click(f'.tml-p[data-tp="{B}"]'); await pg.wait_for_timeout(80)
    r=await pg.evaluate("()=>{ "+six+" const T=teams(); return {t1:T[1].includes('"+BM+"')&&!T[1].includes('"+AM+"'), t2:T[2].includes('"+AM+"')&&!T[2].includes('"+BM+"'), sizes:[T[1].length,T[2].length], groups:ev.groups.map(g=>[g.players.length,new Set(g.players.map(p=>p.team)).size]), toast:document.getElementById('toast').textContent, still:!!document.getElementById('tmSwapBar'), sel:document.querySelectorAll('.tmp.sel').length, bar:document.getElementById('tmSwapBar').textContent}; }")
    check('the second tap on another team swaps the two at once — field, round and group seats — and swap mode stays on for the next one',
      r['t1'] and r['t2'] and r['sizes']==[6,6] and r['groups']==[[6,1],[6,1]] and r['toast'].startswith('Swapped') and 'Undo' in r['toast'] and r['still'] and r['sel']==0 and 'tap the first player' in r['bar'],json.dumps(r))
    r=await pg.evaluate("()=>{ "+six+" document.querySelector('#toast button').click(); const back=JSON.stringify(teams())===window.__T0&&JSON.stringify(grp())===window.__G0; document.getElementById('tmSwapDone').click(); const off=!document.getElementById('tmSwapBar'); document.querySelector('.tml-r[data-tm=\"T1\"] .tml-n').click(); const ed=document.getElementById('dTitle').textContent, o=document.getElementById('drawer').classList.contains('show'); closeDrawer(); return {back, off, ed, o}; }")
    check('Undo puts the swap back; Done leaves swap mode and a tap on a team opens it again',r['back'] and r['off'] and r['o'] and r['ed']=='Team 1',json.dumps(r))
    hot=await drag(f'.tml-p[data-tp="{A}"]',f'.tml-p[data-tp="{B}"]')
    r=await pg.evaluate("()=>{ const b=document.getElementById('dBody'), o=document.getElementById('drawer').classList.contains('show'), v=o?b.querySelector('input[name=tmR]:checked').value:''; closeDrawer(); view.tmv='cards'; render(); const cards=document.querySelectorAll('.tmc').length, rows=document.querySelectorAll('.tml-r').length; delete view.tmv; return {o, v, cards, rows}; }")
    check('dragging works in the list too (dropped on a player → the move drawer with that player suggested); Cards shows the cards',hot['drop']==['T2'] and r['o'] and r['v']==B and r['cards']==2 and r['rows']==0,json.dumps([hot,r]))
    # ---- 8l. Swap on the hole-assignments board: two groups trade starting holes, two teams trade groups
    r=await pg.evaluate("()=>{ "+six+""" view.geid=ev.id; view.getab='groups'; view.ggv='list'; go('golf'); const inList=!!document.getElementById('ggSwap'); view.ggv='sheet'; render();
      const g=ev.groups; window.__H0=g.map(x=>[x.id,+x.startHole,x.players.map(p=>p.team)[0]]);
      return {inList, btn:(document.getElementById('ggSwap')||{}).textContent, drags:!!document.querySelector('.tsg-h').onpointerdown, ids:g.map(x=>x.id), holes:g.map(x=>+x.startHole), teams:g.map(x=>[...new Set(x.players.map(p=>p.team))].join(''))}; }""")
    G1,G2=r['ids']; H=r['holes']; T=r['teams']
    check('the hole-assignments board has a Swap button (the list view has none)',not r['inList'] and r['btn']=='Swap' and r['drags'] and H[0]!=H[1] and T==['T1','T2'],json.dumps(r))
    await pg.click('#ggSwap'); await pg.click(f'.tsg-h[data-dg="{G1}"]')
    r1=await pg.evaluate("()=>({bar:document.getElementById('ggSwapBar').textContent, sel:[...document.querySelectorAll('.tsg-h.sel')].map(x=>x.dataset.dg), drags:!!document.querySelector('.tsg-h').onpointerdown, how:document.querySelector('.ts-how').textContent, btn:document.getElementById('ggSwap').textContent})")
    await pg.click(f'.tsg-h[data-dg="{G2}"]'); await pg.wait_for_timeout(60)
    r2=await pg.evaluate("()=>{ "+six+" return {holes:ev.groups.slice().sort((a,b)=>window.__H0.findIndex(x=>x[0]===a.id)-window.__H0.findIndex(x=>x[0]===b.id)).map(x=>+x.startHole), teams:window.__H0.map(x=>[...new Set(ev.groups.find(g=>g.id===x[0]).players.map(p=>p.team))].join('')), toast:document.getElementById('toast').textContent, still:!!document.getElementById('ggSwapBar'), sel:document.querySelectorAll('.sel').length, labels:ev.groups.map(g=>g.label)}; }")
    check('Swap: the first tap picks a group (its bar turns gold, the bar above names it, nothing drags), the second group trades starting holes with it, and Swap stays on',
      'now tap the group to trade starts with' in r1['bar'] and f'hole {H[0]}' in r1['bar'] and r1['sel']==[G1] and not r1['drags'] and 'Nothing drags' in r1['how'] and r1['btn']=='Done swapping' and r2['holes']==[H[1],H[0]] and r2['teams']==['T1','T2'] and 'Swapped' in r2['toast'] and r2['still'] and r2['sel']==0,json.dumps([r1,r2]))
    await pg.click(f'.tsg-h[data-dg="{G1}"]'); await pg.click(f'.tsu[data-dg="{G1}"][data-du="T1"]')
    r1=await pg.evaluate("()=>({selG:document.querySelectorAll('.tsg-h.sel').length, selU:[...document.querySelectorAll('.tsu.sel')].map(x=>x.dataset.du), toast:document.getElementById('toast').textContent, bar:document.getElementById('ggSwapBar').textContent})")
    await pg.click(f'.tsu[data-dg="{G2}"][data-du="T2"]'); await pg.wait_for_timeout(60)
    r2=await pg.evaluate("()=>{ "+six+" const out={teams:window.__H0.map(x=>[...new Set(ev.groups.find(g=>g.id===x[0]).players.map(p=>p.team))].join('')), sizes:window.__H0.map(x=>ev.groups.find(g=>g.id===x[0]).players.length), toast:document.getElementById('toast').textContent}; document.getElementById('ggSwapDone').click(); out.off=!document.getElementById('ggSwapBar'); out.drags=!!document.querySelector('.tsg-h').onpointerdown; out.btn=document.getElementById('ggSwap').textContent; delete view.ggv; return out; }")
    check('a team tapped after a group becomes the pick; the second team, in another group, trades groups with it (six players each way); Done turns dragging back on',
      r1['selG']==0 and r1['selU']==['T1'] and 'Now tap another team' in r1['toast'] and 'Team 1' in r1['bar'] and 'to trade groups with' in r1['bar'] and r2['teams']==['T2','T1'] and r2['sizes']==[6,6] and 'swapped into' in r2['toast'] and r2['off'] and r2['drags'] and r2['btn']=='Swap',json.dumps([r1,r2]))
    r=await pg.evaluate("()=>{ "+six+""" ev.groups.forEach(g=>g.players.reverse()); view.geid=ev.id; view.getab='groups'; view.ggv='sheet'; go('golf'); const u=document.querySelector('.tsu[data-du="T1"]'), names=[...u.querySelectorAll(':scope > div > span')].map(x=>x.textContent), ix=names.map(n=>playerIndex(evPlayers(ev).find(x=>x.p.name===n).p));
      view.ggv='list'; render(); const row=document.querySelector('[data-gg] .trunc:last-of-type'); delete view.ggv; view.geid='solo1'; go('golf'); return {n:names.length, ix}; }""")
    check('on the board each team lists its players lowest index first — the A player on top — whatever order they sit in the group',r['n']==6 and r['ix']==sorted(r['ix']) and r['ix'][0]<r['ix'][-1],json.dumps(r))
    r=await pg.evaluate("()=>{ "+six+""" const pub=publicEvent(ev), g=ev.groups[0], seat=g.players.map(p=>playerIndex(p)), d=document.createElement('div');
      d.innerHTML=printCardHTML(ev,pub,g,g.players[0].team); const tn=[...d.querySelectorAll('tr.pr th b')].map(x=>x.textContent), who=d.querySelector('.who b').textContent.split(' & '), sig=[...d.querySelectorAll('.sig span')].map(x=>x.textContent);
      d.innerHTML=printCardHTML(ev,pub,g); const gn=[...d.querySelectorAll('tr.pr th b')].map(x=>x.textContent); const ix=n=>playerIndex(g.players.find(p=>p.name===n));
      return {seat, team:tn.map(ix), who:who.map(ix), sig, group:gn.map(ix)}; }""")
    srt=lambda a: a==sorted(a) and len(a)==6
    check('the printed scorecards list a team lowest index first — the rows and the names up top — on the team card and the group card, though the group seats them the other way; the foot reads Scorer and Attest',
      r['seat']!=sorted(r['seat']) and srt(r['team']) and srt(r['who']) and r['sig']==['Scorer','Attest'] and srt(r['group']),json.dumps(r))
    # ---- 8m. a front / back round: how many balls count in the shamble
    r=await pg.evaluate("""()=>{ const t=db.tournaments.find(x=>x.name==='Fall Bash'), rd=tournamentRounds(t)[0], ev=roundEvent(rd); go('tournament',{tid:t.id,ttab:'rounds'}); editRound(t,rd);
      const c=document.getElementById('rdCnt'), shown=c.parentElement.style.display!=='none', lbl=c.parentElement.querySelector('.lbl').textContent, open=[...c.options].filter(o=>!o.disabled).map(o=>o.textContent), was=c.value;
      const bk=document.getElementById('rdBk'); bk.value='foursomes'; bk.onchange(); const hid=c.parentElement.style.display==='none'; bk.value='shamble'; bk.onchange();
      c.value='2'; document.getElementById('dSave').click(); const sum=formatSummary(rd), pub=publicEvent(ev), key=allowKey(pub,'shamble');
      const g=pub.groups[0]||{players:evPlayers(ev).slice(0,4).map(x=>({id:x.p.id,set:'M',ph:0,team:x.p.team}))}, team=groupTeams({players:evPlayers(ev).slice(0,4).map(x=>({id:x.p.id,name:x.p.name,set:'M',ch:0,ph:0,team:'TX'}))})[0];
      const sc={}; team.members.forEach((p,i)=>{ sc[p.id]={10:3+i}; }); const P=Object.assign({},pub,{scoring:'gross'}), course=Object.values(pub.courses)[0]||(()=>{ const c0=courseById(ev.defaultCourse||homeCourseId()); return {par:c0.par,hcp:c0.hcp}; })();
      const h=teamHole(P,course,team,10,sc);
      editEvent(ev); const e=document.getElementById('geCnt'), eShown=e.parentElement.style.display!=='none', eVal=e.value, eLbl=e.parentElement.querySelector('.lbl').textContent, rows=document.getElementById('geAllow').textContent.replace(/\\s+/g,' '); closeDrawer(); view.geid='solo1'; go('golf');
      return {shown, lbl, open, was, hid, rc:rd.count, ec:ev.count, sum, key, n:team.members.length, gross:h&&h.gross, eShown, eVal, eLbl, rows}; }""")
    check('a scramble / shamble round shows Balls that count for the shamble (best 1–3 of 4; hidden when neither nine counts balls); best 2 reaches the round, its event, the allowance and the scoring — the two low balls add up',
      r['shown'] and r['lbl']=='Balls that count — shamble' and r['open']==['Best 1','Best 2','Best 3'] and r['was']=='1' and r['hid'] and r['rc']==2 and r['ec']==2 and 'best 2 of 4' in r['sum'] and r['key']=='shamble2of4' and r['n']==4 and r['gross']==7 and r['eShown'] and r['eVal']=='2' and r['eLbl']=='Balls that count — shamble' and 'best 2 of 4' in r['rows'],json.dumps(r))
    # ---- 9. an individual event has no Teams step; a small group's game has neither
    r=await pg.evaluate("""()=>{ view.geid='solo1'; const ev=GEV(); Object.assign(ev,{game:'stroke',format:'stroke',teamSize:1}); view.getab='teams'; render(); return {steps:[...document.querySelectorAll('[data-get]')].map(x=>x.textContent), tab:view.getab}; }""")
    check('stroke play: Field · Flights · Groups, and a stale Teams tab falls back to Groups',r['steps']==['1 · Field','2 · Flights','3 · Groups','Leaderboard'] and r['tab']=='groups',json.dumps(r))
    check('no page errors',not errs,str(errs)[:400])
    await b.close()
  sys.exit(1 if bad else 0)
asyncio.run(main())
