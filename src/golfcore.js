/* =====================================================================
   Golf core — shared by the hub and the public scoring page.
   Walnut Creek CC course data transcribed from the Oak and Pecan scorecards
   (every nine and total checked against the printed card).
   ===================================================================== */
const WCCC_COURSES=[
  {id:'oak',name:'Oak Course',
   par:{M:[5,4,5,3,4,3,4,4,4, 4,3,5,4,3,4,4,4,4], W:[5,4,5,3,4,3,4,4,5, 4,3,5,4,3,4,4,4,4]},
   hcp:{M:[17,1,9,13,11,15,5,7,3, 6,18,16,12,14,8,2,10,4], W:[17,3,9,15,1,11,7,5,13, 6,14,16,4,18,12,2,8,10]},
   tees:[{name:'Gold',rating:{M:{cr:73.8,slope:138},W:{cr:80.6,slope:152}},yards:[525,379,523,174,462,142,398,428,439, 375,138,546,339,180,411,433,408,453]},
         {name:'Blue',rating:{M:{cr:71.5,slope:131},W:{cr:78.0,slope:144}},yards:[468,369,506,155,431,133,373,369,406, 363,138,464,327,168,391,394,374,444]},
         {name:'Blue/White',rating:{M:{cr:70.3,slope:129},W:{cr:76.3,slope:142}},yards:[468,369,506,155,402,133,373,369,371, 328,138,464,327,168,332,356,374,385]},
         {name:'White',rating:{M:{cr:68.3,slope:127},W:{cr:74.2,slope:138}},yards:[402,339,482,140,402,121,321,330,371, 328,124,440,315,153,332,356,347,385]},
         {name:'White/Red',rating:{M:{cr:67.2,slope:123},W:{cr:72.5,slope:131}},yards:null,total:[2737,2621]},
         {name:'Red',rating:{M:{cr:64.8,slope:113},W:{cr:69.7,slope:120}},yards:[347,297,381,109,327,104,267,294,371, 251,122,386,245,98,285,336,320,325]}]},
  {id:'pecan',name:'Pecan Course',
   par:{M:[5,4,4,3,4,4,4,3,4, 4,4,4,3,4,4,3,4,5], W:[5,4,4,3,4,4,4,3,4, 4,5,4,3,4,4,3,4,5]},
   hcp:{M:[17,15,1,9,5,13,7,11,3, 12,2,14,10,4,8,16,6,18], W:[9,7,1,17,5,13,11,15,3, 6,14,10,16,2,8,12,4,18]},
   tees:[{name:'Gold',rating:{M:{cr:73.1,slope:133},W:{cr:80.4,slope:146}},yards:[457,391,434,153,373,339,381,200,404, 432,446,366,213,445,450,191,412,531]},
         {name:'Blue',rating:{M:{cr:71.3,slope:132},W:{cr:78.2,slope:142}},yards:[448,367,415,141,352,318,375,169,388, 414,437,346,197,418,402,186,398,496]},
         {name:'Blue/White',rating:{M:{cr:70.3,slope:131},W:{cr:77.0,slope:141}},yards:[448,367,380,141,352,318,356,169,355, 394,428,346,182,365,391,186,374,496]},
         {name:'White',rating:{M:{cr:69.5,slope:127},W:{cr:75.6,slope:139}},yards:[433,344,380,122,310,292,356,146,355, 394,428,330,182,365,391,176,374,478]},
         {name:'White/Red',rating:{M:{cr:67.9,slope:120},W:{cr:72.9,slope:134}},yards:[433,344,353,122,310,292,304,146,355, 343,428,330,152,365,305,159,324,392]},
         {name:'Red',rating:{M:{cr:66.7,slope:115},W:{cr:71.7,slope:127}},yards:[410,324,353,107,288,259,304,124,328, 343,407,319,152,301,305,159,324,392]},
         {name:'Green',rating:{M:{cr:60.9,slope:103},W:{cr:63.2,slope:108}},yards:[316,220,219,80,208,176,184,85,221, 260,243,200,96,226,222,98,229,336]}]}
];
/* Hole centerlines (tee → green) for the two courses, from OpenStreetMap (© OpenStreetMap contributors, ODbL) — checked
   hole by hole against the scorecard yardages. GameCast draws the real course from these; nothing else reads them. */
const COURSE_GEO={"oak":{"1":[[32.588645,-97.119348],[32.586941,-97.117938],[32.585766,-97.115733]],"2":[[32.584693,-97.116486],[32.583534,-97.115818],[32.582635,-97.115808],[32.581952,-97.116647]],"3":[[32.579855,-97.11635],[32.580534,-97.114067],[32.580664,-97.111698]],"4":[[32.580516,-97.110517],[32.580931,-97.109004]],"5":[[32.58128,-97.108505],[32.581832,-97.106442],[32.581656,-97.104174]],"6":[[32.582122,-97.103725],[32.581381,-97.102688]],"7":[[32.580967,-97.103032],[32.581209,-97.105513],[32.580797,-97.106791]],"8":[[32.580303,-97.107391],[32.580247,-97.10328]],"9":[[32.57975,-97.103814],[32.577838,-97.103612],[32.576388,-97.102616]],"10":[[32.575563,-97.103938],[32.577796,-97.106364]],"11":[[32.578845,-97.107216],[32.579282,-97.106042]],"12":[[32.579672,-97.105703],[32.579906,-97.107719],[32.579806,-97.10947],[32.580236,-97.11083]],"13":[[32.581899,-97.111611],[32.582361,-97.109923],[32.583086,-97.109349],[32.583506,-97.109533]],"14":[[32.58327,-97.110235],[32.582355,-97.111424]],"15":[[32.582137,-97.113137],[32.584108,-97.112858],[32.585113,-97.114073]],"16":[[32.585857,-97.114046],[32.584681,-97.112179],[32.58487,-97.11029]],"17":[[32.586236,-97.111016],[32.586733,-97.112142],[32.588177,-97.113791]],"18":[[32.587858,-97.114155],[32.588039,-97.116554],[32.588871,-97.118277]]},"pecan":{"1":[[32.589558,-97.121692],[32.590911,-97.121538],[32.592092,-97.120376],[32.592669,-97.119377]],"2":[[32.59298,-97.119705],[32.594814,-97.119763],[32.596155,-97.120128]],"3":[[32.595946,-97.121588],[32.593891,-97.121462],[32.592954,-97.12273]],"4":[[32.59295,-97.123061],[32.59254,-97.123027],[32.591769,-97.122615]],"5":[[32.591155,-97.122039],[32.590399,-97.124107],[32.590402,-97.12545]],"6":[[32.590194,-97.125863],[32.588839,-97.123007]],"7":[[32.588526,-97.123138],[32.588175,-97.12538],[32.587468,-97.126396]],"8":[[32.587212,-97.12678],[32.585618,-97.127194]],"9":[[32.585788,-97.126348],[32.587589,-97.123179]],"10":[[32.587577,-97.121485],[32.585772,-97.120436],[32.584283,-97.120309]],"11":[[32.583817,-97.12082],[32.581765,-97.11998],[32.580434,-97.120068]],"12":[[32.581738,-97.119421],[32.579811,-97.119064],[32.578966,-97.118716]],"13":[[32.579332,-97.119383],[32.580148,-97.121086]],"14":[[32.5803,-97.12165],[32.576859,-97.120643]],"15":[[32.576569,-97.120833],[32.577672,-97.122788],[32.579244,-97.123329]],"16":[[32.57945,-97.124134],[32.579925,-97.125746]],"17":[[32.580163,-97.125174],[32.581932,-97.126236],[32.583228,-97.125914]],"18":[[32.58364,-97.125806],[32.585703,-97.124781],[32.58688,-97.122691]]}};
const RATINGS_VERSION=2; // ratings from the club's printed rating card
const G_SUM=a=>a.reduce((x,y)=>x+(+y||0),0);
/* holes in playing order for a group (shotgun starts wrap around) */
function playOrder(start){ const s=Math.min(18,Math.max(1,+start||1)); return Array.from({length:18},(_,i)=>((s-1+i)%18)+1); }
function toParTxt(v){ return v===0?'E':(v>0?'+'+v:'−'+Math.abs(v)); }
/* stroke-play leaderboard. pub = public event, scores = {playerId:{hole:strokes}} */
/* individual leaderboard: strokes (stroke play), points (Stableford / modified / quota) or holes up (par-bogey) */
function leaderboard(pub,scores,opt){ opt=opt||{};
  const rows=[], fmt=playerFormatOf(pub), unit=unitOf(pub);
  for(const g of pub.groups||[]){ const c=pub.courses[g.course]; if(!c) continue;
    for(const p of g.players||[]){ const par=c.par[p.set||'M']||c.par.M, sc=scores[p.id]||{};
      const hc=c.hcp[p.set||'M']||c.hcp.M, ph=typeof p.ph==='number'?p.ph:null;
      let n=0,gross=0,parPlayed=0,out=0,inn=0,got=0,pts=0,holesUp=0;
      for(let h=1;h<=18;h++){ let s=+sc[h]; if(!s) continue; const k=ph!=null?strokesAt(pub,c,p.set,h,ph):0; if(pub.cap==='nddb') s=Math.min(s,par[h-1]+2+Math.max(0,k));   // maximum score: net double bogey
        n++; gross+=s; parPlayed+=par[h-1]; if(h<=9) out+=s; else inn+=s; got+=k;
        const v=holeValue(pub,fmt,s,s-k,par[h-1]); pts+=v.pts; holesUp+=v.up; }
      let ptsRaw=pts, quota=null, need=null;
      if(fmt==='quota'){ quota=(+pub.quotaBase||36)-(ph||0); need=n?Math.round(quota*n/18*100)/100:0;   // where the player should be after n holes: the quota pro-rated; whole at 18
        pts=n?Math.round((ptsRaw-need)*100)/100:0; if(n===18) pts=Math.round(pts); }
      rows.push({id:p.id,name:p.name,group:g.label||'',groupId:g.id,course:g.course,courseName:c.name,tee:p.tee,n,gross,toPar:gross-parPlayed,out,inn,thru:n===18?'F':String(n),par,ph,flight:p.flight||'',net:ph==null?null:gross-got,netToPar:ph==null?null:gross-got-parPlayed,pts,ptsRaw,quota,need,holesUp,unit});
    } }
  return rankRows(rows,unit,opt);
}
/* a points row's value: quota = how far above or below the quota you should have by now (signed, a half shows as .5),
   the other point games = the points themselves. ptsLine = the small print under it for quota rows. */
function ptsTxt(r){ if(!r.n) return '—'; if(r.quota==null) return String(r.pts); const v=r.pts; const a=Math.abs(v), s=Number.isInteger(a)?String(a):a.toFixed(1).replace(/\.0$/,''); return v>0?'+'+s:v<0?'−'+s:'E'; }
function ptsLine(r){ if(r.quota==null||!r.n) return ''; return `${r.ptsRaw} pts · ${r.n===18?'quota '+r.quota:`${Number.isInteger(r.need)?r.need:r.need.toFixed(1)} needed thru ${r.n} of ${r.quota}`}`; }
/* one hole for one player in an individual format → {pts, up} (points formats; par-bogey holes) */
function holeValue(pub,fmt,gross,net,par){
  if(fmt==='teamstable') fmt='stableford';   // a player's own points inside a team Stableford
  const useNet=pub.scoring!=='gross'||fmt==='stableford'||fmt==='modstable'||fmt==='parbogey'; const d=(fmt==='quota'?gross:(useNet?net:gross))-par;
  if(fmt==='stableford'||fmt==='modstable'||fmt==='quota') return {pts:holePoints(fmt,d,pub.points),up:0};
  if(fmt==='parbogey') return {pts:0,up:d<0?1:d>0?-1:0};
  return {pts:0,up:0};
}
function rankRows(rows,unit,opt){
  const byNet=opt.sort==='net';
  const key=unit==='points'?r=>-r.pts:unit==='holes'?r=>-r.holesUp:r=>byNet?(r.netToPar==null?9999:r.netToPar):r.toPar;
  const pool=opt.flight?rows.filter(r=>r.flight===opt.flight):rows;
  const played=pool.filter(r=>r.n>0).sort((a,b)=>key(a)-key(b)||b.n-a.n||a.gross-b.gross||a.name.localeCompare(b.name));
  const idle=pool.filter(r=>!r.n).sort((a,b)=>a.name.localeCompare(b.name));
  let pos=0,prev=null; played.forEach((r,i)=>{ const k=key(r); if(prev===null||k!==prev){ pos=i+1; prev=k; } r.pos=pos; });
  played.forEach(r=>{ r.posTxt=(played.filter(x=>x.pos===r.pos).length>1?'T':'')+r.pos; }); idle.forEach(r=>{ r.posTxt='—'; });
  return played.concat(idle);
}

/* ---------- handicaps (World Handicap System) ----------
   Course Handicap = Index × Slope ÷ 113 + (Course Rating − Par), rounded (.5 up).
   Playing Handicap = Course Handicap × allowance %, rounded. */
function parseIndex(v){ if(v==null) return null; const s=String(v).trim(); if(!s) return null; const plus=/^\+/.test(s); const n=parseFloat(s.replace('+','')); if(!isFinite(n)) return null; return plus?-Math.abs(n):n; }
const idxTxt=n=>n==null?'—':(n<0?'+'+Math.abs(n).toFixed(1):n.toFixed(1));
const whsRound=x=>Math.sign(x)*Math.floor(Math.abs(x)+0.5);
function teeRating(course,teeName,set){ const t=(course.tees||[]).find(x=>x.name===teeName); const r=t&&t.rating&&t.rating[set||'M']; return r&&+r.cr&&+r.slope?{cr:+r.cr,slope:+r.slope}:null; }
function courseHcp(index,course,teeName,set){ if(index==null) return null; const r=teeRating(course,teeName,set); if(!r) return null;
  const par=G_SUM(course.par[set||'M']||course.par.M); return whsRound(index*r.slope/113+(r.cr-par)); }
/* strokes a player gets on one hole from a playing handicap (plus handicaps give strokes back, from hcp 18 up) */
function strokesOn(ph,holeHcp,n){ n=n||18; if(!ph||holeHcp>n) return 0; if(ph>0) return Math.floor(ph/n)+(holeHcp<=ph%n?1:0); const g=-ph; return -(Math.floor(g/n)+(holeHcp>n-(g%n)?1:0)); }
/* No pops on par 3s (pub.noPar3): the stroke index stays as printed on the card, but a par 3 never gives or takes a
   stroke — a stroke that falls on a par 3 is simply lost (the owner: that is the proper way). strokesAt is what every
   net figure goes through. */
function strokesAt(pub,c,set,h,ph){ if(ph==null||!ph||!c) return 0; set=set||'M';
  if(pub&&pub.noPar3&&(c.par[set]||c.par.M)[h-1]===3) return 0;
  return strokesOn(ph,(c.hcp[set]||c.hcp.M)[h-1]); }


/* ---------- skins ----------
   skinsResult(pub, scores, rules, playerIds) → {wins:[{hole,pid,name,score,net,count,status:'won'|'void'|'pending',checkHole}],
   per:{pid:count}, total, carried, lost, incomplete}
   rules: net (play net skins), grossBeatsNet (a net tie goes to the one player who made that score without a stroke),
   carry (ties carry to the next hole), validate: 'none' | 'gross' (par or better on the next hole) | 'net' (net par or
   better). A hole counts once everyone in the game has scored it. A void skin goes back into the carry (or is lost
   when ties don't carry); a skin on a player's last hole needs no validation; one that can't be checked yet is pending. */
/* what a skin winner must make on the next hole: [strokes over par allowed, judged on net score?]. 'gross'/'net' are the
   older names for par / net par. */
const SKIN_VALID={par:[0,false],gross:[0,false],netpar:[0,true],net:[0,true],bogey:[1,false],netbogey:[1,true]};
const SKIN_VALID_LABEL={none:'None — a skin stands on its own',par:'Par or better on the next hole',netpar:'Net par or better on the next hole',bogey:'Bogey or better on the next hole',netbogey:'Net bogey or better on the next hole'};
/* a uniformly random integer in [0,n) from the browser's cryptographic generator (rejection sampling, no modulo bias) */
function secureInt(n){ if(n<=1) return 0; const buf=new Uint32Array(1), lim=Math.floor(4294967296/n)*n; let x; do{ crypto.getRandomValues(buf); x=buf[0]; }while(x>=lim); return x%n; }
/* one line under a skins board: what the next undecided hole is waiting on */
function skinsWaitTxt(r){ const bits=[]; if(r.waitingOn) bits.push(`hole ${r.waitingOn.hole} waits on ${r.waitingOn.names.length<=3?r.waitingOn.names.join(', '):r.waitingOn.names.length+' players'}`); if(r.notStarted&&r.notStarted.length) bits.push(`${r.notStarted.length<=4?r.notStarted.join(', '):r.notStarted.length+' players'} not started`); return bits.join(' · '); }
function skinsResult(pub,scores,rules,playerIds){
  rules=rules||{}; const inG=playerIds?new Set(playerIds):null, pl=[];
  for(const g of pub.groups||[]){ const c=pub.courses[g.course]; if(!c) continue; const order=playOrder(g.startHole);
    for(const p of g.players||[]) if(!inG||inG.has(p.id)) pl.push({p,c,next:h=>{ const i=order.indexOf(h); return i<0||i===17?null:order[i+1]; }}); }
  const at=(x,h)=>{ const s=+((scores[x.p.id]||{})[h]); if(!s) return null; const set=x.p.set||'M', hc=(x.c.hcp[set]||x.c.hcp.M)[h-1], par=(x.c.par[set]||x.c.par.M)[h-1];
    const k=rules.net&&typeof x.p.ph==='number'?strokesAt(pub,x.c,set,h,x.p.ph):0; return {s,net:s-k,par,k}; };
  // a player with no scores at all has not started (a no-show, or a late group): they do not hold a hole up, and they
  // join the reckoning the moment their first score lands. A hole counts once every player who HAS started has it.
  const started=pl.filter(x=>Object.values(scores[x.p.id]||{}).some(v=>+v>0)), notStarted=pl.filter(x=>!started.includes(x)).map(x=>x.p.name);
  const wins=[], per={}; let carried=0, lost=0, incomplete=0, waitingOn=null;
  for(let h=1;h<=18;h++){
    const rows=started.map(x=>({x,r:at(x,h)})); if(!rows.length){ incomplete++; continue; }
    const missing=rows.filter(r=>!r.r), have=rows.filter(r=>r.r);
    if(!have.length){ incomplete++; if(!waitingOn) waitingOn={hole:h,names:missing.map(r=>r.x.p.name)}; continue; }
    // skins to date: in pot mode a hole is reckoned from the cards in so far — the outright low LEADS until everyone who
    // has started has played it, then it is won. (Per-hole carries wait for the hole to be complete.)
    const open=missing.length; if(open){ if(!waitingOn) waitingOn={hole:h,names:missing.map(r=>r.x.p.name)}; if(rules.carry){ incomplete++; continue; } }
    const key=r=>rules.net?r.r.net:r.r.s, low=Math.min(...have.map(key)); let lows=have.filter(r=>key(r)===low);
    if(lows.length>1&&rules.net&&rules.grossBeatsNet){ const g=lows.filter(r=>r.r.k===0); if(g.length===1) lows=g; }
    if(lows.length!==1){ if(rules.carry) carried++; continue; }
    const {x,r}=lows[0], w={hole:h,pid:x.p.id,name:x.p.name,score:r.s,net:r.net,count:1+(rules.carry?carried:0),status:open?'lead':'won',open,checkHole:null}; carried=0;
    if(rules.validate&&rules.validate!=='none'){ const nh=x.next(h);
      if(nh!=null){ w.checkHole=nh; const r2=at(x,nh);
        if(!r2) w.status='pending';
        else { const [over,useNet]=SKIN_VALID[rules.validate]||[0,false]; if(!((useNet?r2.net:r2.s)<=r2.par+over)){ w.status='void'; if(rules.carry) carried+=w.count; else lost+=w.count; } } } }
    if(w.status==='pending'&&open) w.status='lead';   // still leading, and its validation hole is not in yet either
    wins.push(w); if(w.status==='won') per[w.pid]=(per[w.pid]||0)+w.count;
  }
  return {wins,per,total:wins.filter(w=>w.status==='won').reduce((a,w)=>a+w.count,0),carried,lost,incomplete,pending:wins.filter(w=>w.status==='pending').length,leading:wins.filter(w=>w.status==='lead').length,players:pl.length,started:started.length,notStarted,waitingOn};
}

