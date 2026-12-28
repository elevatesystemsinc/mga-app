/* =====================================================================
   Club Hub — Tournament rounds & results. A tournament declares its rounds (one or more per day, each with a
   format: e.g. Saturday scramble/shamble split, Sunday best ball); one button builds the scoring events from the
   field (teams come across as the teams, flights copy from the first round); results total the rounds to decide
   the winners overall and per flight, and can be sent to the Calcutta as finishes.
   Flights are set once per tournament (combined Handicap Index, the partner cap applied) and pushed to every
   round's event; day-one groups are built by combined handicap, later days are paired by the standings so far.
   t.rounds=[{id,day,name,format,front,back,teamSize,count,countPattern,scoring,eventId}], t.resultsBasis,
   t.flights={count,names,of:{unitKey:flight},basis:'index',unit,groupSize,perGroup,plan:{flight:{course,start,first,gap,hole}}}
   ===================================================================== */
TT.splice((TT.findIndex(x=>x[0]==='checkin')>=0?TT.findIndex(x=>x[0]==='checkin'):TT.findIndex(x=>x[0]==='field'))+1,0,['rounds','Rounds & results']);
TT.splice(TT.findIndex(x=>x[0]==='rounds')+1,0,['skins','Skins payouts']);   /* shown only while a round carries a skins competition (tournamentTabs) */
view.rflight='';
const tournamentRounds=t=>{ t.rounds=t.rounds||[]; return t.rounds; };
const roundEvent=r=>r&&r.eventId?golfData().events.find(e=>e.id===r.eventId):null;
const roundDate=(t,day)=>{ const d=parseD(t.startDate); if(!d) return ''; const x=addDays(d,day); return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`; };
const roundLabel=(t,r)=>r.name||`${dayLabel(t,r.day).split(' · ')[0]} · ${formatSummary(r)}`;
function defaultRounds(t){ const n=Math.max(1,t.days||1), ts=t.teamSize||1;
  return Array.from({length:n},(_,day)=>Object.assign({id:uid(),day,name:'',front:'scramble',back:'shamble',scoring:'net',eventId:''},engineFrom(catalogById(ts>=2?'bestball':'stroke'),ts,1))); }
/* the round's format fields, pushed onto its event */
const ROUND_KEYS=['game','format','front','back','teamSize','count','countPattern','quotaBase','cap','matchScoring','matchForm','matchBy','scoring','noPar3','points','teamHoles'];   // teamHoles: holes with one team score whatever the nine's format (Event details)
function roundToEvent(r,ev){ ROUND_KEYS.forEach(k=>{ ev[k]=r[k]; }); if(!ev.allow) ev.allow={}; }

function tRounds(el,t){
  const rs=tournamentRounds(t).slice().sort((a,b)=>a.day-b.day), missing=rs.filter(r=>!roundEvent(r));
  const R=tournamentResults(t,t.resultsBasis||'net');
  rs.forEach(r=>{ const ev=roundEvent(r); if(ev&&CLOUD&&sessionOK&&!golfScores[ev.id]) setTimeout(()=>loadScores(ev),0); publishIfChanged(ev); });
  const rrow=r=>{ const ev=roundEvent(r), n=ev?evPlayers(ev).length:0;
    return `<div class="tr click" data-rnd="${r.id}" style="grid-template-columns:110px minmax(0,1.6fr) minmax(0,1fr) 120px 40px"><span><b>${esc(dayLabel(t,r.day).split(' · ')[0])}</b><br><small class="muted">${esc(dayShort(t,r.day))}</small></span><div class="cell2"><b class="trunc">${esc(roundLabel(t,r))}</b><small>${esc(formatSummary(r))} · ${r.scoring==='net'?'net':'gross'}${ev?evSideList(ev).map(k=>' · '+esc(k.name.toLowerCase())).join(''):''}${r.onlyQ&&(t.fieldQuestions||[]).some(q=>q.key===r.onlyQ)?' · '+esc((t.fieldQuestions||[]).find(q=>q.key===r.onlyQ).short||qShort((t.fieldQuestions||[]).find(q=>q.key===r.onlyQ).label))+' players only':''}</small></div>
      <span class="muted" style="font-size:13px">${ev?`${n} players · ${ev.groups.length} groups${ev.flights&&ev.flights.count?' · '+ev.flights.count+' flights':''}`:'Building the scoring event…'}</span><span>${ev?evStatusChip(ev):'<span class="chip">Building…</span>'}</span><span class="ib">${I.edit}</span></div>`; };
  const firstDay=rs.length?Math.min(...rs.map(x=>x.day)):0;
  const act=r=>{ const ev=roundEvent(r); if(!ev) return ''; const first=rs.find(x=>roundEvent(x)&&x!==r), earlier=rs.some(x=>x.day<r.day&&roundEvent(x)), hasF=t.flights&&t.flights.count;
    return `<div class="tr" style="grid-template-columns:110px minmax(0,1fr)"><span></span><div class="actions"><button class="btn sm${ev.groups.length?'':' pri'}" data-rgo="${r.id}">${ev.groups.length?'Flights, teams & groups':'Set up: flights, teams & groups'}</button>
      ${ev.status==='live'?`<button class="btn sm" data-rlive="${r.id}" data-on="0">Turn live scoring off</button>`:ev.status==='final'?`<button class="btn sm" data-rlive="${r.id}" data-on="1">Reopen scoring</button>`:ev.groups.length?`<button class="btn sm${isToday(ev.date)?' pri':''}" data-rlive="${r.id}" data-on="1">Turn live scoring on</button>`:''}
      ${hasF&&!ev.flights.count?`<button class="btn sm" data-raf="${r.id}">Apply flights</button>`:''}
      ${r.day===firstDay||!earlier?'':`<button class="btn sm${ev.groups.length?'':' pri'}" data-rbs="${r.id}">${ev.groups.length?'Re-pair by standings':'Pair by standings'}</button>`}
      ${first&&roundEvent(first).groups.length&&!ev.groups.length?`<button class="btn sm" data-rcg="${r.id}">Copy groups from ${esc(dayLabel(t,first.day).split(' · ')[0])}</button>`:''}</div></div>`; };
  const flights=[...new Set(R.list.map(u=>u.flight).filter(Boolean))].sort();
  if(view.rflight&&!flights.includes(view.rflight)) view.rflight='';
  const shown=view.rflight?R.list.filter(u=>u.flight===view.rflight):R.list;
  const cols=`grid-template-columns:48px minmax(0,1.8fr) 60px repeat(${R.rounds.length},88px) 96px`;
  const cell=(u,r)=>{ const x=u.rounds[r.id]; if(!x||!x.n) return '<span class="r muted">—</span>'; return `<span class="r"${x.groupId?` data-rcard="${r.id}|${esc(x.groupId)}|${esc(x.pid)}" title="Open the scorecard" style="cursor:pointer;text-decoration:underline dotted"`:''}>${esc(x.txt)}${x.complete?'':`<br><small class="muted">thru ${esc(x.thru)}</small>`}</span>`; };
  el.innerHTML=`<div class="card" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">Rounds</h2><span class="muted">${t.days} day${t.days>1?'s':''} · ${t.teamSize>1?t.teamSize+'-player teams':'individual'} · the field’s ${t.field.length} players</span></div>
      <div class="actions">${rs.length?'':`<button class="btn" id="rndSuggest">Suggest rounds</button>`}${rs.length?`<button class="btn" id="rndRules">Rules sheet</button>`:''}${rs.some(r=>roundEvent(r)&&roundEvent(r).groups.length)?`<button class="btn" id="rndMail">E-mail pairings & rules</button>`:''}<button class="btn" id="rndAdd">${I.plus}Add round</button>${missing.length?`<button class="btn pri" id="rndBuild"${t.field.length?'':' disabled'}>Create scoring event${missing.length>1?'s':''} (${missing.length})</button>`:''}</div></div>
    ${rs.length?`<div class="tw"><div class="t" style="min-width:680px">${rs.map(r=>rrow(r)+act(r)).join('')}</div></div>`:`<div class="empty"><b>No rounds yet</b><span>Declare each day’s format — for example Saturday front nine scramble / back nine shamble, Sunday best ball — each gets a live scoring event the moment it exists. Results below total the rounds.</span></div>`}
    ${!t.field.length&&rs.length?'<div class="banner">Every round has its scoring event. Add the field and the players flow into it as they sign up.</div>':''}
    ${(()=>{ const evs=rs.map(roundEvent).filter(Boolean), off=evs.filter(e=>scoringIsOff(e)&&e.groups.length), today=off.filter(e=>isToday(e.date)); if(!off.length) return ''; return `<div class="banner" id="rndOff"${today.length?' style="border-color:#C9A227"':''}>${today.length?`<b>Live scoring is off and ${today.length===1?'this round is':'these rounds are'} today.</b> `:'<b>Live scoring is off.</b> '}Anyone who opens the scoring link reads “Live scoring is not active yet for this event.” Turn it on from the round when it is ready to start — the link, the group IDs and the QR codes stay the same.</div>`; })()}</div>
  ${flightsCard(t)}
  <div class="card" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">Results</h2><span class="muted">${R.rounds.length?`${R.rounds.length} round${R.rounds.length>1?'s':''} totalled${R.unit==='strokes'?' by '+(t.resultsBasis||'net')+' score to par':R.unit==='points'?' by points':R.unit==='holes'?' by holes up':R.unit==='match'?' by match points':''}${R.final?' · <b>Final</b>':R.rounds.length?' · live':''}`:'Results appear once scoring events exist.'}</span></div>
      <div class="actions">${R.unit==='strokes'?`<div class="seg">${['gross','net'].map(b=>`<button class="${(t.resultsBasis||'net')===b?'on':''}" data-rb="${b}">${b==='net'?'Net':'Gross'}</button>`).join('')}</div>`:''}${flights.length?`<div class="seg">${['',...flights].map(f=>`<button class="${view.rflight===f?'on':''}" data-rf="${f}">${f?'Flight '+f:'All'}</button>`).join('')}</div>`:''}${R.list.length?`<button class="btn sm" id="rndPdf">Results sheet (PDF)</button>`:''}${R.list.length&&t.calcutta&&(t.calcutta.lots||[]).length?`<button class="btn sm" id="rndCalc">Send finishes to Calcutta</button>`:''}</div></div>
    ${R.mixed?'<div class="banner">These rounds use different scoring units (strokes, points…), so there is no combined total — each round is shown on its own.</div>':''}
    ${R.list.length?`<div class="tw"><div class="t" style="min-width:${520+R.rounds.length*88}px"><div class="tr th" style="${cols}"><span>Pos</span><span>${R.list[0].isTeam?'Team':'Player'}</span><span>Flt</span>${R.rounds.map(r=>`<span class="r">${esc(dayLabel(t,r.day).split(' · ')[0].slice(0,3))}${rs.filter(x=>x.day===r.day).length>1?' '+(rs.filter(x=>x.day===r.day).indexOf(r)+1):''}</span>`).join('')}<span class="r">Total</span></div>
      ${shown.map(u=>`<div class="tr num" style="${cols}"><b>${view.rflight?u.flightPosTxt:u.posTxt}</b><div class="cell2"><b class="trunc">${esc(u.name)}</b>${u.complete?'':`<small>${u.played} of ${R.rounds.length} rounds</small>`}</div><span class="muted">${esc(u.flight||'')}</span>${R.rounds.map(r=>cell(u,r)).join('')}<b class="r ${R.unit==='strokes'&&u.total<0?'pos':''}" style="font-size:15px">${R.mixed?'—':esc(u.totalTxt)}</b></div>`).join('')}</div></div>`
    :R.rounds.length?'<div class="empty"><span>No scores yet.</span></div>':''}</div>`;
  const sg=$('rndSuggest'); if(sg) sg.onclick=()=>{ t.rounds=defaultRounds(t); persist(); render(); toast(`${t.rounds.length} round${t.rounds.length>1?'s':''} suggested — adjust the formats, then create the events`); };
  $('rndAdd').onclick=()=>editRound(t,null); const bd=$('rndBuild'); if(bd) bd.onclick=()=>createRoundEvents(t);
  el.querySelectorAll('[data-rnd]').forEach(x=>x.onclick=()=>editRound(t,tournamentRounds(t).find(r=>r.id===x.dataset.rnd)));
  el.querySelectorAll('[data-rcard]').forEach(c=>c.onclick=e=>{ e.stopPropagation(); const [rid,gid,pid]=c.dataset.rcard.split('|'); const ev=roundEvent(tournamentRounds(t).find(r=>r.id===rid)); const grp=ev&&(ev.groups||[]).find(g=>g.id===gid); if(ev&&grp) viewCard(ev,grp,pid); });
  el.querySelectorAll('[data-rlive]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); const ev=roundEvent(tournamentRounds(t).find(r=>r.id===b.dataset.rlive)); if(ev&&setScoring(ev,b.dataset.on==='1')) render(); });
  el.querySelectorAll('[data-rgo]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); const ev=roundEvent(tournamentRounds(t).find(r=>r.id===b.dataset.rgo)); view.geid=ev.id; view.getab=evNextStep(ev); go('golf'); loadScores(GEV()); });
  el.querySelectorAll('[data-raf]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); const ev=roundEvent(tournamentRounds(t).find(r=>r.id===b.dataset.raf)); applyFlights(t,ev); golfSave(ev); render(); toast('Flights applied'); });
  el.querySelectorAll('[data-rbs]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); pairByStandings(t,tournamentRounds(t).find(r=>r.id===b.dataset.rbs)); });
  wireFlightsCard(el,t);
  const pdf=$('rndPdf'); if(pdf) pdf.onclick=()=>resultsPDF(t);
  { const a=$('rndRules'); if(a) a.onclick=e=>{ e.stopPropagation(); sheetAsk(a,t); }; const b=$('rndMail'); if(b) b.onclick=()=>emailFieldDrawer(t); }
  el.querySelectorAll('[data-rcg]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); copyRoundSetup(t,tournamentRounds(t).find(r=>r.id===b.dataset.rcg),true); });
  el.querySelectorAll('[data-rb]').forEach(b=>b.onclick=()=>{ t.resultsBasis=b.dataset.rb; persist(); render(); });
  el.querySelectorAll('[data-rf]').forEach(b=>b.onclick=()=>{ view.rflight=b.dataset.rf; render(); });
  const sc=$('rndCalc'); if(sc) sc.onclick=()=>sendFinishesToCalcutta(t,R);
}
function editRound(t,r){
  const days=Array.from({length:t.days||1},(_,i)=>[i,dayLabel(t,i)]), ts=t.teamSize||1, ev=roundEvent(r);
  const cur=r||{day:tournamentRounds(t).length%(t.days||1),name:'',format:ts>=2?'bestball':'stroke',front:'scramble',back:'shamble',teamSize:ts,count:1,countPattern:'',scoring:'net'};
  openDrawer({kicker:t.name,title:r?'Round':'Add round',
    body:pair(field('Day','rdD',cur.day,{type:'select',options:days}),field('Name (optional)','rdN',cur.name,{ph:'e.g. Saturday · Scramble / Shamble'}))+
      `<div class="fld"><span class="lbl">Game</span><select class="inp" id="rdF">${gameOptions(cur.game||catalogOf(cur).id)}</select></div>
       <div id="rdSplit" style="display:${cur.format==='split'?'grid':'none'};grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">${field('Front nine (1–9)','rdFr',cur.front,{type:'select',options:TEAM_FORMATS.map(f=>[f,FORMAT_LABEL[f]])})}${field('Back nine (10–18)','rdBk',cur.back,{type:'select',options:TEAM_FORMATS.map(f=>[f,FORMAT_LABEL[f]])})}</div>
       <div id="rdTeam" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">${field('Team size','rdTS',cur.teamSize||ts,{type:'select',options:[2,3,4,5,6].map(n=>[n,n+' players'])})}${field('Balls that count','rdCnt',cur.count||1,{type:'select',options:[1,2,3,4,5].map(n=>[n,'Best '+n])})}</div>
       <div class="fld" id="rdWzBox" hidden><span class="lbl">Balls that count, hole by hole</span><select class="inp" id="rdWz" data-cur="${waltzOf(cur.countPattern)?waltzOf(cur.countPattern).id:''}"></select></div>
       <p class="hint" id="rdHint"></p><div id="rdPts"></div>`+field('Scored','rdSc',cur.scoring||'net',{type:'select',options:[['net','Net (handicaps)'],['gross','Gross']]})+noPar3Box('rdNP3',cur.noPar3)+
      ((t.fieldQuestions||[]).length?field('Who plays this round','rdQ',cur.onlyQ||'',{type:'select',options:[['','Everyone in the field']].concat((t.fieldQuestions||[]).map(q=>[q.key,'Those who said yes to: '+q.label])),hint:'A morning and an afternoon session can be two rounds of one tournament, each for the players who signed up for it.'}):'')+
      (ev?`<p class="hint">Changes apply to its scoring event too (${esc(ev.name)}). Allowances are edited on the event.</p>`:`<p class="hint">${ts>=2?`Teams come from the field (${ts} players).`:'An individual tournament: team formats form teams in the groups.'}</p>`),
    wire:x=>{ const PT=clone(cur.points||{}); x._pts=PT; const upd=()=>{ const C=catalogById(x.querySelector('#rdF').value)||catalogById('stroke'), f=C.engine.format, sizes=C.sizes||null, team=!!sizes||f==='split'; x.querySelector('#rdSplit').style.display=f==='split'?'grid':'none'; x.querySelector('#rdTeam').style.display=team?'grid':'none'; { const wz=x.querySelector('#rdWz'), was=wz.value||wz.dataset.cur; x.querySelector('#rdWzBox').hidden=!C.variants; wz.innerHTML=variantOptions(C,was); }
        const tsSel=x.querySelector('#rdTS'); [...tsSel.options].forEach(o=>{ o.hidden=sizes?!sizes.includes(+o.value):false; });
        if(C.engine.teamSize){ tsSel.value=C.engine.teamSize; tsSel.disabled=true; } else if(ts>=2&&sizes&&sizes.includes(ts)){ tsSel.value=ts; tsSel.disabled=true; } else { tsSel.disabled=false; if(sizes&&!sizes.includes(+tsSel.value)) tsSel.value=sizes[0]; }
        const n=+tsSel.value, sc=f==='split'?splitCounts(x.querySelector('#rdFr').value,x.querySelector('#rdBk').value):[]; x.querySelector('#rdCnt').parentElement.style.display=C.count||sc.length?'':'none'; cntLabel(x.querySelector('#rdCnt'),sc); [...x.querySelector('#rdCnt').options].forEach(o=>{ o.disabled=+o.value>=n; }); if(+x.querySelector('#rdCnt').value>=n) x.querySelector('#rdCnt').value=1;
        x.querySelector('#rdHint').textContent=f==='split'?'Front nine and back nine are scored with different team formats; both count toward the round.':C.variants?'Team against team. '+waltzText(variantOf(C,x.querySelector('#rdWz').value).countPattern,!!C.engine.all918,n):(C.desc||'');
        const pe=x.querySelector('#rdPts'); if(!POINT_FORMATS.includes(f)){ pe.innerHTML=''; delete pe.dataset.f; } else if(pe.dataset.f!==f){ pe.dataset.f=f; pe.innerHTML=pointsEditor('rdPt',f,PT[f]); pe.querySelectorAll('input').forEach(i=>i.oninput=()=>{ const t=readPoints(pe,'rdPt',f); if(t) PT[f]=t; else delete PT[f]; }); wirePointsReset(pe,'rdPt',f); } };
      ['#rdF','#rdTS','#rdFr','#rdBk','#rdWz'].forEach(id=>x.querySelector(id).onchange=upd); upd(); },
    save:()=>{ const C=catalogById(fv('rdF'))||catalogById('stroke'), E=engineFrom(C,+fv('rdTS'),+fv('rdCnt'),fv('rdWz')); if(E.format==='split'){ if(fv('rdFr')===fv('rdBk')){ toast('Front and back use the same format — pick it as the game instead'); return false; } E.teamSize=+fv('rdTS')||2; if(!splitCounts(fv('rdFr'),fv('rdBk')).length) E.count=1; }
      const d=Object.assign({day:+fv('rdD')||0,name:fv('rdN'),front:fv('rdFr'),back:fv('rdBk'),scoring:fv('rdSc'),onlyQ:$('rdQ')?fv('rdQ'):''},E,{noPar3:$('rdNP3').checked,points:clone($('dBody')._pts||{})});
      if(r){ Object.assign(r,d); const e=roundEvent(r); if(e){ roundToEvent(r,e); e.date=roundDate(t,r.day)||e.date; golfSave(e); } } else tournamentRounds(t).push(Object.assign({id:uid(),eventId:''},d)); },
    del:r?()=>{ const e=roundEvent(r); if(e&&!confirm(`Remove this round? Its scoring event (${e.name}) stays in Golf.`)) return false; t.rounds=t.rounds.filter(x=>x!==r); }:null,delLabel:'Remove round'});
}
/* build the scoring events: one per round without one, field imported with its teams, later days copying the first day's flights */
/* Every tournament has live scoring from the start: rounds exist as soon as the tournament does, each round has its
   scoring event (open), and the field flows into the events as it changes. ensureTournamentScoring runs on every
   render of a tournament and returns true when it changed something (the caller persists). */
function buildRoundEvent(t,r,rs){
  const G=golfData();
  let slug=slugify(`${t.name}-${t.season}-d${r.day+1}`), n=2; while(G.events.some(e=>e.slug===slug)) slug=slugify(`${t.name}-${t.season}-d${r.day+1}`)+'-'+(n++);
  const ev={id:uid(),status:'draft',name:`${t.name} · ${dayLabel(t,r.day).split(' · ')[0]}${rs.filter(x=>x.day===r.day).length>1?' · '+formatSummary(r):''}`,date:roundDate(t,r.day),defaultTee:t.hcpTee||'White',defaultCourse:t.course||homeCourseId(),slug,tournamentId:t.id,allow:{},groups:[],pool:[],flights:{count:0,names:[]},createdAt:new Date().toISOString(),roundId:r.id};
  roundToEvent(r,ev);
  G.events.push(ev); r.eventId=ev.id;
  if(t.flights&&t.flights.count) applyFlights(t,ev); else { const first=rs.map(roundEvent).find(e=>e&&e!==ev&&e.flights&&e.flights.count); if(first) copyFlightsInto(first,ev); }
  return ev;
}
/* field → event: new players join the pool with their team; team codes follow the field; players who left the field
   leave the event unless they already have scores */
function syncRoundEvent(t,ev){
  const r0=(t.rounds||[]).find(x=>x.id===ev.roundId), q=r0&&r0.onlyQ&&(t.fieldQuestions||[]).some(x=>x.key===r0.onlyQ)?r0.onlyQ:'';   // a round for the players who said yes to a sign-up question (Stag Day's morning and afternoon)
  const fieldIn=q?t.field.filter(fp=>yes((fp.answers||{})[q])):t.field;
  const inField=new Map(fieldIn.map(fp=>[fp.memberId,fp])), team=fp=>(t.teamSize||1)>1?'T'+(fp.team||0):''; let changed=false;
  const have=new Set(evPlayers(ev).map(x=>x.p.memberId).filter(Boolean));
  for(const fp of fieldIn){ if(!fp.memberId||have.has(fp.memberId)) continue; const m=memberById(fp.memberId);
    ev.pool.push({id:uid(),memberId:fp.memberId,name:m?memberName(m):(fp.name||'Player'),tee:ev.defaultTee||'White',set:'M',team:team(fp),index:'',flight:''}); have.add(fp.memberId); changed=true; }
  for(const {p,grp} of evPlayers(ev)){ if(!p.memberId) continue; const fp=inField.get(p.memberId);
    if(fp){ if(p.team!==team(fp)){ p.team=team(fp); changed=true; } }
    else { removeEventPlayer(ev,p.id); changed=true; } }   // left the field → off the leaderboard and live scoring, scores and all
  if(changed) ev.groups=ev.groups.filter(g=>g.players.length||!ev.groups.some(o=>o!==g&&o.players.length));
  return changed;
}
function ensureTournamentScoring(t){
  if(!t.rounds||!t.rounds.length){ if(isPast(t)) return false; t.rounds=defaultRounds(t); }   // finished tournaments without rounds stay as they are
  const rs=tournamentRounds(t).slice().sort((a,b)=>a.day-b.day); let changed=false;
  for(const r of rs){ let ev=roundEvent(r); if(!ev){ ev=buildRoundEvent(t,r,rs); changed=true; }
    if(syncRoundEvent(t,ev)||!ev._pub){ publishEvent(ev); changed=changed||!ev._pub; } }
  return changed;
}
function createRoundEvents(t){
  const before=tournamentRounds(t).filter(r=>roundEvent(r)).length, ch=ensureTournamentScoring(t), made=tournamentRounds(t).filter(r=>roundEvent(r)).length-before;
  if(ch) persist(); render();
  toast(made?`${made} scoring event${made===1?'':'s'} created — set the flights, teams and groups from each round`:'Every round already has its event'+(ch?' · field updated':''));
}
function copyFlightsInto(from,to){
  to.flights=clone(from.flights); const fl=new Map(evPlayers(from).map(x=>[x.p.memberId,x.p.flight])); evPlayers(to).forEach(x=>{ if(x.p.memberId&&fl.has(x.p.memberId)) x.p.flight=fl.get(x.p.memberId)||''; });
}
function copyRoundSetup(t,r,groups){
  const ev=roundEvent(r), from=tournamentRounds(t).slice().sort((a,b)=>a.day-b.day).map(roundEvent).find(e=>e&&e!==ev&&(groups?e.groups.length:e.flights.count)); if(!ev||!from) return;
  if(groups&&ev.groups.length&&!confirm('Replace this round’s groups with the earlier round’s pairings?')) return;
  copyFlightsInto(from,ev);
  if(groups){ const byM=new Map(evPlayers(ev).map(x=>[x.p.memberId,x.p])); const used=new Set();
    ev.groups=from.groups.map(g=>({id:uid(),code:newCode({groups:[]}),label:g.label,course:g.course,startHole:g.startHole,teeTime:g.teeTime||'',players:g.players.map(p=>byM.get(p.memberId)).filter(p=>p&&!used.has(p.id)&&used.add(p.id)).map(p=>({...p}))})).filter(g=>g.players.length);
    const inG=new Set(ev.groups.flatMap(g=>g.players.map(p=>p.id))); ev.pool=ev.pool.filter(p=>!inG.has(p.id)); }
  golfSave(ev); render(); toast(groups?'Flights and groups copied':'Flights copied');
}
/* total the rounds: per team (or player) the per-round value in the rounds' unit, ranked overall and per flight */
function tournamentResults(t,basis){
  const rs=tournamentRounds(t).filter(roundEvent).sort((a,b)=>a.day-b.day), units=new Map(), kinds=[];
  rs.forEach(r=>{ const ev=roundEvent(r), pub=publicEvent(ev), unit=unitOf(pub); kinds.push(unit);
    const rows=eventBoard(pub,scoresFor(ev),{sort:basis}), pl=new Map(evPlayers(ev).map(x=>[x.p.id,x.p]));
    rows.forEach(row=>{ const key=row.team?row.id:((pl.get(row.id)||{}).memberId||row.id); let u=units.get(key); if(!u){ u={key,name:row.name,flight:row.flight||'',isTeam:!!row.team,rounds:{}}; units.set(key,u); } if(row.flight&&!u.flight) u.flight=row.flight;
      const val=unit==='strokes'?(basis==='net'&&row.netToPar!=null?row.netToPar:row.toPar):unit==='points'?row.pts:unit==='holes'?row.holesUp:row.pts;
      u.rounds[r.id]={unit,val,n:row.n,thru:row.thru,complete:row.thru==='F'||!!row.over,gross:row.gross,net:row.net,groupId:row.groupId||'',pid:row.team?((row.members||[])[0]||''):row.id,txt:unit==='strokes'?toParTxt(val):unit==='match'?row.status:((unit==='holes'&&val>0?'+':'')+val)}; }); });
  const unit=kinds.length?(new Set(kinds).size>1?'mixed':kinds[0]):'', mixed=unit==='mixed';
  const every=[...units.values()].map(u=>{ const played=rs.filter(r=>u.rounds[r.id]&&u.rounds[r.id].n>0); const total=played.reduce((a,r)=>a+u.rounds[r.id].val,0);
    return Object.assign(u,{played:played.length,total,complete:played.length===rs.length&&played.every(r=>u.rounds[r.id].complete),totalTxt:unit==='strokes'?toParTxt(total):unit==='holes'&&total>0?'+'+total:String(total)}); });
  const waiting=every.filter(u=>!u.complete).map(u=>({key:u.key,name:u.name,isTeam:u.isTeam,played:u.played})), list=every.filter(u=>u.played);   /* waiting = on a round's board without a finished card in every round */
  const key=u=>mixed?0:unit==='strokes'?u.total:-u.total;
  list.sort((a,b)=>key(a)-key(b)||b.played-a.played||a.name.localeCompare(b.name));
  const rank=(arr,prop)=>{ let pos=0,prev=null; arr.forEach((u,i)=>{ const k=key(u)*1000+(rs.length-u.played); if(prev===null||k!==prev){ pos=i+1; prev=k; } u[prop]=pos; }); arr.forEach(u=>{ u[prop+'Txt']=(arr.filter(x=>x[prop]===u[prop]).length>1?'T':'')+u[prop]; }); };
  rank(list,'pos'); [...new Set(list.map(u=>u.flight))].forEach(f=>rank(list.filter(u=>u.flight===f),'flightPos'));
  return {rounds:rs,unit,mixed,list,waiting,final:rs.length>0&&rs.every(r=>roundEvent(r).status==='final')};
}
/* finishes per flight → the Calcutta lots' places (teams matched by member) */
function sendFinishesToCalcutta(t,R){
  const c=t.calcutta; if(!c||!(c.lots||[]).length){ toast('No Calcutta lots to send to'); return; }
  const byTeam=new Map(); t.field.forEach(p=>{ const a=byTeam.get('T'+(p.team||0))||[]; a.push(p.memberId); byTeam.set('T'+(p.team||0),a); });
  const lotFor=u=>{ const ids=new Set(u.isTeam?(byTeam.get(u.key)||[]):[u.key]); const names=new Set([...ids].map(id=>nameKey(memberName(memberById(id)))));
    return c.lots.find(l=>[l.m1,l.m2].some(id=>id&&ids.has(id))||[l.p1,l.p2].some(n=>n&&names.has(nameKey(n)))); };
  let set=0, miss=[]; R.list.forEach(u=>{ const l=lotFor(u); if(!l){ miss.push(u.name); return; } l.place=u.flightPos; set++; });
  if(!confirm(`Set finishes for ${set} lot${set===1?'':'s'} from the results${miss.length?` (${miss.length} not matched to a lot: ${miss.slice(0,3).join(', ')}${miss.length>3?'…':''})`:''}? Positions are within each flight${R.final?'':' — results are not final yet'}.`)) return;
  persist(); view.ttab='calcutta'; view.ctab='payouts'; render(); toast(`${set} finishes sent to the Calcutta`);
}

/* ---------- flights, once per tournament ----------
   Units are the field's teams (or players) by combined Handicap Index with the partner cap applied; flights are
   whole groups (two teams a foursome) from lowest combined handicap up, then each flight gets a course and a start. */
function tFlightUnits(t){
  const ts=t.teamSize||1, by=new Map();
  const fake={tournamentId:t.id,groups:[],pool:t.field.map(fp=>({id:'f'+fp.id,memberId:fp.memberId,team:ts>1?'T'+(fp.team||0):'',name:'',index:''}))};
  fake.pool.forEach(p=>{ const e=effIndex(fake,p), k=ts>1?p.team:p.memberId; let u=by.get(k); if(!u){ u={key:k,members:[],val:0,missing:false}; by.set(k,u); }
    u.members.push({memberId:p.memberId,idx:e.idx,raw:e.raw,capped:e.capped}); if(e.idx==null) u.missing=true; else u.val+=e.idx; });
  return [...by.values()].map(u=>Object.assign(u,{val:u.missing?null:Math.round(u.val*10)/10,label:u.members.map(m=>memberName(memberById(m.memberId))||'?').join(' / ')}));
}
/* units per group: four-player groups (the team's size from three up), divided by the size the field's teams really are —
   players who signed up one by one are units of one until the teams are set, whatever the tournament's team size says */
const tFlightPer=(t,units)=>{ const ts=t.teamSize||1, gs=ts>=3?ts:4, sz={}; (units||tFlightUnits(t)).forEach(u=>{ sz[u.members.length]=(sz[u.members.length]||0)+1; });
  const typ=Math.min(gs,+((Object.entries(sz).sort((a,b)=>b[1]-a[1])[0]||[1])[0])||1); return Math.max(1,Math.round(gs/typ)); };
function applyFlightsAll(t){ tournamentRounds(t).forEach(r=>{ const ev=roundEvent(r); if(ev){ applyFlights(t,ev); publishEvent(ev); } }); }
function setTournamentFlights(t,count){
  const units=tFlightUnits(t), ok=units.filter(u=>u.val!=null).sort((a,b)=>a.val-b.val||a.label.localeCompare(b.label)), per=tFlightPer(t,units), ts=t.teamSize||1;
  if(count<=1) ok.push(...units.filter(u=>u.val==null));   // one flight is the whole field: nobody is left out for want of an index
  const n=ok.length, G=Math.floor(n/per), left=n%per, k=Math.max(1,Math.min(count,Math.max(1,G))), base=Math.floor(G/k), extra=G%k, names=[], of={}; let i=0;
  for(let f=0;f<k;f++){ const size=(base+(f<extra?1:0))*per+(f===k-1?left:0); names.push(FLIGHT_NAMES[f]); ok.slice(i,i+size).forEach(u=>{ of[u.key]=FLIGHT_NAMES[f]; }); i+=size; }
  const old=t.flights||{}; t.flights={count:k,names,of,basis:'index',unit:(t.teamSize||1)>1?'team':'player',perGroup:per,groupSize:ts>=3?ts:4,plan:old.plan||{},setAt:new Date().toISOString()}; tFlightPlan(t);
  return {units,missing:k>1?units.filter(u=>u.val==null):[]};
}
function tFlightPlan(t){ const F=t.flights; F.plan=F.plan||{}; (F.names||[]).forEach((n,i)=>{ const p=F.plan[n]=F.plan[n]||{}; if(!p.course){ const C=golfData().courses.map(c=>c.id), first=t.course&&C.includes(t.course)?t.course:(C[0]||'oak'), second=C.find(x=>x!==first)||first; p.course=t.course&&C.includes(t.course)?t.course:i<Math.ceil(F.names.length/2)?first:second; }   /* a tournament with its own course plays every flight there; otherwise the flights split across the club's two */ if(!p.start) p.start='shotgun'; if(!p.first) p.first='08:30'; if(p.gap==null) p.gap=8; if(!p.hole) p.hole=1; }); return F.plan; }
/* push the tournament's flights onto a round's event: names, plan, perGroup and each player's flight */
function applyFlights(t,ev){ const F=t.flights; if(!F||!F.count) return; const plan=tFlightPlan(t), ts=t.teamSize||1;
  ev.flights={count:F.count,names:F.names.slice(),basis:'index',unit:F.unit,groupSize:F.groupSize,perGroup:F.perGroup,courseOf:Object.fromEntries(F.names.map(n=>[n,plan[n].course])),plan:clone(plan)};
  evPlayers(ev).forEach(x=>{ const k=ts>1?x.p.team:x.p.memberId; x.p.flight=F.of[k]||''; }); }
function flightsCard(t){
  const F=t.flights, units=t.field.length?tFlightUnits(t):[], has=F&&F.count, ts=t.teamSize||1, byF=n=>units.filter(u=>F.of[u.key]===n);
  const capped=units.flatMap(u=>u.members).filter(m=>m.capped).length, missing=units.filter(u=>u.val==null).length;
  const plan=has?tFlightPlan(t):{}, per=tFlightPer(t,units), made=ts>1&&units.some(u=>u.members.length>1), one=has&&F.count===1;
  /* a shotgun has a time and nothing else — its holes are assigned on the Groups step; only tee times have a gap and a hole to go off */
  const anyTee=has&&F.names.some(n=>plan[n].start==='tee'), allTee=has&&F.names.every(n=>plan[n].start==='tee'), COLS=`70px minmax(0,1fr) 160px 130px 150px ${anyTee?'80px 70px ':''}64px`;
  const rows=has?F.names.map(n=>{ const us=(one?units.slice():byF(n)).sort((a,b)=>(a.val??999)-(b.val??999)), p=plan[n], tee=p.start==='tee', ng=Math.ceil(us.length/per), withV=us.filter(u=>u.val!=null);
    return `<div class="tr num" style="grid-template-columns:${COLS}"><b>${one?'Everyone':'Flight '+n}</b><div class="cell2"><span>${us.length} ${made?'teams':'players'}${withV.length?' · '+fmtH(withV[0].val,'index')+' – '+fmtH(withV[withV.length-1].val,'index'):''}</span><small><button class="linkbtn" data-fview="${n}" style="color:var(--gold);text-decoration:underline;font-size:12px">who’s in it</button></small></div>
      <select class="inp" data-tfp="${n}|course" aria-label="Flight ${n} course">${courseOptionsHTML(p.course)}</select>
      <select class="inp" data-tfp="${n}|start" aria-label="Flight ${n} start"><option value="shotgun"${!tee?' selected':''}>Shotgun</option><option value="tee"${tee?' selected':''}>Tee times</option></select>
      ${tee?`<input class="inp num" type="time" data-tfp="${n}|first" value="${esc(p.first)}" aria-label="Flight ${n} first tee time">`:`<input class="inp num" type="time" data-tfp="${n}|at" value="${esc(p.at||'')}" aria-label="Flight ${n} shotgun time">`}
      ${anyTee?(tee?`<input class="inp num r" data-tfp="${n}|gap" value="${esc(p.gap)}" inputmode="numeric" aria-label="Flight ${n} gap">
      <select class="inp" data-tfp="${n}|hole" aria-label="Flight ${n} off hole"><option value="1"${+p.hole!==10?' selected':''}>1</option><option value="10"${+p.hole===10?' selected':''}>10</option></select>`:'<span class="muted">—</span><span class="muted">—</span>'):''}
      <span class="muted" style="font-size:12px">${ng} grp</span></div>`; }).join(''):'';
  return `<div class="card" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">Flights</h2><span class="muted">${one?'One flight — everyone competes together':has?`${F.count} flights by ${made?'combined ':''}Handicap Index${t.hcpDiff&&made?` · ${t.hcpDiff}-stroke partner cap${capped?' ('+capped+' capped)':''}`:''} · set ${new Date(F.setAt||Date.now()).toLocaleDateString()}`:`Who competes against whom: one flight for the whole field, or several by ${ts>1?'combined ':''}Handicap Index. Set once for the tournament; every round uses them.`}</span></div>
      <div class="actions"><div class="fld" style="width:130px;margin:0"><select class="inp" id="tfN" aria-label="Number of flights">${[1,2,3,4,5,6].map(n=>`<option value="${n}"${(has?F.count:1)===n?' selected':''}>${n===1?'One flight':n+' flights'}</option>`).join('')}</select></div><button class="btn${has?'':' pri'}" id="tfSet"${t.field.length?'':' disabled'}>${has?'Set again':'Set flights'}</button></div></div>
    ${missing&&has&&!one?`<div class="banner">${missing} ${made?'team':'player'}${missing===1?'':'s'} without a Handicap Index can’t be placed in a flight: ${esc(units.filter(u=>u.val==null).slice(0,5).map(u=>u.label).join(', '))}.</div>`:''}
    ${has?`<div class="tw"><div class="t" style="min-width:${anyTee?880:740}px"><div class="tr th" style="grid-template-columns:${COLS}"><span>Flight</span><span>${made?'Teams':'Players'}</span><span>Course</span><span>Start</span><span>${allTee?'First tee time':anyTee?'Start time':'Shotgun time'}</span>${anyTee?'<span>Gap (min)</span><span>Off hole</span>':''}<span></span></div>${rows}</div></div>
      <p class="hint" style="padding:10px 18px 14px;margin:0">${one?`The course and the start here are used when the groups are built.${anyTee?'':' A shotgun’s starting holes are assigned on the Groups step; the time prints on the scorecards.'}`:'Lowest handicaps go to Flight A; flights are whole groups so no group mixes flights. The course and the start here are used when the groups are built; later days are paired by the standings — leaders go off last with tee times, or take hole 1 on a shotgun.'}</p>`:''}</div>`;
}
function wireFlightsCard(el,t){
  const st=$('tfSet'); if(st) st.onclick=()=>{ const n=+$('tfN').value||1; if(t.flights&&t.flights.count>1&&!confirm('Set the flights again? Flight letters may change for some players.')) return; const r=setTournamentFlights(t,n); applyFlightsAll(t); persist(); render(); toast(`${t.flights.count>1?t.flights.count+' flights':'One flight'} set${r.missing.length?` · ${r.missing.length} without an index left out`:''}`); };
  el.querySelectorAll('[data-tfp$="|course"]').forEach(wireCourseSelect);
  el.querySelectorAll('[data-tfp]').forEach(i=>i.onchange=()=>{ const [n,k]=i.dataset.tfp.split('|'); const p=tFlightPlan(t)[n]; p[k]=k==='gap'||k==='hole'?+i.value:i.value; applyFlightsAll(t); persist(); render(); });
  el.querySelectorAll('[data-fview]').forEach(b=>b.onclick=()=>{ const n=b.dataset.fview, us=tFlightUnits(t).filter(u=>t.flights.count===1||t.flights.of[u.key]===n).sort((a,b)=>(a.val??999)-(b.val??999));
    openDrawer({kicker:t.name,title:'Flight '+n,body:`<div class="mini">${us.map(u=>`<div class="mr num" style="grid-template-columns:minmax(0,1fr) 90px"><div class="cell2"><b>${esc(u.label)}</b><small>${u.members.map(m=>idxTxt(m.idx)+(m.capped?' <span class="muted">(from '+idxTxt(m.raw)+')</span>':'')).join(' + ')}</small></div><b class="r">${fmtH(u.val,'index')}</b></div>`).join('')}</div>`,saveLabel:'Close',save:()=>{}}); });
}
/* ---------- later days: pair by the standings so far ----------
   Within each flight, teams are ordered by their total over the earlier rounds and paired in that order. With tee
   times the leaders go off last; on a shotgun the leaders take hole 1 (then 2, 3…). Groups stay editable. */
function pairByStandings(t,r){
  const ev=roundEvent(r), earlier=tournamentRounds(t).filter(x=>x.day<r.day&&roundEvent(x)); if(!ev) return;
  if(!earlier.length){ toast('No earlier round to pair from'); return; }
  if(!ev.flights||!ev.flights.count){ if(t.flights&&t.flights.count) applyFlights(t,ev); else { toast('Set the tournament’s flights first'); return; } }
  const Rz=tournamentResults(Object.assign({},t,{rounds:earlier}),t.resultsBasis||'net');
  const F=ev.flights, plan=flightPlan(ev), per=tFlightPer(t), ts=t.teamSize||1, byKey=new Map();
  evPlayers(ev).forEach(x=>{ const k=ts>1?x.p.team:x.p.memberId; let a=byKey.get(k); if(!a){ a=[]; byKey.set(k,a); } a.push(x.p); });
  const flightOf=u=>(t.flights&&t.flights.of&&t.flights.of[u.key])||u.flight||((byKey.get(u.key)||[])[0]||{}).flight||'';
  const flights=F.names.map(n=>({name:n,units:[]}));
  Rz.list.forEach((u,i)=>{ const f=flights.find(x=>x.name===flightOf(u)); const ms=(byKey.get(u.key)||[]).map(p=>({p})); if(!f||!ms.length) return; f.units.push({members:ms,val:plan[f.name].start==='tee'?-i:i,label:u.name,rank:i+1}); });
  const seen=new Set(flights.flatMap(f=>f.units.flatMap(u=>u.members.map(m=>m.p.id))));
  for(const [k,ps] of byKey){ if(ps.every(p=>seen.has(p.id))) continue; const f=flights.find(x=>x.name===ps[0].flight)||flights[flights.length-1]; f.units.push({members:ps.map(p=>({p})),val:plan[f.name].start==='tee'?-(999):999,label:ps.map(p=>p.name).join(' / '),rank:null}); }
  const gs=buildFlightGroups(ev,{flights},per,F.courseOf||'split','shotgun',plan);
  const summary=flights.map(f=>{ const fg=gs.filter(x=>x.flight===f.name), tee=plan[f.name].start==='tee'; return `<div class="mr num" style="grid-template-columns:70px minmax(0,1fr)"><b>Flight ${f.name}</b><div class="cell2"><span>${fg.length} groups · ${courseById(plan[f.name].course)?.name||''} · ${tee?'tee times, leaders last':'shotgun, leaders on hole '+((fg[0]||{}).startHole||1)}</span><small>${esc(f.units.slice(0,3).map(u=>(u.rank?u.rank+'. ':'')+u.label).join(' · '))}${f.units.length>3?' …':''}</small></div></div>`; }).join('');
  openDrawer({kicker:`${t.name} · ${dayLabel(t,r.day).split(' · ')[0]}`,title:'Pair by standings',saveLabel:ev.groups.length?'Replace groups':'Build groups',
    body:`<p style="margin:0">Standings after ${earlier.length} round${earlier.length>1?'s':''} (${t.resultsBasis||'net'}): teams are paired in order inside each flight.</p><div class="mini">${summary}</div><p class="hint">Groups can be edited afterwards on the event’s Groups tab.</p>`,
    save:()=>{ ev.groups=gs.map(({flight,...g})=>g); ev.pool=[]; golfSave(ev); toast(`${ev.groups.length} groups paired by standings`); }});
}
/* ---------- results sheet (PDF) ---------- */
/* ---------- Skins payouts: a tournament's skins pots — who won what, each player's share, who has been paid ---------- */
const tSkinsRounds=t=>(t.rounds||[]).slice().sort((a,b)=>a.day-b.day).map(r=>({r,ev:roundEvent(r)})).filter(x=>x.ev).flatMap(x=>evSideList(x.ev).filter(k=>k.kind==='skins').map(k=>Object.assign({k},x)));
const tSkinsOn=t=>{ try{ return tSkinsRounds(t).length>0; }catch(_){ return false; } };
const skHoles=a=>a.length?(a.length===1?'hole ':'holes ')+a.join(', '):'';
function tSkins(el,t){ const L=tSkinsRounds(t);
  L.forEach(x=>{ if(CLOUD&&sessionOK&&!golfScores[x.ev.id]) setTimeout(()=>loadScores(x.ev),0); });
  const sec=x=>{ const {k,r,ev}=x, P=skinsPayout(ev,k), R=P.R, key=ev.id+'|'+k.id, money=k.pot>0, canPay=P.settled&&money, cols='grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) 110px 160px';
    const state=P.final?'<span class="chip navy">Final</span>':P.settled?'<span class="chip ok">Every hole is in</span>':'<span class="chip warn">Provisional</span>';
    const sel=(p,lab)=>`<select class="inp po-pay${p.paid?' paid':''}" data-skpd="${esc(key)}|${esc(p.id)}"${canPay||p.paid?'':' disabled'} aria-label="Paid to ${esc(lab)}"><option value="">Not paid</option>${SKIN_PAY.map(m=>`<option${p.paid&&p.paid.method===m?' selected':''}>${m}</option>`).join('')}</select>`;
    const stale=p=>p.stale?`<small style="color:var(--neg)">marked paid at ${fmt2(p.paid.amt)} — it is ${fmt2(p.amt)} now</small>`:'';
    const urow=u=>{ const all=u.players.every(p=>p.paid);
      if(!u.team){ const p=u.players[0]; return `<div class="tr num po-row${p.paid?' win':''}" data-sku="${esc(u.key)}" style="${cols}"><div class="cell2"><b class="trunc">${esc(u.name)}</b>${stale(p)}</div><span class="muted" style="font-size:13px">${u.n} skin${u.n===1?'':'s'} · ${skHoles(u.holes)}</span><b class="r">${money?fmt2(u.amt):'—'}</b>${money?sel(p,u.name):'<span></span>'}</div>`; }
      return `<div class="tr num po-row${all?' win':''}" data-sku="${esc(u.key)}" style="${cols};border-top:1px solid var(--line)"><div class="cell2"><b class="trunc">${esc(u.label||u.name)}</b><small>${u.players.length} players${money?` · ${fmt2(u.players[u.players.length-1].amt)}${u.players[0].amt!==u.players[u.players.length-1].amt?'–'+fmt2(u.players[0].amt):''} each`:''}</small></div><span class="muted" style="font-size:13px">${u.n} skin${u.n===1?'':'s'} · ${skHoles(u.holes)}</span><b class="r" style="font-size:15px">${money?fmt2(u.amt):'—'}</b>
          ${money?`<select class="inp po-pay${all?' paid':''}" data-skt="${esc(key)}|${esc(u.key)}"${canPay||u.players.some(p=>p.paid)?'':' disabled'} aria-label="Pay ${esc(u.label||u.name)}"><option value="">${all?'Team paid':u.players.some(p=>p.paid)?'Partly paid':'Pay the team…'}</option>${SKIN_PAY.map(m=>`<option value="${m}">Whole team — ${m}</option>`).join('')}${u.players.some(p=>p.paid)?'<option value="clear">Mark the team not paid</option>':''}</select>`:'<span></span>'}</div>
        ${u.players.map(p=>`<div class="tr num" data-skpl="${esc(p.id)}" style="${cols};background:${p.paid?'#F3F8F4':'#fff'}"><div class="cell2" style="padding-left:18px"><span class="trunc">${esc(p.name)}</span>${stale(p)}</div><span></span><span class="r">${money?fmt2(p.amt):'—'}</span>${money?sel(p,p.name):'<span></span>'}</div>`).join('')}`; };
    const hcols='grid-template-columns:56px minmax(0,1fr) 120px 150px 100px', who=w=>w.label?`<b class="trunc">${esc(w.label)}</b><small class="trunc">${esc(w.name)}</small>`:`<b class="trunc">${esc(w.name)}</b>`;
    const wait=R.waitingOn?`hole ${R.waitingOn.hole} waits on ${R.waitingOn.names.length<=3?R.waitingOn.names.join(', '):R.waitingOn.names.length+(k.team?' teams':' players')}`:'';
    return `<div data-skins="${esc(key)}" class="stack">
      <div class="card" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">${esc(k.name)}${L.length>1?' — '+esc(roundLabel(t,r)):''}</h2><span class="muted">${esc(dayLabel(t,r.day).split(' · ')[0])} · ${esc(formatSummary(r))}${money?' · one pot, split evenly over the skins won':''}</span></div>
          <div class="actions">${state}<button class="btn sm" data-skpot="${esc(key)}">${money?'Change the pot':'Set the pot'}</button><button class="btn sm" data-skboard="${esc(key)}">Leaderboard</button>${P.won.length?`<button class="btn sm pri" data-skpdf="${esc(key)}">Payout sheet (PDF)</button>`:''}</div></div>
        <div class="grid g4" style="padding:14px 16px">${kpi('Pot',money?fmt2(k.pot):'—',money?'split evenly over the skins won':'no pot set — the page shows the skins only')}${kpi('Skins won',P.won.length,`${R.ties.length} hole${R.ties.length===1?'':'s'} tied${R.leading?` · ${R.leading} leading`:''}`)}${kpi('Each skin',money&&P.won.length?fmt2(P.each):'—',P.won.length?`${P.units.length} ${k.team?'team':'player'}${P.units.length===1?'':'s'} paid`:'nothing won yet')}${kpi('Paid out',money?fmt2(P.paidAmt):'—',money?`of ${fmt2(P.total)} · ${P.paidN} of ${P.players} players`:'',money&&P.players&&P.paidN===P.players?'pos':'')}</div>
        ${!P.settled?`<div class="banner" data-skprov style="margin:0 16px 14px"><b>Provisional.</b> ${R.started<R.units?`${R.units-R.started} ${k.team?'team':'player'}${R.units-R.started===1?' has':'s have'} not started. `:''}${wait?esc(wait.charAt(0).toUpperCase()+wait.slice(1))+'. ':''}A hole only settles once everyone has played it, so the skins and what each is worth move until the last card is in. Paying opens when every hole is in, or when scoring is closed on the round.</div>`:''}
        ${P.stale?`<div class="banner" data-skstale style="margin:0 16px 14px;border-color:#EBC2B3;background:#F8E6DF;color:var(--neg)"><b>${P.stale} payment${P.stale===1?' was':'s were'} marked at an amount that has since changed</b> — a score was corrected after it was paid. They are flagged below.</div>`:''}
        ${P.units.length?`<div class="tw"><div class="t" style="min-width:600px"><div class="tr th" style="${cols}"><span>${k.team?'Team · player':'Player'}</span><span>Skins</span><span class="r">Pays</span><span>Paid</span></div>${P.units.map(urow).join('')}</div></div>`
          :`<div class="empty"><b>No skins won yet</b><span>${R.leading?`${R.leading} leading — a skin is won once every ${k.team?'team':'player'} has played the hole.`:'They show here as the holes settle.'}</span></div>`}
        <p class="muted" data-skrule style="margin:0;padding:10px 16px 14px;font-size:12.5px">${esc(evSkinsRule(ev,k.net))}${money&&P.units.some(u=>u.team&&u.players[0].amt!==u.players[u.players.length-1].amt)?' A team’s money that does not divide evenly gives the odd cents to the first names on the team.':''}</p></div>
      <div class="card" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">By hole</h2><span class="muted">${R.ties.length?`No skin on ${skHoles(R.ties.map(x=>x.hole))} — tied`:'No hole is tied'}${R.incomplete?` · ${R.incomplete} hole${R.incomplete===1?'':'s'} not played yet`:''}</span></div></div>
        ${R.wins.length?`<div class="tw"><div class="t" style="min-width:560px"><div class="tr th" style="${hcols}"><span>Hole</span><span>${k.team?'Team':'Player'}</span><span class="r">Score</span><span class="r">Skin</span><span class="r">Worth</span></div>
          ${R.wins.map(w=>`<div class="tr num${w.groupId?' click':''}" data-skh="${w.hole}" data-skg="${esc(w.groupId)}" data-skm="${esc(w.members[0]||'')}" style="${hcols}"><b>${w.hole}</b><div class="cell2">${who(w)}</div><span class="r">${w.score}${k.net&&w.net!==w.score?` <small class="muted">(net ${w.net})</small>`:''}</span><span class="r">${w.status==='won'?'<span class="chip ok">Won</span>':`<span class="chip">Leading · ${w.open} to play</span>`}</span><b class="r">${w.status==='won'&&money?fmt2(P.M.by[w.hole]):'<span class="muted">—</span>'}</b></div>`).join('')}</div></div>`:'<div class="empty"><span>No hole has a leader yet.</span></div>'}</div></div>`; };
  el.innerHTML=L.length?`<div class="stack">${L.map(sec).join('')}<p class="muted" style="margin:0 2px;font-size:12.5px">The pot and its amounts are never on the phones or the public pages — only who won which hole. Skins are added and changed in the round’s Details.</p></div>`
    :'<div class="card"><div class="empty"><b>No skins on this tournament</b><span>Add skins to a round from its event: Details → Other competitions on this round.</span></div></div>';
  const find=key=>L.find(x=>x.ev.id+'|'+x.k.id===key);
  el.querySelectorAll('[data-skpd]').forEach(s=>s.onchange=()=>{ const a=s.dataset.skpd.split('|'), x=find(a[0]+'|'+a[1]); if(!x) return; setSkinPaid(x.ev,x.k,[a[2]],s.value); render(); });
  el.querySelectorAll('[data-skt]').forEach(s=>s.onchange=()=>{ const a=s.dataset.skt.split('|'), x=find(a[0]+'|'+a[1]); if(!x||!s.value) return; const u=skinsPayout(x.ev,x.k).units.find(u=>u.key===a[2]); if(!u) return; setSkinPaid(x.ev,x.k,u.players.map(p=>p.id),s.value==='clear'?'':s.value); render(); toast(s.value==='clear'?`${u.label||u.name} marked not paid`:`${u.label||u.name} paid — ${fmt2(u.amt)} by ${s.value}`); });
  el.querySelectorAll('[data-skpot]').forEach(b=>b.onclick=()=>{ const x=find(b.dataset.skpot); if(x) editEvent(x.ev); });
  el.querySelectorAll('[data-skboard]').forEach(b=>b.onclick=()=>{ const x=find(b.dataset.skboard); if(!x) return; view.geid=x.ev.id; view.getab='board'; go('golf'); loadScores(GEV()); });
  el.querySelectorAll('[data-skpdf]').forEach(b=>b.onclick=()=>skinsPayoutPDF(t));
  el.querySelectorAll('[data-skh]').forEach(w=>{ if(w.dataset.skg) w.onclick=()=>{ const x=find(w.closest('[data-skins]').dataset.skins), grp=x&&x.ev.groups.find(g=>g.id===w.dataset.skg); if(grp) viewCard(x.ev,grp,w.dataset.skm); }; });
}
/* the payout sheet: for the table where the money is handed out — every team, every player's share, a box to tick; then the skins hole by hole */
async function skinsPayoutPDF(t,opt){
  opt=opt||{}; const Ls=tSkinsRounds(t).map(x=>Object.assign({P:skinsPayout(x.ev,x.k)},x)).filter(x=>x.P.R.wins.length); if(!Ls.length){ toast('No skins yet'); return; }
  try{ await loadJsPDF(); }catch(e){ toast(e.message); return; }
  const crest=await crestPNG().catch(()=>null), doc=new window.jspdf.jsPDF({unit:'pt',format:'letter'});
  [['ps400','PS-400.ttf','PublicSans','normal'],['ps700','PS-700.ttf','PublicSans','bold'],['ps800','PS-800.ttf','PublicSansXB','normal'],['cg700','CG-700.ttf','Cormorant','bold']].forEach(([k,f,fam,st])=>{ doc.addFileToVFS(f,PDF_FONTS[k]); doc.addFont(f,fam,st); });
  const NAVY=[15,42,56],GOLD=[199,161,58],GOLDL=[216,183,95],GOLDDK=[126,95,26],IVORY=[251,250,245],LINE=[225,217,198],INK=[20,34,43],MUTED=[86,98,106],POS=[31,107,74];
  const L=40,R2=572,W=612,H=792, font=(f,s,z,c)=>{ doc.setFont(f,s); doc.setFontSize(z); doc.setTextColor(...c); }, page=()=>{ doc.setFillColor(...IVORY); doc.rect(0,0,W,H,'F'); };
  const allFinal=Ls.every(x=>x.P.final), allSet=Ls.every(x=>x.P.settled), one=Ls.length===1?Ls[0]:null, m$=v=>fmt2(v).replace('−','-');
  page();
  font('PublicSans','normal',8.4,[214,218,220]); const sub=doc.splitTextToSize(`${dateRange(t)}${one?` · ${one.k.name}${one.k.pot?` · ${m$(one.k.pot)} pot · ${one.P.won.length} skin${one.P.won.length===1?'':'s'} · ${m$(one.P.each)} each`:''}`:''}${allFinal?'':allSet?' · every hole is in':' · PROVISIONAL, as of '+new Date().toLocaleString()}`,R2-L-90);
  const bandH=74+Math.max(0,sub.length-1)*11;
  doc.setFillColor(...GOLD); doc.roundedRect(L,32,R2-L,bandH+4,8,8,'F'); doc.setFillColor(...NAVY); doc.roundedRect(L,32,R2-L,bandH,8,8,'F'); doc.rect(L,32+bandH-12,R2-L,8,'F');
  const lw=drawCrest(doc,crest,L+16,42,54), TX=L+16+(lw||45)+15;
  font('PublicSansXB','normal',6.8,GOLDL); doc.text(`${(orgName()||'').toUpperCase()} · ${t.season||''}`,TX,56,{charSpace:1.2});
  { const title=`${t.name} — Skins Payouts`; let fs=24; font('Cormorant','bold',fs,[255,255,255]); while(fs>13&&doc.getTextWidth(title)>R2-TX-10){ fs-=1; doc.setFontSize(fs); } doc.text(title,TX,80); }
  font('PublicSans','normal',8.4,[214,218,220]); doc.text(sub,TX,96);
  let y=32+bandH+26; const need=h=>{ if(y+h>H-44){ doc.addPage(); page(); y=48; return true; } return false; };
  const head=(label,cols)=>{ need(40); font('PublicSansXB','normal',7.4,GOLDDK); doc.text(label.toUpperCase(),L,y,{charSpace:1.1}); y+=6; doc.setDrawColor(...GOLD); doc.setLineWidth(1); doc.line(L,y,R2,y); y+=12; font('PublicSans','bold',7.6,MUTED); cols.forEach(([txt,x,al])=>doc.text(txt,x,y,al?{align:al}:undefined)); y+=11; };
  const AX=R2-86, PX=R2-70, fit=(s,w)=>doc.splitTextToSize(String(s||''),w)[0]||'';
  Ls.forEach((x,i)=>{ const {k,P}=x, R=P.R, money=k.pot>0; if(i) y+=14;
    if(!one){ need(60); font('Cormorant','bold',15,NAVY); doc.text(`${k.name} — ${roundLabel(t,x.r)}`,L,y); y+=13; font('PublicSans','normal',8.6,MUTED); doc.text(`${money?`${m$(k.pot)} pot · `:''}${P.won.length} skin${P.won.length===1?'':'s'} won${money&&P.won.length?` · ${m$(P.each)} each`:''}${P.final?' · final':P.settled?'':' · provisional'}`,L,y); y+=18; }
    if(P.units.length){ const pc=[[k.team?'TEAM · PLAYER':'PLAYER',L],['SKINS',L+250],['AMOUNT',AX,'right'],['PAID',PX]]; head('Who is paid',pc);
      const box=(p,yy)=>{ if(p.paid){ font('PublicSans','bold',8.2,POS); doc.text(fit(p.paid.method,68),PX,yy); } else { doc.setDrawColor(...MUTED); doc.setLineWidth(.8); doc.rect(PX,yy-8,9,9); } };
      P.units.forEach(u=>{ if(need(u.team?20+u.players.length*14:16)) head('Who is paid — continued',pc);
        if(!u.team){ const p=u.players[0]; font('PublicSans','bold',9.6,INK); doc.text(fit(u.name,240),L,y); font('PublicSans','normal',8.6,MUTED); doc.text(fit(`${u.n} · ${skHoles(u.holes)}`,AX-70-(L+250)),L+250,y); font('PublicSans','bold',10,INK); doc.text(money?m$(u.amt):'—',AX,y,{align:'right'}); if(money) box(p,y); y+=16; return; }
        doc.setFillColor(255,255,255); doc.rect(L-4,y-10,R2-L+8,16,'F'); font('PublicSans','bold',10,NAVY); doc.text(fit(u.label||u.name,240),L,y); font('PublicSans','normal',8.6,MUTED); doc.text(fit(`${u.n} skin${u.n===1?'':'s'} · ${skHoles(u.holes)}`,AX-70-(L+250)),L+250,y); font('PublicSans','bold',10.4,INK); doc.text(money?m$(u.amt):'—',AX,y,{align:'right'}); y+=16;
        u.players.forEach(p=>{ font('PublicSans','normal',9.4,INK); doc.text(fit(p.name,230),L+14,y); font('PublicSans','normal',9.4,INK); doc.text(money?m$(p.amt):'—',AX,y,{align:'right'}); if(money) box(p,y); y+=14; }); y+=5; });
      if(money){ need(22); doc.setDrawColor(...LINE); doc.setLineWidth(.8); doc.line(L,y-4,R2,y-4); y+=8; font('PublicSans','bold',9.6,INK); doc.text(`Total paid out of the pot`,L,y); doc.text(m$(P.total),AX,y,{align:'right'}); y+=20; } else y+=8; }
    const hc=[['HOLE',L],[k.team?'TEAM':'PLAYER',L+44],['SCORE',AX-70,'right'],['WORTH',R2-2,'right']]; head('Skins by hole',hc);
    R.wins.forEach((w,j)=>{ if(need(15)) head('Skins by hole — continued',hc); if(j%2===0){ doc.setFillColor(255,255,255); doc.rect(L-4,y-9,R2-L+8,14,'F'); }
      font('PublicSans','bold',9.4,INK); doc.text(String(w.hole),L,y); font('PublicSans','normal',9.2,INK); doc.text(fit(w.label?`${w.label} — ${String(w.name).split(' / ').map(n=>n.trim().split(' ').slice(-1)[0]).join(', ')}`:w.name,AX-120-(L+44)),L+44,y);
      doc.text(`${w.score}${k.net&&w.net!==w.score?` (net ${w.net})`:''}`,AX-70,y,{align:'right'}); font('PublicSans','bold',9.4,w.status==='won'?INK:MUTED); doc.text(w.status==='won'?(money?m$(P.M.by[w.hole]):'Won'):`leading · ${w.open} to play`,R2-2,y,{align:'right'}); y+=14; });
    y+=4; need(14); font('PublicSans','normal',8.4,MUTED); doc.text(doc.splitTextToSize(`${R.ties.length?`No skin on ${skHoles(R.ties.map(z=>z.hole))} (tied). `:''}${evSkinsRule(x.ev,k.net)}`,R2-L),L,y); y+=22; });
  const n=doc.getNumberOfPages(); for(let i=1;i<=n;i++){ doc.setPage(i); font('PublicSans','normal',7.6,MUTED); doc.text(`${allFinal?'':'Not final — the amounts can still move. '}For the committee: the pot and the amounts are not published to players. Generated by the ${orgShort()} hub, ${new Date().toLocaleString()}.${n>1?`  Page ${i} of ${n}`:''}`,L,H-28,{maxWidth:R2-L}); }
  if(opt.returnDoc) return doc;
  doc.save(`${slugify(t.name)}-skins-payouts${allFinal?'-final':''}.pdf`); toast('Skins payout sheet downloaded');
}
async function resultsPDF(t,opt){
  opt=opt||{}; const R=tournamentResults(t,t.resultsBasis||'net'); if(!R.list.length){ toast('No results yet'); return; }
  try{ await loadJsPDF(); }catch(e){ toast(e.message); return; }
  const crest=await crestPNG().catch(()=>null), doc=new window.jspdf.jsPDF({unit:'pt',format:'letter'});
  [['ps400','PS-400.ttf','PublicSans','normal'],['ps700','PS-700.ttf','PublicSans','bold'],['ps800','PS-800.ttf','PublicSansXB','normal'],['cg700','CG-700.ttf','Cormorant','bold']].forEach(([k,f,fam,st])=>{ doc.addFileToVFS(f,PDF_FONTS[k]); doc.addFont(f,fam,st); });
  const NAVY=[15,42,56],GOLD=[199,161,58],GOLDL=[216,183,95],GOLDDK=[126,95,26],IVORY=[251,250,245],LINE=[225,217,198],INK=[20,34,43],MUTED=[86,98,106],POS=[31,107,74];
  const L=40,R2=572,W=612,H=792, font=(f,s,z,c)=>{ doc.setFont(f,s); doc.setFontSize(z); doc.setTextColor(...c); };
  const page=()=>{ doc.setFillColor(...IVORY); doc.rect(0,0,W,H,'F'); };
  const rounds=R.rounds, rl=r=>dayLabel(t,r.day).split(' · ')[0].slice(0,3)+(rounds.filter(x=>x.day===r.day).length>1?' '+(rounds.filter(x=>x.day===r.day).indexOf(r)+1):'');
  const cw=Math.min(62,Math.floor(170/Math.max(1,rounds.length))), nameW=R2-L-44-40-rounds.length*cw-66;
  page();
  font('PublicSans','normal',8.4,[214,218,220]); const sub=doc.splitTextToSize(`${dateRange(t)} · ${rounds.map(r=>`${dayLabel(t,r.day).split(' · ')[0]}: ${formatSummary(r)}`).join(' · ')} · ${R.unit==='strokes'?(t.resultsBasis||'net')+' to par':R.unit}${R.final?'':' · as of '+new Date().toLocaleString()}`,R2-L-90);
  const bandH=74+Math.max(0,sub.length-1)*11;
  doc.setFillColor(...GOLD); doc.roundedRect(L,32,R2-L,bandH+4,8,8,'F'); doc.setFillColor(...NAVY); doc.roundedRect(L,32,R2-L,bandH,8,8,'F'); doc.rect(L,32+bandH-12,R2-L,8,'F');
  const lw=drawCrest(doc,crest,L+16,42,54), TX=L+16+(lw||45)+15;
  font('PublicSansXB','normal',6.8,GOLDL); doc.text(`${(orgName()||'').toUpperCase()} · ${t.season||''}`,TX,56,{charSpace:1.2});
  { const title=`${t.name} — ${R.final?'Final Results':'Results'}`; let fs=24; font('Cormorant','bold',fs,[255,255,255]); while(fs>13&&doc.getTextWidth(title)>R2-TX-10){ fs-=1; doc.setFontSize(fs); } doc.text(title,TX,80); }   // a long name shrinks to fit the band
  font('PublicSans','normal',8.4,[214,218,220]); doc.text(sub,TX,96);
  let y=32+bandH+26;
  const flights=[...new Set(R.list.map(u=>u.flight))].sort((a,b)=>(a||'~').localeCompare(b||'~'));
  const head=label=>{ if(y>H-80){ doc.addPage(); page(); y=48; } font('PublicSansXB','normal',7.4,GOLDDK); doc.text(label.toUpperCase(),L,y,{charSpace:1.1}); y+=6; doc.setDrawColor(...GOLD); doc.setLineWidth(1); doc.line(L,y,R2,y); y+=12;
    font('PublicSans','bold',7.6,MUTED); doc.text('POS',L,y); doc.text(R.list[0].isTeam?'TEAM':'PLAYER',L+30,y); let x=L+30+nameW; rounds.forEach(r=>{ doc.text(rl(r).toUpperCase(),x+cw-2,y,{align:'right'}); x+=cw; }); doc.text('TOTAL',R2-2,y,{align:'right'}); y+=10; };
  const row=(u,pos,i)=>{ if(y>H-40){ doc.addPage(); page(); y=48; head('continued'); }
    if(i%2===0){ doc.setFillColor(255,255,255); doc.rect(L-4,y-9,R2-L+8,15,'F'); }
    font('PublicSans','bold',9.4,pos.startsWith('1')&&!pos.startsWith('1'+'0')&&pos.replace('T','')==='1'?GOLDDK:INK); doc.text(pos,L,y);
    font('PublicSans',pos.replace('T','')==='1'?'bold':'normal',9.4,INK); doc.text(doc.splitTextToSize(u.name,nameW-6)[0],L+30,y);
    let x=L+30+nameW; font('PublicSans','normal',9,u.complete?INK:MUTED); rounds.forEach(r=>{ const c=u.rounds[r.id]; doc.text(c&&c.n?c.txt+(c.complete?'':'*'):'—',x+cw-2,y,{align:'right'}); x+=cw; });
    font('PublicSans','bold',10,R.unit==='strokes'&&u.total<0?POS:INK); doc.text(R.mixed?'—':u.totalTxt,R2-2,y,{align:'right'}); y+=15; };
  flights.forEach(f=>{ const us=R.list.filter(u=>u.flight===f); head(f?`Flight ${f}`:'Results'); us.forEach((u,i)=>row(u,f?u.flightPosTxt:u.posTxt,i)); y+=10; });
  if(flights.length>1){ head('Overall'); R.list.slice(0,Math.min(R.list.length,15)).forEach((u,i)=>row(u,u.posTxt,i)); y+=6; }
  font('PublicSans','normal',7.6,MUTED); doc.text(`${R.list.some(u=>!u.complete)?'* round not finished · ':''}Ties share a position. ${t.hcpDiff?`Partner handicap differential cap: ${t.hcpDiff} strokes. `:''}Generated by the ${orgShort()} hub, ${new Date().toLocaleString()}.`,L,H-28,{maxWidth:R2-L});
  if(opt.returnDoc) return doc;
  doc.save(`${slugify(t.name)}-results${R.final?'-final':''}.pdf`); toast('Results sheet downloaded');
}

/* =====================================================================
   The rules sheet, the pairings sheet and the e-mail to the field (the owner, Dec 9, 2026, with the MGA Top 50 / Fall Bash rule sheet:
   "create me a rules sheet similar to the misfits small groups rule sheet to give to each player", then "email pairing and hole
   assignments with the rules to the field").
   rulesSheetPDF(t,{rules,pairings,ev,returnDoc}) — page 1: the band, the format in words read from each round's scoring event (the
   allowance as the owner's own sheet states it), the tee handicaps are figured from, the tee box challenge as tiles, the rule sheet
   typed in Tournament details in its sections, the live-leaderboard strip. Pairings: every group by course and starting hole (or tee time),
   its ID, its teams — names only, never an index.
   ===================================================================== */
const TEE_INK={gold:[199,161,58],blue:[31,95,168],white:[255,255,255],red:[179,38,30],green:[46,125,50],black:[20,34,43],silver:[158,166,172],yellow:[230,190,40],orange:[224,122,31]};
const numWord=n=>['zero','one','two','three','four','five','six','seven','eight','nine'][n]||String(n);
const hcpTeeFor=t=>{ if(t.hcpTee) return t.hcpTee; const e=tournamentRounds(t).map(roundEvent).find(Boolean); return e?hcpTeeOf(e):''; };
/* the format as rows of [label, sentence]: one per round, or one per nine when the nines differ */
function rulesFormatRows(t){ const rs=tournamentRounds(t).slice().sort((a,b)=>a.day-b.day), rows=[], many=rs.length>1; let anyNet=false;
  const allowTxt=(src,f)=>{ const key=allowKey(src,f), a=pctFor(src,key), d=defaultAllow(key), usga=USGA_ALLOW[key]!=null&&!/^(scramble[56]|bestball[12]of3|shamble|teamstable|quota|match)$/.test(key.replace(/\dof\d$/,''));
    if(usga&&JSON.stringify(a)===JSON.stringify(d)) return 'USGA recommended handicap allowances'; return Array.isArray(a)?a.join(' / ')+'% handicap allowances (lowest handicap first)':a+'% handicap allowances'; };
  const one=(src,f)=>{ const F=FORMATS[f]||FORMATS.stroke, k=countOf(src), net=src.scoring!=='gross', lab=F.label.replace(/\s*\(.*\)$/,'').toLowerCase(); if(net) anyNet=true;
    if(F.entry==='team') return `Team ${lab} — ${net?allowTxt(src,f):'gross, no handicaps'}.`;
    if(F.count){ const what=F.unit==='points'?'Stableford point totals':(net?'net':'gross')+' score'+(k===1?'':'s'); return `Team ${lab} — count the ${k===1?(F.unit==='points'?'best':'lowest'):numWord(k)+(F.unit==='points'?' best':' lowest')} ${what}${net?' using '+allowTxt(src,f):''}.`; }
    return `${formatSummary(src)} — ${net?allowTxt(src,f):'gross, no handicaps'}.`; };
  rs.forEach(r=>{ const src=roundEvent(r)||r, pre=many?dayLabel(t,r.day).split(' · ')[0]+' · ':'';
    if(src.format==='split'){ rows.push([pre+'Front nine',one(src,src.front)],[pre+'Back nine',one(src,src.back)]); } else rows.push([many?dayLabel(t,r.day).split(' · ')[0]:'Format',one(src,src.format||'stroke')]);
    if(src.noPar3&&src.scoring!=='gross') rows.push([pre+'Par 3s','No handicap strokes are given or taken on the par 3s.']); });
  const tee=hcpTeeFor(t), mix=teeMixOf(t);
  if(anyNet&&tee) rows.push(['Handicaps',`Figured from the ${tee} tees for every player${mix?' — the tee box played on a hole does not change the strokes':''}.${+t.hcpDiff?` Partners’ indexes are held within ${+t.hcpDiff} strokes of each other.`:''}`]);
  return rows; }
/* the groups in starting order: by course, then hole (two on a hole read A / B), or by tee time */
function pairingList(ev){ const rows=ev.groups.filter(g=>g.players.length).map(g=>({g,c:courseById(g.course),hole:+g.startHole||1,time:g.teeTime||'',sg:shotgunAt(ev,g)}));
  rows.sort((a,b)=>String(a.g.course).localeCompare(String(b.g.course))||(a.time||'').localeCompare(b.time||'')||a.hole-b.hole||ev.groups.indexOf(a.g)-ev.groups.indexOf(b.g));
  const multi=new Set(rows.map(x=>x.g.course)).size>1, seen={};
  rows.forEach(x=>{ const k=x.g.course+'|'+x.time+'|'+x.hole; (seen[k]=seen[k]||[]).push(x); });
  rows.forEach(x=>{ const same=seen[x.g.course+'|'+x.time+'|'+x.hole], sfx=!x.time&&same.length>1?'AB'.charAt(same.indexOf(x))||'':'';
    x.where=x.time?fmtTime(x.time)+(x.hole!==1?' · hole '+x.hole:''):'Hole '+x.hole+sfx; x.course=x.c?x.c.name.replace(/ Course$/,''):''; x.multi=multi;
    const pub={groups:[{players:x.g.players.map(p=>({id:p.id,name:p.name,team:p.team||''}))}]}, byIx=ps=>ps.slice().sort((a,b)=>(playerIndex(a)??99)-(playerIndex(b)??99)||a.name.localeCompare(b.name));
    const keys=[...new Set(x.g.players.map(p=>p.team||''))];
    x.teams=keys.map(k=>({key:k,no:k&&typeof teamNo==='function'?teamNo(k):'',players:byIx(x.g.players.filter(p=>(p.team||'')===k))})); });
  return rows; }
/* The same sheets as pictures, because BAND takes no PDF (the owner, Dec 10, 2026: "download images of the tee sheet and the rule sheet to be able to post to
   Band… when I select download rule sheet, it should ask me if I want a PDF or an image"). sheetAsk(btn,t,opt) is what every Rules sheet / Pairings sheet
   button calls: a two-line menu under the button — PDF, or Image. rulesSheetImage renders the very same document page by page (pdf.js, scale 3, the empty
   foot cut off) and hands the PNGs over through deliverImages: a download on a desktop, the share sheet on a phone. */
/* Cart signs (the owner, Dec 10, 2026: "a button for cart signs… half of an 8.5x11 sheet cut in half portrait orientation… 8.5x5.5"; then "an option to check the boxes
   in the group builder that that group needs a cart sign and the cart sign should show hole assignments, tees, and two of the groups players"): a letter page, upright,
   two signs to a page with a cut line across the middle — each sign 8.5 × 5.5 in. Only the groups ticked in the Groups list (`g.cartSign`) get signs; one sign per cart —
   two players of a team, in the order of the pairings sheet. On it: the band, the two names large, where they start (hole, or tee time), and the tees (the tee box
   challenge when the tournament has one, else the tee the two play). Names only — no index, no handicap. */
function cartSigns(ev){ const out=[]; pairingList(ev).filter(x=>x.g.cartSign).forEach(x=>{
    x.teams.forEach(t=>{ const n=Math.ceil(t.players.length/2); for(let i=0;i<t.players.length;i+=2){ const ps=t.players.slice(i,i+2);
      out.push({names:ps.map(p=>p.name),tees:[...new Set(ps.map(p=>p.tee||ev.defaultTee||'').filter(Boolean))],team:t.no||'',cart:n>1?`Cart ${i/2+1} of ${n}`:'',where:x.where,time:x.time,hole:x.hole,course:x.course,multi:x.multi,sg:x.sg,g:x.g}); } }); });
  return out; }
async function cartSignsPDF(ev,opt){ opt=opt||{}; const signs=cartSigns(ev); if(!signs.length){ toast(ev.groups.length?'Tick the groups that need a cart sign first — the Cart sign column of the Groups list':'Build groups first'); return; }
  try{ await loadJsPDF(); }catch(e){ toast(e.message); return; }
  const crest=await crestPNG().catch(()=>null), doc=new window.jspdf.jsPDF({unit:'pt',format:'letter'});
  [['ps400','PS-400.ttf','PublicSans','normal'],['ps700','PS-700.ttf','PublicSans','bold'],['ps800','PS-800.ttf','PublicSansXB','normal'],['cg700','CG-700.ttf','Cormorant','bold']].forEach(([k,f,fam,st])=>{ doc.addFileToVFS(f,PDF_FONTS[k]); doc.addFont(f,fam,st); });
  const NAVY=[15,42,56],GOLD=[199,161,58],GOLDL=[216,183,95],GOLDDK=[126,95,26],IVORY=[251,250,245],INK=[20,34,43],MUTED=[86,98,106],WHITE=[255,255,255];
  const W=612,SH=396,L=30,R2=582, font=(f,st,z,col)=>{ doc.setFont(f,st); doc.setFontSize(z); doc.setTextColor(...col); };
  const fit=(txt,f,st,max,from,to)=>{ let z=from; doc.setFont(f,st); for(;z>to;z-=1){ doc.setFontSize(z); if(doc.getTextWidth(txt)<=max) break; } return z; };
  const t=evTourney(ev), mix=t?teeMixOf(t):null, title=t?t.name:ev.name, org=typeof orgName==='function'?orgName():(db.name||''), d0=parseD(ev.date||(t&&t.startDate)), when=d0?d0.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'}):'';
  const sign=(s,oy)=>{ const bandY=oy+26, bandH=70;
    doc.setFillColor(...GOLD); doc.roundedRect(L,bandY,R2-L,bandH+4,8,8,'F'); doc.setFillColor(...NAVY); doc.roundedRect(L,bandY,R2-L,bandH,8,8,'F'); doc.rect(L,bandY+bandH-12,R2-L,8,'F');
    const cw=drawCrest(doc,crest,L+16,bandY+11,48), TX=L+16+(cw||40)+14, maxT=R2-16-TX;
    font('PublicSansXB','normal',6.8,GOLDL); doc.text(`${String(org||'').toUpperCase()}${CLUB&&CLUB.name&&CLUB.name!==org?' · '+CLUB.name.toUpperCase():''}`,TX,bandY+22,{charSpace:1.2});
    font('Cormorant','bold',fit(title,'Cormorant','bold',maxT,25,14),WHITE); doc.text(title,TX,bandY+45);
    font('PublicSans','normal',9,GOLDL); doc.text([when,s.course].filter(Boolean).join('  ·  '),TX,bandY+60);
    // where they start: the box on the right
    const bx=R2-168, by=oy+116, bw=168, bh=176, tee=!!s.time, big=tee?fmtTime(s.time).replace(/\s?[AP]M$/,''):s.where.replace(/^Hole\s*/,'');
    doc.setFillColor(...IVORY); doc.setDrawColor(...GOLD); doc.setLineWidth(1.4); doc.roundedRect(bx,by,bw,bh,10,10,'FD');
    font('PublicSansXB','normal',8,GOLDDK); doc.text(tee?'TEE TIME':'STARTING HOLE',bx+bw/2,by+26,{align:'center',charSpace:1.4});
    font('Cormorant','bold',fit(big,'Cormorant','bold',bw-28,tee?70:104,40),NAVY); doc.text(big,bx+bw/2,by+(tee?106:116),{align:'center'});
    font('PublicSans','bold',10.5,INK); doc.text(tee?(fmtTime(s.time).match(/[AP]M$/)||[''])[0]+(s.hole!==1?' · hole '+s.hole:''):(s.sg?'Shotgun · '+fmtTime(s.sg):'Shotgun start'),bx+bw/2,by+bh-34,{align:'center'});
    if(s.course){ font('PublicSans','normal',9,MUTED); doc.text(s.course,bx+bw/2,by+bh-18,{align:'center'}); }
    // the two names
    const nx=L+8, nw=bx-22-nx, n=s.names.length, z=Math.min(...s.names.map(x=>fit(x,'Cormorant','bold',nw,52,18))), gap=z*1.34, blockH=gap*(n-1), mid=by+bh/2+10;
    const lab=[s.team?'TEAM '+s.team:'',s.cart.toUpperCase()].filter(Boolean).join('   ·   ');
    let y=mid-blockH/2+z*0.32; if(lab){ font('PublicSansXB','normal',8.5,GOLDDK); doc.text(lab,nx,Math.max(by+12,y-z*0.9-8),{charSpace:1.4}); }
    s.names.forEach(x=>{ font('Cormorant','bold',z,NAVY); doc.text(x,nx,y); y+=gap; });
    // the tees
    const fy=oy+SH-72; doc.setDrawColor(...GOLD); doc.setLineWidth(0.8); doc.line(L,fy,R2,fy);
    font('PublicSansXB','normal',7.8,GOLDDK); doc.text(mix?'TEE BOXES · '+(mix.per==='round'?'OVER THE ROUND':'ON EACH NINE'):'TEES',nx,fy+22,{charSpace:1.3});
    const tv=mix?teeMixText(mix,'   ·   '):(s.tees.join(' · ')||'—'); font('PublicSans','bold',fit(tv,'PublicSans','bold',R2-nx-8,15,9),INK); doc.text(tv,nx,fy+41);
    if(mix){ font('PublicSans','normal',8.4,MUTED); doc.text('Your choice of holes.',nx,fy+54); } };
  signs.forEach((s,i)=>{ if(i&&i%2===0) doc.addPage(); sign(s,(i%2)*SH);
    if(i%2===1||i===signs.length-1){ doc.setDrawColor(150,150,150); doc.setLineWidth(0.6); doc.setLineDashPattern([4,4],0); doc.line(0,SH,W,SH); doc.setLineDashPattern([],0); } });
  if(opt.returnDoc) return doc;
  doc.save(`${slugify(title)}-cart-signs.pdf`); toast(`${signs.length} cart sign${signs.length===1?'':'s'} downloaded — print upright on letter paper and cut across the middle`); }
function sheetAsk(btn,t,opt){ opt=opt||{}; if(!t){ toast('This event is not part of a tournament'); return; }
  const what=opt.pairings&&opt.rules===false?'Pairings sheet':'Rules sheet', ev=sheetEvent(t,opt.ev);
  popMenu(btn,[{k:'pdf',t:what+' — PDF (print or e-mail)',run:()=>rulesSheetPDF(t,opt)},{k:'img',t:what+' — image (to post on BAND)',run:()=>rulesSheetImage(t,opt)}]
    .concat(ev?[{k:'link',t:'Copy the link — rules & pairings page',run:()=>{ publishIfChanged(ev); copyText(rulesLink(ev),'Link copied — it opens the rules and the pairings'); }}]:[])); }
/* The rules & pairings PAGE (the owner, Dec 10, 2026: "a rules and pairings link that could be posted in band"): score.html?e=<slug>&view=rules. The hub publishes
   what the page shows with the round's event — publicEvent().sheet = tourneySheet(t,ev): the format rows, the tee box challenge, the rule sheet's sections and every
   group in starting order (names only, as the printed pairings sheet) — so the page reads the copy the phones already read and follows every change in the hub. */
const sheetEvent=(t,ev)=>ev||tournamentRounds(t).slice().sort((a,b)=>a.day-b.day).map(roundEvent).filter(Boolean).sort((a,b)=>(b.groups.some(g=>g.players.length)?1:0)-(a.groups.some(g=>g.players.length)?1:0))[0]||null;
function tourneySheet(t,ev){ try{ const mix=teeMixOf(t), c=courseById(t.course||ev.defaultCourse||homeCourseId()), list=pairingList(ev), sg=[...new Set(list.map(x=>x.sg).filter(Boolean))];
    return {title:t.name,org:orgName(),course:c?c.name:'',format:rulesFormatRows(t),mix:mix?{per:mix.per==='round'?'round':'nine',tees:mix.tees.map(x=>({name:x.name,n:+x.n||0}))}:null,blocks:ruleBlocks(t.rules),
      start:list.length?(sg.length===1?'Shotgun at '+fmtTime(sg[0]):list.some(x=>x.time)?'Tee times':'Shotgun start'):'',
      pairs:list.map(x=>({where:x.where,course:x.multi?x.course:'',code:x.g.code||'',teams:x.teams.map(tm=>({no:tm.no||'',players:tm.players.map(p=>p.name)}))}))}; }catch(_){ return null; } }
async function rulesSheetImage(t,opt){ opt=Object.assign({rules:true,pairings:false},opt||{});
  const doc=await rulesSheetPDF(t,Object.assign({},opt,{returnDoc:true,image:true})); if(!doc) return;
  toast('Making the image…'); let cvs; try{ cvs=await docCanvases(doc,{scale:opt.scale||3}); }catch(e){ toast(e&&e.message||'Could not make the image'); return; }
  const kind=opt.rules&&opt.pairings?'rules-and-pairings':opt.pairings?'pairings':'rules', base=`${slugify(t.name)}-${kind}`, title=`${t.name} — ${opt.pairings&&!opt.rules?'pairings & hole assignments':'rules'}`;
  const list=cvs.map((cv,i)=>({cv,name:cvs.length>1?`${base}-${i+1}.png`:`${base}.png`}));
  if(opt.returnCanvases) return list;
  await deliverImages(list,title); }
async function rulesSheetPDF(t,opt){
  opt=Object.assign({rules:true,pairings:false},opt||{}); if(!t){ toast('This event is not part of a tournament'); return; }
  try{ await loadJsPDF(); }catch(e){ toast(e.message); return; }
  try{ if(typeof loadQR==='function') await loadQR(); }catch(_){}
  const crest=await crestPNG().catch(()=>null), doc=new window.jspdf.jsPDF({unit:'pt',format:'letter'});
  [['ps400','PS-400.ttf','PublicSans','normal'],['ps700','PS-700.ttf','PublicSans','bold'],['ps800','PS-800.ttf','PublicSansXB','normal'],['cg700','CG-700.ttf','Cormorant','bold']].forEach(([k,f,fam,st])=>{ doc.addFileToVFS(f,PDF_FONTS[k]); doc.addFont(f,fam,st); });
  const NAVY=[15,42,56],GOLD=[199,161,58],GOLDL=[216,183,95],GOLDDK=[126,95,26],IVORY=[251,250,245],INK=[20,34,43],MUTED=[86,98,106],LINE=[225,217,198],WHITE=[255,255,255];
  const L=40,R2=572,W=612,H=792, font=(f,st,z,col)=>{ doc.setFont(f,st); doc.setFontSize(z); doc.setTextColor(...col); };
  const page=()=>{ doc.setFillColor(...IVORY); doc.rect(0,0,W,H,'F'); };
  const rs=tournamentRounds(t).slice().sort((a,b)=>a.day-b.day), evs=opt.ev?[opt.ev]:rs.map(roundEvent).filter(Boolean), ev0=evs[0]||null, course=courseById(t.course||(ev0&&ev0.defaultCourse)||homeCourseId()), mix=teeMixOf(t);
  const d0=parseD(t.startDate), when=d0?((t.days||1)>1?dateRange(t):d0.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'})):'';
  let y=0, pages=0;
  const need=h=>{ if(y+h>H-40){ doc.addPage(); page(); y=52; } };
  const section=(label,note)=>{ need(54); font('PublicSansXB','normal',7.8,GOLDDK); doc.text(label.toUpperCase(),L,y,{charSpace:1.2}); if(note){ font('PublicSans','normal',8.2,MUTED); doc.text(note,R2,y,{align:'right'}); } y+=7; doc.setDrawColor(...GOLD); doc.setLineWidth(1.2); doc.line(L,y,R2,y); y+=17; };
  const band=what=>{ if(pages++) doc.addPage(); page();
    const bandH=80; doc.setFillColor(...GOLD); doc.roundedRect(L,32,R2-L,bandH+4,8,8,'F'); doc.setFillColor(...NAVY); doc.roundedRect(L,32,R2-L,bandH,8,8,'F'); doc.rect(L,32+bandH-12,R2-L,8,'F');
    const cw=drawCrest(doc,crest,L+18,44,56), TX=L+18+(cw||47)+15, org=typeof orgName==='function'?orgName():(db.name||'');
    font('PublicSansXB','normal',6.8,GOLDL); doc.text(`${String(org||'').toUpperCase()}${CLUB&&CLUB.name&&CLUB.name!==org?' · '+CLUB.name.toUpperCase():''}`,TX,58,{charSpace:1.2});
    let z=26; doc.setFont('Cormorant','bold'); doc.setFontSize(z); while(z>15&&doc.getTextWidth(t.name)>R2-TX-16){ z-=1; doc.setFontSize(z); }
    font('Cormorant','bold',z,WHITE); doc.text(t.name,TX,84);
    font('PublicSans','normal',8.8,[214,218,220]); doc.text([when,course?course.name:'',what].filter(Boolean).join('  ·  '),TX,100);
    y=32+bandH+30; };
  /* words set across a width, a bold lead-in running into the rule's text; returns the height it takes */
  const flow=(runs,x,w,size,lh,draw)=>{ let cx=x, lines=1; for(const r of runs){ doc.setFont('PublicSans',r.b?'bold':'normal'); doc.setFontSize(size); const spw=doc.getTextWidth(' ');
      for(const wd of String(r.t).split(/\s+/).filter(Boolean)){ const ww=doc.getTextWidth(wd); if(cx>x&&cx+ww>x+w){ cx=x; lines++; } if(draw){ doc.setTextColor(...(r.c||INK)); doc.text(wd,cx,y+(lines-1)*lh); } cx+=ww+spw; } } return lines*lh; };
  if(opt.rules){ band('Tournament rules');
    // ---- the format, in words
    const rows=rulesFormatRows(t);
    if(rows.length){ section('Tournament format');
      const LW=Math.min(170,Math.max(...rows.map(r=>{ doc.setFont('PublicSans','bold'); doc.setFontSize(10.6); return doc.getTextWidth(r[0]); }))+26), TW=R2-L-LW-30, hs=rows.map(r=>{ doc.setFont('PublicSans','normal'); doc.setFontSize(10); return Math.max(28,doc.splitTextToSize(r[1],TW).length*13.2+15); }), cardH=hs.reduce((a,b)=>a+b,0);
      need(cardH+10); doc.setFillColor(...WHITE); doc.setDrawColor(...LINE); doc.setLineWidth(.8); doc.roundedRect(L,y-8,R2-L,cardH,8,8,'FD');
      rows.forEach((r,i)=>{ if(i){ doc.setDrawColor(...LINE); doc.setLineWidth(.6); doc.line(L+14,y-8,R2-14,y-8); } font('PublicSans','bold',10.6,NAVY); doc.text(r[0],L+16,y+9); font('PublicSans','normal',10,INK); doc.text(doc.splitTextToSize(r[1],TW),L+16+LW,y+9,{lineHeightFactor:1.32}); y+=hs[i]; });
      y+=20; }
    // ---- the tee box challenge
    if(mix){ section('Tee box challenge',mix.per==='round'?'Over the round':'On each nine');
      const runs=[{t:'Each team must use the following tee boxes'},{t:teeMixPer(mix)+'.',b:true},{t:'Teams choose which holes to play from each tee.'}], fh=flow(runs,L,R2-L,10.2,13.6,false); need(fh+78); flow(runs,L,R2-L,10.2,13.6,true); y+=fh+4;
      const n=mix.tees.length, gap=10, tw=(R2-L-gap*(n-1))/n, th=56;
      mix.tees.forEach((x,i)=>{ const tx=L+i*(tw+gap), ink=TEE_INK[String(x.name).toLowerCase().split('/')[0]]||MUTED;
        doc.setFillColor(...WHITE); doc.setDrawColor(...LINE); doc.setLineWidth(.8); doc.roundedRect(tx,y,tw,th,7,7,'FD');
        doc.setFillColor(...ink); doc.setDrawColor(...(ink[0]>240&&ink[1]>240?MUTED:ink)); doc.setLineWidth(.7); doc.circle(tx+20,y+th/2,7.5,'FD');
        font('Cormorant','bold',32,NAVY); const nw=doc.getTextWidth(String(x.n)); doc.text(String(x.n),tx+38,y+th/2+10);
        font('PublicSansXB','normal',10.4,INK); doc.text(String(x.name).toUpperCase(),tx+38+nw+8,y+th/2+4,{charSpace:1}); font('PublicSans','normal',7.6,MUTED); doc.text(`hole${x.n===1?'':'s'} ${mix.per==='round'?'in the round':'a nine'}`,tx+38+nw+8,y+th/2+15); });
      y+=th+28; }
    // ---- the rule sheet typed in Tournament details
    const blocks=ruleBlocks(t.rules), sign=blocks.length&&blocks[blocks.length-1].h&&!blocks[blocks.length-1].items.length?blocks.pop():null;
    blocks.forEach(b=>{ if(!b.items.length) return; section(b.h||'Rules');
      b.items.forEach(it=>{ const runs=it.label?[{t:it.label+':',b:true,c:NAVY},{t:it.text}]:[{t:it.text}], fh=flow(runs,L+16,R2-L-16,10.2,13.8,false); need(fh+6); doc.setFillColor(...GOLD); doc.circle(L+5,y-3.2,2,'F'); flow(runs,L+16,R2-L-16,10.2,13.8,true); y+=fh+6; });
      y+=14; });
    if(sign){ need(30); font('PublicSansXB','normal',10,NAVY); doc.text(sign.h.toUpperCase(),W/2,y+4,{align:'center',charSpace:1.6}); const sw=doc.getTextWidth(sign.h.toUpperCase())+sign.h.length*1.6; doc.setDrawColor(...GOLD); doc.setLineWidth(1); doc.line(W/2-sw/2-44,y+.5,W/2-sw/2-12,y+.5); doc.line(W/2+sw/2+12,y+.5,W/2+sw/2+44,y+.5); y+=30; }
    // ---- the live leaderboard: a QR that opens the board and nothing else (the owner, Dec 9: "the qr on the rules sheet should be leaderboard only") — scoring is the scorecard's own QR
    if(ev0){ const link=scoringLink(ev0)+'&view=board', short=link.replace(/^https?:\/\//,''), h=70; need(h+10); if(!opt.image&&y<H-40-h-8) y=H-40-h-8;   // printed, the strip sits at the foot of the page; as an image it follows the rules, so the page crops to its content
      doc.setFillColor(...WHITE); doc.setDrawColor(...NAVY); doc.setLineWidth(1.3); doc.roundedRect(L,y,R2-L,h,9,9,'FD');
      const qs=50, drew=typeof drawQR==='function'?drawQR(doc,link,L+14,y+10,qs):0, TX=L+14+(drew?qs+16:2);
      font('PublicSansXB','normal',7.8,GOLDDK); doc.text('LIVE LEADERBOARD',TX,y+19,{charSpace:1.4});
      let lz=12.5; doc.setFont('PublicSans','bold'); doc.setFontSize(lz); while(lz>7.5&&doc.getTextWidth(short)>R2-TX-16){ lz-=.5; doc.setFontSize(lz); }
      font('PublicSans','bold',lz,NAVY); doc.text(doc.splitTextToSize(short,R2-TX-16)[0],TX,y+37);
      font('PublicSans','normal',9,INK); doc.text(doc.splitTextToSize(`${drew?'Scan the code with your phone camera':'Open the link'} to follow the standings as the scores come in.`,R2-TX-16).slice(0,2),TX,y+53,{lineHeightFactor:1.25}); y+=h+10; } }
  if(opt.pairings){ for(const ev of evs.filter(e=>e.groups.some(g=>g.players.length))){ const list=pairingList(ev), r=rs.find(x=>x.eventId===ev.id);
      band((rs.length>1&&r?dayLabel(t,r.day).split(' · ')[0]+' · ':'')+'Pairings & hole assignments');
      const sg=[...new Set(list.map(x=>x.sg).filter(Boolean))], times=list.some(x=>x.time), teamEv=list.some(x=>x.teams.some(tm=>tm.key));
      section('Pairings & hole assignments',[`${list.length} groups`,`${list.reduce((a,x)=>a+x.g.players.length,0)} players`,sg.length===1?'Shotgun at '+fmtTime(sg[0]):times?'Tee times':'Shotgun start'].join('  ·  '));
      const maxP=Math.max(...list.map(x=>x.g.players.length)), avail=H-40-y, cols=[2,3,4].find(c=>Math.ceil(list.length/c)*(30+maxP*12.4+10)<=avail)||4, fs=cols>=4?8.4:cols===3?9.2:10, lh=fs+2.6, gap=10, cw=(R2-L-gap*(cols-1))/cols, ch=30+maxP*lh+6, perCol=Math.ceil(list.length/cols);
      const y0=y; list.forEach((x,i)=>{ const col=Math.floor(i/perCol), row=i%perCol; let cx=L+col*(cw+gap), cy=y0+row*(ch+8);
        if(cy+ch>H-36){ return; }
        doc.setFillColor(...WHITE); doc.setDrawColor(...LINE); doc.setLineWidth(.8); doc.roundedRect(cx,cy,cw,ch,6,6,'FD');
        doc.setFillColor(...NAVY); doc.roundedRect(cx,cy,cw,20,6,6,'F'); doc.rect(cx,cy+12,cw,8,'F');
        font('PublicSansXB','normal',cols>=4?8.6:9.6,WHITE); doc.text((x.multi&&x.course?x.course+' · ':'')+x.where.toUpperCase(),cx+9,cy+13.6,{charSpace:.6});
        font('PublicSans','bold',cols>=4?7.6:8.2,GOLDL); doc.text([teamEv&&x.teams.length===1&&x.teams[0].no?'Team '+x.teams[0].no:'','ID '+x.g.code].filter(Boolean).join('  ·  '),cx+cw-9,cy+13.6,{align:'right'});
        let py=cy+20+lh+1; x.teams.forEach(tm=>{ tm.players.forEach((p,k)=>{ font('PublicSans',k===0&&x.teams.length>1?'bold':'normal',fs,INK); const nm=doc.splitTextToSize(p.name+(x.teams.length>1&&k===0&&tm.no?'  (Team '+tm.no+')':''),cw-18)[0]; doc.text(nm,cx+9,py); py+=lh; }); }); });
      y=y0+perCol*(ch+8)+6; } }
  if(opt.returnDoc) return doc;
  doc.save(`${slugify(t.name)}-${opt.rules&&opt.pairings?'rules-and-pairings':opt.pairings?'pairings':'rules'}.pdf`); toast(opt.pairings&&!opt.rules?'Pairings sheet downloaded':'Rules sheet downloaded');
}
/* ---- E-mail the pairings, hole assignments and rules to the field: one message per player — where THEY start and with whom on top,
   then the format, the tee box challenge and the rules, then every group — with the PDF (rules + pairings) attached. Names only. */
function fieldMailHTML(t,ev,me){ const P='margin:0 0 12px;font:15px/1.5 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#14222B', H2='margin:22px 0 8px;font:800 11px -apple-system,Segoe UI,Helvetica,Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#7E5F1A;border-bottom:2px solid #C7A13A;padding-bottom:5px';
  const list=pairingList(ev), mix=teeMixOf(t), mine=me?list.find(x=>x.g.players.some(p=>p.memberId===me.id)):null, sgT=x=>x.sg?' · shotgun at '+fmtTime(x.sg):'';
  const names=x=>x.teams.map(tm=>tm.players.map(p=>esc(p.name)).join(', ')).join(' &nbsp;·&nbsp; ');
  let h='';
  if(me) h+=`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 16px"><tr><td bgcolor="#FBF4E0" style="background:#FBF4E0;border:1px solid #E3DCC9;border-left:5px solid #C7A13A;border-radius:8px;padding:14px 16px;font:15px/1.5 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#14222B">${mine?`<div style="font:800 11px -apple-system,Segoe UI,Helvetica,Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#7E5F1A">Your start</div><div style="font:700 22px Georgia,serif;color:#0F2A38;margin:2px 0 4px">${esc((mine.course?mine.course+' · ':'')+mine.where)}${esc(sgT(mine))}</div><div>${mine.teams.length===1&&mine.teams[0].no?`<b>Team ${esc(mine.teams[0].no)}:</b> `:''}${names(mine)}</div><div style="color:#56626A;font-size:13px;margin-top:4px">Live scoring group ID <b style="color:#0F2A38;letter-spacing:.08em">${esc(mine.g.code)}</b></div>`:'Your group is not set yet — the golf shop will place you.'}</td></tr></table>`;
  const rows=rulesFormatRows(t);
  if(rows.length) h+=`<div style="${H2}">Tournament format</div>`+rows.map(r=>`<p style="${P};margin-bottom:6px"><b style="color:#0F2A38">${esc(r[0])}:</b> ${esc(r[1])}</p>`).join('');
  if(mix) h+=`<div style="${H2}">Tee box challenge</div><p style="${P}">Each team must use the following tee boxes <b>${esc(teeMixPer(mix))}</b>: <b>${esc(teeMixText(mix,' · '))}</b>. Teams choose which holes to play from each tee.</p>`;
  const blocks=ruleBlocks(t.rules); blocks.forEach(b=>{ if(!b.items.length){ if(b.h) h+=`<p style="${P};margin-top:18px;text-align:center;font-weight:800;letter-spacing:.08em;color:#0F2A38">${esc(b.h)}</p>`; return; } h+=`<div style="${H2}">${esc(b.h||'Rules')}</div>`+b.items.map(i=>`<p style="${P};margin-bottom:6px">${i.label?`<b style="color:#0F2A38">${esc(i.label)}:</b> `:''}${esc(i.text)}</p>`).join(''); });
  h+=`<div style="${H2}">Pairings &amp; hole assignments</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">`+list.map(x=>`<tr><td valign="top" width="104" style="padding:7px 8px 7px 0;border-bottom:1px solid #E3DCC9;font:700 13px -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#0F2A38;white-space:nowrap">${esc((x.multi&&x.course?x.course+' ':'')+x.where)}</td><td valign="top" style="padding:7px 0;border-bottom:1px solid #E3DCC9;font:13.5px/1.45 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#14222B${mine===x?';background:#FBF4E0':''}">${names(x)}</td></tr>`).join('')+'</table>';
  return h; }
