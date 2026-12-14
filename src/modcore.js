/* ============ Packages and sub-modules (modcore.js) ============
   The four packages a client buys, each with the sub-modules Flagstick flips in the portal so a club only sees what it uses
   (the owner, Dec 8, 2026: "4 Packages that can be toggled on and off… sub modules that can be added or removed as well").
   `tenants.modules` = {golf:{tournaments:true,…}|true|false, facility:{…}, billing:{…}, fund:{…}}; a package set to true is
   every sub-module on. `normModules` reads the older flat rows ({golf, pos, club, billing, events}) as the same shape, so no row
   needs rewriting: club → Facility and Billing with everything on, pos → Facility's registers, events → Fundraising.
   Shared: the hub (before core.js), the member portal and the public booking page read it the same way.          [shared] */
const PACKAGES=[
  {id:'golf', name:'Golf management', short:'Golf', desc:'Tournaments, live scoring, the game library and courses, associations and small groups', subs:[
    ['tournaments','Tournaments','registration, check-in, rounds & results, the Calcutta and the 50/50'],
    ['golfevents','Golf events & live scoring','the scoring page, the boards, GameCast'],
    ['library','Game library & formats','the games the club plays'],
    ['courses','Course library','the club’s own courses and the shared library'],
    ['associations','Associations','MGA, LGA, SMGA hubs — boards, dues and the club’s Dues collection, member registration, season points'],
    ['groups','Small groups','member games, the side games in the carts, the ledger']]},
  {id:'facility', name:'Facility or club management', short:'Facility', desc:'Bookings, point of sale, staff, online payments and reports', subs:[
    ['teesheet','Tee sheet','the golf course’s bookings'],
    ['racket','Racket sports','courts'],
    ['aquatics','Aquatics','the pool and cabanas'],
    ['lessons','Lessons','every department’s instructors'],
    ['rooms','Rooms & dining','rooms booked by the office'],
    ['pubbook','Public booking','non-members book and pay by card'],
    ['pos','Point of sale','registers, kitchen screens, tickets'],
    ['closeout','Daily close-out','signed slips, tips, the cash drawer'],
    ['golfshop','Golf shop','the shop’s register'],
    ['racketshop','Racket shop','the shop’s register'],
    ['staff','Staff, schedule & time clock','PINs, the week, the clock kiosk'],
    ['payments','Online payments','Deluxe — cards, bank accounts, the terminals'],
    ['reports','Reports','the year and the quarter']]},
  {id:'billing', name:'Member billing / private club', short:'Billing', needs:'facility', desc:'Member accounts, monthly billing and statements, the member portal', subs:[
    ['accounts','Member accounts & monthly billing','classes, the run, statements, the GL'],
    ['family','Family accounts & allowances','sub-accounts on a holder’s account'],
    ['portal','Member portal','sign in, pay online, autopay, book']]},
  {id:'fund', name:'Fundraising / nonprofit', short:'Fundraising', desc:'Galas and events, auctions, raffles, checkout, donors', subs:[
    ['fundevents','Fundraising events','tickets, tables, guests, sponsors, the progress page'],
    ['auctions','Silent & live auctions','bids from phones, lots by paddle, the cashier page'],
    ['raffles','Raffle drawings','locked lists, a legitimate draw, the record'],
    ['checkout','Checkout & acknowledgement letters','what each paddle owes, payments, the letter'],
    ['contacts','Contacts','companies, households, donors and their people']]},
];
const PKG_BY_ID={}; PACKAGES.forEach(p=>PKG_BY_ID[p.id]=p);
const SUB_PKG={}; PACKAGES.forEach(p=>p.subs.forEach(s=>SUB_PKG[s[0]]=p.id));
/* the old flat keys and what they mean now */
const MODULE_ALIAS={club:'facility',events:'fundevents'};
/* a golf-only client's point-of-sale add-on: the registers without the bookings */
const POS_ADDON_SUBS=['pos','closeout','golfshop','racketshop','staff','payments','reports'];
/* the booking sub-modules; a Facility package with none of them is the point-of-sale add-on, priced on the golf plan */
const BOOK_SUBS=['teesheet','racket','aquatics','lessons','rooms'];
const pkgAll=p=>Object.fromEntries(p.subs.map(s=>[s[0],true]));
const pkgNone=p=>Object.fromEntries(p.subs.map(s=>[s[0],false]));
/* whatever is on the tenant row → {golf:{…}|false, facility:{…}|false, billing:{…}|false, fund:{…}|false} */
function normModules(m){ m=(m&&typeof m==='object')?m:{}; const out={};
  for(const p of PACKAGES){ const v=m[p.id];
    if(v&&typeof v==='object') out[p.id]=Object.assign(pkgNone(p),Object.fromEntries(p.subs.filter(s=>v[s[0]]).map(s=>[s[0],true])));
    else if(v===true) out[p.id]=pkgAll(p);
    else if(v===false) out[p.id]=false;
    else if(p.id==='golf') out.golf=pkgAll(p);                                   // the old rows never said no to golf
    else if(p.id==='facility') out.facility=m.club?pkgAll(p):m.pos?Object.assign(pkgNone(p),Object.fromEntries(POS_ADDON_SUBS.map(k=>[k,true]))):false;
    else if(p.id==='billing') out.billing=(m.club||m.billing)?pkgAll(p):false;
    else if(p.id==='fund') out.fund=m.events?pkgAll(p):false; }
  if(out.billing&&!out.facility) out.billing=false;                               // billing needs the facility package
  return out; }
/* is a package or a sub-module on? `k` may be a package id, a sub-module id or one of the old keys */
function modulesOn(M,k){ k=MODULE_ALIAS[k]||k; if(PKG_BY_ID[k]) return !!M[k]; const p=SUB_PKG[k]; if(p) return !!(M[p]&&M[p][k]); return !!M[k]; }
/* names for the portal and the office: a package, a sub-module or one of the old keys */
function moduleName(id){ if(id==='club') return 'Facility + billing'; if(id==='pos') return 'Point of sale'; const p=PKG_BY_ID[MODULE_ALIAS[id]||id]; if(p) return p.name; for(const q of PACKAGES){ const s=q.subs.find(x=>x[0]===(MODULE_ALIAS[id]||id)); if(s) return s[1]; } return id; }
/* what a catalog item's `module` switches on: [[package, subs|null]] — null = every sub-module; the old composite values map
   to the packages they meant (club = Facility + Billing, pos = the registers without the bookings, events = Fundraising) */
function catalogPackages(mod){ if(!mod) return []; if(mod==='club') return [['facility',null],['billing',null]]; if(mod==='pos') return [['facility',POS_ADDON_SUBS]]; if(mod==='events') return [['fund',null]]; if(PKG_BY_ID[mod]) return [[mod,null]]; const p=SUB_PKG[mod]; return p?[[p,[mod]]]:[]; }
/* switch packages on in a normalized set: a package already on keeps its sub-module settings, one coming on gets every sub
   (or just the named ones); billing only comes on with facility */
function applyPackages(M,list){ M=normModules(M); list.forEach(([pid,subs])=>{ const p=PKG_BY_ID[pid]; if(!p) return; if(!M[pid]) M[pid]=subs?Object.assign(pkgNone(p),Object.fromEntries(subs.map(k=>[k,true]))):pkgAll(p); else if(subs) subs.forEach(k=>{ M[pid][k]=true; }); }); if(M.billing&&!M.facility) M.facility=pkgAll(PKG_BY_ID.facility); return M; }