/* ---------- skins between the round's own units — a tournament round's secondary competition ----------
   The units are the round's: teams in a team format, players otherwise. A hole's figure is the unit's own score on it by
   the round's format (the scramble ball, the counting balls of a shamble or best ball), net or gross; the outright low
   takes the skin, a tied hole is nobody's (no carry-over), and one pot is split evenly over the skins won. A hole is
   reckoned from the cards in so far: the low LEADS until every unit that has started has played it, then it is won. */
const unitLabel=k=>{ const m=/^[TD](\d+)$/.exec(String(k||'')); return m?'Team '+m[1]:''; };
function unitSkins(pub,scores,rules){ rules=rules||{}; const P=Object.assign({},pub,{scoring:rules.net?'net':'gross'}), ts=eventTeams(P);
  const at=(t,h)=>{ const r=teamHole(P,t.c,t,h,scores); if(!r) return null; const F=FORMATS[r.fmt]||FORMATS.stroke;
    if(F.entry!=='team'){ const par1=(t.c.par[t.captain.set||'M']||t.c.par.M)[h-1], need=Math.min(t.members.length,countOn(P,r.fmt,h,t.members.length,par1)); if(r.bys.length<need) return null; }   // not every counting ball is in yet
    return {gross:r.gross,net:r.net==null?r.gross:r.net,v:rules.net&&r.net!=null?r.net:r.gross}; };
  const started=ts.filter(t=>t.members.some(p=>Object.values(scores[p.id]||{}).some(v=>+v>0))), nameOf=t=>t.members.map(p=>p.name).join(' / ');
  const notStarted=ts.filter(t=>!started.includes(t)).map(t=>unitLabel(t.key)||nameOf(t));
  const wins=[], ties=[], per={}; let incomplete=0, waitingOn=null;
  for(let h=1;h<=18;h++){ const rows=started.map(t=>({t,r:at(t,h)})), have=rows.filter(x=>x.r), missing=rows.filter(x=>!x.r);
    if(!have.length){ incomplete++; continue; }   // nobody has played it yet (a shotgun gets to the holes in every order): nothing is waiting
    const open=missing.length; if(open&&!waitingOn) waitingOn={hole:h,names:missing.map(x=>unitLabel(x.t.key)||nameOf(x.t))};
    const low=Math.min(...have.map(x=>x.r.v)), lows=have.filter(x=>x.r.v===low);
    if(lows.length!==1){ ties.push({hole:h,n:lows.length,v:low,open}); continue; }
    const {t,r}=lows[0]; wins.push({hole:h,pid:t.key,label:unitLabel(t.key),name:nameOf(t),members:t.members.map(p=>p.id),groupId:(t.groups[0]||{}).id||'',score:r.gross,net:r.net,count:1,status:open?'lead':'won',open});
    if(!open) per[t.key]=(per[t.key]||0)+1; }
  return {wins,ties,per,total:wins.filter(w=>w.status==='won').length,leading:wins.filter(w=>w.status==='lead').length,incomplete,units:ts.length,started:started.length,notStarted,waitingOn}; }
/* one pot over the skins won, to the cent: every skin the same share, the odd cents to the earliest holes */
function skinsPurse(pot,wins){ const won=(wins||[]).filter(w=>w.status==='won'), c=Math.round((+pot||0)*100), out={}; if(!won.length||c<=0) return {each:0,by:out,units:{}};
  const base=Math.floor(c/won.length); let rem=c-base*won.length; const units={};
  won.slice().sort((a,b)=>a.hole-b.hole).forEach(w=>{ const v=(base+(rem>0?1:0))/100; if(rem>0) rem--; out[w.hole]=v; units[w.pid]=Math.round(((units[w.pid]||0)+v)*100)/100; });
  return {each:base/100,by:out,units}; }

/* ---------- WCCC-style scorecard ----------
   Styled after the club's printed card: course header, tee rows in their colors, par and
   handicap rows, then players. Gross in every cell; where a player gets a stroke the net
   score sits small in the corner. Totals end with HCP and NET like the printed card.
   Best ball adds a team row per team (the counting score each hole, on the event's basis),
   and the ball that counted is underlined in gold. */
const WC_CSS=`
.wc{--wc-navy:#1F3552;--wc-red:#A2343A;--wc-gold:#C7B350;--wc-teeRed:#B9434A;--wc-green:#444C48;--wc-line:#C9C2B2;
  background:#fff;border:1px solid var(--wc-line);border-radius:12px;overflow:hidden;font-family:'Public Sans',system-ui,sans-serif;color:#14222B}
.wc-top{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;padding:14px 18px 10px;border-bottom:2px solid var(--wc-accent,var(--wc-navy))}
.wc-top .nm{font-family:'Cormorant Garamond',Georgia,serif;font-style:italic;font-weight:700;font-size:30px;line-height:1;color:var(--wc-accent,var(--wc-navy))}
.wc-top small{display:block;font-size:11.5px;color:#56626A;margin-top:4px}
.wc-top .ev{text-align:right;font-size:12.5px;color:#56626A} .wc-top .ev b{display:block;color:#14222B;font-size:14px}
.wc-final{display:inline-block;margin-top:4px;padding:2px 8px;border:1.5px solid #1F6B4A;color:#1F6B4A;border-radius:4px;font-weight:800;font-size:11px;letter-spacing:.08em;transform:rotate(-3deg)}
.wc-wrap{overflow-x:auto}
.wc table{border-collapse:collapse;width:100%;font-variant-numeric:lining-nums tabular-nums;font-size:13px}
.wc th,.wc td{border:1px solid var(--wc-line);text-align:center;padding:0;height:34px;min-width:30px}
.wc th:first-child,.wc td:first-child{text-align:left;padding:0 10px;min-width:128px;white-space:nowrap;position:sticky;left:0;background:inherit;z-index:1}
.wc .wc-h th,.wc .wc-h td{background:var(--wc-accent,var(--wc-navy));color:#fff;font-weight:700}
.wc .wc-tot{font-weight:700;background:#F4F0E6}
.wc .wc-h .wc-tot{background:rgba(0,0,0,.25)}
.wc tr.t-gold td,.wc tr.t-gold th{background:var(--wc-gold);color:#2B2410}
.wc tr.t-blue td,.wc tr.t-blue th,.wc tr.t-blue-white td,.wc tr.t-blue-white th{background:var(--wc-navy);color:#fff}
.wc tr.t-white td,.wc tr.t-white th,.wc tr.t-white-red td,.wc tr.t-white-red th{background:#fff}
.wc tr.t-red td,.wc tr.t-red th{background:var(--wc-teeRed);color:#fff}
.wc tr.t-green td,.wc tr.t-green th{background:var(--wc-green);color:#fff}
.wc tr.t-blue-white th::after{content:'';} 
.wc tr.wc-par td,.wc tr.wc-par th{background:var(--wc-navy);color:#fff;font-weight:700}
.wc tr.wc-hc td,.wc tr.wc-hc th{font-size:11.5px;color:#56626A;background:#FBFAF5}
.wc tr.wc-p th{font-weight:700;background:#fff}
.wc tr.wc-p th small{display:block;font-weight:500;font-size:11px;color:#56626A;margin-top:1px}
.wc tr.wc-p td{background:#fff;position:relative;font-size:15px;font-weight:600}
.wc tr.wc-me th,.wc tr.wc-me td{background:#FBF4E0}
.wc .wc-s{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;line-height:1}
.wc .wc-s.b{border:1.5px solid #14222B;border-radius:50%}
.wc .wc-s.e{border:1.5px solid #14222B;border-radius:50%;box-shadow:0 0 0 2px #fff,0 0 0 3.5px #14222B}
.wc .wc-s.o{border:1.5px solid #14222B}
.wc .wc-s.d{border:1.5px solid #14222B;box-shadow:0 0 0 2px #fff,0 0 0 3.5px #14222B}
.wc .wc-n{position:absolute;right:2px;bottom:1px;font-size:10px;font-weight:800;color:#8C6A1F}
.wc .wc-dot{position:absolute;left:3px;top:3px;width:5px;height:5px;border-radius:50%;background:#8C6A1F}
.wc .wc-dot+.wc-dot{left:10px}
.wc td.wc-c::after{content:'';position:absolute;left:5px;right:5px;bottom:2px;height:3px;border-radius:2px;background:#C7A13A}
.wc tr.wc-t th,.wc tr.wc-t td{background:#EEF1F2;font-weight:800;position:relative}
.wc tr.wc-t th small{display:block;font-weight:600;font-size:11px;color:#56626A}
.wc .wc-net{color:#1F6B4A}
.wc-key{display:flex;gap:14px;flex-wrap:wrap;padding:10px 18px 14px;font-size:11.5px;color:#56626A;align-items:center;border-top:1px solid var(--wc-line)}
.wc-key .wc-s{width:18px;height:18px;font-size:11px;margin-right:4px;vertical-align:middle}
.wc-key i{display:inline-block;width:16px;height:3px;background:#C7A13A;border-radius:2px;margin-right:4px;vertical-align:middle}
.wc-key em{font-style:normal;font-weight:800;color:#8C6A1F;margin-right:3px}
.wc .wc-n{right:1px;bottom:0}
@media (max-width:560px){ .wc th,.wc td{min-width:24px;height:32px;font-size:12px} .wc th:first-child,.wc td:first-child{min-width:0;max-width:92px;padding:0 5px;overflow:hidden;text-overflow:ellipsis} .wc th:first-child small{font-size:10px}
  .wc tr.wc-p td{font-size:13.5px} .wc .wc-s{width:21px;height:21px} .wc-top .nm{font-size:24px} .wc-top{flex-wrap:wrap} .wc-top .ev{text-align:left} }
.wc tr.wc-fmt td,.wc tr.wc-fmt th{background:#F6ECCF;color:#6B4F12;font-weight:800;font-size:11.5px;height:24px;letter-spacing:.02em}
.wc tr.wc-p td.wc-x,.wc td.wc-x{background:repeating-linear-gradient(135deg,#F1EEE6 0 6px,#E7E2D6 6px 7px)}
.wc-key .wc-xk{display:inline-block;width:16px;height:12px;margin-right:4px;vertical-align:middle;background:repeating-linear-gradient(135deg,#F1EEE6 0 4px,#E7E2D6 4px 5px);border:1px solid #C9C2B2}
.wc tr.wc-tb th,.wc tr.wc-tb td{background:#FBFAF5;height:26px;font-size:11.5px;color:#56626A}
.wc .wc-tee{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 3px;border-radius:5px;font-size:10.5px;font-weight:800;line-height:1;border:1px solid rgba(20,34,43,.35);box-sizing:border-box}
.wc-key .wc-tee{margin:0 3px 0 6px;vertical-align:middle}
.wc-sign{display:flex;justify-content:space-between;padding:8px 18px 12px;font-size:12px;color:#56626A;border-top:1px solid var(--wc-line)}
`;
function ensureCardCSS(){ if(typeof document==='undefined'||document.getElementById('wc-css')) return; const s=document.createElement('style'); s.id='wc-css'; s.textContent=WC_CSS; document.head.appendChild(s); }
function scorecardHTML(pub,g,scores,opt){
  opt=opt||{}; ensureCardCSS();
  const c=pub.courses[g.course]; if(!c) return '';
  const E=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const accent=g.course==='pecan'?'#A2343A':'#1F3552';
  const halves=opt.split?[[1,9],[10,18]]:[[1,18]];
  const ps=g.players, TEAM=isTeamEvent(pub), basisNet=(pub.scoring==='net'), split=pub.format==='split';
  const par=p=>c.par[p.set||'M']||c.par.M, hc=p=>c.hcp[p.set||'M']||c.hcp.M;
  const sc=p=>scores[p.id]||{};
  const oneBallH=h=>(FORMATS[holeFormat(pub,h)]||{}).entry==='team', ptsMode=unitOf(pub)==='points', unit=unitOf(pub);
  const LB=!TEAM&&unit!=='strokes'&&unit!=='match'?leaderboard(pub,scores,{}):[];
  const phFor=(p,h)=>{ const f=holeFormat(pub,h); if(oneBallH(h)) return null; return segPH(pub,p,f); };
  const k=(p,h)=>{ const ph=phFor(p,h); return typeof ph==='number'?strokesAt(pub,c,p.set,h,ph):0; };
  const teesUsed=[...new Set(ps.map(p=>p.tee))].filter(t=>c.tees&&t in c.tees);
  const anyW=ps.some(p=>p.set==='W');
  const teams=TEAM?groupTeams(g):[];
  const TRACK=teeTrackOn(pub), MIX=pub.teeMix, PICKS=opt.teePicks||pub.teePicks||{};
  const TH={}, counted=new Set();
  teams.forEach(t=>{ TH[t.key]={}; for(let h=1;h<=18;h++){ const r=teamHole(pub,c,t,h,scores); if(r){ TH[t.key][h]=r; if(r.by) counted.add(r.by+'|'+h); } } });
  const short=n=>{ const w=String(n).trim().split(/\s+/); return opt.split&&w.length>1?w[0][0]+'. '+w.slice(1).join(' '):n; };
  const shape=(s,pr)=>{ const d=s-pr; return d<=-2?'e':d===-1?'b':d===1?'o':d>=2?'d':''; };
  const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
  const sumH=(fn,a,b)=>{ let t=0,n=0; for(let h=a;h<=b;h++){ const v=fn(h); if(v!=null){ t+=v; n++; } } return n?t:''; };
  const phTxt=v=>typeof v==='number'?(v<0?'+'+(-v):v):'';
  const plFmt=eventFormats(pub).find(f=>(FORMATS[f]||{}).entry==='player');
  const tables=halves.map(([a,b])=>{
    const nines=a===1&&b===18?[[1,9,'Out'],[10,18,'In']]:[[a,b,a===1?'Out':'In']];
    const endCols=(a===1&&b===18)||b===18;
    const fmtRow=split?`<tr class="wc-fmt"><th>Format</th>${nines.map(([x,y])=>`<td colspan="${y-x+2}">${E(FORMAT_LABEL[holeFormat(pub,x)])}${oneBallH(x)?' · team score':''}</td>`).join('')}${endCols?'<td colspan="3"></td>':''}</tr>`:'';
    const lastCol=ptsMode?'Pts':unit==='holes'?'+/−':'Net';
    const head=`<tr class="wc-h"><th>Hole</th>${nines.map(([x,y,l])=>range(x,y).map(h=>`<th>${h}</th>`).join('')+`<th class="wc-tot">${l}</th>`).join('')}${endCols?`<th class="wc-tot">Tot</th><th class="wc-tot">Hcp</th><th class="wc-tot">${lastCol}</th>`:''}</tr>`;
    const lineRow=(cls,label,valFn,totFn)=>`<tr class="${cls}"><th>${label}</th>${nines.map(([x,y])=>range(x,y).map(h=>`<td>${valFn(h)??''}</td>`).join('')+`<td class="wc-tot">${totFn?totFn(x,y):''}</td>`).join('')}${endCols?`<td class="wc-tot">${totFn?totFn(1,18):''}</td><td class="wc-tot"></td><td class="wc-tot"></td>`:''}</tr>`;
    const tees=teesUsed.map(t=>{ const y=c.tees[t]; return lineRow('t-'+t.toLowerCase().replace('/','-'),E(t),h=>y?y[h-1]:'·',(x,z)=>y?sumH(h=>y[h-1],x,z):''); }).join('');
    const hcpM=lineRow('wc-hc','Men’s Handicap',h=>c.hcp.M[h-1]);
    const parRow=lineRow('wc-par','Par',h=>(anyW&&c.par.W[h-1]!==c.par.M[h-1])?c.par.M[h-1]+'/'+c.par.W[h-1]:c.par.M[h-1],(x,z)=>sumH(h=>c.par.M[h-1],x,z));
    const hcpW=anyW?lineRow('wc-hc','Women’s Handicap',h=>c.hcp.W[h-1]):'';
    const pRow=p=>{ const S=sc(p), own=h=>!oneBallH(h)&&S[h]?+S[h]:null;
      const gT=(x,z)=>sumH(own,x,z), nT=(x,z)=>sumH(h=>own(h)!=null?own(h)-k(p,h):null,x,z);
      const me=LB.find(r=>r.id===p.id), lastVal=ptsMode?(me&&me.n?me.pts:''):unit==='holes'?(me&&me.n?(me.holesUp>0?'+':'')+me.holesUp:''):null;
      const cells=nines.map(([x,y])=>range(x,y).map(h=>{ if(oneBallH(h)) return '<td class="wc-x"></td>';
        const s=+S[h], kk=k(p,h);
        if(!s) return `<td>${kk>0?'<span class="wc-dot"></span>'.repeat(Math.min(kk,2)):''}</td>`;
        return `<td class="${TEAM&&counted.has(p.id+'|'+h)?'wc-c':''}"><span class="wc-s ${shape(s,par(p)[h-1])}">${s}</span>${kk?`<span class="wc-n" title="Net ${s-kk}">${s-kk}</span>`:''}</td>`; }).join('')+`<td class="wc-tot">${gT(x,y)}</td>`).join('');
      const ph=plFmt?segPH(pub,p,plFmt):null; const allOwn=range(1,18).every(h=>oneBallH(h)||S[h]);
      return `<tr class="wc-p${opt.highlight&&(opt.highlight===p.id||opt.highlight===p.team)?' wc-me':''}"><th title="${E(p.name)}">${E(short(p.name))}<small>${E(p.tee)}${p.flight?' · Flight '+E(p.flight):''}${typeof ph==='number'?' · plays '+phTxt(ph):''}</small></th>${cells}${endCols?`<td class="wc-tot">${gT(1,18)}</td><td class="wc-tot">${phTxt(ph)}</td><td class="wc-tot wc-net">${lastVal!=null?lastVal:(allOwn&&typeof ph==='number'?nT(1,18):'')}</td>`:''}</tr>`; };
    const tRow=t=>{ const T=TH[t.key]; const main=h=>T[h]?(ptsMode?T[h].pts:(basisNet&&T[h].net!=null?T[h].net:T[h].gross)):null, other=h=>T[h]&&!ptsMode?(basisNet?T[h].gross:T[h].net):null;
      const cells=nines.map(([x,y])=>range(x,y).map(h=>{ const v=main(h); const scr=oneBallH(h);
        if(v==null){ const tph=scr?teamPH(pub,holeFormat(pub,h),t.members):null, kk=tph==null?0:strokesAt(pub,c,t.captain.set,h,tph); return `<td>${kk>0?'<span class="wc-dot"></span>'.repeat(Math.min(kk,2)):''}</td>`; }
        const o=other(h); return `<td><span class="wc-s ${ptsMode?'':shape(v,T[h].par)}">${v}</span>${o!=null&&o!==v?`<span class="wc-n" title="${basisNet?'Gross':'Net'} ${o}">${o}</span>`:''}</td>`; }).join('')+`<td class="wc-tot">${sumH(main,x,y)}</td>`).join('');
      const gross=sumH(h=>T[h]?T[h].gross:null,1,18), net=sumH(h=>T[h]&&T[h].net!=null?T[h].net:null,1,18), pts=sumH(h=>T[h]?T[h].pts:null,1,18);
      const oneFmt=eventFormats(pub).find(f=>(FORMATS[f]||{}).entry==='team'), tph=oneFmt?teamPH(pub,oneFmt,t.members):null;
      const lab=split?'Team':oneFmt?'Team score':ptsMode?'Team points':'Team';
      return `<tr class="wc-t"><th>${opt.split?'Team':lab}${basisNet&&!ptsMode?' net':''}<small>${E(t.members.map(p=>p.name.split(' ').slice(-1)[0]).join(' & '))}</small></th>${cells}${endCols?`<td class="wc-tot">${ptsMode?pts:(basisNet?net:gross)}</td><td class="wc-tot">${tph!=null?phTxt(tph):''}</td><td class="wc-tot wc-net">${ptsMode?'':net}</td>`:''}</tr>`; };
    const teeRow=(key,who)=>{ if(!TRACK) return ''; const mine=PICKS[key]||{};
      const cells=nines.map(([x,y])=>range(x,y).map(h=>{ const v=mine[h]; if(!v) return '<td></td>'; const c2=teeHue(v); return `<td title="${E(v)} tee"><span class="wc-tee" style="background:${c2[0]};color:${c2[1]}">${E(teeAbbr(MIX,v))}</span></td>`; }).join('')+`<td class="wc-tot">${range(x,y).filter(h=>mine[h]).length||''}</td>`).join('');
      return `<tr class="wc-tb"><th>Tee box${who?`<small>${E(who)}</small>`:''}</th>${cells}${endCols?`<td class="wc-tot">${range(1,18).filter(h=>mine[h]).length||''}</td><td class="wc-tot"></td><td class="wc-tot"></td>`:''}</tr>`; };
    const body=TEAM?teams.map(t=>t.members.map(pRow).join('')+tRow(t)+teeRow(t.key,'')).join(''):ps.map(p=>pRow(p)+teeRow(teamKey(p),'')).join('');
    return `<div class="wc-wrap"><table>${fmtRow}${head}${tees}${hcpM}${parRow}${body}${hcpW}</table></div>`;
  }).join(opt.split?'<div style="height:8px"></div>':'');
  const status=pub.status==='final'?'<span class="wc-final">FINAL</span>':'';
  const key=`<div class="wc-key"><span><span class="wc-s b">3</span>Birdie</span><span><span class="wc-s e">2</span>Eagle</span><span><span class="wc-s o">5</span>Bogey</span><span><span class="wc-s d">6</span>Double+</span><span><em>3</em>Net where a stroke is given</span>${TEAM&&eventFormats(pub).some(f=>(FORMATS[f]||{}).entry==='player')?`<span><i></i>Ball that counted</span>`:''}${eventFormats(pub).some(f=>(FORMATS[f]||{}).entry==='team')?'<span><b class="wc-xk"></b>Team plays one ball</span>':''}${TRACK?`<span>Tee box played: ${MIX.tees.map(t=>{ const c2=teeHue(t.name); return `<span class="wc-tee" style="background:${c2[0]};color:${c2[1]}">${E(teeAbbr(MIX,t.name))}</span>${E(t.name)} × ${t.n}`; }).join(' ')} ${MIX.per==='round'?'in the round':'a nine'}</span>`:''}</div>`;
  return `<div class="wc" style="--wc-accent:${accent}"><div class="wc-top"><div><div class="nm">${E(c.name)}</div><small>${E([c.club,[c.city,c.state].filter(Boolean).join(', ')].filter(Boolean).join(' · ')||'')}</small></div><div class="ev"><b>${E(pub.name)}</b>${E([pub.date?new Date(pub.date+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'',g.label,formatSummary(pub)].filter(Boolean).join(' · '))}<br>${status}</div></div>${tables}${key}<div class="wc-sign"><span>Scorer ________________</span><span>Attest ________________</span></div></div>`;
}

