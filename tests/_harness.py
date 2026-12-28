"""Shared test setup. local(): run a page with no Supabase. FakeDB + cloud(): a shared in-memory stand-in for
Postgres (atomic compare-and-swap, write counts per row) behind a fake supabase-js, for multi-device tests."""
import os,re,json,copy,collections,hashlib,uuid,datetime
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
XLSX=os.path.join(ROOT,'tests','node_modules','xlsx','dist','xlsx.full.min.js')
FAKE=os.path.join(ROOT,'tests','fake_supabase.js')
JSPDF=os.path.join(ROOT,'tests','node_modules','jspdf','dist','jspdf.umd.min.js')
async def _common(pg):
    await pg.route('**/fonts.googleapis.com/**',lambda r:r.fulfill(body='',content_type='text/css'))
    if os.path.exists(XLSX): await pg.route('**/xlsx.full.min.js',lambda r:r.fulfill(path=XLSX,content_type='text/javascript'))
    if os.path.exists(JSPDF): await pg.route('**/jspdf.umd.min.js',lambda r:r.fulfill(path=JSPDF,content_type='text/javascript'))
async def local(pg):
    await pg.route('**/config.js',lambda r:r.fulfill(body="window.MM_CONFIG={};",content_type='text/javascript'))
    await pg.route('**/supabase.min.js',lambda r:r.fulfill(body="",content_type='text/javascript'))
    await _common(pg)
PUBLIC=os.path.join(ROOT,'public')   # what build.sh writes and Render serves: the tests load the pages from there
def page(name): return 'file://'+os.path.join(PUBLIC,name)