function fieldMailText(t,ev,me){ const list=pairingList(ev), mix=teeMixOf(t), mine=me?list.find(x=>x.g.players.some(p=>p.memberId===me.id)):null, out=[];
  if(mine) out.push(`YOUR START: ${(mine.course?mine.course+' · ':'')+mine.where}${mine.sg?' · shotgun at '+fmtTime(mine.sg):''}`,mine.teams.map(tm=>tm.players.map(p=>p.name).join(', ')).join(' · '),`Live scoring group ID ${mine.g.code}`,'');
  rulesFormatRows(t).forEach(r=>out.push(r[0]+': '+r[1])); if(mix) out.push('',`Tee box challenge ${teeMixPer(mix)}: ${teeMixText(mix)}. Teams choose which holes to play from each tee.`);
  ruleBlocks(t.rules).forEach(b=>{ out.push('',b.h||''); b.items.forEach(i=>out.push('- '+(i.label?i.label+': ':'')+i.text)); });
  out.push('','PAIRINGS & HOLE ASSIGNMENTS'); list.forEach(x=>out.push(`${(x.multi&&x.course?x.course+' ':'')+x.where}: ${x.teams.map(tm=>tm.players.map(p=>p.name).join(', ')).join(' · ')}`)); return out.join('\n'); }