/* ---------- formats per nine + USGA handicap allowances ----------
   WHS Appendix C recommendations: individual stroke play 95%; four-ball stroke play 85%;
   2-player scramble 35% low / 15% high; 4-player scramble 25/20/15/10%. Shamble isn't in
   Appendix C — defaulted to 85% (it plays as four-ball after the drive); set it per event. */
/* ---------- formats ----------
   See docs/formats.md. An event has format (id below, or 'split' with front/back), teamSize (1–6), count (balls that
   count, for best ball / shamble / team Stableford), countPattern ('123' = 1 ball holes 1–6, 2 on 7–12, 3 on 13–18; 'irish' = 2 / 3 / 4 on 1–6 / 7–12 / 13–17 and every ball on 18),
   scoring ('gross' | 'net') and allow (allowance overrides by key, see allowKey). */
const FORMATS={
  stroke:{label:'Stroke play',team:false,unit:'strokes',entry:'player'},
  stableford:{label:'Stableford',team:false,unit:'points',entry:'player'},
  modstable:{label:'Modified Stableford',team:false,unit:'points',entry:'player'},
  quota:{label:'Quota',team:false,unit:'points',entry:'player'},
  parbogey:{label:'Par / Bogey',team:false,unit:'holes',entry:'player'},
  match:{label:'Match play',team:'match',unit:'match',entry:'player'},
  bestball:{label:'Best ball',team:true,unit:'strokes',entry:'player',count:true},
  aggregate:{label:'Aggregate',team:true,unit:'strokes',entry:'player'},
  scramble:{label:'Scramble',team:true,unit:'strokes',entry:'team'},
  shamble:{label:'Shamble',team:true,unit:'strokes',entry:'player',count:true},
  foursomes:{label:'Foursomes (alternate shot)',team:true,unit:'strokes',entry:'team',size:2},
  greensome:{label:'Greensome / Chapman',team:true,unit:'strokes',entry:'team',size:2},
  teamstable:{label:'Team Stableford',team:true,unit:'points',entry:'player',count:true},
  split:{label:'Front & back differ',team:true,unit:'strokes',entry:'player'}
};
const FORMAT_LABEL=Object.fromEntries(Object.entries(FORMATS).map(([k,v])=>[k,v.label]));
/* ---------- game catalog ----------
   Every game the hub can run, for tournaments, scoring events and small-group games. `engine` is what the entry
   sets on an event; `sizes` the team sizes it allows (null = individual); `side` = a side game that runs alongside
   the main game; `manual` = results are entered by hand. The club enables or disables entries for its organizations
   (CLUB.games.disabled); docs/formats.md explains the math. */
/* THE WALTZ (the owner, Dec 26, 2026: "the option for a 2-3-4 waltz, similar to the 1-2-3 waltz. So maybe the game type is waltz, and you have an
   option for a 1-2-3, a 2-3-4, a 4-3-2, or a 3-2-1"; then "add the options for 1-2 and 2-1"): ONE catalog game, `variants` = the balls that count by
   hole number, repeating from the first hole — every three holes for 1-2-3 / 2-3-4 / 3-2-1 / 4-3-2, every two for 1-2 / 2-1 (`seq`, any length).
   A variant is a countPattern ('123w' | '234w' | '321w' | '432w' | '12w' | '21w'); every ball counts on 9 and 18 when `all918` is on. The first
   variant is the one a game with no pattern stored plays — keep 1-2-3 first.
   A team smaller than the figure counts every ball it has. '321' is the reverse waltz from before the option (every ball on 9 and 18, always) —
   games and events stored with it score exactly as they did; the designer turns one into the 3-2-1 waltz when it is opened. */
const WALTZES=[{id:'123',label:'1-2-3',seq:[1,2,3],countPattern:'123w'},{id:'234',label:'2-3-4',seq:[2,3,4],countPattern:'234w'},{id:'321',label:'3-2-1',seq:[3,2,1],countPattern:'321w'},{id:'432',label:'4-3-2',seq:[4,3,2],countPattern:'432w'},{id:'12',label:'1-2',seq:[1,2],countPattern:'12w'},{id:'21',label:'2-1',seq:[2,1],countPattern:'21w'}];
const WALTZ_OLD={id:'321',label:'3-2-1',seq:[3,2,1],countPattern:'321',old:true};
const waltzOf=P=>WALTZES.find(w=>w.countPattern===P)||(P==='321'?WALTZ_OLD:null);
const WALTZ_WORD=['','one','two','three','four'];
/* a waltz in words: "the best two balls, then three, then four" */
const waltzSeqText=W=>W.seq.map((n,i)=>i===0?(n===1?'the best ball':'the best '+WALTZ_WORD[n]+' balls'):'then '+(W.seq[0]===1&&i===1?'the best ':'')+WALTZ_WORD[n]).join(', ');
function waltzText(P,all918,size){ const W=waltzOf(P); if(!W) return ''; const mx=Math.max(...W.seq), all=W.old||all918;
  return `Each hole counts ${waltzSeqText(W)}, repeating from the first hole${all?' — and every ball on 9 and 18':''}${size&&size<mx?` (a ${size}-player team counts all ${WALTZ_WORD[size]||size} where the waltz asks for more)`:''}.`; }
/* a catalog game's name with its variant: "Waltz (2-3-4)" */
function catName(C,P){ if(!C) return ''; if(!C.variants) return C.name; const v=C.variants.find(x=>x.countPattern===P)||C.variants[0]; return C.name+' ('+v.label+')'; }
const GAME_CATALOG=[
  // individual
  {id:'stroke',name:'Stroke play',group:'Individual',engine:{format:'stroke'},desc:'Lowest gross or net score for the round.',hcp:'95%'},
  {id:'maxscore',name:'Maximum score (net double bogey)',group:'Individual',engine:{format:'stroke',cap:'nddb'},desc:'Stroke play with every hole capped at net double bogey — keeps pace of play and blow-up holes in check.',hcp:'95%'},
  {id:'stableford',name:'Stableford',group:'Individual',engine:{format:'stableford'},desc:'Points per hole on net score: albatross 5, eagle 4, birdie 3, par 2, bogey 1.',hcp:'95%'},
  {id:'modstable',name:'Modified Stableford',group:'Individual',engine:{format:'modstable'},desc:'Tour table: albatross 8, eagle 5, birdie 2, par 0, bogey −1, double or worse −3.',hcp:'95%'},
  {id:'quota',name:'Quota (36)',group:'Individual',engine:{format:'quota',quotaBase:36},desc:'Gross points (eagle 8, birdie 4, par 2, bogey 1) against a quota of 36 − playing handicap; best plus-or-minus wins.',hcp:'100% · club default'},
  {id:'chicago',name:'Chicago (quota 39)',group:'Individual',engine:{format:'quota',quotaBase:39},desc:'Quota from 39 — the classic Chicago points game.',hcp:'100% · club default'},
  {id:'parbogey',name:'Par / Bogey',group:'Individual',engine:{format:'parbogey'},desc:'Each hole won, halved or lost against net par; best holes-up total wins.',hcp:'95%'},
  // match play
  {id:'match',name:'Singles match play',group:'Match play',engine:{format:'match',teamSize:1},desc:'Two players in a group, hole by hole; the better net score wins the hole.',hcp:'100% of the difference'},
  {id:'nassau',name:'Nassau (front · back · 18)',group:'Match play',engine:{format:'match',teamSize:1,matchScoring:'nassau'},desc:'Three singles bets in one match: front nine, back nine and the eighteen — a point for each.',hcp:'100% of the difference'},
  {id:'fourballmatch',name:'Four-ball match play',group:'Match play',engine:{format:'match',teamSize:2},sizes:[2],desc:'Two against two, best net ball of each side on every hole.',hcp:'90%, everyone off the low man'},
  {id:'waltz123',name:'Waltz',group:'Team games',engine:{format:'match',teamSize:4,matchScoring:'nassau',countPattern:'123w',matchBy:'strokes',all918:true},sizes:[2,3,4,5,6],variants:WALTZES,desc:'Team against team by total score. The balls that count go by hole number, repeating from the first hole: 1-2-3 (the best ball, then two, then three), 2-3-4, 3-2-1 or 4-3-2 every three holes, 1-2 or 2-1 every two — and every ball on 9 and 18 when that switch is on. One bet on the 18 by default (the winning side takes the whole pot); put money on the front and back for a Nassau.',hcp:'100% · club default'},
  {id:'waltz321',legacy:true,name:'Reverse waltz (3-2-1, all on 9 & 18)',group:'Team games',engine:{format:'match',teamSize:4,matchScoring:'nassau',countPattern:'321',matchBy:'strokes'},sizes:[2,3,4,5,6],desc:'Team against team, three bets: the front, the back and the 18 — each goes to the side with the lower total of its counted balls. Each hole counts the best three balls, then two, then one, repeating from the first hole — and every ball on 9 and 18.',hcp:'full handicaps (100%), strokes where they fall'},
  {id:'teamnassau',name:'Team Nassau (best ball)',group:'Team games',engine:{format:'match',teamSize:4,matchScoring:'nassau'},sizes:[2,3,4,5,6],desc:'Team against team, best ball of each side on every hole; points for the front, the back and the 18.',hcp:'100% of the difference, everyone off the low man'},
  {id:'hilo',name:'Hi-Lo (low ball · high ball)',group:'Match play',engine:{format:'match',teamSize:2,matchScoring:'hilo'},sizes:[2],desc:'Two against two, two points a hole: the better low ball and the better high ball.',hcp:'90%, everyone off the low man'},
  {id:'foursomesmatch',name:'Foursomes match play',group:'Match play',engine:{format:'match',teamSize:2,matchForm:'foursomes'},sizes:[2],desc:'Alternate shot, one ball per side, hole by hole.',hcp:'50% of combined, difference'},
  // team — own ball
  {id:'bestball',name:'Best ball (four-ball)',group:'Team · own ball',engine:{format:'bestball'},sizes:[2,3,4,5,6],count:true,desc:'Everyone plays their own ball; the best balls that count are added each hole (1 of 2, 2 of 4, 2 of 5…).',hcp:'85% (1 of 2) · 75 / 85 / 100% (1 / 2 / 3 of 4)'},
  {id:'aggregate',name:'Aggregate',group:'Team · own ball',engine:{format:'aggregate'},sizes:[2,3,4,5,6],desc:'Every net score counts — the whole team’s total each hole.',hcp:'100%'},
  {id:'onetwothree',name:'1-2-3 best ball',group:'Team · own ball',engine:{format:'bestball',teamSize:4,countPattern:'123'},sizes:[4],desc:'One best ball on holes 1–6, two on 7–12, three on 13–18.',hcp:'100% · club default'},
  {id:'chacha',name:'Cha-cha-cha',group:'Team · own ball',engine:{format:'bestball',teamSize:4,countPattern:'123rot'},sizes:[3,4],desc:'One ball counts on the first hole, two on the next, three on the third, then repeat.',hcp:'100% · club default'},
  {id:'par345',name:'1-2-3 by par (par 3s · 4s · 5s)',group:'Team · own ball',engine:{format:'bestball',teamSize:4,countPattern:'par345'},sizes:[3,4],desc:'One best ball on par 3s, two on par 4s, three on par 5s.',hcp:'100% · club default'},
  {id:'irishrumble',name:'Irish Rumble (2-3-4-5)',group:'Team · own ball',engine:{format:'bestball',countPattern:'irish'},sizes:[4,5],desc:'Five-man best ball that counts more balls as the round goes on: two best balls on holes 1–6, three on 7–12, four on 13–17 and every ball on 18. A four-man team counts all four from 13 on.',hcp:'100% · club default'},
  {id:'yellowball',name:'Yellow ball (money ball)',group:'Team · own ball',engine:{format:'bestball',teamSize:4,countPattern:'yellow'},sizes:[2,3,4,5,6],desc:'A designated ball rotates through the team and must count on its hole, plus the best of the rest. Lose the yellow ball, lose the hole.',hcp:'100% · club default'},
  {id:'shamble',name:'Shamble',group:'Team · own ball',engine:{format:'shamble'},sizes:[2,3,4,5,6],count:true,desc:'Team drive, then everyone plays their own ball in; the best balls that count are added.',hcp:'85% (1 of 2) · best-ball table · club default'},
  {id:'teamstable',name:'Team Stableford',group:'Team · own ball',engine:{format:'teamstable'},sizes:[2,3,4,5,6],count:true,desc:'Each player’s Stableford points; the best that count are added each hole.',hcp:'85% (1 of 2, 2 of 4) · best-ball table'},
  // team — one ball
  {id:'scramble',name:'Scramble (Texas)',group:'Team · one ball',engine:{format:'scramble'},sizes:[2,3,4,5,6],desc:'Everyone plays from the best shot; one team score per hole.',hcp:'35/15 · 30/20/10 · 25/20/15/10 (USGA) · 5 and 6 players: club defaults'},
  {id:'florida',name:'Florida scramble (step-aside)',group:'Team · one ball',engine:{format:'scramble'},sizes:[3,4,5,6],desc:'A scramble where the player whose shot is used sits out the next stroke. Scored like a scramble.',hcp:'as scramble'},
  {id:'foursomes',name:'Foursomes (alternate shot)',group:'Team · one ball',engine:{format:'foursomes',teamSize:2},sizes:[2],desc:'Partners alternate shots on one ball.',hcp:'50% of combined'},
  {id:'greensome',name:'Greensome',group:'Team · one ball',engine:{format:'greensome',teamSize:2},sizes:[2],desc:'Both drive, pick one, then alternate.',hcp:'60% low + 40% high'},
  {id:'chapman',name:'Chapman / Pinehurst',group:'Team · one ball',engine:{format:'greensome',teamSize:2},sizes:[2],desc:'Both drive, play each other’s ball, pick one, then alternate.',hcp:'60% low + 40% high'},
  {id:'split',name:'Front & back differ',group:'Team · one ball',engine:{format:'split'},sizes:[2,3,4,5,6],desc:'One team format on the front nine, another on the back (e.g. scramble out, shamble in).',hcp:'per format'},
  // side games
  {id:'skins',name:'Skins',group:'Side games',side:true,engine:{side:'skins'},desc:'A hole won outright by the lowest score takes the skin; ties carry over. Options: gross or net, gross beats net, validation on the next hole.',hcp:'full playing handicap for net skins'},
  {id:'dots',name:'Dots / Doodah / Garbage',group:'Side games',side:true,engine:{side:'dots'},desc:'Points for birdies and eagles (counted from the scores) plus sandies, greenies, chip-ins, polies and the rest, tallied by the group; the pot is split per dot.',hcp:'gross or net birdies'},
  {id:'swing',name:'The Swing',group:'Side games',side:true,engine:{side:'swing'},desc:'Two swingers play their net best ball against every two-man team that can be made from the rest of the field — a bet on every hole with every team, one stake on the front nine and another on the back.',hcp:'net, full handicap'},
  {id:'ctp',name:'Closest to the pin',group:'Side games',side:true,manual:true,engine:{side:'manual'},desc:'A winner per par 3, entered by the committee.',hcp:'—'},
  {id:'longdrive',name:'Long drive',group:'Side games',side:true,manual:true,engine:{side:'manual'},desc:'Longest drive in the fairway on a chosen hole.',hcp:'—'},
  {id:'lowgross',name:'Low gross / low net pot',group:'Side games',side:true,engine:{side:'format',format:'stroke'},desc:'An individual pot alongside a team game, paid by finish on each player’s own round.',hcp:'95%'},
  {id:'blinddraw',name:'Blind-draw partners (after the round)',group:'Side games',side:true,engine:{side:'format',format:'bestball',teamSize:2,draw:'after'},desc:'Everyone plays their own ball; partners are drawn afterwards and the pairs scored as best ball.',hcp:'85%'},
  {id:'hio',name:'Hole-in-one pot',group:'Side games',side:true,manual:true,engine:{side:'manual'},desc:'Carries over until someone makes one.',hcp:'—'},
  // partner draws (tools, not formats)
  {id:'drawrandom',name:'Random partner draw',group:'Partner draws',tool:true,desc:'Teams drawn at random, before the round (then groups keep teams together) or after it (the draw is scored from the individual rounds).'},
  {id:'drawabcd',name:'ABCD draw (one from each handicap tier)',group:'Partner draws',tool:true,desc:'The field is split into handicap tiers (A low … D high) and one player is drawn from each tier per team.'},
  {id:'drawsnake',name:'Balanced draw (snake by handicap)',group:'Partner draws',tool:true,desc:'Teams dealt in serpentine order by handicap so combined handicaps come out even.'},
];
/* `legacy` entries (the reverse waltz from before the Waltz had its option) still score what was stored with them; no picker or library offers them */
function gameCatalog(){ return GAME_CATALOG.filter(g=>!g.legacy); }
const catalogById=id=>GAME_CATALOG.find(g=>g.id===id);
/* the catalog with the club's switches applied (CLUB.games.disabled) */
function enabledGames(){ const dis=(typeof CLUB!=='undefined'&&CLUB&&CLUB.games&&CLUB.games.disabled)||{}; return GAME_CATALOG.filter(g=>!dis[g.id]&&!g.legacy); }
/* the catalog entry that best describes an event's format fields (for display) */
/* how a Nassau is decided: the event/competition's own matchBy, else by what it is — the reverse waltz (count pattern
   321) has always been total score, so an older published copy without the field still reads right on the phones */
