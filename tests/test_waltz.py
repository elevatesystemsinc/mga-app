"""The Waltz is one game with an option (the owner, Dec 26, 2026: "the option for a 2-3-4 waltz, similar to the 1-2-3 waltz. So maybe
the game type is waltz, and you have an option for a 1-2-3, a 2-3-4, a 4-3-2, or a 3-2-1"; then "add the options for 1-2 and 2-1"): the designer's Balls that count select, the
six patterns scored hole by hole and checked against sums worked out by hand, every ball on 9 and 18 on and off, a team smaller than the
figure, a reverse waltz from before the option (scores the same, opens in the designer as the 3-2-1), the phone reading the published
copy, the Golf event editor and the tournament round editor, the game library. Run: python3 tests/test_waltz.py"""
import asyncio,sys,json,copy
from playwright.async_api import async_playwright
from _harness import FakeDB,cloud,local,page
async def main():
  bad=0
  def check(name,cond,info=''):
    nonlocal bad; print(('OK   ' if cond else 'FAIL ')+name,info); bad+=(not cond)
  fdb=FakeDB()
  async with async_playwright() as p:
    b=await p.chromium.launch()
    L=await b.new_context(); hub=await L.new_page(); errs=[]; hub.on('pageerror',lambda e:errs.append(str(e))); await local(hub)
    await hub.goto(page('index.html')+'?org=club'); await hub.wait_for_function("()=>typeof publicEvent==='function'&&!!db")
    # 0. the game library: one Waltz, no reverse waltz of its own
    lib=await hub.evaluate("()=>{ go('library'); const names=[...document.querySelectorAll('[data-lib]')].map(c=>c.getAttribute('aria-label')); return {waltz:names.filter(n=>/waltz/i.test(n)), ids:[...document.querySelectorAll('[data-lib]')].map(c=>c.dataset.lib).filter(i=>/waltz/.test(i))}; }")
    check('the game library lists one Waltz',lib['waltz']==['Waltz on'] and lib['ids']==['waltz123'],json.dumps(lib))
    await hub.evaluate("()=>{ CLUB.orgs.push({id:'misfits',kind:'group',name:'The Misfits',short:'Misfits'}); 'Ann Bo Cy Di Ed Flo Gus Hal'.split(' ').forEach((f,i)=>{ CLUB.members.push({id:'p'+i,first:f,last:'Able',hcp:'0.0',status:'Active'}); }); persist(); }")
    await hub.goto(page('index.html')+'?org=misfits'); await hub.wait_for_function("()=>typeof publicEvent==='function'&&!!db&&db.id==='misfits'")
    # 1. the designer: Waltz in the list once, the option with four patterns, the name follows the pattern
    r=await hub.evaluate("""()=>{ for(let i=0;i<8;i++) db.memberships.push({id:'p'+i,status:'Active',joined:'',notes:''}); persist(); go('games'); designGame(null); const d=GD.draft; d.name='Waltz day'; d.date=new Date().toISOString().slice(0,10); render();
      const pot=()=>GD.draft.pots[0], sel=()=>document.getElementById('gdG_'+pot().id); const gameOpts=[...sel().options].filter(o=>/waltz/i.test(o.textContent)).map(o=>[o.value,o.textContent]);
      sel().value='waltz123'; sel().dispatchEvent(new Event('change')); const wz=()=>document.getElementById('gdWz_'+pot().id);
      const opts=[...wz().options].map(o=>[o.value,o.textContent]), first={val:wz().value, name:pot().name, all:document.getElementById('gdAll_'+pot().id).checked, stakes:pot().rules.nassau, hint:document.querySelector('[data-wzhint]').textContent};
      wz().value='234'; wz().dispatchEvent(new Event('change')); const second={val:wz().value, name:pot().name, box:document.getElementById('gdN_'+pot().id).value, pattern:pot().rules.pattern, cp:potEngine(pot()).countPattern, hint:document.querySelector('[data-wzhint]').textContent};
      /* a name somebody typed is left alone */
      document.getElementById('gdN_'+pot().id).value='Big one'; wz().value='432'; wz().dispatchEvent(new Event('change')); const typed=pot().name; document.getElementById('gdN_'+pot().id).value='Waltz (4-3-2)'; wz().value='234'; wz().dispatchEvent(new Event('change'));
      document.getElementById('gdNF_'+pot().id).value='5'; document.getElementById('gdNB_'+pot().id).value='5'; document.getElementById('gdN18_'+pot().id).value='10'; document.getElementById('gdS_'+pot().id).querySelector('[data-v="gross"]')&&document.getElementById('gdS_'+pot().id).querySelector('[data-v="gross"]').click();
      return {gameOpts, opts, first, second, typed, back:pot().name}; }""")
    check('the designer offers Waltz once and no reverse waltz',r['gameOpts']==[['waltz123','Waltz']],json.dumps(r['gameOpts']))
    check('Balls that count: 1-2-3, 2-3-4, 3-2-1, 4-3-2, 1-2, 2-1 — 1-2-3 first, one bet on the 18, every ball on 9 and 18 ticked',[o[0] for o in r['opts']]==['123','234','321','432','12','21'] and r['first']['val']=='123' and r['first']['name']=='Waltz (1-2-3)' and r['first']['all'] and r['first']['stakes']=={'front':0,'back':0,'total':20} and 'the best ball, then the best two, then three' in r['first']['hint'] and 'reverse waltz' in r['opts'][2][1],json.dumps(r['first'])+json.dumps(r['opts']))
    check('picking 2-3-4: the pattern is stored, the name follows, the hint says it in words',r['second']=={'val':'234','name':'Waltz (2-3-4)','box':'Waltz (2-3-4)','pattern':'234','cp':'234w','hint':r['second']['hint']} and 'the best two balls, then three, then four' in r['second']['hint'] and 'every ball on 9 and 18' in r['second']['hint'],json.dumps(r['second']))
    check('a typed name stays; an untouched one follows the pattern back',r['typed']=='Big one' and r['back']=='Waltz (2-3-4)',json.dumps([r['typed'],r['back']]))
    # 2. two teams of four, every hole: team one makes par, +1, +2, +3; team two makes +1 four times. Counted to par on a hole of k balls: one = 0,1,3,6 for k=1..4; two = k.
    built=await hub.evaluate("""async()=>{ const pid=GD.draft.pots[0].id; GD.draft.pots[0].rules.scoring='gross'; document.getElementById('gdSave').click(); const g=GAME()||gamesData()[gamesData().length-1]; view.gameId=g.id;
      for(let i=0;i<8;i++){ const p=addPlayer(g,{memberId:'p'+i}); p.id='gp'+i; } g.pots.forEach(pot=>{ pot.inn={}; g.players.forEach(p=>{ pot.inn[p.id]=true; }); });
      openScoring(g); const ev=gameEvent(g); g.players.forEach(p=>{ const q=evPlayers(ev).find(x=>x.p.id===p.gpid); q.p.id=p.id; p.gpid=p.id; });
      const all=evPlayers(ev).map(x=>x.p); ev.groups=[{id:'g1',code:'ABC12',label:'Group 1',course:homeCourseId(),startHole:1,teeTime:'',players:all.slice(0,4)},{id:'g2',code:'XYZ34',label:'Group 2',course:homeCourseId(),startHole:1,teeTime:'',players:all.slice(4)}]; ev.pool=[];
      const pot=g.pots.find(x=>x.id===pid); pot.teams={}; for(let i=0;i<8;i++) pot.teams['gp'+i]=i<4?'S1':'S2'; persist();
      const c=courseById(homeCourseId()), par=c.par.M; for(let i=0;i<8;i++) for(let h=1;h<=18;h++) await setScore(ev,'gp'+i,h,par[h-1]+(i<4?i:1));
      return {pid, saved:{game:pot.rules.game,pattern:pot.rules.pattern,all918:pot.rules.all918,stakes:pot.rules.nassau,entry:pot.entry,name:pot.name}}; }""")
    check('saved: the Waltz at 2-3-4, front 5 · back 5 · 18 10',built['saved']=={'game':'waltz123','pattern':'234','all918':True,'stakes':{'front':5,'back':5,'total':10},'entry':20,'name':'Waltz (2-3-4)'},json.dumps(built['saved']))
    BOARD="""([pid,pattern,all])=>{ const g=GAME(), ev=gameEvent(g), pot=g.pots.find(x=>x.id===pid); if(pattern){ pot.rules.pattern=pattern; pot.rules.all918=all; } const pub=potPub(g,pot), rows=eventBoard(pub,scoresFor(ev),{sort:pub.scoring});
      const one=rows.find(r=>/Ann/.test(r.name)), two=rows.find(r=>/Ed/.test(r.name)); const seg=r=>Object.fromEntries(r.segs.map(s=>[s.k,s.rel]));
      return {cp:pub.countPattern, all918:pub.all918, by:pub.matchBy, counts:Array.from({length:18},(_,i)=>countOn(pub,'bestball',i+1,4,4)), one:seg(one), two:seg(two), status:one.status, label:formatSummary(pub), summary:potSummary(pot), rules:potRulesText(pot)}; }"""
    seq=lambda s,all9:[(4 if all9 and h%9==0 else s[(h-1)%len(s)]) for h in range(1,19)]
    T1=[0,0,1,3,6]
    def want(s,all9):
      c=seq(s,all9); f1=sum(T1[k] for k in c[:9]); b1=sum(T1[k] for k in c[9:]); f2=sum(c[:9]); b2=sum(c[9:])
      return c,{'F':f1,'B':b1,'18':f1+b1},{'F':f2,'B':b2,'18':f2+b2}
    r=await hub.evaluate(BOARD,[built['pid'],None,None]); c,w1,w2=want([2,3,4],True)
    check('2-3-4: two balls, then three, then four on every hole of the round; the sides’ totals are the hand sums (front +30 v +27, the 18 +60 v +54)',r['cp']=='234w' and r['counts']==c and r['one']==w1 and r['two']==w2 and w1=={'F':30,'B':30,'18':60} and w2=={'F':27,'B':27,'18':54} and r['label'].startswith('Waltz (2-3-4)') and 'Waltz (2-3-4)' in r['summary'] and 'the best two balls, then three, then four' in r['rules'],json.dumps({k:r[k] for k in ('cp','counts','one','two','status','label','summary','rules')}))
    for pat,s,all9,exp in (('432',[4,3,2],True,({'F':35,'B':35,'18':70},{'F':29,'B':29,'18':58})),('432',[4,3,2],False,({'F':30,'B':30,'18':60},{'F':27,'B':27,'18':54})),('321',[3,2,1],True,({'F':18,'B':18,'18':36},{'F':21,'B':21,'18':42})),('321',[3,2,1],False,({'F':12,'B':12,'18':24},{'F':18,'B':18,'18':36})),('123',[1,2,3],True,({'F':15,'B':15,'18':30},{'F':19,'B':19,'18':38})),('123',[1,2,3],False,({'F':12,'B':12,'18':24},{'F':18,'B':18,'18':36})),('12',[1,2],True,({'F':10,'B':10,'18':20},{'F':16,'B':16,'18':32})),('12',[1,2],False,({'F':4,'B':5,'18':9},{'F':13,'B':14,'18':27})),('21',[2,1],True,({'F':10,'B':10,'18':20},{'F':16,'B':16,'18':32})),('21',[2,1],False,({'F':5,'B':4,'18':9},{'F':14,'B':13,'18':27}))):
      r=await hub.evaluate(BOARD,[built['pid'],pat,all9]); c,w1,w2=want(s,all9)
      check(f'{"-".join(map(str,s))}, every ball on 9 and 18 {"on" if all9 else "off"}: the counts by hole and both sides’ totals match the hand sums',r['cp']==pat+'w' and r['all918']==all9 and r['counts']==c and r['one']==w1 and r['two']==w2 and (w1,w2)==exp and r['label'].startswith('Waltz ('+'-'.join(map(str,s))+')'),json.dumps({k:r[k] for k in ('cp','counts','one','two')}))
    # 3. a team smaller than the figure counts every ball it has
    r=await hub.evaluate("""([pid])=>{ const g=GAME(), pot=g.pots.find(x=>x.id===pid); pot.rules.pattern='234'; pot.rules.all918=true; pot.rules.teamSize=3; const E=potEngine(pot); const out={three:[1,2,3,9].map(h=>countOn(E,'bestball',h,3,4)), two:[1,2,3].map(h=>countOn(E,'bestball',h,2,4)), six:[1,2,3,9,18].map(h=>countOn(E,'bestball',h,6,4)), hint:waltzText(E.countPattern,true,3)}; pot.rules.teamSize=4; return out; }""",[built['pid']])
    check('2-3-4 with three-player teams counts 2, 3, 3; two-player teams both balls; six-player teams 2, 3, 4 and all six on 9 and 18',r['three']==[2,3,3,3] and r['two']==[2,2,2] and r['six']==[2,3,4,6,6] and '3-player team counts all three' in r['hint'],json.dumps(r))
    # 3b. the two-hole patterns in the designer (the owner: "add the options for 1-2 and 2-1"): the name and the words follow, 9 counts one ball unless the box is ticked
    r=await hub.evaluate("""([pid])=>{ const g=GAME(); designGame(g); render(); const wz=()=>document.getElementById('gdWz_'+pid), pot=()=>GD.draft.pots.find(x=>x.id===pid); document.getElementById('gdN_'+pid).value=pot().name=catName(potCat(pot()),potEngine(pot()).countPattern);
      wz().value='12'; wz().dispatchEvent(new Event('change')); const a={name:pot().name, cp:potEngine(pot()).countPattern, hint:document.querySelector('[data-wzhint]').textContent, opt:wz().selectedOptions[0].textContent};
      const box=document.getElementById('gdAll_'+pid); box.checked=false; box.dispatchEvent(new Event('change')); const off=document.querySelector('[data-wzhint]').textContent, E=potEngine(pot()); const counts=Array.from({length:18},(_,i)=>countOn(E,'bestball',i+1,4,4));
      wz().value='21'; wz().dispatchEvent(new Event('change')); const b={name:pot().name, cp:potEngine(pot()).countPattern, hint:document.querySelector('[data-wzhint]').textContent};
      GD=null; view.gdesign=null; view.gameId=g.id; render(); return {a, off, counts, b}; }""",[built['pid']])
    check('1-2 and 2-1 in the designer: the name and the words follow the pick; with the box off, 9 counts one ball and 18 two',r['a']['name']=='Waltz (1-2)' and r['a']['cp']=='12w' and 'the best ball, then the best two, repeating' in r['a']['hint'] and 'every ball on 9 and 18' in r['a']['hint'] and r['a']['opt'].startswith('1-2 —') and 'every ball on 9 and 18' not in r['off'] and r['counts']==[1,2]*9 and r['b']['name']=='Waltz (2-1)' and r['b']['cp']=='21w' and 'the best two balls, then one' in r['b']['hint'],json.dumps(r))
    # 4. a reverse waltz stored before the option: scored as it was; in the designer it is the Waltz at 3-2-1 with every ball on 9 and 18, and scores the same after Save
    r=await hub.evaluate("""([pid])=>{ const g=GAME(), ev=gameEvent(g), pot=g.pots.find(x=>x.id===pid); Object.assign(pot.rules,{game:'waltz321'}); delete pot.rules.pattern; delete pot.rules.all918; pot.name='Reverse waltz'; persist();
      const snap=()=>{ const p=g.pots.find(x=>x.id===pid), pub=potPub(g,p), rows=eventBoard(pub,scoresFor(ev),{sort:pub.scoring}); return {cp:pub.countPattern, all918:!!pub.all918, by:pub.matchBy, rows:rows.map(x=>[x.name,x.status,x.segs.map(s=>[s.k,s.v,s.rel])]), label:formatSummary(pub), counts:Array.from({length:18},(_,i)=>countOn(pub,'bestball',i+1,4,4))}; };
      const before=snap(); designGame(g); render(); const dp=GD.draft.pots.find(x=>x.id===pid); const des={game:dp.rules.game,pattern:dp.rules.pattern,all918:dp.rules.all918,sel:document.getElementById('gdG_'+pid).value,wz:document.getElementById('gdWz_'+pid).value,all:document.getElementById('gdAll_'+pid).checked,name:dp.name,stakes:dp.rules.nassau,stored:pot.rules.game};
      document.getElementById('gdSave').click(); view.gameId=g.id; const after=snap(); const sv=g.pots.find(x=>x.id===pid); return {before, after, des, saved:{game:sv.rules.game,pattern:sv.rules.pattern,all918:sv.rules.all918,teams:Object.keys(sv.teams||{}).length}}; }""",[built['pid']])
    c,w1,w2=want([3,2,1],True)
    check('a reverse waltz from before: still 3-2-1 with every ball on 9 and 18, by total score',r['before']['cp']=='321' and r['before']['counts']==c and r['before']['by']=='strokes' and r['before']['label'].startswith('Reverse waltz (3-2-1)'),json.dumps(r['before']))
    check('opened in the designer it is the Waltz at 3-2-1, every ball on 9 and 18 ticked, stakes and name kept; nothing stored changes until Save',r['des']=={'game':'waltz123','pattern':'321','all918':True,'sel':'waltz123','wz':'321','all':True,'name':'Reverse waltz','stakes':{'front':5,'back':5,'total':10},'stored':'waltz321'},json.dumps(r['des']))
    check('saved: the same counts, the same standings to the stroke, teams kept',r['saved']=={'game':'waltz123','pattern':'321','all918':True,'teams':8} and r['after']['cp']=='321w' and r['after']['all918'] and r['after']['counts']==r['before']['counts'] and r['after']['rows']==r['before']['rows'],json.dumps(r['after']))
    # a new game from the last one carries the waltz forward as the Waltz at 3-2-1
    r=await hub.evaluate("""([pid])=>{ const g=GAME(), pot=g.pots.find(x=>x.id===pid); pot.rules.game='waltz321'; delete pot.rules.pattern; delete pot.rules.all918; const d=draftFromLast({players:false}); const np=d.pots[0]; pot.rules.game='waltz123'; pot.rules.pattern='234'; pot.rules.all918=true; pot.name='Waltz (2-3-4)'; persist(); return {game:np.rules.game,pattern:np.rules.pattern,all918:np.rules.all918}; }""",[built['pid']])
    check('a new game started from a reverse waltz carries the Waltz at 3-2-1',r=={'game':'waltz123','pattern':'321','all918':True},json.dumps(r))
    # 5. a phone: the published copy alone gives the 2-3-4 counts and the same totals
    pubd=await hub.evaluate("""()=>{ const g=GAME(), ev=gameEvent(g); const pub=publicEvent(ev); const sc=scoresFor(ev); const rows=[]; for(const id in sc) for(const h in sc[id]) rows.push({event_id:ev.id,player_id:id,hole:+h,strokes:sc[id][h],updated_at:new Date().toISOString()}); return {pub, slug:ev.slug, evId:ev.id, rows, docs:{club:JSON.parse(JSON.stringify(CLUB)), misfits:JSON.parse(JSON.stringify(db))}}; }""")
    for k in ('club','misfits'): d=pubd['docs'][k]; d['_rev']=1; fdb.seed('mga_hub',k,d)
    fdb._rows('golf_events').append({'id':pubd['evId'],'slug':pubd['slug'],'public':copy.deepcopy(pubd['pub']),'codes':{'ABC12':'g1','XYZ34':'g2'}})
    for x in pubd['rows']: fdb._rows('golf_scores').append(x)
    P=await b.new_context(viewport={'width':390,'height':800},is_mobile=True,has_touch=True); await cloud(P,fdb,no_session=True)
    pg=await P.new_page(); e=[]; pg.on('pageerror',lambda x:e.append(str(x)))
    await pg.goto(page('score.html')+'?e='+pubd['slug']); await pg.wait_for_function("()=>!!pub&&!!document.getElementById('code')")
    await pg.fill('#code','ABC12'); await pg.click('#joinBtn'); await pg.wait_for_function("()=>!!groupId&&tab==='score'")
    await pg.wait_for_function("()=>Object.keys(scores||{}).length>=8")
    r=await pg.evaluate("""()=>{ const c=pub.comps[0], cp=compPub(pub,c), rows=eventBoard(cp,scores,{sort:cp.scoring}); const seg=r=>Object.fromEntries(r.segs.map(s=>[s.k,s.rel])); tab='board'; render();
      return {name:c.name, cp:cp.countPattern, all918:cp.all918, counts:Array.from({length:18},(_,i)=>countOn(cp,'bestball',i+1,4,4)), one:seg(rows.find(x=>/Ann/.test(x.name))), two:seg(rows.find(x=>/Ed/.test(x.name))), chip:[...document.querySelectorAll('.chip,button')].some(x=>/Waltz \\(2-3-4\\)/.test(x.textContent)), wide:document.documentElement.scrollWidth<=window.innerWidth+1}; }""")
    c,w1,w2=want([2,3,4],True)
    check('the phone: Waltz (2-3-4) on the board, the same counts and totals from the published copy, no sideways scroll',r['name']=='Waltz (2-3-4)' and r['cp']=='234w' and r['all918'] and r['counts']==c and r['one']==w1 and r['two']==w2 and r['chip'] and r['wide'],json.dumps(r))
    # 6. the Golf event editor and a tournament round carry the option
    r=await hub.evaluate("""()=>{ go('golf'); editEvent(null); const q=id=>document.getElementById(id); const box0=q('geWzBox').hidden; q('geN').value='Waltz event'; q('geN').dispatchEvent(new Event('input')); q('geF').value='waltz123'; q('geF').dispatchEvent(new Event('change'));
      const shown=!q('geWzBox').hidden, opts=[...q('geWz').options].map(o=>o.value), games=[...q('geF').options].filter(o=>/waltz/i.test(o.textContent)).map(o=>o.textContent); q('geWz').value='432'; q('geWz').dispatchEvent(new Event('change')); const hint=q('geFmtHint').textContent; q('dSave').click();
      const ev=golfData().events.find(x=>x.name==='Waltz event'); const st={game:ev.game,cp:ev.countPattern,all918:ev.all918,by:ev.matchBy,fmt:ev.format,ms:ev.matchScoring,sum:formatSummary(publicEvent(ev))};
      editEvent(ev); const again={f:q('geF').value,wz:q('geWz').value}; q('geF').value='stroke'; q('geF').dispatchEvent(new Event('change')); const hid=q('geWzBox').hidden; closeDrawer();
      /* an event stored as the reverse waltz keeps its own entry and its scoring */
      const old=Object.assign(JSON.parse(JSON.stringify(ev)),{id:uid(),name:'Old reverse',slug:'old-reverse',game:'waltz321',countPattern:'321',all918:false}); golfData().events.push(old); editEvent(old); const legacy={f:q('geF').value,txt:q('geF').selectedOptions[0].textContent,box:q('geWzBox').hidden}; q('dSave').click(); const kept={game:old.game,cp:old.countPattern};
      return {box0, shown, opts, games, hint, st, again, hid, legacy, kept}; }""")
    check('Event details: the option shows for the Waltz only, 4-3-2 is stored and read back',r['box0'] and r['shown'] and r['opts']==['123','234','321','432','12','21'] and r['games']==['Waltz'] and 'the best four balls, then three, then two' in r['hint'] and r['st']['game']=='waltz123' and r['st']['cp']=='432w' and r['st']['all918'] is True and r['st']['by']=='strokes' and r['st']['sum'].startswith('Waltz (4-3-2)') and r['again']=={'f':'waltz123','wz':'432'} and r['hid'],json.dumps(r))
    check('an event stored as the reverse waltz keeps its entry and its 3-2-1',r['legacy']['f']=='waltz321' and 'Reverse waltz' in r['legacy']['txt'] and r['legacy']['box'] and r['kept']=={'game':'waltz321','cp':'321'},json.dumps([r['legacy'],r['kept']]))
    r=await hub.evaluate("""()=>{ const t={id:uid(),name:'Waltz Cup',season:Y(),days:1,startDate:new Date().toISOString().slice(0,10),teamSize:4,field:[],rounds:[],sponsors:[],tiers:[],income:[],perPlayer:[],lines:[],dayItems:[],actuals:{},schedule:[],decisions:[]}; db.tournaments.push(t); editRound(t,null); const q=id=>document.getElementById(id);
      q('rdF').value='waltz123'; q('rdF').dispatchEvent(new Event('change')); const shown=!q('rdWzBox').hidden; q('rdWz').value='234'; q('rdWz').dispatchEvent(new Event('change')); const hint=q('rdHint').textContent; q('dSave').click(); const rd=t.rounds[t.rounds.length-1];
      editRound(t,rd); const again=q('rdWz').value; closeDrawer(); return {shown, hint, cp:rd.countPattern, game:rd.game, all918:rd.all918, again}; }""")
    check('a tournament round: the option shows, 2-3-4 is stored and read back',r['shown'] and 'the best two balls, then three, then four' in r['hint'] and r['cp']=='234w' and r['game']=='waltz123' and r['again']=='234',json.dumps(r))
    check('no script errors',not errs and not e,json.dumps(errs+e))
    await b.close()
  print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
asyncio.run(main())
