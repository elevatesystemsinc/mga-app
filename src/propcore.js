/* ============ Proposals — the shared core (hub + proposal.html): pricing, the published copy's PDFs, the agreement ============
   Pure: nothing here reads the database. `propPrice(deal, lib, T)` prices a proposal's lines for a contract length;
   `proposalPDF(pub, crest)` and `agreementPDF(pub, crest)` draw the two documents from the published copy `pub`
   (the same object the client's page reads), in the look of Flagstick's own agreements: a navy cover with the crest,
   ivory pages under a navy band, Cormorant headings, gold rules, navy-headed tables. */
const PR_TERMS=[12,24,36], PR_NOTICE={12:30,24:60,36:90};
const PR_SEGMENTS=[['club','Club'],['course','Course'],['organization','Organization'],['nonprofit','Nonprofit'],['golf','Golf']];
const prN=v=>Math.round((parseFloat(v)||0)*100)/100;
const prMoney=v=>{ const x=prN(v), w=Math.abs(x)%1<0.005; return (x<0?'−$':'$')+Math.abs(x).toLocaleString('en-US',{minimumFractionDigits:w?0:2,maximumFractionDigits:w?0:2}); };
const prDate=iso=>iso?new Date(String(iso).slice(0,10)+'T12:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}):'';
const prPer=ev=>ev==='year'?'per year':ev==='month'?'per month':'';
const prAddMonths=(iso,n)=>{ if(!iso) return ''; const d=new Date(String(iso).slice(0,10)+'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth()+n); return d.toISOString().slice(0,10); };
const prLastOfMonth=(iso,n)=>{ if(!iso) return ''; const d=new Date(String(iso).slice(0,10)+'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth()+n,0); return d.toISOString().slice(0,10); };
const prTermPrice=(src,T)=>{ const tp=src&&src.term_prices; if(tp&&tp[T]!=null&&tp[T]!=='') return prN(tp[T]); return prN(src&&src.unit_price); };
/* a bundle's list price for a term: its own (fixed) or its items' prices less its discount (sum) */
function prBundleList(b,lib,T){ if(b.price_mode!=='sum') return prTermPrice(b,T); const sum=(b.items||[]).reduce((a,x)=>{ const it=(lib.items||[]).find(i=>i.code===x.code); return a+(it?prTermPrice(it,T)*(parseFloat(x.qty)||1):0); },0); return prN(sum*(1-(parseFloat(b.discount_pct)||0)/100)); }
/* what a line is made of, for the scope tables: [{name, bullets}] and the extra bullets the price covers */
function prParts(line,lib){ if(line.type==='bundle'){ const b=(lib.bundles||[]).find(x=>x.code===line.code); if(!b) return {parts:[],also:[],packages:[],fits:''}; const parts=(b.items||[]).map(x=>{ const it=(lib.items||[]).find(i=>i.code===x.code); return it?{name:it.name+((parseFloat(x.qty)||1)>1?' × '+x.qty:''),bullets:(it.includes&&it.includes.length?it.includes:[it.descr].filter(Boolean))}:null; }).filter(Boolean);
    const packs=new Set(b.packages||[]); (b.items||[]).forEach(x=>{ const it=(lib.items||[]).find(i=>i.code===x.code); (it&&it.packages||[]).forEach(p=>packs.add(p)); }); return {parts,also:b.includes||[],packages:[...packs],fits:b.fits||''}; }
  const it=(lib.items||[]).find(x=>x.code===line.code); return {parts:[],also:(it&&it.includes)||[],packages:(it&&it.packages)||[],fits:''}; }
/* the money for a contract length T. deal = {lines:[{id,type bundle|item|custom,code,name,detail,qty,every,price,disc_pct,taxable}], promos:[…]} */
function propPrice(deal,lib,T){
  const promos=(deal.promos||[]), lines=[]; let monthly=0,listMonthly=0,once=0,onceList=0;
  (deal.lines||[]).forEach(L=>{ const src=L.type==='bundle'?(lib.bundles||[]).find(b=>b.code===L.code):L.type==='item'?(lib.items||[]).find(i=>i.code===L.code):null;
    const every=L.every||(src?(src.recurring?(src.every==='year'?'year':'month'):'once'):'once'), rec=every!=='once', qty=parseFloat(L.qty)||1;
    const list=(L.price!=null&&L.price!=='')?prN(L.price):src?(L.type==='bundle'?prBundleList(src,lib,T):prTermPrice(src,T)):0;
    let net=list; const why=[];
    if(rec){ const card=promos.find(p=>p.prices&&p.prices[L.code]&&(p.prices[L.code][T]!=null||p.prices[L.code]['0']!=null)); if(card&&(L.price==null||L.price==='')){ const cp=card.prices[L.code]; net=prN(cp[T]!=null?cp[T]:cp['0']); if(net!==list) why.push(card.name+' pricing'); }
      promos.forEach(p=>{ if(p===card) return; const pct=parseFloat(p.rec_pct)||0; if(pct>0){ net=net*(1-pct/100); why.push(p.name+' '+pct+'%'); } }); }
    else if(L.type==='custom'?!!L.setup:(L.type==='bundle'||(src&&src.kind==='setup'))) promos.forEach(p=>{ const pct=parseFloat(p.once_pct)||0; if(pct>0){ net=net*(1-pct/100); why.push(pct>=100?p.name+': waived':p.name+' '+pct+'%'); } });
    const d=parseFloat(L.disc_pct)||0; if(d>0){ net=net*(1-d/100); why.push(d>=100?'Waived':d+'% discount'); }
    net=prN(net); const P=prParts(L,lib);
    const row={id:L.id,type:L.type,code:L.code||'',bundle_id:L.type==='bundle'&&src?src.id:null,catalog_id:L.type==='item'&&src?src.id:null,name:L.name||(src&&src.name)||'',detail:L.detail||'',qty,every,recurring:rec,list,net,why:why.join(' · '),taxable:!!(L.taxable||(src&&src.taxable)),unit:(src&&src.unit)||'',parts:P.parts,also:P.also,packages:P.packages,fits:P.fits};
    lines.push(row); const k=every==='year'?1/12:1; if(rec){ monthly+=net*qty*k; listMonthly+=list*qty*k; } else { once+=net*qty; onceList+=list*qty; } });
  monthly=prN(monthly); listMonthly=prN(listMonthly); once=prN(once); onceList=prN(onceList);
  const freeM=Math.max(0,...promos.map(p=>parseInt(p.free_months)||0),0), intro=promos.find(p=>(parseFloat(p.intro_pct)||0)>0&&(parseInt(p.intro_months)||0)>0);
  const free=prN(freeM*monthly), introV=intro?prN(Math.max(0,(parseInt(intro.intro_months)||0)-0)*monthly*(parseFloat(intro.intro_pct)||0)/100):0;
  const tcv=prN(monthly*T-free-introV+once), savings=prN((listMonthly-monthly)*T+(onceList-once)+free+introV);
  return {months:T,notice:(deal.notice&&deal.notice[T])||PR_NOTICE[T]||30,lines,monthly,yearly:prN(monthly*12),listMonthly,once,onceList,freeMonths:freeM,free,intro:intro?{pct:parseFloat(intro.intro_pct)||0,months:parseInt(intro.intro_months)||0,name:intro.name,value:introV}:null,tcv,savings};
}

/* ---------- the agreement: plain text, one clause a line ("Head. Text"), # starts a section, [flag] keeps a line only when it applies ---------- */
const AGREEMENT_TEXT=`# Parties and structure
Parties. This Services Agreement (the “Agreement”) is between Flagstick LLC, a Texas limited liability company (“Flagstick”), and {client} (“Client”). It takes effect on the date Client accepts Order {number} (the “Effective Date”).
What makes up the Agreement. The Agreement is the Order (the accepted proposal, with its fees, term and promotional pricing), these terms, Schedule A (Platform and services) and Schedule B (Fees). If they conflict, the Order controls, then the Schedules, then these terms.
Definitions. “Platform” means Flagstick’s hosted software and all updates to it, including Client’s hub, its public pages and its documentation. “Services” means access to the Platform, the professional services in the Order and support. “Fees” means the amounts in Schedule B. “Client Data” means all data that Client, its users, members and guests enter into or generate in the Platform.
# The Services
Platform access. During the term Flagstick grants Client a non-exclusive right for its staff, members and public users to access and use the Platform for Client’s own operations.
What is included. Schedule A describes the Services. The recurring Fee is a flat fee. Flagstick does not charge by module, user, register, device, member, tournament or event.
Updates. Flagstick may update the Platform. Updates and new features within the functions in Schedule A are included in the recurring Fee. Flagstick will not remove or materially reduce a function Client uses without at least 90 days’ notice and an equivalent replacement.
Use rules. Client will not, and will not allow others to: (a) copy, resell or sublicense the Platform; (b) reverse engineer it, except where the law permits this despite the restriction; (c) test or probe its security without Flagstick’s written consent; (d) use it to send unlawful messages or messages the recipient has not agreed to receive; or (e) use it in violation of law.
Subcontractors. Flagstick may use subcontractors and service providers, including its help desk partner and hosting providers. Flagstick remains responsible for their work.
# Getting started
Implementation. Flagstick will carry out the set-up described in the Order. Each party will name a project lead with authority to make day-to-day decisions.
Go-live. The go-live date is the date both project leads confirm in writing, including by e-mail, that Client has started production use. Target dates are estimates that depend on timely data, decisions and access from Client.
Client’s part. Client will provide timely data exports, decisions and staff time for training. Client is responsible for its own hardware, network and internet service, and for its contracts with its current vendors.
# Term and renewal
Term. The initial term is {term} months, starting on {start}.
Renewal. At the end of the initial term and of each renewal term, the Agreement renews for a further term of the same length. It does not renew if Client gives written notice of non-renewal at least {notice} days before the term ends. Flagstick will send Client a written reminder of each renewal at least 90 days before the term ends.
[optout] Opt-out. Client may end the Agreement for any reason, or for no reason, by written notice on or before the last day of month {optout} of the initial term. Client pays the Fees through the end date. No termination fee or other charge applies, and fees that were waived stay waived.
Termination for cause. Either party may end the Agreement by written notice if the other party materially breaches it and does not cure the breach within 30 days after written notice describing it. For non-payment of undisputed Fees, the cure period is 15 days.
When the Agreement ends. Flagstick will keep Client Data available for export for 60 days after the end date and will deliver a complete export on request within 10 business days, at no charge. Flagstick will delete Client Data within 30 days after the export period, and from backups within a further 90 days, unless the law requires Flagstick to keep it.
Suspension. Flagstick may suspend access if undisputed Fees are more than 30 days overdue and Client has not paid within 10 days after written notice of suspension.
# Fees and payment
Fees. Client will pay the Fees in Schedule B.
[lock] Price lock. Flagstick will not increase the recurring Fee in the initial term or in any renewal term, for as long as the Agreement remains in effect. No annual escalator, inflation adjustment or renewal uplift applies.
[rise] Annual adjustment. The recurring Fee rises by {escalator}% on each anniversary of the start date.
[fixed] Fixed for the term. The recurring Fee is fixed for the initial term. For a renewal term, Flagstick may change it only by stating the new Fee in the renewal reminder.
Invoicing and payment. Flagstick invoices the recurring Fee {billing} in advance, and one-time Fees when the Order is accepted. Invoices are due {net} days after the invoice date.
Late payment and disputes. Undisputed amounts more than 30 days overdue bear interest at 1% per month, or at the highest rate the law allows if that is lower. Client will notify Flagstick of a good-faith invoice dispute within 30 days after the invoice date and will pay the undisputed part on time.
Taxes. Fees do not include sales, use or similar taxes. Flagstick will add the taxes that apply to its invoices unless Client gives Flagstick a valid exemption certificate.
No other charges. Flagstick charges no per-user, per-device, per-transaction, upgrade, support or training fees for the Services, other than those stated in Schedule B or in a written order.
# Integrated Payments
How payments work. Card and ACH payments in the Platform are processed by the licensed third-party processor that Flagstick designates, on Client’s own merchant account. Funds settle from the processor directly to Client’s bank account. Flagstick does not receive, hold or transmit Client’s funds and is not a party to any payment transaction.
Card and bank data. Card and bank account details are entered on the processor’s hosted forms and certified devices. Flagstick does not receive or store full card numbers or bank account numbers. Client is responsible for refunds, chargebacks and payer disputes on its merchant account.
Flagstick’s compensation. Flagstick charges no gateway, integration or per-transaction fee of its own. Flagstick receives a share of the processor’s revenue from Client’s processing. That share is part of the rates the processor quotes and is not an additional charge to Client.
# Support and service levels
Support. The help desk is open from 7:00 a.m. to 9:00 p.m. Central time, every day. An emergency line answers Severity 1 incidents at any hour.
Response targets. Severity 1 (the Platform is down, or a core operation cannot run): first response within 30 minutes at any hour, and a target of 4 hours to restore service or provide a workaround. Severity 2 (a core function is impaired with no reasonable workaround): 2 hours during help desk hours, and 1 business day. Severity 3 (a function does not work as documented and a workaround exists): 1 business day, and 5 business days or the next release. Severity 4 (a question, a settings change or a request): 2 business days.
Availability. Flagstick will keep the Platform available at least 99.9% of each calendar month. Maintenance announced at least 72 hours ahead and performed between 1:00 a.m. and 5:00 a.m. Central time, problems in Client’s own hardware or network, and outages of third-party services do not count as unavailable time.
Service credits. If availability for a month is below 99.9%, Client may request a credit against that month’s recurring Fee within 30 days after the month ends: 5% below 99.9%, 10% below 99.5% and 25% below 99.0%. Client may end the Agreement on 30 days’ written notice if availability is below 99.0% in any two months of a rolling six-month period.
# Client’s responsibilities
Operations. Client runs its own operations and events. Client remains responsible for its licences, for tax collection and remittance, for its employment obligations, for its agreements with members, sponsors, venues and vendors, and for the accuracy of the data, prices and charges it enters.
Messaging consent. Client will obtain the consents the law requires before it e-mails or texts people through the Platform. The Platform records opt-ins and honors opt-outs.
Games, raffles and auctions. The Platform includes tools that record side games, Calcutta auctions, raffles and auctions. These are record-keeping tools. Flagstick does not operate, sponsor, hold stakes for or take a share of any of them. Client decides whether to use them and is responsible for compliance with the laws that apply.
No professional advice. The Platform is not a general ledger, payroll or tax-filing system. Flagstick does not provide accounting, tax or legal advice.
# Data, security and privacy
Ownership. Client owns all Client Data. Flagstick receives no rights in Client Data except those stated in this Agreement.
Flagstick’s use. Flagstick will use Client Data only to provide and support the Services, to meet its legal obligations, and as Client instructs in writing. Flagstick will not sell Client Data and will not use it to market to Client’s members, sponsors or guests. Flagstick may create and use statistics that are aggregated and de-identified.
Export at any time. Client may export Client Data from the Platform at any time, in standard formats, at no charge.
Security. Flagstick will maintain administrative, technical and physical safeguards appropriate to the sensitivity of Client Data. They include encryption in transit and at rest, access limited by role, logical separation from every other customer’s data, and daily backups.
Security incidents. Flagstick will notify Client without undue delay, and in any case within 72 hours, after it confirms unauthorized access to or loss of Client Data. Flagstick will describe what happened, the data affected and the steps taken.
Privacy. For the personal data of Client’s members, contacts and guests, Client is the controller and Flagstick is its processor. Each party will comply with the privacy laws that apply to it.
# Confidentiality and intellectual property
Confidentiality. Each party will use the other party’s non-public information only to perform or receive the Services. It will protect that information with at least reasonable care and share it only with employees, contractors and advisors who need it and are bound to keep it confidential. Client’s confidential information includes Client Data. Flagstick’s includes the Platform’s non-public features, its roadmap and the pricing in this Agreement. These obligations last for the term of this Agreement and for five years afterward.
Flagstick’s property. Flagstick owns the Platform, its documentation and all improvements to them, including anything it builds at Client’s request. This Agreement grants Client a right of use and does not transfer ownership.
Client’s brand. Client grants Flagstick a non-exclusive licence to use Client’s names, logos and marks to brand Client’s hub, pages, statements and documents.
Feedback. Flagstick may use suggestions and feedback from Client to improve the Platform, without restriction or payment.
[program] # {promo} program
[program] What Client receives. {perks}
[program] What Client gives. {duties}
[program] Limits. Nothing in this section requires Client to disclose its confidential information or to say anything it does not believe. Client may decline a particular request for good reason. Flagstick will issue no press release about Client without Client’s written approval.
# Warranties, indemnification and liability
Warranties. Each party warrants that it has the authority to enter into this Agreement. Flagstick warrants that the Platform will perform materially as described in Schedule A, that it will perform its services in a professional and workmanlike manner, and that it has the rights it needs to provide the Platform. If the Services do not meet this warranty, Flagstick will correct the failure at no charge.
Disclaimer. Except as stated in this Agreement, Flagstick makes no other warranties, express or implied, including any implied warranty of merchantability, fitness for a particular purpose or non-infringement. Flagstick does not warrant that the Platform will be uninterrupted or error-free.
Indemnification. Flagstick will defend Client against any third-party claim that the Platform infringes a United States patent, copyright or trademark, or misappropriates a trade secret, and will pay the damages and costs finally awarded. Client will defend Flagstick against any third-party claim that arises from Client Data, from Client’s instructions violating the law or a third party’s rights, or from Client’s operations and events.
Excluded damages. Neither party is liable to the other for lost profits, lost revenue, loss of goodwill, or indirect, incidental, consequential, special or punitive damages arising out of this Agreement.
Cap. Each party’s total liability arising out of this Agreement is limited to the Fees paid and payable in the 12 months before the event that gave rise to the claim. For a breach of the data, security and confidentiality terms, the limit is three times those Fees. These limits do not apply to Client’s obligation to pay Fees, to a party’s indemnification obligations, or to fraud, gross negligence or willful misconduct.
# General terms
Governing law and disputes. Texas law governs this Agreement. The parties will first try to resolve a dispute through their day-to-day contacts, then through their senior executives, and then by mediation in Tarrant County, Texas. After that, either party may bring the dispute in the state or federal courts located in Tarrant County, Texas.
Notices. Notices must be in writing and sent by e-mail to the address each party gives on the Order. A notice of breach, termination or non-renewal must also be sent by nationally recognized courier or certified mail within three business days.
Assignment. Neither party may assign this Agreement without the other party’s written consent, which will not be unreasonably withheld. Either party may assign it without consent to an affiliate, or to a successor in a merger, acquisition or sale of substantially all of its business.
Force majeure. Neither party is liable for a delay or failure caused by an event beyond its reasonable control. This does not excuse an obligation to pay money.
Independent contractors. The parties are independent contractors. Neither is the agent, partner or employee of the other.
Entire agreement. This Agreement is the entire agreement between the parties on its subject. It replaces all earlier proposals, demonstrations and discussions. An amendment or waiver must be in writing and signed by both parties. If a court finds a term unenforceable, the rest of this Agreement stays in effect.
Electronic acceptance. This Agreement may be accepted and signed electronically. Acceptance of the Order by an authorized representative of Client on Flagstick’s proposal page is Client’s signature.`;
/* the sections that apply to this proposal, tokens filled: [{h, clauses:[{h, t}]}] */
function agreementSections(pub,text){
  const promo=(pub.promos||[]).find(p=>(p.perks&&p.perks.length)||(p.duties&&p.duties.length)), lock=!!pub.lock, esc=parseFloat(pub.escalator_pct)||0;
  const flags={optout:(+pub.optout_months||0)>0,lock,rise:!lock&&esc>0,fixed:!lock&&!esc,program:!!promo};
  const list=a=>(a||[]).map((x,i)=>'('+(i+1)+') '+String(x).replace(/[.;]\s*$/,'')).join('; ')+'.';
  const tok={client:pub.client&&pub.client.legal||pub.client&&pub.client.name||'Client',number:pub.number||'',term:pub.term||12,start:pub.start_on?prDate(pub.start_on):'the go-live date',notice:(pub.terms||[]).filter(t=>t.months===pub.term).map(t=>t.notice)[0]||PR_NOTICE[pub.term]||30,optout:pub.optout_months||'',escalator:esc,billing:pub.billing==='year'?'once a year':'monthly',net:pub.net_days!=null?pub.net_days:30,promo:promo?promo.name:'',perks:promo?list(promo.perks):'',duties:promo?list(promo.duties):''};
  const fill=s=>s.replace(/\{(\w+)\}/g,(m,k)=>tok[k]!=null?String(tok[k]):m), out=[];
  String(text||AGREEMENT_TEXT).split('\n').forEach(raw=>{ let s=raw.trim(); if(!s) return; const f=s.match(/^\[(\w+)\]\s*/); if(f){ if(!flags[f[1]]) return; s=s.slice(f[0].length); }
    if(s[0]==='#'){ out.push({h:fill(s.replace(/^#+\s*/,'')),clauses:[]}); return; } if(!out.length) out.push({h:'Terms',clauses:[]});
    const i=s.indexOf('. '); out[out.length-1].clauses.push(i>0&&i<70?{h:fill(s.slice(0,i+1)),t:fill(s.slice(i+2))}:{h:'',t:fill(s)}); });
  return out.filter(x=>x.clauses.length);
}
/* the default steps from signature to live, by kind of client */
const PROP_STEPS={
  club:[['Kickoff and discovery','Within 5 business days after signing','Holds a discovery workshop. Reviews billing rules, outlets, facilities, hardware and current vendor contracts.','Names its project lead. Provides system exports, menus, price lists and recent processing statements.'],['Build and migration','Within 10 business days after Flagstick receives the data','Configures membership classes, billing, outlets, menus, facilities and booking rules. Imports members, families, balances and rosters.','Signs the merchant agreement. Orders any hardware it needs.'],['Parallel run and training','The two weeks before go-live','Runs the hub alongside the current systems. Trains staff by role. Reconciles opening balances.','Makes staff available for training. Approves opening balances and settings in writing.'],['Go-live','The target go-live date','Is on site for opening day. Cuts over registers, booking sheets and the member portal.','Sends the member announcement. Stops entering new activity in the old systems.'],['Hypercare','The 30 days after go-live','Checks in daily during week one and gives priority response.','Reports issues through the help desk.'],['Review','Day 90','Reviews adoption, open items and payment processing results.','Gives Flagstick its feedback.']],
  course:[['Kickoff','Within 5 business days after signing','Reviews the tee sheet, rates, outlets, hardware and current vendor contracts.','Names its project lead. Provides rate cards, price lists and recent processing statements.'],['Build','Within 10 business days after Flagstick receives the data','Configures the tee sheet, public booking page, rates, outlets and products.','Signs the merchant agreement. Orders any hardware it needs.'],['Training','The week before go-live','Trains the golf shop and food and beverage staff.','Makes staff available for training.'],['Go-live','The target go-live date','Supports opening day and the first weekend.','Points its booking links at the new page.'],['Review','Day 30 and day 90','Reviews bookings, sales and payment processing results.','Gives Flagstick its feedback.']],
  nonprofit:[['Clean hub','Within 5 business days after signing','Gives the organization’s administrators access to its hub.','Names its administrators and its day-to-day contact.'],['Set-up','From the clean hub onward','Answers questions through the help desk.','Builds each event in the hub and loads its companies, contacts, sponsors and rosters.'],['Readiness check','30 and 14 days before each event','Confirms in writing that the platform is ready for the event.','Tests its own set-up and reports any fault to the help desk.'],['Event','Event day','Keeps the help desk and the emergency line open.','Runs the event, including check-in, scoring and results.'],['After the event','Within 14 days after the event','Holds a debrief.','Gives Flagstick its feedback.']],
  organization:[['Kickoff','Within 5 business days after signing','Sets up the headquarters hub and the first chapter or region hubs.','Names its administrators and its day-to-day contact.'],['Imports and training','Within 15 business days','Imports members, chapters and the season calendar. Trains staff and chapter leads.','Provides its rosters and calendar.'],['First event','As scheduled','Supports the first event on the platform.','Runs the event.'],['Review','Day 90','Reviews adoption and open items.','Gives Flagstick its feedback.']],
  golf:[['Kickoff','Within 5 business days after signing','Sets up the hub and loads the course cards.','Names its day-to-day contact. Provides its roster and season calendar.'],['Roster and season','Within 10 business days','Imports the roster and builds the first tournaments with the golf staff.','Reviews the roster and the calendar.'],['First event','As scheduled','Supports the first tournament on the platform.','Runs the event.']]
};

/* ---------- drawing ---------- */
const PR_IV=[244,239,227], PR_CARD=[251,249,243], PR_LINE=[221,212,190], PR_NAVY2=[24,56,74];
function prDoc(doc,crest,meta){
  const W=612,H=792,L=54,R=558,CW=R-L, P={doc,L,R,CW,W,H,y:0};
  const font=(f,z,col,st)=>{ doc.setFont(f,st||'normal'); doc.setFontSize(z); doc.setTextColor(...(col||BC_INK)); }; P.font=font;
  P.newPage=()=>{ doc.addPage(); doc.setFillColor(...PR_IV); doc.rect(0,0,W,H,'F'); doc.setFillColor(...BC_NAVY); doc.rect(0,0,W,36,'F'); doc.setFillColor(...BC_GOLD); doc.rect(0,36,W,1.4,'F');
    const cw=drawCrest(doc,crest,L,7.5,21); font('PublicSansXB',8.6,[255,255,255]); doc.text('FLAGSTICK',L+(cw||17)+8,22,{charSpace:2}); font('PublicSans',7.6,BC_GOLDL); doc.text(String(meta.title||''),R,21.5,{align:'right'}); P.y=76; };
  P.need=h=>{ if(P.y+h>H-58) P.newPage(); };
  P.kicker=t=>{ font('PublicSansXB',6.8,BC_GOLDDK); doc.text(String(t).toUpperCase(),L,P.y,{charSpace:1.6}); P.y+=29; };
  P.h1=t=>{ font('Cormorant',27,BC_NAVY,'bold'); doc.splitTextToSize(String(t),CW).forEach(l=>{ doc.text(l,L,P.y); P.y+=28; }); P.y-=6; };
  P.lede=t=>{ font('PublicSans',10.6,BC_INK); const ls=doc.splitTextToSize(String(t),CW); ls.forEach(l=>{ doc.text(l,L,P.y); P.y+=15.4; }); P.y+=2; };
  P.rule2=()=>{ doc.setDrawColor(...BC_GOLD); doc.setLineWidth(.9); doc.line(L,P.y,R,P.y); doc.setLineWidth(.4); doc.line(L,P.y+2.8,R,P.y+2.8); P.y+=24; };
  P.h2=(t,o={})=>{ P.need(o.keep||56); P.y+=4; if(o.no){ font('Cormorant',15.5,BC_GOLDDK,'bold'); doc.text(o.no,L,P.y); font('Cormorant',15.5,BC_NAVY,'bold'); doc.text(String(t),L+doc.getTextWidth(o.no)+9,P.y); } else { font('Cormorant',15.5,BC_NAVY,'bold'); doc.text(String(t),L,P.y); } P.y+=17; };
  P.para=(t,o={})=>{ const z=o.size||9.2, x=L+(o.indent||0); font('PublicSans',z,o.col||BC_INK,o.bold?'bold':'normal'); doc.splitTextToSize(String(t),R-x).forEach(l=>{ P.need(z*1.36); font('PublicSans',z,o.col||BC_INK,o.bold?'bold':'normal'); doc.text(l,x,P.y); P.y+=z*1.36; }); P.y+=o.gap!=null?o.gap:5; };
  P.bullets=(arr,o={})=>(arr||[]).forEach((t,i)=>{ const x=L+(o.indent||0)+15; font('PublicSans',9.2,BC_INK); const ls=doc.splitTextToSize(String(t),R-x); P.need(ls.length*12.5); if(o.num){ font('PublicSans',9.2,BC_GOLDDK,'bold'); doc.text((i+1)+'.',x-15,P.y); } else { doc.setFillColor(...BC_GOLD); doc.circle(x-9.5,P.y-3,1.7,'F'); } font('PublicSans',9.2,BC_INK); ls.forEach(l=>{ doc.text(l,x,P.y); P.y+=12.5; }); P.y+=2.5; });
  /* "1.2  Head. text…" — the number in gold, the head bold, the text wrapping under it */
  P.clause=(no,h,t)=>{ const x=L+38, w=R-x, z=9.2, lh=12.6; font('PublicSans',z,BC_INK,'bold'); const hw=h?doc.getTextWidth(h+' '):0; font('PublicSans',z,BC_INK); const words=String(t).split(/\s+/), lines=[]; let cur='', lim=w-hw;
    words.forEach(wd=>{ const tryS=cur?cur+' '+wd:wd; if(doc.getTextWidth(tryS)>lim&&cur){ lines.push(cur); cur=wd; lim=w; } else cur=tryS; }); if(cur) lines.push(cur);
    P.need(Math.min(lines.length,3)*lh+4); font('PublicSans',z,BC_GOLDDK,'bold'); doc.text(no,L,P.y); if(h){ font('PublicSans',z,BC_INK,'bold'); doc.text(h,x,P.y); } font('PublicSans',z,BC_INK);
    lines.forEach((l,k)=>{ if(k) P.need(lh); font('PublicSans',z,BC_INK); doc.text(l,k?x:x+hw,P.y); P.y+=lh; }); P.y+=5; };
  P.tiles=arr=>{ const n=arr.length, gap=12, w=(CW-gap*(n-1))/n, h=78; P.need(h+18); arr.forEach((t,i)=>{ const x=L+i*(w+gap); doc.setFillColor(...PR_CARD); doc.setDrawColor(...PR_LINE); doc.setLineWidth(.6); doc.roundedRect(x,P.y,w,h,4,4,'FD'); doc.setFillColor(...BC_GOLD); doc.rect(x+2,P.y,w-4,1.6,'F');
      font('PublicSansXB',6.3,BC_GOLDDK); doc.text(String(t.k).toUpperCase(),x+12,P.y+18,{charSpace:1.2}); const v=String(t.v); font('Cormorant',v.length>16?15:v.length>11?18:23,BC_NAVY,'bold'); doc.text(v,x+12,P.y+41); font('PublicSans',7.4,BC_MUTED); doc.splitTextToSize(String(t.s||''),w-22).slice(0,2).forEach((l,k)=>doc.text(l,x+12,P.y+55+k*9.8)); }); P.y+=h+22; };
  /* cols:[{h,w (share),align,bold}] rows: arrays of strings, or {cells, total, on} */
  P.table=(cols,rows,o={})=>{ const tot=cols.reduce((a,c)=>a+c.w,0), ws=cols.map(c=>c.w/tot*CW), xs=[]; let x=L; ws.forEach(w=>{ xs.push(x); x+=w; }); const pad=8, z=o.size||8.5, lh=z*1.34;
    const hd=()=>{ doc.setFillColor(...BC_NAVY); doc.rect(L,P.y,CW,22,'F'); cols.forEach((c,i)=>{ font('PublicSans',7.3,[255,255,255],'bold'); const r=c.align==='right'; doc.text(String(c.h),r?xs[i]+ws[i]-pad:xs[i]+pad,P.y+14,{align:r?'right':'left'}); }); P.y+=22; doc.setFillColor(...BC_GOLD); doc.rect(L,P.y,CW,1.1,'F'); P.y+=1.1; };
    P.need(22+34); hd();
    rows.forEach((r,ri)=>{ const cells=r.cells||r, bold=i=>!!(cols[i].bold||r.total||(cells[i]&&typeof cells[i]==='object'&&cells[i].bold));
      const txt=c=>String(c&&typeof c==='object'?(c.t==null?'':c.t):(c==null?'':c)), lines=cells.map((c,i)=>{ font('PublicSans',z,BC_INK,bold(i)?'bold':'normal'); return doc.splitTextToSize(txt(c),ws[i]-pad*2); });
      const rh=Math.max(1,...lines.map(l=>l.length))*lh+11; if(P.y+rh>H-58){ P.newPage(); hd(); }
      doc.setFillColor(...(r.total?[236,228,205]:r.on?[240,233,214]:ri%2?PR_CARD:[255,254,250])); doc.rect(L,P.y,CW,rh,'F'); doc.setDrawColor(...PR_LINE); doc.setLineWidth(.5); doc.line(L,P.y+rh,R,P.y+rh); if(r.on){ doc.setFillColor(...BC_GOLD); doc.rect(L,P.y,2.4,rh,'F'); }
      cells.forEach((c,i)=>{ font('PublicSans',z,(c&&typeof c==='object'&&c.col)||BC_INK,bold(i)?'bold':'normal'); const rt=cols[i].align==='right'; lines[i].forEach((l,k)=>doc.text(l,rt?xs[i]+ws[i]-pad:xs[i]+pad,P.y+6.5+z*.84+k*lh,{align:rt?'right':'left'})); }); P.y+=rh; });
    P.y+=16; };
  P.note=t=>{ P.need(40); const ls=(()=>{ font('PublicSans',8.8,BC_INK); return doc.splitTextToSize(String(t),CW-30); })(), h=ls.length*12+18; doc.setFillColor(...PR_CARD); doc.rect(L,P.y,CW,h,'F'); doc.setFillColor(...BC_GOLD); doc.rect(L,P.y,2.6,h,'F'); ls.forEach((l,k)=>doc.text(l,L+16,P.y+19+k*12)); P.y+=h+14; };
  P.foot=text=>{ const n=doc.getNumberOfPages(); for(let p=2;p<=n;p++){ doc.setPage(p); doc.setDrawColor(...PR_LINE); doc.setLineWidth(.5); doc.line(L,H-44,R,H-44); font('PublicSans',7,BC_MUTED); doc.text(text,L,H-31); doc.text(String(p),R,H-31,{align:'right'}); } };
  return P;
}
function prCover(doc,crest,c){ const W=612,H=792,X=66, font=(f,z,col,st)=>{ doc.setFont(f,st||'normal'); doc.setFontSize(z); doc.setTextColor(...col); };
  doc.setFillColor(...BC_NAVY); doc.rect(0,0,W,H,'F'); doc.setFillColor(...PR_NAVY2); doc.rect(0,H-166,W,166,'F'); doc.setFillColor(...BC_GOLD); doc.rect(0,H-167,W,1.1,'F');
  const cw=drawCrest(doc,crest,X,108,96)||80; font('PublicSansXB',11.5,[255,255,255]); doc.text('FLAGSTICK',X+cw+30,154,{charSpace:3.4}); font('PublicSansXB',6.6,BC_GOLDL); doc.text('GOLF SOFTWARE',X+cw+30,171,{charSpace:2.4});
  if(c.tag){ font('PublicSansXB',7,BC_GOLDL); const tw=doc.getTextWidth(c.tag)+c.tag.length*2.2+26; doc.setDrawColor(...BC_GOLDL); doc.setLineWidth(1); doc.roundedRect(W-66-tw,146,tw,24,2,2,'S'); doc.text(c.tag,W-66-tw+13,161.5,{charSpace:2.2}); }
  font('PublicSansXB',7,BC_GOLDL); doc.text(String(c.kicker||'').toUpperCase(),X,288,{charSpace:1.9});
  font('Cormorant',41,[255,255,255],'bold'); let y=336; doc.splitTextToSize(String(c.title||''),W-X*2-20).slice(0,3).forEach(l=>{ doc.text(l,X,y); y+=45; });
  font('Cormorant',17.5,BC_GOLDL,'bold'); y+=2; (c.sub||[]).filter(Boolean).forEach(l=>{ doc.text(String(l),X,y); y+=23; });
  font('PublicSans',8.6,[214,220,224]); doc.text(String(c.line||''),X,y+16);
  font('Cormorant',15,[255,255,255],'bold'); doc.text('The golf, the club, the fundraiser. One system.',X,H-108); font('PublicSans',7.6,[214,220,224]); doc.text('flagstickhub.com  ·  Confidential',X,H-82); }
const prSel=pub=>(pub.terms||[]).find(t=>t.months===pub.term)||(pub.terms||[])[0]||{lines:[],monthly:0,yearly:0,once:0,months:pub.term||12,notice:30,tcv:0,savings:0,listMonthly:0,onceList:0};
const prFeeWord=pub=>pub.billing==='year'?'Annual fee':'Monthly fee';
const prFeeAmt=(pub,t)=>pub.billing==='year'?prMoney(t.yearly):prMoney(t.monthly);
const prPlanNames=pub=>prSel(pub).lines.filter(l=>l.recurring).map(l=>l.name);
const prPlanWord=l=>l.type==='bundle'?l.name+' plan':l.name;
const prPlanLine=pub=>prSel(pub).lines.filter(l=>l.recurring).map(prPlanWord).join(' + ');
function prIntro(pub){ if(pub.intro) return pub.intro; const t=prSel(pub), plans=t.lines.filter(l=>l.recurring).map(l=>l.type==='bundle'?'the '+l.name+' plan':l.name), c=pub.client.name;
  return `Flagstick will provide ${c} with ${plans.length?plans.join(' and '):'the Flagstick platform'}${t.lines.some(l=>l.recurring)?' for one flat fee of '+prFeeAmt(pub,t)+(pub.billing==='year'?' a year':' a month')+((pub.terms||[]).length>1||t.months>12?' on a '+t.months+'-month term':''):''}, with no per-user, per-device or per-module charges${pub.start_on?'. The target start date is '+prDate(pub.start_on):''}. This proposal is valid through ${prDate(pub.expires_on)||'the date shown'}.`; }
function prKeyTerms(pub){ const t=prSel(pub), rows=[], rec=t.lines.filter(l=>l.recurring), one=t.lines.filter(l=>!l.recurring), promo=(pub.promos||[]).map(p=>p.name);
  rows.push(['Parties','Flagstick LLC and '+(pub.client.legal||pub.client.name)]);
  if(rec.length) rows.push(['Services',rec.map(l=>(l.type==='bundle'?'The '+l.name+' plan':l.name)+(l.parts&&l.parts.length?': '+l.parts.map(p=>p.name.toLowerCase()).join(', '):'')).join('. ')+' (Schedule A)']);
  if(rec.length) rows.push(['Pricing','One flat fee of '+prFeeAmt(pub,t)+(pub.billing==='year'?' a year':' a month')+', with no per-module, per-user or per-device charges']);
  rows.push(['Term',t.months+' months'+(pub.start_on?' from '+prDate(pub.start_on):'')+'. It renews for the same length unless '+(pub.client.short||'Client')+' gives '+t.notice+' days’ notice']);
  if(promo.length) rows.push(['Promotional pricing',promo.join(', ')+(t.savings>0?': a saving of '+prMoney(t.savings)+' over the term':'')]);
  rows.push(['Price after signing',pub.lock?'Locked: no increase in the initial term or on renewal':(parseFloat(pub.escalator_pct)||0)>0?'Rises '+pub.escalator_pct+'% on each anniversary':'Fixed for the initial term']);
  if(+pub.optout_months>0) rows.push(['Opt-out',(pub.client.short||'Client')+' may end the agreement at the end of month '+pub.optout_months+' with no fee']);
  if(one.length) rows.push(['One-time fees',one.map(l=>l.name+': '+(l.net<=0&&l.list>0?'waived ('+prMoney(l.list*l.qty)+' list)':prMoney(l.net*l.qty))).join('. ')]);
  if(t.freeMonths) rows.push(['Free months','The first '+t.freeMonths+' month'+(t.freeMonths===1?'':'s')+' at no charge']);
  rows.push(['Payments','Funds settle directly to '+(pub.client.short||'Client')+'’s own merchant account and never pass through Flagstick']);
  rows.push(['Service levels','99.9% monthly availability, with a 30-minute response to Severity 1 incidents at any hour']);
  rows.push(['Data',(pub.client.short||'Client')+' owns its data and can export it at any time']);
  rows.push(['Governing law','Texas law, with venue in Tarrant County']); return rows; }
function prScope(P,pub){ const t=prSel(pub); t.lines.filter(l=>l.recurring).forEach(l=>{ if(l.parts&&l.parts.length){ P.h2(l.name+(l.fits?'':'' )); if(l.fits) P.para(l.fits,{col:BC_MUTED,size:8.8}); P.table([{h:'Area',w:25,bold:true},{h:'What is included',w:75}],l.parts.map(p=>[p.name,(p.bullets||[]).join(' ')])); }
    else if(l.also&&l.also.length){ P.h2(l.name); P.bullets(l.also); P.y+=8; } });
  const also=[...new Set(t.lines.filter(l=>l.recurring&&l.parts&&l.parts.length).flatMap(l=>l.also||[]))]; if(also.length){ P.h2('Included in the fee'); P.bullets(also); P.y+=6; }
  const one=t.lines.filter(l=>!l.recurring&&((l.also&&l.also.length)||l.detail)); if(one.length){ P.h2('Set-up and services'); P.table([{h:'Item',w:30,bold:true},{h:'What Flagstick does',w:70}],one.map(l=>[l.name+(l.qty>1?' × '+l.qty:''),(l.also&&l.also.length?l.also.join(' '):l.detail)])); } }
function prFees(P,pub){ const t=prSel(pub), rec=t.lines.filter(l=>l.recurring), one=t.lines.filter(l=>!l.recurring), yr=pub.billing==='year', per=l=>l.every==='year'?' a year':' a month';
  if(rec.length){ P.h2(yr?'Annual fee':'Monthly fee'); const rows=rec.map(l=>[l.name+(l.qty>1?' × '+l.qty:'')+(l.detail?' — '+l.detail:''),prMoney(l.list*l.qty)+per(l)]);
    const listTot=yr?t.listMonthly*12:t.listMonthly, netTot=yr?t.yearly:t.monthly;
    if(Math.abs(listTot-netTot)>0.004){ if(rec.length>1) rows.push(['List price',prMoney(listTot)]); const whys=[...new Set(rec.map(l=>l.why).filter(Boolean))]; rows.push([whys.join('; ')||'Discount',prMoney(netTot-listTot)]); }
    rows.push({cells:[prFeeWord(pub)+' at '+t.months+' months',prMoney(netTot)],total:true}); P.table([{h:'Item',w:72},{h:'Amount',w:28,align:'right'}],rows); }
  if((pub.terms||[]).length>1){ P.h2('By contract length'); P.table([{h:'Term',w:16,bold:true},{h:prFeeWord(pub),w:17,align:'right'},{h:'Per year',w:17,align:'right'},{h:'Over the term',w:18,align:'right'},{h:'Saving against list',w:18,align:'right'},{h:'Notice',w:14,align:'right'}],
      pub.terms.map(x=>({cells:[x.months+' months',prFeeAmt(pub,x),prMoney(x.yearly),prMoney(x.tcv),x.savings>0?prMoney(x.savings):'—',x.notice+' days'],on:x.months===pub.term}))); }
  if(one.length){ P.h2('One-time fees'); P.table([{h:'Item',w:52},{h:'List price',w:22,align:'right'},{h:'Your price',w:26,align:'right'}],one.map(l=>[l.name+(l.qty>1?' × '+l.qty:''),prMoney(l.list*l.qty),l.net<=0&&l.list>0?'Waived':prMoney(l.net*l.qty)]).concat(one.length>1?[{cells:['One-time total',prMoney(t.onceList),prMoney(t.once)],total:true}]:[])); }
  const pro=[]; if(t.freeMonths) pro.push('The first '+t.freeMonths+' month'+(t.freeMonths===1?' is':'s are')+' free: a credit of '+prMoney(t.free)+'.'); if(t.intro) pro.push(t.intro.pct+'% off the '+(yr?'annual':'monthly')+' fee for the first '+t.intro.months+' months ('+t.intro.name+'): '+prMoney(t.intro.value)+'.'); if(pro.length) P.note(pro.join(' '));
  if((pub.options||[]).length){ P.h2('Optional services'); P.para('An optional service applies only if '+(pub.client.short||'Client')+' orders it in writing.',{col:BC_MUTED,size:8.8}); P.table([{h:'Service',w:60},{h:'Rate',w:40}],pub.options.map(o=>[o.name,o.rate])); }
  P.para('Fees do not include sales tax or payment processing, which is paid under '+(pub.client.short||'Client')+'’s own merchant agreement. '+(pub.lock?'The price is locked for as long as the agreement lasts.':(parseFloat(pub.escalator_pct)||0)>0?'The recurring fee rises '+pub.escalator_pct+'% on each anniversary of the start date.':'The recurring fee is fixed for the initial term.'),{col:BC_MUTED,size:8.6}); }
function prSign(P,pub,o={}){ const doc=P.doc,L=P.L,R=P.R, a=pub.accept, w=(R-L-42)/2, f=pub.from||{}, col=(x,name,rows)=>{ let y=P.y; P.font('Cormorant',13,BC_NAVY,'bold'); doc.text(String(name),x,y); y+=9; doc.setDrawColor(...BC_GOLD); doc.setLineWidth(1.1); doc.line(x,y,x+w,y); y+=34;
      rows.forEach(([k,v,sig])=>{ P.font('PublicSansXB',6.2,BC_MUTED); doc.text(k,x,y,{charSpace:1.4}); if(v){ if(sig){ P.font('Cormorant',15,BC_NAVY,'bold'); doc.text(String(v),x+74,y+1); } else { P.font('PublicSans',8.8,BC_INK); doc.text(doc.splitTextToSize(String(v),w-76)[0],x+74,y); } } doc.setDrawColor(...BC_MUTED); doc.setLineWidth(.4); doc.line(x,y+7,x+w,y+7); y+=30; }); return y; };
  P.need(230); const when=a&&a.at?prDate(String(a.at).slice(0,10)):'';
  const y1=col(L,'Flagstick LLC',[['SIGNATURE',a?(f.signer||''):'',true],['NAME',f.signer||''],['TITLE',f.signer_title||'Manager'],['DATE',when],['NOTICE EMAIL',f.email||'']]);
  const y2=col(L+w+42,pub.client.legal||pub.client.name,[['SIGNATURE',a?a.name:'',true],['NAME',a?a.name:(pub.client.contact||'')],['TITLE',a?a.title:(pub.client.title||'')],['DATE',when],['NOTICE EMAIL',a?a.email:(pub.client.email||'')]]);
  P.y=Math.max(y1,y2)+4; if(a) P.note('Accepted electronically on '+when+' by '+a.name+', '+a.title+' ('+a.email+')'+(a.ip?', from '+a.ip:'')+', for a term of '+(a.term||pub.term)+' months. The typed name is the signature under the Electronic acceptance clause.'); else if(o.how) P.para(o.how,{col:BC_MUTED,size:8.8}); }
function prSteps(P,pub){ if(!(pub.steps||[]).length) return; P.table([{h:'Step',w:19,bold:true},{h:'When',w:21},{h:'Flagstick',w:32},{h:pub.client.short||'You',w:28}],pub.steps.map((s,i)=>[(i+1)+'. '+s.name,s.when||'',s.us||'',s.you||''])); }
/* the proposal */
function proposalPDF(pub,crest){ const doc=new jspdf.jsPDF({unit:'pt',format:'letter'}); bcFonts(doc); const t=prSel(pub), plans=prPlanNames(pub);
  prCover(doc,crest,{kicker:'Prepared for '+pub.client.name,title:pub.title||plans.join(' + ')||'Proposal',sub:[(t.lines.some(l=>l.recurring)?prPlanLine(pub)+' · '+prFeeAmt(pub,t)+(pub.billing==='year'?' a year':' a month')+' · '+t.months+'-month term':''),pub.start_on?'Target start date: '+prDate(pub.start_on):''],line:'Flagstick LLC   ·   '+prDate(pub.issued_on)+'   ·   Proposal '+pub.number,tag:pub.accept?'ACCEPTED':''});
  const P=prDoc(doc,crest,{title:'Proposal '+pub.number+' · '+pub.client.name});
  P.newPage(); P.kicker('Flagstick LLC and '+pub.client.name); P.h1(pub.title||'Proposal'); P.lede(prIntro(pub)); P.rule2();
  const tiles=[]; if(t.lines.some(l=>l.recurring)) tiles.push({k:prFeeWord(pub),v:prFeeAmt(pub,t),s:(t.listMonthly>t.monthly?'List '+prMoney(pub.billing==='year'?t.listMonthly*12:t.listMonthly)+'. ':'')+'One flat fee, no per-user charges'}); tiles.push({k:'Term',v:t.months+' months',s:'Renews for the same length. '+t.notice+'-day notice period'}); tiles.push(pub.start_on?{k:'Target start',v:prDate(pub.start_on).replace(/, (\d{4})$/,' $1'),s:+pub.optout_months>0?'Opt-out at the end of month '+pub.optout_months:'Billing starts on this date'}:{k:'Valid through',v:prDate(pub.expires_on),s:'Accept online or by signature'});
  if(t.once>0||t.onceList>0) tiles.push({k:'One-time',v:t.once>0?prMoney(t.once):'Waived',s:t.onceList>t.once?prMoney(t.onceList)+' list':'Set-up and services'});
  P.tiles(tiles.slice(0,4)); P.h2('Summary of key terms'); P.table([{h:'Term',w:22,bold:true},{h:'Summary',w:78}],prKeyTerms(pub));
  if(pub.notes){ P.h2('A note from Flagstick'); P.para(pub.notes); }
  P.newPage(); P.kicker('Scope'); P.h1('What is included'); P.lede('Flagstick is one system: one directory, one login and one record of every charge, payment, booking and score. This is what '+pub.client.name+' receives.'); P.rule2(); prScope(P,pub);
  P.newPage(); P.kicker('Fees'); P.h1('Your investment'); P.lede(t.savings>0?'Against list price, this proposal saves '+pub.client.name+' '+prMoney(t.savings)+' over the '+t.months+'-month term.':'One flat fee covers the platform, hosting, updates and support.'); P.rule2(); prFees(P,pub);
  if((pub.steps||[]).length){ P.newPage(); P.kicker('Timeline'); P.h1('Getting started'); P.lede(pub.client.name+' can start work in its hub as soon as this proposal is accepted. The table shows what each party does from signing onward.'); P.rule2(); prSteps(P,pub); }
  const prog=(pub.promos||[]).filter(p=>(p.perks&&p.perks.length)||(p.duties&&p.duties.length)); prog.forEach(p=>{ P.need(200); P.h2(p.name+' program'); if(p.descr) P.para(p.descr); if(p.perks&&p.perks.length){ P.para('What '+pub.client.name+' receives',{bold:true,gap:3}); P.bullets(p.perks,{num:true}); P.y+=4; } if(p.duties&&p.duties.length){ P.para('What Flagstick asks in return',{bold:true,gap:3}); P.bullets(p.duties,{num:true}); } P.y+=8; });
  P.newPage(); P.kicker('Acceptance'); P.h1(pub.accept?'Accepted':'Accepting this proposal'); P.lede(pub.accept?'This proposal has been accepted. It is the Order under the Flagstick Services Agreement.':'Accepting this proposal makes it the Order under the Flagstick Services Agreement, which is delivered with it. '+(pub.link?'Accept online at the link below, or sign here and return this page.':'Sign here and return this page.')); P.rule2();
  if(pub.link&&!pub.accept){ P.note('Review and accept online: '+pub.link); }
  if(pub.terms_text){ P.h2('Terms of this proposal'); P.para(pub.terms_text); P.y+=4; }
  P.h2('Signatures'); P.y+=8; prSign(P,pub,{});
  P.foot('Flagstick LLC · Confidential · Proposal '+pub.number+(pub.expires_on&&!pub.accept?' · valid through '+prDate(pub.expires_on):'')); return doc; }
/* the Services Agreement: the key terms, the numbered terms, Schedule A (scope), Schedule B (fees), signatures */
function agreementPDF(pub,crest){ const doc=new jspdf.jsPDF({unit:'pt',format:'letter'}); bcFonts(doc); const t=prSel(pub), secs=agreementSections(pub,pub.agreement_text);
  prCover(doc,crest,{kicker:'Prepared for '+pub.client.name,title:'Services Agreement',sub:[prPlanLine(pub),t.months+'-month term'+(pub.start_on?' · starting '+prDate(pub.start_on):'')],line:'Flagstick LLC   ·   '+prDate(pub.issued_on)+'   ·   Order '+pub.number,tag:pub.accept?'ACCEPTED':'DRAFT'});
  const P=prDoc(doc,crest,{title:'Services Agreement · '+pub.client.name});
  P.newPage(); P.kicker('Flagstick LLC and '+pub.client.name); P.h1('Services Agreement'); P.lede(prIntro(pub).replace(/ This proposal is valid through[^.]*\./,'')+(pub.accept?'':' This is a draft for review by both parties.')); P.rule2();
  P.tiles([{k:prFeeWord(pub),v:prFeeAmt(pub,t),s:pub.lock?'Locked for as long as the agreement lasts':'One flat fee'},{k:'Term',v:t.months+' months',s:t.notice+'-day notice period'},{k:pub.start_on?'Start date':'Order',v:pub.start_on?prDate(pub.start_on).replace(/, (\d{4})$/,' $1'):pub.number,s:+pub.optout_months>0?'Opt-out at the end of month '+pub.optout_months:'Order '+pub.number}]);
  P.h2('Summary of key terms'); P.table([{h:'Term',w:22,bold:true},{h:'Summary',w:78}],prKeyTerms(pub)); P.para('The summary is for convenience. If it conflicts with a numbered section, the numbered section controls.',{col:BC_MUTED,size:8.4});
  P.newPage(); secs.forEach((s,i)=>{ P.need(70); P.doc.setDrawColor(...PR_LINE); P.doc.setLineWidth(.5); if(i){ P.doc.line(P.L,P.y-6,P.R,P.y-6); P.y+=14; } P.h2(s.h,{no:(i+1)+'.',keep:70}); P.y+=2; s.clauses.forEach((c,k)=>P.clause((i+1)+'.'+(k+1),c.h,c.t)); P.y+=6; });
  P.newPage(); P.kicker('Schedule A'); P.h1('Platform and services'); P.lede('This Schedule describes what the Platform does for '+pub.client.name+' on the Effective Date.'); P.rule2(); prScope(P,pub); if((pub.steps||[]).length){ P.h2('Implementation plan'); prSteps(P,pub); }
  P.newPage(); P.kicker('Schedule B'); P.h1('Fees'); P.lede(pub.client.name+' pays the fees below. '+(pub.lock?'They are locked for as long as this Agreement lasts.':'')); P.rule2(); prFees(P,pub);
  P.need(260); P.h2('Signatures'); P.para('The parties have signed this Agreement on the dates below.',{col:BC_MUTED,size:8.8}); P.y+=10; prSign(P,pub,{});
  P.foot('Flagstick LLC · Confidential · Services Agreement · Order '+pub.number+(pub.accept?'':' · draft')); return doc; }