function matchByOf(pub){ if(pub.matchBy==='strokes'||pub.matchBy==='holes') return pub.matchBy; return pub.game==='waltz321'||pub.game==='waltz123'||(pub.matchScoring==='nassau'&&waltzOf(pub.countPattern))?'strokes':'holes'; }
function catalogOf(pub){ const f=pub.format||'stroke'; return GAME_CATALOG.find(g=>!g.side&&!g.tool&&g.engine.format===f&&(g.variants?g.variants.some(v=>v.countPattern===pub.countPattern):(g.engine.countPattern||'')===(pub.countPattern||''))&&(g.engine.matchScoring||'holes')===(pub.matchScoring||'holes')&&(g.engine.matchForm||'')===(pub.matchForm||'')&&(g.engine.quotaBase||36)===(+pub.quotaBase||36)&&(g.engine.cap||'')===(pub.cap||'')&&(f!=='match'||(g.engine.teamSize||1)===(pub.teamSize>=2?2:1)))||GAME_CATALOG.find(g=>g.engine.format===f)||GAME_CATALOG[0]; }
const TEAM_FORMATS=Object.keys(FORMATS).filter(k=>FORMATS[k].team===true);
/* points per hole by score to par (d): standard Stableford, the modified (pro-tour) table, and quota points (gross) */
const PTS={stableford:{'-3':5,'-2':4,'-1':3,'0':2,'1':1,'2':0},modstable:{'-3':8,'-2':5,'-1':2,'0':0,'1':-1,'2':-3},quota:{'-3':16,'-2':8,'-1':4,'0':2,'1':1,'2':0}};
const POINT_FORMATS=['stableford','modstable','quota'];
const PTS_ROWS=[['-3','Albatross'],['-2','Eagle'],['-1','Birdie'],['0','Par'],['1','Bogey'],['2','Double or worse']];
/* the table in force for a format on an event / competition: its own (pub.points[fmt]) or the standard one */
const pointsTable=(pub,fmt)=>Object.assign({},PTS[fmt]||{},(pub&&pub.points&&pub.points[fmt])||{});
const pointsCustom=(pub,fmt)=>!!(pub&&pub.points&&pub.points[fmt]&&PTS_ROWS.some(([k])=>+pub.points[fmt][k]!==+(PTS[fmt]||{})[k]));
function holePoints(fmt,d,custom){ const t=(custom&&custom[fmt])||PTS[fmt]; if(!t) return 0; const k=Math.min(2,Math.max(-3,d)); return t[String(k)]!=null?+t[String(k)]:(k>=2&&fmt==='modstable'?-3:0); }
/* default allowances (USGA Appendix C where it has one; otherwise club defaults — docs/formats.md) */
const USGA_ALLOW={stroke:95,stableford:95,modstable:95,quota:100,parbogey:95,match:100,match4:90,aggregate:100,foursomes:50,greensome:[60,40],
  scramble2:[35,15],scramble3:[30,20,10],scramble4:[25,20,15,10],scramble5:[20,15,10,5,5],scramble6:[15,12,9,6,3,3],
  bestball1of2:85,bestball1of3:80,bestball2of3:90,bestball1of4:75,bestball2of4:85,bestball3of4:100,shamble1of2:85,teamstable1of2:85,teamstable2of4:85,
  bestball:85,shamble:85};   // the last two: keys older events saved
function defaultAllow(key){ if(USGA_ALLOW[key]!=null) return USGA_ALLOW[key];
  const m=/^(bestball|shamble|teamstable)(\d)of(\d)$/.exec(key); if(m){ const k=+m[2], n=+m[3], bb=USGA_ALLOW['bestball'+k+'of'+n]; if(bb!=null) return bb; return k>=n?100:k===1?75:k===2?85:100; }
  const sc=/^scramble(\d)$/.exec(key); if(sc) return USGA_ALLOW.scramble4.slice(0,+sc[1]);
  return 100; }
const teamSizeOf=pub=>Math.max(1,Math.min(6,+pub.teamSize||(FORMATS[pub.format]&&FORMATS[pub.format].team?2:1)));
const countOf=pub=>Math.max(1,Math.min(teamSizeOf(pub)-1,+pub.count||1));
/* the allowance key for a format in this event (team size and balls counting are part of it) */
function allowKey(pub,fmt){ const n=teamSizeOf(pub);
  if(fmt==='scramble') return 'scramble'+n;
  // four-ball match play is 90%; a team match that adds balls up (3-2-1, total score) is 100% of the difference off the low man
  if(fmt==='match') return n>=2&&!pub.countPattern&&!(+pub.count>1)&&matchByOf(pub)!=='strokes'?'match4':'match';
  if(FORMATS[fmt]&&FORMATS[fmt].count) return fmt+countOf(pub)+'of'+n; return fmt; }
function allowOf(pub){ return Object.assign({},USGA_ALLOW,pub.allow||{}); }
/* allowance for a key: an explicit override, else '*' (one figure for every player format — small groups play 100%
   across the board), else the format's base key, else the USGA table. '*' never touches the per-player scramble tables. */
function pctFor(pub,key){ const A=pub.allow||{}; if(A[key]!=null) return A[key]; const d=defaultAllow(key); if(A['*']!=null&&!Array.isArray(d)) return A['*']; const base=key.replace(/\dof\d$/,''); if(A[base]!=null&&base!==key) return A[base]; return d; }
/* `teamHoles`: holes played as ONE ball whatever their nine's format (a round-robin or alternate-shot hole inside a shamble
   nine) — one score for the team, on the team handicap of the event's one-ball format (a scramble's when it has none). */
const teamHolesOf=pub=>Array.isArray(pub.teamHoles)&&pub.teamHoles.length&&(+pub.teamSize||1)>=2?pub.teamHoles:[];
const oneBallOf=pub=>(pub.format==='split'?[pub.front,pub.back]:[pub.format]).find(f=>FORMATS[f]&&FORMATS[f].entry==='team')||'scramble';
function holeFormat(pub,h){ const f=pub.format==='split'?(h<=9?pub.front:pub.back):(pub.format||'stroke'); return (FORMATS[f]||{}).team===true&&(FORMATS[f]||{}).entry!=='team'&&teamHolesOf(pub).includes(h)?oneBallOf(pub):f; }
/* the team-score holes that differ from their nine: [18] for a shamble back nine with one team score on 1 and 18 */
const teamHolesExtra=pub=>teamHolesOf(pub).filter(h=>{ const f=pub.format==='split'?(h<=9?pub.front:pub.back):(pub.format||'stroke'); return (FORMATS[f]||{}).team===true&&(FORMATS[f]||{}).entry!=='team'; }).sort((a,b)=>a-b);
const teamHolesTxt=pub=>{ const x=teamHolesExtra(pub); return x.length?`one team score on ${x.length>1?x.slice(0,-1).join(', ')+' & '+x[x.length-1]:x[0]}`:''; };
/* A published event may carry `comps`: the competitions of a small-group game that are shown live, each with its own
   engine fields, players and (when known) teams. compPub() cuts the event down to one of them; a team competition
   whose partners are not drawn yet is shown as individual stroke play. */
const COMP_KEYS=['format','teamSize','count','countPattern','quotaBase','cap','matchScoring','matchForm','matchBy','scoring','noPar3','points','all918','nassau','allow'];   // allow: a competition's own handicap allowance (the designer's exception), over the day's
function compPub(pub,comp){
  const out=Object.assign({},pub,{allow:pub.allow&&pub.allow['*']!=null?{'*':pub.allow['*']}:{},flights:[],teamHoles:[]}); COMP_KEYS.forEach(k=>{ if(comp[k]!==undefined) out[k]=comp[k]; });
  const inP=new Set(comp.players||[]), teams=comp.teams||null, teamy=!!teams&&Object.keys(teams).length>0, isTeamFmt=!!((FORMATS[out.format]||{}).team)&&(+out.teamSize||1)>=2;
  if(isTeamFmt&&!teamy) Object.assign(out,{format:'stroke',teamSize:1,count:1,countPattern:'',game:'stroke'});
  out.groups=(pub.groups||[]).map(g=>Object.assign({},g,{players:(g.players||[]).filter(p=>inP.has(p.id)&&!(comp.sitOut||[]).includes(p.id)).map(p=>Object.assign({},p,{team:teamy?(teams[p.id]||''):'',flight:''}))})).filter(g=>g.players.length);
  if(teamy) out.groups=out.groups.map(g=>Object.assign({},g,{players:g.players.filter(p=>p.team)})).filter(g=>g.players.length);
  return out;
}
function eventFormats(pub){ return pub.format==='split'?[pub.front,pub.back]:[pub.format||'stroke']; }
function isTeamEvent(pub){ return eventFormats(pub).some(f=>FORMATS[f]&&FORMATS[f].team===true); }
function isMatchEvent(pub){ return eventFormats(pub).includes('match'); }
function unitOf(pub){ const fs=eventFormats(pub); return fs.includes('match')?'match':fs.some(f=>FORMATS[f]&&FORMATS[f].unit==='points')?'points':fs.some(f=>f==='parbogey')?'holes':'strokes'; }
function playerFormatOf(pub){ return eventFormats(pub).find(f=>FORMATS[f]&&FORMATS[f].entry==='player')||'stroke'; }
/* an individual's unit on their own row (team Stableford players still count points) */
function formatSummary(pub){ const n=teamSizeOf(pub), k=countOf(pub), P=pub.countPattern, one=f=>{ const F=FORMATS[f]||FORMATS.stroke; let l=F.label;
    if(F.count) l=P==='123'?'1-2-3 best ball':P==='123rot'?'Cha-cha-cha':P==='par345'?'1-2-3 by par':P==='yellow'?`Yellow ball (${n}-player)`:P==='irish'?'Irish Rumble (2-3-4-5)':l+` (best ${k} of ${n})`; else if(F.team===true&&!F.size) l+=` (${n}-player)`;
    if(f==='match') l=pub.matchScoring==='nassau'?(waltzOf(P)?(waltzOf(P).old?'Reverse waltz (3-2-1)':'Waltz ('+waltzOf(P).label+')'):'Nassau')+(matchByOf(pub)==='strokes'?(waltzOf(P)?'':' by total score'):(waltzOf(P)?' · match play':'')):pub.matchScoring==='hilo'?'Hi-Lo':pub.matchForm==='foursomes'?'Foursomes match play':n>=2?'Four-ball match play':'Singles match play';
    if(f==='quota'&&+pub.quotaBase===39) l='Chicago (quota 39)'; if(f==='stroke'&&pub.cap==='nddb') l='Maximum score'; if(POINT_FORMATS.includes(f)&&pointsCustom(pub,f)) l+=' · own point table'; return l; };
  return (pub.format==='split'?`Front: ${one(pub.front)} · Back: ${one(pub.back)}`:one(pub.format||'stroke'))+(teamHolesTxt(pub)?' · '+teamHolesTxt(pub):''); }
/* a player's playing handicap for a per-player format in this event (from their course handicap) */
function segPH(pub,p,fmt){ if(typeof p.ch!=='number') return typeof p.ph==='number'?p.ph:null; const a=pctFor(pub,allowKey(pub,fmt)); return whsRound(p.ch*(+a||100)/100); }
const phFromCH=(pub,ch)=>ch==null?null:whsRound(ch*(+pctFor(pub,allowKey(pub,playerFormatOf(pub)))||100)/100);
/* one playing handicap for a team that plays one ball: scramble (weighted CHs low → high), foursomes (50% of the
   combined CH), greensome / Chapman (60% low + 40% high) */
function teamPH(pub,fmt,members){ const chs=members.map(p=>p.ch).filter(v=>typeof v==='number').sort((a,b)=>a-b); if(chs.length!==members.length||!chs.length) return null;
  if(fmt==='foursomes') return whsRound(chs.reduce((a,b)=>a+b,0)*(+pctFor(pub,'foursomes')||50)/100);
  if(fmt==='greensome'){ const w=pctFor(pub,'greensome'); return whsRound(chs[0]*(+w[0]||60)/100+chs[chs.length-1]*(+w[1]||40)/100); }
  const pct=pctFor(pub,'scramble'+chs.length); return whsRound(chs.reduce((t,ch,i)=>t+ch*(+pct[i]||0)/100,0)); }
const scrambleTeamPH=(pub,members)=>teamPH(pub,'scramble',members);
/* balls that count on a hole for a best-ball style format */
function countOn(pub,fmt,h,size,par){ if(fmt==='aggregate') return size; if(!(FORMATS[fmt]&&FORMATS[fmt].count)) return 1;
  const P=pub.countPattern; if(P==='123') return Math.min(size,h<=6?1:h<=12?2:3); if(P==='123rot') return Math.min(size,((h-1)%3)+1); if(P==='par345') return Math.min(size,par>=5?3:par===4?2:1);
  if(P==='321') return Math.min(size,h%9===0?size:[3,2,1][(h-1)%3]);   // reverse waltz: 3, 2, 1 balls by hole number; every ball on 9 and 18
  if(P==='irish') return Math.min(size,h<=6?2:h<=12?3:h<=17?4:5);   // Irish Rumble: 2, 3, 4 balls by hole number, every ball on 18
  { const W=waltzOf(P); if(W) return Math.min(size,pub.all918&&h%9===0?size:W.seq[(h-1)%W.seq.length]); }   // the waltzes: 1-2-3, 2-3-4, 3-2-1, 4-3-2, 1-2 or 2-1 by hole number; every ball on 9 and 18 when all918 is on
  return Math.min(size,countOf(pub)); }
/* yellow ball: on each hole one player's ball is designated (rotating through the team in order) and must count,
   plus the best of the others */
const yellowIdx=(h,size)=>(h-1)%size;
function teamKey(p){ return p.team||('solo:'+p.id); }
/* teams in playing order; the first player listed carries the team's score on one-ball holes */
function groupTeams(g){ const m=new Map(); for(const p of g.players||[]){ const k=teamKey(p); if(!m.has(k)) m.set(k,[]); m.get(k).push(p); } return [...m.entries()].map(([k,ms])=>({key:k,members:ms,captain:ms[0]})); }
/* ---------- tee boxes played (tee-box-setup.sql) ----------
   pub.teeMix = {per:'nine'|'round', tees:[{name,n}], track:true} — the tee box challenge, and whether the scoring page asks for the
   box on every hole. Picks = {unit:{hole:tee}}, unit = a team's key (teamKey). A box is never picked more often than n on its nine. */
/* Live scoring is on only while an event's status is 'live'. 'final' = closed, the board is final. Anything else (the stored word is 'draft')
   is OFF: the scoring link, the leaderboard screen and GameCast say so and offer nothing else (the owner, Dec 10, 2026). */
const scoringOff=pub=>!!pub&&pub.status!=='live'&&pub.status!=='final';
const SCORING_OFF_MSG='Live scoring is not active yet for this event.';
const teeTrackOn=pub=>!!(pub&&pub.teeMix&&pub.teeMix.track&&Array.isArray(pub.teeMix.tees)&&pub.teeMix.tees.length);
const teeSpan=(mix,h)=>mix.per==='round'?[1,18]:h<=9?[1,9]:[10,18];
const teeSame=(a,b)=>String(a||'').toLowerCase()===String(b||'').toLowerCase();
/* one unit on hole h: each tee of the challenge with what is left on that nine (this hole not counted) and the holes that used it */
function teeLeft(mix,mine,h){ const [lo,hi]=teeSpan(mix,h); mine=mine||{};
  return mix.tees.map(t=>{ const on=[]; for(let x=lo;x<=hi;x++) if(x!==h&&teeSame(mine[x],t.name)) on.push(x); return {name:t.name,n:+t.n||0,used:on,left:Math.max(0,(+t.n||0)-on.length),picked:teeSame(mine[h],t.name)}; }); }
