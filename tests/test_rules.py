"""The handicap tee, the tee box challenge, the all-tee scorecard, the rules sheet, the pairings sheet and the e-mail to the field.
Run: python3 tests/test_rules.py
Local mode: a four-man scramble / shamble for 24 players on Pecan — the tee handicaps are figured from set in one place (the Field
step, the event's details, Tournament details) and reaching every player; the tee box challenge typed in words, refused when it does
not add up to a nine; scorecards with every challenge tee's yardages and no rule over Scorer / Attest; the rule sheet read as sections;
the format in words from the round's event; the rules sheet and the pairings sheet as PDFs (names only).
The fake: E-mail pairings & rules — one message per player with an address, their own start on top, the PDF attached, logged as a notice."""
import asyncio,sys,json,base64,subprocess,tempfile,os
from playwright.async_api import async_playwright
from _harness import local,page,FakeDB,cloud
RULES="""SPECIAL HOLES
Holes #1 & #18 - Round Robin: Players alternate shots in rotation until the ball is holed. Record one team score.
Hole #7 - Worst Drive: Use the team's worst drive, then complete the hole as a scramble.
MULLIGANS & CONTESTS
One mulligan per player. Mulligans may not be used for contests.
PRO SHOP PAIRINGS | HAVE FUN!"""
BUILD="""(rules)=>{ const t=newTournament({season:Y(),name:'Fall Bash',days:1,startDate:Y()+'-12-12',venue:'',teamSize:4}); t.course='pecan'; t.rules=rules; db.tournaments.push(t);
  const ids=(typeof window.__ids!=='undefined'&&window.__ids)||null;
  for(let i=0;i<24;i++){ const id=ids?ids[i]:'m'+i; if(!ids){ CLUB.members.push({id,first:'P'+String(i).padStart(2,'0'),last:'Player',hcp:String(((i*37)%260)/10),status:'Active'}); db.memberships.push({id,status:'Active',joined:'',notes:''}); } t.field.push({id:uid(),memberId:id,team:Math.floor(i/4)+1,paid:true,skins:false,answers:{}}); }
  t.rounds=defaultRounds(t); Object.assign(t.rounds[0],{game:'split',format:'split',front:'scramble',back:'shamble',count:2,teamSize:4,scoring:'net'});
  ensureTournamentScoring(t); const ev=roundEvent(t.rounds[0]); ev.allow={shamble2of4:50}; ev.defaultTee='Blue'; syncRoundEvent(t,ev); evPlayers(ev).forEach(x=>{ x.p.tee='White'; });
  ev.flights={count:1,names:['A'],plan:{A:{start:'shotgun',at:'10:00',course:'pecan',hole:1,gap:8,first:'08:30'}},courseOf:{A:'pecan'},unit:'team',basis:'index',perGroup:4,groupSize:4};
  const byT={}; ev.pool.forEach(p=>{ p.flight='A'; (byT[p.team]=byT[p.team]||[]).push(p); }); ev.pool=[];
  Object.keys(byT).sort((a,b)=>+a.slice(1)-+b.slice(1)).forEach((k,i)=>{ ev.groups.push({id:uid(),code:'G'+(i+1)+'XQZ',label:'Pecan '+(i+1),course:'pecan',startHole:i+1,teeTime:'',players:byT[k].slice().reverse()}); });
  persist(); view.geid=ev.id; view.getab='field'; go('golf'); return {n:evPlayers(ev).length, groups:ev.groups.length}; }"""
T="const t=db.tournaments.find(x=>x.name==='Fall Bash'), ev=roundEvent(t.rounds[0]);"
def pdf_text(b64):
  f=tempfile.NamedTemporaryFile(suffix='.pdf',delete=False); f.write(base64.b64decode(b64)); f.close()
  out=subprocess.run(['pdftotext','-layout',f.name,'-'],capture_output=True,text=True).stdout; os.unlink(f.name); return ' '.join(out.split())
