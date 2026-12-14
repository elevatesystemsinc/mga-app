"""Public booking with a card payment, against the fake (public-booking-setup.sql, the `payments` function's public_* actions, book.html).
Run: python3 tests/test_public.py
Staff open a court to the public with a price, a daily window and a 24-hour cancellation cut-off; a non-member books and pays by
card on the public page (a token, never a card number) with no account and gets a confirmation e-mail with a manage link; the slot is
taken for the next visitor and on the hub's sheet (as Public · paid); a time outside the window is refused; the manage link cancels with
a full refund outside the cut-off and no refund inside it; a declined card leaves no booking; the hub cancels a public booking and
refunds the card."""
import asyncio,sys,json,datetime,re,zoneinfo
from playwright.async_api import async_playwright
from _harness import FakeDB,cloud,page
def club_doc():
    return {'v':2,'id':'club','kind':'club','name':'Shady Valley Country Club','short':'SVCC','members':[{'id':'p1','first':'Ann','last':'Able','email':'ann@x.org','status':'Active'}],'orgs':[],'activeSeason':'2026','seasons':{'2026':{}},'tournaments':[],
            'billing':{'online':{'provider':'deluxe','ok':True,'connected':True,'env':'sandbox'}},'_rev':3,'_w':'x','_at':1}
async def open_page(ctx,q,ready="()=>cloudReady"):
    pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(page('index.html')+q)
    try: await pg.wait_for_function(ready,timeout=15000)
    except Exception: pass
    await pg.wait_for_timeout(400); return pg,errs
async def fresh(ctx):
    pg=await ctx.new_page(); await pg.goto(page('book.html')+'?c=shady'); await pg.wait_for_function("()=>!!D&&!!document.querySelector('[data-d]')"); return pg
def check(label,ok,r,errs=None):
    print(('OK  ' if ok else 'FAIL'),label,r,errs or ''); return 0 if ok else 1
BOOK="""async([day,guest])=>{ document.querySelector(`[data-d="${day}"]`).click(); await new Promise(r=>setTimeout(r,400)); const pill=document.querySelector('.pills .sl:not(.full)'); if(!pill) return {err:'no time'}; pill.click(); await new Promise(r=>setTimeout(r,400));
  const time=S.time, unit=S.unit; document.getElementById('gName').value=guest.name; document.getElementById('gName').dispatchEvent(new Event('input')); document.getElementById('gEmail').value=guest.email; document.getElementById('gEmail').dispatchEvent(new Event('input')); document.getElementById('gPhone').value='214-555-0100'; document.getElementById('gPhone').dispatchEvent(new Event('input'));
  const cnt=document.getElementById('cnt').textContent, dis=document.getElementById('go').disabled; document.getElementById('go').click(); await new Promise(r=>setTimeout(r,500));
  const payShown=!document.getElementById('payCard').hidden, stub=!!document.querySelector('.hpf-stub'); if(guest.card) document.getElementById('hpfCard').value=guest.card; document.getElementById('hpfGo').click(); await new Promise(r=>setTimeout(r,700));
  return {time, unit, cnt, dis, payShown, stub, text:document.body.innerText, msg:(document.getElementById('payMsg')||{}).textContent||''}; }"""
