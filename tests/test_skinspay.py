"""A tournament's Skins payouts tab against the fake. Run: python3 tests/test_skinspay.py
A four-man scramble / shamble round with team net skins for a $1,000 pot: no tab without skins; the tab after Rounds & results; mid-round it is provisional —
the money shown to the cent, each player's share of a team's skin (the odd cents to the first names), nothing payable yet; every hole in → four skins at $250,
$62.50 a player; a team paid in one pick and a player on his own, the marks kept on the event and never published; a score corrected after paying flags the
payment; closed → Final; the payout sheet (PDF) with the teams, the players, the amounts and no index; a phone; the link from the event's skins card; removed → no tab."""
import asyncio,sys,json,os,subprocess,base64,tempfile
from playwright.async_api import async_playwright
from _harness import page,FakeDB,cloud
BUILD="""()=>{ const t=newTournament({season:Y(),name:'Fall Bash',days:1,startDate:new Date().toISOString().slice(0,10),venue:'',teamSize:4}); t.course='pecan'; db.tournaments.push(t);
  for(let i=0;i<24;i++) t.field.push({id:uid(),memberId:'q'+i,team:Math.floor(i/4)+1,paid:true,skins:false,answers:{}});
  t.rounds=defaultRounds(t); Object.assign(t.rounds[0],{game:'split',format:'split',front:'scramble',back:'shamble',count:2,teamSize:4,scoring:'net'});
  ensureTournamentScoring(t); const ev=roundEvent(t.rounds[0]); ev.allow={shamble2of4:50}; syncRoundEvent(t,ev);
  const byT={}; ev.pool.forEach(p=>{ (byT[p.team]=byT[p.team]||[]).push(p); }); ev.pool=[];
  Object.keys(byT).sort((a,b)=>+a.slice(1)-+b.slice(1)).forEach((k,i)=>{ ev.groups.push({id:uid(),code:'G'+(i+1)+'XQZ',label:'Pecan '+(i+1),course:'pecan',startHole:1,teeTime:'',players:byT[k]}); });
  ev.status='live'; golfSave(ev); go('tournament',{tid:t.id,ttab:'rounds'});
  const pub=publicEvent(ev), c=pub.courses.pecan, T6=eventTeams(pub).find(x=>x.key==='T6'), tph=teamPH(pub,'scramble',T6.members), k=h=>strokesAt(pub,c,'M',h,tph);
  const front=[1,2,3,4,5,6,7,8,9], give=front.filter(h=>k(h)>0), none=front.filter(h=>!k(h));
  return {n:evPlayers(ev).length, slug:ev.slug, id:ev.id, tid:t.id, teams:ev.groups.map(g=>g.players.map(p=>p.id)), names:ev.groups.map(g=>g.players.map(p=>p.name)), give, none, par:c.par.M, tabs:[...document.querySelectorAll('.tabs .tab')].map(b=>b.dataset.tab)}; }"""
T="const t=db.tournaments.find(x=>x.name==='Fall Bash'), ev=roundEvent(t.rounds[0]);"
PAGE="""()=>{ const s=document.querySelector('[data-skins]'); if(!s) return null; const tx=e=>e?e.textContent.replace(/\\s+/g,' ').trim():'';
  return {head:tx(s.querySelector('.cardhead')), chip:tx(s.querySelector('.cardhead .chip')), kpis:[...s.querySelectorAll('.kpi')].map(k=>[tx(k.querySelector('.lbl')),tx(k.querySelector('.v')),tx(k.querySelector('.muted'))]),
    prov:tx(s.querySelector('[data-skprov]')), stale:tx(s.querySelector('[data-skstale]')),
    units:[...s.querySelectorAll('[data-sku]')].map(r=>({key:r.dataset.sku, cells:[...r.children].slice(0,3).map(tx), sel:r.querySelector('select')?{dis:r.querySelector('select').disabled, txt:r.querySelector('select').selectedOptions[0].textContent}:null})),
    players:[...s.querySelectorAll('[data-skpl]')].map(r=>({id:r.dataset.skpl, name:tx(r.children[0]), amt:tx(r.children[2]), dis:r.querySelector('select')?r.querySelector('select').disabled:null, val:r.querySelector('select')?r.querySelector('select').value:null})),
    holes:[...s.querySelectorAll('[data-skh]')].map(r=>[...r.children].map(tx)), byhole:tx(s.querySelectorAll('.cardhead')[1]), all:tx(s), pdf:!!s.querySelector('[data-skpdf]')}; }"""
