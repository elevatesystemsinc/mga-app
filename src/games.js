/* =====================================================================
   Club Hub — Games (small groups). The regular game: who played, live scoring through the Golf module, and any
   number of competitions ("pots") running at once on the same scores — stroke play paying three places, a best ball
   with partners drawn after the round, skins, dots, closest to the pin… each with its own entry, its own players and
   its own payout. The season Ledger totals it all.
   Data (group document):
     db.games=[{id,season,date,time,name,course,notes,status:'open'|'settled',payWhen:'after'|'before',settle:'pot'|'net',
                golfEventId,players:[{id,memberId,name,paid,extraIn,gpid}],          gpid = the player's id in the scoring event
                pots:[{id,kind:'format'|'skins'|'dots'|'manual',name,entry,inn:{pid:true},
                       rules:{game,scoring:'gross'|'net',teamSize,count,teamsBy:'hand'|'before'|'after',places:[60,30,10],skins:{…},dots:{…}},
                       teams:{gpid:'S1'},draw:{at,method,size,log:[{at,reason}]},tally:{pid:{Sandy:1}},payouts:[{id,pid,amount,note}]}]}]
     db.ledgerAdj=[{id,season,date,memberId,amount,desc}]                 side bets, settle-ups, corrections
     g.side={[group id]:{game,v,played,net:{pid:$}}}                      the carts' own side games, snapshotted by sideSync
   A player's in = Σ entries of the pots they are in (+ extras); out = Σ payouts; net = out − in + side games (+ adjustments).
   Everyone plays their own ball once; every competition is scored from those scores (potPub). Only a one-ball game
   (scramble, foursomes, greensome) changes how the round is played, and then it is the event's format.
   ===================================================================== */
I.trophy=svg('<path d="M8 4h8v5a4 4 0 01-8 0z"/><path d="M8 6H5a3 3 0 003 3M16 6h3a3 3 0 01-3 3"/><path d="M12 13v4M9 20h6"/>');
I.cash=svg('<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M7 12h.01M17 12h.01"/>');
NAV.splice(1,0,['games','Games',I.trophy],['ledger','Ledger',I.cash]);
ORG_NAV.group=['dash','games','ledger','tournaments','golf','members'];   // small groups run their own tournaments too
view.gameId=null; view.lrange='season'; view.gdesign=null;
const isGroup=()=>!!db&&db.kind==='group';
const POT_KINDS={format:'Competition',skins:'Skins',dots:'Dots / doodah',manual:'Winners by hand',swing:'Two swingers against the field'};
const TEAMS_BY={hand:'picked by hand',before:'drawn before the round',after:'drawn after the round'};
function gamesData(){
  db.games=db.games||[]; db.ledgerAdj=db.ledgerAdj||[];
  for(const g of db.games) if(g.noPar3){ (g.pots||[]).forEach(p=>{ if(p.kind!=='manual') p.rules.noPar3=true; }); delete g.noPar3; }   // the switch moved from the game to each competition
  for(const g of db.games){ g.players=g.players||[];
    if(!g.pots){   // games from before pots: entry → the main pot, skins entry → a skins pot, old payouts by kind
      g.pots=[]; const inAll=Object.fromEntries(g.players.map(p=>[p.id,true]));
      g.pots.push({id:uid(),kind:'finish',name:'Main game',entry:n0(g.entry),inn:inAll,rules:{},payouts:(g.payouts||[]).filter(x=>x.kind==='places').map(x=>({id:x.id,pid:x.pid,amount:x.amount,note:x.note}))});
      if(n0(g.skinsEntry)||(g.payouts||[]).some(x=>x.kind==='skins')) g.pots.push({id:uid(),kind:'skins',name:'Skins',entry:n0(g.skinsEntry),inn:Object.fromEntries(g.players.filter(p=>p.inSkins!==false).map(p=>[p.id,true])),rules:g.skinsRules||{},payouts:(g.payouts||[]).filter(x=>x.kind==='skins').map(x=>({id:x.id,pid:x.pid,amount:x.amount,note:x.note}))});
      const man=(g.payouts||[]).filter(x=>x.kind==='manual'); if(man.length) g.pots.push({id:uid(),kind:'manual',name:'Other payouts',entry:0,inn:{},rules:{},payouts:man.map(x=>({id:x.id,pid:x.pid,amount:x.amount,note:x.note}))});
      delete g.payouts; }
    if(!g.payWhen) g.payWhen='after'; if(!g.settle) g.settle='pot';
    g.pots.forEach(p=>{ p.inn=p.inn||{}; p.payouts=p.payouts||[]; p.rules=p.rules||{};
      if(p.kind==='finish'){   // the old "main game" becomes an ordinary competition with the game's format
        p.kind='format'; const C=catalogById(g.game||g.format||'stroke')||catalogById('stroke');
        Object.assign(p.rules,{game:C.id,scoring:g.net?'net':'gross',teamSize:g.teamSize||(C.sizes?C.sizes[0]:1),count:g.count||1,teamsBy:p.rules.teamsBy||'hand'}); }
      if(p.kind==='skins'){ p.rules.game='skins'; const sk=p.rules.skins=p.rules.skins||{}; if(sk.validate==='gross') sk.validate='par'; if(sk.validate==='net') sk.validate='netpar'; if(!sk.mode) sk.mode='pot'; }
      if(p.kind==='dots') p.rules.game='dots';
      if(p.kind==='format'){ if(!p.rules.game) p.rules.game='stroke'; if(!p.rules.scoring) p.rules.scoring=g.net?'net':'gross'; if(!p.rules.teamsBy) p.rules.teamsBy='hand'; } }); }
  return db.games;
}
const seasonGames=()=>gamesData().filter(g=>g.season===Y()).sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.time||'').localeCompare(a.time||''));
const GAME=()=>gamesData().find(g=>g.id===view.gameId);
const gMoney=v=>Math.abs(n0(v)-Math.round(n0(v)))<0.005?fmt(v):fmt2(v);
const gSigned=v=>n0(v)>0.004?'+'+gMoney(v):n0(v)<-0.004?'−'+gMoney(Math.abs(v)):gMoney(0);
const gpName=p=>p.memberId?(memberName(memberById(p.memberId))||p.name||'Member'):(p.name||'Guest');
/* who a game can draw on: the whole club directory, the group's own members first — a small group plays with anyone at
   the club, and a player needs no membership in the group to be in a game (the Ledger and the sheets name them from the
   directory) */
function gamePool(){ const inGrp=new Set(members().filter(m=>m.status!=='Inactive').map(m=>m.id));
  return persons().filter(p=>p.status!=='Inactive').map(p=>Object.assign({},p,{inGroup:inGrp.has(p.id)})).sort((a,b)=>(b.inGroup-a.inGroup)||memberName(a).localeCompare(memberName(b))); }
const poolTag=x=>x.inGroup?'':'<span class="chip inact" title="In the club directory, not a member of this group">Club</span>';
const potIn=(pot,p)=>!!pot.inn[p.id];
const potPlayers=(g,pot)=>g.players.filter(p=>potIn(pot,p));
const potTotal=(g,pot)=>sum(potPlayers(g,pot),()=>n0(pot.entry));
const potPaid=pot=>sum(pot.payouts,x=>x.amount);
const gpIn=(g,p)=>sum(g.pots.filter(pot=>potIn(pot,p)),pot=>n0(pot.entry))+n0(p.extraIn);
const gpOut=(g,p)=>sum(g.pots,pot=>sum(pot.payouts.filter(x=>x.pid===p.id),x=>x.amount));
/* what a player is up or down in the carts' own side games that day (g.side, the hub's snapshot of golf_side — sideSync below) */
const gpSide=(g,p)=>{ let t=0; const S=g.side||{}; for(const k in S){ const v=S[k]&&S[k].net?+S[k].net[p.id]||0:0; t+=v; } return Math.round(t*100)/100; };
function gameMoney(g){ const total=sum(g.pots,pot=>potTotal(g,pot))+sum(g.players,p=>n0(p.extraIn)), paid=sum(g.pots,potPaid);
  return {total,paid,left:total-paid,unpaid:g.players.filter(p=>!p.paid&&gpIn(g,p)>0).length,entry:sum(g.pots.filter(p=>p.kind!=='manual'),p=>n0(p.entry))}; }
const gameEvent=g=>g&&g.golfEventId?golfData().events.find(e=>e.id===g.golfEventId):null;
const gameTitle=g=>g.name||(orgShort()+' game');
const gameName=g=>g.pots.filter(p=>p.kind!=='manual').map(p=>p.name).join(' · ')||(g.cart?'Cart game — no pots':'No competitions yet');
const gameWhen=g=>(g.date?shortDate(g.date):'Date TBD')+(g.time?' · '+fmtTime(g.time):'');
const isUpcoming=g=>{ const d=parseD(g.date); if(!d) return true; const now=new Date(); now.setHours(0,0,0,0); return d>=now; };
/* the catalog entry behind a pot and what it implies */
const potCat=pot=>catalogById(pot.rules.game)||catalogById(pot.kind==='skins'?'skins':pot.kind==='dots'?'dots':'stroke');
const potEngine=pot=>{ const C=potCat(pot); const E=engineFrom(C,pot.rules.teamSize||(C.sizes?C.sizes[0]:(C.engine.teamSize||1)),pot.rules.count||1,pot.rules.pattern); if(E.format==='match'&&pot.rules.matchBy) E.matchBy=pot.rules.matchBy; if(pot.rules.all918!=null) E.all918=!!pot.rules.all918; return E; };
const potIsTeam=pot=>pot.kind==='format'&&(()=>{ const E=potEngine(pot); return !!((FORMATS[E.format]||{}).team)&&E.teamSize>=2; })();
const potOneBall=pot=>pot.kind==='format'&&(FORMATS[potEngine(pot).format]||{}).entry==='team';
const potTeamsKnown=pot=>!!(pot.teams&&Object.keys(pot.teams).length);
const kindOfGame=id=>{ const C=catalogById(id); return !C?'manual':C.id==='swing'?'swing':C.id==='skins'?'skins':C.id==='dots'?'dots':C.manual?'manual':'format'; };
/* The Swing (golfcore swingResult): no pot and no entry — a stake a hole on the front and another on the back, two swingers
   (game player ids on pot.swingers) against every pair of the others who are in it; the money is one signed figure a player */