async def main():
  bad=0
  def check(name,cond,info=''):
    nonlocal bad; print(('OK   ' if cond else 'FAIL ')+name,'' if cond else info); bad+=(not cond)
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1280,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await local(pg); await pg.goto(page('index.html')+'?org=mga'); await pg.wait_for_timeout(600)
    r=await pg.evaluate(BUILD,RULES)
    check('24 players in six groups of four',r['n']==24 and r['groups']==6,json.dumps(r))
    # ---- 1. the Field step: one control sets the tee for everyone
    r=await pg.evaluate("()=>{ "+T+""" const sel=document.getElementById('gfTee'), was=sel.value, opts=[...sel.options].map(o=>o.value), ch0=hcpOf(ev,ev.groups[0].players[0],ev.groups[0]).ch;
      sel.value='Gold'; sel.onchange(); const tees=[...new Set(evPlayers(ev).map(x=>x.p.tee))], ch1=hcpOf(ev,ev.groups[0].players[0],ev.groups[0]).ch, toastTxt=document.getElementById('toast').textContent, col=[...new Set([...document.querySelectorAll('[data-fp]')].map(x=>x.children[4].textContent))];
      return {was, opts, tees, dt:ev.defaultTee, ht:t.hcpTee, ch0, ch1, toastTxt, col, now:document.getElementById('gfTee').value}; }""")
    check('the Field step shows the tee the players are on (White — the stale Default tee said Blue) and lists the course’s tees',r['was']=='White' and r['opts'][:2]==['Gold','Blue'] and 'Red' in r['opts'],json.dumps(r))
    check('choosing Gold moves all 24, the event’s default and the tournament’s setting; the course handicaps follow; the toast says so',
      r['tees']==['Gold'] and r['dt']=='Gold' and r['ht']=='Gold' and r['ch1']>r['ch0'] and 'Handicaps now from the Gold tees — 24 players' in r['toastTxt'] and r['col']==['Gold'] and r['now']=='Gold',json.dumps(r))
    r=await pg.evaluate("()=>{ "+T+""" document.querySelector('#toast button').click(); return {tees:[...new Set(evPlayers(ev).map(x=>x.p.tee))], dt:ev.defaultTee, has:'hcpTee' in t}; }""")
    check('Undo puts every player, the default and the tournament back',r['tees']==['White'] and r['dt']=='Blue' and not r['has'],json.dumps(r))
    r=await pg.evaluate("()=>{ "+T+""" ev.groups[0].players[0].tee='Red'; render(); const sel=document.getElementById('gfTee'), mixed=sel.value===''&&sel.options[0].textContent==='Mixed'; ev.groups[0].players[0].tee='White'; render(); return {mixed}; }""")
    check('players on different tees read Mixed',r['mixed'],json.dumps(r))
    # ---- 2. the event's details: the tee is the field's, not just the next player's
    r=await pg.evaluate("()=>{ "+T+""" editEvent(ev); const f=document.getElementById('geT'), lbl=f.parentElement.querySelector('.lbl').textContent, shown=f.value; f.value='Blue'; document.getElementById('geCnt').value='2'; document.getElementById('dSave').click();
      return {lbl, shown, tees:[...new Set(evPlayers(ev).map(x=>x.p.tee))], dt:ev.defaultTee, ht:t.hcpTee, rc:t.rounds[0].count, ec:ev.count}; }""")
    check('Event details reads Tees for handicaps, opens on White, and Blue reaches every player; the round keeps what its event was set to',
      r['lbl']=='Tees for handicaps' and r['shown']=='White' and r['tees']==['Blue'] and r['dt']=='Blue' and r['ht']=='Blue' and r['rc']==2 and r['ec']==2,json.dumps(r))
    # ---- 3. Tournament details: the handicap tee and the tee box challenge
    r=await pg.evaluate("()=>{ "+T+""" go('tournament',{tid:t.id,ttab:'overview'}); editTournament(t); const tee=document.getElementById('eHcpTee'), shown=tee.value;
      document.getElementById('eMix').value='1 gold, 3 red, 3 white, 3 blue'; document.getElementById('dSave').click(); const refused=document.getElementById('drawer').classList.contains('show'), why=document.getElementById('toast').textContent, none=!t.teeMix;
      document.getElementById('eMix').value='1 gold 3 red 3 white and two blue'; tee.value='White'; document.getElementById('dSave').click();
      return {shown, refused, why, none, mix:t.teeMix, ht:t.hcpTee, tees:[...new Set(evPlayers(ev).map(x=>x.p.tee))], dt:ev.defaultTee, line:(document.getElementById('tTeeLine')||{}).textContent, heads:[...document.querySelectorAll('#tbody .lbl')].map(x=>x.textContent), bold:[...document.querySelectorAll('#tbody li b')].map(x=>x.textContent), btn:!!document.getElementById('tRulesPdf')}; }""")
    check('a challenge that adds up to ten holes is refused with the reason',r['refused'] and 'add up to 10 holes' in r['why'] and r['none'],json.dumps(r))
    check('“1 gold 3 red 3 white and two blue” is read as 1 Gold, 3 Red, 3 White, 2 Blue on each nine; White from Tournament details reaches every player',
      r['shown']=='Blue' and r['mix']=={'per':'nine','tees':[{'name':'Gold','n':1},{'name':'Red','n':3},{'name':'White','n':3},{'name':'Blue','n':2}],'track':True} and r['ht']=='White' and r['tees']==['White'] and r['dt']=='White',json.dumps(r))   # a new challenge starts tracked on live scoring (tests/test_teebox.py)
    check('the Overview says the tee and the challenge, shows the rule sheet in its sections with the rule names in bold, and offers the rules sheet',
      'Handicaps from the White tees' in r['line'] and '1 Gold, 3 Red, 3 White, 2 Blue' in r['line'] and 'SPECIAL HOLES' in r['heads'] and 'MULLIGANS & CONTESTS' in r['heads'] and 'Hole #7 - Worst Drive:' in r['bold'] and r['btn'],json.dumps(r))
    # ---- 4. the scorecard: every tee box of the challenge, strokes from one tee, no rule over the signatures
    r=await pg.evaluate("()=>{ "+T+""" const pub=publicEvent(ev), g=ev.groups[0], d=document.createElement('div'); d.innerHTML=printCardHTML(ev,pub,g,g.players[0].team,{tees:'all'});
      const yd=[...d.querySelectorAll('tr.yd th')].map(x=>x.textContent.replace(/\\s+/g,' ').trim()), gold1=d.querySelector('tr.yd td').textContent, notes=d.querySelector('.notes').textContent.replace(/\\s+/g,' '), sub=d.querySelector('tr.pr th span').textContent;
      d.innerHTML=printCardHTML(ev,pub,g,g.players[0].team,{tees:'played'}); const yd2=[...d.querySelectorAll('tr.yd th')].map(x=>x.textContent.trim());
      d.innerHTML=printCardHTML(ev,pub,g,g.players[0].team); const yd3=d.querySelectorAll('tr.yd').length;
      printScorecards(ev); const y=document.getElementById('pcY'), def=y.value, o=[...y.options].map(x=>x.textContent); closeDrawer();
      return {yd, gold1, notes, sub, yd2, yd3, def, o, sig:/\\.pc \\.sig span\\{[^}]*border-top/.test(PRINT_CSS)}; }""")
    check('the card carries Gold, Blue, White and Red with how many holes a nine each, the Gold yardage, and the challenge in its notes; strokes are said to be from White',
      r['yd']==['Gold × 1 a nine','Blue × 2 a nine','White × 3 a nine','Red × 3 a nine'] and r['gold1']=='457' and 'Tee boxes on each nine: 1 Gold · 3 Red · 3 White · 2 Blue' in r['notes'] and 'strokes are from the White tees' in r['notes'] and r['sub'].startswith('Hcp from White'),json.dumps(r))
    check('“Only the tees handicaps are figured from” prints the one row; the print drawer starts on every tee box when there is a challenge',r['yd2']==['White'] and r['yd3']==1 and r['def']=='all' and '1 Gold, 3 Red, 3 White, 2 Blue' in r['o'][0],json.dumps(r))
    check('no rule is drawn over Scorer / Attest — the card’s own line is enough',not r['sig'],json.dumps(r))
    # ---- 5. the format in words, the rule sheet as sections
    r=await pg.evaluate("()=>{ "+T+""" const rows=rulesFormatRows(t), B=ruleBlocks(t.rules); const g0=Object.assign({},ev,{scoring:'gross'}); return {rows, heads:B.map(b=>b.h), n:B.map(b=>b.items.length), first:B[0].items[0], plain:B[1].items[0]}; }""")
    check('Front nine: team scramble at the USGA allowances; Back nine: team shamble, the two lowest net scores at 50%; Handicaps from the White tees',
      r['rows'][0]==['Front nine','Team scramble — USGA recommended handicap allowances.'] and r['rows'][1]==['Back nine','Team shamble — count the two lowest net scores using 50% handicap allowances.'] and r['rows'][2][0]=='Handicaps' and r['rows'][2][1].startswith('Figured from the White tees for every player'),json.dumps(r['rows']))
    check('the rule sheet: two sections and a sign-off; a rule’s name is what is before its colon',
      r['heads']==['SPECIAL HOLES','MULLIGANS & CONTESTS','PRO SHOP PAIRINGS | HAVE FUN!'] and r['n']==[2,1,0] and r['first']['label']=='Holes #1 & #18 - Round Robin' and r['first']['text'].startswith('Players alternate') and r['plain']['label']=='',json.dumps(r))
    # ---- 6. the PDFs
    d=await pg.evaluate("async()=>{ "+T+""" const a=await rulesSheetPDF(t,{returnDoc:true}), b2=await rulesSheetPDF(t,{rules:false,pairings:true,returnDoc:true}), c=await rulesSheetPDF(t,{rules:true,pairings:true,returnDoc:true}); const o=x=>({n:x.getNumberOfPages(),b:x.output('datauristring').split(',')[1]}); return {a:o(a),b:o(b2),c:o(c)}; }""")
    ta,tb=pdf_text(d['a']['b']),pdf_text(d['b']['b'])
    check('the rules sheet is one page: the name, the date and course, the format, the tee box challenge tiles, the special holes, the sign-off, and a QR that opens the leaderboard only',
      d['a']['n']==1 and 'Fall Bash' in ta and 'Pecan Course' in ta and 'Tournament rules' in ta and 'Team scramble — USGA recommended handicap allowances.' in ta and 'count the two lowest net scores using 50% handicap allowances' in ta and 'TEE BOX CHALLENGE' in ta and '1 GOLD' in ta and '2 BLUE' in ta and 'Hole #7 - Worst Drive:' in ta and 'PRO SHOP PAIRINGS | HAVE FUN!' in ta and 'LIVE LEADERBOARD' in ta and 'view=board' in ta and 'group ID' not in ta,ta[-500:])
    check('the pairings sheet: six groups by starting hole with their IDs and teams, the shotgun time, names only — no index anywhere',
      d['b']['n']==1 and 'Pairings & hole assignments' in tb and 'Shotgun at 10:00 AM' in tb and 'HOLE 1' in tb and 'HOLE 6' in tb and 'Team 1 · ID G1XQZ' in tb and 'P00 Player' in tb and 'P23 Player' in tb and '11.1' not in tb and 'index' not in tb.lower(),tb[:900])
    check('together: the rules, then the pairings',d['c']['n']==2)
    r=await pg.evaluate("()=>{ "+T+""" const L=pairingList(ev), g=L[0]; return {where:L.map(x=>x.where), names:g.teams[0].players.map(p=>p.name), ix:g.teams[0].players.map(p=>playerIndex(p)), seat:g.g.players.map(p=>playerIndex(p))}; }""")
    check('a group lists its players lowest index first whatever order they sit in',r['where']==['Hole 1','Hole 2','Hole 3','Hole 4','Hole 5','Hole 6'] and r['ix']==sorted(r['ix']) and r['seat']!=sorted(r['seat']),json.dumps(r))
    r=await pg.evaluate("()=>{ "+T+""" view.geid=ev.id; view.getab='groups'; go('golf'); return {btns:['ggRules','ggPair','ggMail'].map(i=>!!document.getElementById(i))}; }""")
    check('the Groups step offers Rules sheet, Pairings sheet and E-mail pairings & rules',r['btns']==[True,True,True],json.dumps(r))
    # ---- 6b. PDF or image: BAND takes no PDF
    r=await pg.evaluate("""async()=>{ document.getElementById('ggRules').click(); const m1=[...document.querySelectorAll('.pmenu button')].map(x=>x.textContent); closePopMenu();
      document.getElementById('ggPair').click(); const m2=[...document.querySelectorAll('.pmenu button')].map(x=>x.textContent); closePopMenu(); return {m1,m2}; }""")
    check('Rules sheet and Pairings sheet each ask: PDF, image, or copy the link to the rules & pairings page',r['m1']==['Rules sheet — PDF (print or e-mail)','Rules sheet — image (to post on BAND)','Copy the link — rules & pairings page'] and r['m2']==['Pairings sheet — PDF (print or e-mail)','Pairings sheet — image (to post on BAND)','Copy the link — rules & pairings page'],json.dumps(r))
    r=await pg.evaluate("async()=>{ "+T+""" try{ const a=await rulesSheetImage(t,{returnCanvases:true}), b=await rulesSheetImage(t,{rules:false,pairings:true,ev,returnCanvases:true}); const o=l=>l.map(x=>[x.name,x.cv.width,x.cv.height]); return {a:o(a),b:o(b)}; }catch(e){ return {err:String(e&&e.message||e)}; } }""")
    full=792*3
    check('the images: one PNG each at three times the page, cut down to the content (no empty foot)',not r.get('err') and len(r['a'])==1 and len(r['b'])==1 and r['a'][0][0]=='fall-bash-rules.png' and r['b'][0][0]=='fall-bash-pairings.png' and r['a'][0][1]==612*3 and 600<r['a'][0][2]<full and 300<r['b'][0][2]<full,json.dumps(r))
    async with pg.expect_download() as dl:
      await pg.evaluate("()=>{ document.getElementById('ggPair').click(); [...document.querySelectorAll('.pmenu button')][1].click(); }")
    f=await dl.value
    check('choosing the image downloads a PNG; choosing the PDF downloads the PDF',f.suggested_filename=='fall-bash-pairings.png',f.suggested_filename)
    async with pg.expect_download() as dl:
      await pg.evaluate("()=>{ document.getElementById('ggRules').click(); [...document.querySelectorAll('.pmenu button')][0].click(); }")
    f=await dl.value
    check('…and the PDF is still one tap away',f.suggested_filename=='fall-bash-rules.pdf',f.suggested_filename)
    check('no page errors (local)',not errs,str(errs)[:400])
    # ---- 7. the fake: the e-mail to the field
    fdb=FakeDB(); fdb.seed_tenant('wccc','Walnut Creek Country Club',{'golf':True},login_email='pro@wccc.org',plan='golf')
    people=[{'id':'q%d'%i,'first':'P%02d'%i,'last':'Player','hcp':str(((i*37)%260)/10),'email':'' if i in (3,17) else 'p%d@x.org'%i,'status':'Active'} for i in range(24)]
    fdb.seed('mga_hub','club',{'v':2,'id':'club','kind':'club','name':'Walnut Creek Country Club','short':'WCCC','members':people,'orgs':[{'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA'}],'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[],'board':[],'_rev':2,'_w':'x','_at':1})
    fdb.seed('mga_hub','mga',{'v':2,'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA','memberships':[{'id':x['id'],'status':'Active','joined':'2026-01-01'} for x in people],'board':[],'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[],'_rev':2,'_w':'x','_at':1})
    fdb.seed_login('pro@wccc.org','wccc','staff',name='Head Pro'); fdb.me='u-pro@wccc.org'
    c1=await b.new_context(); await cloud(c1,fdb); p1=await c1.new_page(); e1=[]; p1.on('pageerror',lambda e:e1.append(str(e))); p1.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await p1.goto(page('index.html')+'?org=mga&tenant=wccc')
    try: await p1.wait_for_function("()=>cloudReady",timeout=15000)
    except Exception: pass
    await p1.wait_for_timeout(500)
    await p1.evaluate("()=>{ window.__ids=Array.from({length:24},(_,i)=>'q'+i); }"); r=await p1.evaluate(BUILD,RULES)
    await p1.evaluate("()=>{ "+T+" t.teeMix={per:'nine',tees:[{name:'Gold',n:1},{name:'Red',n:3},{name:'White',n:3},{name:'Blue',n:2}]}; t.hcpTee='White'; persist(); view.getab='groups'; render(); document.getElementById('ggMail').click(); }")
    await p1.wait_for_timeout(200)
    r=await p1.evaluate("()=>({who:document.getElementById('fmWho').textContent.replace(/\\s+/g,' '), subj:document.getElementById('fmS').value, save:document.getElementById('dSave').textContent, attach:document.getElementById('fmA').checked})")
    check('the drawer counts who has an address (22 of 24) and names the two who do not',
      '22 of 24 players have an e-mail on file' in r['who'] and 'P03 Player' in r['who'] and 'P17 Player' in r['who'] and r['subj']=='Fall Bash — pairings, hole assignments and rules' and r['save']=='Send to 22 players' and r['attach'],json.dumps(r))
    # who it is from: the pro on someone else's login types himself and where replies go
    r=await p1.evaluate("""()=>{ const w=document.getElementById('fmFWho'), opts=[...w.options].map(o=>o.textContent), t0=document.getElementById('fmTest').textContent; w.value='other'; w.onchange();
      const blank=[document.getElementById('fmFN').value,document.getElementById('fmFR').value]; const set=(id,v)=>{ const e=document.getElementById(id); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); };
      set('fmFN','Reese Carson'); set('fmFT','Head Golf Professional'); set('fmFR','reese@'); const n0=document.getElementById('fmTest').disabled; document.getElementById('dSave').click(); const refused=document.getElementById('drawer').classList.contains('show'), why=document.getElementById('toast').textContent;
      set('fmFR','reese@proshop.example'); return {val0:opts[0], last:opts[opts.length-1], t0, blank, n0, refused, why, test:document.getElementById('fmTest').textContent, dis:document.getElementById('fmTest').disabled}; }""")
    check('the drawer asks who it is from — the login first, Someone else last; typed: Reese Carson, his title, his own reply address (a half-typed one is refused); the test then goes to him',
      r['val0'].endswith('this login') and r['last'].startswith('Someone else') and r['t0']=='Send a test to pro@wccc.org' and r['blank']==['',''] and r['refused'] and 'full e-mail address' in r['why'] and r['test']=='Send a test to reese@proshop.example' and not r['dis'],json.dumps(r))
    n0=len(fdb.mails); await p1.evaluate("()=>{ document.getElementById('dSave').click(); }")
    for _ in range(60):
      await p1.wait_for_timeout(250)
      if len(fdb.mails)-n0>=22: break
    await p1.wait_for_timeout(700)
    ms=fdb.mails[n0:]; m5=next((m for m in ms if m.get('to')=='p5@x.org'),None) or {}
    h=' '.join((m5.get('html') or '').split())
    check('22 messages, one per player with an address, none to the two without, each with the PDF attached',
      len(ms)==22 and sorted(m['to'] for m in ms)==sorted('p%d@x.org'%i for i in range(24) if i not in (3,17)) and all((m.get('attachments') or [{}])[0].get('filename')=='fall-bash-rules-and-pairings.pdf' and len((m.get('attachments') or [{}])[0].get('content') or '')>5000 for m in ms),str([m.get('to') for m in ms])[:300])
    check('every message is signed Reese Carson, Head Golf Professional, and a reply goes to the address he typed',
      all(m.get('reply_to')=='reese@proshop.example' for m in ms) and 'Reese Carson' in h and 'Head Golf Professional' in h and 'reese@proshop.example' in h,json.dumps([ms[0].get('reply_to') if ms else None,h[-600:]]))
    check('P05’s message opens with his own start — Hole 2, shotgun at 10:00 AM, Team 2 with his three partners, the group ID — then the format, the tee box challenge, the rules and every group',
      'Your start' in h and 'Hole 2 · shotgun at 10:00 AM' in h and 'Team 2:' in h and 'P04 Player' in h and 'P07 Player' in h and 'G2XQZ' in h and 'Team scramble — USGA recommended handicap allowances.' in h and '1 Gold · 3 Red · 3 White · 2 Blue' in h and 'Hole #7 - Worst Drive:' in h and 'Hole 6' in h and 'P23 Player' in h and 'p5@x.org' not in h and '18.5' not in h,h[:700])
    att=pdf_text(m5['attachments'][0]['content']) if m5.get('attachments') else ''
    check('the attachment is the rules sheet and the pairings','Tournament rules' in att and 'Pairings & hole assignments' in att and 'HOLE 6' in att,att[:300])
    r=await p1.evaluate("()=>({open:document.getElementById('drawer').classList.contains('show'), toast:document.getElementById('toast').textContent, log:(NT.rows||[]).map(x=>[x.subject,x.sent,x.failed,(x.audience||{}).label]), filed:(NT.rows||[]).map(x=>!!x.tid&&!!db.tournaments.find(t=>t.id===x.tid&&t.name==='Fall Bash'))})")
    check('the drawer closes, the toast counts 22, and the send is on the Communications hub’s log, filed under the tournament',not r['open'] and '22 e-mailed' in r['toast'] and r['log'][:1]==[['Fall Bash — pairings, hole assignments and rules',22,0,'Fall Bash — the field']] and r['filed'][:1]==[True],json.dumps(r))
    r=await p1.evaluate("()=>{ "+T+""" const row=(NT.rows||[])[0]||{}; emailFieldDrawer(t,ev); const w=document.getElementById('fmFWho'), o=[...w.options].find(x=>/Reese Carson/.test(x.textContent)); const val=w.value; w.value=o?o.value:''; w.onchange();
      const out={sig:row.signature, name:row.sent_name, val, opt:o?o.textContent:'', n:document.getElementById('fmFN').value, rt:document.getElementById('fmFR').value}; closeDrawer(); return out; }""")
    check('the log keeps who signed it; the next message starts as the login again and offers Reese as “used before”, one pick away',
      (r['sig'] or {}).get('name')=='Reese Carson' and (r['sig'] or {}).get('replyTo')=='reese@proshop.example' and r['name']=='Reese Carson' and r['val']=='me' and 'reese@proshop.example (used before)' in r['opt'] and r['n']=='Reese Carson' and r['rt']=='reese@proshop.example',json.dumps(r))
    check('no page errors (cloud)',not e1,str(e1)[:400])
    await b.close()
  sys.exit(1 if bad else 0)
asyncio.run(main())