class FakeDB:
    def __init__(self): self.rows={}; self.writes=collections.Counter(); self.reads=0; self.tenancy=False; self.admin=False; self.user_tenants=['wccc']; self.grants=None; self.me='u-board'; self.auth_users=[]; self.fn=True; self.mails=[]; self.payaccts={}; self.paylog=[]; self.payn=0; self.deluxe_decline=False; self.twilio=True; self.smsn=0; self.tfv_ok=False; self.tfv_reject=''; self.domain_ok=False; self.band_posts=[]
    # portal-setup.sql: a login (auth user + tenant_users row). role 'staff' | 'org'; orgs; manage
    def seed_login(self,email,tenant=None,role='staff',orgs=(),manage=False,name='',admin=False):
        uid='u-'+email; self.auth_users.append({'id':uid,'email':email,'password':'pw','created_at':'2026-01-01T00:00:00Z','last_sign_in_at':None,'confirmed':True,'name':name})
        if tenant: self._rows('tenant_users').append({'user_id':uid,'tenant':tenant,'role':role,'orgs':list(orgs),'manage':manage,'email':email,'name':name,'created_at':'2026-01-01T00:00:00Z'})
        if admin: self._rows('flagstick_admins').append({'user_id':uid,'email':email,'created_at':'2026-01-01T00:00:00Z'})
        return uid
    def _my_grant(self,tenant):
        return next((g for g in (self.grants if self.grants is not None else [r for r in self._rows('tenant_users') if r['user_id']==self.me]) if g['tenant']==tenant),None)
    def _cut_club(self,d,orgs):
        return {'id':'club','kind':'club','name':d.get('name'),'short':d.get('short'),'members':d.get('members',[]),'games':d.get('games',{}),'companies':d.get('companies',[]),'_rev':d.get('_rev'),'orgs':[o for o in d.get('orgs',[]) if o.get('id') in orgs]}
    def _k(self,table,id,tenant='wccc'): return (table,id) if tenant=='wccc' else (table,tenant+'/'+id)
    def seed(self,table,id,data,tenant='wccc'): self.rows[self._k(table,id,tenant)]={'table':table,'id':id,'tenant':tenant,'data':copy.deepcopy(data)}
    def get(self,table,id,tenant='wccc'): r=self.rows.get(self._k(table,id,tenant)); return copy.deepcopy(r['data']) if r else None
    # tenants-setup.sql: a tenant row; seeding one switches the fake into tenant mode
    def seed_tenant(self,slug,name,modules=None,hosts=(),login_email=None,status='active',plan='golf',kind='private'):
        self.tenancy=True; self._rows('tenants').append({'slug':slug,'name':name,'short':slug.upper(),'plan':plan,'kind':kind,'modules':modules or {'golf':True},'hosts':list(hosts),'login_email':login_email,'status':status,'notes':'','created_at':'2026-01-01T00:00:00Z'})
    def _match(self,row,filters):
        for kind,k,v in filters:
            if k=='id': val=row['id']
            elif k=='tenant': val=row.get('tenant','wccc')
            elif k=='data->>_rev': val=row['data'].get('_rev'); val=None if val is None else str(val)
            else: return False
            if kind=='eq' and val!=v: return False
            if kind=='is' and not(val is None and v is None): return False
        return True
    # ---- other tables (hub_keys …): plain rows with column filters
    def _fam(self,row):
        """family-setup.sql's trigger: a sub-account's charge lands on the holder's account, named"""
        try:
            club=self.get('mga_hub','club',row.get('tenant','wccc')) or {}; ms=club.get('members',[]); me=next((x for x in ms if x.get('id')==row.get('member_id')),None)
            hid=((me or {}).get('account') or {}).get('of')
            if me and hid and hid!=me['id'] and any(x.get('id')==hid for x in ms):
                nm=' '.join(filter(None,[me.get('first'),me.get('last')])); row['by_member']=me['id']; row['member_id']=hid
                if nm and not (row.get('descr') or '').startswith(nm+' · '): row['descr']=(nm+' · '+(row.get('descr') or ''))[:180]
        except Exception: pass
        return row
    def _nocharge(self,club,mid):
        """charge privileges (family-setup.sql): account.charge === false on the member or on their holder keeps the registers, the tee sheet and lessons off the account"""
        ms=club.get('members',[]); me=next((x for x in ms if x.get('id')==mid),None)
        if not me: return False
        hid=((me.get('account') or {}).get('of')) or mid; hm=next((x for x in ms if x.get('id')==hid),None) or me
        return (me.get('account') or {}).get('charge') is False or (hm.get('account') or {}).get('charge') is False
    def _rows(self,t): return self.rows.setdefault(('_tbl',t),{'table':t,'id':t,'data':[]})['data']
    AL_GATED=('fnb','proshop','tee','facility','lesson','guest')
    def _allow_state(self,club,tn,mid):
        """allowance-setup.sql's allowance_left: a sub-account's allowance with the period's spend (their own gated charges, by_member) and what is left"""
        ms=club.get('members',[]); me=next((x for x in ms if x.get('id')==mid),None)
        if not me: return None
        hid=((me.get('account') or {}).get('of')) or mid
        if hid==mid or not any(x.get('id')==hid for x in ms): return None
        al=(me.get('account') or {}).get('allowance') or {}
        try: amt=round(float(al.get('amount') or 0),2)
        except Exception: amt=0
        if amt<=0: return None
        per=al.get('per') if al.get('per') in ('day','week','month') else 'week'; today=datetime.date.today()
        fr=today if per=='day' else today.replace(day=1) if per=='month' else today-datetime.timedelta(days=today.weekday())
        src=[x for x in (al.get('sources') or []) if x in self.AL_GATED]
        sp=round(sum(float(i['amount']) for i in self._rows('acct_items') if i.get('tenant','wccc')==tn and i.get('by_member')==mid and i['kind']=='charge' and not i.get('void_at') and i.get('source') in self.AL_GATED and str(i.get('posted',''))>=fr.isoformat()),2)
        return {'amount':amt,'per':per,'sources':src,'spent':sp,'left':max(0,round(amt-sp,2)),'from':fr.isoformat()}
    def _allow_err(self,club,tn,mid,source,amount):
        """the trigger's refusal: a source the allowance does not cover, or an amount past what is left; None when fine"""
        if source not in self.AL_GATED: return None
        st=self._allow_state(club,tn,mid)
        if not st: return None
        nm=' '.join(filter(None,[next((x for x in club.get('members',[]) if x.get('id')==mid),{}).get('first'),next((x for x in club.get('members',[]) if x.get('id')==mid),{}).get('last')]))
        NAMES={'fnb':'food & beverage','proshop':'the pro shops','tee':'tee times','facility':'courts, cabanas & rooms','lesson':'lessons','guest':'guest fees'}
        if st['sources'] and source not in st['sources']: return '%s’s allowance doesn’t cover %s'%(nm,NAMES[source])
        if float(amount)>st['left']+0.004: return 'Over %s’s allowance — $%.2f of $%.2f left %s'%(nm,st['left'],st['amount'],{'day':'today','month':'this month'}.get(st['per'],'this week'))
        return None
    def _bklive(self,b):   # booking_live(): booked, checked in, or a public hold under 10 minutes old
        if b['status'] in ('booked','checked_in'): return True
        if b['status']!='pending': return False
        try: at=datetime.datetime.fromisoformat(str(b.get('created_at','')).replace('Z','+00:00')).replace(tzinfo=None)
        except Exception: return False
        return (datetime.datetime.utcnow()-at).total_seconds()<600
    def _pub_refund_due(self,club,b):   # public_refund_due(): the whole payment at or before the cut-off, the late share after it, nothing once started
        import zoneinfo
        f=next((f for f in ((club.get('booking') or {}).get('facilities') or []) if f['id']==b['facility']),{}); P=f.get('pub') or {}
        tz=zoneinfo.ZoneInfo((club.get('booking') or {}).get('tz') or 'America/Chicago')
        start=datetime.datetime.fromisoformat(b['date']+'T'+b['time']+':00').replace(tzinfo=tz); hrs=(start-datetime.datetime.now(tz)).total_seconds()/3600
        cut=float(24 if P.get('cancelHours') is None else P.get('cancelHours')); late=max(0,min(100,float(P.get('lateRefund') or 0))); paid=float(b.get('paid') or 0)-float(b.get('refunded') or 0)
        back=0 if hrs<=0 else (paid if hrs>=cut else round(paid*late/100,2))
        return {'hours':round(hrs,1),'cutoff':cut,'late':late,'refund':max(0,back),'started':hrs<=0,'full':hrs>=cut}
    def _pub_now(self,club):
        import zoneinfo
        tz=zoneinfo.ZoneInfo((club.get('booking') or {}).get('tz') or 'America/Chicago'); n=datetime.datetime.now(tz); return n.strftime('%Y-%m-%d'),n.strftime('%H:%M')
    def _col_match(self,row,filters):
        def get(k): return row.get(k,'wccc' if k=='tenant' else None)
        def one(kind,k,v):
            if kind=='eq': return get(k)==v
            if kind=='is': return get(k) is None if v is None else get(k)==v
            if kind=='in': return get(k) in (v or [])
            if kind=='ilike': return v.strip('%').lower() in str(get(k) or '').lower()
            if kind=='not': return not one(v[0],k,None if v[1]=='null' else v[1])
            if kind=='or':   # "name.ilike.%x%,tenant.is.null,tenant.eq.pines" — any part matches
                for part in v.split(','):
                    kk,op,vv=part.split('.',2)
                    if op=='is' and vv=='null': vv=None
                    if one(op,kk,vv): return True
                return False
            return True
        return all(one(kind,k,v) for kind,k,v in filters)
    # ---- the hub_key_* database functions, as in admin-links-setup.sql
    def _key_org(self,key):
        if not key or len(key)<16: return None
        h=hashlib.sha256(key.encode()).hexdigest()
        for r in self._rows('hub_keys'):
            if r['key_hash']==h and not r.get('revoked_at'): return r['org_id']
        return None
    def _key_tenant(self,key):
        h=hashlib.sha256(key.encode()).hexdigest() if key else None
        for r in self._rows('hub_keys'):
            if r['key_hash']==h and not r.get('revoked_at'): return r.get('tenant','wccc')
        return 'wccc'
    def _checkno(self,tn,outlet,day):
        C=self._rows('pos_counters'); c=next((x for x in C if x['tenant']==tn and x['outlet']==outlet and x['day']==day),None)
        if not c: c={'tenant':tn,'outlet':outlet,'day':day,'n':0}; C.append(c)
        c['n']+=1; d=day.replace('-','')[4:8]; body=d+'%03d'%c['n']; s=sum(int(ch)*[7,3,1][i%3] for i,ch in enumerate(body)); return '%s-%03d%d'%(d,c['n'],(10-s%10)%10)
    def _day_closed(self,tn,outlet,day): return any(x['tenant']==tn and x['outlet']==outlet and x['day']==day for x in self._rows('pos_days'))
    def _rpc(self,fn,a):
        err=lambda m:json.dumps({'data':None,'error':{'message':m,'code':'42501'}})
        if fn=='pos_next_check': return json.dumps({'data':self._checkno(a.get('p_tenant') or 'wccc',a['p_outlet'],a.get('p_day') or datetime.date.today().isoformat()),'error':None})
        if fn in('calcutta_get','calcutta_put'): return json.dumps({'data':None,'error':None})
        if fn=='course_regions':
            agg={}
            for r in self._rows('courses'):
                if r.get('status','live')!='live': continue
                k=(r.get('country') or 'US',r.get('state') or ''); x=agg.setdefault(k,{'country':k[0],'state':k[1],'n':0,'own':0,'ver':0}); x['n']+=1; x['own']+=1 if r.get('tenant') else 0; x['ver']+=1 if r.get('verified') else 0
            return json.dumps({'data':list(agg.values()),'error':None})
        if fn=='pay_online':
            t=next((t for t in self._rows('tenants') if t['slug']==a.get('p_tenant')),None); return json.dumps({'data':bool(t and (t.get('pay_status') or {}).get('ok')),'error':None})
        if fn=='tenant_lookup':
            if not self.tenancy: return json.dumps({'data':None,'error':{'message':'Could not find the function public.tenant_lookup(p_host) in the schema cache','code':'PGRST202'}})
            h=str(a.get('p_host') or '').lower().split(':')[0]
            t=next((t for t in self._rows('tenants') if h in (t['slug'],t['slug']+'.flagstickhub.com') or h in (t.get('hosts') or [])),None)
            return json.dumps({'data':(dict({k:t[k] for k in ('slug','name','short','plan','modules','status','login_email')},kind=t.get('kind','private'),courses=t.get('courses') or []) if t else None),'error':None})
        if fn=='my_access':
            grants=self.grants if self.grants is not None else [{'tenant':r['tenant'],'role':r['role'],'orgs':r['orgs'],'manage':r.get('manage',False),'name':r.get('name','')} for r in self._rows('tenant_users') if r['user_id']==self.me]
            tenants=sorted({g['tenant'] for g in grants}|set(self.user_tenants)) if self.grants is None and not self._rows('tenant_users') else sorted({g['tenant'] for g in grants})
            me_email=next((u['email'] for u in self.auth_users if u['id']==self.me),None) or 'board@test'
            return json.dumps({'data':{'admin':self.admin,'tenants':tenants,'grants':grants,'user_id':self.me,'email':me_email},'error':None})
        if fn=='member_allowance_set':
            me=next((u for u in self.auth_users if u['id']==self.me),None); em=(me or {}).get('email','').lower()
            if not em: return err('Not signed in')
            r=self.rows.get(self._k('mga_hub','club',a['p_tenant'])); club=(r or {}).get('data') or {}; ms=club.get('members',[])
            m=next((x for x in ms if str(x.get('email','')).lower()==em),None)
            if not m: return err('Your e-mail is not on the club directory')
            hid=((m.get('account') or {}).get('of')) or m['id']
            if hid!=m['id'] and not (m.get('account') or {}).get('pay'): return err('Only the account holder manages allowances')
            if a['p_member']==m['id']: return err('Your own allowance is set by the account holder')
            tgt=next((x for x in ms if x.get('id')==a['p_member']),None)
            if not tgt or ((tgt.get('account') or {}).get('of'))!=hid: return err('Not a member of this family account')
            acc=dict(tgt.get('account') or {}); pc=a.get('p_charge'); al=a.get('p_allowance')
            if pc is not None:
                if pc: acc.pop('charge',None)
                else: acc['charge']=False
            if not al or float(al.get('amount') or 0)<=0: acc.pop('allowance',None)
            else: acc['allowance']={'amount':round(float(al['amount']),2),'per':al.get('per') if al.get('per') in ('day','week','month') else 'week','sources':[x for x in (al.get('sources') or []) if x in self.AL_GATED],'setBy':m['id'],'setAt':'2026-12-07T00:00:00Z'}
            tgt['account']=acc; r['data']['_rev']=int(r['data'].get('_rev') or 0)+1; self.writes[('club' if a['p_tenant']=='wccc' else a['p_tenant']+'/club')]+=1
            return json.dumps({'data':{'ok':True,'charge':acc.get('charge') is not False,'allowance':self._allow_state(club,a['p_tenant'],a['p_member'])},'error':None})
        if fn in ('member_me','member_me_as'):
            me=next((u for u in self.auth_users if u['id']==self.me),None); em=(me or {}).get('email','').lower()
            club=self.get('mga_hub','club',a['p_tenant']) or {}
            if fn=='member_me_as':
                g=self._my_grant(a['p_tenant'])
                if not (self.admin or (g and g['role']=='staff')): return err('not allowed')
                m=next((x for x in club.get('members',[]) if x.get('id')==a.get('p_member')),None)
                if not m: return json.dumps({'data':{'member':None,'reason':'not a member','club':club.get('name')},'error':None})
                u0=next((r for r in self._rows('member_users') if r['tenant']==a['p_tenant'] and r['member_id']==m['id']),None)
                d=json.loads(self._rpc('member_me',dict(a,_as=m)))['data']; d['staffView']=True; d['signedIn']=(u0 or {}).get('last_seen') or ''; return json.dumps({'data':d,'error':None})
            if a.get('_as'): m=a['_as']
            else: m=next((x for x in club.get('members',[]) if str(x.get('email','')).lower()==em),None)
            if (not em and not a.get('_as')) or not m: return json.dumps({'data':{'member':None,'reason':'not a member' if em else 'not signed in','club':club.get('name')},'error':None})
            # family accounts: a sub-account signs in to the holder's account (family-setup.sql's member_family)
            hid=((m.get('account') or {}).get('of')) or m['id']; holder=next((x for x in club.get('members',[]) if x.get('id')==hid),None) if hid!=m['id'] else m
            if holder is None: holder=m; hid=m['id']
            fam_extra={'family':[' '.join(filter(None,[x.get('first'),x.get('last')])) for x in club.get('members',[]) if x.get('id')!=hid and ((x.get('account') or {}).get('of'))==hid and x.get('status','Active')!='Inactive'],
                       'holderName':' '.join(filter(None,[holder.get('first'),holder.get('last')])),
                       'sub':None if hid==m['id'] else {'id':m['id'],'first':m.get('first'),'last':m.get('last'),'rel':(m.get('account') or {}).get('rel')},
                       'canPay':True if hid==m['id'] else bool((m.get('account') or {}).get('pay')),
                       'canCharge':(m.get('account') or {}).get('charge') is not False and (holder.get('account') or {}).get('charge') is not False,
                       'allowance':None if hid==m['id'] else self._allow_state(club,a['p_tenant'],m['id']),
                       'familyAcct':([{'id':x['id'],'first':x.get('first'),'last':x.get('last'),'rel':(x.get('account') or {}).get('rel'),'memberNo':x.get('memberNo'),'charge':(x.get('account') or {}).get('charge') is not False,'pay':bool((x.get('account') or {}).get('pay')),'me':x['id']==m['id'],'allowance':self._allow_state(club,a['p_tenant'],x['id'])} for x in sorted(club.get('members',[]),key=lambda x:(x.get('first') or '',x.get('last') or '')) if x.get('id')!=hid and ((x.get('account') or {}).get('of'))==hid and x.get('status','Active')!='Inactive'] if (hid==m['id'] or (m.get('account') or {}).get('pay')) else None)}
            signer=m; m=holder
            rows=self._rows('member_users'); u=next((r for r in rows if r['tenant']==a['p_tenant'] and r['member_id']==signer['id']),None)
            if not u:
                if a.get('_as'): u={'autopay':False,'pm_label':None,'pay_method':None}
                else: u={'tenant':a['p_tenant'],'member_id':signer['id'],'email':em,'user_id':self.me,'autopay':False,'stripe_customer':None,'stripe_pm':None,'pm_label':None,'pay_method':None,'created_at':'2026-10-26T00:00:00Z','last_seen':None}; rows.append(u)
            if not a.get('_as'): u['last_seen']='2026-10-26T12:00:00Z'
            if signer is not m: u=next((r for r in rows if r['tenant']==a['p_tenant'] and r['member_id']==m['id']),None) or {'autopay':False,'pm_label':None,'pay_method':None}   # the wallet and autopay are the holder's
            wallet=[{k:w.get(k) for k in ('id','kind','label','nickname','exp','is_default','created_at')} for w in sorted([w for w in self._rows('member_payment_methods') if w['tenant']==a['p_tenant'] and w['member_id']==m['id'] and not w.get('removed_at')],key=lambda w:(not w.get('is_default'),w.get('created_at','')))]
            items=sorted([i for i in self._rows('acct_items') if i.get('tenant','wccc')==a['p_tenant'] and i['member_id']==m['id'] and not i.get('void_at')],key=lambda i:(i.get('posted',''),i.get('created_at','')))
            st=sorted([x for x in self._rows('acct_statements') if x.get('tenant','wccc')==a['p_tenant'] and x['member_id']==m['id']],key=lambda x:x['period_end'],reverse=True)
            t=next((t for t in self._rows('tenants') if t['slug']==a['p_tenant']),{})
            facs=[f for f in ((club.get('booking') or {}).get('facilities') or []) if f.get('members',True)]
            bks=sorted([b for b in self._rows('bookings') if b.get('tenant','wccc')==a['p_tenant'] and b['member_id']==m['id'] and b['status'] in ('booked','checked_in') and b['date']>=datetime.date.today().isoformat()],key=lambda b:(b['date'],b['time']))
            return json.dumps({'data':{'member':{k:m.get(k) for k in ('id','first','last','memberNo','email','address1','city','state','zip','status')},'club':club.get('name'),'message':(club.get('billing') or {}).get('message'),'items':items,'statements':st,'facilities':facs,'bookings':bks,'events':sorted([e for e in (club.get('events') or []) if e.get('public',True) and (e.get('end') or e['date'])>=datetime.date.today().isoformat()],key=lambda e:(e['date'],e.get('start') or '')),'brand':(club.get('brand') or {}).get('logo'),'autopay':u.get('autopay',False),'pm_label':u.get('pm_label'),'autopay_method':u.get('pay_method'),'wallet':wallet,'online':bool((t.get('pay_status') or {}).get('ok')) or (bool(t.get('stripe_account')) and bool((t.get('stripe_status') or {}).get('charges_enabled'))),**fam_extra},'error':None})
        if fn.startswith('pos_') or fn=='staff_clock':
            key=a.get('p_key') or ''; h=hashlib.sha256(key.encode()).hexdigest() if key else None
            st=next((r for r in self._rows('pos_stations') if r['key_hash']==h and not r.get('revoked_at')),None) if len(key)>=16 else None
            if not st: return json.dumps({'data':None,'error':{'message':'This station link is not valid','code':'42501'}})
            tn=st.get('tenant','wccc'); club=self.get('mga_hub','club',tn) or {}; pos=club.get('pos') or {}; outlet=next((o for o in pos.get('outlets',[]) if o['id']==st.get('outlet')),None) or {}
            tix=self._rows('pos_tickets'); fires=self._rows('pos_fires'); now=datetime.datetime.utcnow().isoformat()+'Z'
            STAFF=club.get('staff') or pos.get('staff') or []; DEPT=st.get('dept') or (('fnb' if outlet.get('kind')=='fnb' else (outlet.get('dept') or 'golf')) if outlet else None)
            fits=lambda x:x.get('active',True) and (not st.get('outlet') or not x.get('outlets') or st['outlet'] in x['outlets']) and (not DEPT or not x.get('depts') or DEPT in x['depts'])
            if fn=='staff_clock':
                pin=str(a.get('p_pin') or ''); hh=hashlib.sha256((tn+':'+pin).encode()).hexdigest() if len(pin)>=4 else None
                x=next((x for x in STAFF if x.get('pin')==hh and fits(x)),None)
                if not x: return json.dumps({'data':None,'error':None})
                CK=self._rows('staff_clock'); r=next((c for c in sorted(CK,key=lambda c:c['in_at'],reverse=True) if c['staff_id']==x['id'] and not c.get('out_at')),None)
                if a.get('p_action')=='in' and not r: r={'id':str(uuid.uuid4()),'tenant':tn,'staff_id':x['id'],'name':x['name'],'dept':DEPT,'in_at':now,'out_at':None,'station':st['id'],'note':None}; CK.append(r)
                elif a.get('p_action')=='out' and r: r['out_at']=now
                return json.dumps({'data':{'id':x['id'],'name':x['name'],'role':x.get('role','staff'),'dept':DEPT,'open':({'id':r['id'],'in_at':r['in_at']} if r and not r.get('out_at') else None),'last':({'id':r['id'],'in_at':r['in_at'],'out_at':r['out_at']} if r and r.get('out_at') else None)},'error':None})
            if fn=='pos_boot':
                st['last_seen']=now; t=next((t for t in self._rows('tenants') if t['slug']==tn),{}); mods=t.get('modules') or {}
                staff=[{'id':x['id'],'name':x['name'],'role':x.get('role','server')} for x in STAFF if fits(x)]
                items=(club.get('billing') or {}).get('items') or []; it=next((x for x in items if x['id']==outlet.get('item')),None)
                return json.dumps({'data':{'station':{'id':st['id'],'name':st['name'],'kind':st['kind'],'expo':st.get('expo'),'outlet':st.get('outlet'),'dept':DEPT},'club':club.get('name'),'brand':(club.get('brand') or {}).get('logo'),'tenant':tn,'outlet':outlet,'products':[x for x in pos.get('products',[]) if x['outlet']==st['outlet'] and x.get('active',True)],'staff':staff,'rates':{'tax':((club.get('billing') or {}).get('tax') or {}).get('rate',0),'svc':((club.get('billing') or {}).get('svc') or {}).get('rate',0)},'item':it,'billing':bool(mods.get('billing') or mods.get('club'))},'error':None})
            if fn=='pos_pin':
                pin=str(a.get('p_pin') or ''); hh=hashlib.sha256((tn+':'+pin).encode()).hexdigest() if len(pin)>=4 else None
                x=next((x for x in STAFF if x.get('pin')==hh and fits(x)),None)
                return json.dumps({'data':{'id':x['id'],'name':x['name'],'role':x.get('role','server')} if x else None,'error':None})
            if fn=='pos_members':
                q=str(a.get('p_q') or '').lower(); L=[m for m in club.get('members',[]) if m.get('status','Active')!='Inactive' and len(q)>=2 and (q in (m.get('first','')+' '+m.get('last','')).lower() or m.get('memberNo','')==q)][:8]
                return json.dumps({'data':[{'id':m['id'],'name':(m.get('first','')+' '+m.get('last','')).strip(),'memberNo':m.get('memberNo'),'suspended':(m.get('billing') or {}).get('status')=='suspended','nocharge':self._nocharge(club,m['id']),'allow':self._allow_state(club,tn,m['id'])} for m in L],'error':None})
            if fn=='pos_checks': return json.dumps({'data':[t for t in tix if t.get('tenant','wccc')==tn and t['outlet']==st['outlet'] and t['status'] in ('open','slip')],'error':None})
            if fn=='pos_check_put':
                c=dict(a['p_check']); cid=c.get('id') or str(uuid.uuid4()); ex=next((t for t in tix if t['id']==cid),None)
                row={'id':cid,'tenant':tn,'outlet':st['outlet'],'station':st['id'],'table_no':c.get('table_no'),'server':c.get('server'),'server_id':c.get('server_id'),'guests':c.get('guests') or 0,'member_id':c.get('member_id'),'guest':c.get('guest'),'lines':c.get('lines') or [],'note':c.get('note'),'subtotal':c.get('subtotal') or 0,'svc':c.get('svc') or 0,'tax':c.get('tax') or 0,'tip':c.get('tip') or 0,'total':c.get('total') or 0,'status':'open','paid':None,'acct_item':None,'created_at':(ex or {}).get('created_at') or now,'created_by':c.get('server') or 'station','updated_at':now,'closed_at':None,'void_at':None,'void_reason':None}
                if not ex: row['day']=c.get('day') or datetime.date.today().isoformat(); row['check_no']=self._checkno(tn,st['outlet'],row['day'])
                if ex:
                    if ex['status']!='open': return json.dumps({'data':ex,'error':None})
                    ex.update({k:row[k] for k in ('table_no','server','server_id','guests','member_id','guest','lines','note','subtotal','svc','tax','tip','total','updated_at')}); row=ex
                else: tix.append(row)
                return json.dumps({'data':row,'error':None})
            r=next((t for t in tix if t['id']==a.get('p_ticket') and t.get('tenant','wccc')==tn and t['outlet']==st['outlet']),None)
            if fn=='pos_fire':
                if not r or r['status']!='open': return err('Check not open')
                co=a.get('p_course'); ok=lambda l:l.get('route') and not l.get('fired') and (co is None or int(l.get('course') or 0) in (0,co))
                routes=sorted({l.get('route') for l in r['lines'] if ok(l)})
                for e in routes: fires.append({'id':str(uuid.uuid4()),'tenant':tn,'outlet':st['outlet'],'expo':e,'station':st['id'],'ticket':r['id'],'table_no':r.get('table_no'),'server':r.get('server'),'lines':[l for l in r['lines'] if ok(l) and l.get('route')==e],'note':('Course %s'%co) if co and co>1 else None,'fired_at':now,'done_at':None})
                for l in r['lines']:
                    if ok(l): l['fired']=True; l['fired_at']=now
                return json.dumps({'data':{'fired':len(routes),'lines':r['lines']},'error':None})
            if fn=='pos_pay':
                if not r or r['status']!='open': return err('Check not open')
                d=a.get('p_pay') or {}
                if d.get('totals'): r['subtotal']=d['totals']['subtotal']; r['svc']=d['totals']['svc']; r['tax']=d['totals']['tax']; r['lines']=d.get('lines') or r['lines']
                method=d.get('method') or 'cash'; amt=round(float(d.get('amount') or 0),2); tip=None if d.get('tip') is None else round(float(d.get('tip')),2)
                if tip is None and method not in ('account','card'): tip=0
                net=round(amt-(tip or 0),2); mid=d.get('member_id')
                if net<=0: return err('Nothing to pay')
                owed=round(r['subtotal']+r['svc']+r['tax'],2); paid=round(sum(float(p['amount'])-float(p.get('tip') or 0) for p in r.get('payments') or []),2)
                if net>owed-paid+0.01: return err('That is more than what is owed')
                pay={'id':str(uuid.uuid4()),'method':method,'amount':amt,'tip':tip,'member_id':mid,'label':d.get('label'),'at':now,'by':r.get('server')}
                if method=='account':
                    if not mid: return err('Pick the member first')
                    m=next((x for x in club.get('members',[]) if x['id']==mid),None)
                    if not m: return err('Unknown member')
                    if (m.get('billing') or {}).get('status')=='suspended': return err('This member is suspended — no charges to the account')
                    if self._nocharge(club,mid): return err('No charge privileges — %s cannot charge to the account'%(m.get('first','')+' '+m.get('last','')).strip())
                    items=(club.get('billing') or {}).get('items') or []; it=next((x for x in items if x['id']==outlet.get('item','fnb')),{'id':outlet.get('item','fnb'),'source':'fnb','gl':''}); share=net/owed if owed else 1
                    ae=self._allow_err(club,tn,mid,it.get('source','fnb'),amt)
                    if ae: return err(ae)
                    aid=str(uuid.uuid4()); self._rows('acct_items').append(self._fam({'id':aid,'tenant':tn,'member_id':mid,'kind':'charge','source':it.get('source','fnb'),'item':it['id'],'gl':it.get('gl',''),'ref':'pos:%s:%s'%(r['id'],pay['id']),'descr':(outlet.get('name') or st['outlet'])+' · '+(d.get('label') or ', '.join(l['name'] for l in r['lines']))+((' · tip %s'%tip) if tip else ''),'amount':amt,'tax':round(r['tax']*share,2),'svc':round(r['svc']*share,2),'method':None,'reference':None,'posted':datetime.date.today().isoformat(),'void_at':None,'void_reason':None,'created_at':now,'created_by':r.get('server') or 'station'})); pay['acct_item']=aid
                r['payments']=(r.get('payments') or [])+[pay]; paid=round(paid+net,2)
                if paid>=owed-0.005:
                    tips=round(sum(float(p.get('tip') or 0) for p in r['payments']),2); pending=any(p['method'] in ('account','card') and p.get('tip') is None for p in r['payments'])
                    r.update({'tip':tips,'total':round(owed+tips,2),'paid':'split' if len(r['payments'])>1 else method,'member_id':mid or r.get('member_id'),'acct_item':pay.get('acct_item') or r.get('acct_item'),'status':'slip' if pending else 'closed','closed_at':now,'updated_at':now})
                else: r.update({'member_id':mid or r.get('member_id'),'updated_at':now})
                return json.dumps({'data':r,'error':None})
            if fn=='pos_shift':
                day=str(a.get('p_date') or datetime.date.today().isoformat())
                return json.dumps({'data':[t for t in tix if t.get('tenant','wccc')==tn and t['outlet']==st['outlet'] and t['status'] in ('closed','void') and (t.get('day') or str(t.get('closed_at') or t.get('void_at') or '')[:10])==day],'error':None})
            if fn=='pos_close':
                if not r or r['status']!='open': return err('Check not open')
                d=a.get('p_data') or {}; paid=d.get('paid') or 'cash'
                for k in ('lines','tip','subtotal','svc','tax','total','member_id','guest'):
                    if d.get(k) is not None: r[k]=d[k]
                r.update({'paid':paid,'status':'closed','closed_at':now,'updated_at':now})
                if paid=='account':
                    if not r.get('member_id'): return err('Pick the member first')
                    m=next((x for x in club.get('members',[]) if x['id']==r['member_id']),None)
                    if not m: return err('Unknown member')
                    if (m.get('billing') or {}).get('status')=='suspended': return err('This member is suspended — no charges to the account')
                    if self._nocharge(club,r['member_id']): return err('No charge privileges — %s cannot charge to the account'%(m.get('first','')+' '+m.get('last','')).strip())
                    items=(club.get('billing') or {}).get('items') or []; it=next((x for x in items if x['id']==outlet.get('item','fnb')),{'id':outlet.get('item','fnb'),'source':'fnb','gl':''})
                    ae=self._allow_err(club,tn,r['member_id'],it.get('source','fnb'),r['total'])
                    if ae: return err(ae)
                    aid=str(uuid.uuid4()); self._rows('acct_items').append(self._fam({'id':aid,'tenant':tn,'member_id':r['member_id'],'kind':'charge','source':it.get('source','fnb'),'item':it['id'],'gl':it.get('gl',''),'ref':'pos:'+r['id'],'descr':(outlet.get('name') or st['outlet'])+' · '+', '.join((str(l['qty'])+'× ' if l['qty']>1 else '')+l['name'] for l in r['lines']),'amount':r['total'],'tax':r['tax'],'svc':r['svc'],'method':None,'reference':None,'posted':datetime.date.today().isoformat(),'void_at':None,'void_reason':None,'created_at':now,'created_by':r.get('server') or 'station'})); r['acct_item']=aid
                return json.dumps({'data':r,'error':None})
            if fn=='pos_settle':
                if not r or r['status']!='slip': return err('Nothing to close out')
                tips={x['id']:round(float(x.get('tip') or 0),2) for x in (a.get('p_tips') or [])}; tot=0
                for p in r['payments']:
                    if p.get('tip') is None or p['id'] in tips:
                        t=max(0,tips.get(p['id'],0)); p['amount']=round(float(p['amount'])-float(p.get('tip') or 0)+t,2); p['tip']=t
                        if p['method']=='account' and t>0 and p.get('acct_item'):
                            for i in self._rows('acct_items'):
                                if i['id']==p['acct_item'] and not i.get('void_at'): i['amount']=round(float(i['amount'])+t,2); i['tip']=round(float(i.get('tip') or 0)+t,2); i['descr']=(i['descr']+' · tip %s'%t)[:180]
                    tot+=float(p.get('tip') or 0)
                r.update({'tip':round(tot,2),'total':round(r['subtotal']+r['svc']+r['tax']+tot,2),'status':'closed','updated_at':now})
                return json.dumps({'data':r,'error':None})
            if fn=='pos_reopen':
                if not r: return err('Unknown check')
                if r['status']!='open' and self._day_closed(tn,st['outlet'],r.get('day') or str(r.get('closed_at') or r.get('created_at') or '')[:10]): return err("That day is closed — a manager reopens it from the hub's close-out page")
                if r['status']!='open':
                    for i in self._rows('acct_items'):
                        if (i['id']==r.get('acct_item') or str(i.get('ref','')).startswith('pos:'+r['id'])) and not i.get('void_at'): i['void_at']=now; i['void_reason']='Check reopened at the station'
                    r.update({'status':'open','closed_at':None,'paid':None,'payments':[],'acct_item':None,'void_at':None,'void_reason':None,'tip':0,'updated_at':now})
                return json.dumps({'data':r,'error':None})
            if fn=='pos_void':
                if not r: return err('Unknown check')
                if self._day_closed(tn,st['outlet'],r.get('day') or str(r.get('closed_at') or r.get('created_at') or '')[:10]): return err("That day is closed — a manager reopens it from the hub's close-out page")
                r.update({'status':'void','void_at':now,'void_reason':a.get('p_reason') or '','updated_at':now})
                for i in self._rows('acct_items'):
                    if (i['id']==r.get('acct_item') or str(i.get('ref','')).startswith('pos:'+r['id'])) and not i.get('void_at'): i['void_at']=now; i['void_reason']='Check voided at the station: '+(a.get('p_reason') or '')
                return json.dumps({'data':True,'error':None})
            if fn=='pos_expo':
                if st['kind']!='expo': return json.dumps({'data':None,'error':None})
                mine=[f for f in fires if f.get('tenant','wccc')==tn and f['expo']==st.get('expo')]
                return json.dumps({'data':{'station':{'id':st['id'],'name':st['name'],'outlet':st['outlet'],'expo':st.get('expo')},'open':sorted([f for f in mine if not f['done_at']],key=lambda f:f['fired_at']),'done':sorted([f for f in mine if f['done_at']],key=lambda f:f['done_at'],reverse=True)[:12]},'error':None})
            if fn=='pos_bump':
                for f in fires:
                    if f['id']==a.get('p_fire') and f['expo']==st.get('expo'): f['done_at']=None if a.get('p_undo') else now
                return json.dumps({'data':True,'error':None})
        if fn in ('public_booking_doc','public_slots','public_manage'):   # public-booking-setup.sql, in miniature (names never leave)
            tn=a.get('p_tenant'); t=next((t for t in self._rows('tenants') if t['slug']==tn and t.get('status','active') in ('active','trial')),None); club=self.get('mga_hub','club',tn) or {}
            if fn=='public_booking_doc':
                if not t: return json.dumps({'data':None,'error':None})
                B=club.get('booking') or {}; facs=[dict({k:f.get(k) for k in ('id','name','kind','units','unitNames','open','close','slot','cap')},pub=f.get('pub')) for f in (B.get('facilities') or []) if (f.get('pub') or {}).get('on')]
                return json.dumps({'data':{'tenant':tn,'club':t['name'],'brand':(club.get('brand') or {}).get('logo'),'tz':B.get('tz') or 'America/Chicago','intro':B.get('pubIntro') or '','online':bool((t.get('pay_status') or {}).get('ok')),'facilities':sorted(facs,key=lambda f:f['name'])},'error':None})
            if fn=='public_slots':
                day=str(a['p_date']); taken=[{'time':b['time'],'unit':b['unit'],'n':max(1,len(b.get('players') or []))} for b in self._rows('bookings') if b.get('tenant','wccc')==tn and b['facility']==a['p_facility'] and b['date']==day and self._bklive(b)]
                blocked=[{'from':k['from_t'],'to':k['to_t'],'units':k.get('units')} for k in self._rows('booking_blocks') if k.get('tenant','wccc')==tn and k['facility']==a['p_facility'] and k['date']==day]
                return json.dumps({'data':{'taken':taken,'blocked':blocked},'error':None})
            if fn=='public_manage':
                h=hashlib.sha256(str(a.get('p_token') or '').encode()).hexdigest(); b=next((b for b in self._rows('bookings') if b.get('tenant','wccc')==tn and b.get('manage_hash')==h),None)
                if not b: return json.dumps({'data':None,'error':None})
                f=next((f for f in ((club.get('booking') or {}).get('facilities') or []) if f['id']==b['facility']),{})
                return json.dumps({'data':{'id':b['id'],'facility':f.get('name',b['facility']),'kind':f.get('kind'),'unitName':((f.get('unitNames') or [])+['']*9)[b['unit']-1],'unit':b['unit'],'date':b['date'],'time':b['time'],'players':b.get('players') or [],'name':(b.get('guest') or {}).get('name'),'email':(b.get('guest') or {}).get('email'),'status':b['status'],'paid':b.get('paid'),'refunded':b.get('refunded'),'note':b.get('note'),'cancel':self._pub_refund_due(club,b)},'error':None})
        if fn in ('member_slots','member_book','member_cancel'):   # booking-setup.sql, in miniature
            me=next((u for u in self.auth_users if u['id']==self.me),None); em=(me or {}).get('email','').lower()
            club=self.get('mga_hub','club',a['p_tenant']) or {}; m=next((x for x in club.get('members',[]) if str(x.get('email','')).lower()==em),None)
            mid=m and m['id']; rows=self._rows('bookings'); live=lambda b:b.get('tenant','wccc')==a['p_tenant'] and self._bklive(b)
            if fn=='member_slots':
                day=str(a['p_date']); taken=[{'time':b['time'],'unit':b['unit'],'n':max(1,len(b.get('players') or [])),'mine':b['member_id']==mid} for b in rows if live(b) and b['facility']==a['p_facility'] and b['date']==day]
                mine=sorted([b for b in rows if live(b) and b['member_id']==mid and b['date']>=datetime.date.today().isoformat()],key=lambda b:(b['date'],b['time']))
                blocked=[{'from':k['from_t'],'to':k['to_t'],'units':k.get('units'),'reason':k.get('reason')} for k in self._rows('booking_blocks') if k.get('tenant','wccc')==a['p_tenant'] and k['facility']==a['p_facility'] and k['date']==day]
                return json.dumps({'data':{'taken':taken,'mine':mine,'blocked':blocked},'error':None})
            if fn=='member_book':
                if not mid: return err('Your e-mail is not on the club directory')
                f=next((f for f in ((club.get('booking') or {}).get('facilities') or []) if f['id']==a['p_facility']),None)
                if not f: return err('Unknown facility')
                if not f.get('members',True): return err('This facility is booked by the club office')
                if (m.get('billing') or {}).get('status')=='suspended': return err('Your account is suspended — please see the club office')
                if f.get('fee') and float((f.get('fee') or {}).get('amount') or 0)>0 and self._nocharge(club,mid): return err('No charge privileges — this booking’s fee cannot go on your account; please see the club office')
                day=str(a['p_date']); today=datetime.date.today()
                if day<today.isoformat(): return err('That day has passed')
                if day>(today+datetime.timedelta(days=int(f.get('lead',7)))).isoformat(): return err('Members may book up to %s days ahead'%f.get('lead',7))
                t=a['p_time']; mins=lambda x:int(x[:2])*60+int(x[3:5])
                if t<f.get('open','00:00') or t>=f.get('close','24:00') or (mins(t)-mins(f.get('open','00:00')))%max(1,int(f.get('slot',60))): return err('Not a bookable time')
                blk=next((k for k in self._rows('booking_blocks') if k.get('tenant','wccc')==a['p_tenant'] and k['facility']==f['id'] and k['date']==day and k['from_t']<=t<k['to_t'] and (not k.get('units') or a['p_unit'] in k['units'])),None)
                if blk: return err('That time is not available — %s'%(blk.get('reason') or 'closed'))
                players=a.get('p_players') or []; n=max(1,len(players)); cap=max(1,int(f.get('cap',1)))
                if n>cap: return err('At most %s per booking'%cap)
                same=[b for b in rows if live(b) and b['facility']==f['id'] and b['date']==day and b['time']==t and b['unit']==a['p_unit']]; used=sum(max(1,len(b.get('players') or [])) for b in same)
                if f.get('kind')=='tee':
                    if used+n>cap: return err('That tee time is full')
                elif same: return err('That time is taken')
                if f.get('onePerDay',True) and any(b for b in rows if live(b) and b['facility']==f['id'] and b['date']==day and b['member_id']==mid): return err('You already have a booking here that day')
                bid=str(uuid.uuid4()); aid=None; fee=float((f.get('fee') or {}).get('amount') or 0)
                if fee>0:
                    per=(f.get('fee') or {}).get('per','booking'); it=next((x for x in ((club.get('billing') or {}).get('items') or []) if x['id']==(f.get('fee') or {}).get('item','facility')),{'id':'facility','source':'facility','gl':''})
                    ae=self._allow_err(club,a['p_tenant'],mid,it.get('source','facility'),round(fee*n if per=='player' else fee,2))
                    if ae: return err(ae)
                    aid=str(uuid.uuid4()); self._rows('acct_items').append(self._fam({'id':aid,'tenant':a['p_tenant'],'member_id':mid,'kind':'charge','source':it.get('source','facility'),'item':it['id'],'gl':it.get('gl',''),'ref':'bk:'+bid,'descr':f['name']+' · '+day+' '+t,'amount':round(fee*n if per=='player' else fee,2),'tax':0,'svc':0,'method':None,'reference':None,'posted':today.isoformat(),'void_at':None,'void_reason':None,'created_at':datetime.datetime.utcnow().isoformat()+'Z','created_by':'member'}))
                rows.append({'id':bid,'tenant':a['p_tenant'],'facility':f['id'],'date':day,'time':t,'unit':a['p_unit'],'member_id':mid,'name':(m.get('first','')+' '+m.get('last','')).strip(),'players':players,'note':a.get('p_note') or '','status':'booked','source':'member','acct_item':aid,'created_by':'member','created_at':datetime.datetime.utcnow().isoformat()+'Z','cancelled_at':None})
                return json.dumps({'data':{'ok':True,'id':bid},'error':None})
            b=next((b for b in rows if b['id']==a['p_id'] and b.get('tenant','wccc')==a['p_tenant'] and b['member_id']==mid),None)
            if not b: return err('Not your booking')
            if b['status']!='booked': return err('This booking can no longer be cancelled')
            b['status']='cancelled'; b['cancelled_at']=datetime.datetime.utcnow().isoformat()+'Z'
            if b.get('acct_item'):
                for i in self._rows('acct_items'):
                    if i['id']==b['acct_item'] and not i.get('void_at'): i['void_at']=b['cancelled_at']; i['void_reason']='Booking cancelled by the member'
            return json.dumps({'data':True,'error':None})
        if fn=='member_autopay_off':
            for r in self._rows('member_users'):
                if r['tenant']==a['p_tenant'] and r.get('user_id')==self.me: r['autopay']=False; r['stripe_pm']=None; r['pay_method']=None; r['pm_label']=None
            return json.dumps({'data':True,'error':None})
        if fn=='scoped_read':
            g=self._my_grant(a['p_tenant']); d=self.get('mga_hub',a['p_id'],a['p_tenant'])
            if self.admin or (g and (g['role']=='staff' or a['p_id'] in g['orgs'])): self.reads+=1; return json.dumps({'data':d,'error':None})
            if a['p_id']=='club' and g: self.reads+=1; return json.dumps({'data':self._cut_club(d,g['orgs']) if d else None,'error':None})
            return err('not allowed')
        if fn=='scoped_people':
            r=self.rows.get(self._k('mga_hub','club',a['p_tenant']))
            if not r: return json.dumps({'data':False,'error':None})
            have={m.get('id') for m in r['data'].get('members',[])}; add=[p for p in a['p_people'] if isinstance(p,dict) and p.get('id') and p['id'] not in have]
            if add: r['data']['members']=r['data'].get('members',[])+copy.deepcopy(add); r['data']['_rev']=int(r['data'].get('_rev') or 0)+1; self.writes[('club' if a['p_tenant']=='wccc' else a['p_tenant']+'/club')]+=1
            return json.dumps({'data':True,'error':None})
        if fn=='fs_next_number':   # flagstick-office-setup.sql: one counter per document kind
            base={'lead':2000,'estimate':1000,'contract':7000,'invoice':9000}.get(a.get('p_kind'),1); C=self._rows('fs_counters'); c=next((x for x in C if x['kind']==a.get('p_kind')),None)
            if not c: c={'kind':a.get('p_kind'),'n':base}; C.append(c)
            else: c['n']+=1
            return json.dumps({'data':c['n'],'error':None})
        if fn in('fs_proposal_get','fs_proposal_accept'):   # flagstick-proposals-setup.sql: the client's page, by the proposal's token
            e=next((x for x in self._rows('fs_estimates') if x.get('token') and x['token']==a.get('p_token')),None)
            if fn=='fs_proposal_get':
                if not e or not e.get('pub'): return json.dumps({'data':None,'error':None})
                if getattr(self,'anon',False) or a.get('_anon'): e['views']=int(e.get('views') or 0)+1; e['viewed_at']=datetime.datetime.utcnow().isoformat()+'Z'
                d=copy.deepcopy(e['pub']); d.update({'status':e.get('status'),'accept':e.get('accept'),'expired':bool(e.get('expires_on') and e['expires_on']<datetime.date.today().isoformat())})
                return json.dumps({'data':d,'error':None})
            bad=lambda m:json.dumps({'data':None,'error':{'message':m,'code':'P0001'}})
            if not e or not e.get('pub'): return bad('This proposal link is not valid')
            if e.get('status') in('accepted','converted'): return json.dumps({'data':{'ok':True,'already':True,'accept':e.get('accept')},'error':None})
            if e.get('status')!='sent': return bad('This proposal is not open for acceptance')
            if e.get('expires_on') and e['expires_on']<datetime.date.today().isoformat(): return bad('This proposal has expired')
            nm=(a.get('p_name') or '').strip(); ti=(a.get('p_title') or '').strip(); em=(a.get('p_email') or '').strip()
            if len(nm)<2: return bad('Type your full name')
            if len(ti)<2: return bad('Add your title')
            if '@' not in em: return bad('Add your e-mail address')
            offered=[int(t['months']) for t in (e['pub'].get('terms') or [])]; term=a.get('p_term') or e['pub'].get('term')
            if offered and int(term) not in offered: return bad('That contract length is not offered')
            acc={'name':nm,'title':ti,'email':em,'term':int(term),'at':datetime.datetime.utcnow().isoformat()+'Z','ip':'203.0.113.7','ua':'test'}
            e.update({'accept':acc,'status':'accepted','accepted_at':acc['at'],'accepted_by':nm+', '+ti})
            return json.dumps({'data':{'ok':True,'accept':acc},'error':None})
        if fn=='admin_users_info':
            return json.dumps({'data':[{k:u.get(k) for k in ('id','email','created_at','last_sign_in_at','confirmed','name')} for u in self.auth_users if u['id'] in a['p_ids']],'error':None})
        if fn=='admin_user_by_email':
            u=next((u for u in self.auth_users if u['email'].lower()==str(a['p_email']).strip().lower()),None)
            return json.dumps({'data':({k:u.get(k) for k in ('id','email','created_at','last_sign_in_at','confirmed')} if u else None),'error':None})
        # the public scoring page's functions, as in golf-setup.sql, over the golf_events / golf_scores tables
        if fn=='golf_event':
            r=next((r for r in self._rows('golf_events') if str(r.get('slug','')).lower()==str(a.get('p_slug','')).strip().lower()),None)
            return json.dumps({'data':dict(copy.deepcopy(r['public']),id=r['id'],wrap=copy.deepcopy(r.get('wrap')),teePicks=copy.deepcopy(r.get('tee_picks') or {})) if r else None,'error':None})
        # tee-box-setup.sql: the tee box a team played on a hole, never more often than the challenge allows on that nine
        if fn=='golf_tee':
            perr=lambda m:json.dumps({'data':None,'error':{'message':m,'code':'P0001'}})
            e=next((r for r in self._rows('golf_events') if r['id']==a.get('p_event')),None)
            if not e: return perr('Unknown event')
            gid=(e.get('codes') or {}).get(str(a.get('p_code','')).strip().upper())
            if not gid: return perr('Unknown group ID')
            if e['public'].get('status') not in ('live','final'): return perr('Live scoring is not active yet for this event')
            if e['public'].get('status')!='live' or 'closedAt' in (e.get('wrap') or {}): return perr('Scoring is closed for this event')
            mix=e['public'].get('teeMix')
            if not mix or not isinstance(mix.get('tees'),list) or mix.get('track') is not True: return perr('Tee boxes are not tracked for this event')
            h=a.get('p_hole'); unit=a.get('p_unit')
            if not isinstance(h,int) or h<1 or h>18: return perr('Hole must be 1–18')
            g=next((g for g in e['public'].get('groups',[]) if g['id']==gid),{})
            if not any((p.get('team') or ('solo:'+p['id']))==unit for p in g.get('players',[])): return perr('That team is not in this group')
            picks=e.setdefault('tee_picks',{}); mine=dict(picks.get(unit) or {}); tee=(a.get('p_tee') or '').strip()
            if not tee: mine.pop(str(h),None)
            else:
                x=next((x for x in mix['tees'] if x['name'].lower()==tee.lower()),None)
                if not x: return perr('That tee box is not part of this event')
                lo,hi=(1,18) if mix.get('per')=='round' else ((1,9) if h<=9 else (10,18))
                used=sum(1 for k,v in mine.items() if lo<=int(k)<=hi and int(k)!=h and str(v).lower()==x['name'].lower())
                if used>=int(x.get('n') or 0): return perr('No %s tee boxes left %s'%(x['name'],'in the round' if (lo,hi)==(1,18) else 'on the front nine' if lo==1 else 'on the back nine'))
                mine[str(h)]=x['name']
            picks[unit]=mine; self.writes['tee:'+e['id']]+=1
            return json.dumps({'data':copy.deepcopy(mine),'error':None})
        # wrap-setup.sql: the wrap-up from the course, compare-and-swap on wrap.v
        if fn=='golf_wrap':
            e=next((r for r in self._rows('golf_events') if r['id']==a.get('p_event')),None)
            if not e: return json.dumps({'data':None,'error':{'message':'Unknown event','code':'P0001'}})
            who=str(a.get('p_code','')).strip().upper()
            if who not in (e.get('codes') or {}): return json.dumps({'data':None,'error':{'message':'Unknown group ID','code':'P0001'}})
            if e['public'].get('status') not in ('live','final'): return json.dumps({'data':None,'error':{'message':'Live scoring is not active yet for this event','code':'P0001'}})
            w=copy.deepcopy(e.get('wrap') or {}); cur=int(w.get('v') or 0)
            if cur!=(a.get('p_rev') if a.get('p_rev') is not None else -1): return json.dumps({'data':None,'error':{'message':'conflict','code':'P0001'}})
            act=a.get('p_action'); d=a.get('p_data'); now=datetime.datetime.utcnow().isoformat()+'Z'
            closed=('closedAt' in w) or e['public'].get('status')=='final'
            if act=='close':
                if 'closedAt' in w: return json.dumps({'data':None,'error':{'message':'conflict','code':'P0001'}})
                w['closedAt']=now; w['closedBy']=who; e['public']['status']='final'
            elif act in ('draw','callout'):
                if not closed: return json.dumps({'data':None,'error':{'message':'Close scoring first','code':'P0001'}})
                k=(d or {}).get('comp')
                if not k: return json.dumps({'data':None,'error':{'message':'Which competition?','code':'P0001'}})
                if act=='draw': x=dict((d or {})); x.pop('comp',None); x.update(at=now,by=who); w.setdefault('draws',{})[k]=x
                else: w.setdefault('callouts',{})[k]={'at':now,'by':who}
            elif act=='payouts':
                if not closed: return json.dumps({'data':None,'error':{'message':'Close scoring first','code':'P0001'}})
                if 'payouts' in w: return json.dumps({'data':None,'error':{'message':'conflict','code':'P0001'}})
                if not isinstance((d or {}).get('comps'),dict): return json.dumps({'data':None,'error':{'message':'Nothing to record','code':'P0001'}})
                w['payouts']=dict(copy.deepcopy(d),at=now,by=who)
            else: return json.dumps({'data':None,'error':{'message':'Unknown action','code':'P0001'}})
            w['v']=cur+1; e['wrap']=w; self.writes['wrap:'+e['id']]+=1
            return json.dumps({'data':copy.deepcopy(w),'error':None})
        if fn in ('golf_side_get','golf_side_put'):
            e=next((r for r in self._rows('golf_events') if r['id']==a.get('p_event')),None)
            who=str(a.get('p_code','')).strip().upper(); gid=(e or {}).get('codes',{}).get(who)
            if not gid: return json.dumps({'data':None,'error':{'message':'Unknown group ID','code':'P0001'}})
            rows=self._rows('golf_side'); r=next((x for x in rows if x['event_id']==e['id'] and x['group_id']==gid),None)
            if fn=='golf_side_get':
                return json.dumps({'data':{'group':gid,'data':copy.deepcopy(r['data']) if r else None,'v':r['v'] if r else 0},'error':None})
            if e['public'].get('status') not in ('live','final'): return json.dumps({'data':None,'error':{'message':'Live scoring is not active yet for this event','code':'P0001'}})
            cur=r['v'] if r else 0
            if cur!=int(a.get('p_rev') or 0): return json.dumps({'data':None,'error':{'message':'conflict','code':'P0001'}})
            if a.get('p_data') is None:
                rows[:]=[x for x in rows if x is not r]; return json.dumps({'data':{'group':gid,'data':None,'v':0},'error':None})
            nv=cur+1; row={'event_id':e['id'],'group_id':gid,'tenant':e.get('tenant','wccc'),'data':copy.deepcopy(a['p_data']),'v':nv,'by':who,'updated_at':datetime.datetime.utcnow().isoformat()+'Z'}
            if r: r.update(row)
            else: rows.append(row)
            self.writes['side:'+gid]+=1
            return json.dumps({'data':{'group':gid,'data':copy.deepcopy(a['p_data']),'v':nv},'error':None})
        if fn=='golf_join':
            r=next((r for r in self._rows('golf_events') if str(r.get('slug','')).lower()==str(a.get('p_slug','')).strip().lower()),None)
            if r and (r.get('public') or {}).get('status') not in ('live','final'): return json.dumps({'data':None,'error':None})   # live scoring off: nobody joins
            return json.dumps({'data':(r or {}).get('codes',{}).get(str(a.get('p_code','')).upper()),'error':None})
        if fn=='golf_submit':
            e=next((r for r in self._rows('golf_events') if r['id']==a.get('p_event')),None)
            if e and e['public'].get('status') not in ('live','final'): return json.dumps({'data':None,'error':{'message':'Live scoring is not active yet for this event','code':'P0001'}})
            if e and (e['public'].get('status')!='live' or 'closedAt' in (e.get('wrap') or {})): return json.dumps({'data':None,'error':{'message':'Scoring is closed for this event','code':'P0001'}})
            rows=self._rows('golf_scores'); rows[:]=[r for r in rows if not(r['event_id']==a['p_event'] and r['player_id']==a['p_player'] and r['hole']==a['p_hole'])]
            if a.get('p_strokes'): rows.append({'event_id':a['p_event'],'player_id':a['p_player'],'hole':a['p_hole'],'strokes':a['p_strokes']})
            return json.dumps({'data':True,'error':None})
        # survey-setup.sql: the public survey page's two functions (anonymous: answers + the day only)
        if fn in ('fund_get','fund_join','fund_bid','fund_my','fund_rsvp','fund_cashier_get','fund_cashier'):
            now=datetime.datetime.utcnow().isoformat()+'Z'; tok=a.get('p_token') or ''; sh=next((r for r in self._rows('fund_share') if r.get('token') and r['token']==tok and len(tok)>=16),None)
            perr=lambda m:json.dumps({'data':None,'error':{'message':m,'code':'P0001'}})
            if not sh: return json.dumps({'data':None,'error':None}) if fn=='fund_get' else perr('This link is not valid')
            tn=sh.get('tenant','wccc'); fid=sh['fid']; B=[b for b in self._rows('fund_bidders') if b['fid']==fid and b.get('tenant','wccc')==tn]; X=[b for b in self._rows('fund_bids') if b['fid']==fid and b.get('tenant','wccc')==tn]
            def highs():
                H={}
                for b in sorted(X,key=lambda b:(-float(b['amount']),b['at'])):
                    if b['item'] not in H:
                        d=next((d for d in B if d['id']==b['bidder']),{}); H[b['item']]={'amount':float(b['amount']),'bidder':b['bidder'],'paddle':d.get('paddle'),'n':0}
                    H[b['item']]['n']+=1
                return H
            if fn=='fund_get': return json.dumps({'data':{'fid':fid,'status':sh.get('status','open'),'doc':copy.deepcopy(sh['doc']),'highs':highs(),'bidders':len(B),'now':now},'error':None})
            if fn in ('fund_cashier_get','fund_cashier'):
                key=a.get('p_key') or ''
                if not sh.get('cashier_key') or len(key)<16 or sh['cashier_key']!=key: return perr('Not a cashier link')
                acts=sorted([x for x in self._rows('fund_actions') if x['fid']==fid and x.get('tenant','wccc')==tn],key=lambda x:x['at'])
                if fn=='fund_cashier_get': return json.dumps({'data':{'fid':fid,'status':sh.get('status','open'),'doc':copy.deepcopy(sh['doc']),'priv':copy.deepcopy(sh.get('priv') or {}),'highs':highs(),'bidders':[{'id':b['id'],'name':b['name'],'paddle':b['paddle'],'phone':b.get('phone',''),'email':b.get('email','')} for b in sorted(B,key=lambda b:b['paddle'])],'actions':copy.deepcopy(acts)},'error':None})
                d=a.get('p_data') or {}
                if a.get('p_kind') not in ('sale','raffle','donation','payment'): return perr('Unknown action')
                if int(d.get('paddle') or 0)<=0: return perr('Which paddle?')
                row={'id':str(uuid.uuid4()),'tenant':tn,'fid':fid,'kind':a['p_kind'],'data':d,'by':(d.get('by') or '')[:60],'at':now+str(len(acts)).zfill(4)}; self._rows('fund_actions').append(row)
                return json.dumps({'data':row,'error':None})
            if fn=='fund_join':
                name=(a.get('p_name') or '').strip(); ph=''.join(ch for ch in (a.get('p_phone') or '') if ch.isdigit()); em=(a.get('p_email') or '').strip().lower()
                if not name: return perr('Your name, please')
                b=next((b for b in B if ph and ''.join(ch for ch in b.get('phone','') if ch.isdigit())==ph),None) or next((b for b in B if em and b.get('email','').lower()==em),None)
                if not b:
                    b={'id':str(uuid.uuid4()),'tenant':tn,'fid':fid,'name':name[:80],'phone':(a.get('p_phone') or '')[:30],'email':(a.get('p_email') or '')[:120],'paddle':max([499]+[x['paddle'] for x in B])+1,'created_at':now}; self._rows('fund_bidders').append(b)
                return json.dumps({'data':{'id':b['id'],'paddle':b['paddle'],'name':b['name']},'error':None})
            if fn=='fund_bid':
                bd=next((b for b in B if b['id']==a.get('p_bidder')),None)
                if not bd: return perr('Join the auction first')
                sil=sh['doc'].get('silent') or {}
                if sh.get('status')!='open' or sil.get('closed'): return perr('Bidding is closed')
                if sil.get('closesAt') and sil['closesAt']<now: return perr('Bidding is closed')
                it=next((x for x in sil.get('items',[]) if x['id']==a.get('p_item')),None)
                if not it: return perr('Unknown item')
                H=highs().get(it['id']); step=max(1,float(sil.get('minRaise') or 10)); minb=max(1,float(it.get('start') or 1)) if not H else H['amount']+step; amt=float(a.get('p_amount') or 0)
                if amt<minb: return perr('The bid must be at least $%g'%minb)
                if float(it.get('buyNow') or 0)>0 and H and H['amount']>=float(it['buyNow']): return perr('This item has been bought')
                self._rows('fund_bids').append({'id':str(uuid.uuid4()),'tenant':tn,'fid':fid,'item':it['id'],'bidder':bd['id'],'amount':round(amt,2),'at':now+str(len(X)).zfill(4)})
                return json.dumps({'data':{'ok':True,'amount':round(amt,2),'paddle':bd['paddle'],'bought':float(it.get('buyNow') or 0)>0 and amt>=float(it['buyNow'])},'error':None})
            if fn=='fund_my':
                H=highs(); out=[]
                for item in sorted({b['item'] for b in X if b['bidder']==a.get('p_bidder')}):
                    mine=max(float(b['amount']) for b in X if b['bidder']==a.get('p_bidder') and b['item']==item); out.append({'item':item,'mine':mine,'high':H[item]['amount'],'leading':H[item]['bidder']==a.get('p_bidder')})
                return json.dumps({'data':out,'error':None})
            if fn=='fund_rsvp':
                d=a.get('p_data') or {}
                if sh.get('status')!='open': return perr('Registration is closed')
                if not (d.get('name') or '').strip(): return perr('Your name, please')
                r={'id':str(uuid.uuid4()),'tenant':tn,'fid':fid,'name':d['name'].strip()[:80],'email':(d.get('email') or '')[:120],'phone':(d.get('phone') or '')[:30],'ticket':d.get('ticket'),'qty':max(1,min(20,int(d.get('qty') or 1))),'note':(d.get('note') or '')[:300],'status':'pending','at':now}; self._rows('fund_rsvps').append(r)
                return json.dumps({'data':{'ok':True,'id':r['id']},'error':None})
        if fn=='survey_get':
            r=next((r for r in self._rows('survey_share') if r.get('token') and r['token']==a.get('p_token')),None)
            return json.dumps({'data':({'sid':r['sid'],'status':r.get('status','draft'),'doc':copy.deepcopy(r['doc'])} if r else None),'error':None})
        if fn=='survey_submit':
            r=next((r for r in self._rows('survey_share') if r.get('token') and r['token']==a.get('p_token')),None)
            if not r: return json.dumps({'data':None,'error':{'message':'Invalid link','code':'P0001'}})
            if r.get('status')!='open': return json.dumps({'data':None,'error':{'message':'closed','code':'P0001'}})
            ans=a.get('p_answers')
            if not isinstance(ans,dict) or not ans: return json.dumps({'data':None,'error':{'message':'Nothing to send','code':'P0001'}})
            self._rows('survey_responses').append({'id':str(uuid.uuid4()),'tenant':r.get('tenant','wccc'),'org':r['org'],'sid':r['sid'],'answers':copy.deepcopy(ans),'day':datetime.date.today().isoformat()})
            return json.dumps({'data':True,'error':None})
        # signup-setup.sql: the registration page's two functions
        if fn=='mreg_approve':   # the board approves: the details onto the club directory, in SQL
            perr=lambda m:json.dumps({'data':None,'error':{'message':m,'code':'P0001'}})
            e=next((x for x in self._rows('member_reg_entries') if x['id']==a.get('p_id')),None)
            if not e: return perr('No such registration')
            g=self._my_grant(e['tenant']); 
            if not (self.admin or (g and (g['role']=='staff' or e['org'] in g['orgs']))): return perr('not allowed')
            if e['status']!='pending': return perr('Already decided')
            r=self.rows.get(self._k('mga_hub','club',e['tenant'])); d=e['data'] or {}
            fields={k:str(d[k]).strip() for k in ('first','last','email','phone','ghin','dob','address1','address2','city','state','zip') if str(d.get(k) or '').strip()}
            pid=e.get('person_id'); M=r['data'].setdefault('members',[]); cur=next((m for m in M if m.get('id')==pid),None) if pid else None
            if cur: cur.update(fields)
            else:
                pid=pid or 'r'+uuid.uuid4().hex; M.append(dict({'id':pid,'status':'Active'},**fields))
            r['data']['_rev']=int(r['data'].get('_rev') or 0)+1; self.writes[('club' if e['tenant']=='wccc' else e['tenant']+'/club')]+=1
            me=next((u for u in self.auth_users if u['id']==self.me),None)
            e.update(status='approved',decided_at=datetime.datetime.utcnow().isoformat()+'Z',decided_by=(me or {}).get('email',''),person_id=pid)
            return json.dumps({'data':{'person_id':pid},'error':None})
        if fn in ('mreg_get','mreg_unlock','mreg_submit'):   # member-reg-setup.sql: the new-member registration page, in miniature
            perr=lambda m:json.dumps({'data':None,'error':{'message':m,'code':'P0001'}})
            tn=a.get('p_tenant') or 'wccc'; org=a.get('p_org') or ''
            r=next((x for x in self._rows('member_reg') if x['tenant']==tn and x['org']==org),None)
            if fn=='mreg_get': return json.dumps({'data':({'status':r.get('status','open'),'doc':copy.deepcopy(r['doc'])} if r else None),'error':None})
            if not r or r.get('status')!='open': return perr('closed')
            club=self.get('mga_hub','club',tn) or {}
            def proof_ok(p,proof):
                proof=str(proof or '').strip()
                if len(proof)<5: return False
                if (p.get('email') or '') and proof.lower()==str(p['email']).lower(): return True
                ph=self._e164(p.get('phone')); return bool(ph) and self._e164(proof)==ph
            pid=a.get('p_person') or None
            p=next((x for x in club.get('members',[]) if x.get('id')==pid),None) if pid else None
            if fn=='mreg_unlock':
                if not p: return perr('not on the roster')
                if not proof_ok(p,a.get('p_proof')): return perr('no match')
                return json.dumps({'data':{k:p.get(k) for k in ('id','first','last','email','phone','ghin','dob','address1','address2','city','state','zip','memberNo')},'error':None})
            d=a.get('p_data') or {}
            if not isinstance(d,dict): return perr('Nothing to send')
            if not all(str(d.get(k) or '').strip() for k in ('first','last','email','phone')): return perr('Name, e-mail and mobile are needed')
            if d.get('agree') is not True: return perr('Agree to the dues')
            if (r['doc'] or {}).get('sms') and d.get('sms') is not True: return perr('Texts are needed')
            E=self._rows('member_reg_entries')
            if pid:
                if not p or not proof_ok(p,a.get('p_proof')): return perr('no match')
                if any(e['tenant']==tn and e['org']==org and e['status']=='pending' and e.get('person_id')==pid for e in E): return perr('already registered')
            if any(e['tenant']==tn and e['org']==org and e['status']=='pending' and str((e['data'] or {}).get('email','')).lower()==str(d['email']).lower() for e in E): return perr('already registered')
            e={'id':str(uuid.uuid4()),'tenant':tn,'org':org,'person_id':pid,'data':copy.deepcopy(d),'status':'pending','note':None,'at':datetime.datetime.utcnow().isoformat()+'Z','decided_at':None,'decided_by':None}
            E.append(e); return json.dumps({'data':{'ok':True,'id':e['id']},'error':None})
        if fn in ('site_get','site_by_host'):   # org-site-setup.sql: an organization's public website, by address or by its own host
            rows=self._rows('org_sites')
            if fn=='site_get': r=next((x for x in rows if x['tenant']==(a.get('p_tenant') or 'wccc') and x['org']==a.get('p_org')),None)
            else:
                h=str(a.get('p_host') or '').lower().split(':')[0]; bare=h[4:] if h.startswith('www.') else h
                r=next((x for x in rows if any(hh in (h,bare,'www.'+bare) for hh in (x.get('hosts') or []))),None)
            return json.dumps({'data':({'tenant':r['tenant'],'org':r['org'],'status':r.get('status','off'),'doc':copy.deepcopy(r['doc'])} if r else None),'error':None})
        if fn=='signup_get':
            r=next((r for r in self._rows('signup_share') if r.get('token') and r['token']==a.get('p_token')),None)
            if not r: return json.dumps({'data':None,'error':None})
            ents=[{'players':copy.deepcopy(e['players']),'need':e['need']} for e in sorted(self._rows('signup_entries'),key=lambda e:e['at']) if e['tid']==r['tid'] and e.get('tenant','wccc')==r.get('tenant','wccc')]
            return json.dumps({'data':{'tid':r['tid'],'status':r.get('status','open'),'doc':copy.deepcopy(r['doc']),'entries':ents},'error':None})
        if fn=='signup_submit':
            perr=lambda m:json.dumps({'data':None,'error':{'message':m,'code':'P0001'}})
            r=next((r for r in self._rows('signup_share') if r.get('token') and r['token']==a.get('p_token')),None)
            if not r: return perr('Invalid link')
            if r.get('status')!='open': return perr('closed')
            size=max(1,int((r['doc'] or {}).get('teamSize') or 1)); pl=a.get('p_players')
            if not isinstance(pl,list): return perr('Nothing to send')
            if len(pl)<1 or len(pl)>size: return perr('A team is %d players'%size)
            if int(a.get('p_need') or 0)!=size-len(pl): return perr('Every spot needs a player or a request for one')
            pool={p['id'] for p in (r['doc'].get('pool') or [])}; taken=set(r['doc'].get('taken') or []); seen=set()
            pend={ep.get('memberId') for e in self._rows('signup_entries') if e['tid']==r['tid'] for ep in e['players']}
            for p in pl:
                mid=(p or {}).get('memberId')
                if not mid or mid not in pool: return perr('not eligible')
                if mid in seen: return perr('Same player twice')
                seen.add(mid)
                if mid in taken or mid in pend: return perr('already entered: '+(p.get('name') or mid))
            e={'id':str(uuid.uuid4()),'tenant':r.get('tenant','wccc'),'org':r['org'],'tid':r['tid'],'players':copy.deepcopy(pl),'need':int(a.get('p_need') or 0),'answers':copy.deepcopy(a.get('p_answers') or {}),'note':(a.get('p_note') or '')[:400],'at':datetime.datetime.utcnow().isoformat()+'Z'}
            self._rows('signup_entries').append(e); return json.dumps({'data':{'ok':True,'id':e['id']},'error':None})
        org=self._key_org(a.get('p_key')); tn=self._key_tenant(a.get('p_key'))
        if fn=='hub_key_signup':
            if org is None: return err('invalid key')
            rows=self._rows('signup_share')
            if a.get('p_doc') is None:
                rows[:]=[r for r in rows if not(r['tid']==a['p_tid'] and r['org']==org)]; rr=self._rows('signup_entries'); rr[:]=[r for r in rr if not(r['tid']==a['p_tid'] and r['org']==org)]; return json.dumps({'data':True,'error':None})
            old=next((r for r in rows if r['tid']==a['p_tid']),None)
            if old and old['org']!=org: return err('not allowed')
            row={'tid':a['p_tid'],'tenant':tn,'org':org,'token':a.get('p_token'),'status':a.get('p_status') or 'open','doc':copy.deepcopy(a['p_doc'])}
            if old: old.update(row)
            else: rows.append(row)
            return json.dumps({'data':True,'error':None})
        if fn=='hub_key_signup_entries':
            if org is None: return err('invalid key')
            rr=self._rows('signup_entries'); clear=set(a.get('p_clear') or [])
            if clear: rr[:]=[r for r in rr if not(r['tid']==a['p_tid'] and r['org']==org and r['id'] in clear)]
            return json.dumps({'data':[copy.deepcopy(r) for r in sorted(rr,key=lambda e:e['at']) if r['tid']==a['p_tid'] and r['org']==org],'error':None})
        if fn=='hub_key_survey':
            if org is None: return err('invalid key')
            rows=self._rows('survey_share')
            if a.get('p_doc') is None:
                rows[:]=[r for r in rows if not(r['sid']==a['p_sid'] and r['org']==org)]; rr=self._rows('survey_responses'); rr[:]=[r for r in rr if not(r['sid']==a['p_sid'] and r['org']==org)]; return json.dumps({'data':True,'error':None})
            old=next((r for r in rows if r['sid']==a['p_sid']),None)
            if old and old['org']!=org: return err('not allowed')
            row={'sid':a['p_sid'],'tenant':tn,'org':org,'token':a.get('p_token'),'status':a.get('p_status') or 'draft','doc':copy.deepcopy(a['p_doc'])}
            if old: old.update(row)
            else: rows.append(row)
            return json.dumps({'data':True,'error':None})
        if fn=='hub_key_budget_log':   # budget-log-setup.sql: the rows signed with the link's label, never with what the browser sent
            if org is None: return err('invalid key')
            hk=hashlib.sha256(a.get('p_key','').encode()).hexdigest(); lab=next((r.get('label') or '' for r in self._rows('hub_keys') if r['key_hash']==hk),'')
            for r in (a.get('p_rows') or [])[:100]:
                row=dict(r); row.update({'id':str(uuid.uuid4()),'tenant':tn,'org':org,'at':datetime.datetime.utcnow().isoformat()+'Z','by_email':None,'by_name':'Admin link'+(' · '+lab if lab else '')}); self._rows('budget_log').append(row)
            return json.dumps({'data':len((a.get('p_rows') or [])[:100]),'error':None})
        if fn=='hub_key_side':   # side-ledger-setup.sql: the organization's own side-game rows, for the events asked for
            if org is None: return json.dumps({'data':[],'error':None})
            mine={e['id'] for e in self._rows('golf_events') if (e.get('public') or {}).get('org')==org and e.get('tenant','wccc')==(tn or 'wccc')}
            return json.dumps({'data':[{'event_id':r['event_id'],'group_id':r['group_id'],'data':copy.deepcopy(r['data']),'v':r['v']} for r in self._rows('golf_side') if r['event_id'] in mine and r['event_id'] in (a.get('p_events') or []) and r.get('data')],'error':None})
        if fn=='hub_key_budget_log_read':
            if org is None: return json.dumps({'data':[],'error':None})
            return json.dumps({'data':sorted([copy.deepcopy(r) for r in self._rows('budget_log') if r.get('org')==org and r.get('tenant','wccc')==tn],key=lambda r:r.get('at') or '',reverse=True)[:500],'error':None})
        if fn=='hub_key_survey_results':
            if org is None: return err('invalid key')
            return json.dumps({'data':[{'answers':copy.deepcopy(r['answers']),'day':r['day']} for r in self._rows('survey_responses') if r['sid']==a['p_sid'] and r['org']==org],'error':None})
        if org is None: return err('invalid key')
        if fn=='hub_key_read':
            pid=a['p_id']; self.reads+=1
            if pid==org: return json.dumps({'data':self.get('mga_hub',pid,tn),'error':None})
            if pid=='club':
                d=self.get('mga_hub','club',tn)
                if d is None: return json.dumps({'data':None,'error':None})
                return json.dumps({'data':{'id':'club','kind':'club','name':d.get('name'),'short':d.get('short'),'crest':d.get('crest'),'members':d.get('members',[]),'games':d.get('games',{}),'_rev':d.get('_rev'),'orgs':[o for o in d.get('orgs',[]) if o.get('id')==org]},'error':None})
            return err('not allowed')
        if fn=='hub_key_write':
            if a['p_id']!=org: return err('not allowed')
            r=self.rows.get(self._k('mga_hub',org,tn))
            if not r: return json.dumps({'data':False,'error':None})
            cur=r['data'].get('_rev'); want=a.get('p_rev')
            if (want is None and cur is None) or (want is not None and cur is not None and int(cur)==int(want)):
                r['data']=copy.deepcopy(a['p_data']); self.writes[org]+=1; return json.dumps({'data':True,'error':None})
            return json.dumps({'data':False,'error':None})
        if fn=='hub_key_people':
            r=self.rows.get(self._k('mga_hub','club',tn))
            if not r: return json.dumps({'data':False,'error':None})
            have={m.get('id') for m in r['data'].get('members',[])}; add=[p for p in a['p_people'] if isinstance(p,dict) and p.get('id') and p['id'] not in have]
            if add: r['data']['members']=r['data'].get('members',[])+copy.deepcopy(add); r['data']['_rev']=int(r['data'].get('_rev') or 0)+1; self.writes['club']+=1
            return json.dumps({'data':True,'error':None})
        if fn=='hub_key_wrap':
            e=next((r for r in self._rows('golf_events') if r['id']==a.get('p_event')),None)
            if e: e['wrap']=copy.deepcopy(a.get('p_wrap'))
            return json.dumps({'data':True,'error':None})
        if fn in('hub_key_golf_event','hub_key_golf_delete','hub_key_score','hub_key_share'): return json.dumps({'data':True,'error':None})
        return err('unknown function '+fn)
    # ---- supabase/functions/integrations, in miniature (integrations-setup.sql): keys entered in the software, checked "live"
    #      a Resend key is good when it starts re_ and does not say bad; a Twilio SID is AC + 32 hex with a token; an m365 secret
    #      needs the ids (from the body or mail_settings) and must not say bad
    def _integ_rows(self,scope,org,provider):
        return [x for x in self._rows('integrations') if x['scope']==scope and x['org']==org and x['provider']==provider]
    def _integ_data(self,scope,org,provider):
        r=self._integ_rows(scope,org,provider); return (r[0]['data'] if r else None)
    def _twilio_creds(self,tn):
        for scope in ([tn] if tn else [])+['flagstick']:
            d=self._integ_data(scope,'club','twilio')
            if d: return {'sid':d['account_sid'],'own':scope!='flagstick'}
        return {'sid':'ACenv','own':False} if self.twilio else None
    def _integ(self,b):
        ok=lambda d:json.dumps({'data':d,'error':None}); er=lambda m:json.dumps({'data':{'error':m},'error':None})
        act=b.get('action'); tn=b.get('tenant') or ''; org=b.get('org') or 'club'; prov=b.get('provider') or ''; scope=tn or 'flagstick'; now=datetime.datetime.utcnow().isoformat()+'Z'
        g=self._my_grant(tn) if tn else None; staff=self.admin or bool(g and g['role']=='staff'); can_org=lambda o:staff or bool(g and g['role']=='org' and o in g['orgs'])
        if not tn and not self.admin: return er('Flagstick administrators only')
        mask=lambda r:{k:r[k] for k in ('id','scope','org','provider','label','status','message','checked_at','updated_at','updated_by')}|{'has':True}
        if act=='list':
            rows=[mask(x) for x in self._rows('integrations') if x['scope']==scope and (staff or can_org(x['org']))]
            house={x['provider']:x['status'] for x in self._rows('integrations') if x['scope']=='flagstick'} if tn else {}
            if tn and 'twilio' not in house and self.twilio: house['twilio']='env'
            if tn and 'resend' not in house: house['resend']='env'
            hm=(next((x for x in self._rows('fs_settings') if x['key']=='mail'),None) or {}).get('value') or {}
            hmail=('Microsoft 365 · '+hm['mailbox'] if hm.get('mailbox') else 'Microsoft 365') if hm.get('provider')=='m365' else ('Resend · '+hm['from_email'] if hm.get('from_email') else '')
            return ok({'ok':True,'rows':rows,'house':house,'houseMail':hmail if tn else ''})
        if prov not in ('resend','twilio','m365','band'): return er('Unknown provider')
        if prov=='twilio' and org!='club': return er('A Twilio account belongs to the club')
        if prov=='band' and tn: return er('An organization connects BAND under Settings → Communications; the app itself is Flagstick\'s')
        if not can_org(org): return er("Your login may not change this organization's keys")
        R=self._rows('integrations'); cur=next(iter(self._integ_rows(scope,org,prov)),None)
        if act=='clear':
            R[:]=[x for x in R if x is not cur]; return ok({'ok':True})
        if act not in ('set','test'): return er('Unknown action')
        if act=='test' and not cur: return er('Nothing saved to test')
        d=dict(b.get('data') or {}) if act=='set' else dict(cur['data'])
        if act=='set' and cur:
            for k,v in cur['data'].items():
                if not d.get(k): d[k]=v
        okk=False; msg=''
        if prov=='resend':
            key=str(d.get('api_key','')); okk=key.startswith('re_') and 'bad' not in key and len(key)>=11; msg='Connected · 1 domain on the account' if okk else ('That does not look like a Resend API key (re_…)' if not key.startswith('re_') or len(key)<11 else 'Resend refused the key: API key is invalid'); label='re_…'+key[-4:]
        elif prov=='band':
            cid=str(d.get('client_id','')); sec=str(d.get('client_secret','')); okk=bool(re.match(r'^\d{3,}$',cid)) and len(sec)>=8
            msg='Saved · proven the first time an organization connects a BAND account' if okk else ('The client ID is the number on developers.band.us → My Apps' if not re.match(r'^\d{3,}$',cid) else 'The client secret is missing'); label='app '+cid
        elif prov=='twilio':
            sid=str(d.get('account_sid','')); tok=str(d.get('auth_token','')); okk=bool(re.match(r'^AC[0-9a-f]{32}$',sid)) and len(tok)>=16 and 'bad' not in tok
            msg='Connected · Flagstick Golf' if okk else ('The Account SID starts with AC and is 34 characters' if not re.match(r'^AC[0-9a-f]{32}$',sid) else 'The auth token is missing' if len(tok)<16 else 'Twilio refused the credentials: Authenticate'); label='AC…'+sid[-4:]
        else:
            S=self._rows('fs_settings'); hrow=next((x for x in S if x['key']=='mail'),None)
            ms=next((x for x in self._rows('mail_settings') if x['tenant']==tn and x['org']==org),None) if tn else ((hrow or {}).get('value') or {})
            tid=str(d.get('tenant_id') or (ms or {}).get('m365_tenant') or ''); cid=str(d.get('client_id') or (ms or {}).get('m365_client') or ''); sec=str(d.get('secret',''))
            if act=='set' and not tn:
                v=dict(ms or {},provider='m365',m365_tenant=tid or None,m365_client=cid or None); 
                if d.get('mailbox'): v['mailbox']=d['mailbox']
                S[:]=[x for x in S if x['key']!='mail']; S.append({'key':'mail','value':v,'updated_at':now})
            if act=='set' and tn:
                row=ms or {'tenant':tn,'org':org}; row.update({'provider':'m365','m365_tenant':tid or None,'m365_client':cid or None,'m365_secret':None,'updated_at':now})
                if not ms: self._rows('mail_settings').append(row)
            okk=bool(tid and cid and sec and 'bad' not in sec); msg='Connected · the app signs in (Mail.Send must be granted with admin consent)' if okk else ('The Azure tenant id and the app (client) id are needed first' if not (tid and cid) else 'The client secret is missing' if not sec else 'Microsoft 365 sign-in failed: AADSTS7000215: Invalid client secret'); label='secret ending '+sec[-4:]; d={'secret':sec}
        row={'id':(cur or {}).get('id') or str(uuid.uuid4()),'scope':scope,'org':org,'provider':prov,'data':d,'label':label,'status':'ok' if okk else 'failed','message':msg,'checked_at':now,'updated_at':now,'updated_by':self.me}
        if cur: cur.update(row)
        else: R.append(row)
        return ok({'ok':True,'row':mask(row),'connected':okk,'message':msg})
    # ---- supabase/functions/band, in miniature: the house app (integrations flagstick/band), a code 'code-ok' or a token 'tok-…' connects,
    #      the account has two bands (writing allowed in the first), a post lands in self.band_posts
    def _band(self,b):
        ok=lambda d:json.dumps({'data':d,'error':None}); er=lambda m:json.dumps({'data':{'error':m},'error':None})
        act=b.get('action'); tn=b.get('tenant') or ''; org=b.get('org') or 'club'; now=datetime.datetime.utcnow().isoformat()+'Z'
        if not tn: return er('No club')
        g=self._my_grant(tn); staff=self.admin or bool(g and g['role']=='staff'); can_org=staff or bool(g and g['role']=='org' and org in g['orgs'])
        if not can_org: return er("Your login may not change this organization's BAND connection")
        me=next((u for u in self.auth_users if u['id']==self.me),None); em=(me or {}).get('email','').lower()
        app=self._integ_data('flagstick','club','band') or {}; R=self._rows('integrations'); row=next(iter(self._integ_rows(tn,org,'band')),None); d=dict((row or {}).get('data') or {})
        BANDS=[{'name':'Golf Club','band_key':'AzIEz54gxWeSAB_nwygZ84','cover':'http://img.band.us/111.jpg','member_count':100},{'name':'Baseball team','band_key':'AzIEz54gxWeSAB_nwygZ95','cover':'http://img.band.us/222.jpg','member_count':32}]
        def save(data,status,message):
            nonlocal row
            rec={'id':(row or {}).get('id') or str(uuid.uuid4()),'scope':tn,'org':org,'provider':'band','data':data,'label':data.get('band_name') or ('as '+data['name'] if data.get('name') else 'connected'),'status':status,'message':message,'checked_at':now,'updated_at':now,'updated_by':em}
            if row: row.update(rec)
            else: R.append(rec); row=rec
        state=lambda extra={}:ok(dict({'ok':True,'connected':bool(d.get('access_token')),'name':d.get('name',''),'band_key':d.get('band_key',''),'band_name':d.get('band_name',''),'client_id':str(app.get('client_id','')),'app':bool(app.get('client_id') and app.get('client_secret')),'status':(row or {}).get('status',''),'message':(row or {}).get('message','')},**extra))
        if act=='status': return state()
        if act=='disconnect':
            R[:]=[x for x in R if x is not row]; return ok({'ok':True,'connected':False})
        if act in ('connect','token'):
            if act=='connect':
                if not (app.get('client_id') and app.get('client_secret')): return er("Flagstick's BAND app is not set up yet (the portal's API keys)")
                if b.get('code')!='code-ok': return er('BAND refused the sign-in: invalid_grant')
                tok='tok-'+str(uuid.uuid4())[:8]
            else:
                tok=str(b.get('access_token') or '').strip()
                if not tok.startswith('tok-'): return er('BAND did not accept that token: Unauthorized')
            data={'access_token':tok,'refresh_token':'rt','user_key':'1egy84j58_testkey','expires_at':'2036-12-01T00:00:00Z','name':'Jordan Lee','band_key':'','band_name':'','connected_at':now,'connected_by':em}
            save(data,'ok','Connected as Jordan Lee — pick the band to post to'); d=data
            return ok({'ok':True,'connected':True,'name':'Jordan Lee','bands':BANDS,'band_key':'','band_name':'','client_id':str(app.get('client_id','')),'app':True})
        if not d.get('access_token'): return er('BAND is not connected for this organization yet')
        if act=='bands': return ok({'ok':True,'bands':BANDS})
        if act=='choose':
            key=str(b.get('band_key') or ''); name=str(b.get('band_name') or '')
            if not key: return er('Pick a band')
            can=key==BANDS[0]['band_key']
            d.update(band_key=key,band_name=name); save(d,'ok' if can else 'failed',('Posting to %s as Jordan Lee'%name) if can else ('Jordan Lee may not post in %s — a leader must allow it in the band\'s settings'%name))
            return ok({'ok':True,'connected':True,'band_key':key,'band_name':name,'posting':can,'message':'' if can else 'That account may not post in %s (the band\'s settings decide who writes)'%name})
        if act=='post':
            if not d.get('band_key'): return er('Pick the band to post to first (Settings → Communications)')
            content=str(b.get('content') or '').strip()
            if not content: return er('Nothing to post')
            if len(content)>10000: return er('BAND: Exceeded chareacter limit')
            if d['band_key']!=BANDS[0]['band_key']: return er('BAND: Only designated member(s) can write post')
            self.band_posts.append({'tenant':tn,'org':org,'band_key':d['band_key'],'content':content,'do_push':bool(b.get('do_push')),'by':em,'at':now})
            return ok({'ok':True,'post_key':str(34512+len(self.band_posts)),'band_key':d['band_key'],'band_name':d['band_name']})
        return er('Unknown action')
    # ---- supabase/functions/mail: the domain actions (Resend, in miniature) and where an organization sends from (comms-setup.sql)
    def _mail(self,b):
        ok=lambda d:json.dumps({'data':d,'error':None}); er=lambda m:json.dumps({'data':{'error':m},'error':None})
        act=b.get('action'); tn=b.get('tenant') or ''; org=b.get('org') or 'club'; now=datetime.datetime.utcnow().isoformat()+'Z'
        M=self._rows('mail_settings'); S=self._rows('fs_settings')
        def house():
            r=next((x for x in S if x['key']=='mail'),None); return (r or {}).get('value') or {}
        dns=lambda d:[{'type':'TXT','name':'resend._domainkey.'+d,'value':'p=MIGf…','status':'verified' if self.domain_ok else 'not_started','record':'DKIM'},{'type':'MX','name':'send.'+d,'value':'feedback-smtp.us-east-1.amazonses.com','status':'verified' if self.domain_ok else 'not_started','record':'SPF'}]
        if act in ('house_domain','house_status'):
            if not self.admin: return er('Flagstick administrators only')
            h=house()
            if act=='house_domain': h=dict(h,domain=b['domain'],domain_id='dom_house',domain_status='pending',dns=dns(b['domain']))
            elif h.get('domain_id'): h=dict(h,domain_status='verified' if self.domain_ok else 'pending',dns=dns(h['domain']))
            S[:]=[x for x in S if x['key']!='mail']; S.append({'key':'mail','value':h,'updated_at':now}); return ok({'ok':True,'house':h})
        if act and act not in ('broadcast','bounces'):
            row=next((x for x in M if x['tenant']==tn and x['org']==org),None)
            if act=='domain_add':
                d=b['domain'].lower(); patch={'tenant':tn,'org':org,'mode':'own','provider':'resend','domain':d,'domain_id':'dom_'+d,'domain_status':'pending','dns':dns(d),'updated_at':now}
                if row: row.update(patch)
                else: row=dict(patch); M.append(row)
                return ok({'ok':True,'row':row})
            if act in ('domain_status','domain_verify'):
                if not row or not row.get('domain_id'): return er('No domain on this organization yet')
                row.update({'domain_status':'verified' if self.domain_ok else 'pending','dns':dns(row['domain']),'updated_at':now}); return ok({'ok':True,'row':row})
            return er('Unknown action')
        own=next((x for x in M if x['tenant']==tn and x['org']==org),None); club=own if org=='club' else next((x for x in M if x['tenant']==tn and x['org']=='club'),None)
        for r in (own,club):
            if r and r.get('provider')=='m365' and not r.get('m365_secret'):
                sec=self._integ_data(tn,r['org'],'m365'); r=dict(r); r['m365_secret']=(sec or {}).get('secret')
                if r['org']==org: own=r
                if r['org']=='club': club=r if org!='club' else own
        mode=lambda r:(r.get('mode') or ('own' if (r.get('from_email') or r.get('provider')=='m365') else 'flagstick')) if r else 'flagstick'
        ready=lambda r:bool(r) and ((r.get('provider')=='m365' and r.get('m365_tenant') and r.get('m365_client') and r.get('m365_secret') and r.get('mailbox')) or (r.get('provider')!='m365' and r.get('from_email') and (not r.get('domain') or r.get('domain_status')=='verified')))
        ms=None; via_club=False
        if mode(own)=='own' and ready(own): ms=own
        elif mode(own)=='club' and org!='club' and club and club.get('share_domain') and mode(club)=='own' and ready(club):
            fe=(own or {}).get('from_email'); ms=dict(club,from_name=(own or {}).get('from_name') or club.get('from_name'),reply_to=(own or {}).get('reply_to') or club.get('reply_to'),from_email=fe if fe and fe.split('@')[1]==(club.get('from_email') or '').split('@')[1] else club.get('from_email')); via_club=True
        H=house() if not ms else {}
        house_m365=bool(not ms and H.get('provider')=='m365')
        if house_m365:
            sec=(self._integ_data('flagstick','club','m365') or {}).get('secret')
            if not (H.get('m365_tenant') and H.get('m365_client') and sec and H.get('mailbox')): return er("Flagstick's Microsoft 365 is not fully set up: tenant id, client id, secret and the sending mailbox are needed")
        frm=(ms['from_email'] if ms else (H.get('from_email') or H.get('mailbox')) if house_m365 else ((H.get('from_email') if H.get('from_email') and (not H.get('domain') or H.get('domain_status')=='verified') else 'statements@flagstickhub.com')))
        key_scope=('own' if ms and self._integ_data(tn,'club' if via_club else org,'resend') else 'club' if ms and org!='club' and self._integ_data(tn,'club','resend') else 'house' if self._integ_data('flagstick','club','resend') else 'env')
        via='m365' if (ms and ms.get('provider')=='m365') or house_m365 else 'resend'
        if act=='bounces':   # the Microsoft 365 mailbox's NDRs: here, an address containing 'ndr' bounced
            nid=b.get('notice_id'); rows=[x for x in self._rows('notice_recipients') if x['notice_id']==nid]
            if not rows: return ok({'ok':True,'bounced':0,'checked':0,'via':'m365'})
            if via!='m365': return ok({'ok':True,'bounced':0,'checked':0,'via':'resend','note':'Bounces for a Resend sender arrive through its webhook'})
            n=0
            for x in rows:
                if 'ndr' in x['email'] and x['status']!='bounced': x.update(status='bounced',error='Undeliverable: '+str(b.get('subject') or 'your message'),updated_at=now); n+=1
            return ok({'ok':True,'bounced':n,'checked':sum(1 for x in rows if 'ndr' in x['email']),'via':'m365'})
        rt=str(b.get('reply_to') or '').strip()
        if rt and not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$',rt): return er('The reply-to address does not look right')
        if act=='broadcast':   # the Communications hub: one message per recipient, each recorded
            tos=[]; 
            for x in (b.get('to') or [])[:200]:
                e=str((x.get('email') if isinstance(x,dict) else x) or '').strip().lower()
                if '@' in e and e not in tos: tos.append(e)
            if not tos: return er('No valid addresses')
            errs=[]; nid=b.get('notice_id'); NR=self._rows('notice_recipients')
            for e in tos:
                row={'id':str(uuid.uuid4()),'tenant':tn,'org':org,'notice_id':nid,'email':e,'status':'sent','error':None,'message_id':None,'opens':0,'opened_at':None,'updated_at':now}
                if 'bounce' in e: errs.append({'to':e,'error':'Mailbox unavailable'}); row.update(status='failed',error='Mailbox unavailable')
                else:
                    h=b.get('html'); px=('<img src="https://fake.local/functions/v1/mail-open?n=%s&r=%s" width="1" height="1" alt="">'%(nid,row['id'])) if nid and h else ''
                    self.mails.append(dict(b,to=e,html=(h.replace('</body>',px+'</body>') if h and px else h),resolved_from=frm,via=via,via_club=via_club,resend_key=key_scope,house=house_m365,broadcast=True))
                    if via=='resend': row['message_id']='re_'+row['id'][:8]
                if nid: NR.append(row)
            return ok({'ok':True,'sent':len(tos)-len(errs),'failed':len(errs),'errors':errs,'via':via,'from':frm,'viaClub':via_club,'tracked':bool(nid)})
        self.mails.append(dict(b,resolved_from=frm,via=via,via_club=via_club,resend_key=key_scope,house=house_m365)); return ok({'ok':True,'id':'m-'+str(len(self.mails)),'via':via,'from':frm,'viaClub':via_club,'house':house_m365})
    # ---- supabase/functions/sms and sms-inbound, in miniature: numbers, verification, consent, sending with the prefix, the routing
    @staticmethod
    def _e164(v):
        d=''.join(ch for ch in str(v or '') if ch.isdigit())
        if len(d)==10: return '+1'+d
        if len(d)==11 and d[0]=='1': return '+'+d
        return ''
    def _org_name(self,tn,org):
        doc=self.get('mga_hub','club',tn) or {}
        if org in (None,'','club'): return doc.get('short') or doc.get('name') or 'Club'
        o=next((x for x in doc.get('orgs',[]) if x.get('id')==org),None); return (o.get('short') or o.get('name')) if o else org
    def _phone_lookup(self,digits):
        out=[]
        for key,r in list(self.rows.items()):
            if r['table']!='mga_hub' or r['id']!='club': continue
            for p in r['data'].get('members',[]):
                pd=''.join(ch for ch in str(p.get('phone') or '') if ch.isdigit())
                if len(pd)>=10 and pd[-10:]==digits[-10:]: out.append({'tenant':r.get('tenant','wccc'),'person_id':p.get('id'),'name':(p.get('first','')+' '+p.get('last','')).strip(),'club':r['data'].get('name')})
        return out
    def _number_for(self,tn):
        N=self._rows('sms_numbers'); own=next((x for x in N if x.get('tenant')==tn and x['status']=='verified'),None) if tn else None
        return own or next((x for x in N if x.get('tenant') is None and x['status']=='verified'),None)
    HOUSE_BRAND='Flagstick Golf'; HOUSE_ONLY='Flagstick’s number sends Flagstick’s own notices only — choose a notice, or text from the club’s own number'
    def _house_templates(self):   # the same block the hub and the sms function carry (between the /*HOUSE_TEMPLATES*/ markers)
        if not getattr(self,'_ht',None):
            src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','src','comms.js'),encoding='utf-8').read(); m='/*HOUSE_TEMPLATES*/'; i=src.index(m)+len(m); self._ht=json.loads(src[i:src.index(m,i)])
        return self._ht
    def _house_body(self,tn,org,tid,v):
        """A house notice as the sms function writes it: the template, each blank checked. → (text, None) or (None, why)."""
        import re as _re
        T=next((x for x in self._house_templates() if x['id']==tid),None)
        if not T: return None,self.HOUSE_ONLY
        v=v or {}; club=self.get('mga_hub','club',tn) or {}; cl=club.get('name') or club.get('short') or 'your club'; fill={'club':cl,'org':cl if org in (None,'','club') else self._org_name(tn,org)+' at '+cl}; need=lambda k:'{'+k+'}' in T['text']
        if need('event'):
            ev=str(v.get('event') or '').strip()
            if not ev: return None,'Choose the event'
            doc=club if org in (None,'','club') else (self.get('mga_hub',org,tn) or {}); names=set()
            for L in (doc.get('tournaments') or [],(doc.get('golf') or {}).get('events') or [],doc.get('games') or [],doc.get('events') or [],(doc.get('fund') or {}).get('events') or []):
                for x in L:
                    if str(x.get('name') or '').strip(): names.add(str(x['name']).strip().lower())
            if ev.lower() not in names: return None,'That event is not one of this organization’s — choose it from the list'
            fill['event']=ev
        if need('link'):
            u=str(v.get('link') or ''); host=_re.sub(r'^www\.','',(_re.match(r'^https://([^/:?#]+)',u) or [None,''])[1].lower()) if u.startswith('https://') else ''
            mine={_re.sub(r'^www\.','',str(h).lower()) for r in self._rows('org_sites') if r.get('tenant')==tn for h in (r.get('hosts') or [])}|{_re.sub(r'^www\.','',str(h).lower()) for t in self._rows('tenants') if t.get('slug')==tn for h in (t.get('hosts') or [])}
            good=(host=='band.us' or host.endswith('.band.us')) if tid=='band' else (host=='flagstickhub.com' or host.endswith('.flagstickhub.com') or host in mine or u.startswith('file://'))   # file:// = the tests' own pages
            if not good: return None,('The BAND invite must be a band.us link' if tid=='band' else 'A notice can only link to the club’s own Flagstick pages')
            fill['link']=u
        if need('when'):
            d=_re.match(r'^(\d{4})-(\d{2})-(\d{2})$',str(v.get('date') or '')); t=_re.match(r'^(\d{1,2}):(\d{2})$',str(v.get('time') or ''))
            if not d: return None,'Choose the day and the time'
            dt=datetime.date(int(d[1]),int(d[2]),int(d[3])); w=dt.strftime('%A')+', '+dt.strftime('%b')+' '+str(dt.day)
            if t: h=int(t[1]); w+=' at %d:%s %s'%((h%12) or 12,t[2],'AM' if h<12 else 'PM')
            fill['when']=w
        if need('month'):
            m=_re.match(r'^(\d{4})-(\d{2})$',str(v.get('month') or ''))
            if not m: return None,'Choose the month'
            fill['month']=datetime.date(int(m[1]),int(m[2]),1).strftime('%B')+' '+m[1]
        if need('season'):
            if not _re.match(r'^\d{4}$',str(v.get('season') or '')): return None,'Choose the season'
            fill['season']=str(v['season'])
        return _re.sub(r'\{(\w+)\}',lambda mm:fill.get(mm[1],''),T['text']),None
    def _sms(self,b):
        ok=lambda d:json.dumps({'data':d,'error':None}); er=lambda m:json.dumps({'data':{'error':m},'error':None})
        act=b.get('action'); tn=b.get('tenant'); org=b.get('org') or 'club'; now=datetime.datetime.utcnow().isoformat()+'Z'
        g=self._my_grant(tn) if tn else None; staff=self.admin or bool(g and g['role']=='staff'); can_org=lambda o:staff or bool(g and g['role']=='org' and o in g['orgs'])
        me=next((u for u in self.auth_users if u['id']==self.me),None); em=(me or {}).get('email','').lower()
        N=self._rows('sms_numbers'); C=self._rows('sms_consent'); MS=self._rows('sms_messages')
        if act=='house':
            if not self.admin: return er('Flagstick administrators only')
            return ok({'ok':True,'configured':bool(self._twilio_creds(None)),'number':next((x for x in N if x.get('tenant') is None),None)})
        if act=='house_open':
            if not self.admin: return er('Flagstick administrators only')
            h=next((x for x in N if x.get('tenant') is None),None)
            if not h: return er('No house number yet')
            cl=b.get('club')
            if not any(t['slug']==cl for t in self._rows('tenants')): return er('No such club')
            cur=[x for x in (h.get('open_to') or []) if x!=cl]; h['open_to']=cur+([cl] if b.get('open') else []); return ok({'ok':True,'open_to':h['open_to']})
        if act=='test':
            if not (self.admin or (tn and staff)): return er('Not allowed')
            to=self._e164(b.get('to'))
            if not to: return er('A ten-digit mobile number is needed')
            n=(next((x for x in N if x.get('tenant')==tn),None) if tn else None) or next((x for x in N if x.get('tenant') is None),None)
            if not n: return er('No number to test from yet')
            if not self._twilio_creds(tn): return er('not configured: add the Twilio account under Communications')
            name=self.HOUSE_BRAND if not n.get('tenant') else (((self.get('mga_hub','club',tn) or {}).get('short') or 'Club') if tn else 'Flagstick')
            MS.append({'id':str(uuid.uuid4()),'tenant':tn,'org':'club','person_id':None,'dir':'out','from_n':n['number'],'to_n':to,'body':name+': This is a test text from Flagstick — the number '+n['number']+' is working. Reply STOP to opt out.','status':'sent','template':'test','by':em,'raw':{'test':True},'created_at':now})
            return ok({'ok':True,'number':n['number'],'numberStatus':n['status'],'sid':'SM'+str(len(MS)),'twilio':'queued','note':'' if n['status']=='verified' else 'Accepted by Twilio; an unverified toll-free number may still be filtered by the carrier before it reaches the phone.'})
        if act=='buy':
            if not (self.admin or (tn and staff)): return er('Not allowed')
            cr=self._twilio_creds(tn)
            if not cr: return er('not configured: add the Twilio account under Communications'+(' in the Flagstick portal, or the club\'s own here' if tn else ''))
            if any(x.get('tenant')==tn for x in N): return er('There is already a number here')
            self.smsn+=1; row={'id':str(uuid.uuid4()),'tenant':tn,'number':'+1833555%04d'%self.smsn,'sid':'PN%d'%self.smsn,'account_sid':cr['sid'],'kind':'tollfree','status':'unverified','verification_sid':None,'verification':None,'note':'','created_at':now,'updated_at':now}; N.append(row); return ok({'ok':True,'number':row})
        if act=='verify':
            if not (self.admin or (tn and staff)): return er('Not allowed')
            n=next((x for x in N if x.get('tenant')==tn),None)
            if not n: return er('Buy a number first')
            f=b.get('form') or {}
            if not f.get('business_name') or not f.get('sample'): return er('Twilio: BusinessName and ProductionMessageSample are required')
            prev=((n.get('verification') or {}).get('twilio') or {}).get('status') if n.get('verification_sid') else None
            if prev in ('PENDING_REVIEW','IN_REVIEW'): return er('Twilio is still reviewing the last submission ('+prev.lower().replace('_',' ')+') — it can be changed once they answer')
            edit=prev=='TWILIO_REJECTED'
            if edit and len(str(f.get('edit_reason') or ''))>100: return er('Invalid edit_reason: must be at most 100 characters (error 400) — Twilio would not take the edit of '+str(n.get('verification_sid')))
            prof=('street','city','state','zip','contact_first','contact_last','contact_email','contact_phone'); self.tfv_calls=getattr(self,'tfv_calls',[])+[{'edit':edit,'sid':n.get('verification_sid') if edit else None,'form':f,'sent':{k:v for k,v in f.items() if not (edit and k in prof)}}]   # an edit never carries the approved profile's fields
            n.update({'status':'pending','verification_sid':'HH'+n['sid'],'verification':{'submitted':f,'at':now,'edited':edit,'twilio':{'sid':'HH'+n['sid'],'status':'PENDING_REVIEW','rejection_reason':None}},'updated_at':now}); return ok({'ok':True,'number':n})
        if act=='status':
            if not (self.admin or (tn and staff)): return er('Not allowed')
            n=next((x for x in N if x.get('tenant')==tn),None)
            if n and n.get('verification_sid'):
                n['status']='verified' if self.tfv_ok else ('rejected' if self.tfv_reject else 'pending'); n.setdefault('verification',{})['twilio']={'status':'TWILIO_APPROVED' if self.tfv_ok else ('TWILIO_REJECTED' if self.tfv_reject else 'IN_REVIEW'),'rejection_reason':self.tfv_reject or None,'error_code':30474 if self.tfv_reject and not self.tfv_ok else None,'edit_allowed':True if self.tfv_reject and not self.tfv_ok else None}
            return ok({'ok':True,'number':n})
        if act=='send':
            if not tn: return er('No club')
            if not can_org(org): return er('Your login may not text for this organization')
            n=self._number_for(tn)
            if not n: return er('No verified number yet — the house number or the club\'s own must be verified first')
            house=not n.get('tenant'); text=(b.get('body') or '').strip(); opened=house and tn in (n.get('open_to') or [])
            notice=house and (b.get('vars') is not None or not opened)   # a notice with its blanks, or — where the number is opened for the club — what was typed
            if notice:
                text,why=self._house_body(tn,org,b.get('template') or '',b.get('vars'))
                if why: return er(why)
            if not text: return er('Nothing to send')
            prefix=((self.HOUSE_BRAND+': ' if notice else self.HOUSE_BRAND+' ('+self._org_name(tn,org)+'): ') if house else self._org_name(tn,org)+': '); sent=skipped=0; res=[]
            for r in (b.get('to') or [])[:500]:
                ph=self._e164(r.get('phone'))
                if not ph: continue
                c=next((x for x in C if x['tenant']==tn and x['phone']==ph),None)
                if not b.get('test') and not (c and c['status']=='in'): skipped+=1; continue
                row={'id':str(uuid.uuid4()),'tenant':tn,'org':org,'person_id':r.get('person_id'),'dir':'out','from_n':n['number'],'to_n':ph,'body':prefix+text,'status':'sent','provider_sid':'SM%d'%len(MS),'template':b.get('template'),'by':em,'read_at':None,'raw':None,'created_at':now}
                MS.append(row); res.append({'id':row['id'],'status':'sent'}); sent+=1
            return ok({'ok':True,'sent':sent,'skipped':skipped,'failed':0,'from':n['number'],'prefix':prefix,'house':house,'body':prefix+text,'results':res})
        if act=='reply':
            m=next((x for x in MS if x['id']==b.get('message_id')),None)
            if not m: return er('No such message')
            t=m.get('tenant') or tn
            if not t: return er('Route the message to a club first')
            g2=self._my_grant(t); ok2=self.admin or bool(g2 and (g2['role']=='staff' or (m.get('org') or 'club') in g2['orgs']))
            if not ok2: return er('Not allowed')
            c=next((x for x in C if x['tenant']==t and x['phone']==m['from_n']),None)
            if c and c['status']=='out': return er('They have opted out — no texts to this number until they text START')
            text=(b.get('body') or '').strip(); prefix=self._org_name(t,m.get('org') or 'club')+': '
            frm,to=(m['to_n'],m['from_n']) if m['dir']=='in' else (m['from_n'],m['to_n'])
            fn=next((x for x in N if x['number']==frm),None)
            if not fn or not fn.get('tenant'):
                if not (fn and t in (fn.get('open_to') or [])): return er('Replies cannot be typed on Flagstick’s number — it sends Flagstick’s own notices only. Call or e-mail the member, or text from the club’s own number.')
                prefix=self.HOUSE_BRAND+' ('+self._org_name(t,m.get('org') or 'club')+'): ' 
            row={'id':str(uuid.uuid4()),'tenant':t,'org':m.get('org') or 'club','person_id':m.get('person_id'),'dir':'out','from_n':frm,'to_n':to,'body':prefix+text,'status':'sent','provider_sid':'SM%d'%len(MS),'reply_to':m['id'],'by':em,'read_at':None,'raw':None,'created_at':now}
            MS.append(row); m['read_at']=now; return ok({'ok':True,'message':row})
        if act=='mark_read':
            n=0
            for m in MS:
                if m['id'] in (b.get('ids') or []) and (self.admin or (m.get('tenant')==tn and can_org(m.get('org') or 'club'))): m['read_at']=now; n+=1
            return ok({'ok':True,'n':n})
        if act=='route':
            if not self.admin: return er('Flagstick administrators only')
            m=next((x for x in MS if x['id']==b.get('message_id')),None)
            if not m: return er('No such message')
            hit=next((h for h in self._phone_lookup(''.join(ch for ch in m['from_n'] if ch.isdigit())) if h['tenant']==b.get('tenant')),None)
            m.update({'tenant':b.get('tenant'),'org':b.get('org') or 'club','person_id':(hit or {}).get('person_id')}); return ok({'ok':True})
        if act=='my_consent' or (act=='consent' and not staff and not b.get('person_id')):
            if not tn: return er('No club')
            club=self.get('mga_hub','club',tn) or {}; m=next((x for x in club.get('members',[]) if str(x.get('email','')).lower()==em and em),None)
            if not m: return er('Not a member of this club')
            ph=self._e164(b.get('phone') or m.get('phone'))
            if act=='my_consent':
                c=next((x for x in C if x['tenant']==tn and x['phone']==ph),None) if ph else None; house=not any(x.get('tenant')==tn and x['status']=='verified' for x in N); return ok({'ok':True,'phone':ph,'status':(c or {}).get('status'),'name':club.get('short') or club.get('name'),'club':club.get('name') or club.get('short'),'house':house,'sender':self.HOUSE_BRAND if house else (club.get('short') or club.get('name') or 'the club')})
            if not ph: return er('Add a mobile number to your record first — ask the office')
            was=next((x['status'] for x in C if x['tenant']==tn and x['phone']==ph),None)
            C[:]=[x for x in C if not(x['tenant']==tn and x['phone']==ph)]; row={'id':str(uuid.uuid4()),'tenant':tn,'phone':ph,'person_id':m['id'],'status':'in' if b.get('ok') else 'out','source':'portal','org':'club','at':now}; C.append(row)
            if row['status']=='in' and was!='in': self._optin_confirm(tn,ph,m['id'],'portal')
            return ok({'ok':True,'phone':ph,'status':row['status']})
        if act=='consent':
            if not tn or not can_org(org): return er('Not allowed')
            ph=self._e164(b.get('phone'))
            if not ph: return er('A ten-digit mobile number is needed')
            was=next((x['status'] for x in C if x['tenant']==tn and x['phone']==ph),None); was_src=next((x.get('source') for x in C if x['tenant']==tn and x['phone']==ph),None)
            if b.get('ok') and was=='out' and was_src=='keyword': return er('They opted out by text — only START from their own phone turns texts back on')
            if b.get('ok') and was!='in' and not any(x.get('tenant')==tn and x['status']=='verified' for x in N) and not self._house_open(tn):   # Flagstick's number: the golfer opts in on Flagstick's forms, the office only turns texts off
                form=b.get('source')=='registration' and any(e.get('tenant')==tn and (e.get('data') or {}).get('sms') is True and self._e164((e.get('data') or {}).get('phone'))==ph for e in self._rows('member_reg_entries'))
                if not form: return er('On Flagstick’s number a golfer signs up for texts themselves — in the member portal, on the registration page, or by texting START. The office can turn them off here.')
            C[:]=[x for x in C if not(x['tenant']==tn and x['phone']==ph)]; row={'id':str(uuid.uuid4()),'tenant':tn,'phone':ph,'person_id':b.get('person_id'),'status':'in' if b.get('ok') else 'out','source':b.get('source') or 'staff','org':org,'at':now,'note':b.get('note'),'by':em}; C.append(row)
            if row['status']=='in' and was!='in': self._optin_confirm(tn,ph,row['person_id'],row['source'])
            return ok({'ok':True,'phone':ph,'status':row['status']})
        if act=='consent_bulk':   # consent on file, for many at once: never over an opt-out, never twice, each with its source and the confirmation text
            if not tn or not can_org(org): return er('Not allowed')
            note=(b.get('note') or '').strip()
            if len(note)<4: return er('Say where the consent is on file — the form and when')
            if not any(x.get('tenant')==tn and x['status']=='verified' for x in N) and not self._house_open(tn): return er('On Flagstick’s number a golfer signs up for texts themselves — in the member portal, on the registration page, or by texting START. The office can turn them off here.')
            added=already=opted=bad=0; seen=set(); done=[]
            for p in (b.get('people') or [])[:60]:
                ph=self._e164(p.get('phone'))
                if not ph: bad+=1; continue
                if ph in seen: continue
                seen.add(ph); was=next((x['status'] for x in C if x['tenant']==tn and x['phone']==ph),None)
                if was=='in': already+=1; continue
                if was=='out': opted+=1; continue
                C.append({'id':str(uuid.uuid4()),'tenant':tn,'phone':ph,'person_id':p.get('person_id'),'status':'in','source':'on_file','org':org,'at':now,'note':note,'by':em}); self._optin_confirm(tn,ph,p.get('person_id'),'on_file'); added+=1; done.append(ph)
            return ok({'ok':True,'added':added,'already':already,'optedOut':opted,'bad':bad,'phones':done})
        return er('Unknown action')
    def _house_open(self,tn):   # the house number opened for a club (sms_numbers.open_to on the house row)
        h=next((x for x in self._rows('sms_numbers') if x.get('tenant') is None),None); return bool(h and tn in (h.get('open_to') or []))
    def _optin_confirm(self,tn,ph,pid,source):   # the confirmation text the moment a phone opts in (sms function confirmOptIn)
        N=self._rows('sms_numbers'); n=next((x for x in N if x.get('tenant')==tn and x['status']=='verified'),None) or next((x for x in N if x.get('tenant') is None and x['status']=='verified'),None)
        if not n: return
        club=self.get('mga_hub','club',tn) or {}; name=club.get('short') or club.get('name') or 'The club'; full=club.get('name') or name
        self._rows('sms_messages').append({'id':str(uuid.uuid4()),'tenant':tn,'org':'club','person_id':pid,'dir':'out','from_n':n['number'],'to_n':ph,'body':(self.HOUSE_BRAND+": You're signed up for Flagstick Golf texts about your golf at "+full+": tee times, pairings, scoring links, registration confirmations and account notices." if not n.get('tenant') else name+": You're signed up for texts from "+name+" and its organizations: tee times, pairings, scoring links, registration confirmations and account notices.")+" Msg & data rates may apply, frequency varies. Reply STOP to opt out, HELP for help.",'status':'sent','template':'optin','by':source,'raw':{'optin':True},'created_at':datetime.datetime.utcnow().isoformat()+'Z'})
    def sms_inbound(self,frm,to,body):
        """Twilio's webhook (sms-inbound), in miniature: keywords, then the routing. Returns the TwiML reply text ('' for none)."""
        now=datetime.datetime.utcnow().isoformat()+'Z'; N=self._rows('sms_numbers'); C=self._rows('sms_consent'); MS=self._rows('sms_messages')
        num=next((x for x in N if x['number']==to),None); house=not num or not num.get('tenant'); digits=''.join(ch for ch in frm if ch.isdigit())
        word=''.join(ch for ch in body.upper() if ch.isalpha())
        kw='STOP' if word in ('STOP','STOPALL','UNSUBSCRIBE','CANCEL','END','QUIT') else 'START' if word in ('START','UNSTOP','YES') else 'HELP' if word in ('HELP','INFO') else ''
        if kw in ('STOP','START'):
            tenants=[num['tenant']] if not house else sorted({x['tenant'] for x in C if x['phone']==frm}) or sorted({h['tenant'] for h in self._phone_lookup(digits)})
            for t in tenants:
                hit=next((h for h in self._phone_lookup(digits) if h['tenant']==t),None); C[:]=[x for x in C if not(x['tenant']==t and x['phone']==frm)]
                C.append({'id':str(uuid.uuid4()),'tenant':t,'phone':frm,'person_id':(hit or {}).get('person_id'),'status':'out' if kw=='STOP' else 'in','source':'keyword','org':'club','at':now})
            MS.append({'id':str(uuid.uuid4()),'tenant':tenants[0] if tenants else None,'org':'club','dir':'in','from_n':frm,'to_n':to,'body':body,'status':'received','read_at':now,'raw':{'keyword':kw,'tenants':tenants},'created_at':now}); return ''
        if kw=='HELP':
            MS.append({'id':str(uuid.uuid4()),'tenant':None if house else num['tenant'],'org':'club','dir':'in','from_n':frm,'to_n':to,'body':body,'status':'received','read_at':now,'raw':{'keyword':kw},'created_at':now}); return ''
        if body.strip() in '123456789' and len(body.strip())==1:
            pend=[m for m in MS if m.get('tenant') is None and m['from_n']==frm and m['dir']=='in' and (m.get('raw') or {}).get('candidates')]
            if pend:
                m=pend[-1]; c=m['raw']['candidates'][int(body.strip())-1]
                m.update({'tenant':c['tenant'],'org':'club','person_id':c.get('person_id')}); m['raw']['routed']='prompt'
                MS.append({'id':str(uuid.uuid4()),'tenant':c['tenant'],'org':'club','person_id':c.get('person_id'),'dir':'in','from_n':frm,'to_n':to,'body':body,'status':'received','read_at':now,'raw':{'prompt_answer':True},'created_at':now}); return 'Flagstick Golf: Thanks — your message was passed to '+c['club']+'. This number sends notices only; contact the club for a reply.'
        tenant=None; org='club'; person=None; reply_to=None; extra={}
        last=[m for m in MS if m['dir']=='out' and m['to_n']==frm and (house or m.get('tenant')==num['tenant'])]
        if last:
            l=last[-1]; tenant=l['tenant']; org=l.get('org') or 'club'; person=l.get('person_id'); reply_to=l['id']; extra['routed']='thread'
        else:
            H=self._phone_lookup(digits)
            if not house:
                tenant=num['tenant']; h=next((x for x in H if x['tenant']==tenant),None); person=(h or {}).get('person_id'); extra['routed']='number'
            else:
                byT={}
                for h in H: byT.setdefault(h['tenant'],h)
                if len(byT)==1: h=list(byT.values())[0]; tenant=h['tenant']; person=h['person_id']; extra['routed']='directory'
                elif len(byT)>1: extra['candidates']=[{'tenant':h['tenant'],'person_id':h['person_id'],'club':h['club']} for h in byT.values()]
        MS.append({'id':str(uuid.uuid4()),'tenant':tenant,'org':org,'person_id':person,'dir':'in','from_n':frm,'to_n':to,'body':body,'status':'received','reply_to':reply_to,'read_at':None,'raw':extra,'created_at':now})
        if extra.get('candidates'): return 'Flagstick Golf: which club is this for? '+', '.join('Reply %d for %s'%(i+1,c['club']) for i,c in enumerate(extra['candidates']))+'.'
        if house and tenant and not self._house_open(tenant) and not any(m.get('template')=='noreply' and m['to_n']==frm and m['from_n']==to for m in MS):   # the house number takes no typed reply: the member is told once a day
            note='Flagstick Golf: Thanks — your message was passed to your club. This number sends notices only; contact the club for a reply. Reply STOP to opt out.'
            MS.append({'id':str(uuid.uuid4()),'tenant':tenant,'org':org,'person_id':person,'dir':'out','from_n':to,'to_n':frm,'body':note,'status':'sent','template':'noreply','by':'auto','read_at':None,'raw':None,'created_at':now}); return note
        return ''
    def _payments(self,b):   # supabase/functions/payments, in miniature (the Deluxe adapter answers as the sandbox would)
        ok=lambda d:json.dumps({'data':d,'error':None}); er=lambda m:json.dumps({'data':{'error':m},'error':None})
        tn=b.get('tenant'); act=b.get('action'); t=next((t for t in self._rows('tenants') if t['slug']==tn),None)
        if not t: return er('Unknown club')
        station=None
        if b.get('key'):
            h=hashlib.sha256(str(b['key']).encode()).hexdigest(); station=next((r for r in self._rows('pos_stations') if r['key_hash']==h and not r.get('revoked_at') and r['tenant']==tn),None)
        pub=str(act or '').startswith('public_'); g=self._my_grant(tn); staff=self.admin or bool(g and g['role']=='staff'); who=('station:'+station['name']) if station else ('public' if pub else 'u:'+self.me)
        acct=self.payaccts.get(tn); webhook='https://fake.local/functions/v1/payments-webhook?tenant='+tn
        def redacted(a): return {'provider':'deluxe','env':a['env'],'client_id':(a.get('client_id') or '')[:4]+'…' if a.get('client_id') else '','has_secret':bool(a.get('client_secret')),'partner_token':'…'+(a.get('partner_token') or '')[-6:] if a.get('partner_token') else '','hpf_token':'…'+(a.get('hpf_token') or '')[-6:] if a.get('hpf_token') else '','has_webhook_secret':bool(a.get('webhook_secret')),'status':a.get('status')}
        def check(a):
            good=bool(a.get('client_id') and a.get('client_secret') and a.get('partner_token')) and a.get('client_secret')!='bad'
            a['status']={'at':'2026-11-20T00:00:00Z','ok':good,'message':'Connected' if good else ('Deluxe did not accept the credentials' if a.get('client_secret') else 'not configured: the Deluxe client id and secret are missing')}
            t['pay_status']={'ok':good,'env':a['env'],'at':a['status']['at'],'message':a['status']['message']}; return a['status']
        def log(**row): self.payn+=1; row.setdefault('id','pl_%d'%self.payn); row.update({'tenant':tn,'provider':'deluxe','env':acct['env'] if acct else None,'created_at':'2026-11-20T00:00:%02dZ'%(self.payn%60),'created_by':who}); self.paylog.append(row); return row
        def post_payment(mid,amount,ref,descr,method,reference):
            had=next((i for i in self._rows('acct_items') if i.get('tenant','wccc')==tn and i.get('ref')==ref),None)
            if had: return had['id']
            it={'id':str(uuid.uuid4()),'tenant':tn,'member_id':mid,'kind':'payment','source':'manual','item':'payment','gl':'','ref':ref,'descr':descr,'amount':round(amount,2),'tax':0,'svc':0,'method':method,'reference':reference,'posted':datetime.date.today().isoformat(),'void_at':None,'void_reason':None,'created_at':'2026-11-20T00:00:00Z','created_by':who}
            self._rows('acct_items').append(it); return it['id']
        def member():
            me=next((u for u in self.auth_users if u['id']==self.me),None); em=(me or {}).get('email','').lower(); club=self.get('mga_hub','club',tn) or {}
            ms=club.get('members',[])
            m=next((x for x in ms if x.get('id')==b['as']),None) if (b.get('as') and staff) else (next((x for x in ms if str(x.get('email','')).lower()==em),None) if em else None)
            if not m: return None
            hid=((m.get('account') or {}).get('of')); h=next((x for x in ms if x.get('id')==hid),None) if hid and hid!=m['id'] else None   # family accounts: the holder's account, paying only when allowed
            if h: h=dict(h); h['canPay']=bool((m.get('account') or {}).get('pay')); return h
            m=dict(m); m['canPay']=True; return m
        def user_row(mid):
            rows=self._rows('member_users'); u=next((r for r in rows if r['tenant']==tn and r['member_id']==mid),None)
            if not u: u={'tenant':tn,'member_id':mid,'email':'','user_id':self.me,'autopay':False,'stripe_customer':None,'stripe_pm':None,'pm_label':None,'pay_provider':None,'pay_customer':None,'pay_method':None,'created_at':'2026-11-20T00:00:00Z','last_seen':None}; rows.append(u)
            return u
        def balance(mid): return round(sum((float(i['amount']) if i['kind']=='charge' else -float(i['amount'])) for i in self._rows('acct_items') if i.get('tenant','wccc')==tn and i['member_id']==mid and not i.get('void_at')),2)
        def sale(token=None,method_id=None,amount=0,descr='',ref='',mid='',save=False):
            if isinstance(token,dict): token=token.get('token')
            amount=round(float(amount or 0),2)
            if amount<1: raise ValueError('The minimum online payment is $1.00')
            if not token and not method_id: raise ValueError('No card to charge')
            if (token=='tok_decline') or self.deluxe_decline:
                log(kind='sale',payment_id=None,amount=amount,status='declined',member_id=mid or None,ref=ref,descr=descr,response={'responseCode':'05'}); raise ValueError('The card was declined: Do not honor')
            self.payn+=1; pid='dpp_%d'%self.payn; row=log(kind='sale',payment_id=pid,amount=amount,status='approved',method='card',label='Visa ·4242',member_id=mid or None,ref=ref,descr=descr,response={'paymentId':pid,'responseCode':'0','token':token})
            return {'id':pid,'label':'Visa ·4242','method':'card','amount':amount,'customerId':'cus_'+(mid or 'x'),'methodId':('pm_'+pid) if save else '','row':row}
        if act=='configure':
            if not staff: return er('Only the club\'s staff may set up payments')
            cur=acct or {}; keep=lambda k:(b.get(k) or cur.get(k) or None)
            acct={'tenant':tn,'provider':'deluxe','env':'production' if b.get('env')=='production' else 'sandbox','client_id':keep('client_id'),'client_secret':keep('client_secret'),'partner_token':keep('partner_token'),'hpf_token':keep('hpf_token'),'webhook_secret':keep('webhook_secret'),'status':None}
            self.payaccts[tn]=acct; check(acct); return ok({'ok':True,'account':redacted(acct),'webhook':webhook})
        if act=='status':
            if not staff: return er('Staff only')
            if not acct: return ok({'ok':True,'configured':False,'account':None,'webhook':webhook})
            check(acct); return ok({'ok':True,'configured':True,'account':redacted(acct),'webhook':webhook})
        if act=='transactions':
            if not staff: return er('Staff only')
            return ok({'ok':True,'rows':[{k:r.get(k) for k in ('id','kind','payment_id','parent_id','amount','status','method','label','member_id','ref','descr','created_at','created_by')} for r in reversed([r for r in self.paylog if r['tenant']==tn])]})
        if not acct or not (acct.get('status') or {}).get('ok'): return er('This club does not take payments online yet: check the connection in Billing setup' if acct else 'not configured: set up Deluxe in Billing setup')
        def wallet(mid): return sorted([w for w in self._rows('member_payment_methods') if w['tenant']==tn and w['member_id']==mid and not w.get('removed_at')],key=lambda w:(not w.get('is_default'),w.get('created_at','')))
        def sync_autopay(mid):
            u=user_row(mid); w=wallet(mid); d=next((x for x in w if x.get('is_default')),w[0] if w else None)
            u.update({'pay_provider':'deluxe','pay_customer':d['customer_id'] if d else None,'pay_method':(d['method_id'] if (d and u.get('autopay')) else None),'pm_label':(' · '.join(x for x in (d.get('nickname'),d.get('label')) if x) if d else None),'autopay':bool(u.get('autopay') and d)})
        def wallet_add(mid,token,nickname,make_default):
            self.payn+=1; w=wallet(mid); first=not w
            if make_default or first:
                for x in w: x['is_default']=False
            row={'id':'w_%d'%self.payn,'tenant':tn,'member_id':mid,'provider':'deluxe','customer_id':'cus_'+mid,'method_id':'pm_'+str(token),'kind':'card','label':'Visa ·4242','nickname':nickname or None,'exp':'12/30','is_default':bool(make_default or first),'created_at':'2026-11-20T00:00:%02dZ'%(self.payn%60),'removed_at':None}
            self._rows('member_payment_methods').append(row); log(kind='vault',payment_id=row['method_id'],amount=0,status='stored',method='card',label='Visa ·4242',member_id=mid,ref='wallet',descr='Kept in the wallet',response={}); sync_autopay(mid); return row
        if act in ('wallet_add','wallet_remove','wallet_default','autopay_on','autopay_off'):
            m=member()
            if not m: return er('Your e-mail is not on the club\'s directory')
            if m.get('canPay') is False: return er('Payments and cards on this account are managed by the account holder')
            mid=m['id']; token=b.get('token'); token=(token.get('token') if isinstance(token,dict) else token) or ''
            if act=='wallet_add':
                if not token: return er('The card was not tokenized')
                row=wallet_add(mid,token,str(b.get('nickname') or ''),bool(b.get('make_default'))); return ok({'ok':True,'id':row['id'],'label':row['label']})
            if act=='wallet_remove':
                w=next((x for x in wallet(mid) if x['id']==b.get('id')),None)
                if not w: return er('That payment method is not in your wallet')
                w['removed_at']='2026-11-20T00:00:00Z'; wasd=w['is_default']; w['is_default']=False; left=wallet(mid)
                if wasd and left: left[0]['is_default']=True
                sync_autopay(mid); return ok({'ok':True})
            if act in ('wallet_default','autopay_on'):
                if b.get('id'):
                    w=next((x for x in wallet(mid) if x['id']==b.get('id')),None)
                    if not w: return er('That payment method is not in your wallet')
                    for x in wallet(mid): x['is_default']=False
                    w['is_default']=True
                if act=='autopay_on':
                    if not wallet(mid): return er('Add a card or bank account first')
                    user_row(mid)['autopay']=True
                sync_autopay(mid); return ok({'ok':True})
            if act=='autopay_off': u=user_row(mid); u['autopay']=False; u['pay_method']=None; return ok({'ok':True})
        if pub:   # the public booking page (public-booking-setup.sql + the function's public_* actions, in miniature)
            club=self.get('mga_hub','club',tn) or {}; facs=(club.get('booking') or {}).get('facilities') or []
            if act=='public_hpf': return ok({'ok':True,'script':'https://hostedform2.deluxe.com/V2/deluxe.js','xtoken':acct.get('hpf_token') or acct.get('partner_token'),'env':acct['env']})
            def mail(to,subject,title,lines,link):
                self._mail({'tenant':tn,'org':'club','to':to,'subject':subject,'text':title+'\n'+'\n'.join(lines)+('\n'+link if link else ''),'html':'<p>'+title+'</p>'+''.join('<p>'+l+'</p>' for l in lines)+(('<a href="'+link+'">Manage my booking</a>') if link else ''),'_public':True}); return True
            if act=='public_book':
                f=next((f for f in facs if f['id']==b.get('facility')),None)
                if not f or not (f.get('pub') or {}).get('on'): return er('This facility is not open to public booking')
                gst=b.get('guest') or {}; nm=str(gst.get('name') or '').strip()
                if not nm: return er('Your name is needed')
                if not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$',str(gst.get('email') or '')): return er('A valid e-mail is needed for the confirmation')
                P=f.get('pub') or {}; day=str(b.get('date')); tm=str(b.get('time')); u=int(b.get('unit') or 1); today,nowt=self._pub_now(club); lead=int(7 if P.get('lead') is None else P.get('lead'))
                if day<today: return er('That day has passed')
                if day>(datetime.date.fromisoformat(today)+datetime.timedelta(days=lead)).isoformat(): return er('Bookings open %d days ahead'%lead)
                if day==today and tm<=nowt: return er('That time has passed')
                mins=lambda x:int(x[:2])*60+int(x[3:5])
                if tm<f.get('open','00:00') or tm>=f.get('close','24:00') or (mins(tm)-mins(f.get('open','00:00')))%max(1,int(f.get('slot',60))): return er('Not a bookable time')
                dow=(datetime.date.fromisoformat(day).weekday()+1)%7; W=[w for w in (P.get('windows') or []) if w]
                if W and not any((not w.get('days') or dow in w['days']) and (w.get('from') or '00:00')<=tm<(w.get('to') or '24:00') for w in W): return er('That time is not open to the public')
                if u<1 or u>max(1,int(f.get('units') or 1)): return er('Bad unit')
                blk=next((k for k in self._rows('booking_blocks') if k.get('tenant','wccc')==tn and k['facility']==f['id'] and k['date']==day and k['from_t']<=tm<k['to_t'] and (not k.get('units') or u in k['units'])),None)
                if blk: return er('That time is not available — %s'%(blk.get('reason') or 'closed'))
                rows=self._rows('bookings'); rows[:]=[x for x in rows if not (x.get('tenant','wccc')==tn and x['status']=='pending' and not self._bklive(x))]
                players=[{'name':str((p or {}).get('name') if isinstance(p,dict) else p or '').strip()[:80]} for p in (b.get('players') or [])]; players=[p for p in players if p['name']] or [{'name':nm}]
                n=len(players); cap=max(1,int(f.get('cap') or 1))
                if n>cap: return er('At most %d per booking'%cap)
                same=[x for x in rows if x.get('tenant','wccc')==tn and x['facility']==f['id'] and x['date']==day and x['time']==tm and x['unit']==u and self._bklive(x)]; used=sum(max(1,len(x.get('players') or [])) for x in same)
                if f.get('kind')=='tee':
                    if used+n>cap: return er('That tee time is full')
                elif same: return er('That time is taken')
                price=float((P.get('price') or {}).get('amount') or 0); amt=round(price*n if (P.get('price') or {}).get('per')=='player' else price,2)
                bid=str(uuid.uuid4()); row={'id':bid,'tenant':tn,'facility':f['id'],'date':day,'time':tm,'unit':u,'member_id':None,'name':nm,'players':players,'note':str(b.get('note') or '')[:300],'status':'pending' if amt>0 else 'booked','source':'public','acct_item':None,'created_by':'public','created_at':datetime.datetime.utcnow().isoformat()+'Z','cancelled_at':None,'guest':{'name':nm,'email':str(gst.get('email')).strip().lower(),'phone':str(gst.get('phone') or '')[:40]},'paid':None,'payment_id':None,'pay_log':None,'refunded':None,'manage_hash':None}
                rows.append(row); s=None
                if amt>0:
                    try: s=sale(token=b.get('token'),amount=amt,descr='%s · %s · %s %s · %s'%(t['name'],f['name'],day,tm,nm),ref='pub:'+bid)
                    except ValueError as e: rows.remove(row); return er(str(e))
                token=uuid.uuid4().hex+uuid.uuid4().hex[:4]; row.update({'status':'booked','paid':amt,'payment_id':s['id'] if s else None,'pay_log':s['row']['id'] if s else None,'manage_hash':hashlib.sha256(token.encode()).hexdigest()})
                page=str(b.get('page') or '').split('?')[0]; link=(page+'?c='+tn+'&m='+token) if page else ''
                mailed=mail(row['guest']['email'],'Your booking at %s'%t['name'],"You're booked",['%s · %s %s'%(f['name'],day,tm),('Paid %.2f'%amt) if amt>0 else 'Nothing to pay.'],link)
                return ok({'ok':True,'id':bid,'amount':amt,'label':s['label'] if s else '','manage':link,'mailed':mailed})
            if act=='public_cancel':
                h=hashlib.sha256(str(b.get('token') or '').encode()).hexdigest(); row=next((x for x in self._rows('bookings') if x.get('tenant','wccc')==tn and x.get('manage_hash')==h),None)
                if not row: return er('That booking link is not valid')
                if row['status']!='booked': return er('This booking is already cancelled' if row['status']=='cancelled' else 'This booking can no longer be cancelled')
                c=self._pub_refund_due(club,row)
                if c['started']: return er('The time has started — it can no longer be cancelled')
                back=round(float(c['refund']),2); rid=None
                if back>0 and row.get('payment_id'):
                    orig=next((r for r in self.paylog if r['tenant']==tn and r['kind']=='sale' and r.get('payment_id')==row['payment_id']),None)
                    if orig: self.payn+=1; rid='rf_%d'%self.payn; log(kind='refund',payment_id=rid,parent_id=row['payment_id'],amount=back,status='approved',method='card',label=orig.get('label'),member_id=None,ref=orig.get('ref'),descr='Booking cancelled by the guest',response={})
                row.update({'status':'cancelled','cancelled_at':datetime.datetime.utcnow().isoformat()+'Z','refunded':round(float(row.get('refunded') or 0)+back,2)})
                f=next((f for f in facs if f['id']==row['facility']),{}); mail(row['guest']['email'],'Booking cancelled — %s'%t['name'],'Your booking is cancelled',['%s · %s %s'%(f.get('name'),row['date'],row['time']),('%.2f goes back to your card'%back) if back>0 else 'nothing is refunded'],'')
                return ok({'ok':True,'refund':back,'refund_id':rid})
            return er('Unknown action')
        if act=='hpf':
            if not acct.get('hpf_token'): return er('The Hosted Payment Form token is missing — add it in Billing setup')
            return ok({'ok':True,'script':'https://hostedform2.deluxe.com/V2/deluxe.js','xtoken':acct['hpf_token'],'env':acct['env']})
        try:
            if act in ('pay','setup'):
                m=member()
                if not m: return er('Your e-mail is not on the club\'s directory')
                if m.get('canPay') is False: return er('Payments and cards on this account are managed by the account holder')
                u=user_row(m['id']); token=b.get('token'); token=(token.get('token') if isinstance(token,dict) else token) or ''
                if act=='setup':
                    if not token: return er('The card was not tokenized')
                    row=wallet_add(m['id'],token,'',True); u['autopay']=True; sync_autopay(m['id']); return ok({'ok':True,'label':row['label']})
                kept=False
                if b.get('method_id'):
                    w=next((x for x in wallet(m['id']) if x['id']==b.get('method_id')),None)
                    if not w: return er('That payment method is not in your wallet')
                    s=sale(method_id=w['method_id'],amount=b.get('amount'),descr=t['name']+' — member account payment',ref='acct',mid=m['id']); s['label']=' · '.join(x for x in (w.get('nickname'),w.get('label')) if x) or s['label']
                else:
                    if not token: return er('The card was not tokenized')
                    s=sale(token=token,amount=b.get('amount'),descr=t['name']+' — member account payment',ref='acct',mid=m['id'])
                    if b.get('save'): wallet_add(m['id'],token,str(b.get('nickname') or ''),bool(b.get('make_default'))); kept=True
                iid=post_payment(m['id'],s['amount'],'deluxe:'+s['id'],'Online payment'+(' (card kept in the wallet)' if kept else ''),'card',s['id']); s['row']['acct_item']=iid
                return ok({'ok':True,'payment_id':s['id'],'amount':s['amount'],'label':s['label'],'kept':kept})
            if act=='sale':
                if not staff and not station: return er('Staff or a register only')
                s=sale(token=str(b.get('token') or ''),amount=b.get('amount'),descr=str(b.get('descr') or t['name']),ref=str(b.get('ref') or 'sale'),mid=str(b.get('member_id') or ''))
                return ok({'ok':True,'payment_id':s['id'],'amount':s['amount'],'label':s['label'],'method':'card'})
            if act in ('charge_vault','autopay_run'):
                if not staff: return er('Staff only')
                def run(u,amount,descr):
                    s=sale(method_id=u['pay_method'],amount=amount,descr=descr,ref='autopay',mid=u['member_id']); iid=post_payment(u['member_id'],s['amount'],'deluxe:'+s['id'],descr,'card',s['id']); s['row']['acct_item']=iid; return s
                if act=='charge_vault':
                    u=next((r for r in self._rows('member_users') if r['tenant']==tn and r['member_id']==b.get('member_id')),None)
                    if not u or not u.get('pay_method'): return er('No card on file for this member')
                    s=run(u,float(b.get('amount') or 0) or balance(u['member_id']),str(b.get('descr') or 'Card on file — charged by the office')); return ok({'ok':True,'payment_id':s['id'],'amount':s['amount'],'label':s['label']})
                out=[]
                for u in [r for r in self._rows('member_users') if r['tenant']==tn and r.get('autopay') and r.get('pay_method')]:
                    bal=balance(u['member_id'])
                    if bal<1: continue
                    try: s=run(u,bal,'Autopay — card on file'); out.append({'member_id':u['member_id'],'amount':s['amount'],'ok':True})
                    except ValueError as e: out.append({'member_id':u['member_id'],'amount':bal,'ok':False,'error':str(e)})
                return ok({'ok':True,'results':out})
            if act=='refund':
                if not staff: return er('Staff only')
                pid=str(b.get('payment_id') or ''); orig=next((r for r in self.paylog if r['tenant']==tn and r['kind']=='sale' and r.get('payment_id')==pid),None)
                if not orig: return er('That payment is not in the log')
                done=round(sum(float(r['amount']) for r in self.paylog if r['tenant']==tn and r['kind']=='refund' and r.get('parent_id')==pid and r['status']=='approved'),2); amount=round(float(b.get('amount') or 0) or (float(orig['amount'])-done),2)
                if amount<=0 or amount>float(orig['amount'])-done+0.004: return er('Up to %.2f can still be refunded'%(float(orig['amount'])-done))
                self.payn+=1; rid='rf_%d'%self.payn; log(kind='refund',payment_id=rid,parent_id=pid,amount=amount,status='approved',method='card',label=orig.get('label'),member_id=orig.get('member_id'),ref=orig.get('ref'),descr=str(b.get('reason') or 'Refund'),response={})
                if orig.get('member_id') and orig.get('acct_item'):
                    self._rows('acct_items').append({'id':str(uuid.uuid4()),'tenant':tn,'member_id':orig['member_id'],'kind':'charge','source':'manual','item':'other','gl':'','ref':'refund:%s:%s'%(pid,rid),'descr':'Online payment refunded'+(' · '+str(b['reason']) if b.get('reason') else ''),'amount':amount,'tax':0,'svc':0,'method':None,'reference':None,'posted':datetime.date.today().isoformat(),'void_at':None,'void_reason':None,'created_at':'2026-11-20T00:00:00Z','created_by':who})
                if str(orig.get('ref') or '').startswith('pub:'):
                    bk=next((x for x in self._rows('bookings') if x['id']==str(orig['ref'])[4:]),None)
                    if bk: bk['refunded']=round(float(bk.get('refunded') or 0)+amount,2)
                return ok({'ok':True,'refund_id':rid,'amount':amount})
        except ValueError as e: return er(str(e))
        return er('Unknown action')
    def _fn(self,name,b):   # supabase/functions/admin-users, in miniature; mail records what was sent; stripe is never configured here
        if name=='mail' and self.fn: return self._mail(b)
        if name=='sms' and self.fn: return self._sms(b)
        if name=='integrations' and self.fn: return self._integ(b)
        if name=='band' and self.fn: return self._band(b)
        if name=='stripe' and self.fn: return json.dumps({'data':{'error':'not configured: set STRIPE_SECRET_KEY'},'error':None})
        if name=='payments' and self.fn: return self._payments(b)
        if name!='admin-users' or not self.fn: return json.dumps({'data':None,'error':{'name':'FunctionsFetchError','message':'Failed to send a request to the Edge Function'}})
        act=b.get('action'); email=str(b.get('email','')).strip().lower()
        is_admin=self.admin; g=self._my_grant(b.get('tenant')) if b.get('tenant') else None
        role='org' if b.get('role')=='org' else 'staff'; orgs=[str(x) for x in (b.get('orgs') or [])]
        may=is_admin
        if not may and b.get('tenant') and not b.get('admin') and act in ('create','invite','reinvite','reset','set_password'):
            if g and g['role']=='staff': may=True
            elif g and g['role']=='org' and g.get('manage') and role=='org' and orgs and set(orgs)<=set(g['orgs']): may=True
        if not may: return json.dumps({'data':{'error':'Your login may not manage these logins'},'error':None})
        def link(uid):
            if b.get('tenant'):
                rows=self._rows('tenant_users'); rows[:]=[r for r in rows if not(r['user_id']==uid and r['tenant']==b['tenant'])]
                rows.append({'user_id':uid,'tenant':b['tenant'],'role':role,'orgs':orgs,'manage':role=='org' and bool(b.get('manage')),'email':email,'name':b.get('name') or '','invited_at':('2026-10-20T00:00:00Z' if act=='invite' else None),'created_at':'2026-10-20T00:00:00Z'})
            if b.get('admin'): self._rows('flagstick_admins').append({'user_id':uid,'email':email,'created_at':'2026-10-20T00:00:00Z'})
        if act=='invite':
            mt='' if (b.get('admin') or not b.get('tenant') or is_admin) else b['tenant']; mo=(orgs[0] if orgs else 'club') if (g and g['role']=='org') else 'club'
            self._mail({'tenant':mt,'org':mo,'to':email,'subject':('You\'re invited to Flagstick' if b.get('admin') else 'Your login for '+str(b.get('tenant'))+' on Flagstick'),'text':'invite','html':'<a href="https://fake.local/auth/v1/verify?type=invite">Set my password</a>','_invite':True})
        if act in ('create','invite'):
            if any(u['email']==email for u in self.auth_users): return json.dumps({'data':{'error':'A user with this email address has already been registered'},'error':None})
            uid='u-'+email; self.auth_users.append({'id':uid,'email':email,'password':b.get('password'),'created_at':'2026-10-20T00:00:00Z','last_sign_in_at':None,'confirmed':act=='create','name':b.get('name') or '','invited':act=='invite'})
            link(uid); return json.dumps({'data':{'ok':True,'data':{'id':uid,'email':email}},'error':None})
        if act=='reinvite':
            u=next((u for u in self.auth_users if u['id']==b.get('user_id') or (email and u['email']==email)),None)
            if not u: return json.dumps({'data':{'error':'No such login'},'error':None})
            if u.get('last_sign_in_at'): return json.dumps({'data':{'error':'They have signed in already — send a password reset instead'},'error':None})
            mt='' if (b.get('admin') or not b.get('tenant') or is_admin) else b['tenant']
            self._mail({'tenant':mt,'org':'club','to':u['email'],'subject':('You\'re invited to Flagstick' if b.get('admin') else 'Your login on Flagstick'),'text':'invite','html':'<a href="https://fake.local/#reinvite=tok">Set my password</a>','_invite':True,'_reinvite':True})
            for r in self._rows('tenant_users'):
                if r['user_id']==u['id'] and r['tenant']==b.get('tenant'): r['invited_at']='2026-12-01T00:00:00Z'
            return json.dumps({'data':{'ok':True,'data':{'id':u['id'],'email':u['email'],'sent':'house-m365'}},'error':None})
        if act=='reset':
            u=next((u for u in self.auth_users if u['id']==b.get('user_id') or (email and u['email']==email)),None)
            if not u: return json.dumps({'data':{'error':'No such login'},'error':None})
            mt='' if (b.get('admin') or not b.get('tenant') or is_admin) else b['tenant']
            self._mail({'tenant':mt,'org':'club','to':u['email'],'subject':'Reset your password for '+('Flagstick' if b.get('admin') else str(b.get('tenant'))),'text':'reset','html':'<a href="'+str(b.get('redirect') or 'https://fake.local/')+'#reset=tok-reset">Choose a new password</a>','_reset':True})
            return json.dumps({'data':{'ok':True,'data':{'id':u['id'],'email':u['email'],'sent':'house-m365'}},'error':None})
        if act=='set_password':
            u=next((u for u in self.auth_users if u['id']==b.get('user_id')),None)
            if not u: return json.dumps({'data':{'error':'User not found'},'error':None})
            u['password']=b['password']; return json.dumps({'data':{'ok':True},'error':None})
        if act=='delete':
            self.auth_users[:]=[u for u in self.auth_users if u['id']!=b.get('user_id')]; rows=self._rows('tenant_users'); rows[:]=[r for r in rows if r['user_id']!=b.get('user_id')]; fa=self._rows('flagstick_admins'); fa[:]=[r for r in fa if r['user_id']!=b.get('user_id')]
            return json.dumps({'data':{'ok':True},'error':None})
        if act=='sso': return json.dumps({'data':{'ok':True,'data':{'token_hash':'tok-'+self.me}},'error':None})
        return json.dumps({'data':{'error':'Unknown action'},'error':None})
    async def handle(self,source,payload):   # one synchronous step per call → atomic like a Postgres statement
        d=json.loads(payload); op=d['op']; a=d['args']; t=a.get('table')
        if op=='storage':
            S=self._rows('_storage')
            if a['op']=='put': S[:]=[x for x in S if x['path']!=a['path']]; S.append({'bucket':a['bucket'],'path':a['path'],'size':a.get('size',0)}); return json.dumps({'data':{'path':a['path']},'error':None})
            if a['op']=='url': return json.dumps({'data':{'signedUrl':'fake://'+a['bucket']+'/'+a['path']},'error':None} if any(x['path']==a['path'] for x in S) else {'data':None,'error':{'message':'Object not found'}})
            if a['op']=='del': S[:]=[x for x in S if x['path'] not in a['paths']]; return json.dumps({'data':[],'error':None})
        if op=='rpc': return self._rpc(a['fn'],a['args'])
        if op=='fn': return self._fn(a['name'],a['body'])
        if op=='poll':
            tn=a.get('tenant') or 'wccc'; r=self.rows.get(self._k(t,a['id'],tn)); return json.dumps({'data':copy.deepcopy(r['data']) if r else None,'tenant':tn})
        if t!='mga_hub':
            rows=self._rows(t); hits=[r for r in rows if self._col_match(r,a['filters'])]
            if op=='select': return json.dumps({'data':(copy.deepcopy(hits[0]) if hits else None) if a['single'] else copy.deepcopy(hits),'error':None})
            if op=='upsert':
                row=dict(a['payload']); key=('event_id','player_id','hole') if 'event_id' in row and 'player_id' in row and 'hole' in row else ('user_id','tenant') if 'user_id' in row and 'tenant' in row else ('user_id',) if 'user_id' in row else ('slug',) if 'slug' in row else ('sid',) if 'sid' in row else ('fid',) if 'fid' in row and 'doc' in row else ('tid',) if 'tid' in row and 'doc' in row else ('tenant','org') if 'org' in row and 'id' not in row else ('key',) if 'key' in row and 'id' not in row else ('id',)
                old=next((r for r in rows if all(r.get(k)==row.get(k) for k in key)),None)
                if old: old.update(copy.deepcopy(row))
                else: row.setdefault('created_at',datetime.datetime.utcnow().isoformat()+'Z'); rows.append(copy.deepcopy(row))
                return json.dumps({'data':None,'error':None})
            if op=='insert':   # one row or a list of rows, as supabase-js takes them
                for row in ([dict(x) for x in a['payload']] if isinstance(a['payload'],list) else [dict(a['payload'])]):
                    row.setdefault('id',str(uuid.uuid4())); row.setdefault('created_at',datetime.datetime.utcnow().isoformat()+'Z'); row.setdefault('at',row['created_at']); row.setdefault('revoked_at',None); rows.append(row)
                return json.dumps({'data':None,'error':None})
            if op=='update':
                for r in hits: r.update(a['payload'])
                return json.dumps({'data':[{'id':r.get('id')} for r in hits],'error':None})
            if op=='delete':
                rows[:]=[r for r in rows if r not in hits]; return json.dumps({'data':None,'error':None})
            return json.dumps({'data':None,'error':None})
        hits=[r for r in self.rows.values() if r['table']==t and self._match(r,a['filters'])]
        if op=='select':
            self.reads+=1; rows=[{'tenant':r.get('tenant','wccc'),'id':r['id'],'data':copy.deepcopy(r['data'])} for r in hits]
            return json.dumps({'data':(rows[0] if rows else None) if a['single'] else rows,'error':None})
        if op=='update':
            for r in hits: r['data']=copy.deepcopy(a['payload']['data']); self.writes[r['id'] if r.get('tenant','wccc')=='wccc' else r['tenant']+'/'+r['id']]+=1
            return json.dumps({'data':[{'id':r['id']} for r in hits],'error':None})
        if op in('upsert','insert'):
            p=a['payload']; tn=p.get('tenant','wccc'); self.rows[self._k(t,p['id'],tn)]={'table':t,'id':p['id'],'tenant':tn,'data':copy.deepcopy(p['data'])}; self.writes[p['id'] if tn=='wccc' else tn+'/'+p['id']]+=1
            return json.dumps({'data':None,'error':None})
        return json.dumps({'data':None,'error':{'message':'unknown op '+op}})