const teePickOf=(picks,unit,h)=>((picks||{})[unit]||{})[h]||'';
const teeAbbr=(mix,name)=>{ const n=String(name||''), dup=(mix&&mix.tees||[]).filter(t=>t.name[0]&&n[0]&&t.name[0].toLowerCase()===n[0].toLowerCase()).length>1; return (dup?n.slice(0,2):n.slice(0,1)).replace(/^./,c=>c.toUpperCase()); };
const TEE_HUE={gold:['#C7B350','#2B2410'],blue:['#1F3552','#fff'],white:['#fff','#14222B'],red:['#B9434A','#fff'],green:['#444C48','#fff'],black:['#16191B','#fff'],silver:['#B8BCC0','#14222B'],yellow:['#E3C94A','#2B2410'],orange:['#D9822B','#fff'],purple:['#5B3A7A','#fff']};
const teeHue=n=>TEE_HUE[String(n||'').toLowerCase().split(/[^a-z]/)[0]]||['#E9E4D6','#14222B'];
/* one team's result on one hole: {gross, net, par, pts, by, bys, fmt}; by/bys = the ball(s) that counted */
function teamHole(pub,c,t,h,scores){
  const fmt=holeFormat(pub,h), F=FORMATS[fmt]||FORMATS.stroke, hcpOf=p=>(c.hcp[p.set||'M']||c.hcp.M)[h-1], parOf=p=>(c.par[p.set||'M']||c.par.M)[h-1];
  if(F.entry==='team'){ const s=+((scores[t.captain.id]||{})[h]); if(!s) return null; const tph=teamPH(pub,fmt,t.members);
    return {gross:s,net:tph==null?null:s-strokesAt(pub,c,t.captain.set,h,tph),par:parOf(t.captain),pts:0,by:null,bys:[],fmt}; }
  const balls=[]; t.members.forEach((p,i)=>{ const s=+((scores[p.id]||{})[h]); if(!s) return; const cc=p._c||c, hcp=(cc.hcp[p.set||'M']||cc.hcp.M)[h-1], par=(cc.par[p.set||'M']||cc.par.M)[h-1];
    const ph=segPH(pub,p,fmt), k=ph==null?0:strokesAt(pub,cc,p.set,h,ph);
    const net=ph==null?null:s-k, pts=fmt==='teamstable'?holePoints('stableford',(net==null?s:net)-par,pub.points):0;
    balls.push({id:p.id,gross:s,net,par,pts,i,key:fmt==='teamstable'?-pts:(pub.scoring==='net'&&net!=null?net-par:s-par)}); });
  if(!balls.length) return null;
  if(pub.countPattern==='yellow'&&t.members.length>1){ const yi=yellowIdx(h,t.members.length), y=balls.find(b=>b.i===yi); if(!y) return null;   // the yellow ball must be in
    const rest=balls.filter(b=>b!==y).sort((a,b)=>a.key-b.key); const use=[y].concat(rest.slice(0,1));
    return {gross:use.reduce((a,b)=>a+b.gross,0),net:use.every(b=>b.net!=null)?use.reduce((a,b)=>a+b.net,0):null,par:use.reduce((a,b)=>a+b.par,0),pts:use.reduce((a,b)=>a+b.pts,0),by:y.id,bys:use.map(b=>b.id),fmt}; }
  balls.sort((a,b)=>a.key-b.key); const use=balls.slice(0,countOn(pub,fmt,h,t.members.length,parOf(t.captain)));
  return {gross:use.reduce((a,b)=>a+b.gross,0),net:use.every(b=>b.net!=null)?use.reduce((a,b)=>a+b.net,0):null,par:use.reduce((a,b)=>a+b.par,0),pts:use.reduce((a,b)=>a+b.pts,0),by:use[0].id,bys:use.map(b=>b.id),fmt};
}
/* teams across the whole event (partners drawn after the round can sit in different groups); each member
   remembers its own course for par and stroke index */
function eventTeams(pub){ const m=new Map();
  for(const g of pub.groups||[]){ const c=pub.courses[g.course]; if(!c) continue; for(const p of g.players||[]){ const k=teamKey(p); let t=m.get(k); if(!t){ t={key:k,members:[],groups:[],course:g.course,courseName:c.name,c}; m.set(k,t); } t.members.push(Object.assign({},p,{_c:c})); if(!t.groups.includes(g)) t.groups.push(g); } }
  return [...m.values()].map(t=>Object.assign(t,{captain:t.members[0]})); }
function teamBoard(pub,scores,opt){
  opt=opt||{}; const rows=[], unit=unitOf(pub);
  for(const t of eventTeams(pub)){ const c=t.c; let n=0,gross=0,toPar=0,net=0,netToPar=0,netOK=true,pts=0;
    for(let h=1;h<=18;h++){ const r=teamHole(pub,c,t,h,scores); if(!r) continue; n++; gross+=r.gross; toPar+=r.gross-r.par; pts+=r.pts; if(r.net==null) netOK=false; else { net+=r.net; netToPar+=r.net-r.par; } }
    const fl=[...new Set(t.members.map(p=>p.flight).filter(Boolean))], g=t.groups[0];
    rows.push({id:t.key,name:t.members.map(p=>p.name).join(' / '),members:t.members.map(p=>p.id),group:t.groups.map(x=>x.label||'').filter(Boolean).join(' · '),groupId:g.id,course:t.course,courseName:t.courseName,
      n,gross,toPar,thru:n===18?'F':String(n),net:netOK?net:null,netToPar:netOK?netToPar:null,pts,holesUp:0,flight:fl.join('/'),team:true,unit}); }
  return rankRows(rows,unit,opt);
}
/* ---------- match play ----------
   The two sides in a group (teams, or the two players in singles) play hole by hole: the better net ball wins the
   hole. Everyone in a match plays off the lowest playing handicap in it (strokes = PH − lowest). A side's row carries
   the match status; standings give a win 1 point and a halve ½. */
function matchStatus(up,played,finished){ const left=18-played, by=Math.abs(up);
  if(finished||by>left||played===18){ if(up===0) return {txt:'AS',over:true,won:0}; return {txt:left>0&&by>left?`${by}&${left}`:`${by} up`,over:true,won:up>0?1:-1}; }
  if(!played) return {txt:'—',over:false,won:0};
  return {txt:(up===0?'AS':Math.abs(up)+' '+(up>0?'up':'dn'))+(up!==0&&Math.abs(up)===left?' · dormie':'')+' thru '+played,over:false,won:0}; }
/* the matches: pairs of sides within a group (singles, or teams that share a group), or — when teams span groups,
   as in a group-against-group challenge — pairs of teams in team-code order (S1 v S2, S3 v S4…) */
function matchPairs(pub){
  const out=[], T=eventTeams(pub).filter(t=>!t.key.startsWith('solo:')).sort((a,b)=>a.key.localeCompare(b.key,undefined,{numeric:true}));
  const inOneGroup=(pub.groups||[]).some(g=>groupTeams(g).filter(s=>!s.key.startsWith('solo:')).length>=2);   // the usual case: both sides ride together
  if(T.length>=2&&(T.some(t=>t.groups.length>1)||!inOneGroup)){
    // three or more sides on total score (three carts in a waltz): one field — every side against the lowest total, not pairs
    if(T.length>=3&&(pub.matchScoring||'holes')==='nassau'&&matchByOf(pub)==='strokes'){ const g=T[0].groups[0]; return [{g,c:pub.courses[g.course],sides:T,order:Array.from({length:18},(_,k)=>k+1)}]; }
    for(let i=0;i+1<T.length;i+=2){ const g=T[i].groups[0]; out.push({g,c:pub.courses[g.course],A:T[i],B:T[i+1],order:Array.from({length:18},(_,k)=>k+1)}); } return out; }
  for(const g of pub.groups||[]){ const c=pub.courses[g.course]; if(!c) continue; const sides=groupTeams(g).map(S=>Object.assign(S,{members:S.members.map(p=>Object.assign({},p,{_c:c}))})); if(sides.length<2) continue;
    for(let i=0;i+1<sides.length;i+=2) out.push({g,c,A:sides[i],B:sides[i+1],order:playOrder(g.startHole)}); }
  return out;
}
/* a field of sides on total score: each side's counted balls to par per segment; a bet goes to the lowest total once every side
   has the segment in (ties share); a side's v is its lead over the best of the others */
function fieldNassauRows(pub,M,scores){ const {c,sides,order}=M, grossPlay=(pub.scoring||'gross')==='gross', stakes=pub.nassau&&typeof pub.nassau==='object'?pub.nassau:null, liveSeg=k=>!stakes||k==='18'||(+(k==='F'?stakes.front:stakes.back)||0)>0;
  const parOf=(S,h)=>(c.par[S.captain.set||'M']||c.par.M)[h-1], kOf=(S,h)=>pub.countPattern||(+pub.count>1)?Math.min(S.members.length,countOn(pub,'bestball',h,S.members.length,parOf(S,h))):1;
  const balls=(S,h)=>{ const out=[]; for(const p of S.members){ const s=+((scores[p.id]||{})[h]); if(!s) continue; out.push(grossPlay?s:s-strokesAt(pub,p._c||c,p.set,h,segPH(pub,p,'match')||0)); } return out.length?out:null; };
  const side=(S,h)=>{ const v=balls(S,h); if(!v) return null; const k=kOf(S,h); if(k<=1) return Math.min(...v); if(v.length<k) return null; return v.slice().sort((x,y)=>x-y).slice(0,k).reduce((a,b)=>a+b,0); };
  const T=sides.map(S=>{ let nF=0,nB=0,rF=0,rB=0; for(const h of order){ const v=side(S,h); if(v==null) continue; const r=v-kOf(S,h)*parOf(S,h); if(h<=9){ nF++; rF+=r; } else { nB++; rB+=r; } } return {S,nF,nB,rF,rB,n:nF+nB}; });
  const doneF=T.every(t=>t.nF>=9), done18=doneF&&T.every(t=>t.nB>=9);
  const SEG=[{k:'F',label:'Front',rel:t=>t.rF,started:t=>t.nF>0,done:doneF},{k:'B',label:'Back',rel:t=>t.rB,started:t=>t.nB>0,done:done18},{k:'18',label:'18',rel:t=>t.rF+t.rB,started:t=>t.n>0,done:done18}];
  return T.map(t=>{ const segs=SEG.filter(s=>liveSeg(s.k)).map(s=>{ const own=s.rel(t), others=T.filter(x=>x!==t).map(s.rel), best=others.length?Math.min(...others):own, started=s.started(t); return {k:s.k,label:s.label,v:best-own,rel:own,done:s.done,started,txt:started?toParTxt(own):'—'}; });
    const pts=segs.reduce((a,s)=>a+(!s.done?0:(s.v>0?1:s.v===0?0.5:0)),0), t18=segs.find(s=>s.k==='18')||segs[segs.length-1], sg=(t.S.groups&&t.S.groups[0])||M.g, scs=pub.courses[sg.course]||c;
    return {id:t.S.key,name:t.S.members.map(p=>p.name).join(' / '),members:t.S.members.map(p=>p.id),opp:'the field',field:true,sides:sides.length,group:sg.label||'',groupId:sg.id,course:sg.course,courseName:scs.name,
      n:t.n,thru:t.n>=18?'F':String(t.n),status:segs.map(s=>s.k+' '+s.txt).join(' · '),pts,holesWon:0,holesLost:0,gross:0,toPar:0,net:null,netToPar:null,holesUp:t18?t18.v:0,segs,by:'strokes',flight:[...new Set(t.S.members.map(p=>p.flight).filter(Boolean))].join('/'),team:t.S.members.length>1,unit:'match',over:done18,holes:[]}; }); }
function matchBoard(pub,scores,opt){
  opt=opt||{}; const rows=[];
  for(const M of matchPairs(pub)){ if(M.sides){ if(M.c) rows.push(...fieldNassauRows(pub,M,scores)); continue; } const {g,c,A,B,order}=M; if(!c) continue;
    { const all=A.members.concat(B.members);
      // match play: everyone off the low man. A Nassau by total score (the reverse waltz): full handicaps — the owner was clear it is not relative to the low
      const totalScore=(pub.matchScoring||'holes')==='nassau'&&matchByOf(pub)==='strokes';
      const phs=all.map(p=>segPH(pub,p,'match')), low=phs.some(v=>v==null)?null:Math.min(...phs), rel=p=>{ const v=segPH(pub,p,'match'); if(v==null) return 0; return totalScore?v:(low==null?0:v-low); };
      const four=pub.matchForm==='foursomes';   // alternate shot: one ball per side off the team handicap
      const tph=S=>teamPH(pub,'foursomes',S.members), lowT=four?Math.min(...[A,B].map(S=>tph(S)??0)):0;
      const hcpOf=p=>(((p._c||c).hcp)[p.set||'M']||(p._c||c).hcp.M);
      // a gross match (the competition's scoring, not the event's) plays the balls as written: no strokes anywhere
      const grossPlay=(pub.scoring||'gross')==='gross';
      const nets=(S,h)=>{ if(four){ const s=+((scores[S.captain.id]||{})[h]); if(!s) return null; const v=grossPlay?s:s-strokesAt(pub,S.captain._c||c,S.captain.set,h,(tph(S)??0)-lowT); return [v]; }
        const out=[]; for(const p of S.members){ const s=+((scores[p.id]||{})[h]); if(!s) continue; out.push(grossPlay?s:s-strokesAt(pub,p._c||c,p.set,h,rel(p))); } return out.length?out:null; };
      // a side's score on a hole: its best ball, or the sum of the k best balls when the match counts more than one
      const parOf=(S,h)=>(c.par[S.captain.set||'M']||c.par.M)[h-1], kOf=(S,h)=>pub.countPattern||(+pub.count>1)?Math.min(S.members.length,countOn(pub,'bestball',h,S.members.length,parOf(S,h))):1;
      const side=(S,h)=>{ const v=nets(S,h); if(!v) return null; const k=kOf(S,h);
        if(k<=1) return Math.min(...v); if(v.length<k) return null; return v.slice().sort((x,y)=>x-y).slice(0,k).reduce((a,b)=>a+b,0); };
      const sc=pub.matchScoring||'holes';
      // a Nassau is decided by holes won (match play) or, matchBy 'strokes', by the total of the sides' counted balls
      const by=sc==='nassau'&&matchByOf(pub)==='strokes'?'strokes':'holes';
      let up=0,played=0,wA=0,wB=0,ptsA=0,ptsB=0,upF=0,upB=0,sF=0,sB=0,pAF=0,pAB=0,pBF=0,pBB=0; const holes=[]; let nSide=null, segsA=null, lead=0;   // pXF/pXB: a side's counted balls to par, front/back
      if(totalScore){
        // total score never waits for the other side: each side posts the holes it has in, like any stroke-play board;
        // a bet is settled once both sides have every hole of it
        let nA=0,nB=0; const c9={AF:0,AB:0,BF:0,BB:0};
        for(const h of order){ const a=side(A,h), b=side(B,h); if(a==null&&b==null) continue; const f=h<=9;
          if(a!=null){ nA++; const r=a-kOf(A,h)*parOf(A,h); if(f){ pAF+=r; c9.AF++; } else { pAB+=r; c9.AB++; } }
          if(b!=null){ nB++; const r=b-kOf(B,h)*parOf(B,h); if(f){ pBF+=r; c9.BF++; } else { pBB+=r; c9.BB++; } }
          holes.push({h,a,b}); }
        played=Math.max(nA,nB); nSide={A:nA,B:nB};
        const fin=c9.AF>=9&&c9.BF>=9, done=fin&&c9.AB>=9&&c9.BB>=9, vF=pBF-pAF, vB=pBB-pAB, vT=vF+vB; lead=vT;
        segsA=[{k:'F',label:'Front',v:vF,done:fin,started:c9.AF+c9.BF>0,startedA:c9.AF>0,startedB:c9.BF>0,relA:pAF,relB:pBF},
               {k:'B',label:'Back',v:vB,done,started:c9.AB+c9.BB>0,startedA:c9.AB>0,startedB:c9.BB>0,relA:pAB,relB:pBB},
               {k:'18',label:'18',v:vT,done,started:nA+nB>0,startedA:nA>0,startedB:nB>0,relA:pAF+pAB,relB:pBF+pBB}];
      }
      else for(const h of order){ const a=side(A,h), b=side(B,h); if(a==null||b==null) break; played++;
        const ra=a-kOf(A,h)*parOf(A,h), rb=b-kOf(B,h)*parOf(B,h); if(h<=9){ sF+=b-a; pAF+=ra; pBF+=rb; } else { sB+=b-a; pAB+=ra; pBB+=rb; }
        if(sc==='hilo'){ const na=nets(A,h), nb=nets(B,h); const la=Math.min(...na), lb=Math.min(...nb), ha=Math.max(...na), hb=Math.max(...nb); if(la<lb) ptsA++; else if(lb<la) ptsB++; if(ha<hb) ptsA++; else if(hb<ha) ptsB++; up=ptsA-ptsB; if(la<lb||ha<hb) wA++; if(lb<la||hb<ha) wB++; }
        else { if(a<b){ up++; wA++; if(h<=9) upF++; else upB++; } else if(b<a){ up--; wB++; if(h<=9) upF--; else upB--; } }
        holes.push({h,a,b}); if(sc==='holes'&&Math.abs(up)>18-played) break; }
      if(!totalScore) lead=up;
      let st=matchStatus(up,played,false);
      if(sc==='hilo'){ const over=played===18; st={txt:(up===0?'AS':Math.abs(up)+' '+(up>0?'up':'dn'))+(over?'':' thru '+played),over,won:up>0?1:up<0?-1:0}; }
      if(totalScore){ const t=segsA[2]; st={txt:'',over:t.done,won:t.v>0?1:t.v<0?-1:0}; }
      else if(sc==='nassau'){ const nF=holes.filter(x=>x.h<=9).length, nB=holes.length-nF, fin=nF>=9, done=fin&&nB>=9;
        const vF=by==='strokes'?sF:upF, vB=by==='strokes'?sB:upB, vT=by==='strokes'?sF+sB:up; lead=vT;
        segsA=[{k:'F',label:'Front',v:vF,done:fin,started:nF>0,relA:pAF,relB:pBF},{k:'B',label:'Back',v:vB,done,started:nB>0,relA:pAB,relB:pBB},{k:'18',label:'18',v:vT,done,started:played>0,relA:pAF+pAB,relB:pBF+pBB}];
        st={txt:'',over:done,won:vT>0?1:vT<0?-1:0}; }
      // by total score a side's figure is its own counted balls to par (what the group reads on the wall); by holes, up/down
      const segTxt=(v,started,rel)=>!started?'—':by==='strokes'?toParTxt(rel):(v>0?v+' up':v<0?(-v)+' dn':'AS');
      // a bet with nothing on it (front or back at $0 — winner takes the pot on the 18) is neither shown nor scored
      const stakes=pub.nassau&&typeof pub.nassau==='object'?pub.nassau:null, liveSeg=s=>!stakes||s.k==='18'||(+(s.k==='F'?stakes.front:stakes.back)||0)>0;
      const nassauPts=sign=>{ if(sc!=='nassau') return null; return segsA.filter(liveSeg).reduce((t,s)=>t+(!s.done?0:(sign*s.v>0?1:sign*s.v<0?0:0.5)),0); };
      const sideSegs=sign=>segsA&&segsA.filter(liveSeg).map(s=>{ const rel=sign>0?s.relA:s.relB, started=sign>0?(s.startedA??s.started):(s.startedB??s.started); return {k:s.k,label:s.label,v:sign*s.v,rel,done:s.done,started,txt:segTxt(sign*s.v,started,rel)}; });
      // each side's row points at its own group (its scorecard), not the match's first group — two foursomes playing each other are in different carts
      const mk=(S,O,sign,won,lost)=>{ const sg=(S.groups&&S.groups[0])||g, scs=pub.courses[sg.course]||c; return {id:S.key,name:S.members.map(p=>p.name).join(' / '),members:S.members.map(p=>p.id),opp:O.members.map(p=>p.name).join(' / '),group:sg.label||'',groupId:sg.id,course:sg.course,courseName:scs.name,
        n:nSide?nSide[S===A?'A':'B']:played,thru:(nSide?nSide[S===A?'A':'B']:played)===18||st.over?'F':String(nSide?nSide[S===A?'A':'B']:played),
        status:sc==='nassau'?sideSegs(sign).map(s=>s.k+' '+s.txt).join(' · '):sc==='hilo'?(up===0?'AS':(sign*up>0?Math.abs(up)+' up':Math.abs(up)+' dn'))+(st.over?'':' thru '+played):st.over?(sign*up>0?st.txt:sign*up<0?'lost '+st.txt:'AS'):(up===0?st.txt:(sign*up>0?Math.abs(up)+' up':Math.abs(up)+' dn')+(st.txt.includes('dormie')?' · dormie':'')+' thru '+played),
        pts:sc==='nassau'?nassauPts(sign):sc==='hilo'?(st.over?(sign*up>0?1:sign*up<0?0:0.5):0):(st.over?(sign*up>0?1:sign*up<0?0:0.5):0),holesWon:won,holesLost:lost,gross:0,toPar:0,net:null,netToPar:null,holesUp:sign*lead,segs:sideSegs(sign),by,flight:[...new Set(S.members.map(p=>p.flight).filter(Boolean))].join('/'),team:S.members.length>1,unit:'match',over:st.over,holes}; };
      rows.push(mk(A,B,1,wA,wB),mk(B,A,-1,wB,wA)); } }
  const pool=opt.flight?rows.filter(r=>r.flight===opt.flight):rows;
  // a Nassau by total score (the waltzes) ranks on the 18 — the column the board shows — not on bets already settled:
  // a side that took the front but trails the 18 is not leading (Dec 2, 2026: −11 sat above −12 at 16 holes)
  const rankK=r=>r.by==='strokes'&&r.segs?r.holesUp*100+r.pts:r.pts*100+r.holesUp;
  const played=pool.filter(r=>r.n>0).sort((a,b)=>rankK(b)-rankK(a)||a.name.localeCompare(b.name)), idle=pool.filter(r=>!r.n).sort((a,b)=>a.name.localeCompare(b.name));
  let pos=0,prev=null; played.forEach((r,i)=>{ const k=rankK(r); if(prev===null||k!==prev){ pos=i+1; prev=k; } r.pos=pos; });
  played.forEach(r=>{ r.posTxt=(played.filter(x=>x.pos===r.pos).length>1?'T':'')+r.pos; }); idle.forEach(r=>{ r.posTxt='—'; });
  return played.concat(idle);
}
/* the board for an event: match rows, team rows (players view only when every hole has a ball per player), or players */
function eventBoard(pub,scores,opt){ opt=opt||{};
  if(isMatchEvent(pub)) return matchBoard(pub,scores,opt);
  const noPlayers=eventFormats(pub).some(f=>FORMATS[f]&&FORMATS[f].entry==='team');
  return isTeamEvent(pub)&&(opt.view!=='players'||noPlayers)?teamBoard(pub,scores,opt):leaderboard(pub,scores,opt); }
