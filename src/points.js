/* ============ Season points — the Top 50 (points.js) ============
   The owner, Dec 2, 2026, with the MGA's Golf Genius "2026 Season Points Final Standings": "a point-based system to determine eligibility
   for their top 50 tournament… understand how each tournament and its entries are scored, as well as the points that come from the
   meetings… associate each one of those entries with the members… publish a top 50 list accessible from a tab from the Members nav rail
   item… as well as a top 50 tab on the website."
   The Golf Genius export carries season totals only (tournaments played, wins, points): 109 of its 216 rows are exactly 20 points a
   tournament and the rest sit 10 or 20 points either side of that, which fits tournaments worth 20 and membership meetings worth 10. So the
   rules are settings (`db.pointsRules`: points per tournament played, per win, per meeting, how many qualify), the Golf Genius standings
   are IMPORTED as the season's record (`s.points.import`, each row matched to a member by name), and from the import's date on the hub
   counts its own tournaments (every field entry of a played tournament, the winners once the results are final) and the meetings recorded
   here (`s.points.meetings`), plus hand adjustments (`s.points.adj`). `pointsStandings(y)` is the one list; the Members page's Top 50 tab
   (`vPoints`) and the website's Top 50 tab (`pointsPub` → the org_sites document) both read it. Associations only. */