HPF_STUB='''const HostedForm={init:(o,cb)=>Promise.resolve({renderHpf(){ const d=document.getElementById(o.containerId); if(!d) return; d.innerHTML='<div class="hpf-stub" data-xrtype="'+o.xrtype+'" data-amount="'+(o.xAmount||0)+'"><input id="hpfCard" placeholder="Card number" value="4242424242424242"><button type="button" id="hpfGo">'+(o.xbtntext||'Generate')+'</button></div>';
  d.querySelector('#hpfGo').onclick=()=>{ const n=d.querySelector('#hpfCard').value.replace(/\\s/g,''); if(n.length<12) return cb.onInvalid({type:'Token',success:false,errors:['Card number is not valid'],data:null}); if(n.endsWith('0002')) return cb.onFailure({type:'Token',success:false,errors:['Do not honor'],data:null});
    cb.onSuccess(o.xrtype==='Create Vault'?{type:'Vault',status:'success',data:{customerId:'cus_stub',vaultId:'v_stub'}}:{type:'Token',status:'success',data:{token:(n.endsWith('0005')?'tok_decline':'tok_'+n.slice(-4)+'_'+Date.now()),nameOnCard:'CardHolder',expDate:'12/30',maskedPan:n.slice(0,6)+'******'+n.slice(-4),cardType:'Visa'}}); }; }, destroy(){ const d=document.getElementById(o.containerId); if(d) d.innerHTML=''; }})};'''