function bestBallBoard(pub,scores,opt){ return teamBoard(pub,scores,opt); }


/* =====================================================================
   The draw and the money — shared by the hub and the scoring page's Finish tab, so a game finished from the course
   (close scoring → call out the skins → draw the partners → record the payouts) comes out exactly as the hub would
   have it. Nothing here touches the document: pure functions over the published event and the scores.
   ===================================================================== */
function shuffled(a){ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=secureInt(i+1); [a[i],a[j]]=[a[j],a[i]]; } return a; }
/* the handicap tiers for an A-B-C… draw: the field sorted by index and cut into `size` even buckets, A the lowest */
const TIER_LETTERS='ABCDEF';
function drawTiers(players,size,idxOf){ size=Math.max(2,+size||2);
  const sorted=players.slice().sort((a,b)=>(idxOf(a)??99)-(idxOf(b)??99)||a.name.localeCompare(b.name));
  return Array.from({length:size},(_,k)=>{ const ps=sorted.slice(Math.round(k*sorted.length/size),Math.round((k+1)*sorted.length/size)); const ix=ps.map(idxOf).filter(x=>x!=null);
    return {letter:TIER_LETTERS[k]||String(k+1),players:ps,lo:ix.length?Math.min(...ix):null,hi:ix.length?Math.max(...ix):null}; }); }
function drawTeams(players,size,method,idxOf,nTeams){
  size=Math.max(2,+size||2); const n=Math.max(1,+nTeams||Math.ceil(players.length/size)), teams=Array.from({length:n},()=>[]);   // the number of teams can be set; otherwise as many as the size needs
  if(method==='random'){ shuffled(players).forEach((p,i)=>teams[i%n].push(p)); return teams; }
  const sorted=players.slice().sort((a,b)=>(idxOf(a)??99)-(idxOf(b)??99)||a.name.localeCompare(b.name));
  if(method==='abcd'){ // one player from each handicap tier per team: tier A is dealt first, so slot k of every team is its tier-k player
    const tiers=drawTiers(players,size,idxOf).map(t=>shuffled(t.players));
    tiers.forEach(tier=>tier.forEach((p,i)=>{ if(i<n) teams[i].push(p); else teams[secureInt(n)].push(p); })); return teams; }
  // snake: 1..n then n..1, repeat
  sorted.forEach((p,i)=>{ const round=Math.floor(i/n), k=i%n; teams[round%2?n-1-k:k].push(p); }); return teams;
}
/* a full draw for a competition: teams of `size` from `players`; an odd player joins a team (one team of size+1) or
   sits out. Returns {teams:{pid:'S1'…}, sitOut:[pid], list:[[player…]]} — what is saved before any reveal. */
function drawFor(players,size,method,idxOf,odd,nTeams){
  size=Math.max(2,+size||2); if(players.length<size) return null;
  let teams=drawTeams(players,size,method||'random',idxOf,nTeams).filter(t=>t.length), sitOut=[];
  const short=teams.filter(t=>t.length<size), full=teams.filter(t=>t.length>=size);
  if(short.length&&full.length){ const left=short.flat(); teams=full; if(odd==='out') sitOut=left.map(p=>p.id); else left.forEach(p=>teams[secureInt(teams.length)].push(p)); }
  const map={}; teams.forEach((t,i)=>t.forEach(p=>{ map[p.id]='S'+(i+1); }));
  return {teams:map,sitOut,list:teams};
}
/* ---- payouts ---- */
function defaultPcts(n){ return n<=5?[100]:n<=8?[60,40]:n<=15?[50,30,20]:[40,30,20,10]; }
const gOrdinal=n=>n+(['th','st','nd','rd'][(n%100>>3^1&&n%10)||0]||'th');
/* places × percentages, ties share the places they cover, cent-exact */
function splitByFinish(amount,order,pcts){
  const cents=Math.round((+amount||0)*100), placeC=pcts.map(p=>Math.floor(cents*p/100)); let rem=cents-placeC.reduce((a,b)=>a+b,0); for(let i=0;rem>0;i++,rem--) placeC[i%placeC.length]++;
  const out=[]; let i=0;
  while(i<order.length&&i<pcts.length){ const pos=order[i].pos; const tied=order.filter(r=>r.pos===pos); const covered=placeC.slice(i,i+tied.length); const total=covered.reduce((a,b)=>a+b,0);
    if(!total) break; const each=Math.floor(total/tied.length); let odd=total-each*tied.length;
    tied.forEach(r=>{ out.push({id:r.id,name:r.name,pos,amount:(each+(odd-->0?1:0))/100}); }); i+=tied.length; }
  return out;
}
/* cents spread over shares (n per holder), the odd cents to the first holders */
function splitShares(amount,holders){ const tot=holders.reduce((a,h)=>a+h.n,0); if(!tot) return []; const cents=holders.map(h=>({pid:h.pid,n:h.n,c:Math.floor(amount*100*h.n/tot)})); let rem=Math.round(amount*100)-cents.reduce((a,x)=>a+x.c,0); for(let i=0;rem>0;i++,rem--) cents[i%cents.length].c++; return cents.map(x=>({pid:x.pid,n:x.n,amount:x.c/100})); }
/* the three bets of each match from the board's rows: `up` is A's lead — holes, or strokes when the match is decided by total score */
function nassauSegments(rows){
  const out=[];
  const F=rows.filter(r=>r.field&&r.segs); if(F.length>=2){ const seg=k=>{ const S=F.map(r=>[r,r.segs.find(s=>s.k===k)]).filter(([,s])=>s); if(!S.length) return {done:false,winners:[],up:0,by:0}; const done=S.every(([,s])=>s.done), best=Math.min(...S.map(([,s])=>s.rel)), rest=S.map(([,s])=>s.rel).filter(v=>v>best); const sorted=S.slice().sort((a,b)=>a[1].rel-b[1].rel); let pos=0; const order=sorted.map(([r,s],i)=>{ if(i===0||s.rel!==sorted[i-1][1].rel) pos=i+1; return {row:r,rel:s.rel,pos}; }); return {done,winners:S.filter(([,s])=>s.rel===best).map(([r])=>r),order,up:done?1:0,by:rest.length?Math.min(...rest)-best:0}; };
    out.push({field:true,sides:F,by:'strokes',front:seg('F'),back:seg('B'),total:seg('18')}); }
  rows.filter(r=>!r.field&&r.holesUp>=0&&r.segs).forEach(A=>{ const B=rows.find(r=>r!==A&&r.opp===A.name&&r.name===A.opp); if(!B||out.some(m=>m.A===B)) return;
    const S=k=>A.segs.find(s=>s.k===k)||{v:0,done:false};
    out.push({A,B,by:A.by||'holes',front:{up:S('F').v,done:S('F').done},back:{up:S('B').v,done:S('B').done},total:{up:S('18').v,done:S('18').done}}); });
  return out;
}
/* the fewest payments that square everyone up: biggest debtor pays biggest creditor, and so on */
function settleUp(rows){
  const cr=rows.filter(r=>r.net>0.004).map(r=>({name:r.name,left:Math.round(r.net*100)})).sort((a,b)=>b.left-a.left), de=rows.filter(r=>r.net<-0.004).map(r=>({name:r.name,left:Math.round(-r.net*100)})).sort((a,b)=>b.left-a.left), out=[];
  let i=0,j=0; while(i<de.length&&j<cr.length){ const x=Math.min(de[i].left,cr[j].left); if(x>0) out.push({from:de[i].name,to:cr[j].name,amount:x/100}); de[i].left-=x; cr[j].left-=x; if(!de[i].left) i++; if(!cr[j].left) j++; }
  return out;
}
/* every event player by id */
/* ---------- Side games inside one group (the cart's own money game, Nov 2026) ----------
   A group on the scoring page can run its own game on top of the event: `side` = {game:'wolf', stakes:{small,large},
   order:[player ids in tee order], scoring:'net'|'gross', holes:{[h]:{wolf?, pick: partner id | 'lone', mult 1|2|3, stakes?}},
   bigLou: undefined (not asked) | null (declined) | {stakes:{small,large}|null}, setBy}.
   Wolf: the wolf rotates with the tee order; after the drives the wolf takes a partner or goes alone for 1x, 2x or 3x;
   the lower best ball wins the hole, a tie is a push. The dollar amount only changes on the Big Lou holes, where the Big
   Lou names it before anyone hits (`holes[h].stakes`). Money is net zero on every hole: each player
   on the larger side pays or collects `stakes.large` (× the multiplier), the smaller side shares that total — the
   owner's 6-4 wolf (two against three: $6 each and $4 each, $12 a side); a lone wolf against three takes the three
   $4s, $16 against four, double that at 2x. Big Lou: from the 16th hole of the round the player most down is the
   wolf, hole by hole, with its own bet if the cart wants one. Handicaps are the player's full course handicap.
   The same functions settle it on the phones and in the hub. */
const SIDE_GAMES=[{id:'wolf',name:'Wolf',min:3,max:5,desc:'The wolf rotates with the tee order. After the drives the wolf picks a partner — or goes it alone for 1x, 2x or 3x. Lower best ball wins the hole; a tie is a push.'},
  {id:'hammer',name:'Hammer',min:3,max:5,desc:'Wolf with a hammer. Once the sides are set either side can throw the hammer: accept it and the hole doubles and the hammer passes to you; decline it and you forfeit the hole at the bet before it. Hammered back, it doubles again.'},
  {id:'hawk',name:'Hawk',min:5,max:5,desc:'Five players. The hawk rotates with the tee order and the other four are two pairs by that order. Before anyone hits, the hawk names a partner — two against three — or goes alone against both pairs’ best balls, a bet against each; beat both outright and both bets double.'},
  {id:'banker',name:'Banker',min:3,max:5,desc:'One player banks the hole and plays each of the others one-on-one. On every tee the banker names the range, and each of the others bets what they like inside it. Lower score wins; a tie is a push. Win the hole outright and the bank is yours.'},
  {id:'robin',name:'Round robin',min:4,max:4,desc:'Two against two, best ball. Partners are drawn and switch every 3 or 6 holes, so everyone plays with everyone and nobody twice in a row. The winning pair collects from the losing pair on every hole; a tie is a push.'},
  {id:'flip',name:'Flip',min:3,max:5,desc:'Flip coins on the tee: heads play heads, tails play tails, best ball, whatever the split. All the same coin and it is everyone for themselves — low ball takes the hole, and one tie, all tie.'}];
/* Banker (the cart's second game): side = {game:'banker', scoring, stakes:{min,max,step}, bank:'winner'|'order', order:[ids],
   holes:{[h]:{banker?, range:{min,max}, bets:{[id]:amount}}}}. The game's `stakes` are the allowable range ($1–$100) and the
   step the bets move in ($5); on every hole the banker names the range for that hole (`holes[h].range`, inside the allowable
   one) — until then the last range named carries, and the game's own at the start. The banker on a hole: the override, else
   (bank 'winner') the outright winner of the last settled hole — the bank stays put on a tie — starting from the first in the
   order; or the order rotating. Two or more beating the banker and tying for low leave the bank *tied* (`x.lowTie`): the next
   hole has no banker until the cart draws for it (`holes[h].banker` + `holes[h].draw`, the Big Lou draw) or taps who takes it
   (`holes[h].chosen`); the banker tying for low keeps the bank. A bet not named is the bottom of the range. Money: each of the
   others wins or loses their own bet against the banker; the banker's line is minus the sum — net zero every hole. */
function bankerOn(side,g,h,holes){ const hh=(side.holes||{})[h]; if(hh&&hh.banker) return hh.banker; const order=(side.order||[]).filter(id=>(g.players||[]).some(p=>p.id===id)); if(!order.length) return null;
  const po=playOrder(g.startHole), i=Math.max(0,po.indexOf(h)); if(side.bank==='order') return order[i%order.length];
  for(let k=i-1;k>=0;k--){ const x=(holes||[]).find(y=>y.h===po[k]); if(!x||!x.banker) continue; if(x.pending) return x.banker; if(x.low) return x.low; if(x.lowTie&&x.lowTie.length>1) return null; return x.banker; }
  return order[0]; }
/* the players tied for the bank on a hole (two or more beat the last banker and tied for low, and no one has drawn or chosen yet) */
function bankerTie(side,g,h,holes){ const hh=(side.holes||{})[h]; if(hh&&hh.banker) return []; const po=playOrder(g.startHole), i=Math.max(0,po.indexOf(h));
  for(let k=i-1;k>=0;k--){ const x=(holes||[]).find(y=>y.h===po[k]); if(!x||!x.banker) continue; if(x.pending||x.low) return []; return (x.lowTie||[]).slice(); }
  return []; }
/* the range in force on a hole: the banker's for that hole, else the last one named before it in play order, else the game's starting range */
function bankerRange(side,g,h){ const st=side.stakes||{}, lo=Math.max(0,+st.min||0), hi=Math.max(lo,+st.max||lo), clamp=r=>{ const a=Math.min(hi,Math.max(lo,+r.min||lo)), b=Math.min(hi,Math.max(a,+r.max||a)); return {min:a,max:b}; };
  const po=playOrder(g.startHole), i=Math.max(0,po.indexOf(h)); for(let k=i;k>=0;k--){ const hh=(side.holes||{})[po[k]]; if(hh&&hh.range&&(+hh.range.min||+hh.range.max)) return Object.assign(clamp(hh.range),{own:k===i,by:hh.rangeBy||''}); }
  return Object.assign(clamp(st.start||{min:5,max:20}),{own:false,by:''}); }
/* the bets a player may name inside a range: the bottom of it, then every multiple of the step up to the top */
function bankerSteps(range,step){ const st=Math.max(1,+step||1), out=[range.min]; for(let v=Math.ceil((range.min+0.001)/st)*st;v<=range.max+0.001;v+=st) if(v>range.min) out.push(Math.round(v*100)/100); return out; }
/* birdies double (`side.birdies` 'off' | 'gross' | 'net'): did this player make a birdie on the hole, gross or net to par */
/* birdies double, eagles triple (`side.birdies` 'off' | 'gross' | 'net'): a player's level on the hole — 0 par or worse, 1 birdie, 2 eagle or
   better — gross, or net to par */
const sideLevel=(pub,c,g,h,scores,side,id)=>{ const m=side.birdies; if(!m||m==='off'||!c) return 0; const p=(g.players||[]).find(x=>x.id===id); const s=+((scores[id]||{})[h]); if(!p||!s) return 0;
  const par=((c.par||{})[p.set||'M']||(c.par||{}).M||[])[h-1]; if(!par) return 0; const ph=typeof p.ch==='number'?p.ch:(typeof p.ph==='number'?p.ph:null); const v=m==='gross'?s:s-strokesAt(pub,c,p.set,h,ph); return v<=par-2?2:v<=par-1?1:0; };
const sideBirdie=(pub,c,g,h,scores,side,id)=>sideLevel(pub,c,g,h,scores,side,id)>0;
/* the bonus on a hole: the winning ball's level — ×2 for a birdie, ×3 for an eagle — unless the losing side's best ball matched it,
   which shaves the whole layer (the owner, Nov 7: "if the other team runs in a birdie, but then we also run in a birdie, we shave the
   birdies double aspect"; Nov 20: an eagle against birdies still triples — only a tie of the level shaves it). On a forfeited hammer
   the hammering side is the winner whatever the balls, and the same layer rides on it.
   `winIds` / `loseIds` are the sides, `winBest` / `loseBest` their best balls in `vals`. */
function sideBonus(pub,c,g,h,scores,side,winIds,loseIds,vals,winBest,loseBest){
  const lvl=(ids,best)=>Math.max(0,...ids.filter(id=>vals[id]===best).map(id=>sideLevel(pub,c,g,h,scores,side,id)));
  const w=lvl(winIds,winBest), l=loseIds.length?lvl(loseIds,loseBest):0, net=l>=w?0:w, mult=1+net;
  return {mult,win:w,lose:l,txt:net>=2?'eagle ×3':net===1?'birdie ×2':''}; }
