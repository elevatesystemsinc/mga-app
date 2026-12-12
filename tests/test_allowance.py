"""Spending allowances on a family account (allowance-setup.sql, core.js allowanceOf / allowanceCheck, billing.js, pos.js, bookings.js, the
portal's Family card, the station), against the fake. Zach Walls is the account holder; Kelsey (spouse, may pay and manage) and Beckham
(child) are sub-accounts. Beckham's allowance is $50 a week for food & beverage only: a $30 grill charge posts, a second $30 is refused
with what is left, a pro shop charge is refused as not covered, an office charge is never gated, Kelsey with no allowance charges freely;
the hub register says what is left and refuses past it; the editor saves the fields; the Family card reads them; the portal: Zach sets
Beckham's allowance (the document's _rev bumps, the hub picks it up), Beckham sees his own, Kelsey may manage but not herself; the station
and a booking fee refuse the same way. Run: python3 tests/test_allowance.py"""
import asyncio,sys,json
from playwright.async_api import async_playwright
from _harness import FakeDB,cloud,page
def club_doc():
    return {'v':2,'id':'club','kind':'club','name':'Walnut Creek Country Club','short':'Walnut Creek','members':[
        {'id':'zw','first':'Zach','last':'Walls','email':'zach@x.org','memberNo':'1500','status':'Active','billing':{'class':'full','status':'active','since':'2015-03-01','until':''}},
        {'id':'kw','first':'Kelsey','last':'Walls','email':'kelsey@x.org','memberNo':'1500-1','status':'Active','account':{'of':'zw','rel':'spouse','pay':True}},
        {'id':'bw','first':'Beckham','last':'Walls','email':'beckham@x.org','memberNo':'1500-3','status':'Active','account':{'of':'zw','rel':'child','pay':False,'allowance':{'amount':50,'per':'week','sources':['fnb']}}},
        {'id':'tw','first':'Ty','last':'Webb','email':'ty@x.org','memberNo':'1012','status':'Active','billing':{'class':'full','status':'active','since':'2004-06-01','until':''}}],
        'orgs':[],'activeSeason':'2026','seasons':{},'board':[],'tournaments':[],'_rev':3,
        'billing':{'classes':[{'id':'full','name':'Full Golf','charges':[{'id':'c1','itemId':'dues','amount':750,'every':'month','month':1}],'minimum':{'amount':0,'every':'quarter'}}],'tax':{'rate':0},'svc':{'rate':18}},
        'booking':{'facilities':[{'id':'tennis','name':'Tennis','kind':'court','units':2,'unitNames':['Court 1','Court 2'],'open':'07:00','close':'21:00','slot':60,'cap':4,'lead':7,'members':True,'onePerDay':False,'fee':{'item':'facility','amount':20,'per':'booking'}}]},
        'pos':{'outlets':[{'id':'grill','name':'Grill','kind':'fnb','item':'fnb','dept':'fnb','expos':[],'tables':[],'menus':[]}],'products':[{'id':'pr1','outlet':'grill','cat':'Lunch','name':'Club sandwich','price':14,'sku':'','taxable':None,'svc':None,'track':False,'stock':0,'active':True}],
               'staff':[{'id':'s1','name':'Sam','role':'server','outlets':[],'pin':'7f2b3a1c','active':True}]}}
async def open_page(ctx,q,ready="()=>cloudReady"):
    pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(page('index.html')+q)
    try: await pg.wait_for_function(ready,timeout=15000)
    except Exception: pass
    await pg.wait_for_timeout(400); return pg,errs
def check(label,ok,r,errs=None):
    print(('OK  ' if ok else 'FAIL'),label,r,errs or ''); return 0 if ok else 1