async def cloud(ctx,fdb,no_session=False):
    """a browser context whose pages talk to `fdb` as if it were Supabase (signed in as the board unless no_session)"""
    await ctx.expose_binding('__fdb',fdb.handle)
    await ctx.route('**/config.js',lambda r:r.fulfill(body="window.MM_CONFIG={url:'https://fake.local',anonKey:'k',boardEmail:'board@test'"+(",noSession:true" if no_session else "")+"};",content_type='text/javascript'))
    await ctx.route('**/supabase.min.js',lambda r:r.fulfill(path=FAKE,content_type='text/javascript'))
    await ctx.route('**/fonts.googleapis.com/**',lambda r:r.fulfill(body='',content_type='text/css'))
    if os.path.exists(XLSX): await ctx.route('**/xlsx.full.min.js',lambda r:r.fulfill(path=XLSX,content_type='text/javascript'))
    await ctx.route('**/hostedform2.deluxe.com/**',lambda r:r.fulfill(body=HPF_STUB,content_type='text/javascript'))

def seed_from_main(fdb,main,tenant='wccc'):
    """the club row (directory) and the MGA row (memberships + everything else) from a document in the old MGA Hub shape"""
    strip=('status','joined','notes')
    persons=[dict({'status':'Active'},**{k:v for k,v in m.items() if k not in strip}) for m in main['members']]
    orgs=[{'id':'mga','kind':'association','name':'Men’s Golf Association','short':'MGA'},{'id':'lga','kind':'association','name':'Ladies’ Golf Association','short':'LGA'},{'id':'smga','kind':'association','name':'Senior Men’s Golf Association','short':'SMGA'}]
    club={'v':2,'id':'club','kind':'club','name':'Walnut Creek Country Club','short':'WCCC','members':persons,'orgs':orgs,'activeSeason':main.get('activeSeason','2026'),'seasons':{main.get('activeSeason','2026'):{}},'tournaments':[],'_rev':1,'_w':'seed','_at':1}
    mga={k:copy.deepcopy(v) for k,v in main.items() if k not in ('members','_rev','_w','_at')}
    mga.update({'v':2,'id':'mga','kind':'association','name':orgs[0]['name'],'short':orgs[0]['short'],'memberships':[{'id':m['id'],'status':m.get('status','Active'),'joined':m.get('joined',''),'notes':m.get('notes','')} for m in main['members']],'_rev':1,'_w':'seed','_at':1})
    fdb.seed('mga_hub','club',club,tenant); fdb.seed('mga_hub','mga',mga,tenant); return club,mga