const sideBirdieOn=(pub,c,g,h,scores,side,ids,vals,best)=>ids.some(id=>vals[id]===best&&sideBirdie(pub,c,g,h,scores,side,id));
const sideVal=(pub,c,g,h,scores,side,id)=>{ const p=(g.players||[]).find(x=>x.id===id); const s=+((scores[id]||{})[h]); if(!p||!s) return null; if(side.scoring==='gross') return s; const ph=typeof p.ch==='number'?p.ch:(typeof p.ph==='number'?p.ph:null); return s-(c?strokesAt(pub,c,p.set,h,ph):0); };
function bankerHole(pub,c,g,h,scores,side,banker){
  const players=g.players||[], hh=(side.holes||{})[h]||{}, range=bankerRange(side,g,h), steps=bankerSteps(range,(side.stakes||{}).step), min=range.min, max=range.max;
  const others=players.map(p=>p.id).filter(id=>id!==banker), bets={}; others.forEach(id=>{ const b=hh.bets&&hh.bets[id]!=null?+hh.bets[id]:min; bets[id]=Math.round(Math.min(max,Math.max(min,isFinite(b)?b:min))*100)/100; });
  const out={h,banker:banker||null,range,steps,bets,named:!!(hh.bets&&Object.keys(hh.bets).length),matches:[],money:{},pending:true,low:null,lowTie:null,tie:[],draw:hh.draw||null,chosen:hh.chosen||null,vals:{}};
  if(!banker||!others.length) return out;
  const vals={}; players.forEach(p=>{ vals[p.id]=sideVal(pub,c,g,h,scores,side,p.id); }); out.vals=vals; if(players.some(p=>vals[p.id]==null)) return out;
  out.pending=false; let bank=0;
  out.matches=others.map(id=>{ const res=vals[id]<vals[banker]?'P':vals[id]>vals[banker]?'B':'push', bo=res==='push'?{mult:1,txt:''}:sideBonus(pub,c,g,h,scores,side,[res==='P'?id:banker],[res==='P'?banker:id],vals,vals[res==='P'?id:banker],vals[res==='P'?banker:id]), amt=res==='push'?0:Math.round(bets[id]*bo.mult*100)/100; out.money[id]=res==='P'?amt:-amt; bank-=out.money[id]; return {id,bet:bets[id],amt,res,birdie:bo.mult>1,bonus:bo}; });
  out.birdie=out.matches.some(m=>m.birdie);
  out.money[banker]=Math.round(bank*100)/100;
  const lo=Math.min(...players.map(p=>vals[p.id])), lows=players.filter(p=>vals[p.id]===lo); out.low=lows.length===1?lows[0].id:null;
  if(lows.length>1&&!lows.some(p=>p.id===banker)) out.lowTie=lows.map(p=>p.id);
  return out; }
/* Round robin: side = {game:'robin', scoring, stakes:{hole}, seg:3|6, points:'ball'|'both', pairs:[[[a,b],[c,d]],…] (one
   entry per segment in play order, drawn), holes:{}}. `robinDraw(ids,seg)` makes the schedule for four players: the three
   possible pairings in a random order per cycle, every pairing once in a 6-hole robin and twice in a 3-hole one, never the
   same partners in two consecutive segments. Money per hole: the winning pair each collect `stakes.hole` from the losing
   pair — and the same again on the low total when `points` is 'both'; a tie is a push. */
/* Flip: side = {game:'flip', scoring, stakes:{hole}, holes:{[h]:{flip:{[id]:'H'|'T'}}}}. Heads against tails, best ball, whatever
   the split: each player on the larger side pays or collects the stake, the smaller side shares that total (one against three
   plays for three stakes) — `wolfAmounts` with the same figure on both sides. Every coin the same: everyone for themselves, the
   low ball takes the stake from each of the others; a tie for low is a push for all. Pending until every player has a coin. */
function flipHole(pub,c,g,h,scores,side){
  const players=g.players||[], hh=(side.holes||{})[h]||{}, coins=hh.flip||{}, stake=Math.max(0,+((side.stakes||{}).hole)||0);
  const H=players.map(p=>p.id).filter(id=>coins[id]==='H'), T=players.map(p=>p.id).filter(id=>coins[id]==='T');
  const out={h,coins,stake,sides:null,all:null,best:null,low:null,winner:null,money:{},pending:true,vals:{},set:H.length+T.length};
  if(H.length+T.length<players.length||!players.length) return out;
  out.sides={H,T}; out.all=!H.length?'T':!T.length?'H':null;
  const vals={}; players.forEach(p=>{ vals[p.id]=sideVal(pub,c,g,h,scores,side,p.id); }); out.vals=vals; if(players.some(p=>vals[p.id]==null)) return out;
  out.pending=false;
  if(out.all){ const lo=Math.min(...players.map(p=>vals[p.id])), lows=players.filter(p=>vals[p.id]===lo); if(lows.length===1){ out.low=lows[0].id; out.winner='low'; const others=players.map(p=>p.id).filter(id=>id!==out.low); out.bonus=sideBonus(pub,c,g,h,scores,side,[out.low],others,vals,lo,Math.min(...others.map(id=>vals[id]))); out.birdie=out.bonus.mult>1; const b=out.bonus.mult; players.forEach(p=>{ out.money[p.id]=p.id===out.low?Math.round(stake*b*(players.length-1)*100)/100:-stake*b; }); } else out.winner='push'; return out; }
  const bH=Math.min(...H.map(id=>vals[id])), bT=Math.min(...T.map(id=>vals[id])); out.best={H:bH,T:bT}; out.winner=bH<bT?'H':bT<bH?'T':'push'; if(out.winner==='push') return out;
  out.bonus=sideBonus(pub,c,g,h,scores,side,out.winner==='H'?H:T,out.winner==='H'?T:H,vals,out.winner==='H'?bH:bT,out.winner==='H'?bT:bH); out.birdie=out.bonus.mult>1; const b=out.bonus.mult;
  const S=H.length<=T.length?H:T, L=S===H?T:H, a=wolfAmounts(S.length,L.length,{small:stake,large:stake},1), sgn=out.winner===(S===H?'H':'T')?1:-1;
  S.forEach(id=>{ out.money[id]=Math.round(sgn*a.small*b*100)/100; }); L.forEach(id=>{ out.money[id]=Math.round(-sgn*a.large*b*100)/100; });
  return out; }
const ROBIN_PAIRINGS=[[[0,1],[2,3]],[[0,2],[1,3]],[[0,3],[1,2]]];
function robinDraw(ids,seg){ const n=18/(+seg||6), cycles=Math.ceil(n/3), out=[]; let last=-1;
  for(let c=0;c<cycles;c++){ let perm; do{ perm=[0,1,2]; for(let i=2;i>0;i--){ const j=secureInt(i+1); [perm[i],perm[j]]=[perm[j],perm[i]]; } }while(perm[0]===last); last=perm[2]; perm.forEach(k=>out.push(ROBIN_PAIRINGS[k].map(pr=>pr.map(i=>ids[i])))); }
  return out.slice(0,n); }
const robinSeg=(side,g,h)=>{ const seg=+side.seg||6, i=Math.max(0,playOrder(g.startHole).indexOf(h)); return Math.floor(i/seg); };
const robinPairs=(side,g,h)=>{ const ps=side.pairs||[]; if(!ps.length) return null; return ps[robinSeg(side,g,h)%ps.length]||null; };
function robinHole(pub,c,g,h,scores,side){
  const players=g.players||[], pairs=robinPairs(side,g,h), st=side.stakes||{}, stake=Math.max(0,+st.hole||0), both=side.points==='both', seg=robinSeg(side,g,h);
  const out={h,seg,pairs,stake,both,best:null,total:null,ball:null,low:null,winner:null,score:[0,0],money:{},pending:true,match:null};
  if(!pairs||pairs.some(pr=>pr.some(id=>!players.some(p=>p.id===id)))) return out;
  const vals={}; players.forEach(p=>{ vals[p.id]=sideVal(pub,c,g,h,scores,side,p.id); }); if(pairs.flat().some(id=>vals[id]==null)) return out;
  out.pending=false; const bb=pairs.map(pr=>Math.min(...pr.map(id=>vals[id]))), tt=pairs.map(pr=>pr.reduce((a,id)=>a+vals[id],0)); out.best=bb; out.total=tt;
  const cmp=(a,b)=>a[0]<a[1]?0:a[1]<a[0]?1:null; out.ball=cmp(bb); out.low=both?cmp(tt):null;
  const units=[out.ball].concat(both?[out.low]:[]); const score=[0,0]; units.forEach(w=>{ if(w!=null) score[w]++; }); out.score=score;
  out.winner=score[0]>score[1]?0:score[1]>score[0]?1:'push';
  if(score[0]!==score[1]){ const w=score[0]>score[1]?0:1; out.bonus=sideBonus(pub,c,g,h,scores,side,pairs[w],pairs[1-w],vals,bb[w],bb[1-w]); out.birdie=out.bonus.mult>1;
    // paid per hole: the money moves now; each robin a match: the hole is a point (two with a birdie) and the money waits for the end of the stretch
    if(side.pay!=='match'){ const amt=Math.round(Math.abs(score[0]-score[1])*stake*out.bonus.mult*100)/100; pairs[w].forEach(id=>{ out.money[id]=amt; }); pairs[1-w].forEach(id=>{ out.money[id]=-amt; }); } }
  return out; }
/* each robin a match (`side.pay==='match'`): over a stretch the pairs count holes won — a hole won with a birdie counts two when birdies
   double — and the pair ahead at the end takes the denomination from the other pair; all square is a push. Written onto the holes
   of the stretch as `match = {k, tally:[a,b] (through this hole), toPlay, last, done, result: 0|1|'push'|null}`; the money on the last hole. */
function robinMatches(side,g,holes){ const seg=+side.seg||6, stake=Math.max(0,+((side.stakes||{}).hole)||0);
  for(let k=0;k*seg<18;k++){ const hs=holes.slice(k*seg,k*seg+seg), tally=[0,0]; let settled=0;
    hs.forEach((x,i)=>{ if(!x.pending&&x.pairs){ settled++; if(x.winner!=='push'){ const w=x.winner; tally[w]+=Math.abs(x.score[0]-x.score[1])*((x.bonus&&x.bonus.mult)||1); } }
      const done=settled===hs.length&&hs.every(y=>y.pairs); const result=done?(tally[0]>tally[1]?0:tally[1]>tally[0]?1:'push'):null;
      x.match={k,tally:tally.slice(),toPlay:hs.length-i-1,last:i===hs.length-1,done,result,stake}; });
    const last=hs[hs.length-1]; if(last&&last.match.done&&last.match.result!=='push'&&last.pairs){ const w=last.match.result; last.pairs[w].forEach(id=>{ last.money[id]=stake; }); last.pairs[1-w].forEach(id=>{ last.money[id]=-stake; }); } } }
const sideGame=id=>SIDE_GAMES.find(x=>x.id===id)||SIDE_GAMES[0];
const BIG_LOU_FROM=15;   // play-order index: the 16th hole of the round
/* what one hole is worth to each player of a small side (nS) and a large side (nL): net zero whatever the split */
function wolfAmounts(nS,nL,stakes,mult){ const st=stakes||{}, m=Math.max(1,Math.min(3,+mult||1)); const large=Math.max(0,+st.large||0)*m, small0=Math.max(0,+st.small||0)*m;
  if(!nS||!nL) return {small:0,large:0,pot:0};
  const pot=nL*large, small=Math.abs(nS*small0-pot)<0.005?small0:Math.round(pot/nS*100)/100; return {small,large,pot:Math.round(pot*100)/100}; }
const bigLouOn=(side,g,h)=>!!(side&&side.bigLou)&&playOrder(g.startHole).indexOf(h)>=BIG_LOU_FROM;
/* the stakes on a hole: the game's, except on a Big Lou hole, where the Big Lou's own amount for that hole counts, else the last one named */
const holeStakes=(side,g,h)=>{ if(!bigLouOn(side,g,h)) return side.stakes||{}; const po=playOrder(g.startHole), i=po.indexOf(h); for(let k=i;k>=BIG_LOU_FROM;k--){ const hh=(side.holes||{})[po[k]]; if(hh&&hh.stakes&&(+hh.stakes.small||+hh.stakes.large)) return hh.stakes; } return (side.bigLou&&side.bigLou.stakes)||side.stakes||{}; };
/* on a Big Lou hole: everyone tied for most down before it (one id = the Big Lou; more = a draw is needed) */
function louTied(side,g,h,net){ const order=(side.order||[]).filter(id=>(g.players||[]).some(p=>p.id===id)); if(!order.length) return [];
  const low=Math.min(...order.map(id=>(net||{})[id]||0)); return order.filter(id=>Math.abs(((net||{})[id]||0)-low)<0.005); }
/* the wolf on a hole: the override on the hole (a Big Lou drawn from a tie lands here too); on a Big Lou hole the player
   most down so far — nobody while two or more are tied, until the draw; else the tee order rotating from the group's
   first hole. `net` = the money before this hole. */
function wolfOn(side,g,h,net){ const hh=(side.holes||{})[h]; if(hh&&hh.wolf) return hh.wolf; const order=(side.order||[]).filter(id=>(g.players||[]).some(p=>p.id===id)); if(!order.length) return null;
  const po=playOrder(g.startHole), i=Math.max(0,po.indexOf(h));
  if(bigLouOn(side,g,h)&&net){ const t=louTied(side,g,h,net); return t.length===1?t[0]:null; }
  return order[i%order.length]; }
/* one hole of the wolf: who is on which side, each side's best ball, who won, and the money per player */
function sideHole(pub,c,g,h,scores,side,wolf){
  const players=g.players||[], hh=(side.holes||{})[h]||{}, pick=hh.pick||null, mult=Math.max(1,Math.min(3,+hh.mult||1));
  const out={h,wolf:wolf||null,pick,mult,stakes:holeStakes(side,g,h),own:!!(hh.stakes&&(+hh.stakes.small||+hh.stakes.large)),bigLou:bigLouOn(side,g,h),draw:hh.draw||null,chosen:hh.chosen||null,tie:[],sides:null,best:null,winner:null,money:{},pending:true,hammers:[],hx:1,holder:null,hammerOpen:null,forfeit:null};
  if(!wolf||!pick) return out;
  const S=[wolf].concat(pick!=='lone'&&players.some(p=>p.id===pick)?[pick]:[]), L=players.map(p=>p.id).filter(id=>!S.includes(id));
  out.sides={S,L}; if(!L.length) return out;
  // Hammer: every accepted hammer doubles the hole and passes the hammer; a declined one ends it — the side that declined forfeits at the bet before it
  if(side.game==='hammer'){ out.hammers=(hh.hammers||[]).slice(); out.holder='either';
    for(const hz of out.hammers){ if(hz.resp==='accept'){ out.hx*=2; out.holder=hz.by==='S'?'L':'S'; } else if(hz.resp==='decline'){ out.forfeit={by:hz.by==='S'?'L':'S',to:hz.by,at:out.hx}; out.holder=null; break; } else { out.hammerOpen=hz; out.holder=null; break; } } }
  const val=id=>{ const p=players.find(x=>x.id===id); const s=+((scores[id]||{})[h]); if(!p||!s) return null; if(side.scoring==='gross') return s; const ph=typeof p.ch==='number'?p.ch:(typeof p.ph==='number'?p.ph:null); return s-(c?strokesAt(pub,c,p.set,h,ph):0); };
  const bestOf=ids=>{ const vs=ids.map(val); if(vs.some(v=>v==null)) return null; return Math.min(...vs); };
  const bS=bestOf(S), bL=bestOf(L); out.best={S:bS,L:bL}; if(bS==null||bL==null) return out;
  if(out.hammerOpen) return out;   // a hammer in the air: nothing settles until it is answered
  out.pending=false; out.winner=out.forfeit?out.forfeit.to:bS<bL?'S':bL<bS?'L':'push';
  if(out.winner!=='push'){ const vals={}; players.forEach(p=>{ vals[p.id]=val(p.id); }); const win=out.winner==='S'?S:L, lose=out.winner==='S'?L:S;
    out.bonus=sideBonus(pub,c,g,h,scores,side,win,lose,vals,out.winner==='S'?bS:bL,out.winner==='S'?bL:bS); out.birdie=out.bonus.mult>1; const b=out.bonus.mult*out.hx;
    const a=wolfAmounts(S.length,L.length,holeStakes(side,g,h),mult); const sgn=out.winner==='S'?1:-1;
    S.forEach(id=>{ out.money[id]=Math.round(sgn*a.small*b*100)/100; }); L.forEach(id=>{ out.money[id]=Math.round(-sgn*a.large*b*100)/100; }); }
  return out; }
/* Hawk (five players; the owner, Dec 5, 2026: "the hawk picks before tee shots"): side = {game:'hawk', scoring, birdies, stakes:{hole},
   order:[ids], holes:{[h]:{pick: partner id|'lone', at, by}}}. The hawk rotates with the tee order (`wolfOn`); the other four are two
   pairs by that order — the next two after the hawk and the last two (`hawkPairs`) — so the pairs change every hole. Before anyone
   hits the hawk names a partner (two against three, best ball: each of the three pays or collects the stake, the two share it —
   `wolfAmounts` with the one figure) or goes alone against BOTH pairs' best balls: a bet against each pair at the stake, each of the
   pair paying or collecting it; beat both outright and both bets double (`x.sweep`). A tie with a pair is a push for that pair only.
   Birdies double / eagles triple ride each bet as on every side game. Net zero every hole. */
const hawkPairs=(side,g,hawk)=>{ const order=(side.order||[]).filter(id=>(g.players||[]).some(p=>p.id===id)); const i=order.indexOf(hawk); if(i<0||order.length<5) return null; const r=k=>order[(i+k)%order.length]; return [[r(1),r(2)],[r(3),r(4)]]; };
function hawkHole(pub,c,g,h,scores,side,hawk){
  const players=g.players||[], hh=(side.holes||{})[h]||{}, pick=hh.pick||null, stake=Math.max(0,+((side.stakes||{}).hole)||0), pairs=hawk?hawkPairs(side,g,hawk):null;
  const out={h,hawk:hawk||null,wolf:hawk||null,pick,stake,pairs,sides:null,best:null,winner:null,matches:[],sweep:false,money:{},pending:true,vals:{},tie:[]};
  if(!hawk||!pick||!pairs) return out;
  const vals={}; players.forEach(p=>{ vals[p.id]=sideVal(pub,c,g,h,scores,side,p.id); }); out.vals=vals;
  const bestOf=ids=>{ const vs=ids.map(id=>vals[id]); if(vs.some(v=>v==null)) return null; return Math.min(...vs); };
  if(pick!=='lone'){ if(pick===hawk||!players.some(p=>p.id===pick)) return out; const S=[hawk,pick], L=players.map(p=>p.id).filter(id=>!S.includes(id)); out.sides={S,L};
    const bS=bestOf(S), bL=bestOf(L); out.best={S:bS,L:bL}; if(bS==null||bL==null) return out; out.pending=false; out.winner=bS<bL?'S':bL<bS?'L':'push';
    if(out.winner!=='push'){ const win=out.winner==='S'?S:L, lose=out.winner==='S'?L:S; out.bonus=sideBonus(pub,c,g,h,scores,side,win,lose,vals,out.winner==='S'?bS:bL,out.winner==='S'?bL:bS); out.birdie=out.bonus.mult>1;
      const b=out.bonus.mult, a=wolfAmounts(S.length,L.length,{small:stake,large:stake},1), sgn=out.winner==='S'?1:-1;
      S.forEach(id=>{ out.money[id]=Math.round(sgn*a.small*b*100)/100; }); L.forEach(id=>{ out.money[id]=Math.round(-sgn*a.large*b*100)/100; }); }
    return out; }
  out.sides={S:[hawk],L:players.map(p=>p.id).filter(id=>id!==hawk)}; const bH=bestOf([hawk]); out.best={S:bH,A:bestOf(pairs[0]),B:bestOf(pairs[1])};
  if(bH==null||out.best.A==null||out.best.B==null) return out;
  out.pending=false;
  out.matches=pairs.map((pr,k)=>{ const bp=out.best[k?'B':'A'], res=bH<bp?'H':bp<bH?'P':'push';
    const bo=res==='push'?{mult:1,txt:''}:sideBonus(pub,c,g,h,scores,side,res==='H'?[hawk]:pr,res==='H'?pr:[hawk],vals,res==='H'?bH:bp,res==='H'?bp:bH); return {pair:pr,best:bp,res,bonus:bo,amt:0}; });
  out.sweep=out.matches.every(m=>m.res==='H'); const x2=out.sweep?2:1; let hm=0;
  out.matches.forEach(m=>{ if(m.res==='push') return; m.amt=Math.round(stake*m.bonus.mult*x2*100)/100; const sgn=m.res==='H'?1:-1; m.pair.forEach(id=>{ out.money[id]=-sgn*m.amt; hm+=sgn*m.amt; }); });
  out.money[hawk]=Math.round(hm*100)/100; out.birdie=out.matches.some(m=>m.bonus.mult>1);
  out.winner=out.money[hawk]>0?'S':out.money[hawk]<0?'L':'push';
  return out; }
