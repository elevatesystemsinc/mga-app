"""A long drawer scrolls on a phone (the owner, Dec 18, 2026, on Pick teams with 20 players: "This page doesn't let me scroll").
A clipped card (.mini, overflow hidden) inside the drawer's flex column used to be squeezed to the screen instead of making the
drawer scroll, so the rows past the fold could not be reached. Run: python3 tests/test_drawerscroll.py"""
import asyncio,sys,json
from playwright.async_api import async_playwright
from _harness import local,page
async def main():
  bad=0
  def check(name,cond,info=''):
    nonlocal bad; print(('OK   ' if cond else 'FAIL ')+name,info); bad+=(not cond)
  async with async_playwright() as p:
    b=await p.chromium.launch()
    L=await b.new_context(viewport={'width':390,'height':700}); hub=await L.new_page(); errs=[]; hub.on('pageerror',lambda e:errs.append(str(e))); hub.on('dialog',lambda d:asyncio.ensure_future(d.accept())); await local(hub)
    await hub.goto(page('index.html')+'?org=club'); await hub.wait_for_function("()=>typeof publicEvent==='function'&&!!db")
    await hub.evaluate("()=>{ CLUB.orgs.push({id:'misfits',kind:'group',name:'The Misfits',short:'Misfits'}); for(let i=0;i<20;i++) CLUB.members.push({id:'p'+i,first:'Player',last:'Number'+(i+1),hcp:'10.0',status:'Active'}); persist(); }")
    await hub.goto(page('index.html')+'?org=misfits'); await hub.wait_for_function("()=>typeof publicEvent==='function'&&!!db&&db.id==='misfits'")
    # 1. Pick teams with 20 players at phone size: every row keeps its height, the drawer scrolls, the last row can be reached
    r=await hub.evaluate("""async()=>{ CLUB.members.forEach(m=>db.memberships.push({id:m.id,status:'Active',joined:'',notes:''})); persist(); go('games'); designGame(null); const d=GD.draft; d.name='Irish'; d.date=new Date().toISOString().slice(0,10); render();
      const id=d.pots[0].id, sel=document.getElementById('gdG_'+id); sel.value='bestball'; sel.dispatchEvent(new Event('change',{bubbles:true})); document.getElementById('gdSave').click();
      const g=GAME(), pot=g.pots[0]; CLUB.members.forEach(m=>{ const p=addPlayer(g,{memberId:m.id}); pot.inn[p.id]=true; }); openScoring(g); syncGameEvent(g,gameEvent(g)); persist(); render();
      pickTeams(g,pot); await new Promise(r=>setTimeout(r,350));
      const B=document.getElementById('dBody'), mini=B.querySelector('.mini'), rows=[...B.querySelectorAll('[data-pt]')], last=rows[rows.length-1], foot=document.querySelector('#drawer .dfoot').getBoundingClientRect();
      const hBefore=mini.getBoundingClientRect().height, need=rows.length*40, can=B.scrollHeight-B.clientHeight; B.scrollTop=B.scrollHeight; await new Promise(r=>setTimeout(r,50)); const lr=last.getBoundingClientRect(), br=B.getBoundingClientRect();
      return {kind:pot.kind, rows:rows.length, mini:Math.round(hBefore), need, can, scrolled:B.scrollTop, lastSeen:lr.bottom<=br.bottom+1&&lr.top>=br.top, footOn:foot.bottom<=window.innerHeight+1, save:!!document.getElementById('dSave')}; }""")
    check('Pick teams, 20 players on a phone: the list keeps its full height, the drawer scrolls and the last player can be reached above the buttons',r['rows']==20 and r['mini']>=r['need'] and r['can']>100 and r['scrolled']>100 and r['lastSeen'] and r['footOn'],json.dumps(r))
    # 2. the last player's team can be set and saved
    r=await hub.evaluate("""async()=>{ const g=GAME(), pot=g.pots[0], rows=[...document.querySelectorAll('#dBody [data-pt]')], last=rows[rows.length-1]; last.value='S2'; document.getElementById('dSave').click(); await new Promise(r=>setTimeout(r,80)); return {team:(pot.teams||{})[last.dataset.pt], open:document.getElementById('drawer').classList.contains('show')}; }""")
    check('the last player is put on a team and it saves',r['team']=='S2' and not r['open'],json.dumps(r))
    # 3. any drawer: a clipped block taller than the screen is never squeezed
    r=await hub.evaluate("""async()=>{ openDrawer({title:'Long',body:'<div class="mini" id="zz">'+Array.from({length:40},(_,i)=>'<div class="mr">Row '+i+'</div>').join('')+'</div><p class="hint" id="zzEnd">The end</p>',save:()=>{}}); await new Promise(r=>setTimeout(r,300));
      const B=document.getElementById('dBody'), m=document.getElementById('zz'); const full=m.scrollHeight, h=m.getBoundingClientRect().height; B.scrollTop=B.scrollHeight; await new Promise(r=>setTimeout(r,50)); const e=document.getElementById('zzEnd').getBoundingClientRect(), br=B.getBoundingClientRect(); closeDrawer(); return {full,h:Math.round(h),end:e.bottom<=br.bottom+1}; }""")
    check('any drawer: a 40-row clipped list is shown whole and the text after it is reachable',r['h']>=r['full']-1 and r['end'],json.dumps(r))
    check('no script errors',not errs,json.dumps(errs[:3]))
    await b.close()
  print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
asyncio.run(main())