const POINTS_RULES={play:20,win:0,meeting:10,top:50,note:''};
const pointsOn=()=>!!db&&db.kind==='association';
function pointsRules(){ const r=db.pointsRules||{}; return {play:r.play==null?POINTS_RULES.play:n0(r.play),win:n0(r.win),meeting:r.meeting==null?POINTS_RULES.meeting:n0(r.meeting),top:Math.max(1,n0(r.top)||POINTS_RULES.top),note:r.note||''}; }
/* a read never writes the document (browsing = 0 writes) */
function pointsOf(y){ const s=db.seasons&&db.seasons[y], P=(s&&s.points)||{}; return {import:P.import&&Array.isArray(P.import.rows)?P.import:null,meetings:Array.isArray(P.meetings)?P.meetings:[],adj:Array.isArray(P.adj)?P.adj:[]}; }
function pointsW(y){ const s=db.seasons[y]||(db.seasons[y]=newSeason()); const P=s.points=s.points||{}; P.meetings=P.meetings||[]; P.adj=P.adj||[]; return P; }
/* "Howard, Lewis" / "Lewis Howard" / "Woodfield, Kellen1" / "Baldwin, R.d." → the same key as the directory's first + last */
const pointsKey=s=>String(s||'').toLowerCase().replace(/\d+/g,'').replace(/[^a-z\s]/g,'').split(/\s+/).filter(Boolean).sort().join(' ');
function pointsSplitName(raw){ let s=String(raw||'').trim().replace(/\d+$/,'').trim(); let first='',last='';
  if(s.includes(',')){ const [a,b]=s.split(',').map(x=>x.trim()); last=a; first=b||''; } else { const w=s.split(/\s+/); first=w.slice(0,-1).join(' '); last=w[w.length-1]||''; }
  const cap=w=>w.replace(/(^|[\s\-.'’])([a-z])/g,(m,p,c)=>p+c.toUpperCase());
  if(first&&first===first.toLowerCase()) first=cap(first); if(last&&last===last.toLowerCase()) last=cap(last);
  return {first,last,name:[first,last].filter(Boolean).join(' ')}; }
/* the member this name is: this organization's members first, then the club directory; nobody, or two people with the same name, is left for a hand pick */
function pointsMatch(name){ const k=pointsKey(name); if(!k) return null;
  const mine=members().filter(m=>pointsKey(memberName(m))===k); if(mine.length===1) return {memberId:mine[0].id,how:'member'};
  if(mine.length>1){ const a=mine.filter(m=>m.status!=='Inactive'); return a.length===1?{memberId:a[0].id,how:'member'}:{memberId:'',how:'several',names:mine.length}; }
  const dir=persons().filter(p=>pointsKey(memberName(p))===k); if(dir.length===1) return {memberId:dir[0].id,how:'directory'};
  return dir.length>1?{memberId:'',how:'several',names:dir.length}:null; }
/* a Golf Genius season points export (xlsx / csv, as exported): the header row names Player, Tournaments, Wins and Points; the effective date
   in the rows above it; a name on two rows (two Golf Genius profiles) is combined */
function pointsParse(rows){ let hi=-1, col={};
  for(let i=0;i<Math.min(rows.length,40)&&hi<0;i++){ const m={}; rows[i].forEach((h,ci)=>{ const k=String(h||'').toLowerCase().replace(/\s+/g,' ').trim(); if(!k) return;
      if(m.player==null&&/^(player|name|golfer|member)$/.test(k)) m.player=ci; else if(m.tournaments==null&&/tournament|events? played|rounds/.test(k)) m.tournaments=ci; else if(m.wins==null&&/\bwins?\b/.test(k)) m.wins=ci;
      else if(m.points==null&&/points/.test(k)&&!/behind|previous/.test(k)) m.points=ci; else if(m.rank==null&&/rank/.test(k)&&!/previous/.test(k)) m.rank=ci; });
    if(m.player!=null&&m.points!=null){ hi=i; col=m; } }
  if(hi<0) return {error:'No Player and Points columns found — export the season points standings from Golf Genius and try that file.'};
  let through=''; for(let i=0;i<hi;i++){ const mm=/(\d{4}-\d{2}-\d{2})/.exec(rows[i].join(' ')); if(mm){ through=mm[1]; break; } }
  const num=v=>{ const x=parseFloat(String(v||'').replace(/[^0-9.\-]/g,'')); return isFinite(x)?x:0; };
  const by=new Map(); let combined=0;
  rows.slice(hi+1).forEach(r=>{ const raw=String(r[col.player]||'').trim(); if(!raw||/^(total|totals)$/i.test(raw)) return; const nm=pointsSplitName(raw), key=pointsKey(nm.name); if(!key) return;
    const row={name:nm.name,first:nm.first,last:nm.last,tournaments:col.tournaments!=null?num(r[col.tournaments]):0,wins:col.wins!=null?num(r[col.wins]):0,points:num(r[col.points]),dup:0};
    const had=by.get(key); if(had){ had.tournaments+=row.tournaments; had.wins+=row.wins; had.points+=row.points; had.dup++; combined++; } else by.set(key,row); });
  return {rows:[...by.values()],through,combined}; }
async function pointsReadFile(f){ const rows=await readRosterFile(f); return pointsParse(rows); }
/* ---------- the standings ---------- */
function pointsStandings(y){ y=String(y||Y()); const R=pointsRules(), P=pointsOf(y), rows=new Map(), today=todayISO();
  const rowOf=(memberId,name)=>{ const key=memberId?memberId:'n:'+pointsKey(name); let r=rows.get(key); if(!r){ const m=memberId?(memberById(memberId)||personById(memberId)):null; r={key,memberId:memberId||'',name:m?memberName(m):name,member:!!(memberId&&membershipOf(memberId)),tournaments:0,wins:0,meetings:0,points:0,parts:[]}; rows.set(key,r); } return r; };
  const add=(r,part)=>{ r.points+=n0(part.points); r.tournaments+=n0(part.tournaments); r.wins+=n0(part.wins); r.meetings+=n0(part.meetings); r.parts.push(part); };
  if(P.import) P.import.rows.forEach(x=>{ const r=rowOf(x.memberId,x.name); add(r,{kind:'import',label:`Golf Genius standings${P.import.through?' through '+fdate(P.import.through):''}`,points:x.points,tournaments:x.tournaments,wins:x.wins,dup:x.dup||0}); });
  const through=(P.import&&P.import.through)||'', counted=[];
  (typeof seasonTournaments==='function'?seasonTournaments(y):[]).forEach(t=>{ const d=t.startDate||''; if(!d||d>today||(through&&d<=through)||/cancel/i.test(t.status||'')) return;
    const ids=[...new Set((t.field||[]).filter(p=>p.memberId&&!p.tbd).map(p=>p.memberId))]; if(!ids.length) return; counted.push({id:t.id,name:t.name,date:d,players:ids.length});
    ids.forEach(id=>add(rowOf(id,''),{kind:'tournament',label:t.name,date:d,points:R.play,tournaments:1}));
    if(R.win||true){ let Rz=null; try{ Rz=typeof tournamentResults==='function'?tournamentResults(t,'net'):null; }catch(_){ Rz=null; }
      if(Rz&&Rz.final){ const won=new Set(); Rz.list.filter(u=>u.pos===1).forEach(u=>{ if(u.isTeam) (t.field||[]).filter(p=>p.memberId&&'T'+(p.team||0)===u.key).forEach(p=>won.add(p.memberId)); else if(u.key&&ids.includes(u.key)) won.add(u.key); });
        won.forEach(id=>add(rowOf(id,''),{kind:'win',label:`Won ${t.name}`,date:d,points:R.win,wins:1})); } } });
  P.meetings.forEach(mt=>{ [...new Set(mt.attendees||[])].forEach(id=>add(rowOf(id,''),{kind:'meeting',label:mt.name||'Membership meeting',date:mt.date||'',points:R.meeting,meetings:1})); });
  P.adj.forEach(a=>{ if(a.memberId) add(rowOf(a.memberId,''),{kind:'adj',label:a.note||'Adjustment',date:(a.at||'').slice(0,10),points:a.points}); });
  const list=[...rows.values()].filter(r=>r.points||r.tournaments||r.meetings).sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));
  let pos=0; list.forEach((r,i)=>{ if(i===0||r.points!==list[i-1].points) pos=i+1; r.rank=pos; }); list.forEach(r=>{ r.tied=list.filter(x=>x.rank===r.rank).length>1; r.rankTxt=(r.tied?'T':'')+r.rank; r.inTop=r.rank<=R.top; r.behind=list.length?list[0].points-r.points:0; });
  const q=list.filter(r=>r.inTop);
  return {year:y,rules:R,rows:list,top:R.top,cut:q.length?q[q.length-1].points:0,qualified:q.length,through,counted,meetings:P.meetings.length,imported:P.import?P.import.rows.length:0,unmatched:P.import?P.import.rows.filter(x=>!x.memberId).length:0,at:(P.import&&P.import.at)||''}; }
/* what the website publishes: names and figures only */
/* the season the website shows: the page's year when it has points, else the latest season before it that does — the 2026 standings decide the 2027 Top 50 field, and the page is set to 2027 */
function pointsPubYear(){ const y0=typeof siteYear==='function'?siteYear():String(Y()); const has=y=>{ const P=pointsOf(y); return !!(P.import||P.meetings.length||P.adj.length); };
  if(has(y0)||pointsStandings(y0).rows.length) return y0; const ys=Object.keys(db.seasons||{}).filter(y=>/^\d{4}$/.test(y)&&y<y0&&has(y)).sort(); return ys.length?ys[ys.length-1]:y0; }
function pointsPub(){ if(!pointsOn()) return null; const y=pointsPubYear(), S=pointsStandings(y); if(!S.rows.length) return null;
  return {year:y,top:S.top,cut:S.cut,qualified:S.qualified,rules:{play:S.rules.play,win:S.rules.win,meeting:S.rules.meeting},note:S.rules.note,through:S.through,counted:{tournaments:S.counted.length,meetings:S.meetings},at:S.at,
    rows:S.rows.map(r=>({rank:r.rank,rankTxt:r.rankTxt,name:r.name,tournaments:r.tournaments,wins:r.wins,meetings:r.meetings,points:r.points}))}; }
/* ---------- the Members page's tab ---------- */
function pointsSegHTML(){ if(!pointsOn()) return ''; const R=pointsRules(); return `<div class="seg" id="mseg" style="margin-bottom:16px"><button type="button" data-mseg="members" class="${view.mseg==='points'?'':'on'}">Members</button><button type="button" data-mseg="points" class="${view.mseg==='points'?'on':''}">Top ${R.top}</button></div>`; }
function wirePointsSeg(m){ m.querySelectorAll('[data-mseg]').forEach(b=>b.onclick=()=>{ view.mseg=b.dataset.mseg; render(); window.scrollTo(0,0); }); }
function vPoints(m){ const y=Y(), S=pointsStandings(y), R=S.rules, P=pointsOf(y), ro=KEYMODE;
  const q=(view.pq||'').toLowerCase(), f=view.pf||'top'; let list=S.rows; if(f==='top') list=list.filter(r=>r.inTop); if(q) list=list.filter(r=>r.name.toLowerCase().includes(q));
  const ruleTxt=[`${R.play} points for every tournament played`,R.win?`${R.win} for a win`:'',R.meeting?`${R.meeting} for a membership meeting`:''].filter(Boolean).join(', ');
  const cols='grid-template-columns:64px minmax(0,2fr) 110px 70px 90px 90px 100px 40px';
  const row=r=>`<div class="tr num click${r.inTop?'':' dim'}" data-pr="${esc(r.key)}" style="${cols}"><span><b class="${r.inTop?'':'muted'}">${esc(r.rankTxt)}</b></span><div class="cell2"><b class="trunc">${esc(r.name)}</b>${r.memberId?(r.member?'':'<small>In the club directory, not an MGA member</small>'):'<small class="warn">Not matched to a member — tap to link</small>'}</div><span>${r.tournaments}</span><span>${r.wins||''}</span><span>${r.meetings||''}</span><span><b>${r.points}</b></span><span class="muted">${r.behind?'−'+r.behind:'leader'}</span><span>${I.chev||'›'}</span></div>`;
  const cutAt=list.findIndex(r=>!r.inTop);
  const body=list.length?`<div class="tw"><div class="t" style="min-width:820px"><div class="tr th" style="${cols}"><span>Rank</span><span>Player</span><span>Tournaments</span><span>Wins</span><span>Meetings</span><span>Points</span><span>Behind</span><span></span></div>
      ${list.map((r,i)=>(i===cutAt&&i>0?`<div class="tr cutline" style="grid-template-columns:1fr"><span>The top ${R.top} line — ${S.cut} points</span></div>`:'')+row(r)).join('')}</div></div>`
    :`<div class="empty"><b>${S.rows.length?'Nobody matches':'No points yet'}</b><span>${S.rows.length?'Try a different search.':`Import the Golf Genius season points standings, or let the hub count: ${ruleTxt}.`}</span></div>`;
  m.innerHTML=head('Season points',`Who qualifies for the Top ${R.top}: ${ruleTxt}. ${R.note?esc(R.note)+' ':''}The list is on the website's Top ${R.top} tab${typeof siteOn==='function'&&siteOn()&&siteSettings().on?'':' once the website is on'}.`,
      ro?'':btn('Rules','ptRules','')+btn('Record a meeting','ptMeet','')+btn('Import from Golf Genius','ptImport','',I.down)+btn('Export CSV','ptCsv',''))+pointsSegHTML()+`
    <div class="grid g4" style="margin-bottom:16px">${kpi('Players with points',S.rows.length,S.imported?`${S.imported} from Golf Genius${S.unmatched?` · <span class="warn">${S.unmatched} not matched</span>`:''}`:'counted by the hub')}${kpi(`The top ${R.top} line`,S.cut||'—',S.qualified>R.top?`${S.qualified} qualify — ties at the line all make it`:S.qualified?`${S.qualified} qualify`:'')}${kpi('Counted here',S.counted.length+(S.meetings?' + '+S.meetings:''),`${S.counted.length} tournament${S.counted.length===1?'':'s'}${S.meetings?` · ${S.meetings} meeting${S.meetings===1?'':'s'}`:''}${S.through?` since ${fdate(S.through)}`:''}`)}${kpi('Leader',S.rows.length?esc(S.rows[0].name):'—',S.rows.length?`${S.rows[0].points} points · ${S.rows[0].tournaments} tournaments`:'')}</div>
    ${P.import?`<div class="card" style="margin-bottom:16px"><div class="cardhead"><div><h2 class="h2">Golf Genius standings</h2><span class="muted">${P.import.rows.length} players${P.import.through?' through '+esc(fdate(P.import.through)):''}, imported ${esc(fdate(P.import.at))}${P.import.source?' from '+esc(P.import.source):''}${P.import.combined?` · ${P.import.combined} duplicate row${P.import.combined===1?'':'s'} combined`:''}. Tournaments dated after ${P.import.through?esc(fdate(P.import.through)):'the import'} are counted by the hub on top.</span></div>${ro?'':`<div class="actions">${btn('Remove the import','ptDrop','')}</div>`}</div>${S.unmatched?`<div style="padding:0 22px 16px"><span class="chip warn">${S.unmatched} not matched to a member</span> <span class="muted" style="font-size:13px">— ${esc(P.import.rows.filter(x=>!x.memberId).map(x=>x.name).slice(0,8).join(', '))}${S.unmatched>8?'…':''}. Tap a name in the list to link it.</span></div>`:''}</div>`:''}
    ${P.meetings.length?`<div class="card" style="margin-bottom:16px"><div class="cardhead"><div><h2 class="h2">Meetings</h2><span class="muted">${R.meeting} points each for everyone who signed in</span></div></div><div class="t fit" style="margin:0 22px 16px">${P.meetings.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(mt=>`<div class="tr click" data-pm="${esc(mt.id)}" style="grid-template-columns:120px minmax(0,1fr) 120px"><span>${esc(fdate(mt.date))}</span><b>${esc(mt.name||'Membership meeting')}</b><span class="muted">${(mt.attendees||[]).length} attended</span></div>`).join('')}</div></div>`:''}
    <div class="toolbar"><div class="search">${I.search}<input class="inp" id="pq" placeholder="Search a player" value="${esc(view.pq||'')}" aria-label="Search players"></div><div class="seg">${[['top',`Top ${R.top}`],['all','Everyone']].map(([k,l])=>`<button class="${f===k?'on':''}" data-pf="${k}">${l}</button>`).join('')}</div><span class="muted" style="margin-left:auto;font-size:13px">${list.length} of ${S.rows.length}</span></div>
    <div class="card" style="overflow:hidden">${body}</div>`;
  wirePointsSeg(m);
  const qi=$('pq'); qi.oninput=()=>{ view.pq=qi.value; const pos=qi.selectionStart; render(); const n=$('pq'); n.focus(); n.setSelectionRange(pos,pos); };
  m.querySelectorAll('[data-pf]').forEach(b=>b.onclick=()=>{ view.pf=b.dataset.pf; render(); });
  m.querySelectorAll('[data-pr]').forEach(r=>r.onclick=()=>pointsPlayerDrawer(S.rows.find(x=>x.key===r.dataset.pr)));
  m.querySelectorAll('[data-pm]').forEach(r=>r.onclick=()=>pointsMeetingDrawer(P.meetings.find(x=>x.id===r.dataset.pm)));
  if(ro) return; $('ptRules').onclick=pointsRulesDrawer; $('ptMeet').onclick=()=>pointsMeetingDrawer(null); $('ptImport').onclick=pointsImportDrawer; $('ptCsv').onclick=()=>pointsCSV(S);
  const dr=$('ptDrop'); if(dr) dr.onclick=()=>{ if(!confirm('Remove the imported Golf Genius standings? The hub will count only its own tournaments and meetings.')) return; pointsW(y).import=null; persist(); SITE_SIG=null; render(); toast('Import removed'); };
}
function pointsCSV(S){ const lines=[['Rank','Player','Tournaments','Wins','Meetings','Points','Behind']].concat(S.rows.map(r=>[r.rankTxt,r.name,r.tournaments,r.wins,r.meetings,r.points,r.behind])).map(r=>r.map(c=>/[",\n]/.test(String(c))?'"'+String(c).replace(/"/g,'""')+'"':c).join(',')).join('\n');
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([lines],{type:'text/csv'})); a.download=`${orgShort()}-${S.year}-season-points.csv`; a.click(); }
function pointsRulesDrawer(){ const R=pointsRules();
  openDrawer({kicker:'Season points',title:'How the points work',body:pair(field('Points per tournament played','prPlay',R.play,{type:'number'}),field('Points for a win','prWin',R.win,{type:'number',hint:'0 when a win earns nothing extra (the Golf Genius standings count wins but score every tournament the same).'}))+
      pair(field('Points per membership meeting','prMeet',R.meeting,{type:'number'}),field('How many qualify','prTop',R.top,{type:'number',hint:'The Top 50 line. Everyone tied at the line makes it.'}))+field('A line for the website (optional)','prNote',R.note,{type:'textarea',ph:'Points earned in MGA tournaments and at membership meetings decide the field for the Top 50.'}),
    save:()=>{ db.pointsRules={play:fnum('prPlay'),win:fnum('prWin'),meeting:fnum('prMeet'),top:Math.max(1,fnum('prTop')||50),note:fv('prNote')}; SITE_SIG=null; }}); }
/* a meeting: the date, what it was, who signed in */
function pointsMeetingDrawer(mt){ const y=Y(), all=members().filter(m=>m.status!=='Inactive').sort((a,b)=>(a.last||'').localeCompare(b.last||'')||(a.first||'').localeCompare(b.first||'')), on=new Set(mt?mt.attendees||[]:[]);
  const rowsHTML=()=>all.map(m=>`<label class="check pm-row" data-nm="${esc(memberName(m).toLowerCase())}"><input type="checkbox" data-pa="${m.id}"${on.has(m.id)?' checked':''}>${esc(memberName(m))}</label>`).join('');
  openDrawer({kicker:y+' season',title:mt?'Meeting':'Record a meeting',body:pair(field('Date','pmDate',mt?mt.date:todayISO(),{type:'date'}),field('What','pmName',mt?mt.name:'',{ph:'Spring membership meeting'}))+
      `<div class="fld"><span class="lbl">Who signed in — <span id="pmN">${on.size}</span> of ${all.length}</span><input class="inp" id="pmQ" placeholder="Find a name" autocomplete="off" aria-label="Find a name"><div class="pick" id="pmList" style="max-height:300px;overflow:auto;margin-top:6px;padding:4px 0">${rowsHTML()}</div></div><p class="hint">${pointsRules().meeting} points each. A member who is not on the list yet is added from the Members tab first.</p>`,
    wire:()=>{ const list=$('pmList'); list.querySelectorAll('[data-pa]').forEach(c=>c.onchange=()=>{ if(c.checked) on.add(c.dataset.pa); else on.delete(c.dataset.pa); $('pmN').textContent=on.size; });
      $('pmQ').oninput=()=>{ const q=$('pmQ').value.toLowerCase().trim(); list.querySelectorAll('.pm-row').forEach(r=>r.style.display=!q||r.dataset.nm.includes(q)?'':'none'); }; },
    save:()=>{ const date=fv('pmDate'); if(!date){ toast('The date, at least'); return false; } const P=pointsW(y); const rec={id:mt?mt.id:uid(),date,name:fv('pmName')||'Membership meeting',attendees:[...on]}; const i=P.meetings.findIndex(x=>x.id===rec.id); if(i<0) P.meetings.push(rec); else P.meetings[i]=rec; SITE_SIG=null; },
    del:mt?()=>{ const P=pointsW(y); P.meetings=P.meetings.filter(x=>x.id!==mt.id); SITE_SIG=null; }:null,delLabel:'Delete this meeting'}); }
/* a player's line: where the points came from, an adjustment, the link to the member */
function pointsPlayerDrawer(r){ if(!r) return; const y=Y(), P=pointsOf(y), ro=KEYMODE, imp=P.import&&P.import.rows.find(x=>(x.memberId&&x.memberId===r.memberId)||(!x.memberId&&'n:'+pointsKey(x.name)===r.key));
  const cands=q=>{ q=q.toLowerCase().trim(); if(!q) return ''; const seen=new Set(); return members().concat(persons()).filter(p=>{ if(seen.has(p.id)) return false; seen.add(p.id); return memberName(p).toLowerCase().includes(q); }).slice(0,8).map(p=>`<button type="button" data-pk="${p.id}"><span class="av">${initials(p)}</span><b>${esc(memberName(p))}</b><span class="muted" style="margin-left:auto;font-size:12.5px">${membershipOf(p.id)?orgShort()+' member':'directory'}</span></button>`).join('')||'<span class="muted" style="padding:10px 14px;display:block">Nobody matches.</span>'; };
  openDrawer({kicker:`${y} season points · ${r.rankTxt}`,title:r.name,wide:false,body:`<div class="kv"><span class="muted">Points</span><span><b>${r.points}</b> · ${r.tournaments} tournament${r.tournaments===1?'':'s'}${r.wins?` · ${r.wins} win${r.wins===1?'':'s'}`:''}${r.meetings?` · ${r.meetings} meeting${r.meetings===1?'':'s'}`:''}${r.inTop?` · <span class="chip ok">In the top ${pointsRules().top}</span>`:''}</span></div>
      <div class="t fit" style="margin:8px 0 14px">${r.parts.map(p=>`<div class="tr" style="grid-template-columns:minmax(0,1fr) 70px"><div class="cell2"><b>${esc(p.label)}</b><small>${p.kind==='import'?`${p.tournaments} tournament${p.tournaments===1?'':'s'}${p.wins?`, ${p.wins} win${p.wins===1?'':'s'}`:''}${p.dup?' · two Golf Genius rows combined':''}`:p.date?esc(fdate(p.date)):''}</small></div><span class="num r"><b>${p.points>0?'+':''}${p.points}</b></span></div>`).join('')}</div>
      ${r.memberId?`<p class="hint" style="margin-top:0">${r.member?`${esc(orgShort())} member.`:'In the club directory but not a member of the '+esc(orgShort())+'.'}${imp&&!ro?' <button type="button" class="lnk" id="ppUnlink">Not this person?</button>':''}</p>`:`<div class="fld"><span class="lbl">Link to a member</span><input class="inp" id="ppPick" placeholder="Search the members and the directory" autocomplete="off"><div class="pick" id="ppPickL" style="max-height:230px"></div><p class="hint">The Golf Genius name did not match anyone exactly. Pick the person it is; the hub remembers it for this season.</p></div>`}
      ${ro?'':`<div class="fld" style="margin-top:8px"><span class="lbl">Adjust the points</span><div class="frow2"><input class="inp num" id="ppAdj" inputmode="decimal" placeholder="+10 or −20" aria-label="Points"><input class="inp" id="ppNote" placeholder="Why (shown on this line)" aria-label="Why"></div></div>`}`,
    wire:()=>{ const pk=$('ppPick'); if(pk){ const L=$('ppPickL'); pk.oninput=()=>{ L.innerHTML=cands(pk.value); L.querySelectorAll('[data-pk]').forEach(b=>b.onclick=()=>{ if(imp){ imp.memberId=b.dataset.pk; imp.how='hand'; } else { const P2=pointsW(y); P2.adj.push({id:uid(),memberId:b.dataset.pk,points:0,note:'Linked',at:new Date().toISOString()}); } persist(); SITE_SIG=null; closeDrawer(); render(); toast('Linked to '+memberName(personById(b.dataset.pk))); }); }; }
      const ul=$('ppUnlink'); if(ul) ul.onclick=()=>{ imp.memberId=''; imp.how=''; persist(); SITE_SIG=null; closeDrawer(); render(); }; },
    save:ro?null:()=>{ const v=parseFloat(String(fv('ppAdj')).replace('−','-')); if(!v){ return; } if(!r.memberId){ toast('Link the name to a member first'); return false; } pointsW(y).adj.push({id:uid(),memberId:r.memberId,points:v,note:fv('ppNote'),at:new Date().toISOString()}); SITE_SIG=null; },saveLabel:'Save'}); }
/* the Golf Genius export → this season's record */
function pointsImportDrawer(){ const y=Y(), P=pointsOf(y); let parsed=null, fname='';
  openDrawer({kicker:y+' season',title:'Import the Golf Genius standings',wide:true,body:`<p class="hint" style="margin-top:0">Golf Genius → the season points report → export (xlsx or csv). The file carries each player's tournaments, wins and points for the season; every name is matched to a member here. ${P.import?`This replaces the import of ${esc(fdate(P.import.at))}.`:''}</p>
      <div class="fld"><span class="lbl">File</span><input type="file" id="piFile" accept=".xlsx,.xls,.csv"></div>${field('Standings through','piThrough',(P.import&&P.import.through)||'',{type:'date',hint:'The export\'s effective date. Tournaments in the hub dated after this are counted on top of the import; earlier ones are already in it.'})}<div id="piPrev"></div>`,
    wire:()=>{ $('piFile').onchange=async()=>{ const f=$('piFile').files&&$('piFile').files[0]; if(!f) return; fname=f.name; const prev=$('piPrev'); prev.innerHTML='<p class="muted">Reading…</p>';
        try{ parsed=await pointsReadFile(f); }catch(e){ prev.innerHTML=`<p class="warn">${esc(e.message||String(e))}</p>`; parsed=null; return; } if(parsed.error){ prev.innerHTML=`<p class="warn">${esc(parsed.error)}</p>`; parsed=null; return; }
        if(parsed.through&&!fv('piThrough')) $('piThrough').value=parsed.through;
        parsed.rows.forEach(x=>{ const m=pointsMatch(x.name); x.memberId=m&&m.memberId||''; x.how=m?m.how:''; });
        const un=parsed.rows.filter(x=>!x.memberId), dir=parsed.rows.filter(x=>x.how==='directory'), tot=parsed.rows.reduce((a,x)=>a+x.points,0);
        prev.innerHTML=`<div class="kv"><span class="muted">Found</span><span><b>${parsed.rows.length} players</b> · ${tot} points${parsed.combined?` · ${parsed.combined} name${parsed.combined===1?'':'s'} on two rows combined`:''}</span></div>
          <div class="kv"><span class="muted">Matched</span><span><b>${parsed.rows.length-un.length}</b> to a member${dir.length?` (${dir.length} in the club directory but not ${esc(orgShort())} members: ${esc(dir.map(x=>x.name).slice(0,5).join(', '))}${dir.length>5?'…':''})`:''}</span></div>
          ${un.length?`<div class="kv"><span class="muted">Not matched</span><span><span class="chip warn">${un.length}</span> ${esc(un.map(x=>x.name+(x.how==='several'?' (two people with this name)':'')).join(', '))} — import anyway and link them from the list.</span></div>`:''}`; }; },
    save:()=>{ if(!parsed){ toast('Choose the export file first'); return false; } const Pw=pointsW(y); Pw.import={at:new Date().toISOString(),through:fv('piThrough'),source:fname,combined:parsed.combined,rows:parsed.rows.map(x=>({id:uid(),memberId:x.memberId,how:x.how,name:x.name,tournaments:x.tournaments,wins:x.wins,points:x.points,dup:x.dup}))}; SITE_SIG=null; toast(`${parsed.rows.length} players imported`); },saveLabel:'Import'}); }