/* the group's ledger over the round: per player, and every hole in play order (the wolf of a Big Lou hole depends on the money before it) */
function sideLedger(pub,g,scores,side){ const c=(pub.courses||{})[g.course]||Object.values(pub.courses||{})[0]||null, po=playOrder(g.startHole);
  const net={}; (g.players||[]).forEach(p=>{ net[p.id]=0; }); const holes=[];
  po.forEach(h=>{ let x; if(side.game==='banker'){ const bk=bankerOn(side,g,h,holes); x=bankerHole(pub,c,g,h,scores,side,bk); if(!bk) x.tie=bankerTie(side,g,h,holes); } else if(side.game==='robin'){ x=robinHole(pub,c,g,h,scores,side); } else if(side.game==='flip') x=flipHole(pub,c,g,h,scores,side); else if(side.game==='hawk') x=hawkHole(pub,c,g,h,scores,side,wolfOn(side,g,h,net)); else { x=sideHole(pub,c,g,h,scores,side,wolfOn(side,g,h,net)); if(x.bigLou&&!x.wolf) x.tie=louTied(side,g,h,net); }
    holes.push(x); if(side.game!=='robin'){ x.before=Object.assign({},net); for(const id in x.money) net[id]=Math.round(((net[id]||0)+x.money[id])*100)/100; } });
  // the robin's money can wait for the end of a stretch, so its running total is summed once every hole is known (the wolf's Big Lou needs it hole by hole)
  if(side.game==='robin'){ if(side.pay==='match') robinMatches(side,g,holes); holes.forEach(x=>{ x.before=Object.assign({},net); for(const id in x.money) net[id]=Math.round(((net[id]||0)+x.money[id])*100)/100; }); }
  const rows=(g.players||[]).map(p=>({id:p.id,name:p.name,net:net[p.id]||0})); return {rows,holes,played:holes.filter(x=>!x.pending).length,net}; }
/* ---------- The Swing: two swingers against the whole field ----------
   The owner, Dec 14, 2026: "you select two swingers at the beginning of a round… Those two swingers are playing a best ball against every
   combination of 2 man teams throughout the group… A and B are the swingers. They will play against C and D, C and E, C and F, C and G,
   D and E…" — the field is everyone playing that day (30–40), one pair of swingers for all of it; "It is per hole bets. Each hole is its
   own bet. each swinger is playing 1 dollar per hole per team they play"; net; the front and the back each carry their own stake.
   So on every hole the swingers' net best ball meets the net best ball of every pair of non-swingers: the lower ball wins the stake from
   each player of the other side to each of its own (A and B each ±stake, X and Y each ±stake — a bet nets to zero), a tie is a push.
   A bet is settled once both swingers and both players of the pair have a score on the hole. The nines are the card's (1–9, 10–18):
   the field starts on different holes, and one bet cannot be worth two stakes.
   sw = {swingers:[id,id], front, back, net, players?:[ids in], allow?: %}. Handicaps: the course handicap at the day's across-the-board
   allowance (or the competition's own), never the USGA table. Money is kept in cents. */
function swingResult(pub,scores,sw){ sw=sw||{}; scores=scores||{};
  const ids=(sw.swingers||[]).filter(Boolean).slice(0,2), inP=sw.players?new Set(sw.players):null, net=sw.net!==false, cF=Math.round((+sw.front||0)*100), cB=Math.round((+sw.back||0)*100);
  const pct=sw.allow!=null&&+sw.allow>0?+sw.allow:(pub.allow&&pub.allow['*']!=null?+pub.allow['*']:100), pl=[];
  for(const g of pub.groups||[]){ const c=(pub.courses||{})[g.course]; if(!c) continue; for(const p of g.players||[]) if(!inP||inP.has(p.id)) pl.push({p,c,g,ph:typeof p.ch==='number'?whsRound(p.ch*pct/100):(typeof p.ph==='number'?p.ph:null)}); }
  const val=(x,h)=>{ const s=+((scores[x.p.id]||{})[h]); if(!s) return null; return s-(net&&x.ph!=null?strokesAt(pub,x.c,x.p.set||'M',h,x.ph):0); };
  const S=ids.map(id=>pl.find(x=>x.p.id===id)).filter(Boolean), F=pl.filter(x=>!ids.includes(x.p.id)), nT=F.length*(F.length-1)/2;
  const row=new Map(pl.map(x=>[x.p.id,{id:x.p.id,name:x.p.name,groupId:x.g.id,swinger:ids.includes(x.p.id),c:0,cF:0,cB:0,won:0,lost:0,tied:0,n:Object.values(scores[x.p.id]||{}).filter(v=>+v>0).length}]));
  const out={ready:S.length===2&&F.length>=2,swingers:S.map(x=>row.get(x.p.id)),field:F.length,teams:nT,front:cF/100,back:cB/100,net,pct,holes:[],settled:0,open:0,waiting:[]};
  const fin=()=>{ out.rows=[...row.values()].map(r=>Object.assign(r,{amt:r.c/100,frontAmt:r.cF/100,backAmt:r.cB/100})).sort((a,b)=>(b.swinger-a.swinger)||b.c-a.c||a.name.localeCompare(b.name)); return out; };
  if(!out.ready) return fin();
  const started=F.filter(x=>row.get(x.p.id).n>0), nS=started.length*(started.length-1)/2, add=(r,c,h)=>{ r.c+=c; if(h<=9) r.cF+=c; else r.cB+=c; };
  for(let h=1;h<=18;h++){ const st=h<=9?cF:cB, a=val(S[0],h), b=val(S[1],h), H={hole:h,stake:st/100,a,b,ball:a==null||b==null?null:Math.min(a,b),won:0,lost:0,tied:0,open:nS,amt:0}; out.holes.push(H);
    if(H.ball==null){ out.open+=nS; continue; }
    const have=started.map(x=>({r:row.get(x.p.id),v:val(x,h)})).filter(x=>x.v!=null);
    for(let i=0;i<have.length;i++) for(let j=i+1;j<have.length;j++){ const m=Math.min(have[i].v,have[j].v), X=have[i].r, Y=have[j].r;
      if(m<H.ball){ H.lost++; X.won++; Y.won++; add(X,st,h); add(Y,st,h); }            /* the pair beat the swingers */
      else if(m>H.ball){ H.won++; X.lost++; Y.lost++; add(X,-st,h); add(Y,-st,h); }    /* the swingers beat the pair */
      else { H.tied++; X.tied++; Y.tied++; } }
    const n=have.length*(have.length-1)/2, c=(H.won-H.lost)*st; H.open=Math.max(0,nS-n); H.amt=c/100; out.settled+=n; out.open+=H.open;
    for(const x of S){ const r=row.get(x.p.id); r.won+=H.won; r.lost+=H.lost; r.tied+=H.tied; add(r,c,h); } }
  out.waiting=S.concat(started).map(x=>row.get(x.p.id)).filter(r=>r.n<18).map(r=>r.name);
  return fin(); }
const swingStakeTxt=sw=>{ const m=v=>'$'+(Math.abs(v-Math.round(v))<0.005?String(Math.round(v)):(+v).toFixed(2)), f=+((sw||{}).front)||0, b=+((sw||{}).back)||0; return f===b?`${m(f)} a hole`:`${m(f)} a hole on the front · ${m(b)} on the back`; };
/* a published Swing competition → its result (the phones and the hub read the same sum) */
const swingOfComp=(pub,comp,scores)=>swingResult(Object.assign({},pub,{noPar3:!!comp.noPar3}),scores,Object.assign({},comp.swing||{},{players:comp.players,allow:comp.allow&&comp.allow['*']!=null?comp.allow['*']:null}));
/* what The Swing pays: one signed figure a player (plus = collects, minus = owes); every bet nets to zero, so the rows do too */
function swingPayouts(pub,comp,scores){ const R=swingOfComp(pub,comp,scores);
  if(!R.ready) return {kind:'swing',R,rows:[],total:0,lines:[],note:R.swingers.length<2?'the swingers are not picked yet — in the hub':'not enough players in it'};
  if(!R.settled) return {kind:'swing',R,rows:[],total:0,lines:[],note:'no hole is settled yet'};
  const rows=R.rows.filter(r=>r.c).map(r=>({pid:r.id,amount:r.amt,note:(r.swinger?'Swinger · ':'')+`won ${r.won} · lost ${r.lost} · tied ${r.tied}`}));
  const up=R.rows.filter(r=>!r.swinger&&r.c>0), down=R.rows.filter(r=>!r.swinger&&r.c<0), S=(a)=>a.reduce((t,r)=>t+r.c,0)/100;
  const lines=R.swingers.map(r=>({label:'Swinger',txt:r.name,amt:r.amt})); if(up.length) lines.push({label:'The field',txt:`${up.length} up`,amt:S(up)}); if(down.length) lines.push({label:'The field',txt:`${down.length} down`,amt:S(down)});
  return {kind:'swing',R,rows,total:rows.filter(x=>x.amount>0).reduce((t,x)=>t+x.amount,0),lines,note:R.open?`${R.open} bets still open — ${R.waiting.length} card${R.waiting.length===1?'':'s'} not finished`:''}; }
function pubNames(pub){ const m={}; for(const g of pub.groups||[]) for(const p of g.players||[]) m[p.id]=p.name; for(const p of pub.pool||[]) m[p.id]=p.name; return m; }
/* The computed payout of one published competition from the cards, by its own rules (entry × players in = the pot;
   `places` or the usual split; a team Nassau segment by segment; skins pot ÷ skins won or per hole). Returns
   {kind, rows:[{pid,amount,note}], total, lines:[{label,txt,amt}] (what to announce), note (why nothing), standings}.
   Player ids are the event's. The hub's own Pay out drawers do the same sums with editable amounts. */
function compPayouts(pub,comp,scores){
  const total=+comp.total||0, names=pubNames(pub);
  if(comp.kind==='swing') return swingPayouts(pub,comp,scores);
  if(comp.kind==='skins'){ const sk=comp.skins||{}, per=sk.mode==='hole', r=skinsResult(compPub(pub,comp),scores,sk,comp.players);
    const val=per?total/18:(r.total?total/r.total:0), paid=per?val*r.total:(r.total?total:0);
    const lines=r.wins.filter(w=>w.status==='won').map(w=>({label:'Hole '+w.hole,txt:`${w.name} · ${w.score}${sk.net&&w.net!==w.score?' (net '+w.net+')':''}`,amt:val*w.count}));
    if(!r.total) return {kind:'skins',r,val,rows:[],total:0,lines,note:r.pending?'still waiting on a validation hole':per&&r.carried?'no holes won — nothing paid':'no skins today'};
    const rows=splitShares(paid,Object.entries(r.per).map(([pid,n])=>({pid,n}))).map(x=>({pid:x.pid,amount:x.amount,note:`${x.n} ${per?'hole':'skin'}${x.n===1?'':'s'}`}));
    return {kind:'skins',r,val,rows,total:paid,lines,note:r.pending?r.pending+' pending':''}; }
  const cp=compPub(pub,comp), teamy=!!((FORMATS[cp.format]||{}).team)&&(+cp.teamSize||1)>=2;
  if(((FORMATS[comp.format]||{}).team)&&(+comp.teamSize||1)>=2&&!teamy) return {kind:'finish',rows:[],total:0,lines:[],note:comp.teamsBy==='hand'?'teams not picked yet — in the hub':'partners not drawn yet',standings:[]};
  const rows=eventBoard(cp,scores,{sort:cp.scoring,view:'teams'});
  if(cp.format==='match'&&cp.matchScoring==='nassau'&&teamy) return nassauPayouts(pub,comp,rows);
  const order=rows.filter(r=>r.n).map(r=>({name:r.name,pos:r.pos,members:r.team?(r.members||[]):[r.id]}));
  if(!order.length) return {kind:'finish',rows:[],total:0,lines:[],note:'no scores',standings:rows};
  const pcts=(comp.places&&comp.places.length)?comp.places:defaultPcts(order.length);
  const res=splitByFinish(total,order.map((x,i)=>({id:i,name:x.name,pos:x.pos})),pcts), out=[], lines=[], tied=pos=>res.filter(x=>x.pos===pos).length>1;
  res.forEach(r=>{ const u=order[r.id], ps=u.members, cents=Math.round(r.amount*100), each=Math.floor(cents/ps.length); let odd=cents-each*ps.length;
    lines.push({label:(tied(r.pos)?'T':'')+gOrdinal(r.pos),txt:u.name,amt:r.amount,each:ps.length>1?r.amount/ps.length:null});
    ps.forEach(pid=>out.push({pid,amount:(each+(odd-->0?1:0))/100,note:gOrdinal(r.pos)+(tied(r.pos)?' (tied)':'')})); });
  return {kind:'finish',rows:out,total:out.reduce((a,x)=>a+x.amount,0),lines,standings:rows};
}
/* the money on a Nassau, segment by segment: a pair — the losers' stakes to the winners, a tie is a push; a field — the pool
   (every player's stake) to the side with the lowest total, tied sides sharing, everyone tied a push; an unfinished bet gives
   the stake back. pays: member id → {amount, notes}. Shared by the phones' Finish tab and the hub's Settle the match drawer. */
function nassauSettle(st,M,memberIds){ const pays=new Map(), lines=[], add=(pid,amt,note)=>{ const x=pays.get(pid)||{amount:0,notes:[]}; x.amount+=amt; x.notes.push(note); pays.set(pid,x); }, ids=memberIds||(r=>r.members||[]);
  for(const m of M) for(const [k,label] of [['front','Front nine'],['back','Back nine'],['total','The 18']]){ const s=+st[k]||0; if(!s) continue; const seg=m[k];
    if(m.field){ const all=m.sides.flatMap(ids), pool=s*all.length;
      if(!seg.done){ lines.push({label,txt:`${m.sides.length} sides · not finished`,amt:0}); all.forEach(pid=>add(pid,s,label+' · open, stake back')); continue; }
      const W=seg.winners.flatMap(ids); if(W.length>=all.length){ lines.push({label,txt:'Everyone tied — a push',amt:0}); all.forEach(pid=>add(pid,s,label+' · tied')); continue; }
      const pcts=Array.isArray(st.places)&&st.places.length>1?st.places:null;
      if(pcts&&seg.order){ const res=splitByFinish(pool,seg.order.map((o,i)=>({id:i,name:o.row.name,pos:o.pos})),pcts); const tiedAt=p=>res.filter(x=>x.pos===p).length>1;
        res.forEach(x=>{ const o=seg.order[x.id], mem=ids(o.row); if(!mem.length||!(x.amount>0)) return; const cents=Math.round(x.amount*100), each=Math.floor(cents/mem.length); let odd=cents-each*mem.length; lines.push({label:label+' · '+(tiedAt(x.pos)?'T':'')+gOrdinal(x.pos),txt:o.row.name,amt:x.amount}); mem.forEach(pid=>add(pid,(each+(odd-->0?1:0))/100,`${label} · ${gOrdinal(x.pos)}${tiedAt(x.pos)?' (tied)':''}`)); }); continue; }
      const each=Math.round(pool*100/W.length)/100, names=seg.winners.map(r=>r.name).join(' and '), byTxt=seg.winners.length>1?'tied for the low total — share':`by ${seg.by} stroke${seg.by===1?'':'s'}`;
      lines.push({label,txt:`${names} ${byTxt}`,amt:pool}); W.forEach(pid=>add(pid,each,`${label} · ${seg.winners.length>1?'tied low — shared':'won '+byTxt}`)); continue; }
    const a=ids(m.A), b=ids(m.B), pool=s*(a.length+b.length);
    if(!seg.done){ lines.push({label,txt:`${m.A.name} vs ${m.B.name} · not finished`,amt:0}); a.concat(b).forEach(pid=>add(pid,s,label+' · open, stake back')); continue; }
    if(seg.up===0){ lines.push({label,txt:(m.by==='strokes'?'Tied':'Halved')+' — a push',amt:0}); a.concat(b).forEach(pid=>add(pid,s,label+' · '+(m.by==='strokes'?'tied':'halved'))); continue; }
    const W=seg.up>0?a:b, each=Math.round(pool*100/W.length)/100, byTxt=m.by==='strokes'?`by ${Math.abs(seg.up)} stroke${Math.abs(seg.up)===1?'':'s'}`:`${Math.abs(seg.up)} up`;
    lines.push({label,txt:`${(seg.up>0?m.A:m.B).name} ${byTxt}`,amt:pool}); W.forEach(pid=>add(pid,each,`${label} · won ${byTxt}`)); }
  return {lines,pays}; }
function nassauPayouts(pub,comp,rows){
  const st=Object.assign({front:5,back:5,total:10},comp.nassau||{}), M=nassauSegments(rows); st.places=(comp.places||[]).slice();
  if(!M.length) return {kind:'nassau',rows:[],total:0,lines:[],note:'no match yet',standings:rows};
  const {lines,pays}=nassauSettle(st,M);
  const out=[...pays.entries()].filter(([,x])=>x.amount>0).map(([pid,x])=>({pid,amount:Math.round(x.amount*100)/100,note:x.notes.join(' · ')}));
  return {kind:'nassau',rows:out,total:out.reduce((a,x)=>a+x.amount,0),lines,standings:rows};
}
/* who put in what, who pulled out what, and who pays whom: from the published competitions (entry × players in, plus
   the game's extras and its hand-tallied pots) and the recorded payouts {compId:{rows}} */
function wrapMoney(pub,recorded){
  const G=pub.game||{}, names=pubNames(pub), inn={}, out={};
  for(const c of (pub.comps||[]).concat(G.others||[])) for(const pid of c.players||[]) inn[pid]=(inn[pid]||0)+(+c.entry||0);
  for(const [pid,x] of Object.entries(G.extras||{})) inn[pid]=(inn[pid]||0)+(+x||0);
  for(const c of Object.values(recorded||{})) for(const r of c.rows||[]) out[r.pid]=(out[r.pid]||0)+(+r.amount||0);
  const rows=[...new Set([...Object.keys(inn),...Object.keys(out)])].map(pid=>({pid,name:names[pid]||'—',inn:inn[pid]||0,out:out[pid]||0})).map(r=>Object.assign(r,{net:Math.round((r.out-r.inn)*100)/100})).sort((a,b)=>b.net-a.net||a.name.localeCompare(b.name));
  const S=(a,f)=>a.reduce((t,x)=>t+f(x),0);
  return {rows,inn:S(rows,r=>r.inn),out:S(rows,r=>r.out),transfers:settleUp(rows)};
}