async def main():
    bad=0; fdb=FakeDB()
    fdb.seed_tenant('wccc','Walnut Creek Country Club',{'golf':True,'billing':True,'pos':True,'club':True},hosts=['app.wcccmga.org'],login_email='pro@wccc.org',plan='club')
    fdb.seed('mga_hub','club',club_doc())
    fdb.seed_login('pro@wccc.org','wccc','staff',name='Head Pro'); fdb.seed_login('zach@x.org',name='Zach'); fdb.seed_login('kelsey@x.org',name='Kelsey'); fdb.seed_login('beckham@x.org',name='Beckham')
    async with async_playwright() as p:
        b=await p.chromium.launch()
        fdb.me='u-pro@wccc.org'; c1=await b.new_context(); await cloud(c1,fdb); hub,e1=await open_page(c1,'?org=club&tenant=app.wcccmga.org')
        # 1. the model and acctPost: $30 posts, a second $30 is refused, the pro shop is not covered, the office is never gated, no allowance = free
        r=await hub.evaluate("""async()=>{ go('accounts'); await new Promise(r=>setTimeout(r,500)); const a0=allowanceOf('bw'), s0=allowanceState('bw');
          const i1=await acctPost({member_id:'bw',kind:'charge',source:'fnb',item:'fnb',ref:'t:1',descr:'Grill · lunch',amount:30}); const s1=allowanceState('bw');
          const i2=await acctPost({member_id:'bw',kind:'charge',source:'fnb',item:'fnb',ref:'t:2',descr:'Grill · dinner',amount:30}); const c2=allowanceCheck('bw','fnb',30);
          const i3=await acctPost({member_id:'bw',kind:'charge',source:'proshop',item:'proshop',ref:'t:3',descr:'Pro shop · glove',amount:5}); const c3=allowanceCheck('bw','proshop',5);
          const i4=await acctPost({member_id:'bw',kind:'charge',source:'manual',item:'other',ref:'t:4',descr:'Locker',amount:100});
          const i5=await acctPost({member_id:'kw',kind:'charge',source:'proshop',item:'proshop',ref:'t:5',descr:'Pro shop · driver',amount:600}); const i6=await acctPost({member_id:'bw',kind:'charge',source:'fnb',item:'fnb',ref:'t:6',descr:'Grill · snack',amount:20}); const s6=allowanceState('bw');
          return {a0, left0:s0.left, from:s0.from<=new Date().toISOString().slice(0,10), i1:i1&&[i1.member_id,i1.by_member], left1:s1.left, i2:!!i2, why2:c2.why, i3:!!i3, why3:c3.why, i4:!!i4, i5:!!i5, i6:!!i6, left6:s6.left, spent6:s6.spent, kelsey:allowanceOf('kw'), zach:allowanceOf('zw'), txt:allowanceText(s6)}; }""")
        bad+=check('acctPost: $30 posts on the holder, a second $30 is refused with what is left, the pro shop is not covered, an office charge and a spouse with no allowance are never gated, the week fills to the cent',
            r['a0']=={'amount':50,'per':'week','sources':['fnb']} and r['left0']==50 and r['from'] and r['i1']==['zw','bw'] and r['left1']==20 and not r['i2'] and r['why2']=='Over Beckham Walls’s allowance — $20.00 of $50.00 left this week' and not r['i3'] and r['why3']=='Beckham Walls’s allowance doesn’t cover pro shops' and r['i4'] and r['i5'] and r['i6'] and r['left6']==0 and r['spent6']==50 and r['kelsey'] is None and r['zach'] is None and r['txt']=='$50.00 a week · Food & beverage',r,e1)
        # 2. the hub register: the picker says what is left; a check past it is refused and stays open
        r=await hub.evaluate("""async()=>{ personById('bw').account.allowance={amount:50,per:'week',sources:['fnb']}; const it=(ACCT.items||[]).find(i=>i.ref==='t:6'); await acctVoid(it,'test'); navGo('pos'); await new Promise(r=>setTimeout(r,500)); const q=document.getElementById('psM'); q.value='beck'; q.dispatchEvent(new Event('input')); await new Promise(r=>setTimeout(r,100)); const hit=document.querySelector('#psML [data-pk]'); const label=hit&&hit.textContent; hit.click(); await new Promise(r=>setTimeout(r,200)); const who=document.querySelector('#main .who').textContent;
          document.querySelector('[data-pp]').click(); await new Promise(r=>setTimeout(r,200)); const before=(ACCT.items||[]).length; document.getElementById('psAcct').click(); await new Promise(r=>setTimeout(r,800)); const posted1=(ACCT.items||[]).length-before; const t1=POS.cur, n1=(POS.cur.lines||[]).length; const left1=allowanceState('bw').left;
          const q2=document.getElementById('psM'); q2.value='beck'; q2.dispatchEvent(new Event('input')); await new Promise(r=>setTimeout(r,150)); document.querySelector('#psML [data-pk]').click(); await new Promise(r=>setTimeout(r,200)); document.querySelector('[data-pp]').click(); await new Promise(r=>setTimeout(r,200)); document.querySelector('[data-pp]').click(); await new Promise(r=>setTimeout(r,200)); document.getElementById('psAcct').click(); await new Promise(r=>setTimeout(r,800)); const posted2=(ACCT.items||[]).length-before-posted1; const t2=POS.cur;
          return {label, who, posted1, closed1:!t1||n1===0, left1, posted2, open2:!!(t2&&t2.status==='open'&&t2.member_id==='bw'), left2:allowanceState('bw').left}; }""")
        bad+=check('the hub register: the picker and the check say what is left; a $16.52 sandwich posts ($3.48 left), two more are refused and the check stays open',
            'allowance $20.00 left' in (r['label'] or '') and '$20.00' in r['who'] and r['posted1']==1 and r['closed1'] and r['left1']==3.48 and r['posted2']==0 and r['open2'] and r['left2']==3.48,r,e1)
        # 3. the editor shows and saves the allowance; the Family card reads it; a booking fee is refused as not covered
        r=await hub.evaluate("""async()=>{ go('members'); await new Promise(r=>setTimeout(r,200)); editMember(memberById('bw')); await new Promise(r=>setTimeout(r,200)); const before={amt:document.getElementById('bmAlA').value, per:document.getElementById('bmAlP').value, src:[...document.querySelectorAll('#bmAlS [data-als]:checked')].map(x=>x.dataset.als)};
          document.getElementById('bmAlA').value='100'; document.getElementById('bmAlP').value='month'; document.querySelector('#bmAlS [data-als="proshop"]').checked=true; document.getElementById('dSave').click(); await new Promise(r=>setTimeout(r,400)); const saved=personById('bw').account;
          go('account',{acctId:'zw'}); await new Promise(r=>setTimeout(r,400)); const fam=[...document.querySelectorAll('#main [data-fam]')].map(x=>x.textContent);
          bookSettings(); const bk=await bkSave({id:'bk1',facility:'tennis',date:'2027-01-05',time:'09:00',unit:1,member_id:'bw',players:[],status:'booked'},true); const toast=document.querySelector('.toast')&&document.querySelector('.toast').textContent;
          editMember(memberById('bw')); await new Promise(r=>setTimeout(r,200)); document.getElementById('bmAlA').value=''; document.getElementById('dSave').click(); await new Promise(r=>setTimeout(r,400)); const cleared=(personById('bw').account||{}).allowance||null; personById('bw').account.allowance={amount:50,per:'week',sources:['fnb']};
          return {before, saved:saved.allowance, rel:saved.rel, famB:fam.find(x=>x.includes('Beckham'))||'', famK:fam.find(x=>x.includes('Kelsey'))||'', bk, toast, cleared}; }""")
        bad+=check('the editor shows the allowance and saves a change; the Family card reads it and the spouse "charges freely"; a court fee outside the allowance is refused; blank removes it',
            r['before']=={'amt':'50','per':'week','src':['fnb']} and r['saved']=={'amount':100,'per':'month','sources':['fnb','proshop']} and r['rel']=='child' and '$100.00 a month · Food & beverage, Pro shops' in r['famB'] and 'left this month' in r['famB'] and 'charges freely' in r['famK'] and r['bk'] is False and 'doesn’t cover courts' in (r['toast'] or '') and r['cleared'] is None,r,e1)
        await hub.evaluate("()=>{ persist(); }"); await hub.wait_for_timeout(600)
        # 4. the portal: the holder's Family card sets Beckham's allowance; the document's _rev bumps and the hub picks it up; Beckham sees his own; Kelsey may manage but not herself
        async def portal(email,script):
            fdb.me='u-'+email; c=await b.new_context(); await cloud(c,fdb); pt=await c.new_page(); e=[]; pt.on('pageerror',lambda x:e.append(str(x)))
            await pt.goto(page('member.html')+'?tenant=app.wcccmga.org'); await pt.wait_for_function("()=>!!ME",timeout=10000); await pt.wait_for_timeout(300)
            r=await pt.evaluate(script); await c.close(); return r,e
        rev0=fdb.get('mga_hub','club')['_rev']
        rz,ez=await portal('zach@x.org',"""async()=>{ const F=ME.familyAcct.map(f=>({id:f.id,charge:f.charge,al:f.allowance&&f.allowance.left,me:f.me})); const card=document.getElementById('famCard'); const rows=[...document.querySelectorAll('[data-alrow]')].map(x=>x.textContent);
          document.querySelector('[data-aledit="bw"]').click(); await new Promise(r=>setTimeout(r,100)); document.getElementById('alAmt').value='25'; document.getElementById('alPer').value='day'; document.querySelector('[data-alsrc="fnb"]').checked=true; document.querySelector('[data-alsrc="proshop"]').checked=true; document.querySelector('[data-alsave="bw"]').click(); await new Promise(r=>setTimeout(r,600));
          const after=ME.familyAcct.find(f=>f.id==='bw'); const rows2=[...document.querySelectorAll('[data-alrow]')].map(x=>x.textContent);
          document.querySelector('[data-aledit="kw"]').click(); await new Promise(r=>setTimeout(r,100)); document.getElementById('alChg').checked=false; document.querySelector('[data-alsave="kw"]').click(); await new Promise(r=>setTimeout(r,600)); const kw=ME.familyAcct.find(f=>f.id==='kw');
          return {F, card:!!card, own:!!ME.allowance, rowB:rows.find(x=>x.includes('Beckham'))||'', after:after.allowance, rowB2:rows2.find(x=>x.includes('Beckham'))||'', kwCharge:kw.charge, kwRow:[...document.querySelectorAll('[data-alrow]')].map(x=>x.textContent).find(x=>x.includes('Kelsey'))||''}; }""")
        doc=fdb.get('mga_hub','club'); bw=next(m for m in doc['members'] if m['id']=='bw'); kw=next(m for m in doc['members'] if m['id']=='kw')
        bad+=check('the holder\'s portal: the Family card lists both with what is left; Beckham set to $25 a day for food & beverage and the pro shops; Kelsey\'s charge privileges taken off; the document bumped',
            rz['card'] and not rz['own'] and rz['F']==[{'id':'bw','charge':True,'al':3.48,'me':False},{'id':'kw','charge':True,'al':None,'me':False}] and '$3.48 left this week' in rz['rowB'] and rz['after']['amount']==25 and rz['after']['per']=='day' and rz['after']['sources']==['fnb','proshop'] and '$25.00 a day · Food & beverage, Pro shops' in rz['rowB2'] and rz['kwCharge'] is False and 'No charge privileges' in rz['kwRow']
            and bw['account']['allowance']['amount']==25 and bw['account']['allowance']['setBy']=='zw' and kw['account'].get('charge') is False and doc['_rev']==rev0+2,rz,ez)
        rb,eb=await portal('beckham@x.org',"""async()=>{ let err=''; try{ const {error}=await sb.rpc('member_allowance_set',{p_tenant:TENANT,p_member:'kw',p_allowance:null,p_charge:true}); err=error&&error.message; }catch(e){ err=e.message; } const c=document.querySelector('.card h2'); return {own:ME.allowance&&[ME.allowance.amount,ME.allowance.per,ME.allowance.left], fam:ME.familyAcct, canPay:ME.canPay, txt:(document.body.textContent.match(/\\$[\\d.]+ left today/)||[''])[0], card:!!document.getElementById('famCard'), err}; }""")
        bad+=check('the child\'s portal: his own allowance, no Family card, and the set function refuses him',rb['own']==[25,'day',0] and rb['fam'] is None and rb['canPay'] is False and rb['txt']=='$0.00 left today' and not rb['card'] and 'account holder' in (rb['err'] or ''),rb,eb)
        rk,ek=await portal('kelsey@x.org',"""async()=>{ let err=''; try{ const {error}=await sb.rpc('member_allowance_set',{p_tenant:TENANT,p_member:'kw',p_allowance:{amount:5,per:'day'},p_charge:true}); err=error&&error.message; }catch(e){ err=e.message; }
          const {error:e2}=await sb.rpc('member_allowance_set',{p_tenant:TENANT,p_member:'bw',p_allowance:null,p_charge:true}); return {card:!!document.getElementById('famCard'), meRow:!![...document.querySelectorAll('[data-alrow]')].find(x=>x.textContent.includes('you')), editMe:!!document.querySelector('[data-aledit="kw"]'), editB:!!document.querySelector('[data-aledit="bw"]'), err, e2:e2&&e2.message}; }""")
        doc=fdb.get('mga_hub','club'); bw=next(m for m in doc['members'] if m['id']=='bw')
        bad+=check('the spouse who may manage: the Family card, her own row read-only, cannot set her own, removes Beckham\'s',rk['card'] and rk['meRow'] and not rk['editMe'] and rk['editB'] and 'account holder' in (rk['err'] or '') and not rk['e2'] and 'allowance' not in bw['account'],rk,ek)
        # 5. the hub picks the portal's change up on its poll
        r=await hub.evaluate("""async()=>{ await new Promise(r=>setTimeout(r,1200)); return {bw:allowanceOf('bw'), kw:canCharge('kw')}; }""")
        bad+=check('the hub reads the portal\'s change: Beckham without an allowance again, Kelsey without charge privileges',r['bw'] is None and r['kw'] is False,r,e1)
        # 6. the station and a member booking refuse the same way (the trigger's words); the member search says what is left
        fdb.get('mga_hub','club'); d=fdb.rows[fdb._k('mga_hub','club','wccc')]['data']; next(m for m in d['members'] if m['id']=='bw')['account']['allowance']={'amount':10,'per':'week','sources':['fnb','facility']}
        for i in fdb._rows('acct_items'):
            if i.get('by_member')=='bw': i['void_at']='2026-12-07T00:00:00Z'
        import datetime; D=lambda n:(datetime.date.today()+datetime.timedelta(days=n)).isoformat()
        import hashlib; key='k'*24; fdb._rows('pos_stations').append({'id':'st1','tenant':'wccc','name':'Grill 1','kind':'register','outlet':'grill','expo':None,'key_hash':hashlib.sha256(key.encode()).hexdigest(),'revoked_at':None})
        fdb.me='u-pro@wccc.org'; sr=await fdb_rpc(fdb,'pos_members',{'p_key':key,'p_q':'beck'})
        chk=await fdb_rpc(fdb,'pos_check_put',{'p_key':key,'p_check':{'lines':[{'id':'l1','pid':'pr1','name':'Club sandwich','price':14,'qty':1}],'subtotal':14,'svc':2.52,'tax':0,'total':16.52,'member_id':'bw','server':'Sam'}})
        pay=await fdb_rpc(fdb,'pos_pay',{'p_key':key,'p_ticket':chk['data']['id'],'p_pay':{'method':'account','amount':16.52,'tip':None,'member_id':'bw','totals':{'subtotal':14,'svc':2.52,'tax':0},'lines':chk['data']['lines']}})
        fdb.me='u-beckham@x.org'; bk=await fdb_rpc(fdb,'member_book',{'p_tenant':'wccc','p_facility':'tennis','p_date':D(2),'p_time':'09:00','p_unit':1,'p_players':[],'p_note':''})
        next(m for m in d['members'] if m['id']=='bw')['account']['allowance']={'amount':30,'per':'week','sources':['facility']}
        bk2=await fdb_rpc(fdb,'member_book',{'p_tenant':'wccc','p_facility':'tennis','p_date':D(3),'p_time':'09:00','p_unit':1,'p_players':[],'p_note':''})
        bk3=await fdb_rpc(fdb,'member_book',{'p_tenant':'wccc','p_facility':'tennis','p_date':D(4),'p_time':'10:00','p_unit':1,'p_players':[],'p_note':''})
        bad+=check('the station and the portal: the member search carries what is left; a $16.52 check past a $10 allowance is refused; a $20 court fee outside / past it is refused, inside it books',
            sr['data'][0]['allow']['left']==10 and (pay['error'] or {}).get('message','')=='Over Beckham Walls’s allowance — $10.00 of $10.00 left this week' and (bk['error'] or {}).get('message','')=='Over Beckham Walls’s allowance — $10.00 of $10.00 left this week' and (bk2.get('data') or {}).get('ok') and (bk3['error'] or {}).get('message','')=='Over Beckham Walls’s allowance — $10.00 of $30.00 left this week',{'sr':sr['data'][0].get('allow'),'pay':pay.get('error'),'bk':bk.get('error'),'bk2':bk2.get('data'),'bk3':bk3.get('error')})
        bad+=bool(e1); print('hub errors',e1)
        await b.close()
    print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
async def fdb_rpc(fdb,fn,a): return json.loads(fdb._rpc(fn,a))
if __name__=="__main__": asyncio.run(main())