function emailFieldDrawer(t,ev){ if(!t) return; const rs=tournamentRounds(t).slice().sort((a,b)=>a.day-b.day); ev=ev||rs.map(roundEvent).find(e=>e&&e.groups.some(g=>g.players.length)); if(!ev||!ev.groups.some(g=>g.players.length)){ toast('Build the groups first'); return; }
  const ok=m=>m&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(m.email||'').trim()), ps=evPlayers(ev).map(x=>x.p), seen=new Set(), people=[], none=[];
  ps.forEach(p=>{ const m=p.memberId?(memberById(p.memberId)||personById(p.memberId)):null; if(ok(m)){ const e=String(m.email).trim().toLowerCase(); if(!seen.has(e)){ seen.add(e); people.push({id:m.id,email:String(m.email).trim(),name:memberName(m)}); } } else none.push(p.name); });
  const noGroup=(ev.pool||[]).length, d0=parseD(ev.date||t.startDate), day=d0?d0.toLocaleDateString('en-US',{weekday:'long'}):'the tournament', sig0=typeof mySignature==='function'?mySignature():null, meMail=typeof whoAmI==='function'?whoAmI():'';
  // who it is from: starts as the login, and whoever is really sending it (the pro on the president's login) picks or types themselves and where replies go
  const fromNow=()=>{ const F=typeof mailFromRead==='function'&&$('fmFWho')?mailFromRead('fmF'):Object.assign({replyTo:''},sig0||{}); return F; }, testTo=()=>{ const F=fromNow(); return (!F.error&&F.replyTo)||meMail; };
  const build=async(to,intro,subject,attach,F)=>{ const sig=F&&F.name?F:null, rt=F&&F.replyTo?{reply_to:F.replyTo}:{}; let att=null; if(attach){ const doc=await rulesSheetPDF(t,{rules:true,pairings:true,ev,returnDoc:true}); if(doc) att=[{filename:slugify(t.name)+'-rules-and-pairings.pdf',content:doc.output('datauristring').split(',')[1]}]; }
    const paras=String(intro||'').split('\n').map(x=>x.trim()).filter(Boolean), P='margin:0 0 12px;font:15px/1.5 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#14222B';
    const msg=m=>Object.assign({to:m.email,subject,text:(paras.length?paras.join('\n\n')+'\n\n':'')+fieldMailText(t,ev,m),html:mailHTML({title:t.name,html:paras.map(p=>`<p style="${P}">${esc(p)}</p>`).join('')+fieldMailHTML(t,ev,m),cta:{href:(()=>{ const g=ev.groups.find(x=>x.players.some(p=>p.memberId===m.id)); return g?groupLink(ev,g):scoringLink(ev); })(),label:'Open live scoring'},signature:sig}),attachments:att||undefined},rt);
    let sent=0; const errors=[]; for(let i=0;i<to.length;i+=4){ const part=to.slice(i,i+4), out=await Promise.all(part.map(m=>sendMail(msg(m)).catch(e=>({error:String(e&&e.message||e)})))); out.forEach((r,j)=>{ if(r&&r.error) errors.push({to:part[j].email,error:r.error}); else sent++; }); const st=$('fmSt'); if(st) st.textContent=`Sending… ${Math.min(i+4,to.length)} of ${to.length}`; }
    return {sent,failed:errors.length,errors}; };
  openDrawer({kicker:t.name,title:'E-mail pairings & rules',saveLabel:`Send to ${people.length} player${people.length===1?'':'s'}`,
    body:`<p style="margin:0">Every player gets their own message: <b>where they start and who they play with</b> on top, then the format, ${teeMixOf(t)?'the tee box challenge, ':''}the rules and every group’s hole assignment.</p>
      <div class="banner" id="fmWho"><b>${people.length}</b> of ${ps.length} players have an e-mail on file.${none.length?` Without one: ${esc(none.slice(0,12).join(', '))}${none.length>12?` and ${none.length-12} more`:''}.`:''}${noGroup?` <b>${noGroup}</b> ${noGroup===1?'is':'are'} not in a group yet.`:''}</div>
      ${scoringIsOff(ev)?`<p class="hint" id="fmOff" style="margin:0">Live scoring is off for this round, so the link in the e-mail says “Live scoring is not active yet for this event” until you turn it on — it then opens each player’s own group.</p>`:''}`+
      field('Subject','fmS',`${t.name} — pairings, hole assignments and rules`)+
      field('Opening lines','fmI',`Here are the pairings and hole assignments for ${day}, with the tournament rules.`,{type:'textarea',hint:'Optional. Your start, the rules and the pairings follow it.'})+
      (typeof mailFromHTML==='function'?mailFromHTML(Object.assign({replyTo:''},sig0||{}),'fmF',{compact:true}):'')+
      `<label class="check"><input type="checkbox" id="fmA" checked>Attach the rules sheet and the pairings as a PDF</label>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button class="btn sm" type="button" id="fmPrev">Preview</button><button class="btn sm" type="button" id="fmTest"${ok({email:meMail})?'':' disabled'}>Send a test to ${esc(meMail||'me')}</button><span class="muted" id="fmSt" style="font-size:13px"></span></div>`,
    wire:r=>{ r.querySelector('#fmPrev').onclick=()=>{ const w=window.open('','_blank'); if(!w){ toast('Allow pop-ups to preview'); return; } const m=people[0]||{id:'',email:'',name:''}; w.document.write(mailHTML({title:t.name,html:String(fv('fmI')||'').split('\n').filter(x=>x.trim()).map(p=>`<p style="margin:0 0 12px;font:15px/1.5 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#14222B">${esc(p)}</p>`).join('')+fieldMailHTML(t,ev,m),signature:(F=>!F.error&&F.name?F:null)(fromNow())})); w.document.close(); };
      const tb=r.querySelector('#fmTest'), paintTest=()=>{ const to=testTo(); tb.textContent='Send a test to '+(to||'me'); tb.disabled=!ok({email:to}); };
      if(typeof mailFromWire==='function') mailFromWire(r,'fmF',paintTest);
      tb.onclick=async()=>{ const F=fromNow(); if(F.error){ toast(F.error); return; } const to=testTo(); tb.disabled=true; $('fmSt').textContent='Sending the test…'; const me=people.find(p=>p.email.toLowerCase()===String(to).toLowerCase())||people.find(p=>p.email.toLowerCase()===String(meMail).toLowerCase())||{id:(people[0]||{}).id||'',email:to,name:''}; const R=await build([Object.assign({},me,{email:to})],fv('fmI'),'[Test] '+fv('fmS'),$('fmA').checked,F); tb.disabled=false; $('fmSt').textContent=R.sent?'Test sent to '+to:'Test failed: '+((R.errors[0]||{}).error||'not sent'); }; },
    save:()=>{ if(!people.length){ toast('Nobody in this field has an e-mail on file'); return false; } const subject=fv('fmS').trim(); if(!subject){ toast('Give it a subject'); return false; }
      const F=fromNow(); if(F.error){ toast(F.error); return false; }
      if(!confirm(`Send to ${people.length} player${people.length===1?'':'s'} now${F.name?' from '+F.name:''}${F.replyTo?' — replies go to '+F.replyTo:''}?`)) return false;
      const intro=fv('fmI'), attach=$('fmA').checked, sig=F.name?F:null;
      return build(people,intro,subject,attach,F).then(async R=>{
        if(!R.sent){ toast('Nothing went out: '+((R.errors[0]||{}).error||'the mailer refused')); return false; }
        if(typeof ntSaveRow==='function') await ntSaveRow({tid:t.id,kind:'email',channels:['email'],subject,html:fieldMailHTML(t,ev,null),text:fieldMailText(t,ev,null),results:{email:R},audience:{kind:'field',label:t.name+' — the field'},to_count:people.length,sent:R.sent,failed:R.failed,errors:R.errors,signature:sig||(F.replyTo?{replyTo:F.replyTo}:null),sent_by:meMail,sent_name:(sig&&sig.name)||''}); if(typeof mailFromRemember==='function') mailFromRemember(F);
        toast(`${R.sent} e-mailed${R.failed?' · '+R.failed+' failed: '+R.errors[0].error:''}`); }); }});
}
