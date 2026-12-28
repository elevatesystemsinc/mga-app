/* Stand-in for supabase-js used by the tests: every query goes to a shared in-memory Postgres stand-in on the
   Python side (window.__fdb), so two browser contexts see one database. Realtime is a 250 ms poll per channel. */
(function(){
  const call=(op,args)=>window.__fdb(JSON.stringify({op,args})).then(r=>JSON.parse(r));
  class Q{ constructor(t){ this.t=t; this.op='select'; this.filters=[]; this.single=false; this.payload=null; }
    select(cols,opt){ this.cnt=!!(opt&&opt.count); return this; } in(k,v){ this.filters.push(['in',k,v]); return this; } not(k,op,v){ this.filters.push(['not',k,[op,v]]); return this; } or(expr){ this.filters.push(['or',null,expr]); return this; } ilike(k,v){ this.filters.push(['ilike',k,v]); return this; } update(o){ this.op='update'; this.payload=o; return this; } upsert(o){ this.op='upsert'; this.payload=o; return this; } insert(o){ this.op='insert'; this.payload=o; return this; } delete(){ this.op='delete'; return this; }
    eq(k,v){ this.filters.push(['eq',k,v]); return this; } gte(k,v){ this.filters.push(['gte',k,v]); return this; } is(k,v){ this.filters.push(['is',k,v]); return this; } order(){ return this; } limit(n){ this.rng=[0,n-1]; return this; } range(a,b){ this.rng=[a,b]; return this; } maybeSingle(){ this.single=true; return this; } single(){ this.single=true; return this; }
    then(ok,bad){ const rng=this.rng, cnt=this.cnt; return call(this.op,{table:this.t,payload:this.payload,filters:this.filters,single:this.single}).then(r=>{ if(cnt&&r&&Array.isArray(r.data)) r={...r,count:r.data.length}; if(rng&&r&&Array.isArray(r.data)) r={...r,data:r.data.slice(rng[0],rng[1]+1)}; return r; }).then(ok,bad); } }
  window.supabase={createClient(){ return {
    auth:{getSession:async()=>({data:{session:(window.MM_CONFIG||{}).noSession?null:{user:{email:'board@test'}}}}),signInWithPassword:async()=>({error:null}),signOut:async()=>({}),signUp:async({email})=>({data:{user:{id:'u-'+email}},error:null}),updateUser:async()=>({data:{},error:null}),verifyOtp:async()=>({data:{},error:null}),signInWithOtp:async()=>({data:{},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),resetPasswordForEmail:async()=>({data:{},error:null})},
    functions:{invoke(name,o){ return call('fn',{name,body:(o&&o.body)||{}}); }},
    storage:{from(bucket){ return {upload:(path,blob)=>call('storage',{op:'put',bucket,path,size:blob&&blob.size||0}),createSignedUrl:(path)=>call('storage',{op:'url',bucket,path}),getPublicUrl:(path)=>({data:{publicUrl:'https://fake.local/storage/v1/object/public/'+bucket+'/'+path}}),remove:(paths)=>call('storage',{op:'del',bucket,paths})}; }},
    from(t){ return new Q(t); },
    rpc(fn,args){ return call('rpc',{fn,args:args||{}}); },
    channel(){ const subs=[]; const ch={on(ev,opts,cb){ subs.push({opts,cb}); return ch; },
      subscribe(){ const seen={}; ch._iv=setInterval(async()=>{ for(const s of subs){ const id=(s.opts.filter||'').replace('id=eq.',''); const r=await call('poll',{table:s.opts.table,id,tenant:(typeof TENANT!=='undefined'&&TENANT)||null});
        if(r&&r.data){ const rev=r.data._rev; if(seen[id]!==rev){ seen[id]=rev; s.cb({new:{data:r.data,tenant:r.tenant}}); } } } },250); return ch; },
      unsubscribe(){ clearInterval(ch._iv); } }; return ch; },
    removeChannel(c){ c&&c.unsubscribe&&c.unsubscribe(); } }; } };
})();
