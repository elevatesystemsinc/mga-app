/* Battle of the Nines — the nonprofit demo tenant's seed (`botn`). A charity that runs one big day a year: eighteen holes of team golf at
   Walnut Creek Country Club, then a gala that night with the auctions and the raffles. Runs inside the hub (local mode, ?org=club) with the
   app's own functions so every document has the shape the app expects. Two years: the 2026 Battle is complete — the field, the scores, the
   sponsors paid, the gala sold out, the auctions closed, the raffles drawn, the money in — and the 2027 Battle is in planning with sponsors
   pledging, registration open and the first silent-auction items in. Returns what tools/demo/reseed_rest.py loads. */
(async()=>{
  // ---- silence the app's side effects; the hub thinks it is the nonprofit tenant
  persist=()=>{}; render=()=>{}; toast=()=>{}; publishEvent=async()=>{}; openDrawer=o=>{ if(o&&o.save) o.save(); }; window.confirm=()=>true;
  TENANCY=true; TENANT='botn'; TENANT_INFO={slug:'botn',name:'Battle of the Nines',short:'BOTN',kind:'nonprofit',plan:'golf',modules:{golf:true,pos:true,events:true},status:'active'};
  // ---- deterministic randomness
  let S=20261202; const R=()=>{ S|=0; S=S+0x6D2B79F5|0; let t=Math.imul(S^S>>>15,1|S); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  const pick=a=>a[Math.floor(R()*a.length)], rint=(a,b)=>a+Math.floor(R()*(b-a+1)), chance=p=>R()<p, r2=v=>Math.round(v*100)/100;
  const shuffle=a=>{ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(R()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
  const TODAY='2026-12-02', STAFF_EMAIL='demo@battleofthenines.org', DAY26='2026-10-02', DAY27='2027-10-01';
  const addD=(d,n)=>{ const x=new Date(d+'T12:00:00Z'); x.setUTCDate(x.getUTCDate()+n); return x.toISOString().slice(0,10); };
  const ts=(d,hm)=>new Date(d+'T'+(hm||'12:00')+':00-07:00').toISOString();
  const hm=(h,m)=>String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');
  const uuid=()=>crypto.randomUUID();
  const OUT={};

  // ================= the organization's document =================
  CLUB.name='Battle of the Nines'; CLUB.short='BOTN'; CLUB.kind='club'; CLUB.members=[]; CLUB.orgs=[]; CLUB.tournaments=[]; CLUB.activeSeason='2026'; CLUB.seasons={}; CLUB.board=[]; CLUB.surveys=[]; CLUB.companies=[]; CLUB.events=[]; CLUB.staff=[]; CLUB.pos=null; CLUB.fund={events:[],taxId:'',thanks:''};
  CLUB.golf={courses:JSON.parse(JSON.stringify(WCCC_COURSES)),events:[],localScores:{},ratingsVersion:RATINGS_VERSION};
  delete CLUB.migratedAt; delete CLUB.rosterFile; delete CLUB.rosterImportedAt; delete CLUB.billing; delete CLUB.booking; delete CLUB.shifts; delete CLUB.games; CLUB.memberships=[];
  normalize(CLUB,{id:'club',kind:'club',name:CLUB.name,short:CLUB.short});
  // the mark: two nines on a navy roundel, drawn on a canvas; the app icon is the same mark square
  const logo=(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=480; const x=cv.getContext('2d');
    x.fillStyle='#0F2A38'; x.beginPath(); x.arc(240,240,232,0,Math.PI*2); x.fill(); x.lineWidth=12; x.strokeStyle='#C7A13A'; x.beginPath(); x.arc(240,240,214,0,Math.PI*2); x.stroke();
    x.fillStyle='#C7A13A'; x.font='bold 150px Georgia'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('9',175,215); x.fillStyle='#FBFAF5'; x.fillText('9',305,215);
    x.fillStyle='#FBFAF5'; x.font='bold 34px Georgia'; x.fillText('BATTLE OF THE NINES',240,330); x.font='18px Georgia'; x.fillStyle='#C7A13A'; x.fillText('CONTRA COSTA · EST. 2019',240,366);
    return {logo:cv.toDataURL('image/png'),w:480,h:480,at:ts('2026-01-15','10:00')}; })();
  CLUB.brand=logo;
  // ---- people: donors, players, sponsor contacts, volunteers, the board
  const FIRST_M=['James','Michael','Robert','David','William','Richard','Thomas','Mark','Steven','Paul','Kevin','Brian','George','Edward','Ronald','Timothy','Jason','Jeffrey','Ryan','Gary','Nicholas','Eric','Jonathan','Stephen','Scott','Brandon','Gregory','Frank','Raymond','Patrick','Jack','Dennis','Jerry','Tyler','Aaron','Jose','Adam','Nathan','Henry','Zachary','Douglas','Peter','Kyle','Noah','Ethan','Carlos','Luis','Marcus','Derek','Travis'];
  const FIRST_F=['Mary','Patricia','Jennifer','Linda','Elizabeth','Barbara','Susan','Jessica','Karen','Lisa','Nancy','Sandra','Ashley','Emily','Donna','Michelle','Carol','Amanda','Melissa','Deborah','Rebecca','Sharon','Laura','Cynthia','Kathleen','Amy','Angela','Shirley','Anna','Brenda','Pamela','Nicole','Samantha','Katherine','Christine','Helen','Rachel','Carolyn','Janet','Maria','Heather','Diane','Julie','Joyce','Victoria','Kelly','Lauren','Olivia','Grace','Sofia'];
  const LAST=['Anderson','Baxter','Caldwell','Delaney','Ellison','Fairbanks','Gallagher','Hutchins','Ingram','Jamison','Kowalski','Lindqvist','Marchetti','Nakamura','Oakes','Pemberton','Quigley','Rasmussen','Sutherland','Thornton','Underhill','Vasquez','Whitaker','Yamamoto','Zimmerman','Abernathy','Bellamy','Cunningham','Donovan','Esposito','Ferreira','Goldberg','Hernandez','Ivanov','Jenkins','Kline','Lombardi','McDonald','Nguyen','Okafor','Patel','Reyes','Santos','Torres','Valdez','Washington','Xu','Young','Castillo','Brooks','Fischer','Hayes','Kemp','Morales','Novak','Price','Ruiz','Shaw','Tran','Wolfe'];
  const CITIES=[['Walnut Creek',30],['Lafayette',12],['Danville',12],['Alamo',8],['Orinda',7],['Pleasant Hill',8],['Concord',8],['San Ramon',6],['Moraga',4],['Martinez',3],['Oakland',2]];
  const cityPool=CITIES.flatMap(([c,w])=>Array(w).fill(c));
  const STREETS=['Oak Grove Road','Ygnacio Valley Road','Mt. Diablo Boulevard','Castle Rock Road','Tice Valley Boulevard','Rudgear Road','Danville Boulevard','Moraga Road','Happy Valley Road','Olympic Boulevard','Treat Boulevard','Stone Valley Road'];
  const persons=[]; const usedNames=new Set();
  const mkPerson=(first,last,sex,o)=>{ o=o||{}; const id=uuid(); const email=o.email||((first+'.'+last).toLowerCase().replace(/[^a-z.]/g,'')+rint(1,99)+'@example.com');
    const p={id,first,last,email,phone:'(925) 555-'+String(rint(1000,9999)),hcp:o.hcp||'',ghin:o.hcp?String(rint(1000000,9999999)):'',memberNo:'',sex,status:o.status||'Active',joined:o.since||('20'+rint(19,26)+'-'+String(rint(1,12)).padStart(2,'0')+'-'+String(rint(1,28)).padStart(2,'0')),
      address1:(rint(10,2990))+' '+pick(STREETS),city:o.city||pick(cityPool),state:'CA',zip:pick(['94596','94597','94598','94549','94526','94507','94563','94523','94520','94583']),notes:'',tags:o.tags||[],company:o.company||'',title:o.title||'',ctypes:o.ctypes||[]};
    persons.push(p); usedNames.add(first+' '+last); return p; };
  const gen=(sex,o)=>{ let f,l,k=0; do{ f=pick(sex==='M'?FIRST_M:FIRST_F); l=pick(LAST); k++; }while(usedNames.has(f+' '+l)&&k<80); return mkPerson(f,l,sex,o); };
  const hcpOf=()=>{ const h=Math.max(-1,(R()+R()+R()-1.2)*12+12); return h<0?'+'+(-h).toFixed(1):h.toFixed(1); };
  // the people who run it (also the Users list), the board seats
  const CAST=[
    ['Dana','Whitfield','F',{title:'Executive Director',since:'2019-02-01',email:'dana@battleofthenines.org'}],
    ['Marcus','Ellery','M',{title:'Board chair',since:'2019-02-01',email:'marcus@battleofthenines.org',hcp:'8.4'}],
    ['Priya','Natarajan','F',{title:'Treasurer',since:'2020-03-01',email:'priya@battleofthenines.org'}],
    ['Tom','Garrity','M',{title:'Tournament chair',since:'2019-06-01',hcp:'4.1'}],
    ['Elena','Marsh','F',{title:'Gala committee chair',since:'2021-01-15',hcp:'15.2'}],
    ['Jordan','Pike','M',{title:'Event operations',since:'2022-05-01'}],
    ['Sam','Okafor','M',{title:'Registration table',since:'2023-09-01',hcp:'12.0'}],
    ['Beth','Lindqvist','F',{title:'Raffle table',since:'2023-09-01'}],
    ['Rafael','Santos','M',{title:'Board secretary',since:'2020-03-01',hcp:'10.6'}],
    ['Grace','Whitaker','F',{title:'Board member',since:'2021-06-01'}],
    ['Henry','Abernathy','M',{title:'Board member',since:'2019-02-01',hcp:'6.9'}],
    ['Olivia','Reyes','F',{title:'Volunteer coordinator',since:'2022-02-01'}]];
  const cast={}; CAST.forEach(([f,l,s,o])=>{ cast[f+' '+l]=mkPerson(f,l,s,Object.assign({city:'Walnut Creek'},o)); });
  // 210 more: donors and players around Contra Costa County
  for(let i=0;i<210;i++){ const sex=R()<.62?'M':'F'; gen(sex,{hcp:chance(.7)?hcpOf():''}); }
  CLUB.members=persons; const pname=p=>p.first+' '+p.last;
  const golfers=()=>persons.filter(p=>p.hcp);
  CLUB.board=[['Board chair',cast['Marcus Ellery']],['Vice chair',cast['Henry Abernathy']],['Treasurer',cast['Priya Natarajan']],['Secretary',cast['Rafael Santos']],['Executive Director',cast['Dana Whitfield']],['Board member',cast['Grace Whitaker']],['Board member',cast['Tom Garrity']]].map(([role,p])=>({id:uuid(),role,memberId:p.id,term:'2027'}));
  // ---- Users (the nonprofit's "staff"): the board, committees, staff and volunteers with register PINs where they work a table
  const USERS=[['Dana Whitfield','staff','Executive Director','1919'],['Marcus Ellery','board','Board chair',''],['Priya Natarajan','board','Treasurer','2020'],['Rafael Santos','board','Board secretary',''],['Henry Abernathy','board','Board member',''],['Grace Whitaker','board','Board member',''],
    ['Tom Garrity','committee','Tournament chair',''],['Elena Marsh','committee','Gala committee chair',''],['Jordan Pike','manager','Event operations','4411'],['Olivia Reyes','committee','Volunteer coordinator',''],['Sam Okafor','volunteer','Registration table','7001'],['Beth Lindqvist','volunteer','Raffle table','7002']];
  for(const [n,role,title,pin] of USERS){ const p=cast[n]; CLUB.staff.push({id:uuid(),name:n,role,title,depts:[],outlets:[],pin:pin?await pinHash(pin):'',email:p.email&&/battleofthenines/.test(p.email)?p.email:'',active:true}); }
  // ---- companies & households (the CRM): the sponsors, a few vendors, the donor families
  const COS=[['Diablo Valley Bank','Banking'],['Castle Rock Realty','Real estate'],['Lamorinda Orthopedics','Health care'],['Bay Valley Construction','Construction'],['Treat Boulevard Dental','Health care'],['Sierra Pacific Wealth Advisors','Financial services'],['Oakhurst Landscaping','Landscaping'],['Contra Costa Title','Real estate'],['Ygnacio Auto Group','Automotive'],['Walnut Creek Lexus','Automotive'],['Marchetti Family Vineyards','Wine'],['Pleasant Hill Roofing','Construction'],['Crow Canyon Insurance','Insurance'],['Blue Oak Technology','Technology'],['Mt. Diablo Pediatrics','Health care'],['Sunvalley Mortgage','Financial services'],['Lafayette Hardware','Retail'],['Tice Valley Dermatology','Health care'],['Danville Craft Brewing','Food & beverage'],['Golden Gate Printing','Printing'],['Peak Audio Visual','Event services'],['The Cheeseballs','Entertainment'],['Walnut Creek Country Club','Venue'],['Ortiz & Reyes CPAs','Accounting'],['Redwood Capital Partners','Financial services'],['Eastbay Physical Therapy','Health care']];
  const comp={}; COS.forEach(([name,industry])=>{ const c=newCompany(name,'company'); c.industry=industry; c.city=pick(['Walnut Creek','Lafayette','Danville','Concord','Pleasant Hill']); c.state='CA'; c.phone='(925) 555-'+String(rint(1000,9999)); c.website='www.'+name.toLowerCase().replace(/[^a-z]/g,'')+'.com'; c.createdAt=ts('2026-01-20','10:00'); CLUB.companies.push(c); comp[name]=c; });
  const HOUSEHOLDS=[['The Marsh family','Marsh'],['The Abernathy family','Abernathy'],['The Ellery family','Ellery'],['The Cunningham family','Cunningham'],['The Goldberg family','Goldberg'],['The Donovan family','Donovan']];
  HOUSEHOLDS.forEach(([name,last])=>{ const h=newCompany(name,'household'); h.city='Walnut Creek'; h.state='CA'; h.createdAt=ts('2026-01-20','10:00'); CLUB.companies.push(h); comp[name]=h; const head=persons.find(p=>p.last===last&&!p.company)||gen('M',{hcp:hcpOf()}); head.company=h.id; head.ctypes=['Head of household']; head.tags=['donor']; const sp=gen(head.sex==='M'?'F':'M',{}); sp.last=last; sp.company=h.id; sp.ctypes=['Spouse']; });
  const contactFor=(c,title,ctypes,sex)=>{ const p=gen(sex||(R()<.55?'M':'F'),{hcp:ctypes.includes('Golfer')?hcpOf():''}); p.company=c.id; p.title=title; p.ctypes=ctypes; return p; };
  const primary={}; COS.forEach(([name])=>{ const c=comp[name]; primary[name]=contactFor(c,pick(['President','Owner','Managing Partner','CEO','Branch Manager','Marketing Director','Principal']),['Primary contact','Decision maker']); if(chance(.6)) contactFor(c,pick(['Office Manager','Controller','Executive Assistant']),['Billing']); });
  // a few donors are simply donors
  shuffle(persons.filter(p=>!p.company)).slice(0,40).forEach(p=>{ p.tags=['donor']; });

  // ================= point of sale: the Event sales register =================
  CLUB.pos={outlets:[{id:'sales',name:'Event sales',kind:'proshop',item:'other',dept:'club',expos:[],tables:[],menus:[]}],products:[],staff:[],tipFlag:{pct:30,amount:50},closeoutTo:'dana@battleofthenines.org'};
  const PRODUCTS=[['Golf','Mulligan',20],['Golf','Mulligan pack (3)',50],['Golf','Skins game entry',25],['Golf','Beverage cart ticket',8],['Golf','Hole-in-one insurance pool',10],['Merchandise','BOTN polo',65],['Merchandise','BOTN cap',30],['Merchandise','BOTN quarter-zip',85],['Merchandise','Koozie',8],['Merchandise','Logo golf balls (sleeve)',15],['Merchandise','Tumbler',28],['Gala','Signature cocktail',14],['Gala','Wine pull — one pull',25],['Gala','Heads or tails entry',20],['Gala','Parking',10]];
  PRODUCTS.forEach(([cat,name,price])=>CLUB.pos.products.push({id:uuid(),outlet:'sales',cat,name,price,sku:'',taxable:false,svc:false,track:false,stock:0,active:true,mods:[],course:0,route:null,menus:[]}));
  const prodByName=n=>CLUB.pos.products.find(p=>p.name===n);

  // ================= the organization's year: the season's own lines and the treasury =================
  const L=(desc,type,budget,actual)=>({id:uuid(),desc,type,budget,actual});
  const TX=(dir,date,amount,payee,desc,method,memo)=>({id:uuid(),dir,date,amount,payee,desc:desc||payee,link:null,method:method||'ACH / transfer',checkNo:'',memo:memo||''});
  CLUB.seasons['2026']=newSeason(); CLUB.seasons['2027']=newSeason();
  const S26=CLUB.seasons['2026']; S26.dues={amount:0,installments:1}; S26.bankOpening={date:'2026-01-01',amount:61420.18};
  S26.lines=[L('Grants to youth golf programs','Expense',120000,120000),L('Scholarships (First Tee Contra Costa)','Expense',40000,40000),L('Year-round giving (online)','Income',18000,16340),L('Director’s salary & payroll','Expense',68000,62330),L('Insurance','Expense',4200,4140),L('Software, web & bank fees','Expense',3600,3310),L('Office & postage','Expense',2400,1980)];
  S26.txns=[];
  ['2026-01','2026-02','2026-03','2026-04','2026-05','2026-06','2026-07','2026-08','2026-09','2026-10','2026-11'].forEach(ym=>{ S26.txns.push(TX('out',ym+'-01',r2(5600+R()*300),'Payroll','Director’s salary & payroll','ACH / transfer'),TX('in',ym+'-15',r2(900+R()*1800),'Online giving','Year-round giving (online)','Deposit'),TX('out',ym+'-20',r2(240+R()*80),'Flagstick / bank fees','Software, web & bank fees','ACH / transfer')); });
  S26.txns.push(TX('out','2026-03-02',4140,'Crow Canyon Insurance','Annual liability premium','Check'),TX('out','2026-11-14',120000,'Contra Costa Youth Golf Foundation','2026 program grants','Check','Board-approved Nov 10'),TX('out','2026-11-14',40000,'First Tee Contra Costa','2026 scholarships','Check'));
  CLUB.seasons['2027'].lines=[L('Grants to youth golf programs','Expense',150000,0),L('Scholarships (First Tee Contra Costa)','Expense',50000,0),L('Year-round giving (online)','Income',24000,0),L('Director’s salary & payroll','Expense',72000,0),L('Insurance','Expense',4400,0),L('Software, web & bank fees','Expense',3800,0),L('Office & postage','Expense',2400,0)];
  CLUB.seasons['2027'].dues={amount:0,installments:1}; CLUB.seasons['2027'].bankOpening={date:'2027-01-01',amount:0};
  CLUB.fund.taxId='84-3391027'; CLUB.fund.thanks='Thank you for standing with the kids of Contra Costa County. Every dollar you gave goes to youth golf programs and scholarships.';

  // ================= golf: the two tournaments =================
  const idxOf=p=>{ const v=String(p.hcp||'0').trim(); return v.startsWith('+')?-parseFloat(v.slice(1)):parseFloat(v)||0; };
  const scores=[], golfEvents=[];
  const finishEvent=(ev,status,when)=>{ ev.status=status; const pub=publicEvent(ev); golfEvents.push({id:ev.id,slug:ev.slug,public:pub,codes:Object.fromEntries(ev.groups.map(g=>[String(g.code).toUpperCase(),g.id])),updated_at:when,wrap:null});
    const m=golfData().localScores[ev.id]||{}; evPlayers(ev).forEach(({p,grp})=>{ const s=m[p.id]||{}; for(const h in s) scores.push({event_id:ev.id,player_id:p.id,hole:+h,strokes:s[h],group_id:grp?grp.id:null,updated_at:when}); }); };
  const TIERS=[['Presenting sponsor',25000,8,'Name on the event, two hosted tables, two foursomes, remarks from the stage'],['Eagle sponsor',10000,4,'A hosted table, a foursome, logo on everything'],['Birdie sponsor',5000,4,'Four gala seats, a foursome, logo on the screens'],['Cart sponsor',2500,0,'Logo on every cart'],['Lunch sponsor',2000,0,'Logo at the turn and on the lunch'],['Beverage cart sponsor',1500,0,'Logo on the beverage carts'],['Hole sponsor',1000,0,'A sign on the tee']];
  const mkBattle=(o)=>{ const t=newTournament({season:o.year,name:'Battle of the Nines '+o.year,startDate:o.date,days:1,venue:'Walnut Creek Country Club',teamSize:4,entryFee:300});
    Object.assign(t,{status:o.status,skinsFee:0,plannedPlayers:108,budgetBasis:'field',course:'oak',features:Object.assign({},NONPROFIT_FEATURES),placesPaid:3,hcpDiff:0,
      rules:'Four-player scramble, one ball from the best shot.\nTeam handicap 25 / 20 / 15 / 10 % of the course handicaps, low to high — maximum index 24.\nShotgun at 9:00 on the Oak Course; carts assigned by hole.\nMulligans at the registration table: $20 each, three for $50, two per player.\nClosest to the pin on 4 and 14, longest drive on 12, straightest on 17.\nGala doors open at 6:00 in the clubhouse ballroom.',
      payoutNote:'Places are gifts, not cash — every dollar raised goes to the programs. First, second and third by net team score; ties broken on the back nine.',notes:'The eighth Battle. '+(o.year==='2026'?'Sold out at 27 teams.':'Registration opened Nov 15; 27 teams again, sponsors first.'),
      tiers:TIERS.map(([name,amt,spots])=>({id:uuid(),name,amt,spots}))});
    t.fieldQuestions=[{key:uuid(),label:'Shirt size',short:'Shirt',kind:'text'},{key:uuid(),label:'Staying for the gala?',short:'Gala',kind:'yesno'}];
    t.schedule=[{day:0,label:'',items:[{id:uuid(),time:'7:15 AM',event:'Registration & breakfast burritos',notes:'The patio'},{id:uuid(),time:'8:40 AM',event:'Welcome from the board — carts to your hole',notes:''},{id:uuid(),time:'9:00 AM',event:'Shotgun start',notes:'Oak Course'},{id:uuid(),time:'1:30 PM',event:'Lunch & the scoreboard',notes:'Beverage cart sponsors on the lawn'},{id:uuid(),time:'6:00 PM',event:'Gala doors open — cocktails & the silent auction',notes:'Clubhouse ballroom'},{id:uuid(),time:'7:30 PM',event:'Dinner, the program and the live auction',notes:''},{id:uuid(),time:'9:15 PM',event:'Raffle draws · the band',notes:''}]}];
    CLUB.tournaments.push(t); return t; };
  const tierId=(t,n)=>t.tiers.find(x=>x.name===n).id;
  // sponsors: who gave what — the same roster both years, a few new ones in 2027
  const SPON26=[['Diablo Valley Bank','Presenting sponsor'],['Castle Rock Realty','Eagle sponsor'],['Lamorinda Orthopedics','Eagle sponsor'],['Bay Valley Construction','Birdie sponsor'],['Sierra Pacific Wealth Advisors','Birdie sponsor'],['Treat Boulevard Dental','Birdie sponsor'],['Ygnacio Auto Group','Cart sponsor'],['Walnut Creek Lexus','Cart sponsor'],['Marchetti Family Vineyards','Lunch sponsor'],['Danville Craft Brewing','Beverage cart sponsor'],['Oakhurst Landscaping','Hole sponsor'],['Contra Costa Title','Hole sponsor'],['Pleasant Hill Roofing','Hole sponsor'],['Crow Canyon Insurance','Hole sponsor'],['Blue Oak Technology','Hole sponsor'],['Mt. Diablo Pediatrics','Hole sponsor'],['Sunvalley Mortgage','Hole sponsor'],['Lafayette Hardware','Hole sponsor'],['Tice Valley Dermatology','Hole sponsor'],['Ortiz & Reyes CPAs','Hole sponsor'],['Redwood Capital Partners','Hole sponsor'],['Eastbay Physical Therapy','Hole sponsor']];
  const addSponsors=(t,list,paidAll,year)=>list.map(([name,tier],i)=>{ const c=comp[name], pc=primary[name], T=t.tiers.find(x=>x.name===tier); const paid=paidAll||i<Math.floor(list.length*0.45);
    const s={id:uuid(),company:name,companyId:c.id,personId:'',tier:T.name,pledged:T.amt,contact:pname(pc),contactId:pc.id,billing:'',committee:pick(['Marcus Ellery','Tom Garrity','Elena Marsh','Dana Whitfield']),phone:c.phone,email:pc.email,notes:i===0?'Presenting for the fourth year running.':'',payments:paid?[{id:uuid(),amount:T.amt,method:pick(['Check','ACH','Credit card']),date:addD(year+'-0'+rint(4,9)+'-01',rint(0,27)),checkNo:''}]:[]};
    t.sponsors.push(s); pc.tags=[...new Set((pc.tags||[]).concat(['sponsor']))]; return s; });
  // ---- 2026: complete
  const t26=mkBattle({year:'2026',date:DAY26,status:'Complete'}); db=CLUB;
  const sp26=addSponsors(t26,SPON26,true,'2026');
  // the field: 27 foursomes — sponsor teams first (their packages include players), then the paid public
  const pool=shuffle(golfers().filter(p=>!p.company||chance(.5))); let pi=0; const take=()=>pool[pi++];
  let teamNo=0; const fieldTeam=(members,sponsor)=>{ teamNo++; members.forEach(p=>{ t26.field.push({id:uuid(),memberId:p.id,team:teamNo,paid:true,skins:false,answers:{[t26.fieldQuestions[0].key]:pick(['M','L','XL','XXL']),[t26.fieldQuestions[1].key]:chance(.8)?'Yes':'No'},sponsorId:sponsor?sponsor.id:undefined}); p.tags=[...new Set((p.tags||[]).concat(['player']))]; }); };
  sp26.forEach(s=>{ const spots=t26.tiers.find(x=>x.name===s.tier).spots; for(let k=0;k<spots/4;k++){ const c=comp[s.company]; const ms=[primary[s.company]].filter(p=>p.hcp&&k===0).concat(Array.from({length:4},take)).slice(0,4); fieldTeam(ms,s); } });
  while(teamNo<27) fieldTeam(Array.from({length:4},take));
  t26.actuals={entryFees:t26.field.filter(p=>p.paid&&!p.sponsorId).length*300,skins:0,skinsPaid:0};
  // the day's money on the tournament: lunch, carts, gifts, signage — budget and actual
  t26.dayItems=[[{id:uuid(),item:'Green fees & carts (WCCC outing rate)',kind:'Golf',qty:0,unitCost:95,qtyLink:'players',actual:10260,notes:'Invoiced by the club'},{id:uuid(),item:'Breakfast burritos & lunch on the lawn',kind:'Meal',qty:0,unitCost:38,qtyLink:'players',actual:4104,notes:''},{id:uuid(),item:'Tee gifts — BOTN quarter-zip',kind:'Golf',qty:0,unitCost:41,qtyLink:'players',actual:4428,notes:'Golden Gate Printing embroidered'},{id:uuid(),item:'Signage, hole signs & banners',kind:'Prizes',qty:1,unitCost:1850,qtyLink:'',actual:1792,notes:''},{id:uuid(),item:'Hole-in-one insurance',kind:'Prizes',qty:1,unitCost:650,qtyLink:'',actual:650,notes:'$25,000 car on #4'}]];
  t26.perPlayer=[{id:uuid(),desc:'Beverage carts (donated product, labor only)',perPlayer:6,actual:648,notes:''}];
  t26.lines=[L('Mulligans & skins at registration','Income',3200,3690),L('Merchandise at the tent','Income',2500,2810)];
  t26.decisions=[{id:uuid(),text:'Keep the shotgun at 9:00 — the 8:30 start was too dark on #1 last year',done:true},{id:uuid(),text:'Sell the presenting package to one bank, not two',done:true},{id:uuid(),text:'Move registration to the patio in 2027',done:false}];
  // rounds → the scoring event → scores (a scramble: the team's one ball on the captain's card)
  t26.rounds=defaultRounds(t26); t26.rounds.forEach(r=>{ const C=catalogById('scramble'); Object.assign(r,engineFrom(C,4,1)); r.scoring='net'; r.front=r.back=r.format; });
  ensureTournamentScoring(t26); const ev26=roundEvent(t26.rounds[0]); ev26.defaultCourse='oak'; ev26.flights={count:0,names:[]};
  buildGroupsFromField(ev26); ev26.groups.forEach((g,i)=>{ g.course='oak'; g.startHole=1+(i%18); g.teeTime='09:00'; });
  { const pub=publicEvent(ev26), par=courseById('oak').par.M, Lc=golfData().localScores, m=(Lc[ev26.id]={}); eventTeams(pub).forEach(team=>{ const chs=team.members.map(x=>idxOf(personById(x.memberId)||{hcp:'12'})); const q=Math.min(...chs); const under=Math.max(2,Math.round(14-q*0.5-R()*5)); const holes=shuffle([...Array(18).keys()]); const bird=new Set(holes.slice(0,under+1)), bog=new Set(holes.slice(under+1,under+2)); m[team.captain.id]={}; for(let h=1;h<=18;h++){ m[team.captain.id][h]=par[h-1]+(bird.has(h-1)?(h%7===0&&par[h-1]===5?-2:-1):bog.has(h-1)?1:0); } }); }
  finishEvent(ev26,'final',ts(DAY26,'14:05'));
  // the 50/50 at the tournament: tickets by player, locked and drawn at lunch
  { const names=shuffle(t26.field.map(f=>personById(f.memberId))).slice(0,74).map(p=>[p.first,p.last]); const tickets=[]; let no=1; names.forEach((n,ni)=>{ const k=rint(1,5); for(let j=0;j<k;j++){ tickets.push([0,no,ni,no]); no++; } });
    const Rf={file:'5050-battle-2026.xlsx',importedAt:ts(DAY26,'12:40'),tours:['Battle of the Nines 2026'],names,tickets,merges:{},rulings:{},prizes:[Math.round((tickets.length*20)/2/10)*10],draws:[]}; Rf.locked={at:ts(DAY26,'13:20'),fp:await rfFingerprint(Rf)};
    const elig=rfTickets(Rf); const i=Math.floor(R()*elig.length), w=elig[i]; Rf.draws.push({id:uuid(),no:1,prize:Rf.prizes[0],at:ts(DAY26,'13:42'),eligibleTickets:elig.length,eligiblePlayers:new Set(elig.map(x=>x.key)).size,removedTickets:0,rand:Math.floor(R()*4294967296),index:i,ticket:{tour:w.tour,no:w.no,first:w.first,last:w.last,row:w.row},playerKey:w.key,voided:null});
    t26.raffle=Rf; }
  // ---- 2027: planning, registration open since mid-November
  const t27=mkBattle({year:'2027',date:DAY27,status:'Open for signups'});
  const SPON27=SPON26.filter(([n])=>!['Lafayette Hardware','Eastbay Physical Therapy'].includes(n)).concat([['Golden Gate Printing','Hole sponsor'],['Peak Audio Visual','Hole sponsor']]);
  const sp27=addSponsors(t27,SPON27,false,'2027');
  sp27.forEach(s=>sponsorTeamSync(t27,s));   // the packages' seats sit in the field as TBD until the sponsor names its players
  // the presenting sponsor has named one team
  { const s=sp27[0]; const seats=t27.field.filter(f=>f.sponsorId===s.id&&f.tbd).slice(0,4); const ms=[primary[s.company]].filter(p=>p.hcp).concat(shuffle(golfers()).slice(0,4)).slice(0,4); seats.forEach((f,i)=>{ delete f.tbd; f.name=''; f.memberId=ms[i].id; f.answers={}; }); }
  // five paid public teams so far
  { let n=Math.max(0,...t27.field.map(f=>f.team||0)); const pub27=shuffle(golfers().filter(p=>!t27.field.some(f=>f.memberId===p.id))); let k=0; for(let tm=0;tm<5;tm++){ n++; const size=tm===4?2:4; for(let j=0;j<size;j++){ const p=pub27[k++]; t27.field.push({id:uuid(),memberId:p.id,team:n,paid:tm<3,skins:false,answers:{}}); } } }
  t27.actuals={entryFees:t27.field.filter(p=>p.paid&&!p.sponsorId).length*300,skins:0,skinsPaid:0};
  t27.dayItems=[[{id:uuid(),item:'Green fees & carts (WCCC outing rate)',kind:'Golf',qty:0,unitCost:98,qtyLink:'players',actual:0,notes:''},{id:uuid(),item:'Breakfast & lunch on the lawn',kind:'Meal',qty:0,unitCost:40,qtyLink:'players',actual:0,notes:''},{id:uuid(),item:'Tee gifts',kind:'Golf',qty:0,unitCost:42,qtyLink:'players',actual:0,notes:''},{id:uuid(),item:'Signage, hole signs & banners',kind:'Prizes',qty:1,unitCost:1900,qtyLink:'',actual:0,notes:''},{id:uuid(),item:'Hole-in-one insurance',kind:'Prizes',qty:1,unitCost:650,qtyLink:'',actual:0,notes:''}]];
  t27.perPlayer=[{id:uuid(),desc:'Beverage carts (labor)',perPlayer:6,actual:0,notes:''}]; t27.lines=[L('Mulligans & skins at registration','Income',3600,0),L('Merchandise at the tent','Income',2800,0)];
  t27.reg={token:newToken(),status:'open',openedAt:ts('2026-11-15','09:00')}; t27.decisions=[{id:uuid(),text:'Registration on the patio',done:false},{id:uuid(),text:'Ask Walnut Creek Lexus about the hole-in-one car',done:false}];
  t27.rounds=defaultRounds(t27); t27.rounds.forEach(r=>{ const C=catalogById('scramble'); Object.assign(r,engineFrom(C,4,1)); r.scoring='net'; r.front=r.back=r.format; });
  ensureTournamentScoring(t27); const ev27=roundEvent(t27.rounds[0]); ev27.defaultCourse='oak'; ev27.flights={count:0,names:[]}; finishEvent(ev27,'live',ts(TODAY,'08:00'));
  const signupShare={tid:t27.id,org:'club',token:t27.reg.token,status:'open',doc:signupPub(t27),updated_at:ts(TODAY,'07:55')};
  const notIn=golfers().filter(p=>!t27.field.some(f=>f.memberId===p.id)); const e1=shuffle(notIn).slice(0,4), e2=shuffle(notIn.filter(p=>!e1.includes(p))).slice(0,2);
  const signupEntries=[{id:uuid(),org:'club',tid:t27.id,players:e1.map(p=>({memberId:p.id,name:pname(p)})),need:0,answers:{},note:'',at:ts(addD(TODAY,-3),'19:42')},{id:uuid(),org:'club',tid:t27.id,players:e2.map(p=>({memberId:p.id,name:pname(p)})),need:2,answers:{},note:'Pair us with another twosome please',at:ts(addD(TODAY,-1),'08:15')}];

  // ================= fundraising: the gala =================
  const F=fundData();
  const mkGala=(t,o)=>{ const e=fundForTournament(t); Object.assign(e,{kind:'golf',date:t.startDate,time:'18:00',venue:'Walnut Creek Country Club — the clubhouse ballroom',goal:o.goal,status:o.status,descr:'One day, two nines, one night. Eighteen holes of team golf on the Oak Course by day; cocktails, dinner, the silent and live auctions and the raffles that evening in the clubhouse ballroom. Every dollar goes to youth golf programs and scholarships in Contra Costa County.',
      token:newToken()+newToken().slice(0,8),cashierKey:newToken()+newToken().slice(0,8),golfPrizes:'1st · Foursome at Pebble Beach (donated by Castle Rock Realty)\n2nd · Four fitted drivers (Walnut Creek Country Club golf shop)\n3rd · Dinner for eight at the club\nClosest to the pin, #4 and #14 · a wedge each\nLongest drive, #12 · Oakley sunglasses\nStraightest drive, #17 · a dozen Pro V1s'});
    e.tickets=[{id:uuid(),name:'Gala seat',price:250,fmv:95,qty:60,descr:'Cocktail hour, dinner and the program'},{id:uuid(),name:'Couple',price:450,fmv:190,qty:40,descr:'Two seats together'},{id:uuid(),name:'Table of 10',price:250,fmv:95,qty:120,descr:'Priced per seat — a hosted table of ten with your name on it'}];
    e.levels=TIERS.slice(0,3).map(([name,amount,spots,perks])=>({id:uuid(),name,amount,perks}));
    e.tables=Array.from({length:22},(_,i)=>({id:uuid(),name:'Table '+(i+1),seats:10,host:''}));
    e.budget.streams={tickets:45000,sponsors:o.sponsorsPlan,silent:28000,live:55000,raffles:9000,donations:22000};
    e.expenses=[['Venue, dinner & bar (220 guests)',26500,'$95 a head plus the bar'],['Band — The Cheeseballs',6500,''],['Audio visual & lighting — Peak AV',3800,''],['Decor & florals',3200,''],['Printing, program & signage',1800,''],['Auctioneer',2500,''],['Insurance & permits',900,''],['Photographer',1200,''],['Thank-you gifts for sponsors',1500,'']].map(([name,budget,note])=>({id:uuid(),name,budget,actual:0,note,vendorId:/Cheeseballs/.test(name)?comp['The Cheeseballs'].id:/Peak AV/.test(name)?comp['Peak Audio Visual'].id:/Printing/.test(name)?comp['Golden Gate Printing'].id:/Venue/.test(name)?comp['Walnut Creek Country Club'].id:''}));
    return e; };
  const g26=mkGala(t26,{goal:250000,status:'closed',sponsorsPlan:75000});
  // 2026: every expense landed
  g26.expenses.forEach(x=>{ x.actual=r2(x.budget*(0.92+R()*0.14)); });
  // guests: the sponsors' tables, then couples and singles; paddles from 101
  let paddle=100; const guest=(p,ticket,qty,o)=>{ o=o||{}; paddle++; const g={id:uuid(),personId:p?p.id:'',name:p?'':o.name,email:p?p.email:(o.email||''),phone:p?p.phone:'',ticketId:ticket?ticket.id:'',qty,table:o.table||'',paddle,checkedIn:o.checkedIn!==false,notes:o.notes||''}; g26.guests.push(g); if(p) p.tags=[...new Set((p.tags||[]).concat(['guest']))]; return g; };
  const T10=g26.tickets[2], T2=g26.tickets[1], T1=g26.tickets[0]; let ti=0;
  // sponsor tables (included in the package: no ticket, a note)
  sp26.filter(s=>['Presenting sponsor','Eagle sponsor'].includes(s.tier)).forEach(s=>{ const n=s.tier==='Presenting sponsor'?2:1; for(let k=0;k<n;k++){ const tb=g26.tables[ti++]; tb.host=s.company; guest(primary[s.company],null,10,{table:tb.id,notes:s.company+' — table included in the sponsorship'}); } });
  // hosted tables bought outright
  for(let k=0;k<8;k++){ const tb=g26.tables[ti++]; const host=pick(persons.filter(p=>p.tags&&p.tags.includes('donor')&&!g26.guests.some(g=>g.personId===p.id))); tb.host=pname(host); guest(host,T10,10,{table:tb.id}); }
  // couples and singles fill the rest
  const seated=new Set(g26.guests.map(g=>g.personId)); const rest=shuffle(persons.filter(p=>!seated.has(p.id)));
  let ri=0; while(ti<g26.tables.length){ const tb=g26.tables[ti++]; let left=10; while(left>0&&ri<rest.length){ const two=left>=2&&chance(.7); guest(rest[ri++],two?T2:T1,two?2:1,{table:tb.id,checkedIn:chance(.94)}); left-=two?2:1; } }
  // walk-ups at the door, unseated
  for(let k=0;k<6;k++) guest(rest[ri++],T1,1,{});
  // sponsors on the event (the gala's own levels mirror the tournament's top three; the event's sponsor list is the tournament's)
  // silent auction: 26 items, bids from the page (fund_bidders / fund_bids rows), closed at 9:30
  const ITEMS=[['A week in Cabo San Lucas','Seven nights, ocean-view villa, sleeps eight','The Marsh family','Travel',6500,2000],['Pebble Beach — two rounds for two','Caddies included, one night at the Lodge','Castle Rock Realty','Golf',4800,1500],['Giants dugout suite for 12','A home game of your choosing in 2027','Diablo Valley Bank','Sports',5000,1800],['Napa weekend — Marchetti Vineyards','Two nights, a private tasting and a case','Marchetti Family Vineyards','Wine',2400,800],['Warriors courtside pair','Chase Center, 2026–27 season','Redwood Capital Partners','Sports',3200,1200],['Tahoe lakefront, four nights','Sleeps ten, dock and kayaks','The Abernathy family','Travel',3800,1400],['Fitted driver and a lesson','Walnut Creek Country Club golf shop','WCCC golf shop','Golf',900,300],['Chef’s table for eight','Dinner at home, cooked by Chef Ramos','Friends of the Battle','Dining',1800,600],['Private wine cellar tour & dinner','For six, in Orinda','The Goldberg family','Wine',1500,500],['Year of weekly flowers','52 arrangements from Lamorinda Blooms','Lamorinda Blooms','Home',1600,500],['Hawaii — a week on Maui','Wailea condo, sleeps six','The Donovan family','Travel',5200,1800],['Scotty Cameron putter, engraved','Your name on it','Blue Oak Technology','Golf',650,250],['Kids’ summer camp week','Walnut Creek Rec — any session','City of Walnut Creek','Family',700,250],['Catered backyard party for 30','Danville Craft Brewing pours','Danville Craft Brewing','Dining',2200,700],['Oakland A’s — the whole suite','A 2027 home game','Ygnacio Auto Group','Sports',3500,1200],['Teeth whitening & a year of cleanings','Treat Boulevard Dental','Treat Boulevard Dental','Health',1100,350],['Four foursomes — a season at Boundary Oak','Gift certificates','Boundary Oak','Golf',1200,400],['Dermatology year package','Tice Valley Dermatology','Tice Valley Dermatology','Health',1400,450],['Lexus for a weekend + dinner','Walnut Creek Lexus','Walnut Creek Lexus','Experiences',900,300],['Round for four at Olympic Club','Lake Course, hosted','A member','Golf',2000,700],['Mt. Diablo helicopter tour','For three, 45 minutes','Peak AV','Experiences',1500,500],['Ski weekend — Northstar condo','Three nights, January','The Cunningham family','Travel',2600,900],['A year of car washes','Ygnacio Auto Group','Ygnacio Auto Group','Home',600,200],['Cal football — four on the 50','Any 2027 home game','The Ellery family','Sports',800,300],['Golf lessons — six with the head pro','Walnut Creek Country Club','WCCC golf shop','Golf',750,250],['Date night basket','Dinner, a show, a sitter','Mt. Diablo Pediatrics','Experiences',450,150]];
  g26.silent.items=ITEMS.map(([name,descr,donor,category,value,start],i)=>({id:uuid(),no:i+1,name,descr,donor,category,value,start,buyNow:chance(.3)?Math.round(value*1.25/50)*50:0,reserve:Math.round(start*1.1/25)*25})); g26.silent.closesAt=DAY26+'T21:30'; g26.silent.closed=true;
  const bidders=[], bids=[]; const bidderOf=new Map();
  // bidders are the guests who joined on their phones; paddles from 500 (the page's own), and the hub ties them by name
  shuffle(g26.guests).slice(0,58).forEach((g,i)=>{ const p=g.personId?personById(g.personId):null; const b={id:uuid(),fid:g26.id,name:p?pname(p):g.name,phone:p?p.phone:'',email:p?p.email:'',paddle:500+i,created_at:ts(DAY26,hm(18,rint(5,55)))}; bidders.push(b); bidderOf.set(g.id,b); });
  g26.silent.items.forEach(it=>{ const n=rint(0,6); let amt=it.start; const who=shuffle(bidders).slice(0,Math.max(1,n)); for(let k=0;k<n;k++){ amt=Math.round((amt+Math.max(25,it.value*0.05*(0.7+R())))/5)*5; bids.push({id:uuid(),fid:g26.id,item:it.id,bidder:who[k%who.length].id,amount:amt,at:ts(DAY26,hm(18+Math.floor(k/2),rint(0,59)))}); } });
  // live auction: eight lots, sold by paddle from the stage
  const LOTS=[['Scotland — the Open trip for two','Royal Troon tickets, the Old Course, seven nights','Diablo Valley Bank',18000,9000,14500],['Fund-a-scholarship — four years','One full First Tee scholarship, named for you','The board',10000,0,10000],['Augusta — Monday practice round','Two badges, two nights in Aiken','Redwood Capital Partners',9000,5000,8500],['A week on a Sonoma vineyard','The Marchetti guesthouse for eight','Marchetti Family Vineyards',7500,3500,6200],['Dinner for 10 cooked by the Lexus GM','With the wines to match','Walnut Creek Lexus',3500,1500,3100],['Kids’ golf camp for ten — your group','A week at the club, lunch included','Walnut Creek Country Club',4000,1500,3600],['49ers — Levi’s suite for eight','A 2027 home game','Castle Rock Realty',8000,4000,7000],['Name the 9th hole for a year','A plaque on #9 at the 2027 Battle','The board',2500,1000,4200]];
  g26.lots=LOTS.map(([name,descr,donor,value,reserve,hammer],i)=>{ const g=pick(g26.guests.filter(x=>x.qty>=2)); return {id:uuid(),no:i+1,name,descr,donor,value,reserve,sold:{paddle:g.paddle,amount:hammer,at:ts(DAY26,hm(20,10+i*6)),by:'Jordan Pike'}}; });
  // raffles: the golf getaway (locked, drawn), the wine pull, the 50/50 of the night
  const RAFFLES=[['Golf getaway raffle',50,[['Four nights at Pelican Hill with golf',4500],['Callaway Paradym set, fitted',2800],['A year of range balls at WCCC',900]]],['Wine pull',25,[['The cellar — 120 bottles on the wall',0]]],['Heads or tails',20,[['The pot, half to the winner',0]]]];
  for(const [name,price,prizes] of RAFFLES){ const r={id:uuid(),name,price,prizes:prizes.map(([n,v])=>({id:uuid(),name:n,value:v,winner:null})),tickets:[],log:[]}; let from=1; shuffle(g26.guests).slice(0,name==='Wine pull'?70:name==='Heads or tails'?90:46).forEach(g=>{ const q=name==='Golf getaway raffle'?rint(1,6):rint(1,3); r.tickets.push({id:uuid(),paddle:g.paddle,qty:q,from,to:from+q-1,at:ts(DAY26,hm(18+rint(0,2),rint(0,59))),by:'Beth Lindqvist'}); from+=q; });
    const count=r.tickets.reduce((a,t)=>a+t.qty,0); const fp=(await sha256hex(raffleCanon(r))).toUpperCase(); r.locked={at:ts(DAY26,'21:05'),fp,count}; r.log.push({at:r.locked.at,txt:`Locked ${count} tickets · fingerprint ${fp.slice(0,16)}`});
    const drum=[]; r.tickets.forEach(t=>{ for(let n=t.from;n<=t.to;n++) drum.push({n,paddle:t.paddle}); }); const used=new Set();
    r.prizes.forEach((p,i)=>{ let w; do{ w=drum[Math.floor(R()*drum.length)]; }while(used.has(w.n)); used.add(w.n); const g=g26.guests.find(x=>x.paddle===w.paddle); p.winner={at:ts(DAY26,hm(21,15+i*4)),name:g?guestName(g):'Paddle #'+w.paddle,paddle:w.paddle,ticket:w.n}; r.log.push({at:p.winner.at,txt:`Drew ${p.name}: ticket ${w.n}, #${w.paddle} ${p.winner.name}`}); });
    g26.raffles.push(r); }
  // paddle raise: gifts from the room
  const LEVELS=[5000,2500,1000,1000,500,500,500,250,250,250,250,100,100,100,100,100];
  shuffle(g26.guests).slice(0,LEVELS.length).forEach((g,i)=>g26.donations.push({id:uuid(),paddle:g.paddle,amount:LEVELS[i],note:'Paddle raise',at:ts(DAY26,hm(20,50+Math.floor(i/4))),by:'Jordan Pike'}));
  // checkout: most paid that night, a few by check the week after, three still owing
  { const owing=new Map(); const add=(pd,amt)=>owing.set(pd,r2((owing.get(pd)||0)+amt));
    g26.guests.forEach(g=>{ const t=g26.tickets.find(x=>x.id===g.ticketId); if(t) add(g.paddle,t.price*(g.qty||1)); });
    const H={}; bids.sort((a,b)=>b.amount-a.amount).forEach(b=>{ if(!H[b.item]) H[b.item]=b; }); Object.entries(H).forEach(([item,b])=>{ const it=g26.silent.items.find(x=>x.id===item); if(b.amount>=it.reserve){ const bd=bidders.find(x=>x.id===b.bidder); const g=g26.guests.find(x=>bidderOf.get(x.id)===bd); if(g) add(g.paddle,b.amount); } });
    g26.lots.forEach(l=>add(l.sold.paddle,l.sold.amount)); g26.raffles.forEach(r=>r.tickets.forEach(t=>add(t.paddle,t.qty*r.price))); g26.donations.forEach(d=>add(d.paddle,d.amount));
    let k=0; for(const [pd,amt] of owing){ k++; if(amt<=0) continue; if(k%23===0) continue; const late=k%9===0; g26.payments.push({id:uuid(),paddle:pd,amount:amt,method:late?'Check':pick(['Credit card','Credit card','Credit card','Cash','Zelle']),ref:late?'#'+rint(1000,9999):'',at:late?ts(addD(DAY26,rint(4,12)),'10:00'):ts(DAY26,hm(21,30+rint(0,29))),by:late?'Priya Natarajan':'Sam Okafor'}); } }
  // ---- the 2027 gala: planning — sponsors pledging, the first items donated, two RSVPs waiting on the page
  const g27=mkGala(t27,{goal:275000,status:'open',sponsorsPlan:85000});
  g27.silent.items=ITEMS.slice(0,7).map(([name,descr,donor,category,value,start],i)=>({id:uuid(),no:i+1,name,descr,donor,category,value,start,buyNow:0,reserve:Math.round(start*1.1/25)*25})); g27.silent.closesAt=DAY27+'T21:30'; g27.silent.closed=false;
  g27.lots=LOTS.slice(0,3).map(([name,descr,donor,value,reserve],i)=>({id:uuid(),no:i+1,name,descr,donor,value,reserve,sold:null}));
  g27.raffles=[{id:uuid(),name:'Golf getaway raffle',price:50,prizes:[{id:uuid(),name:'Four nights at Pelican Hill with golf',value:4500,winner:null}],tickets:[],log:[]}];
  g27.expenses.forEach(x=>{ if(/Venue/.test(x.name)) x.actual=5000; if(/Band/.test(x.name)) x.actual=1500; });
  { let pd=100; sp27.filter(s=>['Presenting sponsor','Eagle sponsor'].includes(s.tier)).forEach(s=>{ pd++; const tb=g27.tables[g27.guests.length]; tb.host=s.company; g27.guests.push({id:uuid(),personId:primary[s.company].id,name:'',email:primary[s.company].email,phone:'',ticketId:'',qty:10,table:tb.id,paddle:pd,checkedIn:false,notes:s.company+' — table included in the sponsorship'}); });
    shuffle(persons.filter(p=>p.tags&&p.tags.includes('donor'))).slice(0,4).forEach(p=>{ pd++; g27.guests.push({id:uuid(),personId:p.id,name:'',email:p.email,phone:p.phone,ticketId:g27.tickets[1].id,qty:2,table:'',paddle:pd,checkedIn:false,notes:'Early bird'}); }); }
  const rsvps=[{id:uuid(),fid:g27.id,name:'Carla Whitfield',email:'carla.w@example.com',phone:'(925) 555-0142',ticket:g27.tickets[1].id,qty:2,note:'Vegetarian, please',status:'pending',at:ts(addD(TODAY,-2),'20:11')},{id:uuid(),fid:g27.id,name:'Devin Okonkwo',email:'devin.o@example.com',phone:'(925) 555-0177',ticket:g27.tickets[0].id,qty:1,note:'',status:'pending',at:ts(addD(TODAY,-1),'12:48')}];
  F.events=[g26,g27];
  // the published event pages (the rows auction.html reads), with what the cashier sees
  const fundShares=[g26,g27].map(e=>({fid:e.id,token:e.token,cashier_key:e.cashierKey,status:e.status==='closed'?'closed':'open',doc:fundPub(e),priv:fundPriv(e),updated_at:ts(e===g26?addD(DAY26,14):TODAY,'09:00')}));
  // tags people earned: sponsors' contacts already tagged; the volunteers
  ['Sam Okafor','Beth Lindqvist','Olivia Reyes','Jordan Pike'].forEach(n=>{ cast[n].tags=[...new Set((cast[n].tags||[]).concat(['volunteer']))]; });

  // ================= the register on the day: mulligans, skins, merch at the tent; the gala's bar and wine pull =================
  const tickets=[]; const station={id:uuid(),outlet:'sales',kind:'register',expo:null,name:'Registration tent',dept:null,token:newToken(),created_at:ts('2026-09-20','10:00'),revoked_at:null,last_seen:ts(DAY26,'21:40')}; station.key_hash=await sha256hex(station.token);
  const WEIGHT_AM={'Mulligan':5,'Mulligan pack (3)':8,'Skins game entry':4,'Beverage cart ticket':3,'Hole-in-one insurance pool':2,'BOTN polo':2,'BOTN cap':3,'BOTN quarter-zip':1,'Koozie':2,'Logo golf balls (sleeve)':2,'Tumbler':1};
  const WEIGHT_PM={'Signature cocktail':6,'Wine pull — one pull':5,'Heads or tails entry':4,'Parking':2,'BOTN cap':1,'Tumbler':1};
  const pickProd=W=>{ const pool=[]; Object.entries(W).forEach(([n,w])=>{ for(let i=0;i<w;i++) pool.push(prodByName(n)); }); return pick(pool); };
  let num=0; const sale=(d,h,mi,W,who,server)=>{ num++; const lines=Array.from({length:rint(1,3)},()=>{ const p=pickProd(W); return {id:uuid(),pid:p.id,qty:chance(.25)?2:1,svc:false,mods:[],name:p.name,seat:0,fired:false,price:p.price,route:null,course:0,taxable:false}; });
    const subtotal=r2(lines.reduce((a,l)=>a+l.qty*l.price,0)); const method=chance(.62)?'card':'cash'; const created=ts(d,hm(h,mi)), closed=ts(d,hm(h,Math.min(59,mi+2)));
    tickets.push({id:uuid(),outlet:'sales',member_id:who?who.id:null,guest:who?null:'Walk-up',lines,subtotal,svc:0,tax:0,tip:0,total:subtotal,paid:method,status:'closed',acct_item:null,note:'',created_at:created,closed_at:closed,created_by:server,void_at:null,void_reason:null,station:station.id,table_no:null,server,server_id:null,guests:0,updated_at:closed,payments:[{id:uuid(),method,amount:subtotal,tip:0,at:closed,label:method==='card'?'Visa ·'+rint(1000,9999):''}],check_no:checkNoFor(d,num),day:d}); };
  const players26=t26.field.map(f=>personById(f.memberId)).filter(Boolean);
  for(let i=0;i<96;i++) sale(DAY26,7+Math.floor(i/60),rint(0,59)%60,WEIGHT_AM,chance(.8)?pick(players26):null,'Sam Okafor');
  for(let i=0;i<118;i++) sale(DAY26,18+Math.floor(i/45),rint(0,59),WEIGHT_PM,chance(.6)?personById((pick(g26.guests).personId)||'')||null:null,'Beth Lindqvist');
  const cash=r2(tickets.filter(t=>t.paid==='cash').reduce((a,t)=>a+t.total,0));
  const posDays=[{id:uuid(),outlet:'sales',day:DAY26,closed_at:ts(addD(DAY26,1),'09:30'),closed_by:STAFF_EMAIL,cash_sales:cash,cash_counted:cash,notes:'Tent and the gala bar, one drawer.',totals:{tickets:tickets.length,net:r2(tickets.reduce((a,t)=>a+t.total,0))}}];

  // ================= the calendar, the survey, the website, the notices =================
  CLUB.events=[{id:uuid(),name:'Board meeting',dept:'club',date:'2026-12-09',end:'',start:'17:30',finish:'19:00',where:'Diablo Valley Bank, community room',descr:'The 2026 numbers; 2027 sponsorship pricing.',public:false},{id:uuid(),name:'Sponsor appreciation evening',dept:'club',date:'2027-01-21',end:'',start:'18:00',finish:'20:00',where:'Marchetti Family Vineyards',descr:'A thank-you for the 2026 sponsors and the first look at 2027.',public:true},{id:uuid(),name:'Gala committee kickoff',dept:'club',date:'2027-02-04',end:'',start:'12:00',finish:'13:30',where:'Zoom',descr:'',public:false},{id:uuid(),name:'Grant check presentation — Contra Costa Youth Golf',dept:'club',date:'2026-12-16',end:'',start:'16:00',finish:'17:00',where:'Boundary Oak driving range',descr:'The $120,000 grant, with the kids.',public:true}];
  const Q=(type,text,o)=>Object.assign({id:uuid(),type,text,help:'',options:[],left:'',right:'',comment:false},o||{});
  CLUB.surveys=[{id:uuid(),title:'After the Battle — tell us how it went',intro:'Five minutes, anonymous. It shapes next October.',status:'closed',token:newToken(),openedAt:ts('2026-10-06','09:00'),closedAt:ts('2026-11-05','18:00'),createdAt:ts('2026-10-05','14:00'),anonymous:true,
    sections:[{id:uuid(),title:'The golf',intro:'',comments:true,questions:[Q('rating','The day on the course, overall'),Q('rating','Registration and the morning'),Q('yesno','Was a 9:00 shotgun the right time?'),Q('choice','The format next year',{options:['Scramble, as it was','Shamble','Best ball of four','Mix it up each year']})]},
      {id:uuid(),title:'The gala',intro:'',comments:true,questions:[Q('rating','Dinner and the bar'),Q('rating','The silent auction on your phone'),Q('slider','Where should the evening lean?',{left:'Shorter program, more mingling',right:'Longer program, more asks'}),Q('multi','What would you bid on next year?',{options:['Travel','Golf experiences','Sports tickets','Wine & dining','Kids & family']})]},
      {id:uuid(),title:'Coming back',intro:'',comments:true,questions:[Q('yesno','Will you play again in 2027?'),Q('rating','How well do we tell you where the money goes?'),Q('text','One thing you would change about the Battle')]}]}];
  const surveyShares=[], surveyResponses=[];
  { const sv=CLUB.surveys[0]; surveyShares.push({sid:sv.id,org:'club',token:sv.token,status:sv.status,doc:surveyPub(sv),updated_at:sv.closedAt}); const days=[]; for(let d='2026-10-06'; d<='2026-11-04'; d=addD(d,1)) days.push(d);
    for(let i=0;i<61;i++){ const ans={}; sv.sections.forEach(sec=>{ sec.questions.forEach(q=>{ if(q.type==='rating') ans[q.id]=String(rint(6,10)); else if(q.type==='slider') ans[q.id]=String(rint(2,8)); else if(q.type==='yesno') ans[q.id]=chance(.82)?'Yes':'No'; else if(q.type==='choice') ans[q.id]=pick(q.options); else if(q.type==='multi') ans[q.id]=shuffle(q.options).slice(0,rint(1,3)).join('|'); else if(q.type==='text'&&chance(.5)) ans[q.id]=pick(['More shade at registration','Start the live auction earlier','Loved the paddle raise','Tee gifts were great','A kids’ table at the gala','Keep the band']); }); if(chance(.3)) ans['sec:'+sec.id]=pick(['Great day.','Thank you for all you do.','The lunch line was long.','Best one yet.']); }); surveyResponses.push({sid:sv.id,org:'club',answers:ans,day:pick(days.slice(0,i<40?12:30))}); } }
  CLUB.site={on:true,hosts:'',year:'',tagline:'One day. Two nines. Every dollar to the kids.',about:'Battle of the Nines is a volunteer-run 501(c)(3) in Contra Costa County. One day a year we fill Walnut Creek Country Club with 27 foursomes, then fill the ballroom that night — and everything the day raises goes to youth golf programs and scholarships in our county.\n\nSince 2019 the Battle has put more than $900,000 into junior golf: First Tee scholarships, equipment for school teams, and the summer camps that put a club in a kid’s hands for the first time.\n\nPlay, sponsor, bid, or just come for dinner. The board, the committee and every volunteer are here because of what Saturday mornings on a range do for a ten-year-old.',email:'hello@battleofthenines.org',phone:'(925) 555-0199',sections:{board:true,events:true,calendar:true,documents:true,members:false,join:false},boardEmails:false,docs:[],extra:[{id:uuid(),date:'2027-01-21',time:'6:00 pm',name:'Sponsor appreciation evening',where:'Marchetti Family Vineyards',note:'A thank-you for the 2026 sponsors'},{id:uuid(),date:'2027-05-15',time:'',name:'Sponsorship deadline for logo placement',where:'',note:'Logos on carts, signs and the program'}]};
  const orgSite={org:'club',status:'on',hosts:[],doc:sitePub(),updated_at:ts(TODAY,'09:05')};
  const SIG={name:'Dana Whitfield',title:'Executive Director',org:'Battle of the Nines',phone:'(925) 555-0199',email:'dana@battleofthenines.org'};
  const notice=(subject,at,n,kind,extra)=>Object.assign({id:uuid(),org:'club',kind:kind||'email',subject,html:`<p>${subject}</p>`,text:subject,audience:{kind:'all',label:'Everyone with an e-mail'},to_count:n,sent:n-(extra&&extra.failed||0),failed:extra&&extra.failed||0,errors:null,signature:SIG,sent_by:STAFF_EMAIL,sent_name:'Dana Whitfield',created_at:at,channels:kind==='email+sms'?['email','sms']:['email'],results:{email:{sent:n-(extra&&extra.failed||0),failed:extra&&extra.failed||0,errors:[]}},sms_text:null,band_text:null},extra||{});
  const notices=[notice('Save the date — the 2026 Battle of the Nines, Friday, October 2',ts('2026-04-14','10:12'),231),notice('Two weeks out: your tee gift size, the gala menu and parking',ts('2026-09-18','16:40'),214,'email',{failed:3}),notice(`Thank you — ${fmt(Math.round(fundTotals(g26).raised/1000)*1000)} for the kids, and the photos`,ts('2026-10-07','09:30'),238,'email',{failed:2}),notice('2027 sponsorships are open — the presenting package is spoken for',ts('2026-11-12','11:05'),64,'email',{audience:{kind:'picked',label:'Sponsor contacts'}}),notice('Registration for the 2027 Battle is open',ts('2026-11-15','09:30'),226,'email+sms',{sms_text:'BOTN: Registration for the 2027 Battle of the Nines is open — 27 teams, first come. Sign up: battleofthenines.org/register',results:{email:{sent:226,failed:1,errors:[]},sms:{sent:88,skipped:138,failed:0}}})];

  // ================= finish =================
  const stamp=d=>{ d._rev=1; d._w=CLIENT; d._at=Date.now(); return d; };
  const RES26=tournamentResults(t26,'net');
  normalize(CLUB,{id:'club',kind:'club',name:CLUB.name,short:CLUB.short}); CLUB.golf.localScores={};
  OUT.docs={club:stamp(CLUB)};
  OUT.golfEvents=golfEvents; OUT.scores=scores; OUT.tickets=tickets; OUT.stations=[station]; OUT.posDays=posDays;
  OUT.fundShares=fundShares; OUT.fundBidders=bidders; OUT.fundBids=bids; OUT.fundRsvps=rsvps;
  OUT.signupShare=signupShare; OUT.signupEntries=signupEntries; OUT.surveyShares=surveyShares; OUT.surveyResponses=surveyResponses; OUT.notices=notices; OUT.orgSites=[orgSite];
  const S26t=fundTotals(g26); const R26=RES26;
  OUT.summary={people:persons.length,companies:CLUB.companies.length,users:CLUB.staff.length,products:CLUB.pos.products.length,tournaments:CLUB.tournaments.length,field26:t26.field.length,field27:t27.field.length,tbd27:t27.field.filter(f=>f.tbd).length,golfEvents:golfEvents.length,scores:scores.length,guests26:g26.guests.length,items26:g26.silent.items.length,bidders:bidders.length,bids:bids.length,lots:g26.lots.length,raffles:g26.raffles.length,donations:g26.donations.length,payments:g26.payments.length,raised26:S26t.raised,collected26:S26t.collected,net26:S26t.net,results26:(R26.rows||R26.list||R26.units||[]).slice(0,3).map(u=>[u.name,u.pos||u.place||u.flightPos,u.value||u.net||u.total]),final26:R26.final,tickets:tickets.length,surveyResponses:surveyResponses.length,notices:notices.length};
  return OUT;
})()