async def main():
  bad=0
  def check(name,cond,info=''):
    nonlocal bad; print(('OK   ' if cond else 'FAIL ')+name,'' if cond else info); bad+=(not cond)
  async with async_playwright() as p:
    b=await p.chromium.launch()
    fdb=FakeDB(); fdb.seed_tenant('wccc','Walnut Creek Country Club',{'golf':True},login_email='pro@wccc.org',plan='golf')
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
    X,Z=ev['give'][0],ev['give'][1]; Yh=ev['none'][0]; par=ev['par']
    check('a round with no skins: the tournament has no Skins payouts tab',ev['n']==24 and 'skins' not in ev['tabs'] and 'rounds' in ev['tabs'],json.dumps(ev['tabs']))
    # ---- 1. skins on the round → the tab, right after Rounds & results
    r=await hub.evaluate("()=>{ "+T+" ev.sides=[{id:'sk1',kind:'skins',net:true,pot:1000,live:true}]; golfSave(ev); render(); const tabs=[...document.querySelectorAll('.tabs .tab')].map(b=>[b.dataset.tab,b.textContent]); go('tournament',{tid:t.id,ttab:'skins'}); return {tabs, on:document.querySelector('.tabs .tab.on').dataset.tab, pg:("+PAGE+")()}; }")
    i=[x[0] for x in r['tabs']].index('skins') if ['skins','Skins payouts'] in r['tabs'] else -1
    check('skins added to the round: a Skins payouts tab right after Rounds & results',i>0 and r['tabs'][i-1][0]=='rounds' and r['on']=='skins',json.dumps(r['tabs']))
    g=r['pg']
    check('before a score: the pot, no skins, nothing to pay and no payout sheet yet',g and g['kpis'][0][:2]==['Pot','$1,000.00'] and g['kpis'][1][1]=='0' and g['kpis'][2][1]=='—' and g['units']==[] and 'No skins won yet' in g['all'] and not g['pdf'] and g['chip']=='Provisional',json.dumps(g)[:600])
    # ---- 2. mid-round: three skins won, one leading
    S=fdb._rows('golf_scores')
    def put(team,h,vals):
      ids=ev['teams'][team-1]
      for k,v in enumerate(vals):
        if v: S[:]=[x for x in S if not(x['player_id']==ids[k] and x['hole']==h)]; S.append({'event_id':ev['id'],'player_id':ids[k],'hole':h,'strokes':v})
    for tm in range(1,7):
      put(tm,X,[par[X-1]]); put(tm,Yh,[par[Yh-1]-1 if tm==1 else par[Yh-1]]); put(tm,Z,[par[Z-1]+1 if tm==6 else par[Z-1]])
      put(tm,10,[3,3,6,6] if tm==2 else [7,7,7,7] if tm==6 else [4,4,4,4])
      put(tm,11,[2,0,0,0] if tm==3 else [3,4,4,4] if tm==4 else [7,7,7,7] if tm==6 else [4,4,4,4])
    g=await hub.evaluate("async()=>{ "+T+" await fetchScores(ev); render(); return ("+PAGE+")(); }")
    first=min(X,Yh); ft='T6' if first==X else 'T1'; u1=next((u for u in g['units'] if u['key']==ft),None); ids1=ev['teams'][5 if ft=='T6' else 0]; pl={x['id']:x for x in g['players']}
    check('mid-round it is Provisional and says why; three skins won, one leading, $333.33 a skin',g['chip']=='Provisional' and 'Provisional.' in g['prov'] and 'Hole 11 waits on Team 3' in g['prov'] and g['kpis'][1][1]=='3' and '1 leading' in g['kpis'][1][2] and '1 hole tied' in g['kpis'][1][2] and g['kpis'][2][1]=='$333.33' and len(g['units'])==3 and len(g['players'])==12,json.dumps([g['chip'],g['prov'],g['kpis']]))
    check('each team’s money and its four shares to the cent: $333.34 on the earliest hole is 83.34, 83.34, 83.33, 83.33',u1 and u1['cells'][2]=='$333.34' and [pl[i_]['amt'] for i_ in ids1]==['$83.34','$83.34','$83.33','$83.33'] and 'odd cents to the first names' in g['all'] and ('hole %d'%first) in u1['cells'][1] and u1['cells'][0].startswith('Team '),json.dumps([u1,[pl.get(i_) for i_ in ids1]]))
    check('nothing can be marked paid while it is provisional; the by-hole list shows the leader with no money',all(x['dis'] for x in g['players']) and all(u['sel']['dis'] for u in g['units']) and any(h[0]=='11' and h[3]=='Leading · 1 to play' and h[4]=='—' for h in g['holes']) and ('No skin on hole %d — tied'%Z) in g['byhole'] and g['pdf'],json.dumps([g['holes'],g['byhole']]))
    # ---- 3. every card in: four skins at $250, $62.50 a player, paying opens (scoring still open)
    put(3,11,[2,4,4,4])
    for tm in range(1,7):
      for h in range(1,10):
        if h in (X,Yh,Z): continue
        put(tm,h,[par[h-1]+1 if (tm==6 and h in ev['give']) else par[h-1]])      # team 6's stroke only ties
      for h in range(12,19): put(tm,h,[par[h-1]+3]*4 if tm==6 else [par[h-1]]*4)
    g=await hub.evaluate("async()=>{ "+T+" await fetchScores(ev); render(); return ("+PAGE+")(); }")
    pl={x['id']:x for x in g['players']}
    check('every hole in: “Every hole is in”, four skins at $250.00, one per team, $62.50 a player, paying is open',g['chip']=='Every hole is in' and not g['prov'] and g['kpis'][1][1]=='4' and g['kpis'][2][1]=='$250.00' and sorted(u['key'] for u in g['units'])==['T1','T2','T3','T6'] and all(u['cells'][2]=='$250.00' and '$62.50 each' in u['cells'][0] for u in g['units']) and all(x['amt']=='$62.50' and not x['dis'] for x in g['players']) and g['kpis'][3][1]=='$0.00' and 'of $1,000.00 · 0 of 16 players' in g['kpis'][3][2],json.dumps([g['chip'],g['kpis'],g['units']])[:900])
    check('players are listed by name under their team, with no index anywhere',[pl[i_]['name'] for i_ in ev['teams'][5]]==ev['names'][5] and '20.0' not in g['all'],json.dumps([pl.get(ev['teams'][5][0]),ev['names'][5]]))
    # ---- 4. paying: a whole team in one pick, one player on his own
    w0=fdb.writes.get('mga',0)
    await hub.select_option('[data-skt$="|T6"]','Cash'); await hub.wait_for_timeout(700)
    g=await hub.evaluate(PAGE); pl={x['id']:x for x in g['players']}; u6=next(u for u in g['units'] if u['key']=='T6')
    r=await hub.evaluate("()=>{ "+T+" return ev.sidePaid; }")
    check('Team 6 paid in one pick: its four players read Cash, the team reads Team paid, $250.00 of $1,000.00 out',all(pl[i_]['val']=='Cash' for i_ in ev['teams'][5]) and u6['sel']['txt']=='Team paid' and g['kpis'][3][1]=='$250.00' and '4 of 16 players' in g['kpis'][3][2] and sorted(r['sk1'].keys())==sorted(ev['teams'][5]) and all(v['amt']==62.5 and v['method']=='Cash' and v['at'] for v in r['sk1'].values()),json.dumps([u6,g['kpis'][3],r])[:700])
    one=ev['teams'][0][1]
    await hub.select_option('[data-skpd$="|%s"]'%one,'Check'); await hub.wait_for_timeout(700)
    g=await hub.evaluate(PAGE); u1=next(u for u in g['units'] if u['key']=='T1')
    check('one player of Team 1 paid by check: the team reads Partly paid, $312.50 out',u1['sel']['txt']=='Partly paid' and g['kpis'][3][1]=='$312.50' and '5 of 16 players' in g['kpis'][3][2],json.dumps([u1,g['kpis'][3]]))
    srv=fdb.rows[fdb._k('mga_hub','mga','wccc')]['data']; sev=next(e for e in srv['golf']['events'] if e['id']==ev['id'])
    pubj=json.dumps(row()['public'])
    check('the marks are saved on the event (two saves, one each) and never published — nor is the pot',len(sev.get('sidePaid',{}).get('sk1',{}))==5 and fdb.writes.get('mga',0)-w0==2 and 'sidePaid' not in pubj and '1000' not in pubj and 'Cash' not in pubj,json.dumps([fdb.writes.get('mga',0)-w0,list(sev.get('sidePaid',{}).get('sk1',{}).keys())]))
    # ---- 5. a score corrected after paying: a fifth skin, $200 each, the six payments flagged
    put(5,12,[par[11]-1,par[11],par[11],par[11]])
    g=await hub.evaluate("async()=>{ "+T+" await fetchScores(ev); render(); return ("+PAGE+")(); }"); pl={x['id']:x for x in g['players']}
    check('a birdie found afterwards makes five skins at $200.00: the five payments made at $62.50 are flagged',g['kpis'][1][1]=='5' and g['kpis'][2][1]=='$200.00' and '5 payments were marked at an amount that has since changed' in g['stale'] and 'marked paid at $62.50 — it is $50.00 now' in pl[one]['name'] and 'marked paid' not in pl[ev['teams'][1][0]]['name'],json.dumps([g['kpis'],g['stale'],pl[one]]))
    put(5,12,[par[11]]*4)
    g=await hub.evaluate("async()=>{ "+T+" await fetchScores(ev); render(); return ("+PAGE+")(); }")
    check('put back: four skins, nothing flagged',g['kpis'][1][1]=='4' and not g['stale'],json.dumps([g['kpis'],g['stale']]))
    # ---- 6. the payout sheet
    d=await hub.evaluate("async()=>{ "+T+" const x=await skinsPayoutPDF(t,{returnDoc:true}); return {n:x.getNumberOfPages(), b:x.output('datauristring').split(',')[1]}; }")
    f=os.path.join(tempfile.mkdtemp(),'sk.pdf'); open(f,'wb').write(base64.b64decode(d['b'])); txt=subprocess.run(['pdftotext','-layout',f,'-'],capture_output=True,text=True).stdout
    flat=' '.join(txt.split())
    check('the payout sheet: the title, the pot and each skin, every paid team with its players and $62.50, Cash on those paid, the holes, the tied holes',d['n']==1 and 'Fall Bash — Skins Payouts' in flat and '$1,000.00 pot' in flat and '$250.00 each' in flat and 'WHO IS PAID' in flat and all(nm in flat for nm in ev['names'][5]+ev['names'][0]) and flat.count('$62.50')==16 and flat.count('Cash')==4 and 'Check' in flat and 'Total paid out of the pot' in flat and 'SKINS BY HOLE' in flat and ('No skin on' in flat) and 'every hole is in' in flat,flat[:1500])
    check('no index, e-mail or GHIN on the sheet','20.0' not in flat and '@' not in flat and 'GHIN' not in flat and 'Index' not in flat,flat[:300])
    # ---- 7. closed → Final; the link from the event's skins card
    g=await hub.evaluate("()=>{ "+T+" ev.status='final'; golfSave(ev); render(); return ("+PAGE+")(); }")
    check('scoring closed on the round: the page reads Final',g['chip']=='Final' and not g['prov'],g['chip'])
    r=await hub.evaluate("()=>{ "+T+" view.geid=ev.id; view.getab='board'; go('golf'); const l=document.querySelector('[data-skpage]'); if(!l) return null; const tx=l.textContent; l.click(); return {tx, page:view.page, tab:view.ttab, on:!!document.querySelector('[data-skins]')}; }")
    check('the event’s skins card links to the page',r and 'skins payout page' in r['tx'] and r['page']=='tournament' and r['tab']=='skins' and r['on'],json.dumps(r))
    # ---- 8. a phone
    await hub.set_viewport_size({'width':390,'height':844}); await hub.wait_for_timeout(300)
    r=await hub.evaluate("()=>({wide:document.documentElement.scrollWidth>document.documentElement.clientWidth+1, on:!!document.querySelector('[data-skins]'), sel:document.querySelectorAll('[data-skpd]').length})")
    check('on a phone the page does not overflow sideways',r['on'] and not r['wide'] and r['sel']==16,json.dumps(r))
    if os.environ.get('SHOT'):
      await hub.screenshot(path=os.environ['SHOT']+'/skpay-phone.png',full_page=True); await hub.set_viewport_size({'width':1280,'height':900}); await hub.wait_for_timeout(300); await hub.screenshot(path=os.environ['SHOT']+'/skpay-desk.png',full_page=True); open(os.environ['SHOT']+'/skpay.pdf','wb').write(base64.b64decode(d['b']))
    await hub.set_viewport_size({'width':1280,'height':900})
    # ---- 9. no pot: the skins without money; removed: no tab
    g=await hub.evaluate("()=>{ "+T+" ev.sides[0].pot=0; render(); return ("+PAGE+")(); }")
    check('with no pot set the page lists the skins and no money, and offers Set the pot',g['kpis'][0][1]=='—' and all(u['cells'][2]=='—' and u['sel'] is None for u in g['units']) and 'Set the pot' in g['head'] and '$' not in ' '.join(' '.join(h) for h in g['holes']),json.dumps([g['kpis'],g['units'][:1]]))
    r=await hub.evaluate("()=>{ "+T+" ev.sides=[]; render(); return {tabs:[...document.querySelectorAll('.tabs .tab')].map(b=>b.dataset.tab), on:document.querySelector('.tabs .tab.on').dataset.tab}; }")
    check('skins removed from the round: the tab is gone and the page falls back to the Overview','skins' not in r['tabs'] and r['on']=='overview',json.dumps(r))
    check('no script errors',not e1,e1)
    await b.close()
  print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
asyncio.run(main())
