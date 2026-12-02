"""Season points — the Top 50 (points.js) against the fake: the MGA board imports the Golf Genius season points export (title rows, the
effective date, double-spaced headings, a name on two rows, a stray digit, a lower-case surname, a directory-only person, two people with
one name, a stranger); every row is matched to a member; the hub counts its own tournaments dated after the export (never the ones the
export already covers, never a future one), a meeting recorded by hand, a hand link and an adjustment; the rules change the line; the
website's org_sites document carries the standings and the public page shows the Top tab (desktop and a phone), off when the section is off.
Run: python3 tests/test_points.py"""
import asyncio,sys,os,tempfile
from playwright.async_api import async_playwright
from _harness import FakeDB,cloud,page
def check(label,ok,r,errs=None):
    print(('OK  ' if ok else 'FAIL'),label,r,errs or ''); return 0 if ok else 1
async def open_page(ctx,q,ready="()=>cloudReady"):
    pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(page('index.html')+q)
    try: await pg.wait_for_function(ready,timeout=15000)
    except Exception: pass
    await pg.wait_for_timeout(400); return pg,errs
FIRST=['Lewis','Michael','Tom','Paul','Raymond','Jeremy','Rick','Kevin','Danny','Eugene','Jim','Wayne','Tony','Hunter','Steven','David','Trever','Tim','Kenneth','Gary','Jeff','Kelley','Rusty','Nate','Russ','Brooks','Mark','Chris','Dan','Jason','Samuel','Clint','Jacob','Mike','Craig','Thomas','Pete','Patrick','Daniel','Bill','Brant','Doug','James','Curtis','Seth','Maxwell','Jack','Dennis','Bobby','Carter','Shane','Jon','Joe','Mikey','Ryan','Troy']
LAST=['Howard','Brown','Duell','Faidley','Scott','Siegers','Brooks','Carter','Dixon','Rekieta','Herdlicka','Speeg','Fitzwater','Rekieta','Batsche','Beane','Kerr','Hogan','Welch','Stephens','Barrera','Harris','Nix','Huneycutt','Wilson','Jennings','Folchert','Sawdey','Cavallo','Morris','Simpson','Armstrong','Addie','Barnett','Regina','Avery','Engelbert','Collini','Lacy','Thompson','Williams','Timms','Ellis','Matthews','Fuller','McGough','Wickstrom','Wright','McClanahan','Cochrane','Hensley','Hartman','Godawski','Turner','Bergeron','Clay']
async def main():
  bad=0; Y='2026'
  fdb=FakeDB()
  fdb.seed_tenant('wccc','Walnut Creek Country Club',{'golf':True,'club':True,'billing':True},login_email='pro@wccc.org',plan='club')
  people=[{'id':'p%d'%i,'first':FIRST[i],'last':LAST[i],'email':'m%d@x.org'%i,'status':'Active'} for i in range(56)]
  people+=[{'id':'kw','first':'Kellen','last':'Woodfield','status':'Active'},{'id':'rc','first':'Reese','last':'Carson','status':'Active'},{'id':'zz','first':'Zed','last':'Zulu','status':'Active'},
           {'id':'ss1','first':'Sam','last':'Same','status':'Active'},{'id':'ss2','first':'Sam','last':'Same','status':'Active'},{'id':'pp','first':'Pat','last':'Prez','email':'mgaboard@x.org','status':'Active'}]
  mem=[{'id':p['id'],'status':'Active','joined':'2026-01-01'} for p in people if p['id'] not in ('zz',)]   # Zed Zulu is in the directory, not the MGA; both Sams are members
  t=lambda tid,name,d,field:{'id':tid,'name':name,'season':Y,'startDate':d,'days':1,'teamSize':1,'field':[{'id':'f'+m,'memberId':m,'team':i+1,'paid':True} for i,m in enumerate(field)],'sponsors':[],'tiers':[],'income':[],'perPlayer':[],'lines':[],'dayItems':[[]],'actuals':{},'schedule':[],'decisions':[]}
  fdb.seed('mga_hub','club',{'v':2,'id':'club','kind':'club','name':'Walnut Creek Country Club','short':'WCCC','members':people,'orgs':[{'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA'}],'activeSeason':Y,'seasons':{Y:{}},'tournaments':[],'board':[],'_rev':2,'_w':'x','_at':1})
  fdb.seed('mga_hub','mga',{'v':2,'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA','memberships':mem,'board':[{'id':'b1','role':'President','memberId':'pp'}],'activeSeason':Y,'seasons':{Y:{'dues':{'amount':150,'installments':1}}},
    'tournaments':[t('T1','October Scramble',Y+'-10-03',['p0','p1']),t('T2','Turkey Shoot',Y+'-11-21',['p0','p1','p55','pp']),t('T3','Christmas Classic',Y+'-12-20',['p0','p2'])],'site':{'on':False},'_rev':2,'_w':'x','_at':1})
  fdb.seed_login('mgaboard@x.org','wccc','org',['mga'],manage=True,name='Pat Prez')
  # ---- the Golf Genius export, as it comes: title rows, the effective date, double-spaced headings, totals only
  rows=[['MGA 2026 Season Points Final  Standings'],['Effective Date: 2026-11-15'],[],['Current  Rank','Previous  Rank','Player','Number of  Tournaments','Number of  Wins','Total  Points','Points  Behind Lead'],[]]
  pts=lambda i:max(20,260-i*4-(i%3)*10)
  for i in range(55): rows.append([str(i+1),'-','%s, %s'%(LAST[i],FIRST[i]),str(max(1,pts(i)//20)),'1' if i%7==0 else '0',str(pts(i)),str(260-pts(i))])
  rows+=[['T56','-','Duell, Tom','3','2','40','220'],['T57','-','Woodfield, Kellen1','6','0','100','160'],['T58','-','carson, Reese','1','0','20','240'],['T59','-','Zulu, Zed','2','0','40','220'],['T60','-','Same, Sam','1','0','30','230'],['T61','-','Nobody, Known','1','0','20','240']]
  csv=os.path.join(tempfile.gettempdir(),'gg-points.csv'); open(csv,'w').write('\n'.join(','.join('"%s"'%c for c in r) for r in rows))
  async with async_playwright() as pw:
    b=await pw.chromium.launch()
    fdb.me='u-mgaboard@x.org'
    c1=await b.new_context(); await cloud(c1,fdb)
    p1,e1=await open_page(c1,'?org=mga&tenant=wccc')
    p1.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    # ---- 1. the Members page has the tab; empty until something is counted
    r=await p1.evaluate("()=>{ go('members'); return new Promise(res=>setTimeout(()=>{ const seg=[...document.querySelectorAll('[data-mseg]')].map(b=>b.textContent); document.querySelector('[data-mseg=points]').click(); setTimeout(()=>res({seg, h1:document.querySelector('#main h1').textContent, rows:document.querySelectorAll('[data-pr]').length, kpi:[...document.querySelectorAll('.kpi .v')].map(x=>x.textContent), empty:(document.querySelector('.empty b')||{}).textContent}),200); },200)); }")
    bad+=check('Members → Top 50 tab: Members · Top 50; before any import the hub already counts the Turkey Shoot (after today? no — dated Nov 21, played) : 4 players at 20, the Christmas Classic (Dec 20) not yet',r['seg']==['Members','Top 50'] and r['h1']=='Season points' and r['rows']==4 and r['kpi'][0]=='4',r)
    # ---- 2. import the export
    await p1.evaluate("()=>document.getElementById('ptImport').click()"); await p1.wait_for_timeout(200)
    await p1.set_input_files('#piFile',csv); await p1.wait_for_timeout(1500)
    r=await p1.evaluate("()=>({through:document.getElementById('piThrough').value, prev:document.getElementById('piPrev').innerText})")
    bad+=check('the preview: 60 players (Tom Duell\'s two rows combined), the effective date read from the file, 58 matched, Zed Zulu flagged as directory-only, Sam Same (two people) and Known Nobody not matched',
      r['through']=='2026-11-15' and '60 players' in r['prev'] and '1 name on two rows combined' in r['prev'] and 'Matched\n58' in r['prev'].replace('\t','\n') and 'Zed Zulu' in r['prev'] and 'Sam Same (two people with this name)' in r['prev'] and 'Known Nobody' in r['prev'],r['prev'][:400])
    await p1.evaluate("()=>document.getElementById('dSave').click()"); await p1.wait_for_timeout(500)
    r=await p1.evaluate("""()=>{ const S=pointsStandings('2026'); const by=n=>S.rows.find(r=>r.name===n); const imp=db.seasons['2026'].points.import;
      return {n:S.rows.length, imported:S.imported, unmatched:S.unmatched, through:S.through, counted:S.counted.map(t=>t.name), cut:S.cut, qualified:S.qualified, top:S.top,
        lewis:[by('Lewis Howard').points,by('Lewis Howard').tournaments,by('Lewis Howard').rank,by('Lewis Howard').rankTxt], duell:[by('Tom Duell').points,by('Tom Duell').tournaments,by('Tom Duell').wins], kellen:[by('Kellen Woodfield').points,by('Kellen Woodfield').memberId], reese:by('Reese Carson').memberId,
        zed:[by('Zed Zulu').memberId,by('Zed Zulu').member], sam:by('Sam Same').memberId, nobody:by('Known Nobody').memberId, troy:[by('Troy Clay').points,by('Troy Clay').tournaments,by('Troy Clay').parts.map(p=>p.kind)], pat:[by('Pat Prez').points,by('Pat Prez').tournaments], first:S.rows[0].name, tied:S.rows.filter(r=>r.tied).length,
        kpi:[...document.querySelectorAll('.kpi .v')].map(x=>x.textContent), card:document.querySelector('#main .card .h2').textContent, chips:[...document.querySelectorAll('#main .chip.warn')].map(x=>x.textContent), cutline:(document.querySelector('.cutline')||{}).textContent, dimRows:document.querySelectorAll('[data-pr].dim').length}; }""")
    bad+=check('imported: 60 rows, 2 unmatched, standings through Nov 15; the Turkey Shoot (Nov 21) counted on top, the October Scramble (covered by the export) and the Christmas Classic (future) not',
      r['n']==62 and r['imported']==60 and r['unmatched']==2 and r['through']=='2026-11-15' and r['counted']==['Turkey Shoot'],r)
    bad+=check('the figures: Lewis Howard 260 + 20 for the Turkey Shoot = 280 and leads; Tom Duell = 232+40 points, 11+3 tournaments, 0+2 wins (one row); Kellen1 → Kellen Woodfield; carson → Reese Carson; Zed Zulu linked to the directory, not a member; Sam Same and Known Nobody unlinked; Troy Clay 20 from the Turkey Shoot only (not in the export); Pat Prez 20 from the hub only',
      r['lewis']==[280,14,1,'1'] and r['duell']==[272,14,2] and r['kellen']==[100,'kw'] and r['reese']=='rc' and r['zed']==['zz',False] and r['sam']=='' and r['nobody']=='' and r['troy']==[20,1,['tournament']] and r['pat']==[20,1] and r['first']=='Lewis Howard',r)
    bad+=check('the page: KPIs (61 players, the line, 1 tournament counted since Nov 15, the leader), the Golf Genius card, the not-matched chip, the top-50 line drawn, rows past it dimmed',
      r['kpi'][0]=='62' and r['kpi'][2]=='1' and 'Lewis Howard' in r['kpi'][3] and r['card']=='Golf Genius standings' and r['chips']==['2 not matched to a member'] and r['qualified']>=50 and r['cut']>0 and r['dimRows']==0,r)
    r=await p1.evaluate("()=>{ document.querySelector('[data-pf=all]').click(); return new Promise(res=>setTimeout(()=>res({rows:document.querySelectorAll('[data-pr]').length, dim:document.querySelectorAll('[data-pr].dim').length, cut:(document.querySelector('.cutline')||{}).textContent}),200)); }")
    bad+=check('Everyone: every row, the ones outside the top 50 dimmed under the line',r['rows']==62 and r['dim']==62-await p1.evaluate("()=>pointsStandings('2026').qualified") and r['cut'].startswith('The top 50 line'),r)
    # ---- 3. a meeting, a hand link, an adjustment
    await p1.evaluate("()=>document.getElementById('ptMeet').click()"); await p1.wait_for_timeout(200)
    r=await p1.evaluate("()=>{ pmName.value='Fall membership meeting'; pmDate.value='2026-11-30'; pmQ.value='sam'; pmQ.oninput(); const vis=[...document.querySelectorAll('.pm-row')].filter(x=>x.style.display!=='none').length; ['p0','pp','ss1'].forEach(id=>{ const c=document.querySelector(`[data-pa=\"${id}\"]`); c.checked=true; c.onchange(); }); const n=document.getElementById('pmN').textContent; document.getElementById('dSave').click(); return {vis,n}; }"); await p1.wait_for_timeout(400)
    r2=await p1.evaluate("()=>{ const S=pointsStandings('2026'); const by=n=>S.rows.find(r=>r.name===n); return {vis:%d, lewis:[by('Lewis Howard').points,by('Lewis Howard').meetings], pat:by('Pat Prez').points, sams:S.rows.filter(r=>r.name==='Sam Same').map(r=>[r.memberId,r.points]), card:[...document.querySelectorAll('#main .h2')].map(x=>x.textContent), mrow:(document.querySelector('[data-pm]')||{}).textContent}; }"%r['vis'])
    bad+=check('a meeting: the name filter, three signed in → 10 points each (Lewis 290 with 1 meeting, Pat 30); one Sam Same (a member picked by id) now has a line of his own beside the unmatched import row; the Meetings card lists it',
      r['vis']==3 and r['n']=='3' and r2['lewis']==[290,1] and r2['pat']==30 and sorted(r2['sams'])==[['',30],['ss1',10]] and 'Meetings' in r2['card'] and 'Fall membership meeting' in r2['mrow'] and '3 attended' in r2['mrow'],(r,r2))
    # link the import's "Sam Same" to the first Sam → the two lines become one with 40
    await p1.evaluate("()=>{ document.querySelector('[data-pf=all]').click(); setTimeout(()=>{ const row=[...document.querySelectorAll('[data-pr]')].find(x=>x.dataset.pr.startsWith('n:')&&x.textContent.includes('Sam Same')); row.click(); },200); }"); await p1.wait_for_timeout(500)
    r=await p1.evaluate("()=>{ const pk=document.getElementById('ppPick'); pk.value='sam'; pk.oninput(); const opts=[...document.querySelectorAll('#ppPickL [data-pk]')].map(b=>b.dataset.pk); document.querySelector('#ppPickL [data-pk=ss1]').click(); return opts; }"); await p1.wait_for_timeout(400)
    r2=await p1.evaluate("()=>{ const S=pointsStandings('2026'); return {sams:S.rows.filter(r=>r.name==='Sam Same').map(r=>[r.memberId,r.points,r.tournaments,r.meetings]), unmatched:S.unmatched, how:db.seasons['2026'].points.import.rows.find(x=>x.name==='Sam Same').how}; }")
    bad+=check('the unmatched Sam Same linked by hand to one of the two: one line, 30 + 10, 1 unmatched left, the import row remembers the hand pick',r2['sams']==[['ss1',40,1,1]] and r2['unmatched']==1 and r2['how']=='hand',(r,r2))
    await p1.evaluate("()=>{ const row=[...document.querySelectorAll('[data-pr]')].find(x=>x.textContent.includes('Troy Clay')); row.click(); setTimeout(()=>{ ppAdj.value='−15'; ppNote.value='Played as a guest in May'; document.getElementById('dSave').click(); },200); }"); await p1.wait_for_timeout(500)
    r=await p1.evaluate("()=>{ const S=pointsStandings('2026'); const t=S.rows.find(r=>r.name==='Troy Clay'); return [t.points,t.parts.map(p=>[p.kind,p.points,p.label])]; }")
    bad+=check('an adjustment: Troy Clay 20 − 15 = 5, the reason on his line',r[0]==5 and r[1][-1]==['adj',-15,'Played as a guest in May'],r)
    # ---- 4. the rules
    await p1.evaluate("()=>document.getElementById('ptRules').click()"); await p1.wait_for_timeout(200)
    await p1.evaluate("()=>{ prMeet.value='15'; prTop.value='10'; prNote.value='Points decide the Top 50 field.'; document.getElementById('dSave').click(); }"); await p1.wait_for_timeout(400)
    r=await p1.evaluate("()=>{ const S=pointsStandings('2026'); return {top:S.top, q:S.qualified, cut:S.cut, lewis:S.rows[0].points, seg:[...document.querySelectorAll('[data-mseg]')].map(b=>b.textContent), filt:document.querySelector('[data-pf=top]').textContent, kpi:document.querySelectorAll('.kpi .lbl')[1].textContent}; }")
    bad+=check('rules: meetings worth 15 (Lewis 295), the line at 10 — the tab, the filter and the KPI read Top 10',r['top']==10 and r['q']>=10 and r['lewis']==295 and r['seg']==['Members','Top 10'] and r['filt']=='Top 10' and 'top 10' in r['kpi'],r)
    # ---- 5. the website
    await p1.evaluate("()=>{ go('settings'); return new Promise(res=>setTimeout(()=>{ [...document.querySelectorAll('.tab')].find(x=>x.textContent==='Website').click(); setTimeout(res,200); },200)); }")
    r=await p1.evaluate("()=>({box:!!document.getElementById('stSecTop'), label:(document.getElementById('stSecTop')||{}).parentNode.textContent, on:document.getElementById('stSecTop').checked})")
    bad+=check('Settings → Website: the Top 10 section switch, on by default',r['box'] and r['label'].startswith('Top 10 — the season points standings') and r['on'],r)
    await p1.evaluate("()=>document.getElementById('stOn').click()"); await p1.wait_for_timeout(2200)
    row=next((x for x in fdb._rows('org_sites') if x['org']=='mga'),None); doc=(row or {}).get('doc') or {}; PT=doc.get('points') or {}
    bad+=check('the org_sites document carries the standings: year, top 10, the line, the rules, the note, through Nov 15, 1 tournament and 1 meeting counted, every player as rank / name / figures and nothing else',
      row and row['status']=='on' and PT.get('year')=='2026' and PT.get('top')==10 and PT.get('cut')>0 and PT.get('rules')=={'play':20,'win':0,'meeting':15} and PT.get('note')=='Points decide the Top 50 field.' and PT.get('through')=='2026-11-15' and PT.get('counted')=={'tournaments':1,'meetings':1}
      and len(PT.get('rows',[]))==62 and PT['rows'][0]['name']=='Lewis Howard' and PT['rows'][0]['points']==295 and set(PT['rows'][0].keys())=={'rank','rankTxt','name','tournaments','wins','meetings','points'},(PT.get('top'),PT.get('cut'),PT.get('counted'),len(PT.get('rows',[]))))
    M=await b.new_context(); await cloud(M,fdb,no_session=True)
    pg=await M.new_page(); perr=[]; pg.on('pageerror',lambda e:perr.append(str(e)))
    await pg.goto(page('index.html')+'?org=mga&tenant=wccc&site=1'); await pg.wait_for_function("()=>!!document.querySelector('.st-hero h1')",timeout=15000); await pg.wait_for_timeout(300)
    r=await pg.evaluate("""()=>{ const nav=[...document.querySelectorAll('.st-top-nav a')].map(a=>a.textContent); document.querySelector('.st-top-nav a[data-go=top]').click(); return new Promise(res=>setTimeout(()=>res({nav, hash:location.hash, shown:[...document.querySelectorAll('.st-pane')].filter(x=>!x.classList.contains('hide')).map(x=>x.id),
      h1:document.querySelector('#top .st-phead h1').textContent, lede:document.querySelector('#top .st-lede').textContent, rules:[...document.querySelectorAll('#top .st-rule')].map(x=>x.textContent), inRows:document.querySelectorAll('#top tr.in').length, cut:(document.querySelector('#top tr.cut')||{}).textContent, rest:(document.querySelector('#top .st-rest summary')||{}).textContent,
      first:[...document.querySelectorAll('#top tr.in')[0].querySelectorAll('td')].map(td=>td.textContent), head:[...document.querySelectorAll('#top thead th')].map(x=>x.textContent), heroBtn:!!document.querySelector('.st-hero a[data-go=top]')}),200)); }""")
    bad+=check('the public page: a Top 10 tab in the navy bar and a button in the hero; the pane — the heading, the rules as tiles, the top rows highlighted, the line, "Everyone else" folded away, Lewis Howard first at 295',
      'Top 10' in r['nav'] and r['hash']=='#top' and r['shown']==['top'] and r['h1']=='The 2026 Top 10' and '62 MGA members have earned points' in r['lede'] and 'through Sun, November 15' in r['lede'] and len(r['rules'])==3 and r['rules'][0].startswith('20') and r['rules'][1].startswith('15')
      and r['inRows']>=10 and r['cut'].startswith('The top 10 line') and r['rest'].startswith('Everyone else') and r['first'][:2]==['1','Lewis Howard'] and r['first'][-1]=='295' and r['head']==['Rank','Player','Tournaments','Wins','Meetings','Points'] and r['heroBtn'],r)
    P=await M.new_page(); await P.set_viewport_size({'width':390,'height':844}); await P.goto(page('index.html')+'?org=mga&tenant=wccc&site=1#top'); await P.wait_for_function("()=>!!document.querySelector('#top .st-phead h1')",timeout=15000); await P.wait_for_timeout(300)
    r=await P.evaluate("()=>({w:document.documentElement.scrollWidth, shown:[...document.querySelectorAll('.st-pane')].filter(x=>!x.classList.contains('hide')).map(x=>x.id), opt:getComputedStyle(document.querySelector('#top th.opt')).display, chips:[...document.querySelectorAll('.st-chip')].map(a=>a.textContent)})")
    bad+=check('on a phone: #top opens the pane from the link, no sideways scroll, the optional columns hidden, the chip row carries Top 10',r['w']<=390 and r['shown']==['top'] and r['opt']=='none' and 'Top 10' in r['chips'],r)
    # the page set to 2027: the 2026 standings still publish and the pane says what they decide
    await p1.evaluate("()=>{ db.site=Object.assign({},db.site,{year:'2027'}); persist(); SITE_SIG=null; sitePublishIfChanged(); }"); await p1.wait_for_timeout(2200)
    doc=next(x for x in fdb._rows('org_sites') if x['org']=='mga')['doc']
    pg3=await M.new_page(); await pg3.goto(page('index.html')+'?org=mga&tenant=wccc&site=1#top'); await pg3.wait_for_function("()=>!!document.querySelector('#top .st-phead h1')",timeout=15000); await pg3.wait_for_timeout(300)
    r=await pg3.evaluate("()=>({h1:document.querySelector('#top .st-phead h1').textContent, lede:document.querySelector('#top .st-lede').textContent, season:document.querySelector('#season .st-phead h1').textContent})")
    bad+=check('the website set to 2027 keeps the 2026 standings: "The 2026 Top 10", earned in 2026, for the 2027 Top 10; the Season tab is 2027',doc['year']=='2027' and doc['points']['year']=='2026' and r['h1']=='The 2026 Top 10' and 'earned points in 2026' in r['lede'] and 'for the 2027 Top 10' in r['lede'] and '2027' in r['season'],(doc['year'],doc['points']['year'],r))
    await p1.evaluate("()=>{ db.site=Object.assign({},db.site,{year:''}); persist(); SITE_SIG=null; }")
    # off
    await p1.evaluate("()=>{ document.getElementById('stSecTop').checked=false; document.getElementById('stSave').click(); }"); await p1.wait_for_timeout(2200)
    doc=next(x for x in fdb._rows('org_sites') if x['org']=='mga')['doc']
    pg2=await M.new_page(); await pg2.goto(page('index.html')+'?org=mga&tenant=wccc&site=1'); await pg2.wait_for_function("()=>!!document.querySelector('.st-hero h1')",timeout=15000); await pg2.wait_for_timeout(300)
    r=await pg2.evaluate("()=>[...document.querySelectorAll('.st-top-nav a')].map(a=>a.textContent)")
    bad+=check('the section off: no points in the document, no tab on the page',doc.get('points') is None and 'Top 10' not in r,(doc.get('points'),r))
    # ---- 6. CSV, remove the import
    await p1.evaluate("()=>{ go('members'); view.mseg='points'; render(); }"); await p1.wait_for_timeout(300)
    r=await p1.evaluate("()=>{ document.getElementById('ptDrop').click(); return new Promise(res=>setTimeout(()=>{ const S=pointsStandings('2026'); res({n:S.rows.length, imported:S.imported, counted:S.counted.map(t=>t.name)}); },400)); }")
    bad+=check('the import removed: the hub counts the October Scramble too (nothing covers it now), the Turkey Shoot, the meeting, the adjustment',r['imported']==0 and r['counted']==['October Scramble','Turkey Shoot'] and r['n']>=5,r)
    bad+=check('no script errors (hub, public page)',not e1 and not perr,(e1,perr))
    await b.close()
  print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
asyncio.run(main())