const swingRules=pot=>{ const r=pot.rules.swing=Object.assign({front:1,back:2,net:true},pot.rules.swing||{}); r.front=Math.max(0,n0(r.front)); r.back=Math.max(0,n0(r.back)); return r; };
const potSwingers=(g,pot)=>(pot.swingers||[]).map(id=>g.players.find(p=>p.id===id)).filter(p=>p&&potIn(pot,p)).slice(0,2);
const potEntryTxt=pot=>pot.kind==='swing'?(()=>{ const r=swingRules(pot); return r.front===r.back?gMoney(r.front)+' a hole':gMoney(r.front)+' / '+gMoney(r.back)+' a hole'; })():gMoney(pot.entry);
function swingCalc(g,pot){ const ev=gameEvent(g); if(!ev) return null; const c=potComp(g,pot); return swingOfComp(publicEvent(ev),c,scoresFor(ev)); }
function potSummary(pot){
  if(pot.kind==='swing') return 'The Swing · '+swingStakeTxt(swingRules(pot))+' · net best ball against every two-man team';
  if(pot.kind==='skins') return 'Skins · '+skinsRuleText(skinsRulesOf(pot));
  if(pot.kind==='dots') return 'Dots · '+dotsRuleText(pot);
  if(pot.kind==='manual') return (potCat(pot).name||'Winners entered by hand');
  const E=potEngine(pot), C=potCat(pot); let s=catName(C,E.countPattern)+(potIsTeam(pot)?` · ${E.teamSize}-player teams`:'')+' · '+(pot.rules.scoring||'gross');
  if(potIsTeam(pot)) s+=' · partners '+TEAMS_BY[pot.rules.teamsBy||'hand'];
  if(pot.rules.nassau) s+=' · '+stakesText(nassauStakes(pot));
  else if(pot.rules.places&&pot.rules.places.length) s+=' · pays '+pot.rules.places.join(' / ')+'%';
  return s;
}
const nassauStakes=pot=>Object.assign({front:5,back:5,total:10},pot.rules.nassau||{});
/* the bets in words: only the ones with money on them; one bet on the 18 = winner takes the pot */
const stakesText=ns=>{ const b=[]; if(n0(ns.front)>0) b.push('front '+gMoney(ns.front)); if(n0(ns.back)>0) b.push('back '+gMoney(ns.back)); if(n0(ns.total)>0) b.push('18 '+gMoney(ns.total)); return b.length===1&&n0(ns.total)>0?`${gMoney(ns.total)} on the 18 — winner takes the pot`:b.join(' · ')||'no stakes'; };
function newPot(game,g,extra){
  const kind=kindOfGame(game), C=catalogById(game)||catalogById('stroke');
  const pot={id:uid(),kind,name:C.variants?catName(C):C.name.replace(/ \(.*$/,''),entry:kind==='manual'?0:5,inn:Object.fromEntries((g&&kind!=='manual'?g.players:[]).map(p=>[p.id,true])),rules:{game},payouts:[]};
  if(kind==='format'){ Object.assign(pot.rules,{scoring:'net',teamSize:C.engine.teamSize||(C.sizes?C.sizes[0]:1),count:1,teamsBy:(C.engine.draw==='after'?'after':'hand'),places:[]}); pot.entry=20;
    if(C.engine.format==='match'&&C.engine.matchScoring==='nassau'&&(C.engine.teamSize||1)>1){ pot.rules.nassau=C.id==='waltz123'?{front:0,back:0,total:20}:{front:5,back:5,total:10}; pot.entry=20; }   // the waltz: one bet, winner takes the pot
    if(C.engine.all918) pot.rules.all918=true; }
  if(kind==='skins'){ pot.rules.skins={net:true,grossBeatsNet:true,validate:'netpar',mode:'pot',live:false}; }
  if(kind==='dots'){ pot.rules.dots=Object.assign({},DOTS_DEFAULT); pot.entry=2; }
  if(kind==='swing'){ pot.entry=0; pot.rules.swing={front:1,back:2,net:true}; pot.swingers=[]; }
  return Object.assign(pot,extra||{});
}
/* a game and its scoring event go together */
function deleteGame(g){ const ev=gameEvent(g); if(ev){ golfData().events=golfData().events.filter(e=>e!==ev); if(CLOUD&&sessionOK) Promise.resolve(deleteEventRow(ev.id)).then(r=>{ if(r&&r.error) toast('The scoring page could not be taken down: '+r.error.message); }).catch(e=>toast('The scoring page could not be taken down: '+(e.message||e))); } db.games=db.games.filter(x=>x!==g); }   // a row left behind would hold the link for the next game of the day (publishEvent clears such an orphan, but say so)
function addPlayer(g,o){ const p={id:uid(),memberId:o.memberId||'',name:o.name||'',paid:false,extraIn:0,gpid:''}; g.players.push(p); g.pots.forEach(pot=>{ if(pot.kind!=='manual') pot.inn[p.id]=true; }); return p; }
/* out of the game completely: every competition, the payouts, the teams, the scoring event and their scores (so the
   leaderboard and the phones drop them too). The designer passes {keepEvent:true} — its draft only touches the event
   when it is saved (syncGameEvent then prunes), so Cancel leaves the round as it was. */
function removePlayer(g,p,opt){ g.players=g.players.filter(x=>x!==p); g.pots.forEach(pot=>{ delete pot.inn[p.id]; pot.payouts=pot.payouts.filter(x=>x.pid!==p.id); if(pot.swingers) pot.swingers=pot.swingers.filter(x=>x!==p.id); if(pot.teams&&p.gpid) delete pot.teams[p.gpid]; if(pot.sitOut&&p.gpid) pot.sitOut=pot.sitOut.filter(x=>x!==p.gpid); });
  const ev=gameEvent(g); if(ev&&p.gpid&&!(opt&&opt.keepEvent)) removeEventPlayer(ev,p.gpid); }

/* ---------- season ledger ---------- */
const QUARTERS=[['season','Season'],['q1','Q1'],['q2','Q2'],['q3','Q3'],['q4','Q4']];
function inRange(dateStr,range){ if(!range||range==='season') return true; const d=parseD(dateStr); if(!d) return false; return 'q'+(Math.floor(d.getMonth()/3)+1)===range; }
function ledgerRows(range){
  const R=new Map(); const row=(k,name)=>{ let r=R.get(k); if(!r){ r={key:k,name,games:0,inn:0,out:0,side:0,adj:0,last:''}; R.set(k,r); } if(!r.name&&name) r.name=name; return r; };
  for(const g of seasonGames()){ if(!inRange(g.date,range)) continue;
    for(const p of g.players){ const r=row(p.memberId||('guest:'+(p.name||'').trim().toLowerCase()),gpName(p)); r.memberId=p.memberId||''; r.games++; r.inn+=gpIn(g,p); r.out+=gpOut(g,p); r.side+=gpSide(g,p); if((g.date||'')>r.last) r.last=g.date||''; } }
  for(const a of db.ledgerAdj||[]){ if(a.season!==Y()||!inRange(a.date,range)) continue; const r=row(a.memberId,memberName(memberById(a.memberId))); r.memberId=a.memberId; r.adj+=n0(a.amount); }
  return [...R.values()].map(r=>Object.assign(r,{side:Math.round(r.side*100)/100,net:Math.round((r.out-r.inn+r.side+r.adj)*100)/100})).sort((a,b)=>b.net-a.net||a.name.localeCompare(b.name));
}
/* settlement for one game: what each player put in, took out and nets; and, for net settlement, who pays whom */
function settlement(g){
  const rows=g.players.map(p=>({p,name:gpName(p),inn:gpIn(g,p),out:gpOut(g,p)})).map(r=>Object.assign(r,{net:Math.round((r.out-r.inn)*100)/100})).sort((a,b)=>b.net-a.net||a.name.localeCompare(b.name));
  return {rows,inn:sum(rows,r=>r.inn),out:sum(rows,r=>r.out),transfers:settleUp(rows)};
}
/* The Swing is settled between the players, not out of a pot: the fewest payments that square its recorded figures */
function swingTransfers(g){ const m=new Map(); for(const pot of g.pots) if(pot.kind==='swing') for(const x of pot.payouts||[]) m.set(x.pid,(m.get(x.pid)||0)+(+x.amount||0));
  return settleUp([...m].map(([pid,net])=>{ const p=g.players.find(q=>q.id===pid); return {name:p?gpName(p):'—',net:Math.round(net*100)/100}; })); }
/* ---------- Games list ---------- */
function vGames(m){
  gamesData();
  if(view.gdesign) return vGameDesign(m);
  if(view.gameId&&GAME()) return vGame(m,GAME());
  view.gameId=null;
  const gs=seasonGames(), up=gs.filter(isUpcoming).reverse(), past=gs.filter(g=>!isUpcoming(g));
  const tot=gs.reduce((a,g)=>{ a.money+=gameMoney(g).total; a.players+=g.players.length; return a; },{money:0,players:0});
  const cols='grid-template-columns:120px minmax(0,1.5fr) minmax(0,1fr) 80px 100px 110px 40px';
  const row=g=>{ const mo=gameMoney(g), ev=gameEvent(g); return `<div class="tr num click" data-game="${g.id}" style="${cols}"><span>${g.date?shortDate(g.date).replace(/, \d{4}$/,''):'TBD'}${g.time?`<br><small class="muted">${fmtTime(g.time)}</small>`:''}</span><div class="cell2"><b class="trunc" style="color:var(--navy)">${esc(gameTitle(g))}</b><small class="trunc">${esc(gameName(g))}${ev&&isLiveNow(ev)?' · <span class="pos">● live</span>':''}</small></div><span class="muted">${g.players.length} player${g.players.length===1?'':'s'}${mo.unpaid&&!isUpcoming(g)?` · <span class="neg">${mo.unpaid} unpaid</span>`:''}</span><span class="r">${gMoney(mo.entry)}</span><span class="r">${gMoney(mo.total)}</span><span>${g.status==='settled'?'<span class="chip navy">Settled</span>':Math.abs(mo.left)>0.004&&!isUpcoming(g)?`<span class="chip warn">${gMoney(mo.left)} to pay out</span>`:isUpcoming(g)?'<span class="chip">Upcoming</span>':'<span class="chip ok">Paid out</span>'}</span><span class="ib">${I.chev}</span></div>`; };
  m.innerHTML=head('Games',`The ${esc(orgShort())}’s ${Y()} season: who played, what went in, what was paid out.`,btn('Cart game','gmCart','',I.users)+btn('New game','gmNew','pri',I.plus))+`
  <div class="grid g3">${kpi('Games this season',String(gs.length),`${past.length} played · ${up.length} upcoming`)}${kpi('Money through the group',gMoney(tot.money),'every pot, all games')}${kpi('Player-games',String(tot.players),gs.length?`${(tot.players/gs.length).toFixed(1)} players a game`:'')}</div>
  <div class="card" style="overflow:hidden">${gs.length?`<div class="tw"><div class="t" style="min-width:760px"><div class="tr th" style="${cols}"><span>Date</span><span>Game</span><span>Players</span><span class="r">All in</span><span class="r">Pots</span><span>Status</span><span></span></div>${up.concat(past).map(row).join('')}</div></div>`
  :`<div class="empty"><b>No games yet</b><span>Search the names of who’s playing, pick the competitions, save. Everyone scores on their phones and the group finishes the game itself — skins, the draw, the money.</span><div class="actions"><button class="btn" id="gmCart2">${I.users}Cart game</button><button class="btn pri" id="gmNew2">${I.plus}New game</button></div></div>`}</div>`;
  $('gmNew').onclick=()=>designGame(null); const n2=$('gmNew2'); if(n2) n2.onclick=()=>designGame(null);
  $('gmCart').onclick=()=>designGame(null,{cart:true}); const c2=$('gmCart2'); if(c2) c2.onclick=()=>designGame(null,{cart:true});
  m.querySelectorAll('[data-game]').forEach(r=>r.onclick=()=>{ view.gameId=r.dataset.game; render(); });
}

/* ---------- the game designer: one screen for everything about a game ----------
   Works on a draft (GD) so nothing is saved until "Save game". For a new game the draft starts from the last game's day
   (name, course, tee, timing, rules) and its competitions as a starting point, today's date, and NOBODY in it — the
   players change every day, so they are searched for and added one by one (the owner, Nov 20: the phone-first quick
   setup with every name on screen was scrapped — "those names just make a big scrollable list"). */
let GD=null;
/* a fresh draft: today, and the last game's name, course, tee, timing, rules and (unless told otherwise) its players
   and competitions — the regular game is the default everywhere */
function draftFromLast(opt){ opt=opt||{}; const last=seasonGames()[0], today=new Date().toISOString().slice(0,10);
  const d={id:uid(),season:Y(),status:'open',name:last?last.name:'',date:today,time:last?last.time||'':'',course:last?last.course:homeCourseId(),tee:last?last.tee||'White':'White',notes:'',rules:last?last.rules||'':'',hcp:last?last.hcp||'full':'full',payWhen:last?last.payWhen||'after':'after',settle:last?last.settle||'pot':'pot',golfEventId:'',players:[],pots:[]};
  if(last&&opt.players!==false) last.players.forEach(p=>d.players.push({id:uid(),memberId:p.memberId||'',name:p.name||'',paid:false,extraIn:0,gpid:''}));
  if(opt.pots!==false){ if(last) copyPots(last.pots,d); else d.pots.push(newPot('stroke',d)); }
  return d; }
/* the competitions of one game copied onto a draft: same rules and entries, nobody paid, no teams, no results */
/* a reverse waltz stored before the Waltz had its option reads as the Waltz at 3-2-1 with every ball on 9 and 18 — the same scoring — once it is in the designer */
const potWaltzUp=pot=>{ if(pot&&pot.rules&&pot.rules.game==='waltz321'){ pot.rules.game='waltz123'; pot.rules.pattern='321'; pot.rules.all918=true; } return pot; };
function copyPots(pots,d){ pots.forEach(p=>{ const np=potWaltzUp(JSON.parse(JSON.stringify(p))); np.id=uid(); np.payouts=[]; if(np.kind==='swing') np.swingers=[]; delete np.teams; delete np.draw; delete np.tally; delete np.sitOut; delete np.calledOut; np.inn=Object.fromEntries(d.players.map(x=>[x.id,true])); d.pots.push(np); }); }
/* a draft becomes a game (or updates one): the scoring event follows — date, tee times, the default course and tee */
function commitGameDraft(d,existing){
  let g=existing||null; const wasCourse=g?g.course:null, wasTee=g?g.tee:null;
  if(g){ syncTo(g,d); } else { g=d; gamesData().push(g); }
  const ev=ensureGameEvent(g); ev.date=g.date; ev.groups.forEach(gr=>{ if(!gr.teeTime&&g.time) gr.teeTime=g.time; }); applyGameDefaults(g,ev,{course:wasCourse!==g.course,tee:wasTee!==g.tee}); publishEvent(ev);
  persist(); return g; }
/* `opt.cart` (the Games page's and the dashboard's **Cart game** button; the owner, Dec 5: "a button when creating a game that lets me add
   players to a 5-man group and it's just a side game"): the draft starts as a cart game — no pots, up to five in one cart, no confirm on Save */
function designGame(g,opt){ opt=opt||{};
  if(g){ GD={id:g.id,draft:JSON.parse(JSON.stringify(g))}; (GD.draft.pots||[]).forEach(potWaltzUp); } else { GD={id:null,draft:draftFromLast({players:false,pots:!opt.cart})}; if(opt.cart){ GD.draft.cart=true; GD.draft.name=GD.draft.name||'Cart game'; } }
  view.gdesign=GD.id||'new'; view.gameId=null; go('games');
}

/* a cart game: no pots at all — the money is the side game the cart sets up on the scoring page (wolf, hammer, banker, flip, the
   robin), so up to five play as one group (the owner, Nov 13: "it's just five of us, so we're in a single group… we're just playing banker") */
const isCartGame=g=>!!g&&(!!g.cart||!(g.pots||[]).length);
const CART_TEXT='no pots — the cart sets its game up on the scoring page: Wolf, Hammer, Hawk, Banker, Flip or a round robin';
const potsText=pots=>pots.filter(p=>p.kind!=='manual').map(p=>`${p.name} ${potEntryTxt(p)}`).join(' · ')||'no competitions';
const gamePotsText=g=>isCartGame(g)?'a cart game — '+CART_TEXT:potsText(g.pots);
/* the QR library, loaded on demand (the game page's scoring link) */
/* the scoring link and every group's ID with its players — what the group chat needs, as text that pastes anywhere */
function groupIdsText(g,ev){ return `${gameTitle(g)} · ${gameWhen(g)}\nScore here: ${scoringLink(ev)}\n${ev.groups.filter(x=>x.players.length).map((gr,i)=>`Group ${i+1} — ID ${gr.code}${gr.teeTime?' · '+fmtTime(gr.teeTime):''}: ${gr.players.map(p=>p.name).join(', ')}`).join('\n')}`; }
async function copyText(text,msg){ try{ await navigator.clipboard.writeText(text); toast(msg||'Copied'); }catch(_){ prompt('Copy this:',text); } }function loadQR(){ if(typeof qrcode==='function') return Promise.resolve(); return new Promise((ok,bad)=>{ let i=0; const next=()=>{ if(i>=QR_SRC.length) return bad(new Error('no qr')); const s=document.createElement('script'); s.src=QR_SRC[i++]; s.onload=ok; s.onerror=next; document.head.appendChild(s); }; next(); }); }
function vGameDesign(m){
  if(!GD){ view.gdesign=null; render(); return; }
  const d=GD.draft, courses=golfData().courses, isNew=!GD.id, cart=!!d.cart&&!d.pots.length;
  const lib=enabledGames().filter(x=>!x.tool), groups=[...new Set(lib.map(x=>x.group))];
  const inG=new Set(d.players.map(p=>p.memberId).filter(Boolean));
  const pool=gamePool();
  const pots=d.pots.filter(p=>p.kind!=='manual'), allIn=p=>sum(pots.filter(pot=>potIn(pot,p)),pot=>n0(pot.entry));
  const potCard=(pot,i)=>{ const C=potCat(pot), E=potEngine(pot), team=potIsTeam(pot), sk=pot.kind==='skins'?skinsRulesOf(pot):null, dr=pot.kind==='dots'?dotsRules(pot):null;
    return `<div class="card pad gd-pot" data-pot="${pot.id}" style="display:flex;flex-direction:column;gap:12px"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="chip navy">${i+1}</span><b style="font-size:15px">${esc(pot.name)}</b><span class="muted" style="font-size:13px">${esc(POT_KINDS[pot.kind])}</span><button class="ib" style="margin-left:auto" data-gdrm="${pot.id}" aria-label="Remove">${I.x}</button></div>
      <div class="frow2">${field('Competition','gdG_'+pot.id,pot.rules.game,{type:'select',options:[]}).replace('</select>',groups.map(gr=>`<optgroup label="${esc(gr)}">${lib.filter(x=>x.group===gr).map(x=>`<option value="${x.id}"${x.id===pot.rules.game?' selected':''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('')+'</select>')}${field('Name on the sheet','gdN_'+pot.id,pot.name)}</div>
      <p class="hint" style="margin:-6px 0 0">${esc(C.desc||'')}</p>
      ${pot.kind!=='manual'?noPar3Box('gdNP3_'+pot.id,pot.rules.noPar3):''}
      ${pot.kind!=='manual'?`<div style="display:flex;gap:10px;align-items:center"><input class="inp" id="gdAl_${pot.id}" type="number" inputmode="decimal" min="1" max="150" step="1" value="${pot.rules.allow!=null?esc(pot.rules.allow):''}" placeholder="${(d.hcp||'full')==='usga'?'USGA':dayAllow(d)}" style="width:96px" aria-label="Handicap allowance for this competition"><span class="muted" style="font-size:13px">% handicap allowance for this competition only — blank follows the day${(d.hcp||'full')==='usga'?'’s USGA table':' ('+dayAllow(d)+'%)'}</span></div>`:''}
      ${pot.kind==='format'&&POINT_FORMATS.includes(E.format)?pointsEditor('gdPt_'+pot.id,E.format,(pot.rules.points||{})[E.format]):''}
      ${pot.kind==='format'||pot.kind==='swing'?`<label class="check"><input type="checkbox" id="gdLive_${pot.id}"${pot.rules.live!==false?' checked':''}>Show on the live leaderboard</label>`:pot.kind==='dots'?'<p class="hint" style="margin:0">Dots are tallied by hand, so they never show on the live leaderboard.</p>':''}
      ${pot.kind==='swing'?(()=>{ const r=swingRules(pot), nIn=potPlayers(d,pot).length, f=Math.max(0,nIn-2); return `<div class="frow2">${field('Front nine — $ a hole, a team','gdSwF_'+pot.id,r.front,{type:'number'})}${field('Back nine — $ a hole, a team','gdSwB_'+pot.id,r.back,{type:'number'})}</div><p class="hint" style="margin:-6px 0 0">Net. On every hole the two swingers’ best ball plays the best ball of every two-man team made from the others in it: each player of the losing side pays each player of the winning side the stake, a tie is a push. Holes 1–9 are the front and 10–18 the back, wherever a group starts. ${nIn>=4?`With ${nIn} in it that is ${f*(f-1)/2} teams — a swinger can win or lose ${gMoney(r.front*f*(f-1)/2)} on a front-nine hole and ${gMoney(r.back*f*(f-1)/2)} on a back-nine hole, anyone else ${gMoney(r.front*(f-1))} and ${gMoney(r.back*(f-1))}.`:'It needs at least four players.'} The swingers are picked on the game page once the balls are thrown.</p>`; })():''}
      <div class="frow2"${pot.kind==='swing'?' hidden':''}>${pot.kind==='manual'||pot.kind==='swing'?'<div></div>':field('Entry per player $','gdE_'+pot.id,pot.entry,{type:'number'})}
        ${pot.kind==='format'?`<div class="fld"><span class="lbl">Scored</span>${seg('gdS_'+pot.id,[['gross','Gross'],['net','Net']],pot.rules.scoring||'gross')}</div>`:pot.kind==='skins'?`<div class="fld"><span class="lbl">Scored</span>${seg('gdS_'+pot.id,[['gross','Gross'],['net','Net']],sk.net?'net':'gross')}</div>`:pot.kind==='dots'?`<div class="fld"><span class="lbl">Birdies &amp; eagles</span>${seg('gdS_'+pot.id,[['gross','Gross'],['net','Net']],dr.net?'net':'gross')}</div>`:'<div></div>'}</div>
      ${pot.kind==='format'?`<div class="frow2">${team||C.sizes?field('Players per team','gdT_'+pot.id,E.teamSize,{type:'select',options:(C.sizes||[E.teamSize]).map(n=>[n,n+' players'])}):paysEditor(d,pot)}
          ${team?(()=>{ const matchTwo=E.format==='match'&&(E.matchScoring||'holes')!=='nassau'||(E.format==='match'&&E.matchScoring==='nassau'&&(E.matchBy||'holes')==='holes'); const nIn=potPlayers(d,pot).length, auto=Math.max(1,Math.ceil(nIn/(E.teamSize||2))); return field('Number of teams','gdNT_'+pot.id,matchTwo?2:(pot.rules.teams||''),{type:'select',options:(matchTwo?[[2,'2 teams (match play)']]:[['',`As many as the players make (${auto} team${auto===1?'':'s'} of ${E.teamSize} from ${nIn})`]].concat(Array.from({length:7},(_,k)=>[k+2,(k+2)+' teams'])))}); })():(C.count&&E.teamSize>1?field('Balls that count','gdC_'+pot.id,E.count,{type:'select',options:Array.from({length:Math.max(1,E.teamSize-1)},(_,k)=>[k+1,(k+1)+' of '+E.teamSize])}):'<div></div>')}</div>
        ${team?field('Partners','gdB_'+pot.id,pot.rules.teamsBy||'hand',{type:'select',options:[['hand','Picked by hand'],['before','Drawn before the round'],['after','Drawn after the round (blind draw)']]}):''}
        ${team&&E.format==='match'&&E.matchScoring==='nassau'?(()=>{ const ns=nassauStakes(pot); return `<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">${field('Front worth $','gdNF_'+pot.id,ns.front,{type:'number'})}${field('Back worth $','gdNB_'+pot.id,ns.back,{type:'number'})}${field('18 worth $','gdN18_'+pot.id,ns.total,{type:'number'})}</div>${field('Played as','gdNBy_'+pot.id,E.matchBy||'holes',{type:'select',options:[['strokes','Total score — any number of teams; each bet goes to the team with the lowest total'],['holes','Match play — two teams, hole by hole']]})}${(E.matchBy||'holes')==='strokes'?paysEditor(d,pot,true,{auto:[100],autoText:'The lowest team takes each bet — automatic. Add places to split each bet 1st, 2nd, 3rd…'}):''}${C.variants?`<div class="fld"><span class="lbl">Balls that count, hole by hole</span><select class="inp" id="gdWz_${pot.id}">${variantOptions(C,variantOf(C,pot.rules.pattern).id)}</select></div><label class="check"><input type="checkbox" id="gdAll_${pot.id}"${E.all918?' checked':''}>Every ball counts on 9 and 18</label><p class="hint" style="margin:-6px 0 0" data-wzhint>${esc(waltzText(E.countPattern,E.all918,E.teamSize))}</p>`:''}<p class="hint" style="margin:-6px 0 0">Per player, each bet: the stakes of the teams that lose go to the team that wins (tied teams share; everyone tied is a push). Put $0 on the front and the back for one bet on the 18 — the winning team takes the whole pot. The entry above is what each player has at stake in all.</p>`; })()
          :team?`<div class="frow2">${paysEditor(d,pot,true)}${C.count&&E.teamSize>1?field('Balls that count','gdC_'+pot.id,E.count,{type:'select',options:Array.from({length:Math.max(1,E.teamSize-1)},(_,k)=>[k+1,(k+1)+' of '+E.teamSize])}):'<div></div>'}</div>`:''}`:''}
      ${pot.kind==='skins'?`<div class="frow2">${field('Format','gdMode_'+pot.id,sk.mode,{type:'select',options:[['pot','Skins pot — divided by the skins won'],['hole','Per hole — the pot split over 18 holes, ties carry over']]})}${field('Validation on the next hole','gdV_'+pot.id,sk.validate||'none',{type:'select',options:Object.entries(SKIN_VALID_LABEL)})}</div>
          <div class="fld"><span class="lbl">Rules</span><label class="check"><input type="checkbox" id="gdGBN_${pot.id}"${sk.grossBeatsNet?' checked':''}${sk.net?'':' disabled'}>Gross beats net on a tied hole</label><label class="check"><input type="checkbox" id="gdLive_${pot.id}"${sk.live?' checked':''}>Show skins on the live leaderboard during the round</label></div>
          <p class="hint" style="margin:-6px 0 0">${sk.mode==='hole'?'Each hole is worth a share of the pot; a tied hole carries its share to the next, and holes unwon at the end are not paid.':'One pot for the day, divided by the skins won. A tied hole is nobody’s; a skin that fails validation is lost.'} A hole counts once everyone in the pot has scored it. Left quiet, skins stay off the game page during the round and are called out from the cards afterwards.</p>`:''}
      ${pot.kind==='dots'?`<div class="frow2">${field('Points for a birdie','gdDb_'+pot.id,dr.birdie,{type:'number'})}${field('Points for an eagle','gdDe_'+pot.id,dr.eagle,{type:'number'})}</div>${field('Hand-tallied dots','gdDk_'+pot.id,dr.kinds.join(', '),{hint:'Comma-separated: sandies, greenies, chip-ins, polies…'})}`:''}
    </div>`; };
  m.innerHTML=`<div class="crumb"><button id="gdBack">Games</button><span class="muted">/</span><span class="muted">${isNew?'New game':esc(gameTitle(d))}</span></div>
  <div class="phead"><div><h1 class="h1">${cart?(isNew?'A cart game':'Cart game'):isNew?'Design the game':'Game design'}</h1><p class="sub">${cart?'One cart of up to five, nothing in the pots. Name the day, add who’s in, create it — the cart picks Wolf, Hammer, Hawk, Banker, Flip or a round robin on the scoring page and settles the money on the phones.':'Who plays, which competitions run on the day’s scores, what goes in each and how it pays.'}</p></div><div class="actions">${isNew?'':`<button class="btn danger" id="gdDelete">${I.trash}Delete game</button>`}<button class="btn" id="gdCancel">Cancel</button><button class="btn pri" id="gdSave">${cart?(isNew?'Create cart game':'Save cart game'):isNew?'Create game':'Save game'}</button></div></div><div class="rule"></div>
  <div class="card pad" style="display:flex;flex-direction:column;gap:14px"><h2 class="h2">The day</h2>
    <div class="frow2">${field('Name','gdName',d.name,{ph:'e.g. Friday game'})}<div class="frow2"><div class="fld"><label class="lbl" for="gdCourse">Course</label><select class="inp" id="gdCourse">${courseOptionsHTML(d.course)}</select></div>${field('Tee','gdTee',d.tee||'White',{type:'select',options:((courseById(d.course)||courses[0]||{tees:[]}).tees||[]).map(t=>[t.name,t.name]),hint:'The game default — any group or player can differ'})}</div></div>
    <div class="frow2">${field('Date','gdDate',d.date,{type:'date'})}${field('Tee time','gdTime',d.time||'',{type:'time'})}</div>
    ${d.pots.some(p=>p.kind==='skins')?field('When a skin fails validation, the call-out says','gdFail',d.failWord||'',{ph:'Didn’t validate',hint:'This game only. Leave blank for the usual wording; the phones say the same.'}):''}
    <div class="frow2"${cart?' hidden':''}><div class="fld"><span class="lbl">Money changes hands</span>${seg('gdWhen',[['after','After the round'],['before','Before the round']],d.payWhen||'after')}<p class="hint">After: the sheet leads with results and the settlement. Before: it leads with who has paid in.</p></div>
      <div class="fld"><span class="lbl">Settlement</span>${seg('gdSettle',[['pot','Pot — everyone puts in, winners pull out'],['net','Net — one figure per player']],d.settle||'pot')}</div>
      <div class="fld"><span class="lbl">Handicaps</span>${seg('gdHcp',[['full','Full — one allowance across the board'],['usga','USGA allowances — 95% stroke play, 85% best ball…']],d.hcp||'full')}<div style="display:flex;gap:10px;align-items:center;margin-top:8px"><input class="inp" id="gdAllow" type="number" inputmode="decimal" min="1" max="150" step="1" value="${d.allowPct!=null&&d.allowPct!==''?esc(d.allowPct):''}" placeholder="100" style="width:96px" aria-label="Allowance for the day"><span class="muted" style="font-size:13px">% allowance for the day — blank is 100%; a competition below may make its own exception</span></div></div></div>
    ${field('Notes','gdNotes',d.notes||'',{type:'textarea'})}
    ${field('Rules for the game sheet','gdRules',d.rules||'',{type:'textarea'})}<p class="hint" style="margin:-8px 0 0">Printed on the sheet as the house rules — one rule per line (e.g. “Gimmes inside the leather”, “Ties in skins: nobody’s”, “$5 for a two”).</p></div>
  ${cart?`<div class="card pad" style="display:flex;flex-direction:column;gap:10px"><div class="cardhead" style="padding:0;border:0"><div><h2 class="h2">The side game</h2><span class="muted">Nothing in the pots. On the scoring page the cart sets up <b>Wolf</b>, <b>Hammer</b>, <b>Hawk</b>, <b>Banker</b>, <b>Flip</b> or a <b>round robin</b> — the stakes, who’s who, the tee order — and the phones settle it hole by hole.</span></div><div class="actions"><button class="btn sm" id="gdUncart" type="button">Add competitions instead</button></div></div></div>`:''}
  <div class="card pad" style="display:flex;flex-direction:column;gap:14px"${cart?' hidden':''}><div class="cardhead" style="padding:0;border:0"><div><h2 class="h2">Competitions</h2><span class="muted">Each runs on the same scores with its own entry, players and payout.</span></div>
      <div class="actions"><select class="inp" id="gdAddSel" style="height:38px;width:auto"><option value="">Add a competition…</option>${groups.map(gr=>`<optgroup label="${esc(gr)}">${lib.filter(x=>x.group===gr).map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}</select></div></div>
    ${d.pots.length?d.pots.map(potCard).join(''):d.cart?'<div class="empty"><b>A cart game — nothing in the pots</b><span>The cart sets its own game up on the scoring page (wolf, hammer, banker, flip, a round robin). Add a competition here and it becomes an ordinary game.</span></div>':'<div class="empty"><b>No competitions — a cart game</b><span>Saved like this it is a cart game: nothing in the pots, the cart sets its own game up on the scoring page (wolf, hammer, banker, flip, a round robin). Add stroke play, a best ball, skins — as many as the group wants — to make it an ordinary game.</span></div>'}
    ${d.pots.filter(potOneBall).length&&d.pots.some(p=>p.kind==='format'&&!potOneBall(p))?'<div class="banner">A scramble, foursomes or greensome is one ball per team — it can’t share a round with own-ball competitions. Keep one or the other.</div>':''}</div>
  <div class="card pad" style="display:flex;flex-direction:column;gap:14px"><div class="cardhead" style="padding:0;border:0"><div><h2 class="h2">Who’s in</h2><span class="muted">${cart?`${d.players.length} of 5 in the cart${d.players.length>=5?' — the cart is full':''}`:`${d.players.length} playing · tick who is in each competition`}</span></div>
      <div class="actions"><input class="inp" id="gdQ" placeholder="Add anyone from the club…" style="height:38px;width:220px" autocomplete="off"><div class="pick" id="gdPick" style="display:none;position:absolute;z-index:5;max-height:260px;width:300px"></div><input class="inp" id="gdGuest" placeholder="Guest name" style="height:38px;width:160px"><button class="btn sm" id="gdGuestAdd" type="button">Add guest</button></div></div>
    ${d.players.length?`<div class="tw"><div class="t gd-grid" style="min-width:${360+pots.length*96}px"><div class="tr th" style="grid-template-columns:minmax(160px,1fr) ${pots.map(()=>'90px').join(' ')} 80px 40px"><span>Player</span>${pots.map(pot=>`<span class="r" title="${esc(pot.name)}">${esc(pot.name.length>11?pot.name.slice(0,10)+'…':pot.name)}<br><small class="muted">${potEntryTxt(pot)}</small></span>`).join('')}<span class="r">All in</span><span></span></div>
      ${d.players.slice().sort((a,b)=>gpName(a).localeCompare(gpName(b))).map(p=>`<div class="tr num" style="grid-template-columns:minmax(160px,1fr) ${pots.map(()=>'90px').join(' ')} 80px 40px"><div class="cell2"><b class="trunc">${esc(gpName(p))}</b>${p.memberId?'':'<small>Guest</small>'}</div>${pots.map(pot=>`<span class="r"><input type="checkbox" data-gdin="${pot.id}|${p.id}"${potIn(pot,p)?' checked':''} aria-label="${esc(gpName(p))} in ${esc(pot.name)}"></span>`).join('')}<b class="r">${gMoney(allIn(p))}</b><button class="ib" data-gdpx="${p.id}" aria-label="Remove">${I.x}</button></div>`).join('')}
      <div class="tr tot num" style="grid-template-columns:minmax(160px,1fr) ${pots.map(()=>'90px').join(' ')} 80px 40px"><span>In the pot</span>${pots.map(pot=>`<span class="r">${gMoney(potTotal(d,pot))}</span>`).join('')}<b class="r">${gMoney(sum(pots,pot=>potTotal(d,pot)))}</b><span></span></div></div></div>`
      :'<div class="empty"><b>Nobody in yet</b><span>Add members from the list, or a guest by name.</span></div>'}</div>`;
  // wiring: every field writes straight to the draft; structural changes re-render
  const rerender=()=>render();
  $('gdBack').onclick=$('gdCancel').onclick=()=>{ if(!confirm('Leave without saving?')) return; GD=null; view.gdesign=null; render(); };
  const del=$('gdDelete'); if(del) del.onclick=()=>{ const g=gamesData().find(x=>x.id===GD.id); if(!g) return; if(!confirm(`Delete ${gameTitle(g)} on ${shortDate(g.date)}? Its scoring event, scores and money record go with it.`)) return; deleteGame(g); GD=null; view.gdesign=null; view.gameId=null; persist(); render(); toast('Game deleted'); };
  const readAll=()=>{ d.name=fv('gdName'); d.course=fv('gdCourse'); d.tee=fv('gdTee')||d.tee||'White'; d.date=fv('gdDate'); d.time=fv('gdTime'); d.notes=fv('gdNotes'); d.rules=fv('gdRules'); d.payWhen=$('gdWhen').dataset.val; d.settle=$('gdSettle').dataset.val; d.hcp=$('gdHcp').dataset.val; if($('gdFail')) d.failWord=fv('gdFail').trim();   /* the box is only there when the game has skins; a hidden box never clears the word */ { const a=parsePct(fv('gdAllow')); if(a==null||a===100) delete d.allowPct; else d.allowPct=a; }
    for(const pot of d.pots){ const v=id=>fv(id+'_'+pot.id); pot.name=v('gdN')||pot.name; if(pot.kind!=='manual'&&pot.kind!=='swing') pot.entry=n0(v('gdE'));
      if(pot.kind==='swing'){ const r=swingRules(pot); if($('gdSwF_'+pot.id)){ r.front=Math.max(0,n0(v('gdSwF'))); r.back=Math.max(0,n0(v('gdSwB'))); } pot.entry=0; pot.rules.live=$('gdLive_'+pot.id)?$('gdLive_'+pot.id).checked:pot.rules.live!==false; }
      const NP=$('gdNP3_'+pot.id); if(NP) pot.rules.noPar3=NP.checked; const AL=$('gdAl_'+pot.id); if(AL){ const a=parsePct(AL.value); if(a==null) delete pot.rules.allow; else pot.rules.allow=a; }
      if(pot.kind==='format'){ const pf=potEngine(pot).format; if(POINT_FORMATS.includes(pf)&&$('gdPt_'+pot.id+'_0')){ const t=readPoints(document,'gdPt_'+pot.id,pf); pot.rules.points=t?{[pf]:t}:{}; } }
      const S=$('gdS_'+pot.id); if(S){ const sc=S.dataset.val; if(pot.kind==='format') pot.rules.scoring=sc; if(pot.kind==='skins'){ skinsRulesOf(pot).net=sc==='net'; if(sc!=='net') skinsRulesOf(pot).grossBeatsNet=false; } if(pot.kind==='dots') dotsRules(pot).net=sc==='net'; }
      if(pot.kind==='format'){ pot.rules.live=$('gdLive_'+pot.id)?$('gdLive_'+pot.id).checked:pot.rules.live!==false; if($('gdT_'+pot.id)) pot.rules.teamSize=+v('gdT'); if($('gdC_'+pot.id)) pot.rules.count=+v('gdC'); if($('gdB_'+pot.id)) pot.rules.teamsBy=v('gdB'); if($('gdNT_'+pot.id)) pot.rules.teams=(+v('gdNT'))||null; 
        if($('gdNF_'+pot.id)){ pot.rules.nassau={front:n0(v('gdNF')),back:n0(v('gdNB')),total:n0(v('gdN18'))}; pot.entry=pot.rules.nassau.front+pot.rules.nassau.back+pot.rules.nassau.total; if($('gdNBy_'+pot.id)){ pot.rules.matchBy=v('gdNBy'); if(pot.rules.matchBy==='holes') pot.rules.teams=2; } if($('gdAll_'+pot.id)) pot.rules.all918=$('gdAll_'+pot.id).checked; if($('gdWz_'+pot.id)){ const C=potCat(pot), was=catName(C,potEngine(pot).countPattern), prev=variantOf(C,pot.rules.pattern).id; pot.rules.pattern=v('gdWz'); if(pot.rules.pattern!==prev&&(pot.name===was||pot.name===C.name||pot.name==='Reverse waltz')) pot.name=catName(C,potEngine(pot).countPattern);   /* a name nobody typed follows the pattern */ } } }
      if(pot.kind==='skins'){ const sk=skinsRulesOf(pot); sk.grossBeatsNet=$('gdGBN_'+pot.id).checked&&sk.net; sk.mode=v('gdMode')==='hole'?'hole':'pot'; sk.carry=sk.mode==='hole'; sk.live=$('gdLive_'+pot.id).checked; sk.validate=v('gdV')||'none'; }
      if(pot.kind==='dots'){ const dr=pot.rules.dots=dotsRules(pot); dr.birdie=n0(v('gdDb')); dr.eagle=n0(v('gdDe')); dr.kinds=v('gdDk').split(',').map(s=>s.trim()).filter(Boolean); } } };
  m.querySelectorAll('.gd-pot').forEach(card=>{ const pot=d.pots.find(x=>x.id===card.dataset.pot);
    card.querySelector('#gdG_'+pot.id).onchange=e=>{ readAll(); const np=newPot(e.target.value,null); np.id=pot.id; np.inn=pot.inn; np.entry=np.kind==='swing'?0:(pot.kind==='swing'?np.entry:(pot.entry||np.entry)); if(np.kind!=='swing') delete pot.swingers; Object.assign(pot,np); rerender(); };
    wireSeg(card,'gdS_'+pot.id,()=>{ readAll(); if(pot.kind==='skins') rerender(); }); const msel=card.querySelector('#gdMode_'+pot.id); if(msel) msel.onchange=()=>{ readAll(); rerender(); };
    const tsel=card.querySelector('#gdT_'+pot.id); if(tsel) tsel.onchange=()=>{ readAll(); rerender(); }; const bysel=card.querySelector('#gdNBy_'+pot.id); if(bysel) bysel.onchange=()=>{ readAll(); rerender(); }; const wzsel=card.querySelector('#gdWz_'+pot.id); if(wzsel) wzsel.onchange=()=>{ readAll(); rerender(); }; const allbox=card.querySelector('#gdAll_'+pot.id); if(allbox) allbox.onchange=()=>{ readAll(); const h=card.querySelector('[data-wzhint]'); if(h) h.textContent=waltzText(potEngine(pot).countPattern,allbox.checked,potEngine(pot).teamSize); };
    const bsel=card.querySelector('#gdB_'+pot.id); if(bsel) bsel.onchange=()=>{ readAll(); };
    wirePays(card,pot,()=>{ readAll(); rerender(); }); wirePointsReset(card,'gdPt_'+pot.id,potEngine(pot).format);
    card.querySelector('[data-gdrm]').onclick=()=>{ readAll(); if(pot.payouts.length&&!confirm('This competition has payouts recorded. Remove it anyway?')) return; d.pots=d.pots.filter(x=>x!==pot); rerender(); }; });
  wireSeg(m,'gdWhen',()=>{}); wireSeg(m,'gdSettle',()=>{}); wireSeg(m,'gdHcp',()=>{});
  $('gdAddSel').onchange=e=>{ if(!e.target.value) return; readAll(); d.pots.push(newPot(e.target.value,d)); rerender(); };
  wireCourseSelect($('gdCourse')); $('gdCourse').onchange=()=>{ readAll(); const c=courseById(d.course); if(c&&!c.tees.some(t=>t.name===d.tee)) d.tee=(c.tees[0]||{}).name||'White'; rerender(); };   // the tee list follows the course
  m.querySelectorAll('[data-gdin]').forEach(c=>c.onchange=()=>{ readAll(); const [pid,plid]=c.dataset.gdin.split('|'); const pot=d.pots.find(x=>x.id===pid); if(c.checked) pot.inn[plid]=true; else delete pot.inn[plid]; rerender(); });
  m.querySelectorAll('[data-gdpx]').forEach(b=>b.onclick=()=>{ readAll(); const p=d.players.find(x=>x.id===b.dataset.gdpx); if(gpOut(d,p)&&!confirm(`${gpName(p)} has payouts recorded. Remove anyway?`)) return; removePlayer(d,p,{keepEvent:true}); rerender(); });
  const q=$('gdQ'), pk=$('gdPick'); q.oninput=()=>{ const s=q.value.toLowerCase().trim(); const hits=s?pool.filter(x=>!inG.has(x.id)&&memberName(x).toLowerCase().includes(s)).slice(0,8):[];
    pk.innerHTML=hits.map(x=>`<button type="button" data-gdadd="${x.id}"><span class="av">${initials(x)}</span><b>${esc(memberName(x))}</b>${poolTag(x)}<span class="muted" style="margin-left:auto;font-size:12.5px">${x.hcp?'Index '+esc(x.hcp):''}</span></button>`).join('')||(s?'<span class="muted" style="padding:10px 14px;display:block">No one matches.</span>':''); pk.style.display=pk.innerHTML?'':'none';
    pk.querySelectorAll('[data-gdadd]').forEach(b=>b.onclick=()=>{ if(cart&&d.players.length>=5){ toast('A cart game is five at most — make it an ordinary game for more'); return; } readAll(); addPlayer(d,{memberId:b.dataset.gdadd}); rerender(); setTimeout(()=>{ const n=$('gdQ'); if(n) n.focus(); },0); }); };
  $('gdGuestAdd').onclick=()=>{ const n=fv('gdGuest'); if(!n) return; if(cart&&d.players.length>=5){ toast('A cart game is five at most — make it an ordinary game for more'); return; } readAll(); addPlayer(d,{name:n}); rerender(); };
  const uc=$('gdUncart'); if(uc) uc.onclick=()=>{ readAll(); delete d.cart; if(!d.pots.length) d.pots.push(newPot('stroke',d)); rerender(); };
  $('gdSave').onclick=()=>{ readAll(); if(!d.pots.length&&!d.cart){ if(!confirm('No competitions — save it as a cart game? Nothing in the pots; the cart sets its own game up on the scoring page (wolf, hammer, banker, flip, a round robin).')) return; d.cart=true; }
    const bad=d.pots.find(p=>p.kind==='format'&&p.rules.places&&p.rules.places.length&&p.rules.places.reduce((a,b)=>a+b,0)!==100); if(bad){ toast(`${bad.name||'A competition'}: the payout places add up to ${bad.rules.places.reduce((a,b)=>a+b,0)}% — make it 100%`); return; }
    if(d.pots.filter(potOneBall).length&&d.pots.some(p=>p.kind==='format'&&!potOneBall(p))){ toast('A one-ball game can’t share the round with own-ball competitions'); return; }
    if(d.pots.filter(potOneBall).length>1){ toast('Only one one-ball game per round'); return; }
    const g=commitGameDraft(d,GD.id?gamesData().find(x=>x.id===GD.id):null);
    GD=null; view.gdesign=null; view.gameId=g.id; render(); toast('Game saved'); };
}

/* ---------- one game (the day's sheet) ---------- */
function vGame(m,g){
  let ev=gameEvent(g); if(!ev){ ev=ensureGameEvent(g); golfSave(ev); }
  const mo=gameMoney(g), live=ev.status==='live', after=(g.payWhen||'after')==='after', S=settlement(g), swT=g.settle==='net'?[]:swingTransfers(g), scored=Object.keys(scoresFor(ev)||{}).length>0;
  if(CLOUD&&sessionOK&&!golfScores[ev.id]) setTimeout(()=>loadScores(ev),0);
  publishIfChanged(ev); wrapSync(g,ev);
  const W=g.wrap||{}, fromCourse=(at,by)=>`from the course by Group ${esc(by||'?')} · ${new Date(at).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}`;
  const pots=g.pots.filter(p=>p.kind!=='manual'), link=scoringLink(ev);
  const gridCols=`grid-template-columns:minmax(150px,1fr) ${pots.map(()=>'84px').join(' ')} 76px 90px 40px`;
  const grid=`<div class="card" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">Who’s in</h2><span class="muted">${g.players.length} playing · ${mo.unpaid?`<span class="neg">${mo.unpaid} still to pay in</span>`:g.players.length?'everyone has paid in':''}</span></div><div class="actions"><button class="btn sm" id="gmAllPaid">Mark all paid</button><button class="btn sm pri" id="gmAdd">${I.plus}Add players</button></div></div>
    ${g.players.length?`<div class="tw"><div class="t" style="min-width:${340+pots.length*84}px"><div class="tr th" style="${gridCols}"><span>Player</span>${pots.map(pot=>`<span class="r" title="${esc(pot.name)}">${esc(pot.name.length>10?pot.name.slice(0,9)+'…':pot.name)}<br><small class="muted">${potEntryTxt(pot)}</small></span>`).join('')}<span class="r">In</span><span>Paid</span><span></span></div>
      ${g.players.slice().sort((a,b)=>gpName(a).localeCompare(gpName(b))).map(p=>{ const inn=gpIn(g,p); return `<div class="tr num" style="${gridCols}"><div class="cell2 click" data-gp="${p.id}"><b class="trunc">${esc(gpName(p))}</b>${p.memberId?'':'<small>Guest</small>'}${n0(p.extraIn)?`<small>+ ${gMoney(p.extraIn)} extra</small>`:''}</div>${pots.map(pot=>`<span class="r"><input type="checkbox" data-gin="${pot.id}|${p.id}"${potIn(pot,p)?' checked':''} aria-label="${esc(gpName(p))} in ${esc(pot.name)}"></span>`).join('')}<b class="r">${gMoney(inn)}</b><span><label class="check" style="font-weight:400;margin:0"><input type="checkbox" data-gpaid="${p.id}"${p.paid?' checked':''}>${p.paid?'<span class="pos">Paid</span>':inn?'<span class="muted">owes</span>':''}</label></span><span style="display:flex;gap:2px"><button class="ib" data-gp="${p.id}" aria-label="Edit">${I.edit}</button><button class="ib" data-gprm="${p.id}" aria-label="Remove">${I.x}</button></span></div>`; }).join('')}
      <div class="tr tot num" style="${gridCols}"><span>In the pot</span>${pots.map(pot=>`<span class="r">${gMoney(potTotal(g,pot))}</span>`).join('')}<b class="r">${gMoney(mo.total)}</b><span></span><span></span></div></div></div>`
    :'<div class="empty"><b>Nobody in yet</b><span>Add the regulars from the member list, or a guest by name.</span></div>'}</div>`;
  const potCard=pot=>{ const tot=potTotal(g,pot), paid=potPaid(pot), inN=potPlayers(g,pot).length, team=potIsTeam(pot), known=potTeamsKnown(pot), by=pot.rules.teamsBy||'hand';
    const act=pot.kind==='swing'?'Settle The Swing':pot.kind==='skins'?'Pay skins':pot.kind==='dots'?'Tally & pay':pot.kind==='manual'?'Add winner':(pot.rules.nassau?'Settle the match':'Pay out');
    const quiet=pot.kind==='skins'&&!skinsRulesOf(pot).live?(pot.calledOut?`<button class="btn sm" data-callout="${pot.id}">Call out again</button>`:''):'';
    const liveChip=pot.kind==='dots'||pot.kind==='manual'?'':potLive(pot)?'<span class="chip ok" title="Shown on the live leaderboard">● live board</span>':'<span class="chip" title="Not on the live leaderboard">off the live board</span>';
    const swN=pot.kind==='swing'?potSwingers(g,pot).length:0, swBtn=pot.kind==='swing'?`<button class="btn sm${swN<2?' pri':''}" data-swingers="${pot.id}">${swN<2?'Pick the swingers':'Change swingers'}</button>`:'';
    const teamBtn=team?(known?`<button class="btn sm" data-teams="${pot.id}">${by==='hand'?'Change teams':'Re-draw'}</button>`:by==='hand'?`<button class="btn sm pri" data-teams="${pot.id}">Pick teams</button>`:`<button class="btn sm pri" data-teams="${pot.id}">Draw partners</button>`):'';
    const payoutsTxt=pot.payouts.length?pot.payouts.slice().sort((a,b)=>b.amount-a.amount).map(x=>{ const p=g.players.find(y=>y.id===x.pid); return pot.kind==='swing'?`<span class="chip ${x.amount>0?'ok':'warn'}">${esc(p?gpName(p):'—')} ${gSigned(x.amount)}</span>`:`<span class="chip ok">${esc(p?gpName(p):'—')} ${gMoney(x.amount)}</span>`; }).join(' '):'';
    return `<div class="card" style="overflow:hidden"><div class="cardhead"><div class="cell2" style="min-width:0"><h2 class="h2">${esc(pot.name)}</h2><span class="muted">${esc(potSummary(pot))}${pot.kind==='manual'?'':` · ${inN} in${pot.entry?' × '+gMoney(pot.entry)+' = '+gMoney(tot):''}`}${pot.kind==='swing'?(pot.payouts.length?' · <b class="pos">recorded</b>':''):paid?` · <b class="pos">${gMoney(paid)} paid out</b>`:''}</span></div>
        <div class="actions">${liveChip}${teamBtn}${swBtn}${quiet}<button class="btn sm${pot.payouts.length||(pot.kind==='swing'&&swN<2)?'':' pri'}" data-pay="${pot.id}">${act}</button><button class="btn sm" data-potedit="${pot.id}">${I.edit}</button></div></div>
      ${team&&!known?`<div class="banner" style="border-radius:0;border-left:0;border-right:0">${by==='after'?'Partners are drawn after the round. Until then everyone is on their own ball — the standings below are individual.':by==='before'?'Draw the partners before play; the teams then stay together on the sheet.':'Pick the teams, then the standings show teams.'}</div>`:''}
      ${potStandingsHTML(g,pot,ev)}
      ${payoutsTxt?`<div style="padding:10px 22px;display:flex;gap:6px;flex-wrap:wrap;border-top:1px solid var(--line)">${payoutsTxt}</div>`:''}</div>`; };
  const settleCard=`<div class="card" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">Settlement</h2><span class="muted">${g.settle==='net'?'Net: one figure per player, and the fewest payments that square it':(S.inn<0.005&&g.pots.some(p=>p.kind==='swing')?'The Swing: settled between the players — plus collects, minus owes':'Pot: everyone puts in, winners pull out')}${S.inn<0.005&&g.pots.some(p=>p.kind==='swing')?'':` · ${gMoney(S.out)} of ${gMoney(S.inn)} paid out`}${Math.abs(mo.left)>0.004?` · <b class="${mo.left>0?'':'neg'}">${gMoney(Math.abs(mo.left))} ${mo.left>0?'still in the pot':'over the pot'}</b>`:''}</span></div>
      <div class="actions"><button class="btn sm" id="gmSheet">${I.down}Game sheet PDF</button><button class="btn sm" id="gmImg1" title="Page 1 — the game and house rules, as an image for BAND or a text">Rules image</button><button class="btn sm" id="gmImg2" title="Page 2 — the groups and tee times, as an image">Groups image</button><button class="btn sm" id="gmCards" title="Every scorecard, the handicaps, the rules and the computed results in one file — for checking a game after the fact">Export cards</button>${g.status==='settled'?'<button class="btn sm" id="gmReopen">Reopen</button>':'<button class="btn sm" id="gmSettle">Mark settled</button>'}</div></div>
    ${g.players.length?`<div class="tw"><div class="t" style="min-width:560px"><div class="tr th" style="grid-template-columns:minmax(160px,1fr) 100px 100px 110px"><span>Player</span><span class="r">Put in</span><span class="r">Pulled out</span><span class="r">Net</span></div>
      ${S.rows.map(r=>`<div class="tr num" style="grid-template-columns:minmax(160px,1fr) 100px 100px 110px"><b class="trunc">${esc(r.name)}</b><span class="r">${gMoney(r.inn)}</span><span class="r ${r.out>0?'pos':r.out<0?'neg':'muted'}">${r.out>0?gMoney(r.out):r.out<0?'−'+gMoney(-r.out):'—'}</span><b class="r ${netCls(r.net)}">${gSigned(r.net)}</b></div>`).join('')}</div></div>
      ${g.settle==='net'?`<div style="padding:14px 22px;border-top:1px solid var(--line)"><span class="lbl">Who pays whom</span>${S.transfers.length?`<div class="mini" style="margin-top:6px">${S.transfers.map(t=>`<div class="mr num" style="grid-template-columns:minmax(0,1fr) 90px"><span>${esc(t.from)} <span class="muted">pays</span> ${esc(t.to)}</span><b class="r">${gMoney(t.amount)}</b></div>`).join('')}</div>`:'<p class="muted" style="margin:6px 0 0">Nothing to settle yet.</p>'}</div>`:(swT.length?`<div style="padding:14px 22px;border-top:1px solid var(--line)" data-swpay><span class="lbl">The Swing — who pays whom</span><p class="hint" style="margin:4px 0 0">The Swing is settled between the players, not out of a pot.</p><div class="mini" style="margin-top:6px">${swT.map(t=>`<div class="mr num" style="grid-template-columns:minmax(0,1fr) 90px"><span>${esc(t.from)} <span class="muted">pays</span> ${esc(t.to)}</span><b class="r">${gMoney(t.amount)}</b></div>`).join('')}</div></div>`:'')}`:''}</div>`;
  const liveCard=`<div class="card pad" style="display:flex;flex-direction:column;gap:12px"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><h2 class="h2">Live scoring</h2>${live?'<button class="btn sm" id="gmClose">Close scoring</button>':'<button class="btn sm" id="gmOpen">Reopen scoring</button>'}</div>
    ${W.closedAt?`<p class="hint" style="margin:0">Scoring closed ${fromCourse(W.closedAt,W.closedBy)}${W.paidAt?` · payouts recorded ${fromCourse(W.paidAt,W.paidBy)}`:''}. The players finish a game themselves on the scoring page’s Finish tab; Reopen scoring clears that and takes the game back.</p>`:''}
    <div class="cell2"><span class="lbl">Scoring link — players enter their group ID</span><a href="${esc(link)}" target="_blank" rel="noopener" class="trunc" style="font-weight:600">${esc(link)}</a></div>
    <div class="actions"><button class="btn sm" id="gmCopy">Copy link</button><button class="btn sm" id="gmCopyIds" title="The link and every group’s ID with its players, as text for the group chat">Copy link &amp; IDs</button><button class="btn sm" id="gmQRAll" title="One page per group: the game and house rules with that group’s own QR code — hand each scorer theirs">${I.down}QR sheets</button><a class="btn sm" href="${esc(link)}&view=board" target="_blank" rel="noopener">Leaderboard screen</a><a class="btn sm" href="${esc(gamecastLink(ev))}" target="_blank" rel="noopener" title="Follow along live — the course, every group’s hole, the feed, the board; no group ID needed">GameCast</a><button class="btn sm" id="gmGroups">Groups</button></div>
    <div class="mini">${ev.groups.map(grp=>`<div class="mr" style="grid-template-columns:minmax(0,1fr) auto"><div class="cell2"><b class="gid">${esc(grp.code)}</b><small>Group ${ev.groups.indexOf(grp)+1}${grp.teeTime?' · '+fmtTime(grp.teeTime):grp.startHole>1?' · hole '+grp.startHole:''} — ${esc(grp.players.map(p=>p.name.split(' ')[0]).join(', '))||'empty'}</small></div><div class="actions"><button class="btn sm" data-gqr="${grp.id}" title="The rules sheet with this group’s own QR code — scan it and the phone opens ready to score">QR sheet</button><button class="btn sm" data-gsheet="${grp.id}">Enter scores</button></div></div>`).join('')||'<div class="mr"><span class="muted">Groups appear as players are added.</span></div>'}</div>
    <p class="hint">Everyone plays their own ball; every competition is scored from those cards. Enter scores here for anyone who doesn’t use the page.</p></div>`;
  const sideCard=typeof sideGamesCard==='function'?sideGamesCard(ev):'', cart=isCartGame(g);
  const cartCard=cart?`<div class="card" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">A cart game</h2><span class="muted">Nothing in the pots. The cart sets its own game up on the scoring page — Wolf, Hammer, Banker, Flip or a round robin — and settles it hole by hole on the phones; the money shows under <b>Side games in the carts</b> once a cart has set one up. Add a competition from Design to make it an ordinary game.</span></div>
      <div class="actions"><button class="btn sm" id="gmSheet">${I.down}Game sheet PDF</button><button class="btn sm" id="gmImg1" title="Page 1 — the game and house rules, as an image for BAND or a text">Rules image</button><button class="btn sm" id="gmImg2" title="Page 2 — the groups and tee times, as an image">Groups image</button><button class="btn sm" id="gmCards" title="Every scorecard and the handicaps in one file">Export cards</button></div></div></div>`:'';
  const first=cart?[cartCard,sideCard]:after?[...pots.map(potCard),settleCard]:[grid,...pots.map(potCard),settleCard];
  m.innerHTML=`<div class="crumb"><button id="gmBack">Games</button><span class="muted">/</span><span class="muted">${esc(gameTitle(g))}</span></div>
  <div class="phead"><div><h1 class="h1">${esc(gameTitle(g))}</h1><div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><span class="chip navy">${esc(gameWhen(g))}</span><span class="chip">${esc(courseById(g.course)?.name||'Course TBD')}</span>${pots.map(p=>`<span class="chip gold">${esc(p.name)} ${potEntryTxt(p)}</span>`).join('')}${cart?'<span class="chip gold">Cart game · no pots</span>':`<span class="chip">${after?'paid after the round':'paid before the round'} · ${g.settle==='net'?'net':'pot'}</span>`}${g.status==='settled'?'<span class="chip navy">Settled</span>':''}${live?'<span class="chip ok">● Live scoring</span>':''}</div></div>
    <div class="actions"><button class="btn" id="gmDesign">${I.edit}Design</button></div></div>
  ${cart?'':`<div class="grid g4">${kpi('Players',String(g.players.length),mo.unpaid?`<span class="neg">${mo.unpaid} still owe</span>`:g.players.length?'all paid in':'add who’s playing')}${kpi('In the pots',gMoney(mo.total),pots.map(p=>`${esc(p.name)} ${gMoney(potTotal(g,p))}`).join(' · ')||'no competitions')}${kpi('Paid out',gMoney(mo.paid),`${sum(g.pots,p=>p.payouts.length)} payout${sum(g.pots,p=>p.payouts.length)===1?'':'s'}`)}${kpi(mo.left>0.004?'Still to pay out':mo.left<-0.004?'Paid out over the pots':'Balance',gMoney(Math.abs(mo.left)),mo.left>0.004?'allocate it below':mo.left<-0.004?'check the payouts':'pots fully paid out',mo.left<-0.004?'neg':mo.left>0.004?'':'pos')}</div>`}
  ${after||cart?first.join('')+grid:first.join('')}${gameGroupsCard(g,ev)}${liveCard}${cart?'':sideCard}
  ${g.notes?`<div class="card pad"><span class="lbl">Notes</span><p style="margin:6px 0 0;white-space:pre-wrap">${esc(g.notes)}</p></div>`:''}`;
  $('gmBack').onclick=()=>{ view.gameId=null; render(); }; $('gmDesign').onclick=()=>designGame(g);
  $('gmAdd').onclick=()=>addGamePlayers(g); $('gmAllPaid').onclick=()=>{ g.players.forEach(p=>p.paid=true); persist(); render(); toast('Everyone marked paid'); };
  const st=$('gmSettle'); if(st) st.onclick=()=>{ if(Math.abs(mo.left)>0.004&&!confirm(`${gMoney(Math.abs(mo.left))} ${mo.left>0?'is still unallocated':'over the pots'}. Mark settled anyway?`)) return; g.status='settled'; persist(); render(); };
  const ro=$('gmReopen'); if(ro) ro.onclick=()=>{ g.status='open'; persist(); render(); };
  const op=$('gmOpen'); if(op) op.onclick=()=>openScoring(g);
  const cl=$('gmClose'); if(cl) cl.onclick=()=>{ ev.status='final'; golfSave(ev); render(); toast('Scoring closed'); };
  const cp=$('gmCopy'); if(cp) cp.onclick=async()=>{ try{ await navigator.clipboard.writeText(link); toast('Link copied'); }catch(_){ prompt('Copy this link:',link); } };
  const ci=$('gmCopyIds'); if(ci) ci.onclick=()=>copyText(groupIdsText(g,ev),'Link and group IDs copied — paste them into the group chat');
  const qa=$('gmQRAll'); if(qa) qa.onclick=()=>gameSheetPDF(g,{groups:ev.groups.filter(x=>x.players.length)});
  m.querySelectorAll('[data-gqr]').forEach(b=>b.onclick=()=>gameSheetPDF(g,{group:ev.groups.find(x=>x.id===b.dataset.gqr)}));
  $('gmGroups').onclick=()=>{ view.geid=ev.id; view.getab='groups'; go('golf'); };
  wireGameGroups(m,g,ev);
  $('gmSheet').onclick=()=>gameSheetPDF(g); $('gmImg1').onclick=()=>sheetImage(g,1); $('gmImg2').onclick=()=>sheetImage(g,2); $('gmCards').onclick=()=>exportGameCards(g);
  m.querySelectorAll('[data-gsheet]').forEach(b=>b.onclick=()=>scoreSheet(ev,ev.groups.find(x=>x.id===b.dataset.gsheet)));
  m.querySelectorAll('[data-gp]').forEach(r=>r.onclick=()=>editGamePlayer(g,g.players.find(p=>p.id===r.dataset.gp)));
  m.querySelectorAll('[data-gin]').forEach(c=>c.onchange=()=>{ const [pid,plid]=c.dataset.gin.split('|'); const pot=g.pots.find(x=>x.id===pid); if(c.checked) pot.inn[plid]=true; else delete pot.inn[plid]; persist(); render(); });
  m.querySelectorAll('[data-gprm]').forEach(b=>b.onclick=()=>{ const p=g.players.find(x=>x.id===b.dataset.gprm); const out=gpOut(g,p); if(!confirm(`Remove ${gpName(p)} from the game${out?` — they have ${gMoney(out)} in payouts recorded`:''}? They leave every competition, the leaderboard and live scoring, and their scores go with them.`)) return; removePlayer(g,p); syncGameEvent(g,ev); golfSave(ev); render(); toast(gpName(p)+' removed'); });
  m.querySelectorAll('[data-gpaid]').forEach(c=>c.onchange=()=>{ const p=g.players.find(x=>x.id===c.dataset.gpaid); p.paid=c.checked; persist(); render(); });
  m.querySelectorAll('[data-potedit]').forEach(b=>b.onclick=()=>designGame(g));
  m.querySelectorAll('[data-callout]').forEach(b=>b.onclick=()=>skinsCallout(g,g.pots.find(p=>p.id===b.dataset.callout)));
  m.querySelectorAll('[data-vc]').forEach(row=>row.onclick=()=>{ const ev=gameEvent(g); if(!ev) return; for(const grp of ev.groups){ const p=grp.players.find(x=>x.id===row.dataset.vc); if(p){ viewCard(ev,grp,p.id); return; } } toast('No card for that player yet'); });
  m.querySelectorAll('[data-teams]').forEach(b=>b.onclick=()=>{ const pot=g.pots.find(p=>p.id===b.dataset.teams); if((pot.rules.teamsBy||'hand')==='hand') pickTeams(g,pot); else drawStage(g,pot); });
  m.querySelectorAll('[data-pay]').forEach(b=>b.onclick=()=>{ const pot=g.pots.find(p=>p.id===b.dataset.pay); ({skins:paySkins,dots:payDots,format:payFormat,swing:paySwing,manual:(g,pot)=>payManual(g,pot,null)})[pot.kind](g,pot); });
  m.querySelectorAll('[data-swingers]').forEach(b=>b.onclick=()=>pickSwingers(g,g.pots.find(p=>p.id===b.dataset.swingers)));
  m.querySelectorAll('[data-swall]').forEach(a=>a.onclick=e=>{ e.preventDefault(); view.swAll=view.swAll===a.dataset.swall?null:a.dataset.swall; render(); });
}
/* ---------- groups & handicaps on the game page ----------
   Who plays with whom, from which tees, and what each player's course and playing handicap come to. An index typed
   here is for this game only; blank means the member's index from the directory. It can change mid-round: golfSave
   republishes the event, and the scoring page re-reads it every 30 s (loadEvent in score_src.html). */
function gameGroupsCard(g,ev){
  const courses=golfData().courses, tees=c=>(c?c.tees:[]).map(t=>t.name);
  const cols='grid-template-columns:minmax(150px,1fr) 88px 110px 54px 54px 150px';
  const row=(grp,p)=>{ const h=playerHcp(ev,grp,p), c=courseById(grp.course), m=p.memberId?memberById(p.memberId):null, dir=m&&m.hcp!=null&&String(m.hcp).trim()!==''?String(m.hcp):'';
    return `<div class="tr num gp" style="${cols}" data-ggrp="${grp.id}" data-gpid="${p.id}"><div class="cell2 gname" data-drag="${p.id}" title="Drag to another group"><b class="trunc"><span class="dh" data-drag="${p.id}" aria-hidden="true">⋮⋮</span>${esc(p.name)}</b>${h.missing?`<small class="neg">no ${h.missing}</small>`:p.index!=null&&String(p.index).trim()!==''&&dir&&String(p.index)!==dir?`<small>directory ${esc(dir)}</small>`:''}</div>
      <input class="inp r" id="gidx_${p.id}" data-gidx="${p.id}" value="${esc(p.index!=null?p.index:'')}" placeholder="${esc(dir||'—')}" autocomplete="off" autocapitalize="off" aria-label="Index for ${esc(p.name)}">
      <select class="inp" id="gtee_${p.id}" data-gtee="${p.id}" aria-label="Tee for ${esc(p.name)}">${tees(c).map(t=>`<option${(p.tee||ev.defaultTee)===t?' selected':''}>${esc(t)}</option>`).join('')}</select>
      <span class="r">${h.ch!=null?h.ch:'—'}</span><b class="r">${h.ph!=null?h.ph:'—'}</b>
      <select class="inp" id="gmv_${p.id}" data-gmove="${p.id}" aria-label="Group for ${esc(p.name)}">${ev.groups.map((x,i)=>`<option value="${x.id}"${x===grp?' selected':''}>Group ${i+1} · ${esc(x.code)}</option>`).join('')}<option value="__new">+ New group</option></select></div>`; };
  const groupHead=(grp,i)=>`<div class="tr ghd" style="grid-template-columns:minmax(0,1fr) 150px 120px 110px;background:var(--ivory)" data-ggrp="${grp.id}"><div class="cell2" style="flex-direction:row;align-items:center;gap:10px"><div class="cell2"><span class="gid" style="white-space:nowrap">${esc(grp.code)}</span><small style="white-space:nowrap">Group ${i+1} · ${grp.players.length?grp.players.length+' player'+(grp.players.length===1?'':'s'):'empty — drag players in'}</small></div>${grp.players.length?'':`<button class="ib" data-grm="${grp.id}" aria-label="Remove empty group" title="Remove this group">${I.trash}</button>`}</div>
      <select class="inp" id="gcrs_${grp.id}" data-gcourse="${grp.id}" aria-label="Course">${courseOptionsHTML(grp.course)}</select>
      <select class="inp" id="ghole_${grp.id}" data-ghole="${grp.id}" aria-label="Starting hole">${Array.from({length:18},(_,k)=>`<option value="${k+1}"${(+grp.startHole||1)===k+1?' selected':''}>Hole ${k+1}</option>`).join('')}</select>
      <input class="inp" id="gtime_${grp.id}" data-gtime="${grp.id}" value="${esc(grp.teeTime?fmtTime(grp.teeTime):'')}" placeholder="8:30 am" autocomplete="off" inputmode="text" aria-label="Tee time" title="Type a time — 8:30, 830, 8:30a, 1:10 pm — and press Enter or tab out"></div>`;
  const defC=courseById(g.course||ev.defaultCourse||homeCourseId())||courses[0], defTee=g.tee||ev.defaultTee||'White';
  const defaults=`<div class="gdef"><div class="cell2"><b>Game default</b><small class="muted">Sets every group's course and every player's tee below; any group or player can then differ.</small></div>
      <label class="fld"><span class="lbl">Course</span><select class="inp" id="ggDefCourse">${courseOptionsHTML((defC||{}).id)}</select></label>
      <label class="fld"><span class="lbl">Tee</span><select class="inp" id="ggDefTee">${tees(defC).map(t=>`<option${t===defTee?' selected':''}>${esc(t)}</option>`).join('')}</select></label></div>`;
  return `<div class="card" style="overflow:hidden"><div class="cardhead"><div><h2 class="h2">Groups &amp; handicaps</h2><span class="muted">Who plays with whom, their tees, and each player’s course (CH) and playing (PH) handicap for today. <b>Drag a name to another group</b> (on a phone, drag the ⋮⋮ handle), or use the Group column. An index typed here is for this game only, and can be corrected mid-round: the handicaps, the standings and the live leaderboard on everyone’s phone follow within half a minute.</span></div><div class="actions"><button class="btn sm" id="ggAddGroup">${I.plus}New group</button></div></div>
    ${defaults}${ev.groups.length?`<div class="tw"><div class="t" style="min-width:720px"><div class="tr th" style="${cols}"><span>Player</span><span class="r">Index</span><span>Tee</span><span class="r">CH</span><span class="r">PH</span><span>Group</span></div>
      ${ev.groups.map((grp,i)=>groupHead(grp,i)+grp.players.map(p=>row(grp,p)).join('')).join('')}</div></div>`:'<div class="empty"><b>No groups yet</b><span>Groups appear as players are added.</span></div>'}</div>`;
}
function wireGameGroups(m,g,ev){
  const save=()=>{ golfSave(ev); render(); };
  const find=id=>{ for(const grp of ev.groups){ const p=grp.players.find(x=>x.id===id); if(p) return {grp,p}; } return null; };
  m.querySelectorAll('[data-gidx]').forEach(i=>i.onchange=()=>{ const f=find(i.dataset.gidx); if(!f) return; const v=i.value.trim(); if(v&&parseIndex(v)==null){ toast('Enter an index like 12.4 or +1.2'); i.value=f.p.index||''; return; } f.p.index=v; save(); });
  m.querySelectorAll('[data-gtee]').forEach(s=>s.onchange=()=>{ const f=find(s.dataset.gtee); if(f){ f.p.tee=s.value; save(); } });
  m.querySelectorAll('[data-gmove]').forEach(s=>s.onchange=()=>{ const f=find(s.dataset.gmove); if(!f) return; let to=ev.groups.find(x=>x.id===s.value);
    if(s.value==='__new'){ to={id:uid(),code:newCode(ev),label:'Group '+(ev.groups.length+1),course:f.grp.course,startHole:1,teeTime:f.grp.teeTime||'',players:[]}; ev.groups.push(to); }
    if(!to||to===f.grp) return; f.grp.players=f.grp.players.filter(x=>x!==f.p); to.players.push(f.p); save(); });   // an emptied group stays — it may be a placeholder tee time
  m.querySelectorAll('[data-gcourse]').forEach(s=>{ wireCourseSelect(s); s.onchange=()=>{ const grp=ev.groups.find(x=>x.id===s.dataset.gcourse); if(grp){ grp.course=s.value; save(); } }; });
  m.querySelectorAll('[data-ghole]').forEach(s=>s.onchange=()=>{ const grp=ev.groups.find(x=>x.id===s.dataset.ghole); if(grp){ grp.startHole=+s.value; save(); } });
  // the tee time is typed as text and read when the box is left (or Enter): "8:30", "830", "8:30a", "1:10 pm" and "13:10" all work; a native
  // time box re-rendered the page on its first keystroke and lost the cursor, so it went
  m.querySelectorAll('[data-gtime]').forEach(s=>{ s.onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); s.blur(); } };
    s.onchange=()=>{ const grp=ev.groups.find(x=>x.id===s.dataset.gtime); if(!grp) return; const v=s.value.trim(); if(!v){ if(grp.teeTime){ grp.teeTime=''; save(); } return; }
      const t=parseTeeTime(v); if(t==null){ toast('Enter a time like 8:30 am or 1:10 pm'); s.value=grp.teeTime?fmtTime(grp.teeTime):''; return; } if(t!==grp.teeTime){ grp.teeTime=t; save(); } else s.value=fmtTime(t); }; });
  wireGroupDrag(m,ev,(p,from,to)=>{ from.players=from.players.filter(x=>x!==p); to.players.push(p); save(); toast(`${p.name.split(' ')[0]} → Group ${ev.groups.indexOf(to)+1}`); });
  const dc=$('ggDefCourse'); if(dc){ wireCourseSelect(dc); } if(dc) dc.onchange=()=>{ g.course=dc.value; const c=courseById(g.course); if(c&&!c.tees.some(t=>t.name===g.tee)) g.tee=(c.tees[0]||{}).name||'White'; applyGameDefaults(g,ev,{course:true,tee:true}); save(); toast('Course set for every group'); };
  const dt=$('ggDefTee'); if(dt) dt.onchange=()=>{ g.tee=dt.value; applyGameDefaults(g,ev,{tee:true}); save(); toast('Tee set for every player'); };
  const ng=$('ggAddGroup'); if(ng) ng.onclick=()=>{ ev.groups.push({id:uid(),code:newCode(ev),label:'Group '+(ev.groups.length+1),course:g.course||ev.defaultCourse||homeCourseId(),startHole:1,teeTime:'',players:[]}); save(); toast('Empty group added — set its tee time, move players in with the Group column'); };
  m.querySelectorAll('[data-grm]').forEach(b=>b.onclick=()=>{ const grp=ev.groups.find(x=>x.id===b.dataset.grm); if(!grp||grp.players.length) return; ev.groups=ev.groups.filter(x=>x!==grp); save(); });
}
/* "8:30", "830", "8:30a", "8.30 pm", "13:10" → "HH:MM"; the morning when no am/pm is given and the hour is 1–6 reads as the afternoon (nobody tees off at 1 am) */
function parseTeeTime(v){ const s=String(v||'').trim().toLowerCase().replace(/\./g,':'); let m=/^(\d{1,2})[:h]?(\d{2})?\s*([ap])?\.?m?\.?$/.exec(s); if(!m) return null; let h=+m[1]; const mm=+(m[2]||0), ap=m[3]||''; if(mm>59) return null;
  if(h>=100) return null; if(ap==='p'&&h<12) h+=12; else if(ap==='a'&&h===12) h=0; else if(!ap&&h>=1&&h<=6) h+=12; if(h>23) return null; return String(h).padStart(2,'0')+':'+String(mm).padStart(2,'0'); }
/* drag a player onto any row of another group (mouse: the name; touch: the ⋮⋮ handle, so the list still scrolls) */
function wireGroupDrag(m,ev,move){
  let drag=null;
  const rowsOf=id=>[...m.querySelectorAll(`[data-ggrp="${id}"]`)], clear=()=>m.querySelectorAll('.tr.dropto').forEach(x=>x.classList.remove('dropto'));
  m.querySelectorAll('[data-drag]').forEach(el=>{ el.onpointerdown=e=>{ if(e.button!==undefined&&e.button!==0) return; if(e.pointerType!=='mouse'&&!el.classList.contains('dh')) return;   // a finger drags by the handle only
      const pid=el.dataset.drag; let from=null,p=null; for(const grp of ev.groups){ const x=grp.players.find(q=>q.id===pid); if(x){ from=grp; p=x; break; } } if(!p) return;
      e.preventDefault(); e.stopPropagation(); const ghost=document.createElement('div'); ghost.className='gdrag'; ghost.textContent=p.name; document.body.appendChild(ghost);
      drag={pid,p,from,ghost,to:null,x0:e.clientX,y0:e.clientY,moved:false}; el.setPointerCapture&&el.setPointerCapture(e.pointerId); document.body.classList.add('dragging'); ghost.style.left=e.clientX+12+'px'; ghost.style.top=e.clientY-14+'px';
      el.onpointermove=ev2=>{ if(!drag) return; drag.moved=drag.moved||Math.abs(ev2.clientX-drag.x0)+Math.abs(ev2.clientY-drag.y0)>4; drag.ghost.style.left=ev2.clientX+12+'px'; drag.ghost.style.top=ev2.clientY-14+'px';
        drag.ghost.style.display='none'; const under=document.elementFromPoint(ev2.clientX,ev2.clientY); drag.ghost.style.display=''; const row=under&&under.closest&&under.closest('[data-ggrp]'); const gid=row?row.dataset.ggrp:null;
        if(gid!==drag.to){ clear(); drag.to=gid; if(gid&&gid!==drag.from.id) rowsOf(gid).forEach(r=>r.classList.add('dropto')); }
        if(ev2.clientY<70) window.scrollBy(0,-8); else if(ev2.clientY>innerHeight-70) window.scrollBy(0,8); };
      const end=()=>{ if(!drag) return; const d=drag; drag=null; d.ghost.remove(); document.body.classList.remove('dragging'); clear(); el.onpointermove=null; el.onpointerup=null; el.onpointercancel=null;
        const to=d.to&&ev.groups.find(x=>x.id===d.to); if(d.moved&&to&&to!==d.from) move(d.p,d.from,to); else if(render.late) render(); };
      el.onpointerup=end; el.onpointercancel=end; }; });
}
/* live standings for one competition, from the day's scores */
function potStandingsHTML(g,pot,ev){
  if(pot.kind==='swing'&&potSwingers(g,pot).length<2) return swingStandingsHTML(g,pot);
  const sc=scoresFor(ev); if(!Object.keys(sc||{}).length) return '<div style="padding:12px 22px" class="muted">No scores yet.</div>';
  if(pot.kind==='manual') return '';
  if(pot.kind==='swing') return swingStandingsHTML(g,pot);
  if(pot.kind==='skins'){ const r=skinsCalc(g,pot), rules=skinsRulesOf(pot), val=r&&r.total?potTotal(g,pot)/r.total:0;
    if(!rules.live&&!pot.calledOut) return `<div style="padding:12px 22px;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span class="muted" style="flex:1 1 260px">Skins are kept quiet during the round and called out from the cards afterwards${r&&r.incomplete?` · ${18-r.incomplete} of 18 holes in`:''}${r&&skinsWaitTxt(r)?' · '+esc(skinsWaitTxt(r)):''}.</span><button class="btn sm pri" data-callout="${pot.id}">Call out the skins</button></div>`;
    const hv=skinValue(rules,potTotal(g,pot),r), per=rules.mode==='hole';
    if(!r||!r.wins.length) return `<div style="padding:12px 22px" class="muted">No skins yet${per&&r&&r.carried?` · ${r.carried} hole${r.carried===1?'':'s'} carried`:''}${r&&r.incomplete?` · ${18-r.incomplete} of 18 holes decided`:''}${r&&skinsWaitTxt(r)?` · ${esc(skinsWaitTxt(r))}`:''}.</div>`;
    return `<div class="mini" style="margin:10px 22px 14px">${r.wins.map(w=>`<div class="mr num click" data-vc="${esc(w.pid)}" title="Open the scorecard" style="grid-template-columns:62px minmax(0,1fr) 90px;cursor:pointer"><b>Hole ${w.hole}</b><div class="cell2"><span>${esc(w.name)} <span class="muted">${w.score}${rules.net&&w.net!==w.score?' (net '+w.net+')':''}${per&&w.count>1?' · '+w.count+' holes':''}</span></span>${w.status==='void'?`<small class="neg">Void — missed ${esc((SKIN_VALID_LABEL[rules.validate]||'').replace(' or better on the next hole','').toLowerCase())} on ${w.checkHole}</small>`:w.status==='lead'?`<small class="muted">Leading — ${w.open} still to play this hole</small>`:w.status==='pending'?`<small class="muted">Validates on hole ${w.checkHole}</small>`:''}</div><b class="r ${w.status==='won'?'':'muted'}">${w.status==='won'?gMoney(hv*w.count):'—'}</b></div>`).join('')}<div class="mr num" style="grid-template-columns:minmax(0,1fr) 90px"><span class="muted">${per?`${r.total} of 18 holes won at ${gMoney(hv)} a hole`:`${r.total} skin${r.total===1?'':'s'}${r.total?' at '+gMoney(hv):''}`}${r.pending?` · ${r.pending} pending`:''}${per&&r.carried?` · ${r.carried} carried`:''}${r.incomplete?` · ${r.incomplete} hole${r.incomplete===1?'':'s'} open`:''}</span><b class="r">${gMoney(per?hv*r.total:(r.total?potTotal(g,pot):0))}</b></div></div>`; }
  if(pot.kind==='dots'){ const rules=dotsRules(pot), auto=dotsAuto(g,pot,rules), T=potPlayers(g,pot).map(p=>{ const a=auto[p.id]||{birdies:0,eagles:0}, t=(pot.tally||{})[p.id]||{}; return {p,dots:a.birdies*rules.birdie+a.eagles*rules.eagle+sum(rules.kinds,k=>t[k]),a}; }).filter(x=>x.dots).sort((a,b)=>b.dots-a.dots);
    return T.length?`<div class="mini" style="margin:10px 22px 14px">${T.map(x=>`<div class="mr num" style="grid-template-columns:minmax(0,1fr) 60px"><span>${esc(gpName(x.p))} <span class="muted">${x.a.birdies}b ${x.a.eagles}e</span></span><b class="r">${x.dots}</b></div>`).join('')}</div>`:'<div style="padding:12px 22px" class="muted">No dots yet.</div>'; }
  const pub=potPub(g,pot), rows=eventBoard(pub,sc,{sort:pub.scoring}).filter(r=>r.n), net=pub.scoring==='net', unit=unitOf(pub);
  if(!rows.length) return '<div style="padding:12px 22px" class="muted">No scores yet.</div>';
  const txt=r=>unit==='points'?(r.quota!=null?ptsTxt(r)+` <span class="muted" style="font-weight:400;font-size:11px">${r.ptsRaw}p</span>`:r.pts+' pts'):unit==='holes'?(r.holesUp>0?'+':'')+r.holesUp:unit==='match'?esc(r.status):(net&&r.netToPar!=null?toParTxt(r.netToPar):toParTxt(r.toPar));
  return `<div class="mini" style="margin:10px 22px 14px">${rows.slice(0,12).map(r=>`<div class="mr num click" data-vc="${esc(r.team?(r.members||[])[0]||'':r.id)}" title="Open the scorecard" style="grid-template-columns:36px minmax(0,1fr) 44px 60px;cursor:pointer"><b>${r.posTxt}</b><span class="trunc">${esc(r.name)}</span><span class="muted r">${r.thru}</span><b class="r">${txt(r)}</b></div>`).join('')}${rows.length>12?`<div class="mr"><span class="muted">… and ${rows.length-12} more</span></div>`:''}</div>`;
}
function addGamePlayers(g){
  const inG=new Set(g.players.map(p=>p.memberId).filter(Boolean));
  const pool=gamePool().filter(x=>!inG.has(x.id));
  const picked=new Set(); let guests=[];
  const list=q=>{ q=q.toLowerCase(); return pool.filter(x=>!q||memberName(x).toLowerCase().includes(q)).map(x=>`<label class="check" style="padding:6px 0;border-bottom:1px solid var(--line)"><input type="checkbox" data-pk="${x.id}"${picked.has(x.id)?' checked':''}><span class="av" style="margin:0 8px">${initials(x)}</span>${esc(memberName(x))}${poolTag(x)}<span class="muted" style="margin-left:auto;font-size:12.5px">${x.hcp?'Index '+esc(x.hcp):''}</span></label>`).join('')||'<span class="muted">No one left to add.</span>'; };
  openDrawer({kicker:gameTitle(g),title:'Add players',saveLabel:'Add',
    body:`<input class="inp" id="apQ" placeholder="Search the club directory" aria-label="Search the club directory"><div id="apL" style="max-height:320px;overflow:auto">${list('')}</div>
      <div class="fld"><span class="lbl">Guest</span><div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px"><input class="inp" id="apG" placeholder="Guest name"><button class="btn" type="button" id="apGAdd">Add guest</button></div><p class="hint" id="apGList" style="margin:0"></p></div>
      <p class="hint">New players go into every competition; untick any they are sitting out on the game page.</p>`,
    wire:r=>{ const bind=()=>r.querySelectorAll('[data-pk]').forEach(c=>c.onchange=()=>{ if(c.checked) picked.add(c.dataset.pk); else picked.delete(c.dataset.pk); });
      bind(); r.querySelector('#apQ').oninput=e=>{ r.querySelector('#apL').innerHTML=list(e.target.value); bind(); };
      r.querySelector('#apGAdd').onclick=()=>{ const n=r.querySelector('#apG').value.trim(); if(!n) return; guests.push(n); r.querySelector('#apG').value=''; r.querySelector('#apGList').textContent='Guests: '+guests.join(', '); }; },
    save:()=>{ if(!picked.size&&!guests.length){ toast('Pick someone'); return false; }
      [...picked].forEach(id=>addPlayer(g,{memberId:id})); guests.forEach(n=>addPlayer(g,{name:n}));
      publishEvent(ensureGameEvent(g));
      toast(`${picked.size+guests.length} added`); }});
}
function editGamePlayer(g,p){
  const out=gpOut(g,p);
  openDrawer({kicker:gameTitle(g),title:gpName(p),
    body:`<label class="check"><input type="checkbox" id="gpPaid"${p.paid?' checked':''}>Paid in (${gMoney(gpIn(g,p))})</label>
      <div class="fld"><span class="lbl">In which competitions</span>${g.pots.filter(pot=>pot.kind!=='manual').map(pot=>`<label class="check" style="font-weight:400"><input type="checkbox" data-gpp="${pot.id}"${potIn(pot,p)?' checked':''}>${esc(pot.name)} <span class="muted">· ${gMoney(pot.entry)}</span></label>`).join('')}</div>`+
      field('Extra money in $','gpX',p.extraIn||0,{type:'number',hint:'Side action put through the group, e.g. a double entry.'})+(out?`<p class="hint">Won ${gMoney(out)} in this game — change it under the competition.</p>`:''),
    save:()=>{ p.paid=$('gpPaid').checked; document.querySelectorAll('[data-gpp]').forEach(c=>{ const pot=g.pots.find(x=>x.id===c.dataset.gpp); if(c.checked) pot.inn[p.id]=true; else delete pot.inn[p.id]; }); p.extraIn=fnum('gpX'); },
    del:()=>{ const ev=gameEvent(g), scored=ev&&p.gpid&&Object.keys((scoresFor(ev)||{})[p.gpid]||{}).length; if(out&&!confirm(`${gpName(p)} has ${gMoney(out)} in payouts recorded. Remove anyway?`)) return false;
      if(scored&&!confirm(`${gpName(p)} has scores on the card. Remove them from the game, every competition and the leaderboard?`)) return false; removePlayer(g,p); if(ev){ syncGameEvent(g,ev); golfSave(ev); } },delLabel:'Remove from game'});
}

/* ---------- teams for a competition: picked by hand, or drawn on the stage ---------- */
/* how many teams a team pot plays in: set in the designer (match play by holes is always two), else as many as the size makes */
function potTeamCount(g,pot){ const E=potEngine(pot); if(E.format==='match'&&((E.matchScoring||'holes')!=='nassau'||(E.matchBy||'holes')==='holes')) return 2; return +pot.rules.teams||0; }
function pickTeams(g,pot){
  const ev=gameEvent(g), E=potEngine(pot), size=E.teamSize||2, ps=potPlayers(g,pot).filter(p=>p.gpid), n=Math.max(1,Math.ceil(ps.length/size)), cur=pot.teams||{};
  const nTeams=potTeamCount(g,pot)||Math.max(n,ev.groups.length);
  openDrawer({kicker:gameTitle(g)+' · '+pot.name,title:'Teams',saveLabel:'Save teams',
    body:`<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><p class="hint" style="margin:0;flex:1 1 200px">${ps.length} players · ${nTeams} team${nTeams===1?'':'s'} of ${size}.</p><button class="btn sm" type="button" id="ptByGroup">Teams = the groups</button></div><div class="mini">${ps.map(p=>`<div class="mr" style="grid-template-columns:minmax(0,1fr) 120px"><span>${esc(gpName(p))}</span><select class="inp" data-pt="${p.gpid}" style="height:34px"><option value="">—</option>${Array.from({length:nTeams},(_,k)=>`<option value="S${k+1}"${cur[p.gpid]==='S'+(k+1)?' selected':''}>Team ${k+1}</option>`).join('')}</select></div>`).join('')}</div>`,
    wire:r=>{ r.querySelector('#ptByGroup').onclick=()=>{ ev.groups.forEach((grp,i)=>grp.players.forEach(p=>{ const s=r.querySelector(`[data-pt="${p.id}"]`); if(s) s.value='S'+(i+1); })); }; },
    save:()=>{ const t={}; document.querySelectorAll('[data-pt]').forEach(s=>{ if(s.value) t[s.dataset.pt]=s.value; }); pot.teams=t; pot.draw=null; applyPotTeams(g,pot); toast('Teams saved'); }});
}
/* one-ball games carry their teams on the event itself (the scoring page needs them); own-ball games keep them on the pot */
function applyPotTeams(g,pot){ const ev=gameEvent(g); if(!ev) return; if(potOneBall(pot)){ syncGameEvent(g,ev); publishEvent(ev); } }
/* the draw itself: teams from the players in the pot, with real randomness; an odd player joins a team (or sits out) */
function runDraw(g,pot,opt){
  opt=opt||{}; const ev=gameEvent(g), E=potEngine(pot), size=E.teamSize||2;
  const evp=new Map(evPlayers(ev).map(x=>[x.p.id,x.p])), ps=potPlayers(g,pot).filter(p=>p.gpid&&evp.has(p.gpid)).map(p=>evp.get(p.gpid));
  if(ps.length<size) return null;
  let teams=drawTeams(ps,size,opt.method||'random',p=>effIndex(ev,p).idx,potTeamCount(g,pot)).filter(t=>t.length);
  const short=teams.filter(t=>t.length<size), full=teams.filter(t=>t.length>=size);
  if(short.length&&full.length&&!potTeamCount(g,pot)){ const left=short.flat(); teams=full; if(opt.odd==='out') pot.sitOut=left.map(p=>p.id); else { left.forEach((p,i)=>teams[secureInt(teams.length)].push(p)); pot.sitOut=[]; } }
  else pot.sitOut=[];
  pot.teams={}; teams.forEach((t,i)=>t.forEach(p=>{ pot.teams[p.id]='S'+(i+1); }));
  const log=(pot.draw&&pot.draw.log)||[]; if(opt.reason) log.push({at:new Date().toISOString(),reason:opt.reason});
  pot.draw={at:new Date().toISOString(),method:opt.method||'random',size,log};
  applyPotTeams(g,pot); persist();
  return teams;
}
/* the drawing, on a stage: the result is drawn and saved first, then revealed one team at a time */
function drawStage(g,pot){
  const ev=gameEvent(g), E=potEngine(pot), size=E.teamSize||2, ps=potPlayers(g,pot).filter(p=>p.gpid), known=potTeamsKnown(pot);
  if(ps.length<size){ toast('Not enough players in this competition to draw'); return; }
  if(known){ const reason=prompt('Re-draw the partners? Say why — it goes on the record.'); if(reason==null) return; if(!reason.trim()){ toast('A reason is needed to re-draw'); return; } pot._redraw=reason.trim(); }
  const ov=document.createElement('div'); ov.className='rf-show'; document.body.appendChild(ov);
  try{ const fs=ov.requestFullscreen&&ov.requestFullscreen(); if(fs&&fs.catch) fs.catch(()=>{}); }catch(_){}
  let timer=null, running=false;
  const close=()=>{ clearTimeout(timer); if(document.fullscreenElement) document.exitFullscreen().catch(()=>{}); ov.remove(); document.removeEventListener('keydown',key); render(); };
  const wait=ms=>new Promise(r=>{ timer=setTimeout(r,ms); });
  const header=`<div class="rf-top"><img src="${typeof crestSrc==='function'?crestSrc():'flagstick-crest-light.svg'}" alt=""><div><div class="rf-k">${esc(orgName())} · ${esc(gameTitle(g))}</div><div class="rf-h">${esc(pot.name)} — the draw</div></div><button class="rf-x" id="dwClose" aria-label="Close">✕</button></div>`;
  const tools=enabledGames().filter(x=>x.tool), letters=TIER_LETTERS.slice(0,size);
  const setup=()=>{ ov.innerHTML=header+`<div class="rf-stage"><div class="rf-lbl">${ps.length} players · teams of ${size}</div>
      <div class="dw-opts"><label>How<select class="inp" id="dwM">${tools.map(x=>`<option value="${x.id.replace('draw','')}">${esc(x.name.replace('ABCD',letters).replace('A low … D high',`A low … ${letters.slice(-1)} high`))}</option>`).join('')||'<option value="random">Random</option>'}</select></label>
        ${ps.length%size?`<label>Odd player<select class="inp" id="dwO"><option value="join">Joins a team (one team of ${size+1})</option><option value="out">Sits out of this competition</option></select></label>`:''}</div>
      <div class="dw-tiers" id="dwTiers"></div>
      <button class="rf-go" id="dwGo">Draw the partners</button><div class="rf-hint">The draw is made and saved before the reveal — or press the space bar</div></div>
      <div class="rf-facts"><span><b>${ps.length}</b> players</span><span><b>${Math.floor(ps.length/size)}</b> teams</span>${pot.draw?`<span>Last drawn <b>${new Date(pot.draw.at).toLocaleString()}</b></span>`:''}</div>`;
    ov.querySelector('#dwClose').onclick=close; ov.querySelector('#dwGo').onclick=run;
    const sel=ov.querySelector('#dwM'), tiersBox=ov.querySelector('#dwTiers');
    const showTiers=()=>{ if(sel.value!=='abcd'){ tiersBox.innerHTML=''; return; } const tiers=drawTiers(ps,size,p=>effIndex(ev,p).idx);
      tiersBox.innerHTML=tiers.map(t=>`<div class="dw-tier"><b>${t.letter}</b><small>${t.lo==null?'':idxTxt(t.lo)+(t.hi!==t.lo?' – '+idxTxt(t.hi):'')}</small><span>${t.players.map(p=>esc(gpName(g.players.find(x=>x.gpid===p.id)||{name:p.name}).split(' ')[0])).join(' · ')}</span></div>`).join(''); };
    sel.onchange=showTiers; showTiers(); };
  async function run(){ if(running) return; running=true; const method=ov.querySelector('#dwM').value, oddSel=ov.querySelector('#dwO'), odd=oddSel?oddSel.value:'join';
    const teams=runDraw(g,pot,{method,odd,reason:pot._redraw}); delete pot._redraw; if(!teams){ running=false; toast('Could not draw'); close(); return; }
    const names=ps.map(p=>gpName(p).split(' ')[0]+' '+(gpName(p).split(' ')[1]||'').slice(0,1)+'.'), first=p=>gpName(g.players.find(x=>x.gpid===p.id)||{name:p.name});
    ov.innerHTML=header+`<div class="rf-stage"><div class="rf-lbl" id="dwLbl">Team 1</div>${method==='abcd'?`<div class="dw-letters">${Array.from({length:Math.max(...teams.map(t=>t.length))},(_,k)=>`<span>${TIER_LETTERS[k]||''}</span>`).join('')}</div>`:''}<div class="dw-team" id="dwTeam">${Array.from({length:Math.max(...teams.map(t=>t.length))},(_,k)=>`<div class="dw-slot" id="dwS${k}">?</div>`).join('')}</div><div class="dw-done" id="dwDone"></div></div><div class="rf-facts" id="dwFacts"><span><b>${teams.length}</b> teams</span><span>Drawn with the browser’s cryptographic random numbers</span></div>`;
    const pool=ps.map(p=>gpName(p)); const slots=k=>ov.querySelector('#dwS'+k), done=ov.querySelector('#dwDone');
    for(let i=0;i<teams.length;i++){ const t=teams[i]; ov.querySelector('#dwLbl').textContent=`Team ${i+1} of ${teams.length}`;
      for(let k=0;k<Math.max(...teams.map(x=>x.length));k++){ const s=slots(k); if(s){ s.textContent=k<t.length?'?':''; s.className='dw-slot'+(k<t.length?'':' empty'); } }
      for(let k=0;k<t.length;k++){ const s=slots(k); s.classList.add('rolling'); const steps=[]; for(let z=0;z<16;z++) steps.push(40+Math.round(z*z*1.2));
        for(const ms of steps){ s.textContent=pool[secureInt(pool.length)]; await wait(ms); }
        s.textContent=first(t[k]); s.classList.remove('rolling'); s.classList.add('won'); await wait(i===teams.length-1&&k===t.length-1?1400:800); }
      done.insertAdjacentHTML('beforeend',`<div class="rf-sum"><span>Team ${i+1}</span><b>${esc(t.map(first).join(' & '))}</b></div>`);
      await wait(i===teams.length-2?1600:900); }
    ov.querySelector('#dwLbl').textContent='The partners'; ov.querySelector('#dwTeam').style.display='none';
    if(pot.sitOut&&pot.sitOut.length) done.insertAdjacentHTML('beforeend',`<div class="rf-sum"><span>Sitting out of ${esc(pot.name)}</span><b>${esc(pot.sitOut.map(id=>first({id,name:''})).join(', '))}</b></div>`);
    ov.querySelector('#dwFacts').innerHTML=`<span><b>${teams.length}</b> teams drawn · ${new Date(pot.draw.at).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}</span><button class="rf-go" id="dwFin" style="margin-left:auto">Done</button>`;
    ov.querySelector('#dwFin').onclick=close; running=false; }
  const key=e=>{ if(e.key==='Escape') close(); if(e.code==='Space'){ e.preventDefault(); const b=ov.querySelector('#dwGo'); if(b) b.click(); } };
  document.addEventListener('keydown',key); setup();
}

/* ---------- scoring a competition from the day's cards ---------- */
/* a competition as the scoring page sees it: engine fields, players, teams, and (skins) the rules */
/* The Swing on the game page: the swingers and what each is up or down, every hole (the swingers' ball, the teams beaten, tied
   and lost to, what the hole was worth to each swinger), then everyone in the field with their own figure */
function swingStandingsHTML(g,pot){ const sw=potSwingers(g,pot), inN=potPlayers(g,pot).length;
  if(sw.length<2) return `<div class="banner" data-swneed style="border-radius:0;border-left:0;border-right:0">${inN<4?'The Swing needs at least four players in it — two swingers and a team to play.':'Pick the two swingers — the balls thrown on the first tee decide who. Until then nothing is scored.'}</div>`;
  const R=swingCalc(g,pot); if(!R||!R.ready) return '<div style="padding:12px 22px" class="muted">The Swing needs two swingers and at least two others in it.</div>';
  const sgn=v=>`<b class="r ${netCls(v)}">${gSigned(v)}</b>`, played=R.holes.filter(h=>h.ball!=null), field=R.rows.filter(r=>!r.swinger);
  const head=`<div style="padding:12px 22px;display:flex;gap:8px;flex-wrap:wrap;align-items:center" data-swhead><span class="chip navy">Swingers</span>${R.swingers.map(r=>`<span class="chip ${r.c>0?'ok':r.c<0?'warn':''}" data-swg="${esc(r.id)}"><b>${esc(r.name)}</b> ${gSigned(r.amt)}</span>`).join('')}<span class="muted" style="font-size:13px">against ${R.teams} two-man team${R.teams===1?'':'s'} from ${R.field} players · ${R.settled} bet${R.settled===1?'':'s'} settled${R.open?` · ${R.open} open`:''}</span></div>`;
  if(!R.settled) return head+`<div style="padding:0 22px 14px" class="muted">No hole is settled yet — a bet counts once both swingers and both players of a team have the hole in.</div>`;
  const holes=`<div class="mini" style="margin:0 22px 12px" data-swholes>${played.map(h=>`<div class="mr num swh" data-swh="${h.hole}"><b><span class="swx">Hole </span>${h.hole}</b><span><span class="swx">Swingers’ </span>net ${h.ball} <span class="muted">· beat ${h.won} · tied ${h.tied} · lost to ${h.lost}${h.open?' · '+h.open+' open':''}<span class="swx"> · ${gMoney(h.stake)} a bet</span></span></span>${sgn(h.amt)}</div>`).join('')}<div class="mr num" style="grid-template-columns:minmax(0,1fr) 96px"><span class="muted">Each swinger, so far${R.open?' — '+R.open+' bets still open':''}</span>${sgn(R.swingers[0].amt)}</div></div>`;
  const all=view.swAll===pot.id, list=all?field:field.slice(0,10);
  const rows=`<div class="mini" style="margin:0 22px 14px" data-swfield>${list.map(r=>`<div class="mr num click swf" data-vc="${esc(r.id)}" data-swp="${esc(r.id)}" title="Open the scorecard" style="cursor:pointer"><span class="trunc">${esc(r.name)}</span><span class="muted r wlt" title="Bets won · lost · tied against the swingers">${r.won}–${r.lost}–${r.tied}</span>${sgn(r.amt)}</div>`).join('')}${field.length>10?`<div class="mr"><a href="#" data-swall="${pot.id}">${all?'Show the top ten':'Show all '+field.length+' players'}</a></div>`:''}</div>`;
  return head+holes+rows; }
/* who the swingers are: two of the players in it */
function pickSwingers(g,pot){ const inP=potPlayers(g,pot).slice().sort((a,b)=>gpName(a).localeCompare(gpName(b))), cur=potSwingers(g,pot), opts=[['','— Player —']].concat(inP.map(p=>[p.id,gpName(p)]));
  if(inP.length<4){ toast('The Swing needs at least four players in it'); return; }
  openDrawer({kicker:gameTitle(g)+' · '+pot.name,title:cur.length===2?'Change the swingers':'Pick the swingers',saveLabel:'Save the swingers',
    body:`<p class="hint" style="margin:0 0 4px">The two swingers play their net best ball against every two-man team made from the other ${inP.length-2} players — ${(inP.length-2)*(inP.length-3)/2} teams, a bet with each on every hole.</p>`+pair(field('Swinger','swA',cur[0]?cur[0].id:'',{type:'select',options:opts}),field('Swinger','swB',cur[1]?cur[1].id:'',{type:'select',options:opts}))+(pot.payouts.length?'<p class="hint">The Swing has been settled once — changing the swingers clears what was recorded, and it is settled again from the cards.</p>':''),
    save:()=>{ const a=fv('swA'), b=fv('swB'); if(!a||!b){ toast('Pick both swingers'); return false; } if(a===b){ toast('Two different players'); return false; }
      const same=cur.length===2&&cur.some(p=>p.id===a)&&cur.some(p=>p.id===b); pot.swingers=[a,b]; if(!same) pot.payouts=[]; const ev=gameEvent(g); if(ev) publishEvent(ev); toast('Swingers set'); }});
}
/* settling The Swing: the figures from the cards, recorded as they stand — plus collects, minus owes; they net to zero */
function paySwing(g,pot){
  if(potSwingers(g,pot).length<2){ pickSwingers(g,pot); return; }
  const ev=gameEvent(g); if(!ev){ toast('No scoring event'); return; } const P=swingPayouts(publicEvent(ev),potComp(g,pot),scoresFor(ev)), R=P.R, byG=new Map(g.players.filter(p=>p.gpid).map(p=>[p.gpid,p]));
  if(!P.rows.length){ toast('The Swing: '+(P.note||'nothing to settle yet')); return; }
  const rows=P.rows.map(x=>({p:byG.get(x.pid),x})).filter(r=>r.p);
  openDrawer({kicker:gameTitle(g)+' · '+pot.name,title:'Settle The Swing',saveLabel:'Record it',wide:true,
    body:`<p class="hint" style="margin:0 0 6px">${esc(swingStakeTxt(swingRules(pot)))} · ${R.settled} bets settled${R.open?` · <b class="neg">${R.open} still open</b> — ${esc(R.waiting.slice(0,4).join(', '))}${R.waiting.length>4?' and '+(R.waiting.length-4)+' more':''} ${R.waiting.length===1?'has':'have'} not finished`:''}. Plus collects, minus owes; each player’s figure is with the two swingers, half with each.</p>
      <div class="mini" id="swPay">${rows.map(r=>`<div class="mr num" style="grid-template-columns:minmax(0,1fr) 150px 96px"><span>${esc(gpName(r.p))}${R.swingers.some(s=>s.id===r.x.pid)?' <span class="chip navy">Swinger</span>':''}</span><span class="muted r">${esc(r.x.note.replace('Swinger · ',''))}</span><b class="r ${netCls(r.x.amount)}">${gSigned(r.x.amount)}</b></div>`).join('')}<div class="mr num" style="grid-template-columns:minmax(0,1fr) 96px"><span class="muted">Changes hands</span><b class="r">${gMoney(P.total)}</b></div></div>`+(pot.payouts.length?'<p class="hint">Replaces what was recorded for The Swing.</p>':''),
    save:()=>{ if(R.open&&!confirm(`${R.open} bets are still open — record The Swing as it stands?`)) return false; pot.payouts=rows.map(r=>({id:uid(),pid:r.p.id,amount:Math.round(r.x.amount*100)/100,note:r.x.note})); toast('The Swing recorded — '+rows.length+' players'); }});
}
const potLive=pot=>pot.kind==='skins'?!!skinsRulesOf(pot).live:pot.rules.live!==false;
/* handicap allowances (the owner, Nov 25, 2026: "a handicap allowance for that particular day… I should be able to make an exception…
   the particular game within the day"): `g.allowPct` is the day's figure (blank = 100%, the '*' allowance on the event when Handicaps
   is Full), `pot.rules.allow` a competition's own figure over it (the skins at 85% while the rest of the day plays 100%). Existing
   games carry neither and read exactly as before. */
const parsePct=s=>{ const v=parseFloat(String(s==null?'':s).replace('%','')); return isFinite(v)&&v>0?Math.min(150,Math.round(v*10)/10):null; };
const dayAllow=g=>parsePct(g&&g.allowPct)||100;
const potAllow=(g,pot)=>parsePct(pot&&pot.rules&&pot.rules.allow);
const potAllowText=(g,pot)=>{ const a=potAllow(g,pot); return a!=null?a+'%':dayAllow(g)+'%'; };
/* the published event cut down to one competition's rules without the players (the skins and dots math on the hub) */
const potPubBase=(g,pot)=>Object.assign(publicEvent(gameEvent(g)),{noPar3:!!pot.rules.noPar3},potAllow(g,pot)!=null?{allow:{'*':potAllow(g,pot)}}:{});
function potComp(g,pot){
  const E=potEngine(pot), c={id:pot.id,name:pot.name,kind:pot.kind,players:potPlayers(g,pot).map(p=>p.gpid).filter(Boolean),teams:potIsTeam(pot)&&potTeamsKnown(pot)?pot.teams:null,sitOut:pot.sitOut||[],scoring:pot.rules.scoring||'gross'};
  COMP_KEYS.forEach(k=>{ if(k!=='scoring'&&k!=='allow'&&E[k]!==undefined) c[k]=E[k]; }); c.noPar3=!!pot.rules.noPar3; c.points=pot.rules.points||{};   // pops on par 3s and the point table are each competition's own call
  if(potAllow(g,pot)!=null) c.allow={'*':potAllow(g,pot)};   // the exception rides to the phones per competition
  if(pot.kind==='swing'){ const r=swingRules(pot); c.swing={front:r.front,back:r.back,net:true,swingers:potSwingers(g,pot).map(p=>p.gpid).filter(Boolean)}; c.scoring='net'; }
  if(pot.kind==='skins'){ const sk=skinsRulesOf(pot); c.skins={net:sk.net,grossBeatsNet:sk.grossBeatsNet,validate:sk.validate,carry:sk.carry,mode:sk.mode}; c.scoring=sk.net?'net':'gross'; }
  // for the Finish tab on the phones: whether it is on the live board, what goes in and how it pays (never who has paid)
  c.live=potLive(pot); c.entry=pot.kind==='swing'?0:n0(pot.entry); c.total=pot.kind==='swing'?0:potTotal(g,pot); c.nTeams=potTeamCount(g,pot)||null; c.places=(pot.rules.places||[]).slice(); c.teamsBy=pot.rules.teamsBy||'hand'; if(pot.rules.nassau) c.nassau=Object.assign({},nassauStakes(pot));
  return c;
}
/* the competitions a game's event carries to the phones: every format and skins pot (dots are tallied by hand, so never);
   the scoring page keeps the ones with live=false off the leaderboard until the Finish tab calls them out */
function gameComps(ev){ const g=gamesData().find(x=>x.id===ev.gameId); if(!g) return []; return g.pots.filter(p=>p.kind==='format'||p.kind==='skins'||p.kind==='swing').map(p=>potComp(g,p)); }
/* the rest of what the Finish tab needs to show who's owed what: how the game settles, extras in, the hand-tallied pots */
function gameInfo(ev){ const g=gamesData().find(x=>x.id===ev.gameId); if(!g) return null;
  return {payWhen:g.payWhen||'after',settle:g.settle||'pot',failWord:g.failWord||'',extras:Object.fromEntries(g.players.filter(p=>p.gpid&&n0(p.extraIn)).map(p=>[p.gpid,n0(p.extraIn)])),
    others:g.pots.filter(p=>p.kind==='dots'||p.kind==='manual').map(p=>({id:p.id,name:p.name,kind:p.kind,entry:n0(p.entry),players:potPlayers(g,p).map(x=>x.gpid).filter(Boolean)}))}; }
/* the public event cut down to one competition: its players, its format, its teams */
function potPub(g,pot){ const ev=gameEvent(g); if(!ev) return null; return compPub(publicEvent(ev),potComp(g,pot)); }
/* ---------- the Pays editor: one row per place, a percentage from a list, add / remove places ----------
   pot.rules.places empty = the usual split for the field (defaultPcts by how many are in the pot), shown greyed and kept
   automatic; touching a row makes the split the pot's own. */
const PCT_OPTS=Array.from({length:20},(_,i)=>(i+1)*5);
function paysEditor(d,pot,teams,opt){ opt=opt||{};
  const custom=!!(pot.rules.places&&pot.rules.places.length), n=teams?Math.max(1,Math.round(Object.values(pot.inn||{}).filter(Boolean).length/((pot.rules.teamSize||2)))):Object.values(pot.inn||{}).filter(Boolean).length;
  const places=custom?pot.rules.places:(opt.auto||defaultPcts(n||1)), tot=places.reduce((a,b)=>a+b,0);
  const row=(p,i)=>`<div class="mr" style="grid-template-columns:52px minmax(0,1fr) 32px"><span class="muted" style="font-weight:600">${ordinal(i+1)}</span><select class="inp" data-pl="${i}" aria-label="${ordinal(i+1)} place pays">${PCT_OPTS.map(x=>`<option value="${x}"${x===p?' selected':''}>${x}%</option>`).join('')}${PCT_OPTS.includes(p)?'':`<option value="${p}" selected>${p}%</option>`}</select><button type="button" class="ib" data-pldel="${i}" aria-label="Remove place"${places.length<=1?' disabled':''}>${I.x}</button></div>`;
  return `<div class="fld" data-pays="${pot.id}"><span class="lbl">Pays</span><div class="mini${custom?'':' pays-auto'}">${places.map(row).join('')}</div>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><button type="button" class="btn sm" data-pladd${places.length>=10?' disabled':''}>${I.plus}Add a place</button>
      <span class="hint${custom&&tot!==100?' neg':''}">${custom?(tot===100?'Adds up to 100%':`Adds up to ${tot}% — make it 100%`):(opt.autoText||`The usual split for ${n||'the'} ${teams?'team':'player'}${n===1?'':'s'} — automatic`)}${custom?` · <a href="#" data-plauto>${opt.auto?'back to winner takes all':'use the usual split'}</a>`:''}</span></div></div>`;
}
function wirePays(card,pot,after){
  const box=card.querySelector(`[data-pays="${pot.id}"]`); if(!box) return;
  const cur=()=>(pot.rules.places&&pot.rules.places.length)?pot.rules.places.slice():(pot.rules.nassau?[100]:defaultPcts(Object.values(pot.inn||{}).filter(Boolean).length||1));
  box.querySelectorAll('[data-pl]').forEach(sel=>sel.onchange=()=>{ const a=cur(); a[+sel.dataset.pl]=+sel.value; pot.rules.places=a; after(); });
  box.querySelectorAll('[data-pldel]').forEach(b=>b.onclick=()=>{ const a=cur(); a.splice(+b.dataset.pldel,1); pot.rules.places=a; after(); });
  const add=box.querySelector('[data-pladd]'); if(add) add.onclick=()=>{ const a=cur(); const last=a[a.length-1]||10, take=Math.min(last,Math.max(5,Math.round(last/2/5)*5)); a[a.length-1]=last-take>=5?last-take:last; a.push(take); pot.rules.places=a; after(); };
  const auto=box.querySelector('[data-plauto]'); if(auto) auto.onclick=e=>{ e.preventDefault(); pot.rules.places=[]; after(); };
}
/* finish order for a pot from a leaderboard: team rows pay each member their share */
function finishOrder(g,pot,rows){
  const byG=new Map(potPlayers(g,pot).filter(p=>p.gpid).map(p=>[p.gpid,p])), out=[];
  rows.filter(r=>r.n).forEach(r=>{ if(r.team){ const ms=(r.members||[]).map(id=>byG.get(id)).filter(Boolean); if(ms.length) out.push({pos:r.pos,team:true,players:ms,name:ms.map(gpName).join(' / ')}); }
    else { const p=byG.get(r.id); if(p) out.push({pos:r.pos,team:false,players:[p],name:gpName(p)}); } });
  return out;
}
function payByFinish(g,pot,rows,title,noteFn){
  const mo=potTotal(g,pot), order=finishOrder(g,pot,rows), manual=!order.length, inP=potPlayers(g,pot);
  let pcts=(pot.rules.places&&pot.rules.places.length)?pot.rules.places.slice():defaultPcts(order.length||inP.length);
  const orderNow=()=>manual?inP.map(p=>({pos:+($('pf_'+p.id)?.value||0),team:false,players:[p],name:gpName(p)})).filter(x=>x.pos>0).sort((a,b)=>a.pos-b.pos):order;
  const preview=()=>{ const o=orderNow(); const res=splitByFinish(fnum('pfAmt'),o.map((x,i)=>({id:i,name:x.name,pos:x.pos})),pcts).map(r=>Object.assign(r,{unit:o[r.id]}));
    const el=$('pfPrev'); if(el) el.innerHTML=res.length?res.map(r=>`<div class="mr num" style="grid-template-columns:40px minmax(0,1fr) 90px"><b>${r.pos}</b><span>${esc(r.name)}${r.unit.team?` <span class="muted">· ${gMoney(r.amount/r.unit.players.length)} each</span>`:''}</span><b class="r">${gMoney(r.amount)}</b></div>`).join('')+`<div class="mr num" style="grid-template-columns:minmax(0,1fr) 90px"><span class="muted">Total</span><b class="r">${gMoney(sum(res,r=>r.amount))}</b></div>`:'<div class="mr"><span class="muted">Nothing to split yet.</span></div>'; return res; };
  openDrawer({kicker:gameTitle(g)+' · '+pot.name,title,saveLabel:'Record payouts',wide:manual,
    body:pair(field('Pot to split $','pfAmt',mo,{type:'number'}),field('Split %','pfP',pcts.join(' / '),{hint:'1st / 2nd / 3rd… Ties share the places they cover.'}))+
      (manual?`<div class="fld"><span class="lbl">Finish positions (no scores — enter them by hand)</span><div class="mini">${inP.map(p=>`<div class="mr" style="grid-template-columns:minmax(0,1fr) 80px"><span>${esc(gpName(p))}</span><input class="inp r" id="pf_${p.id}" inputmode="numeric" placeholder="—" aria-label="${esc(gpName(p))} finish"></div>`).join('')}</div><p class="hint">Same number = tied.</p></div>`
        :`<p class="hint">From the standings: ${esc(order.slice(0,4).map(r=>r.pos+'. '+r.name).join(' · '))}${order.length>4?' …':''}</p>`)+
      `<div class="fld"><span class="lbl">Payouts</span><div class="mini" id="pfPrev"></div></div>`+(pot.payouts.length?'<p class="hint">Replaces the payouts recorded for this competition.</p>':''),
    wire:r=>{ const re=()=>{ pcts=fv('pfP').split(/[\/,\s]+/).map(Number).filter(x=>x>0); if(!pcts.length) pcts=[100]; preview(); }; r.querySelectorAll('input').forEach(i=>i.oninput=re); re(); },
    save:()=>{ const res=preview(); if(!res.length){ toast('Enter finish positions first'); return false; } const tied=pos=>res.filter(x=>x.pos===pos).length>1; pot.rules.places=pcts.slice();
      pot.payouts=[]; res.forEach(r=>{ const ps=r.unit.players, cents=Math.round(r.amount*100), each=Math.floor(cents/ps.length); let odd=cents-each*ps.length; ps.forEach(p=>pot.payouts.push({id:uid(),pid:p.id,amount:(each+(odd-->0?1:0))/100,note:gOrdinal(r.pos)+(tied(r.pos)?' (tied)':'')+(noteFn?' · '+noteFn():'')})); });
      toast(`${pot.payouts.length} payout${pot.payouts.length===1?'':'s'} recorded`); }});
}
function payFormat(g,pot){
  const ev=gameEvent(g); if(!ev){ toast('No scoring event'); return; }
  if(potIsTeam(pot)&&!potTeamsKnown(pot)){ toast((pot.rules.teamsBy||'hand')==='hand'?'Pick the teams first':'Draw the partners first'); if((pot.rules.teamsBy||'hand')==='hand') pickTeams(g,pot); else drawStage(g,pot); return; }
  const pub=potPub(g,pot), rows=eventBoard(pub,scoresFor(ev),{sort:pub.scoring});
  if(pub.format==='match'&&pub.matchScoring==='nassau'&&potIsTeam(pot)) return payNassau(g,pot,rows);
  payByFinish(g,pot,rows,`${pot.name}: pay out`,()=>catName(potCat(pot),potEngine(pot).countPattern)+(pot.draw?' (drawn partners)':''));
}
/* a team Nassau: each segment (front, back, 18) is its own bet — the losing side's stakes go to the winners, a halved
   segment is a push. Payouts are what each player pulls out of the pot: their own stake back on a push or a win,
   plus the opponents' on a win. */
function payNassau(g,pot,rows){
  const st=nassauStakes(pot), M=nassauSegments(rows), byG=new Map(potPlayers(g,pot).filter(p=>p.gpid).map(p=>[p.gpid,p]));
  if(!M.length){ toast('No match yet — pick the teams and get some scores in'); return; }
  const segs=[['front','Front nine'],['back','Back nine'],['total','The 18']];
  const calc=()=>{ const stakes={places:(pot.rules.places||[]).slice()}; segs.forEach(([k])=>{ stakes[k]=n0($('pn_'+k)?$('pn_'+k).value:st[k]); });
    // the same sums as the phones (nassauSettle, by event player id), then onto the game's players
    const R=nassauSettle(stakes,M,r=>(r.members||[]).filter(id=>byG.get(id))), lines=R.lines, pays=new Map(); R.pays.forEach((x,gpid)=>{ const p=byG.get(gpid); if(p) pays.set(p.id,x); });
    const el=$('pnPrev'); if(el) el.innerHTML=lines.map(l=>`<div class="mr num" style="grid-template-columns:100px minmax(0,1fr) 90px"><b>${l.label}</b><span>${esc(l.txt)}</span><b class="r">${l.amt?gMoney(l.amt):'—'}</b></div>`).join('')+[...pays.entries()].map(([pid,x])=>{ const p=g.players.find(y=>y.id===pid); return `<div class="mr num" style="grid-template-columns:minmax(0,1fr) 90px"><span>${esc(p?gpName(p):'—')} <span class="muted">${esc(x.notes.join(' · '))}</span></span><b class="r">${gMoney(x.amount)}</b></div>`; }).join('');
    return pays; };
  openDrawer({kicker:gameTitle(g)+' · '+pot.name,title:'Settle the match',saveLabel:'Record payouts',wide:true,
    body:`<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">${field('Front $ per player','pn_front',st.front,{type:'number'})}${field('Back $ per player','pn_back',st.back,{type:'number'})}${field('18 $ per player','pn_total',st.total,{type:'number'})}</div>
      <div class="fld"><span class="lbl">Result</span><div class="mini" id="pnPrev"></div></div><p class="hint">Each bet: ${pot.rules.places&&pot.rules.places.length>1?`the pool (every player's stake) splits ${pot.rules.places.map((x,i)=>x+'% to '+ordinal(i+1)).join(', ')} by total score, tied teams sharing`:'the losing side’s stakes go to the winners; a tied segment is a push and everyone gets that stake back'}. Payouts replace any recorded for this competition.</p>`,
    wire:r=>{ r.querySelectorAll('input').forEach(i=>i.oninput=calc); calc(); },
    save:()=>{ const pays=calc(); pot.rules.nassau={front:fnum('pn_front'),back:fnum('pn_back'),total:fnum('pn_total')}; pot.entry=pot.rules.nassau.front+pot.rules.nassau.back+pot.rules.nassau.total;
      pot.payouts=[...pays.entries()].filter(([,x])=>x.amount>0).map(([pid,x])=>({id:uid(),pid,amount:Math.round(x.amount*100)/100,note:x.notes.join(' · ')})); toast('Match settled'); }});
}
/* ---------- skins ---------- */
/* skins rules. mode 'pot' (the group's game): one pot divided by the skins won; a tied hole is nobody's, a skin that fails
   validation is lost. mode 'hole': the pot split over 18 holes, a tied hole's money carries to the next. */
const skinsRulesOf=pot=>{ const sk=pot.rules.skins=pot.rules.skins||{net:true,grossBeatsNet:true,validate:'netpar',mode:'pot'}; if(sk.validate==='gross') sk.validate='par'; if(sk.validate==='net') sk.validate='netpar'; if(!sk.validate) sk.validate='none';
  if(sk.mode!=='hole') sk.mode='pot'; sk.carry=sk.mode==='hole'; return sk; };
const SKINS_DEFAULT=(g,pot)=>Object.assign({},skinsRulesOf(pot));
function skinsCalc(g,pot,rules){
  const ev=gameEvent(g); if(!ev) return null;
  const byG=new Map(potPlayers(g,pot).filter(p=>p.gpid).map(p=>[p.gpid,p]));
  const r=skinsResult(potPubBase(g,pot),scoresFor(ev),rules||skinsRulesOf(pot),[...byG.keys()]);
  r.wins.forEach(w=>{ const p=byG.get(w.pid); w.pid=p.id; w.name=gpName(p); }); r.per=Object.fromEntries(Object.entries(r.per).map(([k,v])=>[byG.get(k).id,v])); return r;
}
const skinsRuleText=r=>[r.mode==='hole'?'per hole, ties carry over':'pot ÷ skins won',r.net?(r.grossBeatsNet?'net, gross beats net':'net'):'gross',r.validate&&r.validate!=='none'?'validated by '+(SKIN_VALID_LABEL[r.validate]||r.validate).replace(' or better on the next hole','').toLowerCase()+' on the next hole':''].filter(Boolean).join(' · ');
/* what one skin is worth: pot ÷ skins won, or (per hole) the pot over 18 holes */
const skinValue=(rules,amt,r)=>rules.mode==='hole'?amt/18:(r&&r.total?amt/r.total:0);
function paySkins(g,pot){
  const ev=gameEvent(g); if(!ev){ toast('No scoring event'); return; }
  const rules=SKINS_DEFAULT(g,pot);
  const calc=()=>{ const r=skinsCalc(g,pot,rules), amt=fnum('skAmt'), el=$('skPrev'), per=rules.mode==='hole'; if(!el) return r;
    if(!r||!r.wins.length){ el.innerHTML=`<div class="mr"><span class="muted">${r&&r.incomplete===18?'No scores yet':'No skins won yet'+(per&&r&&r.carried?` · ${r.carried} carried`:'')}.</span></div>`; return r; }
    const val=skinValue(rules,amt,r);
    el.innerHTML=r.wins.map(w=>`<div class="mr num" style="grid-template-columns:60px minmax(0,1fr) 90px"><b>Hole ${w.hole}</b><div class="cell2"><span>${esc(w.name)} <span class="muted">${w.score}${rules.net&&w.net!==w.score?' (net '+w.net+')':''}${per&&w.count>1?' · '+w.count+' holes':''}</span></span>${w.status==='void'?`<small class="neg">Void — missed it on hole ${w.checkHole}${per?', carried':''}</small>`:w.status==='lead'?`<small class="muted">Leading — ${w.open} still to play the hole</small>`:w.status==='pending'?`<small class="muted">Waiting on hole ${w.checkHole} to validate</small>`:''}</div><b class="r ${w.status==='won'?'':'muted'}">${w.status==='won'?gMoney(val*w.count):'—'}</b></div>`).join('')+
      `<div class="mr num" style="grid-template-columns:minmax(0,1fr) 90px"><span class="muted">${per?`${r.total} of 18 holes won at ${gMoney(val)} a hole`:`${r.total} skin${r.total===1?'':'s'}${r.total?' at '+gMoney(val):''}`}${r.leading?` · ${r.leading} leading, not final`:''}${r.pending?` · ${r.pending} pending`:''}${r.incomplete?` · ${r.incomplete} hole${r.incomplete===1?'':'s'} without a card in`:''}${per&&r.carried?` · ${r.carried} carried, unpaid`:''}${r.lost?` · ${r.lost} void`:''}</span><b class="r">${gMoney(per?val*r.total:(r.total?amt:0))}</b></div>`; return r; };
  openDrawer({kicker:gameTitle(g)+' · '+pot.name,title:'Pay out skins',saveLabel:'Record skins',
    body:pair(field('Skins pot $','skAmt',potTotal(g,pot),{type:'number'}),`<div class="fld"><span class="lbl">Scoring</span>${seg('skNet',[['gross','Gross'],['net','Net'],['gbn','Net · gross beats net']],rules.net?(rules.grossBeatsNet?'gbn':'net'):'gross')}</div>`)+
      pair(field('Validation','skVal',rules.validate||'none',{type:'select',options:Object.entries(SKIN_VALID_LABEL)}),field('Format','skMode',rules.mode,{type:'select',options:[['pot','Skins pot — divided by the skins won'],['hole','Per hole — pot over 18 holes, ties carry over']]}))+
      `<div class="fld"><span class="lbl">Skins</span><div class="mini" id="skPrev"></div></div><p class="hint">Only players in this pot count, and a hole counts once all of them have scored it. Gross beats net: on a net tie, the one player who made that score without a stroke takes the skin. Validation: the winner must meet the standard on their next hole or the skin is void; a skin on the last hole stands.</p>`,
    wire:r=>{ wireSeg(r,'skNet',v=>{ rules.net=v!=='gross'; rules.grossBeatsNet=v==='gbn'; calc(); }); r.querySelector('#skVal').onchange=e=>{ rules.validate=e.target.value; calc(); }; r.querySelector('#skMode').onchange=e=>{ rules.mode=e.target.value; rules.carry=rules.mode==='hole'; calc(); }; r.querySelector('#skAmt').oninput=calc; calc(); },
    save:()=>{ const r=skinsCalc(g,pot,rules); pot.rules.skins=Object.assign({},rules); if(!r||!r.total){ toast(r&&r.pending?'Skins are still waiting on validation holes':'No skins to pay yet'); return false; } const amt=fnum('skAmt'), val=skinValue(rules,amt,r), paidAmt=rules.mode==='hole'?val*r.total:amt;
      const cents=Object.entries(r.per).map(([pid,n])=>({pid,n,c:Math.floor(paidAmt*100*n/r.total)})); let rem=Math.round(paidAmt*100)-cents.reduce((a,x)=>a+x.c,0); for(let i=0;rem>0;i++,rem--) cents[i%cents.length].c++;
      pot.payouts=cents.map(x=>({id:uid(),pid:x.pid,amount:x.c/100,note:`${x.n} ${rules.mode==='hole'?'hole':'skin'}${x.n===1?'':'s'} · ${skinsRuleText(rules)}`}));
      toast(`${r.total} ${rules.mode==='hole'?'holes':'skins'} paid at ${gMoney(val)}`); }});
}
/* the skins call-out: hole by hole from the cards, read out after the round — one hole per tap, validations shown as
   they fall; opening it marks the pot as called out so the game page shows the standings from then on */
function skinsCallout(g,pot){
  const ev=gameEvent(g); if(!ev){ toast('No scoring event'); return; }
  const rules=skinsRulesOf(pot), r=skinsCalc(g,pot,rules); if(!r){ toast('No scores yet'); return; }
  const pub=potPubBase(g,pot), sc=scoresFor(ev), byG=new Map(potPlayers(g,pot).filter(p=>p.gpid).map(p=>[p.gpid,p]));
  const order=(()=>{ const grp=pub.groups[0]; return grp?playOrder(grp.startHole):Array.from({length:18},(_,i)=>i+1); })();
  // every hole in play order: the winner, or why it carried / tied; validation holes point back at the skin they decide
  const winAt=Object.fromEntries(r.wins.map(w=>[w.hole,w]));
  const lowAt=h=>{ const rows=[]; for(const gr of pub.groups){ const c=pub.courses[gr.course]; if(!c) continue; for(const p of gr.players){ if(!byG.has(p.id)) continue; const s=+((sc[p.id]||{})[h]); if(!s) continue; const k=rules.net&&typeof p.ph==='number'?strokesAt(pub,c,p.set,h,p.ph):0; rows.push({name:byG.get(p.id)?gpName(byG.get(p.id)):p.name,s,net:s-k}); } }
    if(!rows.length) return null; const key=x=>rules.net?x.net:x.s, low=Math.min(...rows.map(key)); return {low,who:rows.filter(x=>key(x)===low),n:rows.length}; };
  const total=potTotal(g,pot), per=rules.mode==='hole', val=skinValue(rules,total,r), validating=rules.validate&&rules.validate!=='none', vtxt=(SKIN_VALID_LABEL[rules.validate]||'').replace(' or better on the next hole','').toLowerCase();
  const idx=h=>order.indexOf(h);
  // the line for each hole; a skin reads "needs net par or better on hole N" until the verdict has flashed — the verdict
  // comes the moment that hole is called, before its result (the owner: never spoil it, never skip ahead). The value of
  // a skin is only known at the end (pot ÷ skins won), so the list never shows it before then.
  const revealed=new Set();   // skins whose verdict has been flashed on screen
  let i=0, flash=null;        // flash: the verdict interstitial, shown as the deciding hole is called
  const decidedBy=h=>validating&&h!=null?r.wins.find(x=>x.checkHole===h&&x.status!=='pending'&&!revealed.has(x.hole)):null;
  const madeOn=w=>{ const gp=g.players.find(x=>x.id===w.pid); for(const gr of pub.groups){ const c=pub.courses[gr.course]; if(!c) continue; for(const p of gr.players){ if(!gp||p.id!==gp.gpid) continue; const s=+((sc[p.id]||{})[w.checkHole]); if(!s) return ''; const k=rules.net&&typeof p.ph==='number'?strokesAt(pub,c,p.set,w.checkHole,p.ph):0; return `made ${s}${k?' (net '+(s-k)+')':''} on hole ${w.checkHole}`; } } return ''; };
  const lineFor=(h,upto)=>{ const w=winAt[h], L=lowAt(h); if(!L) return {h,txt:'No scores on this hole yet',cls:'muted'};
    if(w){ const name=`${w.name} · ${w.score}${rules.net&&w.net!==w.score?' (net '+w.net+')':''}`, fin=i>=order.length, worth=per?`${w.count>1?w.count+' holes':'1 hole'} · ${gMoney(val*w.count)}`:fin?`skin · ${gMoney(val)}`:'skin';
      if(validating&&w.checkHole!=null&&!revealed.has(w.hole)) return {h,txt:name,sub:`skin — needs ${vtxt} or better on hole ${w.checkHole} to hold`,cls:'pending'};
      if(w.status==='lead') return {h,txt:name,sub:`leading — ${w.open} still to play the hole`,cls:'pending'};
      if(w.status==='won') return {h,txt:name,sub:worth+(validating&&w.checkHole!=null?` · held — ${vtxt} on hole ${w.checkHole}`:''),cls:'won'};
      if(w.status==='void') return {h,txt:name,sub:`lost — missed ${vtxt} on hole ${w.checkHole}${per?', carried on':', no skin'}`,cls:'void'};
      return {h,txt:name,sub:`waiting on hole ${w.checkHole}`,cls:'pending'}; }
    return {h,txt:L.who.length>1?`${L.who.map(x=>x.name.split(' ')[0]).join(', ')} tied at ${L.low}`:`${L.who[0].name} low, but not outright`,sub:per?'carries over':'no skin',cls:'muted'}; };
  const ov=document.createElement('div'); ov.className='rf-show'; document.body.appendChild(ov);
  try{ const fs=ov.requestFullscreen&&ov.requestFullscreen(); if(fs&&fs.catch) fs.catch(()=>{}); }catch(_){}
  const close=()=>{ if(i>=order.length&&!pot.calledOut){ pot.calledOut=true; persist(); } if(document.fullscreenElement) document.exitFullscreen().catch(()=>{}); ov.remove(); document.removeEventListener('keydown',key); render(); };
  const paint=()=>{ const shown=order.slice(0,i).map(h=>lineFor(h,i)); const done=i>=order.length&&!flash;
    ov.innerHTML=`<div class="rf-top"><img src="${typeof crestSrc==='function'?crestSrc():'flagstick-crest-light.svg'}" alt=""><div><div class="rf-k">${esc(orgName())} · ${esc(gameTitle(g))}</div><div class="rf-h">${esc(pot.name)} — from the cards</div></div><button class="rf-x" id="skClose" aria-label="Close">✕</button></div>
      ${flash?`<div class="rf-stage sk-flash ${flash.ok?'ok':'bad'}"><div class="sk-flash-h">Hole ${flash.w.hole} · ${esc(flash.w.name)}</div><div class="sk-flash-big">${flash.ok?'Validated':esc(g.failWord||'Didn’t validate')}</div><div class="sk-flash-s">${esc(madeOn(flash.w)||'')}${flash.ok?` — ${esc(vtxt)} or better, the skin stands`:` — needed ${esc(vtxt)}${per?', carried on':', no skin'}`}</div><div class="rf-hint">tap Show hole ${flash.w.checkHole} below — or the space bar</div></div>`
      :`<div class="rf-stage" style="justify-content:flex-start;padding-top:26px"><div class="rf-lbl">${done?'All 18 holes':'Hole by hole · '+skinsRuleText(rules)}</div>
        <div class="sk-list">${shown.map(l=>`<div class="sk-line ${l.cls}"><b>${l.h}</b><div><span>${esc(l.txt)}</span>${l.sub?`<small>${esc(l.sub)}</small>`:''}</div></div>`).join('')}</div>
        ${done?`<div class="rf-sum" style="margin-top:14px"><span>${per?`${r.total} of 18 holes won`:`${r.total} skin${r.total===1?'':'s'}`} · ${gMoney(total)} pot</span><b>${r.total?gMoney(val)+(per?' a hole':' a skin'):'No skins today'}</b><small>${Object.entries(r.per).map(([pid,n])=>{ const p=g.players.find(x=>x.id===pid); return `${p?gpName(p):'—'} ${n}`; }).join(' · ')}${r.pending?' · '+r.pending+' still pending':''}</small></div>`:''}</div>`}
      <div class="rf-facts sk-bar"><span><b>${byG.size}</b> in the skins</span><span><b>${gMoney(total)}</b> pot</span>${done?`<button class="rf-go" id="skFin" style="margin-left:auto">Done</button>`:`<button class="rf-go" id="skNext" style="margin-left:auto">${flash?'Show hole '+order[i]:i?'Next hole':'Start at hole '+order[0]}</button>`}</div>`;
    ov.querySelector('#skClose').onclick=close; const nx=ov.querySelector('#skNext'); if(nx) nx.onclick=next; const fin=ov.querySelector('#skFin'); if(fin) fin.onclick=close; };
  const next=()=>{ const scroll=()=>{ const el=ov.querySelector('.sk-list'); if(el) el.scrollTop=el.scrollHeight; };
    if(flash){ revealed.add(flash.w.hole); flash=null; if(!decidedBy(order[i])) i++; paint(); scroll(); return; }   // on to the hole itself (or the next verdict it decides)
    const w=decidedBy(order[i]); if(w){ flash={w,ok:w.status==='won'}; paint(); return; }   // the hole about to be called decides a skin: the verdict first
    i++; paint(); scroll(); };
  const key=e=>{ if(e.key==='Escape') close(); if(e.code==='Space'){ e.preventDefault(); const b=ov.querySelector('#skNext')||ov.querySelector('#skFin'); if(b) b.click(); } };
  document.addEventListener('keydown',key); paint();
}
/* ---------- dots / doodah ---------- */
const DOTS_DEFAULT={birdie:1,eagle:3,net:false,kinds:['Sandy','Greenie','Chip-in','Polie']};
const dotsRules=pot=>{ pot.rules.dots=Object.assign({},DOTS_DEFAULT,pot.rules.dots||{}); return pot.rules.dots; };
const dotsRuleText=pot=>{ const r=dotsRules(pot); return `birdie ${r.birdie} · eagle ${r.eagle}${r.net?' (net)':''} · ${r.kinds.join(', ').toLowerCase()}`; };
/* birdies and eagles per player from the scores (gross, or net with each player's strokes) */
function dotsAuto(g,pot,rules){
  const ev=gameEvent(g), out={}; if(!ev) return out; const pub=potPubBase(g,pot), sc=scoresFor(ev), byG=new Map(potPlayers(g,pot).filter(p=>p.gpid).map(p=>[p.gpid,p]));
  for(const gr of pub.groups){ const c=pub.courses[gr.course]; if(!c) continue; for(const p of gr.players){ const gp=byG.get(p.id); if(!gp) continue; const par=c.par[p.set||'M']||c.par.M, hc=c.hcp[p.set||'M']||c.hcp.M; let b=0,e=0;
    for(let h=1;h<=18;h++){ const s=+((sc[p.id]||{})[h]); if(!s) continue; const k=rules.net&&typeof p.ph==='number'?strokesAt(pub,c,p.set,h,p.ph):0; const d=s-k-par[h-1]; if(d===-1) b++; else if(d<=-2) e++; }
    out[gp.id]={birdies:b,eagles:e}; } }
  return out;
}
function payDots(g,pot){
  const rules=dotsRules(pot), inP=potPlayers(g,pot), tally=pot.tally=pot.tally||{};
  const auto=dotsAuto(g,pot,rules);
  const totals=()=>inP.map(p=>{ const a=auto[p.id]||{birdies:0,eagles:0}, t=tally[p.id]||{}; const manual=sum(rules.kinds,k=>t[k]); return {p,a,manual,dots:a.birdies*rules.birdie+a.eagles*rules.eagle+manual}; });
  const prev=()=>{ const T=totals(), all=sum(T,x=>x.dots), amt=fnum('dtAmt'), val=all?amt/all:0; const el=$('dtTot'); if(el) el.innerHTML=`${all} dot${all===1?'':'s'}${all?' at '+gMoney(val):''} · ${gMoney(amt)}`; T.forEach(x=>{ const c=$('dtT_'+x.p.id); if(c) c.textContent=x.dots+(x.dots?' → '+gMoney(val*x.dots):''); }); return {T,all,amt}; };
  openDrawer({kicker:gameTitle(g)+' · '+pot.name,title:'Dots: tally & pay',saveLabel:'Record dots',wide:true,
    body:pair(field('Dots pot $','dtAmt',potTotal(g,pot),{type:'number'}),`<div class="fld"><span class="lbl">Birdies & eagles</span>${seg('dtNet',[['gross','Gross'],['net','Net']],rules.net?'net':'gross')}</div>`)+
      `<div class="fld"><div style="display:grid;grid-template-columns:minmax(0,1fr) ${rules.kinds.map(()=>'64px').join(' ')} 110px;gap:6px;align-items:center;font-size:13px"><span class="lbl">Player · birdies ${rules.birdie} · eagles ${rules.eagle}</span>${rules.kinds.map(k=>`<span class="lbl r">${esc(k)}</span>`).join('')}<span class="lbl r">Dots</span>
        ${inP.map(p=>{ const a=auto[p.id]||{birdies:0,eagles:0}, t=tally[p.id]||{}; return `<span class="trunc">${esc(gpName(p))} <small class="muted">${a.birdies}b ${a.eagles}e</small></span>${rules.kinds.map(k=>`<input class="inp r" style="height:32px" inputmode="numeric" data-dt="${p.id}|${k}" value="${t[k]||''}" aria-label="${esc(gpName(p))} ${esc(k)}">`).join('')}<b class="r num" id="dtT_${p.id}"></b>`; }).join('')}</div></div>
      <p class="hint" id="dtTot"></p><p class="hint">Birdies and eagles are counted from the scores; type the sandies, greenies, chip-ins and polies as the group calls them.</p>`,
    wire:r=>{ wireSeg(r,'dtNet',v=>{ rules.net=v==='net'; Object.assign(auto,dotsAuto(g,pot,rules)); prev(); }); r.querySelectorAll('[data-dt]').forEach(i=>i.oninput=()=>{ const [pid,k]=i.dataset.dt.split('|'); (tally[pid]=tally[pid]||{})[k]=+i.value||0; prev(); }); r.querySelector('#dtAmt').oninput=prev; prev(); },
    save:()=>{ const {T,all,amt}=prev(); pot.rules.dots=Object.assign({},rules); if(!all){ toast('No dots yet'); return false; }
      const cents=T.filter(x=>x.dots).map(x=>({pid:x.p.id,n:x.dots,c:Math.floor(amt*100*x.dots/all)})); let rem=Math.round(amt*100)-cents.reduce((a,x)=>a+x.c,0); for(let i=0;rem>0;i++,rem--) cents[i%cents.length].c++;
      pot.payouts=cents.map(x=>({id:uid(),pid:x.pid,amount:x.c/100,note:`${x.n} dot${x.n===1?'':'s'}`})); toast(`${all} dots paid at ${gMoney(amt/all)}`); }});
}
function payManual(g,pot,x){
  openDrawer({kicker:gameTitle(g)+' · '+pot.name,title:x?'Payout':'Add winner',
    body:field('To','pmP',x?x.pid:'',{type:'select',options:[['','— Player —']].concat(g.players.map(p=>[p.id,gpName(p)]))})+pair(field('Amount $','pmA',x?x.amount:(pot.entry?potTotal(g,pot):''),{type:'number'}),field('For','pmN',x?x.note:(pot.name||''),{ph:'e.g. closest to the pin, hole 7'}))+
      (pot.payouts.length&&!x?`<div class="fld"><span class="lbl">Already recorded</span><div class="mini">${pot.payouts.map(y=>{ const p=g.players.find(z=>z.id===y.pid); return `<div class="mr num" style="grid-template-columns:minmax(0,1fr) 90px auto"><span>${esc(p?gpName(p):'—')} <span class="muted">${esc(y.note||'')}</span></span><b class="r">${gMoney(y.amount)}</b><button class="ib" type="button" data-pmdel="${y.id}" aria-label="Remove">${I.x}</button></div>`; }).join('')}</div></div>`:''),
    wire:r=>{ r.querySelectorAll('[data-pmdel]').forEach(b=>b.onclick=()=>{ pot.payouts=pot.payouts.filter(y=>y.id!==b.dataset.pmdel); persist(); closeDrawer(); render(); }); },
    save:()=>{ const pid=fv('pmP'), amt=fnum('pmA'); if(!pid||!amt){ toast('Pick a player and an amount'); return false; }
      if(x) Object.assign(x,{pid,amount:amt,note:fv('pmN')}); else pot.payouts.push({id:uid(),pid,amount:amt,note:fv('pmN')}); },
    del:x?()=>{ pot.payouts=pot.payouts.filter(y=>y!==x); }:null,delLabel:'Remove payout'});
}

/* ---------- live scoring through the Golf module ---------- */
/* the event's own format: a one-ball competition (scramble…) sets it; otherwise everyone plays their own ball */
function gameEventEngine(g){
  const ob=g.pots.find(potOneBall); if(ob) return Object.assign(potEngine(ob),{_pot:ob});
  return Object.assign(engineFrom(catalogById('stroke'),1,1),{_pot:null});
}
/* every game has live scoring: its event exists from the moment the game does, open, and follows the players */
/* the game's default course and tee onto the event: every group's course, every player's tee (per-row edits come after) */
function applyGameDefaults(g,ev,what){ what=what||{}; ev.defaultCourse=g.course||ev.defaultCourse||homeCourseId(); ev.defaultTee=g.tee||ev.defaultTee||'White';
  if(what.course) ev.groups.forEach(gr=>{ gr.course=ev.defaultCourse; });
  if(what.tee) ev.groups.forEach(gr=>gr.players.forEach(p=>{ p.tee=ev.defaultTee; })); }
function ensureGameEvent(g){
  const G=golfData(); let ev=gameEvent(g);
  if(!ev){ let slug=slugify(orgShort()+'-'+(g.date||'game')), n=2; while(G.events.some(e=>e.slug===slug)) slug=slugify(orgShort()+'-'+(g.date||'game'))+'-'+(n++);
    ev={id:uid(),status:'live',name:gameTitle(g)+(g.date?' · '+shortDate(g.date):''),date:g.date,defaultTee:'White',defaultCourse:g.course||homeCourseId(),slug,tournamentId:'',front:'scramble',back:'shamble',scoring:'net',allow:{},groups:[],pool:[],flights:{count:0,names:[]},createdAt:new Date().toISOString(),gameId:g.id};
    G.events.push(ev); g.golfEventId=ev.id; }
  syncGameEvent(g,ev); return ev;
}
function openScoring(g){ const ev=ensureGameEvent(g); ev.status='live'; wrapReset(g,ev); golfSave(ev); render(); toast('Scoring is open — share the link'); }
/* ---------- the wrap-up from the course ----------
   The scoring page's Finish tab lets anyone with a group ID close scoring, call out the skins, draw the partners and
   record the computed payouts (wrap-setup.sql: golf_events.wrap, compare-and-swap on wrap.v). The hub reads the wrap
   with the event (golf_event) whenever a game page renders and takes anything new into the game — once, by wrap.v —
   then persists and republishes, so the hub, the ledger and every phone end up with the same teams and payouts. */
const WRAP_AT={};
/* the groups' own side games (golf_side, side-setup.sql): read-only here — the cart runs its wolf, banker or round robin on the phones */
const SIDE={}, SIDE_AT={}; let SIDE_BUSY=false;
/* Side games count on the Ledger (the owner, Dec 19, 2026: "Any small group game should also count against the ledger… a side game inside a
   group, that should count for plus and minus money"). The carts keep their wolf, banker or robin in golf_side, outside the document, and the
   money is worked out from the cards — so the hub keeps a SNAPSHOT of it on the game: g.side = {[group id]: {game, v, played, net:{[game
   player id]: $}}}. sideSync reads the rows (one query for every event asked for; an admin link through hub_key_side), reads the cards
   FRESH for any event that has a side game, and writes the snapshot only when it differs — so the figure follows the round hole by hole, a
   side game the cart ends ("End it" deletes the row) leaves the Ledger, and a failed read changes nothing. The game page keeps its own game
   current; the Ledger and the dashboard bring the season's games up to date (lazy: a game older than two days whose rows have not changed
   is not read again — open the game to pick up a card corrected later). */
async function sideFetch(ids){ const out=[];
  for(let i=0;i<ids.length;i+=60){ const part=ids.slice(i,i+60);
    const r=KEYMODE?await keyRPC('hub_key_side',{p_events:part}):await selectAll(tq(sb.from('golf_side').select('event_id,group_id,data,v')).in('event_id',part));
    if(!r||r.error) return null; out.push(...(r.data||[])); }
  return out.filter(x=>x&&x.data&&x.data.game); }
function sideSnap(g,ev,rows){ const pub=publicEvent(ev), scores=golfScores[ev.id]||{}, byG=new Map(g.players.filter(p=>p.gpid).map(p=>[p.gpid,p])), out={};
  for(const r of rows){ const grp=pub.groups.find(x=>x.id===r.group_id); if(!grp) continue; let L; try{ L=sideLedger(pub,grp,scores,r.data); }catch(_){ continue; }
    const net={}; L.rows.forEach(x=>{ const p=byG.get(x.id); if(p&&Math.abs(x.net)>0.004) net[p.id]=Math.round(x.net*100)/100; });
    out[r.group_id]={game:r.data.game,v:+r.v||0,played:L.played,net}; }
  return out; }
function absorbSide(g,ev,rows){ const next=sideSnap(g,ev,rows); if(stable(next)===stable(g.side||{})) return false; if(Object.keys(next).length) g.side=next; else delete g.side; return true; }
async function sideSync(games,opt){ opt=opt||{}; if(!CLOUD||!sessionOK||SIDE_BUSY) return false; const list=games.map(g=>({g,ev:gameEvent(g)})).filter(x=>x.ev); if(!list.length) return false;
  SIDE_BUSY=true; let changed=false, seen=false;
  try{ const rows=await sideFetch(list.map(x=>x.ev.id)); if(!rows) return false; const cut=new Date(Date.now()-2*864e5).toISOString().slice(0,10);
    for(const {g,ev} of list){ const mine=rows.filter(r=>r.event_id===ev.id).map(r=>({group_id:r.group_id,data:r.data,v:r.v})), sig=JSON.stringify(mine);
      if(sig!==((SIDE[ev.id]||{}).sig)){ SIDE[ev.id]={sig,rows:mine}; seen=true; }
      if(!mine.length){ if(g.side){ delete g.side; changed=true; } continue; }
      const same=g.side&&Object.keys(g.side).length===mine.length&&mine.every(r=>g.side[r.group_id]&&g.side[r.group_id].v===(+r.v||0));
      if(opt.lazy&&same&&g.date&&g.date<cut) continue;
      try{ await fetchScores(ev); }catch(_){ } if(!golfScores[ev.id]) continue;   // never a snapshot from cards that were not read
      if(!(db.games||[]).includes(g)||gameEvent(g)!==ev) continue;                        // deleted while we were reading
      if(absorbSide(g,ev,mine)) changed=true; } }
  catch(_){ } finally{ SIDE_BUSY=false; }
  if(changed) persist(); if((changed||seen)&&!drawerOpen()&&!(typeof document!=='undefined'&&document.body.classList.contains('dragging'))) render(); return changed; }
/* the game on screen, every 10 s at most */
function sideLoad(ev){ if(!CLOUD||!sessionOK||!ev||SIDE_BUSY) return; const now=Date.now(); if(SIDE_AT[ev.id]&&now-SIDE_AT[ev.id]<10000) return; SIDE_AT[ev.id]=now;
  const g=(db.games||[]).find(x=>x.golfEventId===ev.id); if(g) sideSync([g]); }
/* the season's games, once a minute at most — from the Ledger and the group's dashboard */
function sideSyncSeason(){ if(!CLOUD||!sessionOK||SIDE_BUSY) return; const now=Date.now(); if(SIDE_AT['*']&&now-SIDE_AT['*']<60000) return; SIDE_AT['*']=now;
  const today=new Date(Date.now()+864e5).toISOString().slice(0,10); sideSync(seasonGames().filter(g=>g.golfEventId&&(!g.date||g.date<=today)),{lazy:true}); }
function sideGamesCard(ev){ if(!ev) return ''; sideLoad(ev); const rows=(SIDE[ev.id]||{}).rows||[]; if(!rows.length) return '';
  const pub=publicEvent(ev), scores=golfScores[ev.id]||{};
  return `<div class="card pad" style="display:flex;flex-direction:column;gap:12px"><h2 class="h2">Side games in the carts</h2>
    ${rows.map(r=>{ const grp=pub.groups.find(x=>x.id===r.group_id), eg=(ev.groups||[]).find(x=>x.id===r.group_id)||{}; if(!grp) return ''; const sd=r.data, L=sideLedger(pub,grp,scores,sd), st=sd.stakes||{};
      const line=sd.game==='banker'?`the banker names the range on every tee inside $${+st.min||0}–$${+st.max||0}, the bank ${sd.bank==='order'?'rotates with the tee order':'to the hole’s winner'}`
        :sd.game==='flip'?`heads v tails for $${+st.hole||0} a player on the larger side, all the same coin and the low ball takes $${+st.hole||0} from each`
        :sd.game==='robin'?`${sd.pay==='match'?`each ${+sd.seg||6}-hole robin a match for $${+st.hole||0}`:`$${+st.hole||0} a hole`} on the best ball${sd.points==='both'?' and the low total':''}, partners drawn and switched every ${+sd.seg||6} holes`
        :sd.game==='hawk'?`$${+st.hole||0} a man — the hawk picks before the tee shots, a partner or alone against both pairs, both bets doubled by beating both`
        :(()=>{ const a=wolfAmounts(1,grp.players.length-1,st), b=wolfAmounts(2,grp.players.length-2,st); return `${grp.players.length%2===0?`$${a.large} a player`:`$${a.large} a player on the big side${grp.players.length>=4?`, $${b.small} each as a pair`:''}`}, the lone wolf for $${a.pot}${sd.game==='hammer'?', the hammer doubles the hole':''}`; })();
      return `<div class="mini"><div class="mr" style="grid-template-columns:minmax(0,1fr)"><div class="cell2"><b>Group ${esc(eg.code||grp.label||'')} · ${esc(sideGame(sd.game).name)}</b><small>${sd.scoring==='gross'?'gross':'net'} · ${line}${sd.birdies&&sd.birdies!=='off'?' · '+sd.birdies+' birdies double, eagles triple':''} · ${L.played} of 18 holes settled</small></div></div>
        ${L.rows.map(x=>`<div class="mr num" style="grid-template-columns:minmax(0,1fr) 90px"><span>${esc(x.name)}</span><b class="r ${netCls(x.net)}">${gSigned(x.net)}</b></div>`).join('')}</div>`; }).join('')}
    <p class="hint" style="margin:0">The players set this up on the scoring page themselves and keep their own picks; the money here is what their cards say, and it counts on the Ledger.</p></div>`; }
function wrapSync(g,ev){ if(!CLOUD||!sessionOK||!ev) return; const now=Date.now(); if(WRAP_AT[ev.id]&&now-WRAP_AT[ev.id]<8000) return; WRAP_AT[ev.id]=now;
  sb.rpc('golf_event',Object.assign({p_slug:ev.slug.toLowerCase()},typeof TENANT!=='undefined'&&TENANT?{p_tenant:TENANT}:{})).then(r=>{ const w=r&&r.data&&r.data.wrap; if(r.error||!w||!w.v||(g.wrapV||0)>=w.v) return;
    absorbWrap(g,ev,w); persist(); if(!drawerOpen()&&view.gameId===g.id) render(); },()=>{}); }
function absorbWrap(g,ev,w){
  if(w.closedAt&&ev.status==='live') ev.status='final';
  const byG=new Map(g.players.filter(p=>p.gpid).map(p=>[p.gpid,p]));
  for(const [cid,d] of Object.entries(w.draws||{})){ const pot=g.pots.find(p=>p.id===cid); if(!pot||(pot.draw&&pot.draw.at===d.at)) continue;
    pot.teams=Object.assign({},d.teams||{}); pot.sitOut=(d.sitOut||[]).slice(); const log=(pot.draw&&pot.draw.log)||[]; if(pot.draw) log.push({at:d.at,reason:'Re-drawn from the course by Group '+(d.by||'?')});
    pot.draw={at:d.at,method:d.method||'random',size:+d.size||2,by:d.by||'',log}; }
  for(const cid of Object.keys(w.callouts||{})){ const pot=g.pots.find(p=>p.id===cid); if(pot) pot.calledOut=true; }
  if(w.payouts) for(const [cid,x] of Object.entries(w.payouts.comps||{})){ const pot=g.pots.find(p=>p.id===cid); if(!pot) continue;
    pot.payouts=(x.rows||[]).map(r=>{ const p=byG.get(r.pid); return p?{id:uid(),pid:p.id,amount:Math.round((+r.amount||0)*100)/100,note:r.note||''}:null; }).filter(Boolean); }
  g.wrapV=w.v; g.wrap={closedAt:w.closedAt||null,closedBy:w.closedBy||'',paidAt:(w.payouts&&w.payouts.at)||null,paidBy:(w.payouts&&w.payouts.by)||''};
}
function wrapReset(g,ev){ delete g.wrapV; delete g.wrap; delete WRAP_AT[ev.id]; if(!CLOUD||!sessionOK) return;
  const q=KEYMODE?keyRPC('hub_key_wrap',{p_event:ev.id,p_wrap:null}):sb.from('golf_events').update({wrap:null}).eq('id',ev.id); q.then(()=>{},()=>{}); }
/* every game player has a player in the event; newcomers fill groups of four; the event's format follows the game */
function syncGameEvent(g,ev){
  const have=new Set(evPlayers(ev).map(x=>x.p.id));
  for(const p of g.players){ if(p.gpid&&have.has(p.gpid)) continue;
    const gp={id:uid(),memberId:p.memberId||'',name:gpName(p),tee:g.tee||ev.defaultTee||'White',set:'M',index:'',flight:'',team:''}; p.gpid=gp.id;
    const cap=isCartGame(g)&&g.players.length<=5?5:4;   // a cart game of five is one cart: the side games take 3–5
    let grp=ev.groups.find(x=>x.players.length<cap);
    if(!grp){ grp={id:uid(),code:newCode(ev),label:'Group '+(ev.groups.length+1),course:g.course||ev.defaultCourse||homeCourseId(),startHole:1,teeTime:g.time||'',players:[]}; ev.groups.push(grp); }
    grp.players.push(gp); }
  const ids=new Set(g.players.map(p=>p.gpid));   // anyone no longer in the game leaves the event, scores and all
  evPlayers(ev).filter(x=>!ids.has(x.p.id)).forEach(x=>removeEventPlayer(ev,x.p.id));
  ev.defaultCourse=g.course||ev.defaultCourse||homeCourseId(); ev.defaultTee=g.tee||ev.defaultTee||'White';
  const E=gameEventEngine(g); EV_GAME_KEYS.forEach(k=>{ ev[k]=E[k]; });
  ev.allow=(g.hcp||'full')==='usga'?{}:{'*':dayAllow(g)};   // a group's game plays the day's allowance (100% unless the designer says otherwise) across the board, or the USGA table
  ev.scoring=g.pots.some(p=>p.kind==='format'&&(p.rules.scoring||'gross')==='net')||g.pots.some(p=>p.kind==='skins'&&skinsRulesOf(p).net)?'net':'gross';
  const teams=E._pot&&E._pot.teams||null; evPlayers(ev).forEach(({p})=>{ p.team=teams?(teams[p.id]||''):''; });
  ev.name=gameTitle(g)+(g.date?' · '+shortDate(g.date):''); ev.date=g.date||ev.date;
}

/* ---------- the game sheet: a branded PDF for the first tee ---------- */
/* a page of the game sheet as a PNG (page 1 the game & rules, page 2 the groups) — for BAND, a text, the pro shop screen */
function loadPdfJs(){ if(window.pdfjsLib) return Promise.resolve();
  return new Promise((res,rej)=>{ const sc=document.createElement('script'); sc.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'; sc.onload=()=>{ try{ window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; }catch(_){} res(); }; sc.onerror=()=>rej(new Error('Couldn’t load the image maker — check the connection')); document.head.appendChild(sc); }); }
async function sheetImage(g,pageNo,opt){ opt=opt||{};
  const doc=await gameSheetPDF(g,{returnDoc:true}); if(!doc) return;
  try{ await loadPdfJs(); }catch(e){ toast(e.message); return; }
  const data=doc.output('arraybuffer'); const pdf=await window.pdfjsLib.getDocument({data}).promise; const n=Math.min(pageNo,pdf.numPages);
  const pg=await pdf.getPage(n), vp=pg.getViewport({scale:opt.scale||3}); const cv=document.createElement('canvas'); cv.width=Math.round(vp.width); cv.height=Math.round(vp.height);
  await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;
  const cv2=cropBlank(cv);   // the image is read on a phone in BAND: the page's empty foot goes, so what is there fills the screen
  if(opt.returnCanvas) return cv2;
  await deliverImage(cv2,`${slugify(gameTitle(g))}-${g.date||'game'}-${n===1?'rules':'groups'}.png`,`${gameTitle(g)} — ${n===1?'the game & rules':'groups & tee times'}`);
}
/* every page of a jsPDF document as a canvas, each cut down to its content — the tournament's rules sheet and pairings sheet go to BAND this way too */
async function docCanvases(doc,opt){ opt=opt||{}; await loadPdfJs();
  const pdf=await window.pdfjsLib.getDocument({data:doc.output('arraybuffer')}).promise, out=[];
  for(let n=1;n<=pdf.numPages;n++){ const pg=await pdf.getPage(n), vp=pg.getViewport({scale:opt.scale||3}), cv=document.createElement('canvas'); cv.width=Math.round(vp.width); cv.height=Math.round(vp.height);
    await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise; out.push(cropBlank(cv)); }
  return out; }
/* cut a rendered page down to its content: the last row that is not the page's ivory, plus a margin (the footer line stays with it) */
function cropBlank(cv){ try{ const ctx=cv.getContext('2d'), w=cv.width, h=cv.height, d=ctx.getImageData(0,0,w,h).data, bg=[d[0],d[1],d[2]]; let last=h-1;
    const rowBlank=y=>{ const o=y*w*4; for(let x=0;x<w;x+=2){ const i=o+x*4; if(Math.abs(d[i]-bg[0])+Math.abs(d[i+1]-bg[1])+Math.abs(d[i+2]-bg[2])>24) return false; } return true; };
    while(last>0&&rowBlank(last)) last--; const keep=Math.min(h,last+Math.round(h*0.04)); if(keep>=h-4||keep<h*0.3) return cv;
    const out=document.createElement('canvas'); out.width=w; out.height=keep; out.getContext('2d').drawImage(cv,0,0,w,keep,0,0,w,keep); return out; }catch(_){ return cv; } }
/* get a rendered image onto the device. Phones don't honour a download link from a script (and a home-screen app never
   does), so: the share sheet when the browser offers one (Save Image / BAND / Messages), otherwise an on-screen copy
   you can press-and-hold to save, with a Share button for a fresh tap; desktops simply download. */
/* several pages at once (list = [{cv,name}]): a desktop downloads each file; a phone gets them all in one share sheet, or one after another in the viewer */
async function deliverImages(list,title){ list=(list||[]).filter(x=>x&&x.cv); if(!list.length){ toast('Could not make the image'); return; }
  if(list.length===1) return deliverImage(list[0].cv,list[0].name,title);
  const touch=matchMedia('(pointer:coarse)').matches||/iPhone|iPad|Android/i.test(navigator.userAgent);
  const blobs=await Promise.all(list.map(x=>new Promise(r=>x.cv.toBlob(r,'image/png')))); if(blobs.some(b=>!b)){ toast('Could not make the images'); return; }
  if(!touch){ blobs.forEach((b,i)=>setTimeout(()=>{ const url=URL.createObjectURL(b), a=document.createElement('a'); a.href=url; a.download=list[i].name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),4000); },i*350)); toast(list.length+' images downloaded'); return; }
  const files=blobs.map((b,i)=>new File([b],list[i].name,{type:'image/png'}));
  if(navigator.canShare&&navigator.share&&navigator.canShare({files})){ try{ await navigator.share({files,title}); return; }catch(e){ if(e&&e.name==='AbortError') return; } }
  for(let i=0;i<list.length;i++) await deliverImage(list[i].cv,list[i].name,`${title} — page ${i+1} of ${list.length}`); }
async function deliverImage(cv,name,title){
  const blob=await new Promise(r=>cv.toBlob(r,'image/png')); if(!blob){ toast('Could not make the image'); return; }
  const file=new File([blob],name,{type:'image/png'}), touch=matchMedia('(pointer:coarse)').matches||/iPhone|iPad|Android/i.test(navigator.userAgent);
  const canShare=!!(navigator.canShare&&navigator.canShare({files:[file]})&&navigator.share);
  const share=async()=>{ try{ await navigator.share({files:[file],title}); return true; }catch(e){ return e&&e.name==='AbortError'?'cancel':false; } };
  if(!touch){ const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),4000); toast('Image downloaded'); return; }
  if(canShare){ const r=await share(); if(r===true||r==='cancel') return; }   // a first try straight from the tap; if the browser wants a fresh tap, the viewer below has one
  const url=URL.createObjectURL(blob), ov=document.createElement('div'); ov.className='rf-show imgv'; document.body.appendChild(ov);
  ov.innerHTML=`<div class="rf-top"><img src="${typeof crestSrc==='function'?crestSrc():'flagstick-crest-light.svg'}" alt=""><div><div class="rf-k">${esc(orgName())}</div><div class="rf-h">${esc(title)}</div></div><button class="rf-x" id="ivClose" aria-label="Close">✕</button></div>
    <div class="imgv-body"><img src="${url}" alt="${esc(title)}"></div>
    <div class="imgv-bar">${canShare?'<button class="rf-go" id="ivShare">Share / Save image</button>':''}<span>${canShare?'or ':''}press and hold the image to save it</span></div>`;
  const close=()=>{ ov.remove(); URL.revokeObjectURL(url); }; ov.querySelector('#ivClose').onclick=close;
  const sb=ov.querySelector('#ivShare'); if(sb) sb.onclick=async()=>{ const r=await share(); if(r===true) close(); else if(r===false) toast('Press and hold the image to save it'); };
}
/* every card and everything needed to check them: the published event (courses, groups, handicaps), each hole score,
   each competition's rules, teams and payouts, and what the hub computed from it (standings, skins). One JSON file. */
function exportGameCards(g){
  const ev=gameEvent(g); if(!ev){ toast('No scoring event'); return; }
  const pub=publicEvent(ev), sc=scoresFor(ev), evp=evPlayers(ev);
  const cards=evp.map(({p,grp})=>{ const h=playerHcp(ev,grp,p), gp=g.players.find(x=>x.gpid===p.id)||{}, holes={}; let gross=0,n=0; for(let k=1;k<=18;k++){ const v=+((sc[p.id]||{})[k]); if(v){ holes[k]=v; gross+=v; n++; } }
    return {playerId:p.id,name:gpName(gp.id?gp:{name:p.name}),group:grp.label||grp.code,groupCode:grp.code,course:grp.course,tee:p.tee||ev.defaultTee,index:h.idx!=null?h.idx:null,courseHcp:h.ch,playingHcp:h.ph,holes,gross,holesPlayed:n}; });
  const comps=g.pots.map(pot=>{ const o={id:pot.id,name:pot.name,kind:pot.kind,entry:pot.entry,rules:pot.rules,players:potPlayers(g,pot).map(p=>p.gpid),teams:pot.teams||null,sitOut:pot.sitOut||[],payouts:pot.payouts||[]};
    try{ if(pot.kind==='skins'){ const r=skinsCalc(g,pot); o.computed={skins:r&&r.wins,total:r&&r.total,pending:r&&r.pending,lost:r&&r.lost,waitingOn:r&&r.waitingOn,notStarted:r&&r.notStarted}; }
      else if(pot.kind==='swing'){ const R=swingCalc(g,pot); o.swingers=potSwingers(g,pot).map(p=>p.gpid); o.computed=R?{teams:R.teams,settled:R.settled,open:R.open,holes:R.holes,players:R.rows.map(r=>({id:r.id,name:r.name,swinger:r.swinger,amount:r.amt,won:r.won,lost:r.lost,tied:r.tied}))}:null; }
      else if(pot.kind==='format'){ const pp=potPub(g,pot); o.computed={standings:eventBoard(pp,sc,{sort:pp.scoring}).map(r=>({pos:r.posTxt,name:r.name,thru:r.thru,gross:r.gross,net:r.net,pts:r.pts,ptsRaw:r.ptsRaw,quota:r.quota,need:r.need,status:r.status,members:r.members||null}))}; } }catch(e){ o.computed={error:String(e&&e.message||e)}; }
    return o; });
  const out={exported:new Date().toISOString(),build:window.__build||'',club:CLUB&&CLUB.name,org:orgName(),game:{id:g.id,name:gameTitle(g),date:g.date,time:g.time,course:g.course,tee:g.tee,hcp:g.hcp||'full',payWhen:g.payWhen,settle:g.settle,rules:g.rules||'',notes:g.notes||''},
    event:{id:ev.id,slug:ev.slug,status:ev.status,format:pub.format,scoring:pub.scoring,allow:pub.allow,noPar3:pub.noPar3,points:pub.points,courses:pub.courses,groups:pub.groups},cards,competitions:comps,
    notes:'Scores are gross per hole. playingHcp is the course handicap at the game’s allowance; strokes fall by the course’s hcp (stroke index) array, none on par 3s where a competition says noPar3. Skins: see competitions[].rules.skins and computed.'};
  deliverFile(new Blob([JSON.stringify(out,null,1)],{type:'application/json'}),`${slugify(gameTitle(g))}-${g.date||'game'}-cards.json`,`${gameTitle(g)} — scorecards`);
}
/* a file onto the device: desktops download; phones get the share sheet, or the file opened in a tab to share from there */
async function deliverFile(blob,name,title){
  const touch=matchMedia('(pointer:coarse)').matches||/iPhone|iPad|Android/i.test(navigator.userAgent);
  const file=new File([blob],name,{type:blob.type});
  if(touch&&navigator.canShare&&navigator.canShare({files:[file]})&&navigator.share){ try{ await navigator.share({files:[file],title}); return; }catch(e){ if(e&&e.name==='AbortError') return; } }
  const url=URL.createObjectURL(blob);
  if(touch){ window.open(url,'_blank'); toast('Opened in a new tab — share it from there'); setTimeout(()=>URL.revokeObjectURL(url),60000); return; }
  const a=document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),4000); toast('Downloaded');
}
/* plain-English rules of one competition, for the sheet */
function potRulesText(pot){
  const bits=[];
  if(pot.kind==='skins'){ const sk=skinsRulesOf(pot); bits.push(`${sk.net?'Net':'Gross'} skins${sk.net&&sk.grossBeatsNet?' — gross beats net on a tied hole':''}.`);
    bits.push(sk.mode==='hole'?'The pot is split over 18 holes; a tied hole’s share carries to the next, and holes unwon at the end are not paid.':'One pot for the day, divided by the skins won. A tied hole is nobody’s.');
    if(sk.validate&&sk.validate!=='none') bits.push(`A skin must be validated by ${({par:'par',netpar:'net par',bogey:'bogey',netbogey:'net bogey'})[sk.validate]||sk.validate} or better on the next hole, or it is lost.`); }
  else if(pot.kind==='dots'){ bits.push(dotsRuleText(pot)+'.'); }
  else if(pot.kind==='swing'){ const r=swingRules(pot); bits.push('Two swingers, picked on the first tee, play their net best ball against every two-man team made from the rest of the field.'); bits.push(`A bet on every hole with every team: ${swingStakeTxt(r)}. Each player of the losing side pays each player of the winning side; a tied hole is a push.`); }
  else if(pot.kind==='manual'){ bits.push('Winners entered by hand.'); }
  else { const E=potEngine(pot), C=potCat(pot), team=potIsTeam(pot), sc=(pot.rules.scoring||'gross');
    let what=C.variants?`${catName(C,E.countPattern)}: team against team${(E.matchBy||'holes')==='strokes'?' by total score':', match play'}. ${waltzText(E.countPattern,false,E.teamSize)}`:(C.desc||C.name); if(pot.rules.points&&POINT_FORMATS.includes(E.format)&&pot.rules.points[E.format]) what=what.replace(/\s*\([^)]*\)/,''); bits.push(`${sc==='net'?'Net':'Gross'} — ${what}${/[.!?]$/.test(what)?'':'.'}`);
    if(team){ const nt=potTeamCount(null,pot); bits.push(`${nt?nt+' teams of '+E.teamSize:E.teamSize+'-player teams'}${E.count&&E.count<E.teamSize&&!E.countPattern?`, best ${E.count} of ${E.teamSize} count`:''}; partners ${TEAMS_BY[pot.rules.teamsBy||'hand']}.`); }
    if(pot.rules.nassau){ const ns=nassauStakes(pot), one=n0(ns.front)<=0&&n0(ns.back)<=0, pl=(E.matchBy||'holes')==='strokes'&&pot.rules.places&&pot.rules.places.length>1?pot.rules.places:null; const who=pl?`split by total score — ${pl.map((x,i)=>x+'% to '+ordinal(i+1)).join(', ')}`:(E.matchBy||'holes')==='strokes'?'to the team with the lowest total score':'to the side that wins more holes (match play, two teams)'; bits.push(`${one?`${gMoney(ns.total)} per player on the 18${pl?'':' — the winning side takes the whole pot,'}`:stakesText(ns).replace(/^front/,'Front')+' per player, each bet'} ${who}${waltzOf(E.countPattern)&&!waltzOf(E.countPattern).old&&E.all918?'; every ball counts on 9 and 18':''}.`); }
    else if(pot.rules.places&&pot.rules.places.length) bits.push(`Pays ${pot.rules.places.map((x,i)=>`${x}% to ${ordinal(i+1)}`).join(', ')}.`);
    else bits.push('Pays the usual split for the field.');
    if(pot.rules.points&&POINT_FORMATS.includes(E.format)&&pot.rules.points[E.format]){ const t=pot.rules.points[E.format]; bits.push(`Points: ${PTS_ROWS.map(([k,l])=>`${l.toLowerCase().replace(' or worse','+')} ${t[k]??0}`).join(', ')}.`); } }
  if(pot.rules.noPar3&&pot.kind!=='manual') bits.push('No pops on par 3s.');
  if(potAllow(null,pot)!=null&&pot.kind!=='manual') bits.push(`Handicaps at ${potAllow(null,pot)}% for this one.`);
  return bits.join(' ');
}
async function gameSheetPDF(g,opt){
  opt=opt||{}; const strokes=opt.strokes!==false, ev=gameEvent(g); if(!ev){ toast('No scoring event'); return; }
  try{ await loadJsPDF(); }catch(e){ toast(e.message); return; }
  try{ await loadQR(); }catch(_){}   // the QR codes; without the library the sheet still carries the link and the IDs
  const crest=await crestPNG().catch(()=>null), doc=new window.jspdf.jsPDF({unit:'pt',format:'letter'});
  [['ps400','PS-400.ttf','PublicSans','normal'],['ps700','PS-700.ttf','PublicSans','bold'],['ps800','PS-800.ttf','PublicSansXB','normal'],['cg700','CG-700.ttf','Cormorant','bold']].forEach(([k,f,fam,st])=>{ doc.addFileToVFS(f,PDF_FONTS[k]); doc.addFont(f,fam,st); });
  const NAVY=[15,42,56],GOLD=[199,161,58],GOLDL=[216,183,95],GOLDDK=[126,95,26],IVORY=[251,250,245],INK=[20,34,43],MUTED=[86,98,106],LINE=[225,217,198],WHITE=[255,255,255];
  const L=40,R2=572,W=612,H=792, font=(f,st,z,col)=>{ doc.setFont(f,st); doc.setFontSize(z); doc.setTextColor(...col); };
  const page=()=>{ doc.setFillColor(...IVORY); doc.rect(0,0,W,H,'F'); };
  const pots=g.pots.filter(p=>p.kind!=='manual'), allIn=sum(pots,p=>n0(p.entry)), course=courseById(g.course||ev.defaultCourse), tee=g.tee||ev.defaultTee||'';
  const players=evPlayers(ev).length||g.players.length, link=scoringLink(ev), linkShort=link.replace(/^https?:\/\//,'');
  const perGroup=opt.groups?opt.groups:opt.group?[opt.group]:null;   // one page per group: the rules plus that group's own QR
  let y=0;
  const need=h=>{ if(y+h>H-36){ doc.addPage(); page(); y=44; } };
  const section=(label,note)=>{ need(48); font('PublicSansXB','normal',7.6,GOLDDK); doc.text(label.toUpperCase(),L,y,{charSpace:1.2}); if(note){ font('PublicSans','normal',8,MUTED); doc.text(note,R2,y,{align:'right'}); } y+=7; doc.setDrawColor(...GOLD); doc.setLineWidth(1.2); doc.line(L,y,R2,y); y+=16; };
  const qrAt=(payload,x,yy,size)=>{ if(typeof drawQR!=='function') return 0; doc.setFillColor(...WHITE); doc.roundedRect(x-6,yy-6,size+12,size+12,6,6,'F'); return drawQR(doc,payload,x,yy,size); };
  const band=()=>{ page();
    font('PublicSans','normal',8.6,[214,218,220]); const sub=doc.splitTextToSize([gameWhen(g),course?course.name+(tee?' · '+tee+' tees':''):'',`${players} player${players===1?'':'s'}`,(g.hcp||'full')==='usga'?'USGA allowances':dayAllow(g)!==100?dayAllow(g)+'% handicaps':'',allIn?gMoney(allIn)+' all in':''].filter(Boolean).join('  ·  '),R2-L-90); const bandH=78+Math.max(0,sub.length-1)*11;
    doc.setFillColor(...GOLD); doc.roundedRect(L,32,R2-L,bandH+4,8,8,'F'); doc.setFillColor(...NAVY); doc.roundedRect(L,32,R2-L,bandH,8,8,'F'); doc.rect(L,32+bandH-12,R2-L,8,'F');
    const cw=drawCrest(doc,crest,L+18,44,56), TX=L+18+(cw||47)+15;
    font('PublicSansXB','normal',6.8,GOLDL); doc.text(`${(orgName()||'').toUpperCase()}${CLUB&&CLUB.name?' · '+CLUB.name.toUpperCase():''}`,TX,58,{charSpace:1.2});
    font('Cormorant','bold',26,WHITE); doc.text(gameTitle(g),TX,84);
    font('PublicSans','normal',8.6,[214,218,220]); doc.text(sub,TX,100);
    y=32+bandH+26; };
  // ---- LIVE SCORING: the link, the group IDs and a QR, big enough to read off a phone screen in BAND
  const liveBlock=grp=>{
    if(grp){   // one group's own sheet: a large QR that opens the group ready to score, the ID in huge type, who is in it
      const members=grp.players.map(p=>p.name), when=grp.teeTime?fmtTime(grp.teeTime)+((grp.startHole||1)!==1?' · off hole '+grp.startHole:''):'Hole '+(grp.startHole||1), gi=ev.groups.indexOf(grp)+1;
      const nameLines=doc.splitTextToSize(members.join('  ·  ')||'No players yet',R2-L-190), h=Math.max(184,96+nameLines.length*13+34); need(h+8);
      doc.setFillColor(...WHITE); doc.setDrawColor(...NAVY); doc.setLineWidth(1.4); doc.roundedRect(L,y-6,R2-L,h,10,10,'FD');
      const qs=132, qx=L+18, qy=y+12; const drew=qrAt(groupLink(ev,grp),qx,qy,qs);
      if(!drew){ font('PublicSans','normal',8,MUTED); doc.text(doc.splitTextToSize('QR not available — use the link',qs),qx,qy+qs/2); }
      font('PublicSans','normal',7.2,MUTED); doc.text('Scan with the phone camera',qx+qs/2,qy+qs+16,{align:'center'});
      const TX=L+18+qs+22;
      font('PublicSansXB','normal',8,GOLDDK); doc.text(`LIVE SCORING  ·  GROUP ${gi}`,TX,y+16,{charSpace:1.4});
      font('Cormorant','bold',46,NAVY); doc.text(grp.code,TX-2,y+62,{charSpace:3});
      font('PublicSans','bold',11.5,INK); doc.text(when,TX,y+84);
      font('PublicSans','normal',10.5,INK); doc.text(nameLines,TX,y+102,{lineHeightFactor:1.3});
      const ly=y+102+nameLines.length*13+6; font('PublicSans','normal',8.4,MUTED); doc.text('Or open the link and type the ID:',TX,ly); font('PublicSans','bold',9,NAVY); doc.text(doc.splitTextToSize(linkShort,R2-TX-14),TX,ly+13);
      y+=h+16; return; }
    const gsAll=ev.groups.filter(x=>x.players.length), gs=gsAll.length>8?[]:gsAll /* a big game's IDs are on the groups sheet, where they fit */, cols=gs.length>4?4:Math.max(1,gs.length), chipW=(R2-L-32-10*(cols-1))/cols, rows=Math.ceil(gs.length/cols);
    const chipH=48, h=74+(gs.length?rows*(chipH+8)+6:0); need(h+8);
    doc.setFillColor(...WHITE); doc.setDrawColor(...NAVY); doc.setLineWidth(1.4); doc.roundedRect(L,y-6,R2-L,h,10,10,'FD');
    const qs=58; const drew=qrAt(link,R2-18-qs,y+4,qs);
    font('PublicSansXB','normal',8,GOLDDK); doc.text('LIVE SCORING',L+16,y+14,{charSpace:1.4});
    font('PublicSans','bold',13,NAVY); doc.text(doc.splitTextToSize(linkShort,R2-L-32-(drew?qs+20:0))[0],L+16,y+34);
    font('PublicSans','normal',9.4,INK); doc.text(gs.length?'Open it on your phone and type your group ID:':`Open it on your phone and type your group ID — the ${gsAll.length?gsAll.length+' ':''}IDs are on the groups sheet.`,L+16,y+52);
    gs.forEach((grp,i)=>{ const cx=L+16+(i%cols)*(chipW+10), cy=y+62+Math.floor(i/cols)*(chipH+8);
      doc.setFillColor(...IVORY); doc.setDrawColor(...LINE); doc.setLineWidth(.8); doc.roundedRect(cx,cy,chipW,chipH,7,7,'FD');
      font('Cormorant','bold',24,NAVY); doc.text(grp.code,cx+10,cy+24,{charSpace:2});
      font('PublicSans','normal',7.8,MUTED); doc.text(doc.splitTextToSize(`Group ${ev.groups.indexOf(grp)+1}${grp.teeTime?' · '+fmtTime(grp.teeTime):''} — ${grp.players.map(p=>p.name.split(' ')[0]).join(', ')}`,chipW-18)[0],cx+10,cy+38); });
    y+=h+16; };
  // ---- the game: one card, a row per competition with its rules in words, the total as a navy strip
  const gameBlock=()=>{
    section('The game',g.payWhen==='before'?'Money in before the round':'Settled after the round'+(g.settle==='net'?' · one net figure per player':''));
    const rows=g.pots.map(pot=>({pot,lines:doc.splitTextToSize(potRulesText(pot),R2-L-250)}));
    const cardH=rows.reduce((a,r)=>a+Math.max(30,14+r.lines.length*10.6+10),0)+(allIn?26:0);
    need(cardH+8);
    doc.setFillColor(...WHITE); doc.setDrawColor(...LINE); doc.setLineWidth(.8); doc.roundedRect(L,y-6,R2-L,cardH,8,8,'FD');
    rows.forEach((r,i)=>{ const h=Math.max(30,14+r.lines.length*10.6+10); if(i){ doc.setDrawColor(...LINE); doc.setLineWidth(.6); doc.line(L+14,y-6,R2-14,y-6); }
      font('PublicSans','bold',11,INK); doc.text(r.pot.name,L+16,y+10); font('PublicSans','normal',8.4,MUTED); doc.text(r.lines,L+170,y+10,{lineHeightFactor:1.26});
      font('Cormorant','bold',17,NAVY); doc.text(r.pot.kind==='manual'?'—':gMoney(r.pot.entry),R2-16,y+11,{align:'right'}); y+=h; });
    if(allIn){ doc.setFillColor(...NAVY); doc.roundedRect(L,y-6,R2-L,26,0,0,'F'); doc.rect(L,y-6,R2-L,8,'F'); doc.setFillColor(...NAVY); doc.roundedRect(L,y-6,R2-L,26,8,8,'F'); doc.rect(L,y-6,R2-L,10,'F');
      font('PublicSansXB','normal',7.4,GOLDL); doc.text('IN EVERYTHING',L+16,y+10,{charSpace:1.2}); font('Cormorant','bold',18,WHITE); doc.text(gMoney(allIn),R2-16,y+11,{align:'right'}); y+=20; }
    y+=18;
    // ---- the house rules typed in the designer
    const rules=String(g.rules||'').split('\n').map(x=>x.trim()).filter(Boolean);
    if(rules.length){ section('House rules'); for(const t of rules){ font('PublicSans','normal',9.4,INK); const ln=doc.splitTextToSize(t.replace(/^[-•*]\s*/,''),R2-L-16); need(ln.length*12.5+3); doc.setFillColor(...GOLD); doc.circle(L+4,y-3,1.8,'F'); doc.text(ln,L+16,y); y+=ln.length*12.5+3; } y+=12; }
    // ---- teams, when they are known before play
    for(const pot of g.pots.filter(p=>potIsTeam(p))){ const by=pot.rules.teamsBy||'hand';
      if(!potTeamsKnown(pot)){ section(pot.name+' — teams'); font('PublicSans','normal',9.4,MUTED); doc.text(by==='after'?'Partners are drawn after the round.':'Teams to be announced.',L,y); y+=22; continue; }
      const byTeam={}; evPlayers(ev).forEach(({p})=>{ const t=pot.teams[p.id]; if(t) (byTeam[t]=byTeam[t]||[]).push(p); });
      section(pot.name+' — teams',pot.draw?'Drawn '+new Date(pot.draw.at).toLocaleString():'');
      // pairs sit two to a row; bigger teams get the full width, and a long team wraps onto more lines instead of being cut off
      const keys=Object.keys(byTeam).sort((a,b)=>+a.slice(1)-+b.slice(1)), size=Math.max(...keys.map(k=>byTeam[k].length)), nCols=size>2?1:2, colW=(R2-L-14*(nCols-1))/nCols; let col=0, top=y, rowH=0;
      keys.forEach((k,i)=>{ const x=L+col*(colW+14), lines=doc.splitTextToSize(byTeam[k].map(p=>p.name).join(' & '),colW-50); if(col===0){ need(lines.length*12.5+6); top=y; rowH=0; } rowH=Math.max(rowH,lines.length*12.5);
        font('PublicSans','bold',9.4,GOLDDK); doc.text('Team '+k.slice(1),x,top); font('PublicSans','normal',9.4,INK); doc.text(lines,x+48,top); if(col===nCols-1||i===keys.length-1){ y=top+rowH+3; } col=(col+1)%nCols; });
      y+=10; } };
  const footer=txt=>{ font('PublicSans','normal',7.6,MUTED); if(y+20>H-30){ doc.addPage(); page(); y=48; } doc.text(doc.splitTextToSize(txt,R2-L),L,Math.max(y+6,H-42)); };
  if(perGroup){   // a sheet per group: band → that group's QR block → the game and rules; nothing from the other groups
    perGroup.forEach((grp,i)=>{ if(i) doc.addPage(); band(); liveBlock(grp); gameBlock(); footer(`Strokes are playing handicaps for today${tee?` from the ${tee} tees`:''}. Generated by the ${orgShort()} hub, ${new Date().toLocaleString()}.`); });
    if(opt.returnDoc) return doc;
    doc.save(`${slugify(gameTitle(g))}-${g.date||'game'}-${perGroup.length===1?'group-'+perGroup[0].code:'group-sheets'}.pdf`); toast(perGroup.length===1?`Group ${perGroup[0].code} sheet downloaded`:`${perGroup.length} group sheets downloaded`); return; }
  band(); liveBlock(null); gameBlock();
  // ---- page 2: the groups, laid out to fit one page however big the game is (2 or 3 columns, rows shrink to fit)
  doc.addPage(); page(); y=44;
  doc.setFillColor(...NAVY); doc.roundedRect(L,y-14,R2-L,44,8,8,'F'); doc.rect(L,y+22,R2-L,8,'F'); doc.setFillColor(...GOLD); doc.rect(L,y+28,R2-L,2,'F');
  font('PublicSansXB','normal',6.6,GOLDL); doc.text(`${(orgName()||'').toUpperCase()} · ${gameWhen(g).toUpperCase()}`,L+16,y+2,{charSpace:1.2});
  font('Cormorant','bold',17,WHITE); doc.text(`${gameTitle(g)} — groups${ev.groups.some(gr=>gr.teeTime)?' & tee times':''}`,L+16,y+19);
  font('PublicSans','normal',8.4,[214,218,220]); doc.text(`${players} player${players===1?'':'s'} · ${ev.groups.length} group${ev.groups.length===1?'':'s'}${course?' · '+course.name:''}${tee?' · '+tee+' tees':''}`,R2-16,y+19,{align:'right'});
  y+=48;
  // the scoring link, large, with a QR: every group below scores under its own ID
  { const qs=44, drew=qrAt(link,R2-14-qs,y-4,qs); doc.setFillColor(...WHITE); doc.setDrawColor(...NAVY); doc.setLineWidth(1.2); doc.roundedRect(L,y-8,R2-L-(drew?qs+26:0),52,8,8,'FD');
    font('PublicSansXB','normal',7.4,GOLDDK); doc.text('LIVE SCORING',L+14,y+6,{charSpace:1.4}); font('PublicSans','bold',12.5,NAVY); doc.text(doc.splitTextToSize(linkShort,R2-L-40-(drew?qs+26:0))[0],L+14,y+23); font('PublicSans','normal',8.6,INK); doc.text('Open it on your phone and type your group’s ID — the large code on each card below.',L+14,y+37);
    y+=60; }
  const stroke=h=>!h?'':h.ph==null?'no index':h.ph>0?`${h.ph} stroke${h.ph===1?'':'s'}`:h.ph===0?'scratch':`gives ${-h.ph}`;
  const avail=H-66-y, groups=ev.groups;   // the foot of the page is kept for the footer line
  // pick the layout: 2 columns with comfortable rows, else 3 columns, shrinking the row height until it fits (never below 9.2pt)
  const HEAD=36;
  const layout=(cols,rowH)=>{ const colW=(R2-L-14*(cols-1))/cols, hh=groups.map(grp=>HEAD+8+Math.max(1,grp.players.length)*rowH+6); let tot=0; for(let i=0;i<hh.length;i+=cols) tot+=Math.max(...hh.slice(i,i+cols))+10; return {cols,rowH,colW,hh,tot}; };
  let lay=layout(2,13.4); if(lay.tot>avail) lay=layout(3,12); for(let r=12;lay.tot>avail&&r>9.2;r-=0.4) lay=layout(3,r);
  const {cols,rowH,colW,hh}=lay, small=rowH<12, nameZ=small?8.4:9.6, strokeZ=small?8:8.8;
  for(let i=0;i<groups.length;i+=cols){ const rh=Math.max(...hh.slice(i,i+cols)); need(rh+10);
    groups.slice(i,i+cols).forEach((grp,k)=>{ const gi=i+k, x=L+k*(colW+14), gc=courseById(grp.course), ch=hh[gi];
      doc.setFillColor(...WHITE); doc.setDrawColor(...LINE); doc.setLineWidth(.8); doc.roundedRect(x,y-6,colW,ch,8,8,'FD');
      doc.setFillColor(...IVORY); doc.roundedRect(x,y-6,colW,HEAD,8,8,'F'); doc.rect(x,y+HEAD-16,colW,10,'F'); doc.setDrawColor(...LINE); doc.line(x,y+HEAD-6,x+colW,y+HEAD-6);
      font('PublicSansXB','normal',6.6,GOLDDK); doc.text(`GROUP ${gi+1}  ·  ID`,x+10,y+4,{charSpace:1.2});
      font('Cormorant','bold',small?19:22,NAVY); doc.text(grp.code,x+9,y+25,{charSpace:2});
      font('Cormorant','bold',small?13:15,INK); doc.text(grp.teeTime?fmtTime(grp.teeTime):`Hole ${grp.startHole||1}`,x+colW-10,y+12,{align:'right'});
      font('PublicSans','normal',7.2,MUTED); doc.text([(gc&&gc!==course)?gc.name:null,grp.teeTime&&(grp.startHole||1)!==1?`off ${grp.startHole}`:null].filter(Boolean).join(' · '),x+colW-10,y+23,{align:'right'});
      let yy=y+HEAD+10;
      if(!grp.players.length){ font('PublicSans','normal',small?8:9,MUTED); doc.text('Open — tee time held for extras',x+10,yy); }
      grp.players.forEach((p,pi)=>{ const h=strokes?playerHcp(ev,grp,p):null; if(pi%2===1){ doc.setFillColor(...IVORY); doc.rect(x+1,yy-rowH+4,colW-2,rowH,'F'); }
        font('PublicSans','normal',nameZ,INK); doc.text(doc.splitTextToSize(p.name,colW-(small?80:110))[0],x+10,yy);
        const teeTxt=(p.tee&&tee&&p.tee!==tee)?p.tee+' tees':''; if(teeTxt&&!small){ font('PublicSans','normal',7.2,MUTED); doc.text(teeTxt,x+colW-66,yy,{align:'right'}); }
        const noIdx=h&&h.ph==null; font('PublicSans',noIdx?'normal':'bold',noIdx?7.2:strokeZ,noIdx?MUTED:(h&&h.ph<0?GOLDDK:INK)); doc.text(stroke(h),x+colW-10,yy,{align:'right'}); yy+=rowH; }); });
    y+=rh+10; }
  font('PublicSans','normal',7.6,MUTED); doc.text(doc.splitTextToSize(`Live scoring: ${link} — each group enters its ID. Strokes are playing handicaps for today${tee?` from the ${tee} tees`:''}. Generated by the ${orgShort()} hub, ${new Date().toLocaleString()}.`,R2-L),L,Math.max(y+4,H-42));   // the groups page always ends on itself
  if(opt.returnDoc) return doc;
  doc.save(`${slugify(gameTitle(g))}-${g.date||'game'}-sheet.pdf`); toast('Game sheet downloaded');
}

/* ---------- Ledger ---------- */
function vLedger(m){
  gamesData(); sideSyncSeason();
  const rows=ledgerRows(view.lrange), up=rows.filter(r=>r.net>0.004), down=rows.filter(r=>r.net<-0.004);
  m.innerHTML=head('Ledger',`Who is up and who is down in the ${esc(orgShort())}, ${Y()}. Net = paid out − paid in, plus the side games played in the carts and any settle-ups recorded.`,btn('Record adjustment','ldAdj','',I.plus))+`
  <div class="toolbar"><div class="seg">${QUARTERS.map(([k,l])=>`<button class="${view.lrange===k?'on':''}" data-lr="${k}">${l}</button>`).join('')}</div>
    <span class="muted" style="margin-left:auto;font-size:13px">${rows.length} player${rows.length===1?'':'s'} · ${up.length} up · ${down.length} down · ${gMoney(sum(rows,r=>r.inn))} through the group</span></div>
  <div class="card lg" style="overflow:hidden">${rows.length?`<div class="lr lh"><span>Player</span><span class="lm">In · won · side games · adjustments</span><span class="r">Net</span><span></span></div>`+rows.map((r,i)=>`<div class="lr">
      <div class="cell2"><span class="ln">${i<3&&r.net>0.004?['🥇 ','🥈 ','🥉 '][i]:''}${esc(r.name)}</span><span class="ls">${r.memberId?'':'Guest · '}${r.games} game${r.games===1?'':'s'} · last ${r.last?shortDate(r.last).replace(/, \d{4}$/,''):'—'}</span></div>
      <div class="lm"><span>In <b>${gMoney(r.inn)}</b></span><span>Won <b>${gMoney(r.out)}</b></span>${Math.abs(r.side)>0.004?`<span data-lside>Side games <b>${gSigned(r.side)}</b></span>`:''}${r.adj?`<span>Adj <b>${gSigned(r.adj)}</b></span>`:''}</div>
      <b class="lnet ${netCls(r.net)}">${gSigned(r.net)}</b>
      <span class="lact">${r.memberId&&Math.abs(r.net)>0.004?`<button class="btn sm" data-settle="${r.memberId}" data-net="${r.net}">Settle</button>`:''}</span></div>`).join('')
  :`<div class="empty"><b>Nothing on the books${view.lrange==='season'?'':' this quarter'}</b><span>Money paid in and out at each game shows up here automatically.</span></div>`}</div>
  ${(db.ledgerAdj||[]).some(a=>a.season===Y())?`<div class="card lg" style="overflow:hidden"><div class="cardhead"><h2 class="h2">Adjustments</h2></div>${db.ledgerAdj.filter(a=>a.season===Y()).sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(a=>`<div class="lr la click" data-adj="${a.id}"><div class="cell2"><span class="ln">${esc(memberName(memberById(a.memberId)))}</span><span class="ls">${a.date?shortDate(a.date):'—'}${a.desc?' · '+esc(a.desc):''}</span></div><b class="lnet ${netCls(a.amount)}">${gSigned(a.amount)}</b><span class="lact ib">${I.edit}</span></div>`).join('')}</div>`:''}`;
  m.querySelectorAll('[data-lr]').forEach(b=>b.onclick=()=>{ view.lrange=b.dataset.lr; render(); });
  $('ldAdj').onclick=()=>editAdj(null);
  m.querySelectorAll('[data-adj]').forEach(r=>r.onclick=()=>editAdj(db.ledgerAdj.find(a=>a.id===r.dataset.adj)));
  m.querySelectorAll('[data-settle]').forEach(b=>b.onclick=()=>editAdj(null,{memberId:b.dataset.settle,amount:-(+b.dataset.net),desc:(+b.dataset.net>0?'Settled up — paid out':'Settled up — paid in')+' '+gMoney(Math.abs(+b.dataset.net))}));
}
function editAdj(a,preset){
  const ms=members().sort((x,y)=>memberName(x).localeCompare(memberName(y))), today=new Date().toISOString().slice(0,10), p=a||preset||{};
  openDrawer({kicker:'Ledger',title:a?'Adjustment':preset?'Settle up':'Record adjustment',
    body:field('Player','adM',p.memberId||'',{type:'select',options:[['','— Player —']].concat(ms.map(x=>[x.id,memberName(x)]))})+pair(field('Amount $ (+ up, − down)','adA',p.amount!=null?Math.round(p.amount*100)/100:'',{type:'number'}),field('Date','adD',p.date||today,{type:'date'}))+
      field('What for','adN',p.desc||'',{ph:'e.g. Nassau with Bo · settled up for Q3'})+'<p class="hint">Positive means money to the player (they are up by it); negative means money from the player. A settle-up zeroes a balance: record the opposite of their net.</p>',
    save:()=>{ const mid=fv('adM'); const v=parseFloat(fv('adA').replace(/[−–]/,'-')); if(!mid||!isFinite(v)||!v){ toast('Pick a player and an amount'); return false; }
      const d={memberId:mid,amount:Math.round(v*100)/100,date:fv('adD'),desc:fv('adN')}; if(a) Object.assign(a,d); else (db.ledgerAdj=db.ledgerAdj||[]).push(Object.assign({id:uid(),season:Y()},d)); },
    del:a?()=>{ db.ledgerAdj=db.ledgerAdj.filter(x=>x!==a); }:null,delLabel:'Remove'});
}

/* ---------- small-group dashboard ---------- */
function vGroupDash(m){
  gamesData(); sideSyncSeason();
  const gs=seasonGames(), next=gs.filter(isUpcoming).reverse()[0], last=gs.filter(g=>!isUpcoming(g))[0], rows=ledgerRows('season');
  const through=sum(gs,g=>gameMoney(g).total), leader=rows[0], ts=seasonTournaments(Y());
  m.innerHTML=head(`${Y()} Season`,esc(CLUB.name||CLUB_META.name)+' · '+esc(orgName()),btn('Cart game','dCart','',I.users)+btn('New game','dNewG','pri',I.plus))+`
  <div class="grid g4">
    ${kpi('Next game',next?(next.date?shortDate(next.date).replace(/, \d{4}$/,''):'TBD'):'—',next?`${esc(gameTitle(next))}${next.time?' · '+fmtTime(next.time):''} · ${next.players.length} in`:'nothing scheduled')}
    ${kpi('Games played',String(gs.filter(g=>!isUpcoming(g)).length),last?`last: ${esc(gameTitle(last))} · ${shortDate(last.date)}`:'')}
    ${kpi('Through the group',gMoney(through),'every pot this season')}
    ${kpi('Leading the season',leader&&leader.net>0.004?esc(leader.name.split(' ')[0]):'—',leader&&leader.net>0.004?gSigned(leader.net)+' · '+leader.games+' games':'no money won yet','pos')}
  </div>
  <div class="split">
    <div style="display:flex;flex-direction:column;gap:20px">
    <div class="card" style="overflow:hidden"><div class="cardhead"><h2 class="h2">Games</h2><button class="btn sm" data-go="games">All games</button></div>
      ${gs.length?`<div class="t">${gs.slice(0,6).map(g=>{ const mo=gameMoney(g), ev=gameEvent(g); return `<div class="tr num click" data-game="${g.id}" style="grid-template-columns:100px minmax(0,1fr) 90px 100px"><span>${g.date?shortDate(g.date).replace(/, \d{4}$/,''):'TBD'}</span><div class="cell2"><b class="trunc">${esc(gameTitle(g))}</b><small>${g.players.length} players · ${esc(gameName(g))}${ev&&isLiveNow(ev)?' · <span class="pos">● live</span>':''}</small></div><span class="r">${gMoney(mo.total)}</span><span>${g.status==='settled'?'<span class="chip navy">Settled</span>':isUpcoming(g)?'<span class="chip">Upcoming</span>':Math.abs(mo.left)>0.004?'<span class="chip warn">Open</span>':'<span class="chip ok">Paid out</span>'}</span></div>`; }).join('')}</div>`
      :`<div class="empty"><b>No games yet</b><span>Design the regular game to start the season.</span><div class="actions"><button class="btn pri" id="dNewG2">${I.plus}New game</button></div></div>`}</div>
    ${ts.length?`<div class="card" style="overflow:hidden"><div class="cardhead"><h2 class="h2">Tournaments</h2><button class="btn sm" data-go="tournaments">All</button></div><div class="t">${ts.slice(0,4).map(t=>`<div class="tr click" data-open="${t.id}" style="grid-template-columns:minmax(0,1fr) 140px"><b class="trunc">${esc(t.name)}</b><span class="muted">${dateRange(t)}</span></div>`).join('')}</div></div>`:''}
    </div>
    <div style="display:flex;flex-direction:column;gap:20px">
      ${typeof liveBoardCard==='function'?liveBoardCard():''}
      <div class="card pad" style="display:flex;flex-direction:column;gap:10px"><div style="display:flex;justify-content:space-between;align-items:center"><h2 class="h2">Standings</h2><button class="btn sm" data-go="ledger">Ledger</button></div>
        ${rows.length?rows.slice(0,8).map((r,i)=>`<div class="num" style="display:grid;grid-template-columns:28px minmax(0,1fr) 50px 80px;gap:8px;font-size:13.5px;align-items:center"><b>${i+1}</b><span class="trunc">${esc(r.name)}</span><span class="muted r">${r.games}</span><b class="r ${netCls(r.net)}">${gSigned(r.net)}</b></div>`).join(''):'<span class="muted">Nobody on the books yet.</span>'}</div>
    </div>
  </div>`;
  wireCommon(m);
  $('dNewG').onclick=()=>designGame(null); const n2=$('dNewG2'); if(n2) n2.onclick=()=>designGame(null); const dc=$('dCart'); if(dc) dc.onclick=()=>designGame(null,{cart:true});
  m.querySelectorAll('[data-game]').forEach(r=>r.onclick=()=>{ view.gameId=r.dataset.game; go('games'); });
}