async def main():
    bad=0; fdb=FakeDB()
    fdb.seed_tenant('shady','Shady Valley Country Club',{'golf':True,'billing':True,'pos':True,'club':True},hosts=['shady.flagstickhub.com'],login_email='pro@shady.org',plan='club')
    t=next(x for x in fdb._rows('tenants') if x['slug']=='shady'); t['pay_status']={'ok':True,'env':'sandbox'}
    fdb.payaccts['shady']={'tenant':'shady','provider':'deluxe','env':'sandbox','client_id':'0oaia0u0c0qpG7R4C1d7','client_secret':'s3cr3t','partner_token':'7775AD1E','hpf_token':'HPF-1','webhook_secret':'w','status':{'ok':True,'at':'2026-12-06T00:00:00Z','message':'Connected'}}
    fdb.seed('mga_hub','club',club_doc(),'shady'); fdb.seed_login('pro@shady.org','shady','staff',name='Director of Racquets')
    async with async_playwright() as p:
        b=await p.chromium.launch()
        # ---- 1. staff: Bookings → Facilities → Pickleball → Open to the public: $20 a booking, 8–8 every day, 24 h cut-off
        fdb.me='u-pro@shady.org'; c1=await b.new_context(); await cloud(c1,fdb); hub,e1=await open_page(c1,'?org=club&tenant=shady.flagstickhub.com')
        r=await hub.evaluate("""async()=>{ go('booksetup'); await new Promise(r=>setTimeout(r,300)); const before=document.querySelector('#main .card .hint').textContent; facilityDrawer(facOf('pickle')); await new Promise(r=>setTimeout(r,200));
          const hidden0=document.getElementById('fPubBox').hidden; document.getElementById('fPub').click(); document.getElementById('fPubA').value='20'; document.getElementById('fPubL').value='7'; document.getElementById('fPubC').value='24'; document.getElementById('fPubR').value='0';
          document.getElementById('fPubAdd').click(); await new Promise(r=>setTimeout(r,100)); const wf=document.querySelector('[data-pwf]'), wt=document.querySelector('[data-pwt]'); wf.value='08:00'; wf.dispatchEvent(new Event('change')); wt.value='20:00'; wt.dispatchEvent(new Event('change'));
          document.getElementById('dSave').click(); await new Promise(r=>setTimeout(r,400)); const f=facOf('pickle'); const after=document.querySelector('#main .card .hint').textContent;
          return {before, hidden0, pub:f.pub, tz:bookSettings().tz, after, link:pubLink(), cardLink:(document.querySelector('#main .card .hint a')||{}).href, line:[...document.querySelectorAll('#main .card.pad')].map(x=>x.innerText).find(x=>x.includes('Pickleball'))}; }""")
        pub=r['pub'] or {}
        bad+=check('facility editor: Open to the public saves the price, the window, the lead and the cut-off',r['hidden0'] and pub.get('on') and pub.get('price')=={'amount':20,'per':'booking'} and pub.get('lead')==7 and pub.get('cancelHours')==24 and pub.get('windows')==[{'days':[],'from':'08:00','to':'20:00'}] and bool(r['tz']),json.dumps({'pub':pub,'tz':r['tz']}),e1)
        bad+=check('Facilities page: the card names the public facility and the page link; the facility line reads the public terms','Nothing is open' in r['before'] and '1 open to the public' in r['after'] and 'Pickleball' in r['after'] and r['link'].endswith('book.html?c=shady') and r['cardLink']==r['link'] and 'Public: $20.00 per booking' in (r['line'] or '') and '8:00 am–8:00 pm' in (r['line'] or '') and 'full refund 24 h before' in (r['line'] or ''),r['after'][:160]+' | '+(r['line'] or '')[-120:])
        tz=zoneinfo.ZoneInfo(r['tz'] or 'UTC'); today=datetime.datetime.now(tz).date(); d3=(today+datetime.timedelta(days=3)).isoformat(); d2=(today+datetime.timedelta(days=2)).isoformat()
        # ---- 2. a non-member on the public page: the court, the days, a time, the details, the card → booked, e-mailed
        M=await b.new_context(); await cloud(M,fdb,no_session=True)
        ph=await M.new_page(); perr=[]; ph.on('pageerror',lambda e:perr.append(str(e)))
        await ph.goto(page('book.html')+'?c=shady'); await ph.wait_for_function("()=>!!D&&!!document.querySelector('[data-d]')")
        r=await ph.evaluate("""()=>({title:document.getElementById('hTitle').textContent, facs:D.facilities.map(f=>f.name), days:[...document.querySelectorAll('[data-d]')].length, firstDay:document.querySelector('[data-d]').dataset.d, chips:!!document.querySelector('[data-f]'), text:document.body.innerText})""")
        bad+=check('public page: the club, only the public facility, 8 days, the price and the policy',r['title']=='Shady Valley Country Club' and r['facs']==['Pickleball'] and r['days']==8 and r['firstDay']==today.isoformat() and not r['chips'] and '$20.00 per booking' in r['text'] and 'Cancel at least 24 hours before for a full refund' in r['text'],json.dumps({k:r[k] for k in ('title','facs','days','firstDay')}),perr)
        r=await ph.evaluate(BOOK,[d3,{'name':'Casey Public','email':'casey@example.com'}])
        row=[x for x in fdb._rows('bookings') if x.get('tenant')=='shady']; bk=row[0] if row else {}
        sale=[x for x in fdb.paylog if x['tenant']=='shady' and x['kind']=='sale']
        bad+=check('the booking: a time inside the window on court 1, the status line, the card form, then paid and booked',r['time']>='08:00' and r['unit']==1 and '$20.00 · paid now by card' in r['cnt'] and not r['dis'] and r['payShown'] and r['stub'] and "You're booked" in r['text'] and '$20.00 paid to Visa ·4242' in r['text'] and 'casey@example.com' in r['text'],json.dumps({k:r[k] for k in ('time','unit','cnt','msg')}),perr)
        bad+=check('the row: source public, booked, paid 20, the card payment id, the guest, the manage hash, no member and no account charge',len(row)==1 and bk.get('source')=='public' and bk.get('status')=='booked' and bk.get('paid')==20 and bk.get('payment_id') and bk.get('manage_hash') and bk.get('guest',{}).get('email')=='casey@example.com' and bk.get('member_id') is None and bk.get('date')==d3 and not [i for i in fdb._rows('acct_items') if i.get('tenant')=='shady'],json.dumps({k:bk.get(k) for k in ('source','status','paid','date','time','unit','name')}))
        bad+=check('the payments log: one approved sale of 20 with ref pub:<booking>',len(sale)==1 and sale[0]['status']=='approved' and sale[0]['amount']==20 and sale[0]['ref']=='pub:'+bk.get('id','') and sale[0]['member_id'] is None,json.dumps({k:sale[0].get(k) for k in ('status','amount','ref')}) if sale else 'none')
        mail=[m for m in fdb.mails if m.get('_public')]; mm=mail[-1] if mail else {}; link=re.search(r'href="([^"]+)"',mm.get('html','')); link=link.group(1) if link else ''
        bad+=check('the confirmation e-mail: to the guest, from the club, with the manage link',mm.get('to')=='casey@example.com' and mm.get('tenant')=='shady' and 'Your booking at Shady Valley' in mm.get('subject','') and 'book.html?c=shady&m=' in link,mm.get('subject','')+' '+link[-60:])
        booked_time=bk.get('time')
        # ---- 3. the next visitor: that time is taken on court 1 (another court is open); outside the window refused; a declined card leaves nothing
        ph2=await M.new_page(); await ph2.goto(page('book.html')+'?c=shady'); await ph2.wait_for_function("()=>!!D&&!!document.querySelector('[data-d]')")
        r=await ph2.evaluate("""async([day,t])=>{ document.querySelector(`[data-d="${day}"]`).click(); await new Promise(r=>setTimeout(r,400)); const pill=document.querySelector(`[data-t="${t}"]`); const open=pill.querySelector('small').textContent; pill.click(); await new Promise(r=>setTimeout(r,400));
          const units=[...document.querySelectorAll('[data-u]')].map(b=>[b.textContent,b.disabled]); return {open, units, unit:S.unit}; }""",[d3,booked_time])
        bad+=check('the next visitor: 3 of 4 courts open at that time, court 1 greyed, the page picks court 2',r['open']=='3 open' and r['units'][0][1] and not r['units'][1][1] and r['unit']==2,json.dumps(r))
        r=await ph2.evaluate("""async([day,t])=>{ const a=await fn({action:'public_book',facility:'pickle',date:day,time:t,unit:1,players:[{name:'X'}],guest:{name:'X Y',email:'x@y.org',phone:''},note:'',token:'tok_x',page:PAGE});
          const b=await fn({action:'public_book',facility:'pickle',date:day,time:'07:00',unit:2,players:[{name:'X'}],guest:{name:'X Y',email:'x@y.org',phone:''},note:'',token:'tok_x',page:PAGE});
          const c=await fn({action:'public_book',facility:'tee',date:day,time:'09:00',unit:1,players:[{name:'X'}],guest:{name:'X Y',email:'x@y.org',phone:''},note:'',token:'tok_x',page:PAGE});
          const d=await fn({action:'public_book',facility:'pickle',date:day,time:t,unit:2,players:[{name:'X'}],guest:{name:'X Y',email:'nope',phone:''},note:'',token:'tok_x',page:PAGE}); return {a:a.error,b:b.error,c:c.error,d:d.error}; }""",[d3,booked_time])
        bad+=check('refused: the taken court, a time outside the public window, a facility not open to the public, a bad e-mail',r['a']=='That time is taken' and r['b']=='That time is not open to the public' and 'not open to public booking' in (r['c'] or '') and 'valid e-mail' in (r['d'] or ''),json.dumps(r))
        ph2=await fresh(M); r=await ph2.evaluate(BOOK,[d2,{'name':'Dee Cline','email':'dee@example.com','card':'4000000000000005'}])
        rows=[x for x in fdb._rows('bookings') if x.get('tenant')=='shady']
        bad+=check('a declined card: the error on the page, the hold removed, nothing booked','declined' in r['msg'].lower() and "You're booked" not in r['text'] and len(rows)==1,r['msg'])
        # ---- 4. the hub's sheet shows the public booking
        r=await hub.evaluate("""async(day)=>{ BK.rows=null; go('bookings'); await new Promise(r=>setTimeout(r,500)); BK.fac='pickle'; BK.date=day; render(); await new Promise(r=>setTimeout(r,300)); const el=document.querySelector('.bb.pub'); return {cell:el&&el.innerText, hold:!!document.querySelector('.bb.hold')}; }""",d3)
        bad+=check('the sheet: Casey Public · Public · paid $20.00',(r['cell'] or '').startswith('Casey Public') and 'Public · paid $20.00' in (r['cell'] or '') and not r['hold'],json.dumps(r))
        # ---- 5. the manage link: the booking, a full refund outside the cut-off, cancelled
        pm=await M.new_page(); pm.on('dialog',lambda d:asyncio.ensure_future(d.accept())); await pm.goto(link); await pm.wait_for_function("()=>!!M")
        r=await pm.evaluate("""async()=>{ const before=document.body.innerText; document.getElementById('cx').click(); await new Promise(r=>setTimeout(r,700)); return {before, after:document.body.innerText}; }""")
        bk=next(x for x in fdb._rows('bookings') if x.get('tenant')=='shady'); refunds=[x for x in fdb.paylog if x['tenant']=='shady' and x['kind']=='refund']
        bad+=check('manage: Booked, the full refund offered, then Cancelled with 20 refunded and the refund logged','Booked' in r['before'] and 'refunds the full $20.00' in r['before'] and 'Cancelled' in r['after'] and '$20.00 refunded' in r['after'] and bk['status']=='cancelled' and bk['refunded']==20 and len(refunds)==1 and refunds[0]['amount']==20 and refunds[0]['parent_id']==bk['payment_id'],json.dumps({'status':bk['status'],'refunded':bk['refunded'],'refunds':len(refunds)}))
        mm=[m for m in fdb.mails if m.get('_public')][-1]
        bad+=check('the cancellation e-mail',mm.get('to')=='casey@example.com' and 'cancelled' in mm.get('subject','').lower() and '20.00 goes back' in mm.get('html',''),mm.get('subject',''))
        # ---- 6. inside the cut-off: a 240-hour window → a booking two days out cancels with no refund
        fdb.rows[fdb._k('mga_hub','club','shady')]['data']['booking']['facilities'][2]['pub']['cancelHours']=240
        ph2=await fresh(M); r=await ph2.evaluate(BOOK,[d2,{'name':'Eve Early','email':'eve@example.com'}])
        bad+=check('a booking two days out',"You're booked" in r['text'],r['msg'])
        mm=[m for m in fdb.mails if m.get('_public')][-1]; link2=re.search(r'href="([^"]+)"',mm.get('html','')).group(1)
        pm2=await M.new_page(); pm2.on('dialog',lambda d:asyncio.ensure_future(d.accept())); await pm2.goto(link2); await pm2.wait_for_function("()=>!!M")
        r=await pm2.evaluate("""async()=>{ const before=document.body.innerText; document.getElementById('cx').click(); await new Promise(r=>setTimeout(r,700)); return {before, after:document.body.innerText}; }""")
        bk2=next(x for x in fdb._rows('bookings') if x.get('tenant')=='shady' and x['name']=='Eve Early'); refunds=[x for x in fdb.paylog if x['tenant']=='shady' and x['kind']=='refund']
        bad+=check('inside the cut-off: "refunds nothing", cancelled, nothing refunded, no refund logged','Inside the 240-hour cut-off: cancelling now refunds nothing' in r['before'] and 'Cancelled' in r['after'] and bk2['status']=='cancelled' and not bk2['refunded'] and len(refunds)==1,r['before'][-300:]+' | '+json.dumps({'status':bk2['status'],'refunded':bk2.get('refunded'),'cut':fdb.get('mga_hub','club','shady')['booking']['facilities'][2]['pub']}))
        # ---- 7. the hub cancels a public booking and refunds the card
        fdb.rows[fdb._k('mga_hub','club','shady')]['data']['booking']['facilities'][2]['pub']['cancelHours']=24
        ph2=await fresh(M); r=await ph2.evaluate(BOOK,[d3,{'name':'Finn Fair','email':'finn@example.com'}])
        bk3=next(x for x in fdb._rows('bookings') if x.get('tenant')=='shady' and x['name']=='Finn Fair')
        hub.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
        r=await hub.evaluate("""async([id,day])=>{ BK.rows=null; await bkLoad(true); BK.fac='pickle'; BK.date=day; render(); await new Promise(r=>setTimeout(r,300)); const b=BK.rows.find(x=>x.id===id); bookingDrawer(b,facOf('pickle'),day); await new Promise(r=>setTimeout(r,200));
          const note=document.querySelector('#dBody .note').innerText; document.getElementById('dDel').click(); await new Promise(r=>setTimeout(r,800)); return {note, status:b.status, refunded:b.refunded}; }""",[bk3['id'],d3])
        refunds=[x for x in fdb.paylog if x['tenant']=='shady' and x['kind']=='refund']
        bad+=check('hub: the drawer names the public guest and the payment; Cancel booking refunds 20 and cancels','Public booking' in r['note'] and 'finn@example.com' in r['note'] and 'Paid $20.00 by card' in r['note'] and r['status']=='cancelled' and r['refunded']==20 and len(refunds)==2 and refunds[-1]['parent_id']==bk3['payment_id'] and refunds[-1]['descr']=='Booking cancelled by the club',json.dumps({k:r[k] for k in ('status','refunded')}))
        bad+=check('no page errors',not e1 and not perr,(e1+perr)[:3])
        await b.close()
    print('\n'+('ALL OK' if not bad else '%d FAILED'%bad)); sys.exit(1 if bad else 0)
asyncio.run(main())
