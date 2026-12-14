"""The leaderboard screen (score.html?e=…&view=board) scrolls by itself, against the fake: a board longer than the screen rests at the top, crawls down with the
title and the column heads held under the navy bar, rests at the foot, fades and starts again from the top; a repaint mid-scroll keeps the place; a board that
fits the screen does not move; &scroll=0 turns it off; with two flights each restart hands the screen to the next flight; a phone's own leaderboard tab never moves.
Run: python3 tests/test_boardscroll.py"""
import asyncio,sys,json,copy
from playwright.async_api import async_playwright
from _harness import FakeDB,cloud,page
async def main():
  bad=0
  def check(name,cond,info=''):
    nonlocal bad; print(('OK   ' if cond else 'FAIL ')+name,'' if cond else info); bad+=(not cond)
  fdb=FakeDB()
  async with async_playwright() as p:
    b=await p.chromium.launch()
    L=await b.new_context(); hub=await L.new_page()
    await hub.route('**/config.js',lambda r:r.fulfill(body="window.MM_CONFIG={};",content_type='text/javascript'))
    await hub.route('**/fonts.googleapis.com/**',lambda r:r.fulfill(body='',content_type='text/css'))
    await hub.goto(page('index.html')+'?org=mga'); await hub.wait_for_function("()=>typeof publicEvent==='function'&&!!db")
    mk="""(o)=>{ const g=golfData(); const P=(i,fl)=>({id:'p'+i,name:'Player Number'+i,index:String((i%20)+'.0'),tee:'White',set:'M',flight:fl||''});
      const groups=[]; for(let k=0;k<o.n/4;k++) groups.push({id:'g'+k,code:'C'+String(1000+k),label:'Group '+(k+1),course:'oak',startHole:(k%18)+1,teeTime:'',players:[0,1,2,3].map(j=>P(k*4+j,o.flights?(k%2?'B':'A'):''))});
      const ev={id:o.id,slug:o.slug,name:o.name,date:new Date().toISOString().slice(0,10),status:'live',format:'stroke',scoring:'net',defaultCourse:'oak',defaultTee:'White',teamSize:1,count:1,allow:{},pool:[],flights:o.flights?{count:2,names:['A','B']}:{count:0,names:[]},groups};
      g.events.push(ev); return publicEvent(ev); }"""
    for o in [{'id':'ev1','slug':'long-day','name':'Fall Bash','n':48},{'id':'ev2','slug':'short-day','name':'Small one','n':4},{'id':'ev3','slug':'two-flights','name':'Two flights','n':48,'flights':True}]:
        pub=await hub.evaluate(mk,o); fdb._rows('golf_events').append({'id':o['id'],'slug':o['slug'],'public':copy.deepcopy(pub),'codes':{'C'+str(1000+k):'g'+str(k) for k in range(o['n']//4)}})
        for i in range(o['n']):
            for h in range(1,4): fdb._rows('golf_scores').append({'event_id':o['id'],'player_id':'p'+str(i),'hole':h,'strokes':4+(i%3)})
    B=await b.new_context(viewport={'width':1280,'height':720}); await cloud(B,fdb,no_session=True)
    async def open_tv(q):
        tv=await B.new_page(); errs=[]; tv.on('pageerror',lambda e:errs.append(str(e)))
        await tv.goto(page('score.html')+q); await tv.wait_for_function("()=>!!pub&&document.querySelectorAll('.lb').length>1"); return tv,errs
    geo="()=>({y:Math.round(scrollY), max:Math.round(document.documentElement.scrollHeight-innerHeight), phase:BSC.phase, bar:Math.round(document.querySelector('header.top').getBoundingClientRect().bottom), h1:Math.round(document.querySelector('#main h1').getBoundingClientRect().top), h1b:Math.round(document.querySelector('#main h1').getBoundingClientRect().bottom), head:Math.round(document.querySelector('.lb.h').getBoundingClientRect().top), rows:document.querySelectorAll('.lb.num').length, title:document.querySelector('#main h1').textContent, fade:document.getElementById('main').classList.contains('fade')})"
    # ---- 1. a long board: rests at the top, then crawls; the title and the column heads stay under the bar
    tv,e1=await open_tv('?e=long-day&view=board&speed=240')
    await tv.evaluate("()=>{ BSC.rest=1.2; }")
    g0=await tv.evaluate(geo)
    check('the board is longer than the screen and starts at the top, resting',g0['rows']==48 and g0['max']>600 and g0['y']==0 and g0['phase']=='top' and g0['h1']==g0['bar'] and abs(g0['head']-g0['h1b'])<=1,json.dumps(g0))
    await tv.wait_for_function("()=>BSC.phase==='down'&&scrollY>250",timeout=8000)
    g1=await tv.evaluate(geo)
    check('then it crawls down by itself; the title and the column heads have not moved',g1['y']>250 and g1['h1']==g0['h1'] and abs(g1['head']-g0['head'])<=1 and g1['bar']==g0['bar'],json.dumps([g0,g1]))
    # ---- 2. new scores repaint the board mid-scroll: the place is kept
    y_before=await tv.evaluate("()=>scrollY"); await tv.evaluate("()=>render()"); y_after=await tv.evaluate("()=>scrollY")
    check('a repaint mid-scroll keeps the place',abs(y_after-y_before)<40 and y_after>250,json.dumps([y_before,y_after]))
    # ---- 3. the foot, the rest, the fade, the top again
    await tv.wait_for_function("()=>BSC.phase==='foot'",timeout=15000)
    g2=await tv.evaluate(geo)
    check('it reaches the foot and rests there',abs(g2['y']-g2['max'])<=2 and abs(g2['head']-g0['head'])<=1 and g2['bar']==g0['bar'] and g2['h1']==g0['h1'],json.dumps(g2))
    await tv.wait_for_function("()=>BSC.phase==='top'&&scrollY===0&&!document.getElementById('main').classList.contains('fade')",timeout=8000)
    await tv.wait_for_function("()=>BSC.phase==='down'&&scrollY>100",timeout=8000)
    check('then it starts again from the top, and crawls again',not e1,e1)
    # ---- 4. a hand on the page: it waits, then carries on from where the person left it
    await tv.mouse.wheel(0,-9999); await tv.wait_for_timeout(700); y1=await tv.evaluate("()=>scrollY"); await tv.wait_for_timeout(700); y2=await tv.evaluate("()=>scrollY")
    await tv.evaluate("()=>{ BSC.hold=performance.now()+300; }"); await tv.wait_for_function("()=>BSC.phase==='down'&&scrollY>60",timeout=6000)
    check('the wheel hands the page to the person (it holds still), then it carries on',y1==0 and y2==0,json.dumps([y1,y2]))
    await tv.close()
    # ---- 5. a board that fits does not move; scroll=0 turns it off
    tv,e2=await open_tv('?e=short-day&view=board&speed=240'); await tv.evaluate("()=>{ BSC.rest=.5; }"); await tv.wait_for_timeout(2500)
    g=await tv.evaluate(geo); check('a board that fits the screen stays put',g['max']<=4 and g['y']==0 and g['phase']=='top' and not g['fade'] and not e2,json.dumps(g)); await tv.close()
    tv,e3=await open_tv('?e=long-day&view=board&speed=240&scroll=0'); await tv.evaluate("()=>{ BSC.rest=.5; }"); await tv.wait_for_timeout(2500)
    g=await tv.evaluate(geo); check('scroll=0: a long board stays at the top',g['max']>600 and g['y']==0 and not e3,json.dumps(g)); await tv.close()
    tv,e6=await open_tv('?e=long-day&view=board'); await tv.evaluate("()=>{ BSC.rest=.3; }"); await tv.wait_for_function("()=>BSC.phase==='down'&&scrollY>5",timeout=6000)
    ya=await tv.evaluate("()=>scrollY"); await tv.wait_for_timeout(2000); yb=await tv.evaluate("()=>scrollY")
    check('with no speed in the address it crawls at a twentieth of the screen a second (36 px on a 720 screen)',await tv.evaluate("()=>BSC.speed")==0 and 50<=yb-ya<=95 and not e6,json.dumps([ya,yb])); await tv.close()
    # ---- 6. two flights: one flight at a time, the next takes the screen at each restart
    tv,e4=await open_tv('?e=two-flights&view=board&speed=400'); await tv.evaluate("()=>{ BSC.rest=.6; }")
    a=await tv.evaluate(geo)
    await tv.wait_for_function("()=>/Flight B/.test(document.querySelector('#main h1').textContent)&&scrollY===0&&!document.getElementById('main').classList.contains('fade')",timeout=20000)
    bb=await tv.evaluate(geo)
    await tv.wait_for_function("()=>/Flight A/.test(document.querySelector('#main h1').textContent)&&scrollY===0",timeout=20000)
    check('with two flights the screen shows Flight A, scrolls it, then Flight B from the top, then A again','Flight A' in a['title'] and a['rows']==24 and 'Flight B' in bb['title'] and bb['rows']==24 and not e4,json.dumps([a,bb]),)
    await tv.close()
    # ---- 7. a phone's own leaderboard tab is not the wall screen: it never scrolls by itself
    P=await b.new_context(viewport={'width':390,'height':800}); await cloud(P,fdb,no_session=True)
    ph=await P.new_page(); e5=[]; ph.on('pageerror',lambda e:e5.append(str(e)))
    await ph.goto(page('score.html')+'?e=long-day&g=C1000'); await ph.wait_for_function("()=>!!pub&&!!groupId",timeout=10000)
    await ph.evaluate("()=>{ BSC.rest=.3; document.querySelector('#tabs [data-t=board]').click(); }"); await ph.wait_for_timeout(2500)
    r=await ph.evaluate("()=>({y:scrollY, rows:document.querySelectorAll('.lb.num').length, sticky:getComputedStyle(document.querySelector('.lb.h')).position, big:document.body.classList.contains('big')})")
    check('a phone that joined a group reads the same board, still, with nothing pinned',r['y']==0 and r['rows']==48 and r['sticky']!='sticky' and not r['big'] and not e5,json.dumps([r,e5]))
    await b.close()
  print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
asyncio.run(main())
