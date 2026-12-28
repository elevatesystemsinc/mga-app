# Club Hub — handoff for Claude Code

Management app for **Walnut Creek Country Club** and the organizations inside it. It started as the
**MGA Hub** (Men's Golf Association: tournaments, the Member-Member weekend, the Calcutta, treasury, golf
scoring, check-in, the 50/50 drawing) and is becoming the club-wide hub: a **club** tier (master member
directory, club-run tournaments, live scoring), **association** hubs (MGA, LGA, SMGA — each with its own
schedule, tournaments, budget/treasury, membership) and **small groups** (a roster, games with entry fees and
payouts, live scoring, a season money-game ledger). Long term it replaces Golf Genius here and at other clubs.
Owner: Zach Walls.

Read this file first. Then read `README.md` (user-facing feature guide) as needed.

> **Branches and hosts.** `main` (this branch) is the product — work here. The product is **Flagstick**
> (flagstickhub.com): one static site + one Supabase project serve many clubs (**tenants**, `docs/tenancy.md`):
> `<slug>.flagstickhub.com` is a client's hub, `app.flagstickhub.com` the Flagstick portal. Walnut Creek is tenant
> `wccc`; it is also reached at **app.wcccmga.org** (bare host = the club hub) and **hub.wcccmga.org** (bare host = the
> MGA hub: `HOST_ORG` in core.js; the club hub is `/club` there) once Render's hub.wcccmga.org site points at `main`.
> `Hub` is the old frozen MGA Hub code and `main` (the `mga_hub` row) its data; both are history — the two-way sync and
> the set-up / re-import from that row were removed in Oct 2026 at the owner's request ("kill the sync process").

---

## 1. How it's built and deployed

- **Plain static site.** No framework, no bundler, no npm runtime deps. Vanilla JS + HTML + CSS.
- **Hosting:** Render static sites on `main`: `mga-app` → app.wcccmga.org, `mga-hub` → hub.wcccmga.org and `*.flagstickhub.com`
  (`promotional-site` serves `site/`). Deploy = push. Render does **not** run a build — the built files are committed.
- **Only `public/` goes on the web** (Dec 9, 2026). Render used to serve the **repository root**, so everything committed was
  downloadable from every host — this file, `src/`, `tests/`, `docs/`, `tools/`, the Edge Functions, every `*-setup.sql` (found Dec 8;
  no secret was in the tree, but nothing confidential could ever be committed). Now `build.sh` writes the site into **`public/`** — the
  built pages, `version.json` and a copy of **`src/static/`** (`config.js`, the favicon / touch icon / app icons, the four crests) — and
  nothing else of the repository is served; `server/site-server.js` serves the same folder. `public/` is deleted and rebuilt on every
  run: **a new file a page loads from its own host goes in `src/static/`** (the build fails when a page names a local `.html` / `.png` /
  `.svg` / script that is not in `public/`), and `tests/test_site_server.py` checks that `/CLAUDE.md`, `/src/…`, `/tests/…`, a
  `*-setup.sql` and the rest fall through to the app. **The switch is two steps, and step 2 waits for the owner:** (1) done — the build
  also copies `public/` to the repository root (`cp -R public/. .` in `build.sh`), because the two static sites still publish the root;
  (2) the owner sets **Publish Directory = `public`** on `mga-app` and `mga-hub` (Render → the site → Settings → Build & Deploy; a
  static site has no block list, and a rewrite rule never applies to a path where a file exists, so there is no stop-gap short of
  this), then the `cp` line is deleted and the root copies are removed (`git rm` the fifteen `*.html`, `version.json`, `config.js` and the
  eleven images at the root — the originals live in `src/static/`). Until step 2 **commit both `public/` and the root copies**, so
  the two carry the same build stamp whichever folder a site publishes. Check a host with `curl -sI https://<host>/CLAUDE.md`:
  `text/markdown` = still the root, `text/html` (the app) = switched. **Never put anything in `public/` or `src/static/` that should
  not be public**, and remember everything committed before the switch was public.
- **Addresses:** the club hub is `/`; each organization is its own path — `/mga`, `/lga`, `/smga`, `/<group id>`
  (`ORG_ID` = first path segment; `?org=` is the fallback used by the file:// tests). This needs **one Render rule** on
  each static site: Redirects/Rewrites → source `/*`, destination `/index.html`, action **Rewrite** (existing
  files such as cashier.html still win). `head.html` writes `<base href="/">` on http so relative files load from the
  root; links to the cashier / check-in / scoring pages and to the Flagstick crest are built from `SITE_BASE`.
- **Backend:** Supabase (Postgres + RLS + Realtime). Connection in `src/static/config.js` (anon key; protected by RLS). **Every login is made in the Flagstick portal
  or a hub's Logins page** — the old shared board login (`boardEmail`, vicepresident@wcccmga.org) and a stray sign-up were deleted from
  `auth.users` on Dec 1, 2026 at the owner's request; `boardEmail` is blank. Admin links (`hub_keys`) for the small groups still open those hubs.
- **External scripts (CDN, loaded on demand):** supabase-js 2.45.4 (jsDelivr), SheetJS (cdnjs, `loadXLSX()`),
  jsPDF 2.5.1 (cdnjs, `loadJsPDF()`), Google Fonts (Cormorant Garamond, Public Sans).

### Source → build
```
src/
  head.html            <head>, all CSS, the app shell markup (sidebar, drawer, toast)
  modcore.js           the four packages and their sub-modules (PACKAGES), normModules() for the old and new tenant rows, modulesOn()   [shared, loads first]
  core.js              data model, normalize(), storage, cloud save/merge (see §3)
  ui.js                every screen + the single edit drawer (openDrawer), render(), TT (tournament tabs)
  treasury.js          season ledger, budget vs actual, bank import
  golfcore.js          courses (WCCC Oak/Pecan ratings), WHS math, format engine (FORMATS registry, team handicaps,
                       leaderboards, match play, skins), scorecard renderer — see docs/formats.md       [shared]
  golf.js              Golf page: events, field, flights, groups, live scoring, printed cards
  games.js             small groups: Games with pots (finish, skins, dots, side games, by hand), live scoring via golf events, Ledger
  rounds.js            tournament Rounds & results: rounds with formats → scoring events from the field, combined results,
                       finishes to the Calcutta                                                       [loads last]
  calccore.js          Calcutta pure logic                                                            [shared]
  pdffonts.js          PDF_FONTS: base64 TTFs for jsPDF (Public Sans 400/700/800, Cormorant 700 w/ lining digits)
  calcutta.js          Calcutta tab: lots, bidders, buyers & shares, money, setup, cashier link, bidder sheet PDF
  checklist.js         Checklist tab
  ckcore.js            check-in merge logic                                                            [shared]
  checkin.js           Check-in tab + registration link
  raffle.js            50/50 Drawing tab, drawing screen, official record PDF
  payouts.js           Calcutta payouts math (calcPayouts, ties) + Results / Payouts sub-tabs
  surveys.js           Surveys: anonymous member surveys (sections → questions, public link, results, CSV)
  signup.js            Player registration: a tournament's public sign-up page (the Field tab's card, the published copy, entries → the field)
  memreg.js            New member registration for an association: Settings → Member registration, the public page /<org>/register, the Members page's
                       approvals — member-reg-setup.sql, tests/test_memreg.py                                                   [after signup]
  points.js            Season points — the Top 50: the rules, the Golf Genius standings imported and matched to members, meetings, the Members page's
                       Top N tab, `pointsPub()` for the website's tab — tests/test_points.py                                              [after site]
  site.js              The organization's website: Settings → Website (on / off, the Flagstick address and the organization's own domain, the welcome, sections,
                       documents uploaded to the public bucket `sites`, extra dates), `sitePub()` → `org_sites`, the public page /<org>/site or www.<domain> — org-site-setup.sql,
                       tests/test_site.py                                                                                                   [after memreg]
  office.js            Flagstick's back office in the portal (app.flagstickhub.com): the sales pipeline, estimates, contracts that bill themselves,
                       invoices and payments, the catalog — flagstick-office-setup.sql, tests/test_office.py                 [after portal]
  propcore.js          Proposals, the shared core: `propPrice(deal, lib, T)` (a proposal's lines priced for a contract length), the agreement text and
                       `agreementSections`, `proposalPDF(pub, crest)` / `agreementPDF(pub, crest)` — the hub and proposal.html draw from the same copy   [shared, before proposals]
  proposals.js         Flagstick's price book in the portal (plans = bundles of items, items, promotions, the agreement, settings), the proposal builder,
                       the proposal record, sending, the online acceptance, Subscribe → the contract — flagstick-proposals-setup.sql, tests/test_proposals.py   [after office]
  tour.js              The guided demo: ?demo=1 runs a chaptered walkthrough of the whole product on the club's own data (the portal's Demo button)   [loads last]
  crm.js               Contacts — the CRM layer: companies & households (CLUB.companies), people with a company / title / role / tags, sponsorships by
                       party (company, household or individual) with their cast, derived relationship tags, notes; the nonprofit's Contacts page
  billcore.js          the member statement PDF page (statementPage), shared by the hub and the member portal            [shared]
  billing.js           Member accounts & billing (module 'billing', club hub, staff only): classes, the monthly run, tax/service,
                       minimums, finance charges, aging, statements, GL export, Stripe Connect, the mail function
  pay.js               Online payments through Deluxe: the club's credentials (Billing setup), payFn → the `payments` function, cardSheet (the hosted form),
                       refunds and cards on file on the account page, autopay for Run statements
  pos.js               Point of sale (module 'pos'): outlets, products & stock, the register, tickets to accounts or cash / card
  poslib.js            the item libraries: the club F&B menu with modifiers (FNB_LIBRARY), the golf shop (SHOP_LIBRARY), the racket shop (RACKET_LIBRARY) → posLibraryDrawer
  bookings.js          Bookings (module 'club'): the tee sheet, courts, cabanas, pool, lessons — the sheet, check-in, fees, blocked times, the printed sheet
  staff.js             Staff across departments: the club's staff list with PINs and departments, the schedule builder, the time clock, timesheets
  calendar.js          The club calendar (every sheet, closure, event and shift, by department) and club events
  settings.js          Settings: white-label branding (the logo on every output), module setup (General · Food & beverage · Shops); the e-mail card points at Communications
  comms.js             Communications: where an organization e-mails from (Flagstick · the club's domain, with the club's consent · its own), text messaging through Twilio
                       (the house number or the club's own, consent, templates, the inbox and threads) — comms-setup.sql, the `sms` / `sms-inbound` functions
  notices.js           The Communications hub (rail: Membership → Communications hub): notices to the membership — a rich e-mail composer in the organization's template
                       with the sender's signature, texts through smsSendDrawer, the log — notices-setup.sql, the `mail` function's `broadcast`
  poscore.js           checkTotals: the money on a check (service charge, tax, tip), shared by the hub and the station page   [shared]
  autoupdate.js        version.json polling + safe reload (__BUILD__ placeholder)                     [shared]
  static/              the files served as they are, copied into public/ by the build: config.js, favicon.png, apple-touch-icon.png,
                       icon-192/512.png, flagstick-icon.svg, flagstick-crest(.svg|.png), flagstick-crest-light(.svg|.png), og-rules.png / og-scoring.png (link-preview pictures)
  cashier_src.html     cashier page   (markers /*CALCCORE*/ /*AUTOUPDATE*/)
  checkin_src.html     check-in page  (markers /*CKCORE*/  /*AUTOUPDATE*/)
  score_src.html       live scoring   (markers /*GOLFCORE*/ /*AUTOUPDATE*/)
  gamecast_src.html    GameCast: follow a game live, read-only, no group ID (markers /*GOLFCORE*/ /*AUTOUPDATE*/)
  survey_src.html      public survey page (marker /*AUTOUPDATE*/ only)
  register_src.html    player registration page: the tournament in full, find your name, add partners or ask the shop (marker /*AUTOUPDATE*/ only)
  member_src.html      the member portal: sign in by e-mail link, balance, statements, pay online, autopay (markers /*PDFFONTS*/ /*BILLCORE*/ /*AUTOUPDATE*/)
  pos_src.html         a register station on the floor: PIN lock, tables and tabs, the check, send to the kitchen, pay, receipt (markers /*PDFFONTS*/ /*BILLCORE*/ /*POSCORE*/ /*AUTOUPDATE*/)
  expo_src.html        a kitchen expo screen: the rail of fired courses for one prep station, bump / recall (marker /*AUTOUPDATE*/)
  clock_src.html       a time clock kiosk: PIN pad → clock in / out for one department (marker /*AUTOUPDATE*/)
  proposal_src.html    a client's proposal page: the offer, the contract lengths to choose from, the scope, the timeline, Accept, both PDFs
                       (markers /*PDFFONTS*/ /*BILLCORE*/ /*PROPCORE*/ /*AUTOUPDATE*/)
build.sh               → public/: index.html, cashier.html, checkin.html, score.html, rules.html (the scoring page under its own address and link-preview tags), gamecast.html, survey.html, register.html, book.html, auction.html,
                         member.html, pos.html, expo.html, clock.html, proposal.html, version.json + src/static/ (and, until Render publishes public/, the same at the repo root)
```
`index.html` = `head.html` + one `<script>` of the modules **in the order listed in `build.sh`** + `boot();`.
Everything shares one global scope (no modules/imports) — later files may call earlier files' functions, and
several files extend shared arrays at load time (e.g. `TT.splice(...)` to add tournament tabs, `NAV` items).

**Always edit `src/`, then run `./build.sh`.** Never hand-edit anything in `public/` (or the root copies) — they're overwritten.
Commit `src/`, `public/` and, until Render publishes `public/`, the root copies (Render serves the built ones).

`build.sh` stamps every page with the same build id and writes `version.json`; open devices notice the new build
within ~1 minute and reload at a safe moment (nothing unsaved, no drawer/modal open, not mid-typing). So **every
deploy must include `version.json`**, and all the pages must be rebuilt together (mismatched stamps = reload loops).

### Workflow
```
./build.sh                    # builds + syntax-checks every page (node --check)
python3 tests/smoke.py        # every page + every hub screen/tab renders with no script errors
python3 tests/test_payouts.py # Calcutta tie-splitting / owner payouts end to end
python3 tests/test_sync.py    # migration + two devices on a shared fake database (see §3)
python3 tests/test_score.py   # the public scoring page against the fake: mid-round changes reach open phones/boards
python3 tests/test_tenants.py # tenants, the portal, staff / board logins and scope, invite links — against the fake
python3 tests/test_survey.py  # a survey from the template → public link → anonymous answers → results, against the fake
python3 tests/test_finish.py  # a game wrapped up from the phones (close → skins → draw → payouts) and taken into the hub, against the fake
python3 tests/test_billing.py # the Club-management tier against the fake: accounts, the billing engine, statements + e-mail, the member portal, POS, bookings
python3 tests/test_signup.py  # player registration against the fake: open the page, enter alone / with partners / ask the shop, no blanks, no doubles, into the field
python3 tests/test_wolf.py    # a cart's wolf on the scoring page against the fake: set-up, picks, money net zero, two phones, a stale phone, the hub card
python3 tests/test_sidegames.py # Banker, Flip and the round robin in a cart: the range and the bets, the bank passing, coins and birdies, the partner draw with no repeats, the hub card
python3 tests/test_hammer.py  # Hammer in a cart: thrown, accepted (×2, the hammer passes), hammered back (×4), declined (a forfeit at the bet before it), the shaved birdie, eagles triple, 3–5 players
python3 tests/test_cartgame.py # a cart game: five players, no pots, one group, the phone offers the side games and has no Finish tab; browsing ahead writes no pars
python3 tests/test_sponsorteam.py # a sponsor tier that includes a team: TBD seats in the field, counted as players, named one by one, dropped with the package
python3 tests/test_schedule.py # a tournament's schedule across the days before and after the golf, sorted by time, on the registration copy
python3 tests/test_payments.py # online payments through Deluxe against the fake: credentials → connected, the portal's hosted form → a payment posted once, a declined card, autopay, refund, charge card on file, the hub register and a station's card sheet, the wallet, the staff view, the invitations
python3 tests/test_tour.py    # the guided demo: every step on three hubs, the chapter picker, resume / restart / end, no tour without ?demo
python3 tests/test_crm.py     # companies & contacts: a company and its people, a sponsor picked from the list (its contact onto the directory), the record, the MGA's link-by-name, one write, a scoped login reads only; a nonprofit's Contacts (household, individual sponsor, billing contact, named seats → golfers, tags, person record, vendor)
python3 tests/test_comms.py   # Communications against the fake: e-mail modes (own domain → DNS → verified, the club's consent for its organizations, the fall-back), texting (own number → verification → approved, consent from the editor and the portal, a send with the prefix, a reply routed to the organization that texted, STOP, the house number, the unknown and ambiguous phones, the portal inbox); the house number opened for one club (typed texts as “Flagstick Golf (Pines):”, replies, Texts OK, consent on file with its source, STOP wins, closed again)
python3 tests/test_office.py  # Flagstick's back office in the portal against the fake: a club through the pipeline, a proposal from its modules (PDF, sent, accepted, subscribed → the hub's modules switched on), the contract's billing cycle (idempotent), a payment, a void, the hub paused for non-payment, review mode
python3 tests/test_proposals.py # proposals against the fake: the price book (a sum-priced plan, a promotion with a rate card), the builder pricing 12 / 24 / 36 months under a rate card with set-up waived, a price lock and an opt-out, a free month, Send (link + both PDFs), the client's page on a desktop and a phone, acceptance at another length, the hub taking it, Subscribe → the contract's term / notice / promotional cycle / modules, the free first invoice, the agreement's conditional clauses, a pre-builder proposal
python3 tests/test_allow.py   # a game at 90% with its skins at 85%: the day's allowance and a competition's exception on the hub and a phone; a game that sets neither reads 100%
python3 tests/test_memreg.py  # new member registration against the fake: Settings on, the public page, a roster name unlocked by the e-mail on file (the wrong one refused), a new person, approve (directory, membership, dues, consent, the BAND text), decline, off
python3 tests/test_notices.py # the Communications hub against the fake: the composer, the signature from the board seat, the audiences, the branded preview, a broadcast, the log; the Settings tab; the club hub
python3 tests/test_site.py    # the organization's website against the fake: Settings → Website (host, welcome, a document upload, an extra date, on), the org_sites row (board as names and roles, events with an open sign-up link, no members), the public page on desktop and a phone, site_by_host, Members on → names only, off
python3 tests/test_points.py  # season points against the fake: the Golf Genius export imported and matched, the hub's own tournaments and meetings counted, a hand link, an adjustment, the rules, the website's Top N tab on a desktop and a phone, off
python3 tests/test_site_server.py # the site server for an organization's own domain: the branded title / icons / Open Graph tags, /site-icon.png, Flagstick hosts untouched, the rewrite
python3 tests/test_packages.py # the four packages and their sub-modules against the fake: a golf-only club's rail, Facility without billing (Online payments in place of Billing setup, only its facilities), a nonprofit on the old and the new row shape, the portal and the public booking page refusing, the normalizer
python3 tests/test_allowance.py # spending allowances on a family account against the fake: acctPost's rules, the hub register, the editor and the Family card, a court fee outside the allowance, the holder's / child's / spouse's portals, the hub reading the portal's change, a station check and member_book refused past it
python3 tests/test_rules.py    # the tee handicaps are figured from (Field step, event details, Tournament details → every player), the tee box challenge, scorecards with every tee's yardages, the rules sheet and the pairings sheet (PDF), the e-mail to the field against the fake
python3 tests/test_teams.py    # the event builder: Field → Flights → Teams → Groups on a tournament round (one flight, the A-B-C-D snake, by hand, groups one team each, the hole-assignment board dragged with the mouse, the holes a shotgun uses, two flights) and on a Golf event of its own; stroke play has no Teams step
python3 tests/test_scoringoff.py # live scoring off: a round starts off, every link (a group's own, the plain one, the leaderboard screen, GameCast) reads the one sentence, the server refuses a join and a score, the hub's switch on the Rounds tab / event page / dashboard, waiting phones open when it is turned on, off mid-round holds a phone's score, a closed round put back to off
python3 tests/test_cartsigns.py # cart signs: the Cart sign column of the Groups list, nothing ticked, two groups → four half-letter signs on two pages (two players a cart, lowest index first, the hole, the tee, no index), tick all / clear, the download
python3 tests/test_skins.py    # other competitions on a round: Event details → Add a competition (skins only on a scramble nine; net, a set pot), the published copy without the pot, a net stroke / a tied hole / a team only leading, the pot to the cent on the hub's card and by team, the phone's chip with no money, gross, hidden, removed; a best-ball round with a stroke play and a best ball beside it
python3 tests/test_eventcomms.py # a tournament's Communications tab against the fake: the templates written for the tournament, its own audiences (the field with a guest, entry fee not paid, said yes, not signed up, sponsors), a notice filed under the tournament and named in the main hub, another tournament's tab empty, a saved template, a blank in [brackets], Send again, the cursor kept through a background render, a phone
python3 tests/test_budgetlog.py # the budget change log against the fake: two logins on two devices, a line added / changed / removed, an actual, the entry fee, a pledge, an organization line, the dues — each a row under the login that made it, once; browsing and non-budget edits log nothing; one edit still one write; the card on the Budget tab and the Budget page, the CSV, an admin link, the pure diff (an event, a fold, a 200-change save)
python3 tests/test_teebox.py   # tee boxes played on the scoring page against the fake: the switch in Tournament details, no score before the tee box, a box used up struck out and refused by the server (a stale phone, another group's ID), the back nine fresh, a pick changed, the Tee box row on the phone's and the hub's scorecard, off, Reset setup → Scores
python3 tests/test_boardscroll.py # the leaderboard screen scrolls by itself: rest, crawl with the title and column heads held, the foot, the fade, the top again; a repaint keeps the place; a hand on the page; a short board; scroll=0; two flights in turn; a phone's own board never moves
python3 tests/test_skinspay.py # a tournament's Skins payouts tab against the fake: no tab without skins, provisional mid-round, each team's money and each player's share to the cent, paying a team / a player (marks on the event, never published), a score corrected after paying, Final, the payout sheet PDF, a phone, no pot, removed
python3 tests/test_resultsmail.py # the Results template on a tournament's Communications tab: the top three filled in from the scores with scoring still open and no scores loaded, a fresh read on the pick, a tie, an unfinished card named in a [bracket], closed, Start from, nothing scored
python3 tests/test_swing.py     # The Swing: the designer's two stakes, Pick the swingers, the figures bet by bet (zero-sum, a tie a push, open bets), net strokes, Settle (signed figures, who pays whom), the phone's board, the Finish tab, the hub taking it in, GameCast without it
python3 tests/test_scoreentry.py # scores entered in the hub a card at a time: digits move on and save, a ten, an ace, Backspace, Next player, tabs, a bad score, Done / Close, Next group, a card per team in a scramble, locked one-ball holes, a row per hole against the fake
python3 tests/test_drawerscroll.py # a long drawer on a phone: Pick teams with 20 players scrolls to the last row and saves it; a clipped list in any drawer is never squeezed
python3 tests/test_sideledger.py # side games on the Ledger against the fake: a cart's wolf snapshotted on the game (one write, zero-sum) and counted in each net, no write on browsing, the next hole, a corrected card, a failed read, an admin link through hub_key_side, an old game read only when opened, End it
python3 tests/test_waltz.py     # the Waltz with its option: 1-2-3, 2-3-4, 3-2-1, 4-3-2, 1-2 and 2-1 scored against hand sums, every ball on 9 and 18 on and off, small teams, a reverse waltz from before, a phone, the event and round editors, the library
git add -A && git commit && git push origin main  # Render deploys main to app.wcccmga.org
```
Tests need `pip install playwright && playwright install chromium` and `cd tests && npm i xlsx@0.18.5`.
smoke/payouts run the pages **in local mode** (stubbed `config.js`, no Supabase; `?org=mga` / `?org=club`).
`test_sync.py` runs them against `tests/fake_supabase.js` + `FakeDB` in `_harness.py` (shared in-memory rows,
compare-and-swap, 250 ms polling "realtime"). If you change `core.js` saving/merging or the member API, keep it green.

---

## 2. Data model

**Tenants first** (`tenants-setup.sql` + `portal-setup.sql`, `docs/tenancy.md`, `src/portal.js`, `src/logins.js`,
`tests/test_tenants.py`): a client is a row in `tenants` (`slug` = subdomain, `plan` preset, **`modules`** switchboard,
`status` prospect/trial/active/suspended/inactive, extra `hosts`, address/contact fields, `login_email`); every row in
`mga_hub` / `golf_events` / `golf_scores` / `calcutta_share` / `hub_keys` carries `tenant`, `mga_hub`'s key is
`(tenant, id)`. **Packages — four, each with sub-modules** (`src/modcore.js`: `PACKAGES`, `normModules`, `modulesOn`, `catalogPackages`, `applyPackages`; the owner, Dec 8, 2026:
"4 Packages that can be toggled on and off for each client… sub modules that can be added or removed as well that way a club only sees the features it
wants to use"): **Golf management** (`golf`: tournaments · golfevents · library · courses · associations · groups), **Facility or club management**
(`facility`: teesheet · racket · aquatics · lessons · rooms · pubbook · pos · closeout · golfshop · racketshop · staff · payments · reports), **Member
billing / private club** (`billing`, needs facility: accounts · family · portal) and **Fundraising / nonprofit** (`fund`: fundevents · auctions · raffles ·
checkout · contacts). Always on, no package: the directory, the calendar and club events, the Communications hub, surveys, the website, logins,
Settings, treasury and budget; **Dues collection rides with Associations** (the associations' dues — moved out of Billing so Walnut Creek, golf-only,
keeps it). `tenants.modules` = `{golf:{tournaments:true,…}|true|false, facility:{…}, billing:{…}, fund:{…}}` (a package `true` = every sub-module);
**the old flat rows are read as the same shape, no row was rewritten** (club → Facility + Billing whole, pos → the registers without the bookings
(`POS_ADDON_SUBS`), events → Fundraising whole, billing alone → off); `hasModule(k)` takes a package id, a sub-module id or an old key
(`MODULE_ALIAS`: club → facility, events → fundevents); `tenantModules()` caches the normalized set; `planOf(m)` = 'club' once billing or a booking
sub-module is on, else 'golf' (the registers-only add-on prices on the golf plan). Gates: billing.js `acctOn` ('accounts'), `familyOn`, `portalOn`,
`duesOn` ('associations'), `reportsOn`; bookings.js `bookOn` (facility + any of `BOOK_SUBS`), `facOn(f)` by kind (`facSub`: tee → teesheet, court →
racket, pool / cabana → aquatics, lesson → lessons, room → rooms; a racket or aquatics facility also needs its department's switch), `bookFacilities()`
/ `facKinds()` are the lists the hub shows, `pubOn` ('pubbook'); pos.js `posOn` ('pos'), `closeoutOn`; staff.js `staffOn` ('staff'); pay.js
`payModule` ('payments') — Billing setup becomes the **Online payments** card alone when accounts are off (the rail entry reads so); fund.js
`fundOn` ('fundevents'), `fundTabs` drops the auction / raffle / checkout tabs by sub-module; crm.js `contactsOn` ('contacts'); golf.js hides the
Courses tab; ui.js `NAV_GATE` (tournaments, golf, library, games, ledger, golfshop / racketshop, racket / aquatics staff, collections, calendar and
events always). Settings → General carries a read-only **What's on** card (`whatsOnCard`). The member portal (`member_src.html`) and the public
booking page (`book_src.html`, marker `/*MODCORE*/`) read `tenant_lookup`'s `modules`: the portal refuses when 'portal' is off and lists only the
facilities of the sub-modules on (`ME.online` off without 'payments'); book.html refuses when 'pubbook' is off. **The portal** (portal.js
`pkgCards` / `wirePkgCards` / `readPkgCards` / `paintPkgCards`): the client record and New client show the four package cards with their sub-module
boxes — a package ticked starts with every feature, Billing is locked until Facility is ticked (the owner, Dec 8, on the first cut of plain checkboxes: "doesn't look as clean as it should": each package is a `.pkg` card with a switch (`.sw`), the name and one line, an "n of m" count on the right, and its features as a grid of `.pill` toggles — navy when on; a package that is off folds its features away, "needs Facility" shows only while it is locked); the type of client paints its starting set
(`CLIENT_KINDS[].modules` in the new shape); Save writes the new shape and `plan`; the Clients list chips the packages beyond the plan (partial ones
as "n of m"). **The office**: a catalog item's `module` is a package id, or the old composite values the live catalog carries (`club` = Facility +
Billing, `pos` = the registers add-on, `events` = Fundraising; `catalogPackages`); `applySubscription` → `applyPackages` turns the contract's
packages on **keeping a package's sub-module settings when it is already on**; a lead's "What they are after" chips are the packages; a new
proposal preselects one catalog item per package wanted. `MODULE_CATALOG` is now an alias of `PACKAGES`; `PLAN_PRESETS.club` = golf + facility + billing.
`tests/test_packages.py`. Code checks `hasModule('accounts')` for accounts, `'pos'` for the register, a booking sub-module for bookings.
**Logins** (`tenant_users`): role `staff` = the whole club, created by Flagstick in the portal; role `org` = only the
organizations in `orgs` (a board login), `manage` = a board administrator who invites its own board; staff invite boards
from the club hub's Logins page. RLS does the isolation: `can_org(tenant, org)` on every data table, `can_manage_login()`
on `tenant_users`; a board login gets the club document cut down through `scoped_read()` / `scoped_people()` (core.js:
`SCOPED`, `SCOPE_ORGS`, `GRANT`, `canManageLogins()`), exactly like key mode. core.js: `PORTAL`, `resolveTenant()` →
`tenant_lookup(host)` → `TENANT` / `TENANT_INFO`, `tq(q)` / `trow(o)` on every row query, `checkAccess()` → `my_access()`
after sign-in; `AUTH_HASH` + logins.js `authLanding()` handle invite / reset / one-click sign-in links. Until the
migrations have run the RPCs are missing and the app behaves as before. Privileged account actions go through the Edge
Function `supabase/functions/admin-users` (create with password, invite, set password, delete, `sso`); logins.js falls
back to a side-client sign-up and reset e-mails when it is not deployed. **New tables get a `tenant` column and a
`can_org` policy; new features belong to a module and check `hasModule()` at their entry points; switching a module off
never deletes data.** The portal (Flagstick admins only, `app.<domain>` or `?portal=1`; www and the bare domain are the
marketing website): Clients by status → client record (subscription + boxes, details, contacts, staff logins, the
club-managed board logins, activity), new client (+ empty club document + first staff login), Team, Activity.

**One JSONB document per organization**, all in `mga_hub`, each normalized by `normalize(doc, meta)` in core.js:
```
club row (CLUB)  = { v, id:'club', kind:'club', name, short, crest?,
                     members:[ Person ],              ← the master directory (first,last,email,phone,hcp,hcpAt,ghin,
                                                        memberNo,ggId,address…,status = club status)
                     orgs:[{id,kind:'association'|'group',name,short,crest?,archived?}],
                     activeSeason, seasons, board, tournaments, golf?, migratedAt?, _rev,_w,_at }   ← the club's own hub
org row (db)     = { v, id:'mga', kind, name, short, activeSeason,
                     memberships:[{id:<person id>, status, joined, notes}],   ← who belongs here + per-org fields
                     board, seasons:{[year]:{...}}, tournaments:[ Tournament ], golf?, ledger/treasury…, _rev,_w,_at }
Tournament = { id, name, season, days, startDate, field:[{id,memberId,team,paid,skins,answers,checkin?}],
               fieldQuestions:[...], sponsors, tiers, income, perPlayer, lines, dayItems, actuals, schedule,
               decisions, calcutta?, checklist?, raffle?, checkinShare? }
```
- `db` is the organization on screen; `CLUB` is the club document (`db===CLUB` in the club hub, `isClub()`). Code never
  touches `db.members`: use `members()` (read-only views = person + this org's status/joined/notes), `memberById(id)`,
  `persons()`/`personById(id)` (directory), and write through `upsertMember(id|null, data)` / `removeMember(id)`
  (which keep both documents right) — `memberSnapshot()`/`memberRestore()` for undo. A person is one record
  club-wide; removing someone from an association only ends the membership.
- **The rail is sectioned by department and the sections collapse** (ui.js `NAV_SECTIONS` per organization kind; the
  owner, Oct 2026: "Golf needs a subsection… Food & beverage… Membership", then "tennis and golf need to be separate, and
  same with pool… collapsible", then "rename… racket sports… aquatics"): club = Dashboard · **Golf** (Tournaments, Events &
  live scoring, Tee sheet, Game library, Pro shop, Staff & schedule) · **Racket sports** (Bookings, Pro shop, Staff &
  schedule) · **Aquatics** (Bookings, Staff & schedule) · **Food & beverage** (Register, Tickets, Menus & products, Staff &
  schedule) · **Membership** (Directory, Member accounts, Dues collection, Billing setup, Logins) · **Club** (Calendar,
  Events, All bookings, Staff, Reports, Organizations, Treasury, Budget, Surveys); association = Dashboard · Golf ·
  Membership (Members, Board) · Money (Treasury, Budget) · Surveys; group = Dashboard · Golf (Games, Ledger, Tournaments,
  Golf) · Members · Surveys. `ORG_NAV` still says which keys an organization kind may show and `NAV_GATE` adds the module
  / role checks (a department's Bookings / Pro shop only show when a facility / shop outlet belongs to it).
  **Departments** (`DEPTS` in bookings.js: golf · racket · aquatics · fnb · club; `DEPT_FIX` maps the old tennis / pool
  names): a facility carries `dept` (`facDept(f)`, default by kind: tee and lesson → golf, court → racket, pool and cabana
  → aquatics, room → club; "Run by" in the facility editor), a shop outlet carries `dept` golf | racket (`outletDept(o)`,
  restaurants are 'fnb'; "Shop run by"), a staff member carries `depts`, a shift and an event carry `dept`. Entries that are
  views of another page (`NAV_PAGE` + `NAV_DEPT`: teesheet / racketbook / aquabook → bookings filtered to that department,
  `BK.dept`; bookings = every facility; proshop / racketshop → pos with `POS.dept`; golfstaff / racketstaff / aquastaff /
  fnbstaff → staff with `ST.dept`; posmenu → possetup) light up through `navActive()` / `NAV_OWNS` and open through
  `navGo()`. Members book everything from the one Book card in the portal; the hub keeps a sheet per department. Section
  headers are `.navsec` buttons: a tap collapses the section (`toggleNavSec`, remembered per hub in localStorage
  `fs_navcol_<org>`); the section holding the page on screen never hides it. The rail scrolls; tablet widths 900–1100
  keep a 220 px rail; below 900 the rail is the drawer behind the top bar.
- **Every department books lessons; aquatics books cabanas** (`bookSettings()` seeds Golf lessons, Tennis & pickleball
  lessons, Cabanas (kind `cabana`, 4-hour slots), Swim lessons once — `b.v2`; a removed one stays removed).
- **Closed times on a sheet** (`blocks-setup.sql`, table `booking_blocks`: facility, date, `from_t` / `to_t` (HH:MM,
  to exclusive), `units` ([1,2] or null = all), reason; RLS `can_staff`): the sheet's **Block times** turns on select mode
  (`BK.selMode` / `BK.sel`; `wireSelect`: tap or drag across cells with pointer events, a finger works) → **Block N times**
  → `blockDrawer` (reason; bookings inside are counted and left alone) → `blockRows` compresses the picked cells into the
  fewest rows (consecutive slots per unit; a run shared by every unit is one row for all). **Close the course / Close it**
  (`closeFacilityDrawer`): a day or a range (≤ 62 days), all day or from–until, some units or all, a reason — one row per
  day. Blocked cells render hatched with the reason (`.bc.blk`); a note above the sheet lists the day's closures; tap one →
  `blockInfoDrawer` (what is inside; Remove the block). `BLK.rows` loads the last 60 days on; local mode in localStorage.
  `member_slots` now returns `blocked` (the portal greys those slots with the reason) and `member_book` refuses a blocked
  time ("not available — <reason>"). The calendar shows closures too.
- **Staff across departments** (`src/staff.js`, `staff-setup.sql`; the owner: "the pins are associated to the staff
  logins and as well as the departments"): one list, `CLUB.staff = [{id, name, role (STAFF_ROLES: server, bartender,
  manager, pro, attendant, lifeguard, staff), depts:[…] ([] = everywhere), outlets ([] = every register of the department),
  pin (sha256 of tenant:pin — the same PIN unlocks a register and clocks in), email (their hub login, optional), active}]`;
  `clubStaff()` folds the old `CLUB.pos.staff` in on first read (`posStaff()` is now an alias). `staffMemberDrawer(x,dept)`
  is the one editor (Settings → Food & beverage's Staff & PINs card and the Staff pages use it). SQL: `club_staff(club)`,
  `station_dept(station, club)`, `staff_fits(x, station, dept)`; `pos_boot` / `pos_pin` read the club list and a register
  sees the people of its outlet's department (fnb, or the shop's golf / racket). **Schedule builder**: `CLUB.shifts =
  [{id, staffId, dept, date, start, end, where, note}]`; the Staff page (`vStaff`, `ST.dept` from the rail: a department's
  people or everyone with a department seg) shows the week (Mon–Sun, ‹ › This week), tap a day cell → `shiftDrawer` (who,
  department, where — the department's outlets / facilities as hints —, start / end, note, repeat: same day for 4 weeks or
  Mon–Fri this week), **Copy last week**, hours per person, **Print the week** (`schedulePDF`, landscape, branded).
  **Time clock**: rows in `staff_clock` (tenant, staff_id, name, dept, in_at, out_at, station; RLS `can_staff`), written
  through `staff_clock(key, pin, action status|in|out)` from a **clock kiosk** (`clock_src.html` → `clock.html?k=TOKEN`:
  a `pos_stations` row of kind `clock` bound to a department — `pos_stations.dept`, `outlet` now nullable —, made from the
  Staff page's **Time clock link** → `clockLinkDrawer` → `newStation(null,'clock',name,null,dept)`; PIN pad → "Sam · on the
  clock since 9:02 / Clock in | Clock out", back to the pad after a few seconds; the token stays in localStorage `fs_clock`)
  or from a **register's lock screen** (pos_src.html: "Clock in / out" toggles `CLOCKMODE`, the PIN then runs `clockFlow`).
  The hub reads the last 45 days (`clockLoad`, `ST.clock`): who is on now, hours this week per person, an "out" link to
  close a forgotten clock-in (`clockFix`), **Timesheet CSV** (`timesheetCSV`). The fake emulates `staff_clock`.
- **The club calendar and events** (`src/calendar.js`): **Calendar** (`vCalendar`, `CAL`): a month grid with per-day chips
  (bookings per facility, events, closures, people on shift) and a day panel listing everything in time order
  (`dayItems(d, dept)`: bookings → `bookingDrawer`, closures → `blockInfoDrawer`, events → `eventDrawer`, shifts →
  `shiftDrawer`), filtered by department (Everything · Golf · Racket sports · Aquatics · Food & beverage · Club). **Events**
  (`vEvents`, `CLUB.events = [{id, name, dept ('club' | a department), date, end, start, finish, where, descr, public}]`,
  `eventDrawer`): the Boo Bash, movie night at the pool; public ones reach the member portal (`member_me` → `events`, the
  "What's on" card).
- **The course library** (`courses-setup.sql`, table `courses`; the owner, Nov 2026: "a nav rail item called Courses… our library of
  courses, the tee boxes… scorecards… each tenant will have a default course or courses… Walnut Creek… pick from either Oak or Pecan,
  or the library of any other course… Data Center Open… tournaments at different courses"): one row per course, `tenant null` =
  Flagstick's library (every client reads it, Flagstick writes it in the portal), `tenant` set = a club's own course (its staff add it
  from Golf → Courses → New course; every organization of that club sees it; the portal can move it into the shared library).
  `data = {par:{M,W}, hcp:{M,W}, tees:[{name, rating:{M:{cr,slope},W:{…}}, yards|null}]}` is exactly the shape `WCCC_COURSES` carries;
  `geo` = hole centerlines for GameCast; `verified` = checked against the printed card / the USGA database; `source`. `tenants.courses`
  = the client's default course ids (`tenant_lookup` returns them; the portal's client record → **Choose courses**). core.js: `LIB`,
  `loadCourseLibrary()` (with the club document in `startCloud`; the portal loads it too), `libraryCourses()`, `libCourse(id)`,
  `courseFromLib(row)`, `tenantCourseIds()`. **The library is searched on the server, never downloaded whole** (Nov 19, after the
  catalogue import put 20,000 rows in it — the old `select('*')` pulled 24 MB into every hub at start-up): `LIB.full` is the cache of
  full rows (`libCourse(id)` is the sync read; `loadTenantCourses()` warms the tenant's defaults before the first render, `adoptCourse` /
  `saveClubCourse` / the portal editor fill it), `libGet(id)` / `libGetMany(ids)` fetch on demand, `libWarm(ids, cb)` fetches once for a
  synchronous renderer (`courseById`'s fallback, the Courses tab's badges) and calls back, `libSearch({q, country, state, owner, verified,
  limit, offset, tees})` pages a filtered query (`name / club / city ilike`, `{count:'exact'}`, light columns + `tees:data->tees`), and
  `libRegions()` reads **`course_regions()`** (`courses-search-setup.sql`: counts by country and region, `own`, `ver`). `COUNTRY_NAMES` /
  `REGION_NAMES` (US, CA, AU) / `countryName` / `regionName` / `placeText` name places. The hub's `coursePickerInline` searches as you
  type (debounced; the club's own courses first when the box is empty); the portal's **Courses** page is search + Country (with counts)
  → Region (with counts) + All · Verified · Unverified · Clubs' own, 50 a page with Show more; `clientCoursesDrawer` searches the same
  way. The fake emulates `in` / `not` / `or` / `ilike`, the count and `course_regions`. golf.js: **a document keeps a copy of every course it uses** (`golf.courses`, `lib` = the
  library id, same ids) so events, phones and PDFs never read the table — `defaultCourses()` seeds a new document from the tenant's
  defaults (Walnut Creek's two without tenancy; a stand-in "Home course" card when a client has no defaults, flagged on the Courses
  tab), `adoptCourse(row)` copies a library course in, `courseById(id)` falls back to the library, `homeCourseId()` replaces every
  hardcoded `'oak'`. **Every course `<select>` is `courseOptionsHTML(sel)` + `wireCourseSelect(sel)`**: the document's courses, then
  **Other course…**, which opens `coursePickerInline` (a search over the library right under the select; a tap adopts the course and
  selects it) — the game designer, the quick setup, the group editor, the game page's groups card, the flights plan (tournament and
  event), and **Tournament details → Course** (`t.course`: round events and the flight plan start there — the nonprofit's away
  tournaments). `courseEditorDrawer(course,{onSave…})` is the one card editor (par / hcp rows with paste-18, tees with ratings and
  yardages, validation) — the hub saves a club's own course with `saveClubCourse` (a tenant row when staff, else the document), the
  portal's **Courses** page (`vCourses`, `libraryCourseDrawer`, **Import JSON** → `importCoursesDrawer`) writes the library.
  `publicEvent` publishes a course's `geo` with its card and GameCast prefers it over the built-in `COURSE_GEO`. **Bulk import**:
  `tools/courses/import_courses.py` (`GCA_KEY` in the environment — the GolfCourseAPI key is never committed) lists an area's courses
  from OpenStreetMap, pulls each scorecard (par, handicap, yardage per tee, rating and slope) from GolfCourseAPI and the hole lines from
  OSM where mapped, and writes rows for the portal's Import JSON; everything imported is **unverified** until someone ticks it. The
  **The whole catalogue** (`tools/courses/catalogue.py`, the owner, Nov 17: "bring in all 30,000 golf course API courses"): the API has no list
  endpoint and its search is a substring match capped at 25 with no paging, so `enumerate` refines every full query by one character until
  every query comes back short (checkpointed every 1,500 queries), `fetch` pulls each card once into `catalogue/details.jsonl`, `rows`
  builds library rows (non-US ids carry the country code; a slug collision gets the API id as a suffix; 9-hole and odd cards are skipped
  and counted) and `push` sends them 200 at a time to the Edge Function **`courses-import`** (`supabase/functions/courses-import`): it
  writes the library with the service role, never touches a verified row or a club's own course, and is guarded by a key whose SHA-256
  sits in `app_secrets` (`name 'courses_import'`; a table only the service role reads — delete the row when no import is running). The
  working files under `tools/courses/catalogue/` are git-ignored. GolfCourseAPI's "daily usage limit" is a rolling one, not a UTC day. The
  library started with Walnut Creek's Oak and Pecan (verified, with hole lines), Creighton Farms (verified against the VSGA listing),
  San Juan Country Club (yardages match the club's site; ratings unverified) and the Bushwood demo's two (owned by that tenant).
  `tests/test_courses.py` covers defaults → document, the picker, the published card and geometry, the Courses tab, the stand-in, a
  tournament's course, the portal page, the editor's validation and a client's defaults.
- **Supabase answers 1000 rows a request.** Every loader that reads a whole table goes through `selectAll(q)` (core.js; a copy
  rides autoupdate.js for the public pages): it pages a built query with `.range()` until a short page comes back. A season
  of `acct_items`, the register's tickets or a 72-player round's `golf_scores` all run past 1000 — without it the hub showed
  the oldest thousand and nothing else (found seeding the Bushwood demo, Nov 2026). Use it for any new table read.
- **Table caches and the session** (STN stations, BK bookings, BLK blocks, ST clock, POS tickets, ACCT ledger, MAILS): every
  loader reads localStorage until `acctCloud()` is true, and `boot()` renders the remembered page **before** the session is
  established — so a hub restored onto Settings → Food & beverage used to cache an empty local list and never list the
  stations. Two rules in core.js: each module registers a reset in `CACHE_RESETS` and `startCloud` runs them once the cloud
  is up (the page then loads the real rows); and a loader called while its load is in flight returns `PENDING` (a promise
  that never settles) — a second `.then(render)` on an immediately-resolved early return re-rendered, called the loader
  again and spun a microtask loop that starved the fetch and froze the page. Keep both for any new loader.
- **A club-tier tournament's year is the year it is played** (`tYear(t)` in core.js; the owner, Nov 19, on DCO's 2027 tournament
  sitting under 2026: "for nonprofits… what they are is fundraising years… tie tournaments to fundraising events, as well as filter
  year by year"): `seasonTournaments(y)` matches the start date's year on the club tier (an association's `season` as before),
  `normalize` writes that year back into `t.season` for club documents, and the Tournament details / New tournament drawers keep it in
  step, so a 2027 tournament set up in 2026 is a 2027 program on the Budget page, in Treasury, on the dashboard and on the
  **Fundraising page, which shows one fundraising year at a time** (the year bar): the events dated in it, the year's tournaments not
  yet part of an event (`loose`, from `seasonTournaments`), the thermometers and the year's KPIs; an undated event stays with the year on
  screen; the empty state names the other years. An event card for a golf day reads the linked tournament's players (`fieldSeats`) and
  sponsors. `tests/test_fund.py` ends with the next-year tournament case.
- **The year lives in the rail — one control for the whole hub** (the owner, Nov 19: "a global filter that lives in the nav rail…
  when the nav rail is set to 2027, the dashboard, the tournaments, the events and live scoring, everything is the instance of that
  year"): `#seasonBox` under the organization's name — ‹ year › with a select — reads **Season** on an association or a group
  (`db.activeSeason`, shared through the document, "+ New season…" still there) and **Year** / **Fundraising year** on the club tier
  (`view.year`, per device, remembered with the view). `setYear(y)` moves everything (`Y()`), leaving a tournament or event page for
  its list; `hubYears()` offers every year with a season, a tournament or an event plus this year and the next two. `yearBar()` now only
  adds a page's quarter switch (Reports); the dashboard, Budget, Treasury and Fundraising carry no year bar of their own. Pages that
  follow the year: the dashboard, Tournaments (`seasonTournaments`), Events & live scoring (`gEvents`: the year's events, plus undated
  or live-now ones), Games, Fundraising, Budget, Treasury, Reports, the club's Events page. The calendar keeps its own month.
- **The club runs on calendar years, not seasons** (the owner, Oct 2026: "turn the season functionality off on the club
  side… annual revenue, annual profits, as well as quarterly reports"; associations and groups keep their seasons).
  `Y()` for the club = `view.year` or the current year (a `db.seasons[y]` the club has not seen yet is created on the
  fly), the season box is hidden, the dashboard / Budget / Treasury carry a year bar (`yearBar()` / `wireYearBar()`: ‹ 2026
  ›) and read "2026", "Annual budget", "for 2026". **Reports** (billing.js `vReports`, module `billing`, staff only):
  year or quarter (`view.q`, `reportRange`, `clubReport`) — billed / net revenue / received / receivable at the period
  end, revenue by billing item with tax and service, receipts by method, the registers by outlet from the tickets
  (`shiftStats`), by month, the year's budget — CSV (`reportCSV`) and a branded PDF (`reportPDF`).
- **The club hub keeps every organization's document open** (`openOrgDocs()` in startCloud / `openLocal`, read with
  `orgDocs()` → [{meta, db}]). It reads them for the club calendar (`clubCalendar(y)`: the Tournaments page's second
  card and the dashboard's "Across the club") and for **Dues collection**; it writes to them only to mark a dues
  charge charged/collected. `persist()` saves whichever open documents changed, so those writes go to the right row.
- **Dues are billed by associations and collected by the club** (the club charges nothing of its own: `scalc()` gives
  the club no dues, its budget/treasury show no dues or 50/50 lines, and the raffle feature/tab is hidden in the club
  hub). Association season: `s.dues = {amount, installments, autoBill}`, `s.duesCharges = [{id, memberId, amount, desc,
  date, status:'open'|'charged'|'collected', chargedAt, collectedAt}]`, `s.duesPayments` (what the association has
  received, incl. `{method:'Club account', chargeId}` written by the club when it marks a charge collected).
  `billNewMember()` (from `upsertMember`, unless `{noBill:true}` — roster imports pass it) bills a new active member the
  full year; Members → **Bill dues** (`billDues()`) bills everyone who still owes and has nothing pending. The club's
  `vCollections` lists every association's charges for the season: put on account → collected (records the payment
  on the member in the association's document), cancel, CSV of open charges for the club's billing software.
- **Admin links** (`admin-links-setup.sql`, `hub_keys` table): the club hub → Organizations → an organization →
  *Admin links* creates `…/<org>#key=TOKEN` (`newAdminLink()`: random token, SHA-256 hash stored, the org row created
  if missing; shown once). Opening it without a board session puts the page in **key mode** (`HUBKEY` from the hash
  or localStorage `club_hub_key`, `KEYMODE=true`, `sessionOK=true`): `fetchRow`/`pushCloud` go through
  `hub_key_read` / `hub_key_write` (CAS by `_rev`) for that one organization, the club row arrives as a subset
  (directory, the org's own listing, game library — no tournaments/money/other orgs), writes to the club document only
  add people (`hub_key_people`; editMember locks existing people), golf publish/score/delete and cashier/check-in
  links use `hub_key_golf_event` / `hub_key_score` / `hub_key_golf_delete` / `hub_key_share` (`keyRPC(fn,args)`
  adds the key). No realtime in key mode — the 15 s poll carries updates. A revoked/unknown key → `keyRejected()`
  (sign-in card with a message, key forgotten). The link is for one organization: another path redirects to it.
- **Small groups** (`games.js`, group documents only): a game is players + any number of **competitions** ("pots"),
  all scored from one own-ball round. `db.games` = [{id, season, date, time, name, course, notes, status, **payWhen**
  'after'|'before', **settle** 'pot'|'net', golfEventId, players:[{id, memberId|name, paid, extraIn, gpid}],
  pots:[{id, kind:'format'|'skins'|'dots'|'manual', name, entry, inn:{[player id]:true}, rules:{game (catalog id),
  scoring, teamSize, count, teamsBy:'hand'|'before'|'after', places:[pcts], skins:{mode:'pot'|'hole', net,
  grossBeatsNet, validate:'none'|'par'|'netpar'|'bogey'|'netbogey', live; carry is derived = mode==='hole'},
  dots:{…}}, teams?:{[event player id]:'S1'…}, draw?:{at, method,
  size, log:[{at,reason}]}, sitOut?:[event player ids], tally?, payouts:[{id,pid,amount,note}]}]}] and `db.ledgerAdj`.
  `gamesData()` migrates older shapes (the old "finish" main pot becomes a `format` pot; skins `validate` 'gross'/'net'
  → 'par'/'netpar'). There is no distinguished main game. Money: a player's in = Σ entries of the pots they are in
  (+ extras), out = Σ payouts across pots (`gpIn`/`gpOut`); `settlement(g)` gives per-player in/out/net and
  `settleUp()` the fewest payments for net settlement; the Ledger's net = out − in + adjustments.
  - **The quick setup is gone** (the owner, Nov 20: "scrap the idea of the easy game creation on a mobile device… way too long of a
    list of names… the game changes every day, as well as the players"): `quickGame` / `vQuick` / `QG` / `STARTERS` / `pastSets` and
    the Games page's **Same as last time** were removed; **New game** opens the designer. **A cart game** is a game saved with no
    competitions (`g.cart=true`; `isCartGame(g)` = the flag or an empty `pots`; Save asks before making one) — the money is the side
    game the cart sets up on the scoring page. Up to five play as **one group** (`syncGameEvent` fills a cart game's group to 5, the
    side games' limit; six or more go in fours), the game page leads with "A cart game" (the sheet / image buttons there, no pot
    KPIs, the Side games in the carts card next, the who's-in grid without pot columns), the Games list reads "Cart game — no pots",
    and the designer opened on one shows "A cart game — nothing in the pots". The phone shows no Finish tab for it (`isGame()` = the
    event has comps). **The Cart game button** (the owner, Dec 5: "a button when creating a game that lets me add players to a 5-man group and it's just a side game"): **Cart game** beside New game on the Games page (its empty state too) and the group dashboard → `designGame(null,{cart:true})` — the draft starts with `cart:true` and no pots; the designer in cart mode (`cart` = the flag with no pots) reads "A cart game", hides the Competitions card and the money row (pay timing / settlement) behind a short **The side game** card, caps Who's in at **5 of 5 in the cart** (a sixth member or guest is refused with a toast), saves with **Create cart game** and no confirm, and **Add competitions instead** (`gdUncart`) drops the flag and adds stroke play. `tests/test_cartgame.py` runs it on the hub and a phone.
  - **Designer** (`designGame(g|null)` → `vGameDesign`, draft in `GD`; **New game** and the game page's Design): the day (name,
    date, course, pay timing, settlement), competitions (`newPot(catalogId,g)` + per-kind rule panels), who's in (a **search box**
    over `gamePool()` — eight hits as you type, never a list of every name —, guests by name, the players × pots checkbox grid).
    A new game starts from the last one's day and competitions (`draftFromLast({players:false})`) with **nobody in it**. One-ball games
    (scramble/foursomes/greensome) cannot share a round with own-ball competitions.
  - **Game page** (`vGame`): after-the-round games lead with competitions + settlement, before-the-round games with
    the who's-in grid; each competition card shows live standings (`potStandingsHTML` via `potPub(g,pot)` — the event
    cut down to the pot's players, format and teams; a team pot without teams shows individual standings), the
    teams button (Pick teams → `pickTeams`; Draw partners → `drawStage`), Pay out and Design.
  - **Scoring event**: `ensureGameEvent`/`syncGameEvent` keep one event per game; `gameEventEngine(g)` makes it
    own-ball stroke play unless a one-ball pot exists (then that format, teams from `pot.teams`). Partner draws
    never change the event — best ball is computed from the cards through `potPub`.
  - **The draw** (`runDraw(g,pot,{method,odd,reason})` → `drawStage`): `drawTeams` with `secureInt` (crypto) randomness;
    an odd player joins a team or sits out (`pot.sitOut`); the result is saved (`pot.teams`, `pot.draw`) **before** the
    staged reveal (full-screen, `rf-show` overlay + `dw-*` CSS, names cycling and landing team by team); a re-draw
    needs a reason, kept in `pot.draw.log`.
  - **Skins formats.** `mode:'pot'` (the group's game, default): one pot ÷ skins won; a tied hole is nobody's; a
    skin that fails validation is simply lost. **Never mention carry-overs in pot mode** — the owner has been firm.
    `mode:'hole'`: the pot split over 18, a tied hole's share carries, unwon holes at the end unpaid. `skinValue()`
    gives the worth of one skin / hole; `skinsRulesOf(pot)` normalises and derives `carry` from the mode.
  - **Quiet skins**: `rules.skins.live` (default off) keeps skins off the game page during the round; "Call out the
    skins" opens `skinsCallout(g,pot)` (full-screen, one hole per tap in play order) and sets `pot.calledOut`. A won
    skin reads "skin — needs net par or better on hole N to hold" (never "validates on", which read as a verdict) until
    hole N is called: stepping onto N first flashes the verdict full-screen (`sk-flash`: red "Didn't validate" / green
    "Validated", with what the player made on N), then "Show hole N" shows N's own result — the verdict is never skipped
    past, and the list never shows "held"/"lost" before the flash (the owner, Oct 2026). A skin's dollar value (pot ÷
    skins won) only shows once all 18 are called. The phone's `calloutStage` (Finish tab) runs the same sequence.
  - **A failed publish is retried, and an orphaned row never holds the link** (the Shitbirds, Nov 25, 2026: a game deleted while
    its `golf_events` row delete did not land left a row holding `shitbirds-2026-11-25`; the next game of the day took the same slug,
    every publish hit the unique-slug error and `PUB_SIG` was already set so nothing retried, and the phones kept reading the orphan's
    old group IDs — "That group ID isn't in this event"): `publishEvent` remembers `PUB_SIG` only once the upsert succeeds, and on a
    duplicate-slug error looks the row up — a row of this organization whose id no open document knows is deleted and the publish
    retried once. `deleteGame` reports a row delete that fails. The orphan that day was renamed by hand in SQL.
  - **The hub re-reads live scores every 20 s** (the Shitbirds, Dec 5, 2026: "live scoring does not appear to be updating" — the scores were
    landing, but the hub loaded an event's scores once and then trusted the realtime channel, whose callback only re-rendered the Golf page and
    the dashboard, never the game page or a tournament's Rounds tab; a phone that slept or an admin link's anonymous socket missed events and
    nothing fetched them again): golf.js `fetchScores(ev)` answers whether the rows differ, `startScorePoll()` (from the first `loadScores`)
    re-reads every `liveEvents()` event already held in `golfScores` every 20 s while the tab is visible and on `visibilitychange`, and the
    realtime callback and the poll render on any page in `SCORE_PAGES` (`scoresShown()`: not with a drawer open or a field focused). The
    scoring page's own `visibilitychange` refresh had been glued onto a comment line in `boot()` and never registered — a phone back from the
    pocket waited for the 30 s tick; it is its own line now.
  - **Published copy stays current**: `publishIfChanged(ev)` (golf.js) runs on every render of a game page, a Golf
    event page and a tournament's Rounds tab — it republishes when `publicEvent(ev)` differs from what this session
    last sent (`PUB_SIG`), so a new build that changes derived data (competitions, handicaps, `matchBy`…) reaches the
    phones on the next 30 s refresh without anyone pressing Save. Without it the phones showed the old competition
    rules after the reverse-waltz change.
  - **Live leaderboard per competition**: each format competition has "Show on the live leaderboard"
    (`rules.live`, default on; skins use `rules.skins.live`, dots never show). `gameComps(ev)` → the live competitions
    as `{id,name,kind,players,teams,sitOut,engine…}`; `publicEvent` publishes them as `comps`, and the scoring page
    (score_src.html: `compChips`, `renderCompBoard`, `renderSkinsBoard`) shows one board per competition — a game opens on
    its first competition, and the round itself is always there as the last chip — **Individual** (everyone's own
    gross / net, whatever the games are; "The round" for a one-ball game), the owner, Oct 2026: "even if there isn't
    an individual game"; GameCast's board has the same tab — the chips are one scrolling row, the header drops the date the event name already carries, and a row's sub-line is gross · net
    (course only when the field is split across courses). `potPub(g,pot)`
    = `compPub(publicEvent(ev), potComp(g,pot))` (golfcore) is the same cut-down used by the game page's standings.
  - **Removing a player is total** (`removePlayer(g,p)`, the game page's ✕ or the designer's ✕ + Save): out of every
    competition, its payouts, teams and sit-outs, and out of the scoring event with their scores (`removeEventPlayer`
    + `dropPlayerScores` in golf.js: one delete on `golf_scores`, or `hub_key_score` per hole on an admin link), so the
    leaderboard and the phones drop them on their next refresh. `syncGameEvent` prunes anyone no longer in the game
    the same way (it used to keep players with scores); the designer only touches the event on Save. Tournament
    rounds do the same when someone leaves the field (`syncRoundEvent`), and the Golf group editor drops the scores of
    players taken out of a group.
  - **Deleting**: the designer's "Delete game" (`deleteGame`) removes the game and its scoring event. Deleting an
    event from Golf that belongs to a game or a tournament round removes that game / round too — otherwise
    `ensureGameEvent` / `ensureTournamentScoring` would rebuild it on the next render.
  - **The Finish tab — a game wrapped up from the course** (`wrap-setup.sql`, score_src.html `renderFinish`/`calloutStage`/
    `drawStage`, games.js `wrapSync`/`absorbWrap`/`wrapReset`): on the scoring page anyone joined with a group ID (the
    owner: "any group code is fine") steps through **Close scoring → the skins call-out → the draw → the winners → who's
    owed what**, in that order. Each step is one `golf_wrap(event, code, action, data, rev)` call, compare-and-swap on
    `golf_events.wrap.v` (a second phone gets 'conflict' and just shows the result); `close` also sets the public status
    final and `golf_submit` refuses from then on; the other steps need scoring closed. The phones record only — the
    computed result, never an edited one: `compPayouts(pub,comp,scores)` / `nassauPayouts` / `wrapMoney` / `drawFor` in
    **golfcore** are the shared math (the hub's drawers do the same sums with editable amounts), and `potComp` publishes
    `entry`, `total`, `places`, `nassau`, `teamsBy` and `live` per competition plus `game` (`gameInfo`: settle, extras,
    the hand-tallied pots) for it. `gameComps` now carries **every** format and skins pot; the scoring page keeps
    `live:false` ones off the board chips (`liveComps()`). The hub reads the wrap with `golf_event` on every game-page
    render (`wrapSync`, 8 s throttle) and `absorbWrap` takes anything newer than `g.wrapV` into the game once: event
    status final, `pot.teams`/`pot.draw`/`pot.sitOut`, `pot.calledOut`, `pot.payouts` (event player ids → game player
    ids), `g.wrap` for the "from the course by Group …" lines; then persist + republish. Reopen scoring (`openScoring`)
    clears the wrap (`wrapReset`: a column update, or `hub_key_wrap` on an admin link). Dots and by-hand pots stay in
    the hub. `tests/test_finish.py` runs the whole thing on two phones and the hub against the fake.
  - Paying: `payFormat` (finish from `potPub` standings via `payByFinish`; `pot.rules.places` are the default splits;
    ties share places, cent-exact; hand-entered positions when there are no scores), `paySkins` (`skinsCalc` →
    `skinsResult`, one pot ÷ skins won; rules on the pot), `payDots`, `payManual`.
  - **Team matches, group against group** (the mid-round challenge): catalog `waltz321` (match, Nassau, count
    pattern `321`: 3, 2, 1 balls by hole number, every ball on 9 and 18, **`matchBy:'strokes'`** — each of the three
    bets goes to the side with the lower total of its counted balls; the owner was clear this is total score, not
    holes won) and `teamnassau` (best ball, by holes). `matchBy` ('holes' default | 'strokes') is an engine field on
    events/comps (designer: "Each segment goes to"); `matchBoard` rows carry `segs:[{k:'F'|'B'|'18',v (the side's lead),
    rel (its own counted balls to par), done, started, txt}]` and `by`; by total score a side's figures are **its own
    to par** per segment — `status` "F −3 · B — · 18 −3" (the owner: "how many under par we are on the front, the back
    and total"), by holes "F 1 up · B AS · 18 1 up"; `nassauSegments`/`payNassau` settle from `segs[].v`. `matchByOf(pub)` falls back to 'strokes' for a Nassau with
    the 321 pattern (copies published before the field existed). Allowance: `allowKey` gives a team match that adds
    balls up (count pattern, count>1 or total score) **100%** ('match'), four-ball match play 90% ('match4') — a 90%
    waltz once mis-scored a live game by two strokes. A Nassau by total score plays **full handicaps** (`rel` = the
    player's PH, not PH − low man; the owner: "it should not be relative to the low"); by-holes matches stay off the
    low man. **A gross competition is gross everywhere**: `matchBoard` takes the balls as written when the competition's `scoring` is
    'gross' (`grossPlay`) — it used to net every ball whatever the pot said, so the Misfits' gross waltz showed and settled on nets
    (Oct 28, 2026). **Only true match play waits**: a by-holes match counts a hole once both sides have it (and stops at the **Three or more sides on total score are a field** (the Misfits' three carts of four, the same day): `matchPairs`
    returns one `{sides}` match instead of pairs, `fieldNassauRows` gives every side its own row (own to par per segment, `v` = its
    lead over the best of the others, `opp` 'the field'), `nassauSegments` carries the field with its winners per segment, and
    `nassauSettle` (shared by `nassauPayouts` on the phones and `payNassau` in the hub) pays the pool to the lowest total, tied sides
    sharing, everyone tied a push. Match play by holes with three sides still pairs (S1 v S2) — a three-way match has no meaning.
    **Every team game says how many teams** (the owner, Oct 28: "on all team games I should be able to set how many teams and the size per
    team… stop making the waltzes match play, make the option"): the designer's **Number of teams** (`pot.rules.teams`, '' = as many as
    the players make; `potTeamCount(g,pot)`) beside Players per team on every team pot; `pickTeams`, `runDraw` (`drawTeams(…, nTeams)`) and
    the phones' draw (`comp.nTeams` → `drawFor`) follow it. The waltzes and the team Nassau sit under **Team games** in the catalog; their
    **Played as** is Total score (any number of teams, each bet to the lowest total) or Match play (two teams, hole by hole) — choosing
    match play, or any by-holes match format, locks the count at two.
    first hole either side is missing); a Nassau by total score posts each side as its own holes come in (`nSide`,
    per-side `thru`, `startedA/B`), and a bet is settled once both sides have every hole of it (the owner: "I don't
    want any format to wait unless it is a true match play"). Each side's row carries **its
    own** `groupId` (its scorecard), not the match's first group. The phone board gives a match row the 18 in its value column and
    the front/back under the names (`.lb.m`). `matchPairs()`
    in golfcore pairs sides within a group as before, or — when teams span groups or no group holds two teams —
    pairs teams in code order (S1 v S2…) so two foursomes can play each other; a side's hole score sums its k best
    nets when the match has a count pattern. `pot.rules.nassau={front,back,total}` are the per-player stakes (the
    designer's stake fields; entry = their sum); `payNassau` settles segment by segment (losers' stakes to the
    winners, a halve is a push, an unfinished segment returns the stake). `pickTeams` has "Teams = the groups".
    A competition can be added to a game at any point from Design; standings pick up the scores already on the cards.
    **The Waltz is ONE game with an option** (the owner, Dec 26, 2026: "the option for a 2-3-4 waltz, similar to the 1-2-3 waltz. So maybe the game type is
    waltz, and you have an option for a 1-2-3, a 2-3-4, a 4-3-2, or a 3-2-1"; then, the same week: "add the options for 1-2 and 2-1" — two-hole patterns:
    one ball on the odd holes and two on the even, or the other way round). `tests/test_waltz.py`. No SQL. golfcore `WALTZES` = the six variants
    `{id '123'|'234'|'321'|'432'|'12'|'21', label, seq (any length), countPattern '123w'|'234w'|'321w'|'432w'|'12w'|'21w'}` (1-2-3 stays FIRST: it is the default), `waltzOf(P)`, `waltzText(P, all918, size)` (the pattern in words),
    `catName(C, P)` ("Waltz (2-3-4)"); `countOn` reads `seq[(h−1) % seq.length]` (every ball on 9 and 18 when `all918`; a team smaller than the figure counts every ball
    it has). The catalog entry is `waltz123`, named **Waltz**, with `variants: WALTZES`; `engineFrom(C, teamSize, count, variant)` picks the countPattern
    (`variantOf`, `variantOptions` in golf.js). A game stores `pot.rules.pattern` (none = 1-2-3; `potEngine` passes it); the designer's **Balls that count, hole
    by hole** select (`gdWz_<pot>`) sits with the stakes, the **Every ball counts on 9 and 18** box shows for every pattern, a hint says the pattern in words, and
    a competition name nobody typed follows the pattern. Event details and a tournament round carry the same select (`geWz` / `rdWz`, shown only for a game
    with variants). **The old reverse waltz** (`waltz321`, countPattern `321`, always every ball on 9 and 18) is `legacy: true`: no picker or library lists it
    (`enabledGames` / `gameCatalog` drop legacy entries; `gameOptions` still shows one that an event is stored with), everything stored with it scores as it
    did, and `potWaltzUp` turns such a competition into the Waltz at 3-2-1 with every ball on 9 and 18 — the same scoring — when a game is opened in the
    designer or copied into a new one (nothing stored changes until Save). Not built: a pattern of one's own (say 1-2-3-4 over four holes), a different
    pattern on each nine, the every-ball-on-9-and-18 switch on an event or a round (it is on there), a "balls that count" row on the scorecard.
    **The waltz** (`waltz123`, pattern `123w`, Oct 2026): the reverse waltz the other way round — 1, 2, 3 balls by hole
    number, repeating; **`all918`** (engine field, `pot.rules.all918`, the designer's "Every ball counts on 9 and 18",
    default on for the waltz; in `COMP_KEYS` / `EV_GAME_KEYS`) makes 9 and 18 count every ball. **Stakes may be $0**:
    `newPot` gives the waltz `{front:0,back:0,total:20}` — one bet, the winning side takes the whole pot; the reverse
    waltz keeps 5/5/10 but either can be zeroed in the designer. A bet with $0 on it is neither shown nor scored:
    `compPub` carries `nassau` (stakes) so `matchBoard` filters the segments (`liveSeg`) out of `segs`, `status` and
    `pts`; `payNassau` / `nassauPayouts` skip it; `stakesText` reads "$20 on the 18 — winner takes the pot". The
    quick setup has a Waltz starter.
  - **Handicaps are 100% across the board** in a group's game (`g.hcp` 'full', the default; 'usga' switches the USGA
    table back on — designer, "Handicaps"): `syncGameEvent` sets `ev.allow={'*':100}`, `pctFor` honours `'*'` for every
    player format (never the per-player scramble tables), `compPub` keeps it, so stroke play, best ball, skins and the
    matches all play full handicaps on the hub and the phones. **The day's allowance and a competition's exception** (the owner,
    Nov 25, 2026: "a handicap allowance for that particular day… I should be able to make an exception… the particular game within
    the day"): `g.allowPct` (the designer's "% allowance for the day" box beside Handicaps; blank = 100, `dayAllow(g)`) is the `'*'`
    figure on the event; `pot.rules.allow` (the "% handicap allowance for this competition only" box on every scored competition;
    blank follows the day) rides to the phones as `comp.allow` (`'allow'` is in `COMP_KEYS`, `potComp` sets it, `compPub` applies it
    over the event's) and the hub's skins / dots / payout math reads the same figure through `potPubBase(g,pot)`; the sheet says
    "Handicaps at 85% for this one." and the band "90% handicaps". A game that sets neither reads exactly as before.
    `tests/test_allow.py`.
  - **Small-group games never have flights** (the owner, Oct 2026): a game's event page has no Flights tab (Players ·
    Groups · Leaderboard), `syncGameEvent` leaves `flight` empty, and the boards / GameCast only speak of flights when
    an event carries them (tournament rounds, Golf events).
  - **Groups & handicaps** (`gameGroupsCard`/`wireGameGroups` on the game page): per group the course, starting hole
    and tee time (**typed**, `parseTeeTime`: "8:30", "830", "8:30a", "1:10 pm", "13:10"; no am/pm and 1–6 reads as the afternoon;
    read when the box is left or on Enter — the native time box re-rendered on the first keystroke and lost the cursor; every
    control in the card carries an id so a background render keeps the cursor); **players drag between groups** (`wireGroupDrag`,
    pointer events: the mouse drags the name, a finger drags the ⋮⋮ handle so the list still scrolls; the target group's rows light
    up `.dropto`; the Group column still works); per player an index for the day (`p.index` on the event player, blank = the directory index), the
    tee, and CH / PH from `playerHcp`; a Group select moves a player (or starts a new group). **All of it works
    mid-round**: every change goes through `golfSave` (persist + `publishEvent`), and the scoring page re-reads the
    event every 30 s and on returning to the foreground (`loadEvent`/`refresh` in score_src.html — it used to load the
    event once), so corrected indexes reach every phone and board; a scorer with a field focused is not re-rendered,
    and a phone whose group was removed returns to the join screen. `syncGameEvent` no
    longer prunes empty groups, so a group made on purpose survives until someone lands in it.
  - **Games draw on the whole club directory** (`gamePool()`: directory persons, the group's members first, non-members
    tagged "Club"): the designer's picker and the game page's Add players both use it, and adding someone to a game does
    **not** make them a member of the group (the owner, Oct 2026: membership is what will gate sign-ups through a
    registration link when that is built; manual adds and game creation pull from the entire directory).
  - **Side games inside one group — the cart's wolf** (`side-setup.sql`, golfcore `SIDE_GAMES` / `wolfAmounts` / `wolfOn` / `sideHole` /
    `sideLedger`, score_src.html from `loadSide` down, games.js `sideLoad` / `sideGamesCard`, `tests/test_wolf.py`; the owner, Nov 4:
    "intra-group games… when the first person logs in to keep scoring, it has you select who you are and then set wolf… set denominations…
    a 6-4 wolf… net zero on every hole"): one row per group per event in `golf_side` (`golf_side_get(event, code)` / `golf_side_put(event,
    code, data, rev)`, compare-and-swap on `v`, anyone holding the group ID; realtime + a 10 s poll on the phones). `side = {game:'wolf',
    stakes:{small,large}, order:[player ids], scoring:'net'|'gross', holes:{[h]:{pick: partner id|'lone', wolf?}}, setBy}`. The hole screen
    asks once ("Playing a game in your cart?" → Set up, or ✕ remembered per group) when the group is 3–6 own-ball players; **Set up**: who
    are you (`ME`, localStorage `mga_me_<slug>`), Wolf, net / gross, the two amounts with a preview per configuration, the tee order (▲▼).
    The **strip** on every hole names the wolf (`wolfOn`: the override on the hole, else the order rotating from the group's first hole),
    takes the pick (a partner, or **Lone wolf → 1x / 2x / 3x**, `holes[h].mult`; *change* undoes it), shows the sides' best balls and the result
    once every score is in, and the running money; the **Wolf** tab is the ledger (per player, per hole; Stakes & order; End it). **A second
    phone in the cart picks up the same wolf** (one row per group; `join` loads it, no second set-up) and is only asked who it is (the strip's
    "Who are you?" when `ME` is empty on that phone). Money (`wolfAmounts(nS,nL,stakes,mult)`, stakes from `holeStakes()`): each player on the larger side pays or collects
    `stakes.large` × mult, the smaller side shares that total (6-4 with 2 v 3 = $6 / $4; a lone wolf v 4 takes $16 at 1x, $32 at 2x, $48 at
    3x — "it always goes by the small denomination": the others each pay the $4) — net zero on every hole; a tie is a push. **Big Lou** (the
    owner, Nov 4): at the 16th hole of the round (`BIG_LOU_FROM` = play-order index 15) the strip asks once — Yes (`side.bigLou = {at,by}`) or
    No (`null`); from then the wolf on each hole is the player most down before it (`wolfOn` with the running `net`; "Big Lou: Cy (most
    down)"); **a tie for most down is a draw** (`louTied` → the strip's "Big Lou is tied — Cy & Di… Draw who's Big Lou", `secureInt`, a short
    spin through the names, then `holes[h].wolf` + `holes[h].draw = {from, at, by}` so every phone lands on the same Big Lou; "(drawn from Cy
    & Di)" — or the cart taps a tied name, `holes[h].chosen = {from, at, by}`, "(chosen from…)"; *change* on the who line clears either and
    goes back to the tie; no bet or pick until it is settled), **and the Big Lou names the dollar amount on each of those holes before anyone hits** — the owner: "Big
    Lou is the only time the dollar amount changes" — two boxes on the strip (`holes[h].stakes`, prefilled with the last amount named, the game's
    stakes on 16; `holeStakes()` = that hole's amount, else the last named Big Lou amount, else the game's; a regular hole never has them), then
    the pick as usual (a lone Big Lou's 1x / 2x / 3x multiplies the named amount); `sideLedger` runs the holes in play order for that. Handicaps are the player's full course handicap (`ch`). The hub's game page shows **Side games in the carts**
    (read-only, `golf_side` rows + the same math; an admin link reads them through `hub_key_side`). `SIDE_GAMES` is the catalog; the set-up's **Game** chips
    switch between them (a chip is disabled outside the game's `min`–`max` players) and `sgStart` saves the row, dropping the
    other game's `holes`. **Carts of 3 to 5** (the owner, Nov 7: "don't allow six-person in those games yet… there's some machinery
    we have to think about"): Wolf, Hammer, Banker and Flip take 3–5 (`sideOK()` too), the robin exactly 4. **An even cart names one figure** (the owner: "if it's a four-man group… it's going to be $5 hammer or $10 hammer… if someone
    wolfs in four-man wolf… that person is playing for $15 while everyone else is playing for $5"): the wolf / hammer set-up shows one
    Money box when `n % 2 === 0` and stores it as both `stakes.small` and `stakes.large` (`wolfAmounts` then gives 2 v 2 that figure each
    and a lone wolf three times it); the Big Lou boxes, the strip's chip, the hammer's worth, the ledger and the hub card all read "$5
    each" / "$5 a player" when the two figures are equal. Odd carts keep the two boxes (the 6-4 wolf). **Hammer** (`sideHole`
    with `side.game==='hammer'`, `hammerBlock` on the strip, `tests/test_hammer.py`; the owner: "the exact same machinery as wolf,
    except hammer doubles the bet… once a team hammers, the other team holds the hammer… if someone declines the hammer, they
    forfeit the hole at its current bet"): Wolf's set-up, pick, lone wolf 1x / 2x / 3x, Big Lou and money, plus `holes[h].hammers =
    [{by:'S'|'L', who, at, resp:null|'accept'|'decline', respBy, respAt}]` — once the sides are set either side may throw (`x.holder`
    'either'); an accepted hammer doubles the hole (`x.hx`) and passes the hammer to the side that accepted; a thrown one unanswered
    (`x.hammerOpen`) holds the hole's money; a declined one ends the hole (`x.forfeit = {by, to, at}`): the side that declined
    forfeits it to the hammering side at the bet before that hammer, the scores still decide the birdie layer, and *undo* takes the
    last hammer back. **Birdies double, eagles triple, and a layer is shaved** (`sideLevel` 0 / 1 / 2, `sideBonus(win, lose) →
    {mult, txt}` = 1 + the winning ball's level unless the losing side's best ball is at that level or better, used by every side game;
    the owner, Nov 7: "if the other team runs in a birdie, but then we also run in a birdie, we shave the birdies double aspect", and
    Nov 20, on a hammer declined against an eagle: "that eagle triples even though everyone else birdies" — only a tie of the level
    shaves): a birdie against a par ×2, an eagle ×3, **an eagle against a birdie ×3**, a birdie against a birdie nothing, an eagle
    against an eagle nothing; in a robin match a hole counts 1 + that. On a forfeited hammer the layer rides on the hammering side's
    ball the same way. **Hawk** (Dec 5, 2026, `hawkPairs` / `hawkHole` in golfcore, `hawkStrip` / `renderHawkSetup` / `renderHawkLedger` on the scoring page, `tests/test_hawk.py`; the owner: a rotating wolf against two-man best-ball teams, "if you beat both of the teams outright, the bet doubles", "Call it hawk", "Make the hawk pick before tee shots"): **five players only** (`min:5,max:5`). `side = {game:'hawk', scoring, birdies, stakes:{hole}, order, holes:{[h]:{pick: partner id|'lone'}}}`. The hawk rotates with the tee order (`wolfOn`, no Big Lou) and the other four are two pairs by that order — the next two after the hawk and the last two — so the pairs change every hole. **Before anyone hits** the strip asks the hawk for a partner (two against three at the stake: each of the three pays or collects it, the pair share it — `wolfAmounts` with the one figure) or **Hawk alone**: a bet against each pair's best ball at the stake, each of the pair paying or collecting it; beating both outright doubles both bets (`x.sweep`: $5 a man = $10 from each of the four, $40 to the hawk); a tie with a pair is a push for that pair only; a split (won one, lost one) nets out. Birdies double / eagles triple ride each bet through `sideBonus`. The hub card reads it through `sideLedger`. **Banker** (Nov 7, `bankerOn` / `bankerHole`, `bankerStrip` / `renderBankerSetup` / `renderBankerLedger`):
    `side = {game:'banker', stakes:{min,max,step,start:{min,max}}, bank:'winner'|'order', order, holes:{[h]:{banker?, range:{min,max},
    rangeBy, bets:{[id]:amt}}}}` — one player banks the hole and plays each of the others one-on-one. **The banker names the range on
    every tee** (the owner, Nov 7: "the banker gets to set his range… I would have an allowable range of $1 to $100… $5 increments is
    typical"): `stakes.min/max` is the allowable range, `step` the increment, `start` the first hole's range; the strip asks the banker
    for the hole's range (two boxes + Set, prefilled with the range in force; refused outside the allowable one), `bankerRange` = the
    hole's own, else the last one named before it in play order (the ledger marks it "(carried)"), else `start`; `bankerSteps` lists
    the bets inside it (the bottom, then every multiple of the step) and the − / + walk that list; unnamed = the bottom. No doubling
    (the owner did not want it). The banker's line is minus the sum, net zero; the hole's outright winner takes the bank (the banker tying for low
    keeps it; `x.low`), or the order rotates; *change* lets the cart choose the banker by hand (`holes[h].banker`). **Two or more
    beating the banker and tying for low leave the bank tied** (`x.lowTie`, `bankerTie`; the owner, Nov 7: "the same random draw feature
    that Wolf has to decide Big Lou"): the next hole has no banker and no bets until the strip's **Draw who banks** (`secureInt`, the
    short spin, `holes[h].banker` + `holes[h].draw={from,at,by}` so every phone agrees — "(drawn from Ann & Bo)") or a tap on a tied
    name (`holes[h].chosen`); the ledger reads "tied, draw for it" until then. **Flip** (`flipHole`,
    `flipStrip` / `renderFlipSetup` / `renderFlipLedger`, 3–6 players): `side = {game:'flip', stakes:{hole}, holes:{[h]:{flip:{[id]:'H'|'T'}}}}`
    — a Heads / Tails chip per player on the strip (pending until every coin is called), heads v tails best ball whatever the split,
    the larger side each pay or collect the stake and the smaller side shares it (`wolfAmounts` with the same figure both sides; 1 v 3
    plays for three stakes); every coin the same = everyone for themselves, the low ball takes the stake from each of the others, a tie
    for low is "one tie, all tie". **Birdies double** on every side game (`side.birdies` 'off' | 'gross' | 'net', the set-up's Birdies
    chips; `sideLevel` / `sideBonus` in golfcore, above): when the ball that won the hole was a birdie — gross, or net to par — the hole's
    money doubles, an eagle triples, less the losing side's own layer (Banker: per match); the strips say "birdie ×2" / "eagle ×3". Every side game is scored net or gross
    (`side.scoring`). **Round robin** (`robinDraw` / `robinPairs` / `robinHole`, four players only): `side = {game:'robin',
    stakes:{hole}, seg:3|6, points:'ball'|'both', pairs:[[[a,b],[c,d]],…], drawnAt}` — two against two, best ball (and the low total
    when `points` is 'both', each worth the stake), partners drawn at set-up with `secureInt`: the three pairings in a random order
    per cycle, every pairing once in a 6-hole robin and twice in a 3-hole one, never the same partners in two consecutive segments
    (the owner: "partners should not overlap… only… in a 3-hole Robbins"); **Draw again** re-draws; the strip names the pairing for
    the stretch and when partners switch. **Paid per hole or each robin a match** (`side.pay` 'hole' | 'match'; the owner, Nov 7: "we
    typically play those three holes as matches… maybe give people the option"): per hole the winning pair collect the stake on every
    hole; as a match (`robinMatches`) each stretch counts holes won — a hole won with a birdie counts two when birdies double — and the
    pair ahead at the end takes the denomination from the other pair, all square a push; `x.match = {k, tally, toPlay, last, done,
    result}` on every hole, the money on the stretch's last hole; the strip shows "The match · Ann & Bo 1 up · 1 to play". `tests/test_sidegames.py` runs both on two phones and the hub against the fake.
  - **Game sheet PDF** (`gameSheetPDF(g,{strokes,returnDoc})`): the band (date · course · tee · players · all in), THE GAME as a
    card — each competition with its rules in words (`potRulesText`) and its entry, the total as a navy strip — the **house
    rules** typed in the designer (`g.rules`, one per line, printed as bullets) and teams when known on **page 1**; the
    groups on **page 2**, always fitted to that one page (2 columns, then 3, rows shrinking to 9.2pt) as cards (number,
    code, tee time, each player's strokes / scratch / gives n / no index; an empty group reads "Open — tee time held for
    extras"). `sheetImage(g,pageNo)` renders a page to PNG through pdf.js (cdnjs, `loadPdfJs`) — the game page's
    "Rules image" / "Groups image" buttons, for BAND. **The live scoring ID is the loudest thing on the sheet** (the owner, Nov 20:
    "the live scoring ID needs to be more prominent… these images get posted on BAND, so they need to be very viewable"): page 1 carries
    a **LIVE SCORING** block under the band — the link in bold, a QR of it, and every group's ID as a large chip (Cormorant 24, with
    the group number, tee time and first names; more than eight groups → "the IDs are on the groups sheet"); page 2 repeats the link
    with a QR and each group card leads with its ID at 22pt; the images are rendered at scale 3 and `cropBlank` cuts the page's empty
    foot off so the content fills a phone screen. **A QR sheet per group** (`gameSheetPDF(g,{group})` / `{groups:[…]}`; the owner:
    "each group's printable QR… lives on the rule sheet… hand it to whoever's going to do the scoring and they can just scan it"): one
    page per group — the band, then that group's own block (a 132pt QR of `groupLink(ev,grp)`, which opens the scoring page already
    joined to the group, the ID at 46pt, the tee time, the players, the link as text), then the game and house rules; the game page's
    Live scoring card has **QR sheet** on every group and **QR sheets** for all of them. **Copy link & IDs**
    (`groupIdsText`, on the game page) copies the link and every group's ID with its players as text for the chat.
  - **The Swing** (the owner, Dec 13–14, 2026: "you select two swingers at the beginning of a round… playing a best ball against every combination of 2 man
    teams"; "A and B are the swingers. The will play against C and D, C and E, C and F…"; "One pair of swingers for the whole field. Also let them set the bet on
    front and back rather than making it auto double"; "it is net handicap"; "Call the Game "The Swing""). `tests/test_swing.py`. No SQL. A competition of its own
    kind on a game — `pot.kind 'swing'` (catalog `swing`, group Side games, `side:true` so no event or round offers it): `pot.rules.swing = {front, back, net:true}`
    ($ a hole on each nine, defaults 1 and 2; the designer's `gdSwF_` / `gdSwB_` boxes; **no entry fee**, `pot.entry 0`) and `pot.swingers = [game player id, id]`.
    **One pair of swingers for the whole field**; their NET best ball (full course handicap at the day's allowance, the competition's own when set, `noPar3` honoured)
    plays the net best ball of **every two-man team that can be made from everyone else in it** — with 30 others that is 435 teams, a bet with each on every hole.
    Each player of the losing side pays each player of the winning side the stake; a tied hole is a push; **holes 1–9 are the front stake and 10–18 the back,
    wherever a group started** (a shotgun field shares one bet per hole, so it cannot be "the second nine you play"); no birdie doubling. A bet settles once both
    swingers and both players of the team have the hole in (`open` until then; a field player with no score at all is not in it yet). golfcore: `swingResult(pub,
    scores, sw)` → `{ready, swingers, field, teams, holes [{hole, stake, a, b, ball, won, lost, tied, open, amt}], settled, open, waiting, rows [{id, name, swinger,
    won, lost, tied, amt, frontAmt, backAmt}]}` (cents inside, zero-sum by construction), `swingOfComp`, `swingStakeTxt`, `swingPayouts` (→ `compPayouts`): one
    SIGNED row per player — plus collects, minus owes. **The hub** (games.js): the game page's card has **Pick the swingers / Change swingers** (`pickSwingers`: two
    selects over the players in it, at least four in it, changing them clears a recorded settlement and republishes), the standings (`swingStandingsHTML`: the
    swingers' chips, every hole — the swingers' net ball, teams beaten / tied / lost to, each swinger's money —, the field with W–L–T and their own figure) and
    **Settle The Swing** (`paySwing`: the figures from the cards, asks first while bets are open) → `pot.payouts` with signed amounts, so `settlement`, the Ledger
    and net settle-ups need no special case; a game settled by pot shows **The Swing — who pays whom** (`swingTransfers`, the fewest payments) since nothing
    comes out of a pot. Removing a player takes them off `pot.swingers`; a copied game starts with no swingers. **The phones**: `potComp` publishes
    `comp.swing {front, back, net, swingers:[event player ids]}`; the scoring page has a board for it (`renderSwingBoard`: the swingers, the field in order of
    money, the holes; a name opens the scorecard; "not picked yet" until the hub names them), the Finish tab's winners step names the swingers and the stakes and
    records the same signed rows through `golf_wrap` (the hub's `absorbWrap` takes them as they are), and *Who's owed what* lists the payments between players.
    Not built: picking the swingers from a phone (the hub's game page does it — the admin link works), a random draw of the swingers, new swingers at the turn or
    per nine, a cap on what a hole can cost, birdies doubling, The Swing on GameCast (`liveComps` there leaves it out) and on the wall leaderboard's rotation,
    the game sheet PDF beyond the rules in words, a per-hole breakdown per field player.
- **Side games count on the Ledger** (the owner, Dec 19, 2026: "Any small group game should also count against the ledger… if we're playing a side game inside a
  group, that should count for plus and minus money in the ledger"). `side-ledger-setup.sql` (applied), `tests/test_sideledger.py`. A cart's wolf / hammer / banker /
  flip / robin / hawk lives in `golf_side`, outside the document, and its money is worked out from the cards — so the hub keeps a **snapshot on the game**:
  `g.side = {[group id]: {game, v (the row's version), played, net:{[game player id]: $}}}` (games.js from `const SIDE=` down). `sideSync(games, {lazy})` reads the
  rows for every event asked for in one query (`sideFetch`: `golf_side` for a login, **`hub_key_side(key, events[])`** for an admin link — its own organization's
  rows only), reads the cards FRESH (`fetchScores`) for any event with a side game, and `absorbSide` writes the snapshot **only when it differs** (`stable`): one
  write to the group's row per change, none on browsing; a read that fails changes nothing; a side game the cart ends ("End it" deletes the row) leaves the
  snapshot and the Ledger. Who runs it: the game page for its own game (`sideLoad`, every 10 s at most — so the figure follows the round hole by hole and a card
  corrected later), the **Ledger and the group's dashboard** for the season's games (`sideSyncSeason`, once a minute at most, `lazy`: a game older than two days
  whose rows have the same versions is not read again — open the game to pick up a late correction). `gpSide(g, p)` is a player's side money in a game;
  `ledgerRows` carries `side` and **net = out − in + side games + adjustments**; the Ledger row reads "Side games +$6" (`[data-lside]`), the dashboard's standings
  follow. The game page's Settlement card is still the pots alone (the side games have their own card, which now shows on an admin link too and says it counts on
  the Ledger). The live table held 19 side-game rows over 18 events that day: the first Ledger visit in each group takes this season's in. Not built: side money
  in a game's own Settlement / who-pays-whom, a per-game breakdown behind a Ledger row, a switch to leave side games off the Ledger, side games on a tournament
  round or Golf event (they have no Ledger).
- **Scores entered in the hub, a card at a time** (the owner, Dec 14, 2026, on the old hole × player grid at phone width: "if they arent gonna do live scoring. I
  need to be able to go player by player and go through their whole card before going to the next player. This screen needs to be MUCH cleaner. This should be
  the same for Any live scoring event"). golf.js `scoreSheet(ev, grp, startPid?)` — the ONE drawer behind a game's **Enter scores**, an event's group editor
  (Scores) and **Correct scores** on a scorecard (which opens it on that player). `tests/test_scoreentry.py`. A tab per player (first name, "9 of 18" or the
  total), ONE card on screen: the name, course handicap and tee, the total and to-par, then the front and back nines as a row of nine boxes each (hole number
  above, par below; `.se-*` in head.html), always in card order 1–18 wherever the group started. **A typed score moves to the next hole by itself** (a 1 waits for
  a second digit — 10 and up — or Enter; arrows move; Backspace in an empty box steps back; after 18 the focus is on the button), **every hole is saved the
  moment its box is left** through `setScore` (a row in `golf_scores`, as a phone writes it — nothing waits for a Save; "All scores saved" / "Saving…" under the
  card), a score outside 1–20 turns the box red and holds the card, an emptied box deletes the hole. The foot button is **Next player ›** (Done on the last card,
  with **Next group · CODE ›** beside it); Close and the X keep whatever was typed and repaint the page behind (`openDrawer`'s new `onClose` and `noFocus`).
  One-ball formats: a hole `holeFormat` scores as one team ball is entered once, on the card of the team's first player in the group (`groupTeams` captain) — a
  round that is one ball on all 18 has **a card per team** ("Tobey / Fellows", Next team ›), a round with some one-ball holes (scramble front, a "one team score"
  hole) greys them on the partners' cards and says whose card they are on. The fake's upsert now keys `golf_scores` on (event, player, hole) as the table does.
  Not built: tee-box picks from this drawer (a tournament tracking tee boxes still takes them from the phones), a whole-group grid view, pasting a card.
- Arrays of objects carry stable `id`s — the merge (§3) matches by id. Keep it that way for anything new.
- `_rev` (revision), `_w` (writer/client id), `_at` are bookkeeping, excluded from comparisons.
- **Device-local, never in the shared doc:** cashier/check-in link status (`SHARE_ST`, `CKI_ST`), the cashier-link merge base (`localStorage mga_cbase_<tid>`), check-in base (`mga_ckibase_<tid>`).
  Putting status/timestamps in `db` causes background saves that ping every device — don't.

### The marketing website (`site/`)
Plain static pages, one stylesheet (`site/site.css`), real product screenshots in `site/img/` (JPEG, 1600 px wide; phones 600 px):
`index.html` (the three offerings, a tournament day, the hub tree, the feature tiles, the demo form → the Edge Function **`demo-request`** (`supabase/functions/demo-request`, no JWT: Resend → `DEMO_TO`, default info@flagstickhub.com, reply-to the visitor, an acknowledgement to them, a honeypot field; the page falls back to a mailto when the function cannot be reached — it needs `RESEND_API_KEY` / `MAIL_FROM` in the project's Edge Function secrets),
`golf.html` (tournaments, registration, pairings and cards, live scoring, GameCast, formats, the course library, associations, member
games, cart games, budget and treasury), `club.html` (member accounts, the account, the member portal, point of sale, on the floor,
tickets, bookings, staff, reports, the directory), `nonprofits.html`, `about.html`; `features.html` only redirects to `golf.html`. The
header and footer markup is pasted into every page — keep the five in step. **No real club or client appears on the website** (the owner, Nov 19: "no actual club information or client information"): the tournament
screenshots come from a fictional charity scramble, the **Bushwood Caddie Classic** (a nonprofit tenant "Bushwood Caddie Scholarship Fund", made-up
sponsors and people, Bushwood's own course) staged on the fake by `tools/site/stage_demo.py` (`OUT=<dir>`; downscale the PNGs to the sizes in
`site/img/`), and the club screens from the Bushwood seed run in local mode; re-capture with the same tools when a screen changes. Hosted separately from
the app (`docs/tenancy.md`): `flagstickhub.com` and `www` point at wherever this folder is served.

### Supabase objects
| object | purpose |
|---|---|
| `tenants`, `tenant_users`, `flagstick_admins` + RPC `tenant_lookup(p_host)`, `my_access()` | clients, their board logins, Flagstick's admins (`tenants-setup.sql`); every table below has a `tenant` column |
| `mga_hub` (tenant, id, data jsonb) | one row per organization per tenant: `club`, `mga`, `lga`, `smga`, `<group id>`. The rows `main` (the old MGA Hub's) and `sync:mga` are history, no code reads them. `hub-setup.sql`, `hub-fix-permissions.sql` |
| `calcutta_share` (tid, token, name, doc, version) + RPC `calcutta_get(p_token)`, `calcutta_put(p_token,p_doc,p_version)` | token links for people without the board login: the **cashier** page (tid = tournament id) and the **registration/check-in** page (tid = tournament id + `:checkin`). `calcutta_put` is version-checked (conflict → retry). `calcutta-setup.sql` |
| `golf_events` (+ `wrap`), `golf_scores` + RPC `golf_event`, `golf_join`, `golf_submit`, `golf_wrap`, `hub_key_wrap` | public live scoring (`golf-setup.sql`) and the Finish tab's wrap-up (`wrap-setup.sql`). `public.org` names the owning organization. |
| `golf_off(public)` + the guards in `golf_join` / `golf_submit` / `golf_tee` / `golf_side_put` / `golf_wrap` | live scoring off (`scoring-off-setup.sql`): a status that is neither `live` nor `final` joins nobody and takes nothing — "Live scoring is not active yet for this event". |
| `golf_events.tee_picks` + RPC `golf_tee(event, code, unit, hole, tee)`; `golf_event` returns `teePicks` | the tee box a team played on each hole, capped by the tournament's tee box challenge (`tee-box-setup.sql`). |
| `golf_side` (event_id, group_id, tenant, data, v, by) + RPC `golf_side_get(event, code)`, `golf_side_put(event, code, data, rev)` | a group's own side game on the scoring page (`side-setup.sql`): the cart's wolf, CAS on `v`, the hub reads it. |
| RPC `hub_key_side(p_key, p_events)` | an admin link's read of its own organization's side-game rows, for the Ledger's snapshot (`side-ledger-setup.sql`). |
| `signup_share` (tid, tenant, org, token, status, doc), `signup_entries` (id, tenant, org, tid, players, need, answers, note, at) + RPC `signup_get(p_token)`, `signup_submit(p_token,p_players,p_need,p_answers,p_note)`, `hub_key_signup`, `hub_key_signup_entries` | player registration (`signup-setup.sql`): the share row is what the page shows (names only); an entry is a team the hub takes into the field and clears. |
| `member_reg` (tenant, org, status, doc), `member_reg_entries` (id, tenant, org, person_id, data, status, note, at, decided_*) + RPC `mreg_get(tenant, org)`, `mreg_unlock(tenant, org, person, proof)`, `mreg_submit(tenant, org, person, proof, data)`, `mreg_approve(id)` | new member registration (`member-reg-setup.sql`): the page's copy (the roster as names only), the registrations waiting for the board; the proof (e-mail or mobile on file) is checked in SQL, and approval writes the directory in SQL because a board login may not change records itself. |
| `notices.tid` | the tournament a notice is about (`notices-event-setup.sql`): the main hub lists every notice, a tournament's Communications tab only its own. |
| `notice_recipients` (notice_id, email, status, error, message_id, opens, opened_at) | delivery tracking for the Communications hub (`notice-tracking.sql`); written by `mail` (broadcast / bounces), `mail-open` (the pixel) and `mail-events` (Resend's webhook). |
| `org_sites` (tenant, org, status, hosts, doc) + RPC `site_get(p_tenant, p_org)`, `site_by_host(p_host)`; bucket `sites` (public) | an organization's website (`org-site-setup.sql`): the page's copy, the extra host names that open it, the uploaded documents. |
| `survey_share` (sid, tenant, org, token, status, doc), `survey_responses` (id, tenant, org, sid, answers, day) + RPC `survey_get(p_token)`, `survey_submit(p_token,p_answers)`, `hub_key_survey`, `hub_key_survey_results` | surveys (`survey-setup.sql`): the share row is what the public page shows; a response is answers + the **day** only — no user, e-mail, IP or device, ever. |
| `acct_items`, `acct_statements` + `can_staff(p_tenant)` | member accounts & billing (`billing-setup.sql`): the club's ledger, staff only. |
| `member_users`, `tenants.stripe_account/stripe_status` + RPC `member_me(p_tenant)`, `member_autopay_off(p_tenant)` | the member portal and online payments (`member-setup.sql`); Edge Functions `mail`, `stripe`, `stripe-webhook`. |
| `pos_tickets` | point of sale tickets (`pos-setup.sql`), staff only. |
| `payment_accounts` (tenant, env, client_id, client_secret, partner_token, hpf_token, webhook_secret, status), `payments` (the log), `member_users.pay_*`, `tenants.pay_status` + RPC `pay_online(p_tenant)` | online payments through Deluxe (`payments-setup.sql`): the credentials table has no policies (service role only); the log is readable by staff; Edge Functions `payments` and `payments-webhook`. |
| `mail_settings` (tenant, org) + `mode`, `share_domain`, `domain*`, `dns` | each organization's outgoing e-mail sender and provider (`mail-setup.sql`, `comms-setup.sql`); RLS `can_org`. |
| `sms_numbers`, `sms_consent`, `sms_messages` + RPC `sms_phone_lookup(p_digits)` | text messaging (`comms-setup.sql`): the house number (tenant null) and the clubs' own, consent per phone, every text in or out; the Edge Functions `sms` (JWT) and `sms-inbound` (Twilio's webhook, signature-checked) write them. |
| `pos_stations`, `pos_fires`, `pos_tickets` (+ station, table_no, server…) + RPC `pos_boot/pin/members/checks/check_put/fire/close/void/expo/bump` | registers and kitchen screens on the floor (`pos-stations-setup.sql`): token-keyed security-definer functions, like admin links. |
| `bookings` + RPC `member_id_of`, `member_slots`, `member_book`, `member_cancel` | bookings (`booking-setup.sql`): staff on the sheet, members through the security-definer functions that enforce the facility's rules. |
| `allowance-setup.sql` | spending allowances on a family account: `allowance_of` / `allowance_from` / `allowance_left`, the trigger `acct_items_family` refusing a charge past or outside a sub-account's allowance, `pos_members` with `allow`, `member_family(p_tenant, club, m)` (adds `allowance` / `familyAcct` / `canCharge` to `member_me`), RPC `member_allowance_set(p_tenant, p_member, p_allowance, p_charge)` for the holder (or a spouse who may pay). |
| `booking_blocks` | closed times on a sheet (`blocks-setup.sql`, which also teaches `member_slots` / `member_book` about them and `member_me` about events). |
| `staff_clock`, `pos_stations.dept` + RPC `staff_clock`, `club_staff`, `station_dept`, `staff_fits` | the time clock and the club-wide staff list behind the registers (`staff-setup.sql`). |
| `crm-setup.sql` | `scoped_read` with `companies` — a board login's cut-down club document carries the company list (read-only). |
| `fs_leads`, `fs_catalog`, `fs_estimates`, `fs_contracts`, `fs_invoices`, `fs_payments`, `fs_settings`, `fs_counters` + RPC `fs_next_number(p_kind)` | Flagstick's own back office (`flagstick-office-setup.sql`): RLS `is_flagstick_admin()` on every one; `tenant` on a row = the client. |
| `fs_bundles`, `fs_promos`, `fs_catalog` (+ code, segment, includes, packages, term_prices), `fs_estimates` (+ deal, token, pub, published_at, views, viewed_at, accept), `fs_contracts` (+ term_months, notice_days, promos, deal) + RPC `fs_proposal_get(p_token)`, `fs_proposal_accept(p_token, p_name, p_title, p_email, p_term)` | the price book and proposals (`flagstick-proposals-setup.sql`): RLS `is_flagstick_admin()` on the tables; the two functions are the client's page (anon), by the proposal's token. |
| `budget_log` (tenant, org, at, by_email, by_name, year, scope, scope_id, scope_name, line, what, action, old_v, new_v, money, rev) + trigger `budget_log_stamp`, RPC `hub_key_budget_log(p_key, p_rows)`, `hub_key_budget_log_read(p_key)` | the budget change log (`budget-log-setup.sql`): one row per changed budget figure; RLS `can_org` to read and to add, **no update or delete** (rights revoked); the trigger stamps the login's e-mail and the time, whatever the browser sent. |
| `hub_keys` (org_id, key_hash, label, revoked_at) + RPC `hub_key_org/read/write/people/golf_event/golf_delete/score/share` | admin links (`admin-links-setup.sql`): security-definer functions that act for exactly one organization. |
| `mm_tournament` | the retired Member-Member app's row (`supabase-setup.sql`). Archive only — no hub code reads or writes it. |
| `service-role-grants.sql` | the service role's select / insert / update / delete on every public table (and on tables created later). The Edge Functions run as the service role; on Nov 19, 2026 it had lost those rights on every table, so `admin-users` could not read `flagstick_admins` and the portal said "Your login may not manage these logins" (and Open hub's one-click sign-in failed the same way). Run it again if a function starts answering 403 / empty reads. |

---

## 3. Collaborative saving — the part not to break

Several board members edit at once, across two open documents (club + organization; `DOCS[id]` holds each one's
server copy, save state and realtime channel). `persist()` saves whichever open documents actually changed; the member
form can touch both (person → club row, membership/dues → org row). Per document, `core.js` implements:
- **Compare-and-swap on `_rev`:** `update ... where data->>_rev = <base rev>` returning rows. 0 rows → someone
  saved first → fetch theirs, **three-way merge** (`merge3(base, local, remote)`), retry (≤6).
- **merge3:** objects merge key by key; arrays of `{id}` objects merge element by element (adds/deletes from both
  sides survive); same scalar changed on both sides → local (later edit) wins; deleted-vs-edited keeps the edit.
- **In-place apply (`syncTo` / `syncArr`):** incoming changes mutate the *existing* objects so open drawers and
  closures keep pointing at live records. Replacing `db` objects wholesale was the original lost-edit bug.
- **Frozen send:** the payload is a deep copy taken at send time; `base` = that copy. If edits happened during the
  upload, push again.
- **No-op guard:** never write when `db` equals `base` (ignoring `_w/_at/_rev`; `stable()` ignores `undefined`).
- **Ignore stale copies:** apply a remote only if its `_rev` > `base._rev`.
- **Realtime + 15 s safety poll**; render keeps focus/cursor/scroll; status line says "updated 12:31", no pop-ups.

Invariants, checked by `tests/test_sync.py` (two browser contexts, one shared fake Postgres with atomic CAS and write
counts): browsing = **0 writes**; one tournament edit = 1 write to the org row and 0 to the club row; a person edit from
an association = 1 write to the club row only; 40 overlapping sponsor adds + 20 new people from two devices all kept,
both devices and the server identical. Also covered there: the first-run set-up card (an empty club row with the three associations).
(Cashier-link writes add 1 per edit when a Calcutta link is live.)

### The sidebar footer
Nothing is said while saving works — the status line ("This device only", "All changes saved · updated 12:31"), the
MGA Hub sync line and the Switch hub / Backup / Restore buttons were removed in Oct 2026 ("not needed"). What is left:
one red line when a cloud save fails (`paintSync('offline', err)`: the message, tap to retry through `pushAll` /
`startCloud`, plus a toast once per distinct error) and **Sign out** / **Leave this hub**. The picker (`vPicker`) is
only reached when no organization is open (a bad address); organizations are opened from the Organizations page.

The cashier and check-in pages use their own per-item merge (`calcMerge` / `ckMerge`): each item carries `u`
(updated-at); newest wins per item; deletes are tombstones; settings merge as a unit (`_su`). Stamping is
idempotent (`calcStamp`/`ckStamp` only stamp an item once per change).

---

## 4. Features (where to look)

**Member-Member is the main tournament.** Tournament tabs (TT): Overview · Meals & events · Field · Check-in ·
Rounds & results · Sponsors · Budget · Checklist · Calcutta · 50/50 Drawing. `t.features` switches the optional
tabs (meals, sponsors, budget, checklist, calcutta, raffle) per tournament (`TOURNEY_FEATURES`, `tournamentTabs()`);
Overview, Field, Check-in and Rounds & results are always on; tournaments from before the toggles keep every tab.

### Rounds & results (`rounds.js`)
`t.rounds` = one or more rounds per day, each with the full format fields (e.g. Saturday split scramble/shamble,
Sunday best ball). **Every round always has its scoring event** (and since Dec 10, 2026 the event starts with live scoring OFF — see *Live scoring is a switch* below): `ensureTournamentScoring(t)` runs on every render of a
tournament (vTournament) — it creates default rounds for a tournament that has none (unless it is already past),
builds the missing round events (`buildRoundEvent`, status `draft` = off) and syncs the field into every event
(`syncRoundEvent`: new field players join the pool with their team code, codes follow the field, players who left
the field leave the event unless they have scores). Small-group games do the same through `ensureGameEvent(g)`
(games.js: created with the game, synced when players are added/removed, lazily on vGame; a game's event is born `live`). New Golf events start
off like a round. `liveEvents()` (nav links, dashboard leaderboard) = open events dated yesterday → tomorrow or undated
(`isLiveNow`). Teams → `T<n>`; later days copy the first day's flights; groups copy on request. `tournamentResults(t, basis)` totals the rounds per team
(or player) in the rounds' unit — strokes to par (gross/net basis), points, holes, match points — ranked overall and
per flight, marked Final when every event is closed. **Send finishes to Calcutta** writes each lot's `place` from the
flight positions (lots matched by member id or name). **Results sheet (PDF)** = branded jsPDF sheet per flight + overall.
- **Flights are per tournament** (`t.flights`, `setTournamentFlights`): units = field teams/players by combined
  Handicap Index (partner cap applied), whole groups per flight, lowest to Flight A; each flight has a course and a
  start (shotgun / tee times, first time, gap, off hole). `applyFlights(t, ev)` pushes them to every round's event
  (`createRoundEvents` does it automatically; the event's Flights tab shows a banner and a re-apply button).
- **Pairings:** day one → `buildGroupsFromFlights(ev)` (by combined handicap: shotgun holes 1, 2, 3… / tee times in
  order); later days → `pairByStandings(t, round)`: teams ordered by the standings over the earlier rounds within
  each flight, paired in order; tee-time flights send the leaders off last, shotgun flights put the leaders on hole 1.
  Groups stay editable on the event.
- **Sponsorship packages that include a team** (the owner, Nov 17: "anytime a sponsor has a certain sponsorship level that includes a
  team, and they don't know their players' names, it should fill it with a TBD, but it still should be counted as a player"): a tier
  carries **`spots`** (Sponsor tiers → Players; 4 = a foursome). Saving a sponsor on such a tier (`sponsorTeamSync(t,s)`, also run when
  the tiers change) gives it a team in the field — entries `{tbd:true, name:'TBD', memberId:'', sponsorId, team, paid:true}` for every
  unnamed seat. TBD seats count in `t.field` (so `playersUsed` on the field basis, the Field KPI "· n TBD (sponsor seats)", the
  registration page's team list with no open spots), show as *TBD* with the sponsor's name on the Field tab, owe no entry fee, and stay
  out of check-in (`checkin.js` filters `tbd`) and live scoring (`syncRoundEvent` skips entries without a member). The team editor on
  a sponsor's team (`sponsorOfTeam`) keeps a blank seat TBD instead of dropping it; naming a seat replaces the TBD; a smaller package
  drops only TBD seats; removing the sponsor removes its TBD seats and keeps the people. The Sponsors tab shows "Team n · 1 of 4 named"
  per sponsor; the sponsor drawer says what the package includes. **Teams sold whole** (the owner, Nov 19, looking at DCO's field of
  one-name teams: the dashes "should be TBDs so that their actual player number is counted accurately"): `t.tbdSeats` (Tournament details →
  *Open seats on a team*: **Count as TBD players** | **Open**; unset = on for a nonprofit, off elsewhere — `tbdSeatsOn(t)`) makes every seat
  of every team a player without storing anything: `fieldSeats(t)` = Σ max(team size, named) is the field's size (`playersUsed` on the field
  basis, the Field KPI "n named · m TBD"), open seats read *TBD* on the Field tab, `signupPub` gives those teams `open: 0` and `tbd: n`
  (the registration page's Who's in reads "+ 2 TBD" and counts them). Off, a short team is open as before. `tests/test_sponsorteam.py`.
- **The schedule spans any number of days** (the owner, Nov 19, DCO's reception and golf: "these need to be able to span multiple days"):
  a `t.schedule` day is an index relative to the start date — negative = before the golf, ≥ `t.days` = after it (`schedDays(t)` = the
  tournament's days plus every day holding an item, in date order; `dayLabel` reads "Day before" / "2 days before" / "Day after";
  `dayDate` / `dayOffset` convert). The Overview card groups by day with the items sorted by time (`schedItems`, `timeMins` parses
  "4:00pm"); the drawer takes a **Date** (any day; a tournament without a start date keeps the Day select); copying a tournament keeps
  the whole schedule; `signupPub` publishes the same days (label + date) and the registration page labels them. `tests/test_schedule.py`.
- **Partner handicap differential cap** (`t.hcpDiff`, 0/8/10/12, Tournament details): `effIndex(ev, p)` in golf.js
  pulls the higher partner's index down to the lowest partner's index + cap before the course handicap; the Field
  tab flags capped players (↓ from). Applies to every event of the tournament and to the tournament flights.

- **The event builder is four steps in order — Field · Flights · Teams · Groups** (the owner, Dec 9, 2026, on the Top 50 / Fall Bash, 68 players each
  on a team of one and a blank Flights tab: "this all isnt as intuative as it should be. I should be able to build flights from the field. This tournamant
  is only having one flight. Then I should be able to set the teams. Then i should be able to build groups… based on the teams"). golf.js: `evSteps(ev)`
  numbers the tabs (Teams only when `needsTeams(ev)` = not a game, a team format, team size ≥ 2), `evNextStep(ev)` is where the Rounds tab's one button
  per round lands (**Set up: flights, teams & groups**, `data-rgo`; the old *Build groups by handicap* button is gone), `stepNav` / `wireStepNav` put
  "Next: <step>" under each step. **Flights**: a tournament round shows the tournament's own flights card right there (`gFlightsT` → `flightsCard(t)`, the
  rosters with a move select per team writing `t.flights.of`); every change goes to every round at once (`applyFlightsAll(t)` — no Apply button). **One
  flight is a first-class choice and the default**: it takes everyone, a player without an index included, the row reads "Everyone", and it is never
  published as a flight (`publicEvent` sends `flights` only when there are two or more) so no board, label or chip says "Flight A". `tFlightPer(t, units)`
  = units per group from the REAL team sizes (a 4-man event whose players are still on their own puts four of them in a group, not one); `tFlightPlan`
  starts every flight on `t.course` when the tournament names one. **Teams** (`gTeams`): `teamUnits(ev)` → the teams of two or more and the players not
  on one; **Build teams** (`buildTeams`: one from each handicap tier (A-B-C-D, the default when most have an index) · snake · random draw (`secureInt`) ·
  lowest together · field order; inside each flight when there are several; "Keep the teams already made"; a preview with combined indexes and Draw
  again), **Team by hand** and a tap on a team (`editEventTeam`: search, add, remove, Break up the team), **Teams = the groups**, **Clear teams**.
  **One writer**: `writeTeams(ev, list)` / `setTeam` — on a tournament it writes the team NUMBERS on `t.field` (the field is the source: `syncRoundEvent`
  copies `T<n>` onto every round on each render, so writing only the event was undone at once), sets `t.teamSize` when it was 1, re-keys `t.flights.of`
  to the new teams and syncs every round; on a Golf event of its own it writes `D<n>` on the event players. The Field tab offers **Build teams** when a
  team tournament's players are still on their own. **Groups** (`gGroups`, one button → `buildGroups(ev)` → `buildGroupsFromFlights`): whole teams per
  group (players per group ÷ the usual team size), order by team number (the default once teams are made — Team 1 on hole 1), by handicap or a random
  draw, the summary and any odd group shown before saving; banners when the teams are not set or a one-ball team is split across groups. The blank
  Flights tab was a crash: `gFlights` read `g.courses` with no `g` since the course-library change. `tests/test_teams.py`.
  **The same day, the owner's follow-ups.** *"I need to be able to do a ABCD Snake so the best A goes with the worst D… that would be a balanced ABCD"*:
  Build teams leads with, and defaults to, the **A-B-C-D snake** (`drawTeams` 'snake': the A's dealt best to worst, the B's back the other way…, so Team 1
  = the best A, the worst B, the best C, the worst D); the option says so in words, the preview shows each player's tier letter and index; the random
  one-from-each-tier draw ('abcd') stays as "A-B-C-D draw". *"Better functionality for hole assignments and better verbage for building the groups. Teams
  will almost always be set before building the groups in MGA events… click and drag for hole assignments"*: **Build groups from the teams**
  (`buildGroupsFromFlights`) speaks in teams — *Teams in each group* (One team — 4 players), *Who starts where* (In team order — Team 1 on the first hole ·
  by handicap · random draw), **Shotgun holes to use** (`F.holes`, `parseHoles` / `holesTxt`: "1-18", "1-6, 8-18" leaves 7 open, "10-18, 1-9" starts on the
  back; past the list the groups double up, par 5s first) and a *What you will get* preview, hole by hole with the team and last names. The Groups step has
  a **List · Hole assignments** switch (`view.ggv`; the second reads Tee times / Tee sheet when groups have times). The list's Starts cell is a hole select
  on the row (`data-ggh`). **Hole assignments** (`teeSheetHTML` / `wireTeeSheet` / `sheetDrop`, `.ts-*` in head.html) is the drag board: a card per course
  with its eighteen holes (par, the groups starting there, A / B when two share one) or its tee-time columns; **drag a group by its navy bar** to an open
  hole, onto another group (the two swap), or onto the "+ a second group" strip; **drag a team** (a player where there are no teams) onto another group
  (joins it), onto another team (the two swap), onto an open hole (a new group with its own ID) or onto the *Not in a group* tray; a group left empty is
  removed; the pencil opens the group editor. Pointer events — the mouse drags the whole bar or row, a finger drags by the dots (`.dh`) so the page still
  scrolls; `sheetAccepts` says what may land where, a drop back on its own group does nothing. `sheetRelabel(ev)` rewrites only the labels the builders
  wrote ("Pecan 7", "Pecan 2A / 2B", a tee time, the "· Flight X" suffix kept); a typed label stays. Group IDs never change on a move; scores are keyed by
  player and follow. **`render()` waits while `body.dragging`** (`render.late`; the drag's end paints) — a live-score poll or a remote save used to be able
  to rebuild the page under the pointer (the small groups' player drag too). **One flight publishes no flight on the players either** (`publicEvent`), so
  cards and boards never say "Flight A". **Scorecards fit a half sheet** (the owner: "half of a 8.5X11… torn in half horizontally so the score cards would
  be 4.25X11"): Print scorecards → Layout **Half sheet** (the default; `HALF_CSS` on top of `PRINT_CSS`): the page prints landscape, two cards of
  11 × 4¼ in with a dashed cut line across the middle, 0.22 / 0.28 in inside each half for the printer's margins; a team card with no other team in its
  group has no Marker line. Not built: a printed pairings / hole-assignment sheet, tee-time rows re-timed by dragging (a group dropped on another swaps
  times; the last slot of a column takes the next time). (The pairings sheet came later the same day — see *The rules sheet* below.)
  **Reset setup** (the owner, Dec 9: "on the field page of a tournament or an event… reset the tournament and clear it out of any groups, etc. That way I
  can walk through with the pro on setting it up from scratch"): a **Reset setup** button on a tournament's Field tab (`#fReset`) and on an event's Field
  step (`#gfReset`; never on a small group's game), shown only when there is something to clear (`canResetSetup` / `setupState(t, ev)`), → `resetSetup(t, ev)`:
  a drawer with a box each for **Groups** (every round's groups and their IDs → everyone to the pool), **Teams** (each player back on their own number;
  ticked by default only when the teams were made in the builder — `t.teamsBuilt` / `ev.teamsBuilt`, stamped by `writeTeams`, or a round's `draw` stamp;
  a sponsor's team, TBD seats and a team that signed up together (two entries sharing `reg.id`) always stay and are counted "n teams stay"), **Flights**
  (`t.flights` removed, every round's `flights` back to none) and, only when holes have been entered, **Scores** (off by default — scores are keyed by
  player and come back with the next groups; ticked, a confirm, and no Undo). The field is never touched. `doResetSetup(t, ev, o)` does it on every round
  of a tournament (one event when it stands alone) and answers the undo the toast offers (field team numbers, `t.flights`, each event's groups / pool /
  flights / draw; a player added since stays, in the pool). **A shotgun has a time and nothing else** (the owner, the same day, on the Flights row: "cant
  pick the starting time. Its shotgun so there shouldnt be a hole assignment there or gap there"): both start cards (`flightsCard` in rounds.js, the event's
  own "Course & start by flight") show Course · Start · **Shotgun time** for a shotgun — an enabled time box bound to the plan's **`at`** (blank until set;
  `first` stays the first tee time) — and bring First tee time · Gap · Off hole only when a flight goes off on tee times (a mixed card dashes the shotgun
  row's cells). `shotgunAt(ev, grp)` reads it: the scorecard's header says "Shotgun · 8:30 AM" and the hole-assignments card "shotgun at 8:30 AM"; shotgun
  groups still carry no `teeTime`. Not on the phones' scoring page yet.
  **Players too, when asked** (the owner, an hour later: "I want the reset to reset the whole filed and remove the players if i ask it to"): the drawer
  ends with **Players — remove all N from the field** (`#rsP`, off; ticking it ticks and locks the other boxes; a confirm): every player leaves every
  round with their scores, `t.field` keeps only TBD seats and `sponsorTeamSync` turns a sponsor's named seats back into TBD; the people stay in Members /
  the Directory; Undo unless scores were deleted. The button therefore shows whenever the field has players.
  **The tournament's Field tab is the field** (the owner, the same day, on the grid of Team · Player 1–4: "this should just be the field. a searchable
  list of players"): `tField` lists the players A–Z (`[data-fpl]` rows: name with the Not Active / Skins / Shop pairing chips and the sign-up answers,
  Team n or — when they are on their own, index, entry Paid / $ due; TBD seats last) under a search box (`#fQ`: a name, "team 5" or a bare team number, a
  sponsor's name; only `#fRows` repaints so the box keeps its cursor; `view.fq` / `view.fqT`); a tap opens that player's team in `editTeam`. The old grid
  is the **Teams** view beside it (`view.fseg`, the `[data-fseg]` seg; `[data-team]` rows, open seats, shop pairings) and is still where a tournament
  whose teams are sold whole (`tbdSeatsOn`) opens. **The roster import never swaps in a family member** (the owner, the same day: "when inporting the
  roster it is replacing seth harris with hayes harris his wife and schyler witt with his son brody" — in the live directory the wife's and the son's
  records carried the player's GHIN and index, filled in by an earlier import, and `matchPerson` tried the GHIN before the name): `matchPerson` (the
  field import, the club roster import and Update indexes share it) now takes an identifier (member number → Golf Genius ID → GHIN → e-mail) only from
  someone of the SAME NAME, then the same name alone, and an identifier alone only when exactly one person holds it and the names could be one person
  (`firstNamesFit`: a short form, the `NICKNAMES` table, two edits of spelling — or the same first name with a new surname); anything else is listed as
  a new player in the preview. The field import no longer copies a GHIN onto a record when someone else already carries it. The two live records were
  left as they are (the owner to say whether to clear them).
  **Players drag between teams** (the owner, Dec 9, on the Teams step's cards: "These players should be drag and drop, so I can drag one player from one team to
  the other. What it should also ask me… is if I want to select a player to replace them on the team I pulled them from"): every player row on a team card
  (`.tmp`, `data-tp` / `data-tpk`) and in the Not-on-a-team list drags — the mouse by the row, a finger by the dots (`wireTeamDrag`; a plain tap still opens
  the team, `drag.just()` swallows the click that ends a drag). Dropped on another team → `teamMove(ev, pid, toKey, hint)`: a drawer "Move to Team n" asking
  **Who takes their place on Team m?** — Nobody (the default) · a player on the team they are joining (a swap; the player they were dropped ON is preselected) ·
  someone else from a select (not on a team · on another team) — with an *After the move* box (each team's size, combined index and was). Dropped on the
  Not-on-a-team strip (`[data-tmtray]`, shown only while dragging when nobody is unteamed) the player comes off the team, with the same question; a player on
  their own dropped on a team joins it with no question. `moveTeams(ev, moves)` writes it (a tournament: the field's team numbers, every round synced; an event
  of its own: the players' `D<n>` keys, a team left with one cleared) and `groupsFollow` moves the group seat with the player when the groups were built on the
  teams (they sat with their old team, or in no group, and the new team sits together) — on every round. The toast has Undo (`teamSnap`).
  **The Teams step shows the full index** (the owner, Dec 9: "the team builder should show full index not adjusted tournament index"): the team cards, the
  combined figure, the Build teams tiers and preview, the team editor and the move drawer all read `hcpOf(…).raw` — the partner differential cap (`t.hcpDiff`,
  Tournament details) depends on who the partners are, so it is never what teams are built from. The Field step still shows what each player plays off (↓ from).
  (A tick box for the cap on the builder was built the same day and taken out at once at the owner's word: "you already had that in the settings".)
  **The team list and Swap players** (the owner, Dec 9, with a photo of Golf Genius's pairings grid: "Having the team list look like a cleaner version of
  this… allows me to hit swap… and select the two players I want to swap… Make it look better than golf geniuses bullshit"): the Teams step opens on a
  **List** (`view.tmv`, the `[data-tview]` seg; **Cards** is the other view) — one line per team (`.tml-r[data-tm]`): the number, the players across it lowest
  index first as chips (`.tml-p.tmp[data-tp]`, name + full index; a short team shows dashed "open" seats), the combined index, the flight chip when there are
  several; two chips a line on a phone. **Swap players** (`#tmSwap`, module state `TSW = {ev, a}`) turns on a mode with a navy bar that says what to tap: the
  first tap picks a player (navy), the second — someone on another team, or not on one — trades places with them at once (`moveTeams`, group seats follow,
  the toast has Undo); a teammate tapped second just becomes the pick; the mode stays on until Done. While it is on nothing drags and a tap never opens the
  team editor. Dragging works in the list as on the cards.
  **Swap on the hole-assignments board, and handicap order** (the owner, Dec 9: "the same way the team builder has the swap button the hole assignment needs
  the same thing"; "these should also be organized by handicap. A player on top"; "The score cards should also be in handicap order"): the Groups step's
  board has **Swap** (`#ggSwap`, module state `SSW = {ev, k:'g'|'u'|'', g, u, n}`, the same navy bar): the first tap picks a group (its bar turns gold) or a
  team / player (navy), the second of the same kind trades with it through `sheetDrop` — two groups trade starting holes or times, two teams in different
  groups trade groups (someone waiting for a group moves in); a tap of the other kind just becomes the pick; nothing drags while it is on. **Players read
  lowest full index first** inside a team on the board (`byIdx`), in the list view's Players cell, and on the **printed scorecards** (`byH` in
  `printCardHTML`: the player rows, the names up top, the signature lines; a group card keeps its teams in seat order). The stored seat order in a group is
  not changed — the phones' scoring page still lists a group as seated.
  **A front / back round says how many balls count** (the owner, Dec 9, on a scramble / shamble round stuck at "best 1 of 4": "i need to make sure that i can
  select how many balls of 4 are in the shamble"): the round and event editors hid *Balls that count* for the catalog's *Front & back differ* and `engineFrom`
  forced `count` to 1. Now the select shows whenever a nine counts balls (`splitCounts(front, back)`: shamble, best ball, team Stableford…), labelled
  "Balls that count — shamble" (`cntLabel`), best 1 to team size − 1 (`countOf` clamps there — every ball counting is not offered), and `engineFrom` keeps it for
  a split round; a split of two one-ball formats saves 1. The allowance is keyed by it (`shamble2of4`), so a percentage typed for best 1 of 4 does not carry over.
  **Teams of up to six** (the owner, Dec 9: "the ability go up to 6 person teams in the tournament setup and group sized"): Tournament details and New
  tournament offer 1–6 players per team (they stopped at 4); the catalog's *Front & back differ* (`split`) and *Yellow ball* take 2–6 and the Florida
  scramble 3–6 (`engineFrom` clamps a team size to the game's `sizes`, so a 6-man scramble / shamble round was being cut to 4); a Golf event's own Flights
  step offers 2–6 players per group. Everything downstream already ran on the size — the round and event editors, Build teams, Build groups ("One team —
  6 players"), the team editor's six seats, the registration page's slots, the half-sheet scorecard (six player rows fit).

- **The handicap tee, the tee box challenge, the rules sheet, the pairings sheet and the e-mail to the field** (the owner, Dec 9, 2026, on the Top 50 / Fall Bash with a
  photo of its rule sheet: "we are picking 1 gold 3 red 3 white and two blue on each side. This wont affect the handicaps but it is in the rules so i should be able to see
  all the tee boxes on the scorecard. we should select what tees are for handicaps for the tournament… create me a rules sheet similar to the misfits small groups rule sheet
  to give to each player"; then a screenshot of the Field step, the event's Default tee on Blue and all 72 players still on White; then "the feature to email pairing and hole
  assignments with the rules to the field"; and "the scorers signature has a line that is not needed because the scorecard box creates one anyways"). `tests/test_rules.py`.
  **One tee for handicaps.** An event's Default tee was only what a NEW player got. Now `setHcpTee(ev, tee, t?)` (golf.js) writes the tee on every player of the event — on a
  tournament every round's event (`hcpTeeEvents`) — plus `ev.defaultTee` and **`t.hcpTee`**, and returns the undo. Three ways in, one writer: the Field step's
  **Handicaps from [White ▾] tees** (`#gfTee`; `hcpTeeOf(ev)` = the tee everyone is on, *Mixed* when they differ; the toast has Undo), the event's Details (*Tees for
  handicaps*, `#geT`, the course's own tees through `teeNamesFor(evCourseIds(ev))`; it opens on the tee the players are on, not a stale default), and **Tournament details →
  Tees for handicaps** (`#eHcpTee`). One player can still differ (tap them on the Field step). `buildRoundEvent` starts a new round on `t.hcpTee`. An event's Details also
  writes the engine fields back onto its round now (`ROUND_KEYS`) — the Fall Bash's round still said best 1 while its event said best 2.
  **The tee box challenge** — `t.teeMix = {per:'nine'|'round', tees:[{name, n}]}`, Tournament details → *Tee box challenge* typed in words (`parseTeeMix`: "1 gold 3 red 3
  white and two blue", names matched to the course's tees) + *Counted* on each nine / over the round; refused unless it adds up to 9 (or 18). It changes no handicap. `teeMixOf`
  / `teeMixText` / `teeMixPer`. **Scorecards**: Print scorecards → **Yardages** (`#pcY`: *Every tee box* — the default once there is a challenge — | *Only the tees handicaps
  are figured from*); `printCardHTML(ev, pub, grp, teamKey, {tees:'all'})` prints a yardage row per challenge tee in the course's order ("Gold × 1 a nine"), the challenge in
  the notes ("your choice of holes; strokes are from the White tees") and "Hcp from White" under each name. The rule over Scorer / Attest and the players' signature names is
  gone (`.pc .sig span` has no border — the card's own line is enough).
  **The rule sheet is sections** (`ruleBlocks(text)`, golf.js): a line in CAPITALS (or starting with `#`) is a heading, every other line a rule, and what stands before a rule's
  first ": " is its name ("Hole #7 - Worst Drive"); a last heading with nothing under it is the sign-off. The Overview (`ruleBlocksHTML`, with the tee and challenge line and the
  **Rules sheet (PDF)** button), the registration page (`li.rh`) and both outputs below read it.
  **`rulesSheetPDF(t, {rules, pairings, ev, returnDoc})`** (rounds.js; the look of the small groups' game sheet): the band (organization, tournament, date · course), **Tournament
  format** as a card of rows from `rulesFormatRows(t)` — read from each round's EVENT, one row per nine when the nines differ: "Team scramble — USGA recommended handicap
  allowances." / "Team shamble — count the two lowest net scores using 50% handicap allowances." (the USGA wording only when the figure is the published default), a
  **Handicaps** row naming the tee, the partner cap and no-pops when on —, **Tee box challenge** as tiles with the tee's colour (`TEE_INK`), the rule sheet's sections, the
  sign-off, and a **Live leaderboard** strip at the foot: the link and a QR to `score.html?e=<slug>&view=board` — the board and nothing else, no join, no scoring (the owner, the same
  day: "the qr on the rules sheet should be leaderboard only"; scoring is the scorecard's own QR). *The allowance is on this sheet because the owner's own
  rule sheet states it* — the exception to §5's no-allowance rule; payouts are still not on it. Pairings (`pairingList(ev)`): a card per group in starting order — the hole
  (A / B when two share one) or the tee time, the team number and the group's ID in the navy bar, the players lowest index first, **names only** — two to four columns to fit a
  page. Buttons: Overview and Rounds tab **Rules sheet (PDF)**; the Groups step **Rules sheet · Pairings sheet · E-mail pairings & rules**.
  **`emailFieldDrawer(t, ev?)`**: who has an address is counted and those without are named; subject, opening lines, *Attach the rules sheet and the pairings as a PDF*,
  **Preview**, **Send a test to me**, then **Send to N players** (a confirm). One message per player through `sendMail` four at a time — not the broadcast action, so each
  carries the attachment on any sender and its own top block (`fieldMailHTML(t, ev, member)`: *Your start* — course · hole · shotgun time, the team and partners, the group's
  live-scoring ID), then the format, the challenge, the rules and every group's hole; the button opens that group's scoring page. Logged as a notice (`ntSaveRow`, audience
  "<tournament> — the field") so it shows on the Communications hub; **no per-recipient delivery tracking** (that rides the broadcast action). Not built: a text-message version,
  a "tee played" row on the printed card, the challenge on the registration page, a rules image for BAND.
- **Live scoring is a switch, and the link does nothing while it is off** (the owner, Dec 10, 2026, about to e-mail the Fall Bash its pairings two days early — he had pressed
  Close scoring to stop the link working, which only made it read "final": "I need to make sure that the live scoring link does not work unless live scoring is turned on… if
  someone clicks the live scoring link, it should say live scoring is not active yet for this event"). `scoring-off-setup.sql` (applied), `tests/test_scoringoff.py`.
  **Three states on `ev.status`**: `draft` = OFF, `live` = ON, `final` = closed. golfcore: `scoringOff(pub)` (neither live nor final) and `SCORING_OFF_MSG`. **A tournament round and a
  Golf event START OFF** (`buildRoundEvent`, the New scoring event drawer); a small group's game still starts on (made on the day it is played). **Off, every link reads the one
  sentence and nothing else**: the scoring page (`renderOff`, `#offCard` / `#offMsg`; `render()` goes there first whatever the tab — no group ID box, no scores, no leaderboard, no
  tabs; pill "Not active"), the leaderboard screen (`?view=board`, the rules sheet's QR) and GameCast. A link that carried a group (`?g=`, the scorecard QR, the e-mail button) or a
  phone that had joined before keeps the code in `pendJoin`; the 30 s `refresh` (and **Check again**) opens the page the moment it is turned on, straight to that group. A phone that
  had not heard yet gets its score refused ("not active" — never the "closed by the committee" alert), shows the sentence and KEEPS the score queued until it is back on. **The
  server** (`golf_off(public)`): `golf_join` answers nothing, `golf_submit` / `golf_tee` / `golf_side_put` / `golf_wrap` raise the sentence. **The hub** — one writer,
  `setScoring(ev, on)` (golf.js; on needs groups; off with scores in asks first and keeps them; reopening a game's event resets its wrap): the event page's header (off → **Turn live
  scoring on**; live → **Turn live scoring off** + Close scoring; final → Turn live scoring off + Reopen scoring — a round closed by mistake goes back to off) and its Scoring link
  line (`#gLinkSt`), the Rounds tab (a button per round `data-rlive`, the chip reads **Scoring off** — `evStatusChip` no longer says Draft —, the `#rndOff` banner, louder when the
  round is today), the dashboard on the day of the round (`scoringOffCard` / `offToday()`: "Live scoring is off" with the switch, `data-liveon`), and the **E-mail pairings & rules**
  drawer (`#fmOff`: the link will say so until it is on). The e-mail's **Open live scoring** button and the rules sheet's leaderboard QR are now printed whatever the state — they
  used to be left out of a draft event. The link, the group IDs and the QR codes never change with the switch. Not built: a time that turns it on by itself (the owner turns it on),
  the switch on a small group's game page (a game is on from the start; Close / Open scoring there as before).
- **The leaderboard screen scrolls** (the owner, Dec 12, 2026, the day of the Fall Bash: "The scoreboard should be a scrolling scoreboard"). `score.html?e=<slug>&view=board` (`BIG` in
  `score_src.html`; the rules sheet's QR and the hub's leaderboard-screen link) is a wall screen, and a field of four-man teams is three or four screens long. Now it scrolls by
  itself: `BSC` + `bigTick` (one `requestAnimationFrame` loop) — a board longer than the screen **rests 4 s at the top, crawls down** (a twentieth of the screen's height a second,
  36 px on a 720 screen; `&speed=<px a second>` sets it), **rests 4 s at the foot, fades and starts again from the top**; a board that fits never moves. The navy bar, the title
  and the **column-head row stay pinned** while the rows pass under them (`.big h1` / `.big .lb.h` sticky at `--bt1` / `--bt2`, measured by `bigAfter()` after every render; `html.bigv`
  drops the fixed one-screen body height that would carry the sticky bar away, and hides the scrollbar). The 30 s score refresh repaints in place and `bigAfter` puts the scroll
  back where it was, so new scores never jump the screen. With several flights the screen shows one flight a pass and hands over to the next at each restart (`bigNext`; a flight
  that fits gets 12 s — this replaces the old 12 s flight timer); `&flight=A` still pins one. A wheel, a touch, a key or a click hands the page to the person for 15 s, then it
  carries on from where they left it. `&scroll=0` turns it off. Nothing scrolls while live scoring is off or a scorecard overlay is open, and a phone's own Leaderboard tab is
  untouched (not `BIG`). `tests/test_boardscroll.py`. Not built: the same on GameCast's TV view (`gamecast.html?…&view=tv` still shows the top 14), a wall screen that cycles through a round's other
  competitions (skins) by itself, a one-line row for a team so more teams fit a screen, a switch in the hub (it is the address that sets speed / off).
- **The rules sheet and the pairings sheet as images** (the owner, Dec 10, 2026: "download images of the T-sheet and the rule sheet to be able to post to Band. Band doesn't allow
  PDF upload. I need the options for both… when I select download rule sheet, it should ask me if I want a PDF or an image"). Every **Rules sheet** / **Pairings sheet** button
  (Overview `#tRulesPdf`, Rounds tab `#rndRules`, the Groups step `#ggRules` / `#ggPair`) calls `sheetAsk(btn, t, opt)` (rounds.js): a two-line `popMenu` under the button —
  *PDF (print or e-mail)* → `rulesSheetPDF`, *image (to post on BAND)* → `rulesSheetImage(t, opt)`: the SAME document built with `image:true` (the Live leaderboard strip then follows
  the rules instead of sitting at the foot of the page), every page rendered through pdf.js at scale 3 and cut to its content (`docCanvases(doc)` in games.js, with the game
  sheet's `cropBlank`), handed over by `deliverImages(list, title)` — a desktop downloads `<tournament>-rules.png` / `-pairings.png` (`-1`, `-2`… when a sheet runs to more pages), a
  phone gets the share sheet (Save Image / BAND), else the press-and-hold viewer. `tests/test_rules.py` §6b. Not built: an image of the e-mail's rules-and-pairings pair in one tap.
- **The rules & pairings page — a link for BAND** (the owner, Dec 10, 2026: "it would also be good to have a rules and pairings link that could be posted in band"):
  `rules.html?e=<slug>` (first cut `score.html?e=<slug>&view=rules`, still honoured; `rulesLink(ev)` in golf.js; the scoring page's `SHEET` / `renderSheet` / `sheetPairs`, `.sh-*`). `publicEvent(ev)` of a tournament round carries
  **`sheet`** = `tourneySheet(t, ev)` (rounds.js): `{title, org, course, format (rulesFormatRows), mix {per, tees} | null, blocks (ruleBlocks), start ("Shotgun at 10:00 AM"), pairs
  [{where, course, code, teams:[{no, players:[names]}]}]}` (pairingList — names only, lowest index first, as the printed pairings sheet), so the page reads the copy the phones
  already read and `publishIfChanged` carries every later change to it. The page: the band, Tournament format, the tee box challenge tiles, the rule sheet's sections and
  sign-off, then Pairings & hole assignments with **Find your name** (only `#shPairs` repaints), each group with its hole / tee time, team number and group ID, and links to Live
  scoring and the Leaderboard. **It is there whether live scoring is on or off** (`render()` tests `SHEET` before the off notice) and never joins a group or loads a score. The
  hub: the third line of every `sheetAsk` menu, **Copy the link — rules & pairings page** (`sheetEvent(t, ev)` = the round asked for, else the first round with groups).
  `tests/test_scoringoff.py` §2b. Not built: the link in the pairings e-mail, a QR of it on the printed sheet, one page for a multi-round tournament (the link is per round).
- **A link's preview in BAND** (the owner, Dec 10, 2026, a screenshot of his post: the card read "Live Scoring · Flagstick — Live Scoring Walnut Creek Country Club Loading…"). A
  preview is read from the file before any script runs, and the hubs are static files, so it can only say what is IN the file — never the tournament's name. What it says now:
  `score_src.html` carries a description and Open Graph tags between `<!--OG` and `/OG-->` (and no longer hardcodes Walnut Creek in its header), and **`build.sh` writes
  `rules.html`** — the built scoring page with that block swapped ("Rules, pairings & hole assignments", `og-rules.png`). The page treats the address as `?view=rules`
  (`SHEET` by pathname; `SCORE_PATH` for its Live scoring / Leaderboard buttons), `rulesLink(ev)` = `rules.html?e=<slug>`, and `score.html?…&view=rules` still opens it. The
  pictures are `src/static/og-rules.png` / `og-scoring.png` (1200 × 630, navy, the crest, made once with Playwright from the brand fonts in `pdffonts.js`), named by the absolute
  address `https://app.flagstickhub.com/…` because scrapers want one. Naming the tournament in the preview needs a server in front of the page (`server/site-server.js` could
  rewrite the tags from `golf_event`, as it does for an organization's own domain) — not built; the Flagstick hosts are Render static sites. **The second cut, the same day** (the owner, a screenshot of the new card filling the post: "Now it's huge. downsize a lil and use the association logo"): BAND draws a link's
  picture full width, so the pictures are **1200 × 420** now (`og:image:height` 420 in `score_src.html` and `build.sh`; the two PNGs regenerated). **The association's logo comes from the
  site server, on the organization's own domain**: `server/site-server.js` `EVENT_PAGES` (rules.html · score.html · gamecast.html) → `eventPage(html, site, host, page, ev, search)` when
  the host is an organization's (`site_by_host`) — it reads the event through the `golf_event` RPC (`restEvent` / `eventFor`, cached a minute; `o.event` is the tests' stub), drops the
  file's own preview block and writes the title "<tournament> — Rules & pairings", the description "<weekday, date> · <course>. …", `og:site_name` = the organization and the picture
  `/site-strip.png` = **`doc.strip`**, the brand logo on a navy 1200 × 420 JPEG that site.js paints beside the icon (`SITE_ICON.strip`, `siteStrip(logo)`, published by `sitePub()`); an
  organization whose hub has not published a strip yet gets its square `/site-icon.png` (a small `summary` card). `ownSiteBase()` (site.js) = `https://<the website's first host>/` while
  the website is on and has a domain, and **`rulesLink(ev)` uses it**, so the MGA's copied link is `https://www.wcccmga.org/rules.html?e=…` (www forwards to the bare domain with the path
  kept). A Flagstick host still serves the static file with the generic Flagstick picture — a static site cannot know the organization. `doc.card` stays null when a secondary logo exists
  (the website's own preview is unchanged). `tests/test_site_server.py` (the event pages), `tests/test_site.py` (the strip and the link). Not built: the same branding for the scoring
  link, GameCast link and group links the hub hands out (they still point at the Flagstick host; the site server would brand them the same way), a strip for a client without a website.
- **Tee boxes played, marked on the scoring page** (the owner, Dec 9, 2026, on the same challenge: "on live scoring i would like to make it where they have to tell us what box they
  played and keep them from picking a box more times than what is allowed… make that also a toggle for similar events"). `tee-box-setup.sql` (applied), `tests/test_teebox.py`.
  **The switch**: Tournament details → *Tee boxes on live scoring* (`#eMixTrack`, under the challenge) → `t.teeMix.track`; on for a challenge typed for the first time, a challenge from
  before the switch stays off until someone turns it on. `publicEvent` publishes `teeMix {per, tees, track:true}` ONLY while it is on (a change republishes every round at once), so the
  phones, the function and the scorecard all key off the published copy. **Storage**: `golf_events.tee_picks = {unit:{hole:tee}}` — never inside `public`, which the hub rewrites on every
  publish; unit = the team's key (`teamKey`: `T5`, or `solo:<player id>` for a player on their own); `golf_event()` returns it as `teePicks`. **`golf_tee(event, code, unit, hole, tee)`**
  (security definer, row lock) is the one writer: a valid group ID, scoring open, the event tracks, the unit plays in THAT group, the tee is in the challenge, and the tee is not already
  on `n` other holes of the same nine (1–9 / 10–18; the whole round when `per` is 'round') — else "No Gold tee boxes left on the front nine"; a null tee clears the hole. golfcore:
  `teeTrackOn(pub)`, `teeLeft(mix, mine, h)` (each tee: left, the holes that used it, picked), `teePickOf`, `teeAbbr`, `teeHue`. **The phone** (score_src.html): a *Tee box played* block
  (`#tbx`, `.tbx-*`) between the hole header and the scores, one row of boxes per team — the tee's colour, its yardage on this hole, "2 of 3 left" / "This hole" / struck out "Used on 2, 3, 4".
  **A hole takes no score until its box is picked**: − / + and All par are disabled (`.pl.lock`), Save & next stays on the hole and shakes the block (`teeWarn`), the arrows and the
  strip still browse; the header reads the picked tee's yardage; the strip counts a hole done only with its box. A pick is changed by tapping another box (that frees the first).
  Picks queue like scores (`tq`, localStorage `mga_teeq_<slug>`, `setTee` / `flushTees`, retried every 15 s and on coming back online; `teePicks()` = the server's with this phone's
  pending on top); the server has the last word — a refusal (a second phone in the cart got there first) takes the pick off and the hole says why (`teeNote`). The Card tab lists scored
  holes with no box (`#teeMiss`). **Scorecards** (`scorecardHTML`, `opt.teePicks || pub.teePicks`): a *Tee box* row under each team (`tr.wc-tb`, a coloured letter per hole, the count per
  nine) and the challenge in the key — the phone's card, GameCast and the hub's scorecard drawer (`golfTees[ev.id]`, read by `fetchTees` with every `fetchScores`). Reset setup → Scores
  clears them (`clearTees`). **Found on the way**: a team re-joining a scramble round always landed on hole 1 (`join` counted every player's score on holes where only the team's first
  player carries one). Not built: correcting a pick from the hub (a group's phone does it while scoring is open), a board or report of who has not met the challenge, the challenge
  for a Golf event that is not a tournament round.

- **Other competitions on a round — skins, or another format on the same cards** (the owner, Dec 10, 2026, two days before the Fall Bash: "i need to be able to add a secondary
  competition. This tournament we are doing a team net skins. There is a set 1000 dollars in the skins pot that will be evenly devided amongst all the skins"; then, on the first
  cut's *Add skins* button in the header: "i want to add another competition to this round. That way i can use exsisting formats already built. I dont want a million buttons for
  skins etc up top"). `tests/test_skins.py`. No SQL. **They live in Event details** (`editEvent` → *Other competitions on this round*, `sidesEditorHTML` / `wireSidesEditor`: the list,
  then **+ Add a competition…** — a select built from the game catalog by `sideGames(ev)`; each row has Net | Gross, *On the live leaderboard*, ✕, and for skins the Pot $, for a
  count format *Best n of size*). **No button in the event's header** — only a gold chip per competition. Stored as `ev.sides = [{id, kind:'skins', net, pot, live} | {id,
  kind:'format', game (catalog id), scoring, count, live}]`; `ev.skins` is the first cut's shape, read as one skins entry until Event details is saved (`evSideList(ev)` normalises
  both and names each: "Team net skins", "Stroke play · net"). Never on a small group's game (its pots are the competitions) and never on a match.
  **What a round can take** (`sideGames`): **Skins** always; any other catalog game only when the round is own-ball on all 18 (every format's `entry` is 'player') — individual
  games, and team own-ball games on the round's own teams when the team size fits; never match play, a one-ball game, *Front & back differ*, the by-hand side games or a partner
  draw. **A round with a one-ball nine (the Fall Bash: scramble front) offers skins only** and the hint says why. A format that no longer fits after the round's game changes is
  kept in the document and not shown.
  **Skins** — the units are the round's own (teams in a team format, players otherwise) and every one is in. golfcore `unitSkins(pub, scores, {net})`: a hole's figure is the unit's
  score by the round's format through `teamHole` (the scramble ball with the team handicap on a scramble nine; the counting balls, summed, on a shamble / best-ball nine — a team
  with fewer balls in than count is not on the hole yet), the outright low takes the skin, **a tied hole is nobody's — no carry-over** — and a hole is *leading* until every unit
  that has started has played it (a shotgun reaches the holes in every order, so most skins settle late); → `{wins [{hole, pid (team key), label "Team 6", name, members,
  groupId, score, net, status won | lead, open}], ties, per, total, leading, waitingOn, notStarted}`. `skinsPurse(pot, wins)` splits the pot over the skins WON to the cent
  (the odd cents to the earliest holes) → `{each, by {hole}, units {team key}}`. **Another format** is the event cut down to it exactly as a small group's competition is
  (`compPub(pub, side)`: everyone in the round, the round's teams for a team game, the format's default allowance).
  **The hub**: the Leaderboard tab lists a card per competition under the board (`sidesBoardHTML` / `wireSidesBoard`, `[data-side]`): skins by hole with the score (net beside
  it), Won / Leading · n to play, what each is worth, then *By team* with skins and what each is paid (`skinsCardHTML`; the amounts move until the round is final); a format's
  standings (`sideBoardHTML`); a row opens the scorecard. **The phones**: `publicEvent` publishes **`sides`** (`evSides(ev, groups)`: skins as `{id, kind:'skins', unit:'round',
  name, skins:{net}, live}`, a format as `{id, kind:'format', name, live, players, teams | null, …COMP_KEYS}`) — **a pot is never published and no dollar figure is on the
  phones**; `comps` stays the small groups' (so `isGame()` and the Finish tab are untouched). The scoring page's `liveComps()` = comps + sides; a tournament round opens on its own
  board with the chips **Leaderboard · Team net skins · …** (`gameBoards()`; a game still opens on its first competition); `renderUnitSkins` lists the skins by hole (team, last
  names, score, ✓ or ▲ leading) and a format uses the existing `renderCompBoard`. Not built: the competitions on GameCast and on the leaderboard screen (`?view=board` shows the
  round's board only), on the rules sheet / the rules page, a printed or PDF sheet, a pot or payouts on a format competition, an entry-fee pot (the pot is the amount typed), a
  competition for part of the field, its own handicap allowance, skins validation or carry-overs, dots and the by-hand side games.
  **The Skins payouts tab** (the owner, Dec 12, 2026, the day of the Fall Bash: "I also need a skins payout page for the tournament"). `tests/test_skinspay.py`. No SQL. A tournament
  tab **Skins payouts** (`TT` 'skins', right after Rounds & results; `tournamentTabs` shows it only while a round carries a skins competition — `tSkinsOn(t)` / `tSkinsRounds(t)`,
  rounds.js) → `tSkins(el,t)`: a block per skins competition (`[data-skins]`): Final / **Every hole is in** / **Provisional** chip, *Change the pot* (Event details), Leaderboard,
  **Payout sheet (PDF)**; four KPIs (Pot · Skins won, with the tied holes · Each skin · Paid out "$312.50 of $1,000.00 · 5 of 16 players"); **who is paid** — a row per team
  (`[data-sku]`: its skins and holes, its money) and under it **every player's share** (`[data-skpl]`), then **By hole** (`[data-skh]`; a row opens the scorecard; the tied holes
  named). golf.js **`skinsPayout(ev, k)`** is the one sum (on top of `unitSkins` / `skinsPurse`): `{R, M, won, units [{key, label, name, team, holes, n, amt, players [{id, name,
  amt, paid, stale}]}], final, settled, pot, each, total, players, paidN, paidAmt, stale}` — a team's money ÷ its players to the cent, **the odd cents to the first names on the
  team**; `settled` = the round is final, or every unit has started and no hole is leading, waiting or unplayed. **Paid marks**: a select per player (`SKIN_PAY`: Cash · Shop credit ·
  Club account · Check · Zelle) and one on the team row that pays the whole team (or marks it not paid) → `setSkinPaid(ev, k, ids, method)` writes `ev.sidePaid[<side id>][<player id>]
  = {method, amt, at}` on the event — one write to the organization's document, **never published** (`publicEvent` does not carry it, nor the pot). **Nothing can be marked paid
  while it is provisional** (the selects are off and the banner says what is still out); a score corrected after a payment flags it ("marked paid at $62.50 — it is $50.00 now",
  the `[data-skstale]` banner) rather than changing the record. With no pot set the page lists the skins with no money. `skinsPayoutPDF(t, {returnDoc})` (jsPDF, the results sheet's
  band): *Who is paid* — team, its skins and holes, the amount, each player's share with a tick box (or the method once paid) — the total, then *Skins by hole* and the tied holes;
  names only, and the foot says it is for the committee. The event's skins card on the Leaderboard tab links to the page (`[data-skpage]`). Not built: the page for a Golf event
  that is not a tournament round or for individual formats beyond what `unitSkins` already gives (a one-player unit is one row), a winners sheet without money for posting (the
  phones' skins board is that), a CSV, posting skins money to member accounts or the Treasury ledger, an image for BAND, uneven splits inside a team.
  **Special holes with one team score** (the owner, the same day, on his rule sheet's "Holes #1 & #18 - Round Robin: Players alternate shots in rotation until the ball is
  holed. Record one team score" — 18 sits in the shamble nine: "make sure that you also take into account the rules on hole 1 and 18… scoring should take that into account as
  well"): Event details → **One team score on holes** (`#geTH`, "1, 18"; shown on a team round with an own-ball nine) → `ev.teamHoles` (in `ROUND_KEYS`, so the round carries
  it) → published as `teamHoles`. golfcore **`holeFormat(pub, h)`** is the one switch: a hole on the list inside an own-ball team nine scores as the event's one-ball format
  (`oneBallOf`: its scramble / alternate-shot format, a scramble's when it has none) — so the phone takes ONE score for the team on it (the pill reads "Special hole · one score
  for the team"), on the team handicap; the leaderboard adds that one score (own-ball scores on the hole count for nothing); the phone's, the hub's and the printed scorecards
  hatch the hole on every player's row; skins use the team score. `teamHolesExtra(pub)` = the listed holes that differ from their nine ([18] here; hole 1 is already a scramble
  hole), `teamHolesTxt` → "one team score on 18" on `formatSummary`, the printed card's format row and the skins rule. A blank box = none (`parseHoles` reads blank as every
  hole — the shotgun's default — so the save tests for it). A round with such a hole is not own-ball on all 18 (`evOwnBall`), so it takes skins only; `compPub` clears the list
  for a competition cut out of an event. Not built: a different handicap for those holes (they use the one-ball format's team handicap), the players view on a round with no
  one-ball format of its own, the other special holes (one club, worst drive, three cups — they change how the hole is played, not what is recorded).
  **Cart signs** (the owner, the same day: "I need a button for cart signs. The should print on half of an 8.5x11 sheet cut in half portrat orientation. so the sheet will be
  8.5x5.5"; then "an option to check the boxes in the group builder that that group needs a cart sign and the cart sign should show hole assignments, tees, and two of the
  groups players"). `tests/test_cartsigns.py`. The Groups step's **List** has a **Cart sign** column — a box per group (`[data-ggcs]` → `g.cartSign`, kept on the group, never
  published; a rebuilt group starts unticked) and a header box that ticks or clears them all (`#ggCsAll`) — and the toolbar a **Cart signs** button (`#ggCart`, "· n groups"
  once any is ticked; with none ticked it says to tick them). rounds.js `cartSigns(ev)` = one sign per CART of every ticked group: two players of a team in the order of the
  pairings sheet (lowest index first; a team of four is two carts, "Cart 1 of 2"), with `where` / `time` / `hole` / `sg` from `pairingList` and the tee the two play.
  `cartSignsPDF(ev, {returnDoc})` (jsPDF, the brand fonts): an upright letter page, **two signs a page, a dashed cut line across the middle — each 8.5 × 5.5 in**: the navy
  band (logo, organization, tournament, date · course), the two names in Cormorant (sized to fit), TEAM n · CART i OF k, the gold-ruled box at the right with **STARTING HOLE**
  and the hole large ("7A" when two groups share it) with the shotgun time — or TEE TIME for a group on tee times —, and at the foot **TEES** (the tee the two play) or, when
  the tournament has a tee box challenge, **TEE BOXES · ON EACH NINE — 1 Gold · 3 Red · 3 White · 2 Blue**. Names only. Not built: choosing who rides with whom, a sign per
  group, the live-scoring ID or QR on the sign, an image version.
  **Scorecards, the same day** (the owner: "i asked you to remove the lines under attest and scorer… not remove scorer and attest. put those back just without the ______"):
  the foot of EVERY printed card reads **Scorer** and **Attest** (9px, bold, no rule) — a team card used to list its players' names and "Marker" there instead.

### Calcutta (`calccore.js`, `calcutta.js`, `payouts.js`)
Sub-tabs: Lots · Bidders · Buyers & shares · Money · Results · Payouts · Setup.
- **Lots** import from an auction-order or team sheet; re-import keeps recorded sales. Add field teams missing from
  the Calcutta (suggested flight from team index; lot number insert shifts later lots). Search everywhere
  (bare number = lot or paddle exactly).
- **Minimum bid ($250)** → teams under it go to **The Pool**, sold last as one lot; pool price split across flights
  by pooled-team count.
- **Team buy-in (per Calcutta, off by default):** each team owns 25% of itself for $300 ($150 per player, each
  player's payment tracked separately); **pre-buy** the rest for $900 ($450 per player) → owns 100%, skipped in the
  auction. Buy-ins and pre-buys go into the team's flight pot.
- **Captain** = lower Handicap Index (plus handicaps are lower; ties/missing flagged; manual override). The captain
  owns the team share (25%, or 100% if pre-bought) — with or without a paddle. Paddles are auction-only; a captain
  who takes a paddle gets their shares under that number automatically (`captainBidder`, `calcStakes`,
  `calcHoldings`).
- **Payments:** auction purchases (per bidder), buy-ins (per player), pre-buys (per player) tracked separately by
  method (Cash, Zelle, Credit card, Check); cash drawer reconciliation. Bidder rows show owed, expandable to lots.
- **Payouts:** net pot per flight × payout % (40/30/20/10). **No tie-breaker** — tied teams share the money for
  every place they cover (two tied for 1st split 1st+2nd). Cent-exact; odd cent to the lowest lot. Team money →
  owners (buyer 75 / captain 25; captain 100 if pre-bought; pool buyer 75 for pool teams). Payouts by person with a
  paid-out mark (`c.paidOut`, a synced setting). Payouts are **not** netted against what a buyer owes.
- **Cashier link** (`cashier.html?k=TOKEN`): sales, bidders, payments from phones/laptops without the board login.
- **Exports:** results workbook (Lots, Bidders, Buyers & shares, By flight, Expenses, Payments, Payouts…),
  auction order (Excel), **bidder sheet PDF** (always blank; built in-browser with jsPDF + `PDF_FONTS`). From the
  Payouts sub-tab (`payouts.js`): **payout spreadsheet** (`exportPayoutsXLSX`: by person, detail, by flight), the
  branded **Payouts PDF** (`payoutsPDF(t,{amounts:true})`: finishes and team payouts per flight, then every person
  with their total) and the **Winners PDF** (`{amounts:false}`: the same without a dollar figure anywhere — finishes,
  then "please see the cashier" by name and paddle; for posting). `tests/test_payouts.py` downloads all three and
  checks the winners PDF carries no money.

### 50/50 Drawing (`raffle.js`) — legitimacy matters
Tickets = tournament + ticket # (numbers restart per tournament); hand-sold tickets with no number are identified
by sheet row (`M<row>`). Players identified **by name** (email/phone were often the seller's). Look-alike names must
be ruled same/different before **locking** → SHA-256 fingerprint of the full list; draw refuses if it no longer
matches. `crypto.getRandomValues` with rejection sampling; the result is saved **before** the ~19 s staged reveal.
Winners' tickets leave the drum. Voids and resets require a reason and are logged on the **official record PDF**.
Don't weaken any of this (no `Math.random` for picks, no silent redraws, no editing a locked list).

### Check-in (`checkin.js`, `ckcore.js`, `checkin.html`)
Alphabetical, searchable (own name first; partner only if nobody matches; number = team). Registration link for
the two people at the table. The user wants this **simple** — don't add features to it unasked.

### Player registration (`signup.js`, `register_src.html` → `register.html?k=TOKEN`, `signup-setup.sql`, `tests/test_signup.py`)
The owner, Nov 2026: "a good player registration page… search the players, add myself, as well as add team members, require all three
entries to be filled… or themselves and another partner but have a checkbox for need help finding a third… branded with the MGA crest,
the tournament details and rule sheet, the amount of spots getting paid out… fully transparent on how the tournament operates."
The Field tab's **Player registration** card (`signupCard` / `wireSignupCard`) opens it: `t.reg = {token, status open|closed, openedAt}`
(the tournament's status becomes Open for signups), the link is `register.html?k=TOKEN`, Close registration keeps the page up but takes no
entries, Turn off drops the row. `signupPub(t)` is what the page shows — **names only**, never e-mail / GHIN / index: the details (date,
venue, schedule, entry fee, skins fee, team size), every round through `sgRound` (format in words from `formatSummary`, net / gross, how
many balls count, the points table when it is a points format, the handicap allowance `sgAllowText` from `pctFor(allowKey)`, no-pops), the
differential cap, **`t.placesPaid`** / **`t.payoutNote`** / **`t.rules`** (one rule per line; Tournament details → Places paid, How it pays,
Rule sheet; the Overview shows them), the field questions, the **pool** (`signupPool`: the organization's members, the directory for a club
tournament, never the inactive), `taken` (member ids in the field), the `teams` (names, open spots) and `brand` (`brandLogo()` — the
organization's own logo, else the club's; the MGA row carries its crest as `db.brand`). `signupSync(t)` runs on every tournament render:
`signupPublishIfChanged` republishes when the copy would differ (`SG_SIG`), `loadSignups` (10 s throttle) reads `signup_entries` and
`absorbSignups` makes each entry a team: `{memberId, team, paid:false, skins:false, answers, reg:{id, at, need, note}}`, someone already
in the field is skipped, the entries are deleted once in; the Field tab shows **Shop pairing** on a short team's open spots. The page
(`register_src.html`): the hero, How it's played, Payouts, Rules, Who's in (field + pending entries), then **Enter** — one slot per team
spot (You, Player 2…): search the pool (two letters, people already entered or on this team greyed), or for spots after the first tick
**Need help finding a 2nd / 3rd player — the golf shop will pair me**; the Enter button waits until every spot is a person or asked for;
field questions yes / no per player; a note for the shop. `signup_submit` enforces the same (size, `need` = size − players, pool, no
doubles, not already entered — in the field or pending) and a closed page. The fake emulates all four functions.

### New member registration (`memreg.js`, `member-reg-setup.sql`, `tests/test_memreg.py`)
The owner, Dec 1, 2026: "a MGA New Member registration page… customizable from the settings in the org… set the annual dues, force SMS opt
in, send a band invite via text message and make them fill out all their info. They can search when registering for MGA from the Club
Roster to find their name. And edit and update information from there. wccc.flagstickhub.com/mga/register". Decided the same day: a roster
name is unlocked by the e-mail or mobile on file (the page is public); the dues are shown and billed on approval behind a box the member
ticks agreeing to be billed to their club member account; the board approves every registration. **Associations only** (`regOn()`).
**Settings → Member registration** (`vRegSettings`, `db.reg = {on, intro, sms (texts required, default on), band:{link, text}, require:{ghin,
dob, address}, agree}`): Turn on / off, the link (`regLink()`: `/<org>/register` — `/register` on a bare host such as hub.wcccmga.org;
`?org=X&register=1` on file://), the welcome text, the annual dues (the season's `s.dues.amount`, the same figure as Members → Dues
settings), which details are required (name, e-mail and mobile always), the agreement wording (default "I agree that my MGA annual dues of
$150 will be billed to my club member account."), the BAND invite link and the text that carries it (`{link}`). `regPub()` is the page's
copy — the organization, the club, the brand, the year, the dues, the wording, and the **roster as names only** (`{id, first, last, proof
(a contact is on file), member}`); `regPublishIfChanged()` (from the Members page and Settings, `REG_SIG`) upserts `member_reg`.
**The page** (`memberRegPage` from boot when `REG_PAGE`, core.js; the whole body is replaced — `.pubbody` / `.pubwrap`, the navy band
with the logo; local mode reads the document directly): **Find your name** (two letters → up to eight roster names; "already a member —
update your details" / "no contact on file") → **Confirm it's you** (the e-mail or the mobile the club has on file → `mreg_unlock`, which
reads the club document in SQL and answers "no match" with no hint; "Fill everything in instead" is always there) → **Your details**
(prefilled when unlocked; first / last / e-mail / mobile / GHIN / date of birth / address, the required ones marked) → **Dues** (the
figure and the agreement box) → **Text messages** (the opt-in box with the disclosure; required when the organization says so) →
**Register** → `mreg_submit` (the proof checked again, the agreement and the consent enforced, one pending registration per roster person
and per e-mail) → the thank-you. **Members → New member registrations** (`regCard`, every association's Members page; `regLoad` reads the
entries, `REG.rows`): each pending one with what it is (updates a roster record · new to the directory), e-mail · mobile · texts, **Approve**
→ `regApprove`: `mreg_approve` writes the details onto the club directory in SQL (updates the roster record or adds a person — a board
login may not change directory records itself, `scoped_people` only adds), the hub re-reads the club document, `upsertMember` joins them
as Active (→ `billNewMember` raises the season's dues, collected by the club through Dues collection), the texting consent is recorded
through the `sms` function with source `registration` (the opt-in confirmation goes out), and the BAND invite is texted from the
organization's number (`template 'band'`); **Decline** keeps the row with the board's note. The fake emulates the four functions and the
approval; `tests/test_memreg.py` runs the whole thing on a board login and an anonymous page.

### The organization's website (`site.js`, `org-site-setup.sql`, `tests/test_site.py`)
The owner, Dec 1, 2026: "a web page for the MGA. You'll navigate to www.wcccmga.org. Every organization and every club should have this option…
the current board members… upload the bylaws and code of conduct and a membership directory, as well as upcoming events, the year calendar…
inviting for members… easy to digest on both mobile and desktop… a new members registration link". **Every hub has Settings → Website**
(`vSiteSettings`, `siteOn()` = any organization or the club, never an admin link; `db.site = {on, hosts, tagline, about, email, phone,
sections:{board, events, calendar, documents, members, join}, boardEmails, docs:[{id, kind, title, name, path, url, size, at}], extra:[{id, date,
time, name, where, note}]}`): Turn on / off, the Flagstick address (`siteLink()`: `/<org>/site`, `/site` on a bare host, `?org=X&site=1` on file://),
**the organization's own domain** (`hosts`, e.g. www.wcccmga.org — the DNS note: a CNAME for www → app.flagstickhub.com, the bare domain forwarded to
www, and Flagstick adds the domain to the Render site's certificate), the tagline and welcome text, the contact line, the section switches
(Members is **off by default** — first and last names only when on; the board's e-mails only when ticked), **Documents** (`siteUpload`: PDF / Word /
image ≤ 20 MB to the public bucket `sites` under `<tenant>/<org>/<id>.<ext>`, `getPublicUrl`; kinds bylaws · code of conduct · membership directory ·
rules · minutes · other; Remove deletes the object), **Other dates** (meetings, the banquet). `sitePub()` is the page's copy → `org_sites` (`sitePush`,
`sitePublishIfChanged`, `SITE_SIG`): the board from `db.board` (names and roles, the empty seats left out), the documents, **the events from this
calendar year on** (`siteEvents`: the tournaments with `signupLink(t)` while `t.reg.status==='open'`, the club's public `CLUB.events` on the club tier,
the extra dates), the members when that section is on, `join` (`regLink()` + the dues when Member registration is on), `band` (the invite link from
Member registration). **`siteAfterRender()`** (from `render()`, 1.5 s debounce) republishes a changed copy, so a seat filled on the Board page or a
tournament dated reaches the page with no Save. **The page** (`orgSitePage` → `spRender`, core.js `SITE_PAGE` / `SITE_HOST`: any `www.` host not under
BASE_DOMAIN asks `site_by_host(hostname)`, a path asks `site_get(tenant, org)`; no sign-in; `.site` / `.st-*` in head.html, in the marketing site's
brand, phone first). **The second cut (the owner, Dec 1, on the first: "half-assed… make it look good… make it have some information about the MGA… make
the links actually go somewhere… a members only view of the calendar… MGA specific, not the club"):** a navy top bar (logo, name, the section links, Join),
the hero (kicker, name, the tagline or a default lede, Join / the calendar / Register for the open tournament, a flag watermark), **stat tiles** lifted
over the hero (tournaments, members, next up, board, dues — each a link), the sticky chip nav, **About** (the welcome text, or `spDefaultAbout` — real copy
about an MGA with the season's count — plus an At a glance card: home course, the season, dues, the board's e-mail), **Next up** (three cards with a date
badge: Register, or Details → the calendar row), **the board**, **the calendar** — the organization's own dates only (`siteEvents`: its tournaments and
the extra dates; the club's public events only on the club hub) by month, every row a `<details>` with when / where / teams / entry and skins / signed up,
the rounds' formats (`formatSummary`), the schedule (`schedDays` / `schedItems`), the notes and Register — **Documents**, **Members**, **How the MGA reaches
you** (e-mail · texts · BAND tiles, associations only; Update your details → registration), **Join**, the footer. **Every in-page link carries the full
path** (`spA(id)` = pathname + search + `#id`, `data-go` → `spGo`: scroll, open the row, `replaceState`) — head.html writes `<base href="/">` on http, so a
bare `#calendar` sent the reader to the hub. **The third cut (the owner, Dec 1, on the second: "so redundant… the season should have its own tab… the entire season at a glance… I like the tab bar up at
the top title bar on the navy… the year doesn't end with awards and a banquet… About the MGA is something every MGA should fill out… At a glance should pull
from the tournaments… the dues… the home course… the board from the active board members… the calendar from the events created within Flagstick"):** the
page is **tabs** — Home · Season · The board · Documents · Members · Join (`SP_TABS`, `SP.tab`, `.st-pane` / `.hide`; the navy top bar is the nav on a
desktop, the chip row only below 981 px; `spGo(id)` switches the pane for a tab, a month `m-YYYY-MM` or a date `ev-<id>`, opens the row and sets the hash;
a link with `#board` opens on that tab); the stat tiles are gone. **Season** = the year the website is set to (`db.site.year`, Settings → Website → "The year the page shows": Follow the hub's season, or any
year with a season; `siteYear()` → `doc.year`, `siteDues(y)` the dues of that season, `season.tournaments` by `tYear`; the owner, Dec 1: "an active year for site switcher") as a **12-month grid** (`miniMonth`: every month, event days marked — navy for a tournament or golf event, gold for a
meeting or date, faded once played, today outlined; the month's dates listed under the grid; a day → its row, the month → its block), the legend, then
every date in full (`<details>` rows), then "Also on the calendar" for other years. **Everything on the page comes from the hub**: the courses
(`golfData().courses` → "Oak Course & Pecan Course at Walnut Creek Country Club"), this season's tournament count (`season.tournaments` by `tYear`), the dues,
the filled board seats, and the calendar = the tournaments + **the organization's own golf events** (`golfData().events` with no `tournamentId` / `gameId`,
kind `golf`, with `formatSummary`) + the extra dates. **The About box is the one piece the board writes** (Settings → Website, "About the MGA", the main copy
on Home); until then `spDefaultAbout` says only where the organization plays and what is on the calendar — it claims nothing (the first default's "ends
with awards and a banquet" was wrong for the MGA). The hub's global `.t` (tables) and `.empty` classes leak into any public page — the grid uses `tn` /
`st-mm-none`. **The fourth cut (the owner, Dec 1: "only going to a Flagstick Hub domain should pop out Flagstick Hub… the Walnut Creek Men's Golf
Association logo… the little app icon at the top of Chrome"; "the calendar should only show events for the year being displayed"; "upcoming
events that show the next 3 events above the calendar… on the home page as well"; "an easy place for people to register for the next events…
without having to dig into the calendar"):** the Season tab shows the page's year only (no other year's rows); **Upcoming events** = the next three
from today whatever the year, on Home (always there — an empty state names the year being set) and above the grid on Season; the **Registration is
open** strip (`.st-regs`: every tournament with `regOpen`, a Register button each) sits under the hero on Home and above the grid on Season.
**The secondary logo** (the owner, Dec 1: "a spot to upload an app icon logo for chrome and apple. Call it secondary logo"): Settings → General → **Secondary
logo** card (`db.brand.icon`, a 512 × 512 PNG — `iconFromFile`: a square upload as given, anything else centred on navy; `brandIconOf()` / `brandIcon()`
fall back to the club's); it is the website's `doc.icon` (favicon, touch icon, `/site-icon.png`) and the hub's tab icon on a club's own domain; without one
the main logo is drawn small on a navy square (`siteIcon`). The link-preview picture is separate: `doc.card`, the main logo large on a navy 1200 × 630
(`siteCard`, og:image → `/site-card.png`). **The tab is the organization's on its own domain**: `siteBrandTab(name, logo)` (site.js) swaps the favicon / touch icon for the brand logo and the
title for the name on the website, and `render()` does the same for the hub on a club's own host (`ownDomain()`: not under BASE_DOMAIN) — a Flagstick
host keeps Flagstick. **Link previews** (a text message's card) are read from the HTML before any script runs, so a static site cannot brand them:
**`server/site-server.js`** (Node built-ins only; `render.yaml` service `flagstick-sites`) serves the same built files and, for a host not under
BASE_DOMAIN, asks `site_by_host` (REST, anon key read from config.js, cached a minute) and rewrites `<title>`, the icons and the Open Graph tags to
the organization — the logo at `/site-icon.png` (decoded from `doc.brand`); every other path is the static site's `/* → index.html`.
`tests/test_site_server.py` runs it with a stubbed lookup. To use it: create the web service from the blueprint (or by hand: Node, start
`node server/site-server.js`, no build), add the club's domain under its custom domains and point the DNS CNAME at that service instead of mga-hub.
Off → "This website is not published". **A bare domain works too** (the owner pointed wcccmga.org at the `mga-hub` Render site and saw "No club at this
address"): boot's no-tenant path asks `siteByHostPage()` → `site_by_host(TENANT_HINT)` first and renders the website when a row claims the host (www
and the bare name match each other in SQL). **The hosting, checked against live DNS on Dec 1, 2026:** `mga-app.onrender.com` serves app.wcccmga.org,
`mga-hub.onrender.com` serves hub.wcccmga.org and the wildcard `*.flagstickhub.com` (wccc., app., every client), `promotional-site.onrender.com`
serves www.flagstickhub.com — all three on `main`. A club's own domain is a CNAME to `mga-hub.onrender.com` plus the domain on that service's
Custom Domains.
The fake answers `site_get` / `site_by_host` from `org_sites` rows; `tests/test_site.py` runs set-up → row → page (desktop and 390 px) → host lookup →
members on → off. Not built: photos, a news feed, per-seat portraits, member-only documents.

### Season points — the Top 50 (`points.js`, `tests/test_points.py`)
The owner, Dec 2, 2026, with the MGA's Golf Genius "2026 Season Points Final Standings" (a cleaned export: 195 players, season totals only):
"a point-based system to determine eligibility for their top 50 tournament… associate each one of those entries with the members… publish a
top 50 list accessible from a tab from the Members nav rail item, as well as a top 50 tab on the website." The export has no event-by-event
breakdown and no rule sheet; 109 of its 216 rows are exactly 20 points a tournament and the rest sit ±10 / ±20, which fits tournaments at 20
and meetings at 10 — so the rules are settings and the standings are imported. **Associations only** (`pointsOn()`). `db.pointsRules =
{play:20, win:0, meeting:10, top:50, note}` (`pointsRules()`; Members → Top 50 → **Rules**); per season `s.points = {import:{at, through,
source, combined, rows:[{id, memberId, how member|directory|several|hand|'', name, tournaments, wins, points, dup}]}, meetings:[{id, date, name,
attendees:[member ids]}], adj:[{id, memberId, points, note, at}]}` (`pointsOf(y)` reads without writing; `pointsW(y)` for writers).
`pointsStandings(y)` is the one list: the import's totals, plus — for every tournament of the season dated after the import's `through`
(never a future one, never a cancelled one) — `play` points per field entry with a member and `win` points to the winners once
`tournamentResults` is final, `meeting` points per attendee, the adjustments; ranks with T for ties (points, then name), `inTop` = rank ≤
`top` (ties at the line all make it), `cut` = the last qualifier's points, `parts` per row for the drawer. **Members → Top 50** (`view.mseg`
'points' on the Members page; `pointsSegHTML` / `vPoints`): KPIs, the Golf Genius card (through, imported, duplicates combined, not matched),
the Meetings card, the table (search, Top N · Everyone, the line drawn, rows past it dimmed), **Import from Golf Genius** (`pointsImportDrawer`
→ `readRosterFile` → `pointsParse`: the header row that names Player and Points, the effective date above it, a name on two Golf Genius
profiles combined, a stray digit dropped, a lower-case surname capitalised; `pointsMatch` by `pointsKey` — this organization's members first,
then the club directory, two people with one name left for a hand pick; the preview says what matched), **Record a meeting**
(`pointsMeetingDrawer`: date, name, the active members as a checklist with a name filter), a player's drawer (`pointsPlayerDrawer`: where the
points came from, **Link to a member** for an unmatched name — remembered on the import row as `how:'hand'` —, Not this person?, an adjustment
with its reason), **Export CSV**. **The website**: `sections.top` (on by default, Settings → Website), `sitePub().points = pointsPub()` — names
and figures only, for `pointsPubYear()` = the page's year when it has points, else the latest earlier season that does (the page is set to 2027,
the 2026 standings decide its Top 50) — and the page's **Top N** tab (`SP_TABS` 'top', the label from `D.points.top`; `.st-tbl`): the rules as
tiles, the qualifiers highlighted, the line, "Everyone else" folded away, the optional Wins / Meetings columns hidden on a phone; **a row opens to the player's entries** (the owner, Dec 2: "select the individual and see their entries for tournaments and meetings listed" — `rows[].parts` {kind, label, date, points, tournaments, wins} rides the published copy; `tr.pr` + `tr.st-det`, `.st-ent`; the hub's player drawer is the same list). **Event rosters, the second pass the same day** (the owner: "Attached are the rosters from all 13 tournaments. The point allotments for each
tournament are as follows…" and, before that, "keep these in a spot for now, as these are placeholders, but the spreadsheet I give you later
will be the live information"): a Golf Genius **golfer spreadsheet** (First Name, Last Name, Email, GHIN Id, Registration Status, Affiliation)
imports as an **event** — `s.points.events = [{id, name, date, points, memberOnly, source, at, rows:[{id, memberId, how ghin|email|member|
directory|several|hand|'', name}]}]` (`pointsParseRoster`: the title row "2026 Two Man Chapman, Version 1, created on …" names it, withdrawn /
wait-listed rows are left out; `pointsMatchRow`: the GHIN on file, then the e-mail, then the name) worth its points to everyone on it who is
matched; **members only** (`memberOnly`, on by default when the name says Guest — the owner: "Member Guest 20 - Only to the MGA member") leaves
guests and directory-only names out; the Events card on the Top 50 page, `pointsEventDrawer` (name, date, points, the switch, who was left out,
Remove); an unmatched roster name shows as a name-only line in the Everyone list and the player drawer links every row of that name at once.
**The count-from date is a season setting** (`s.points.through`, Rules → "Count the hub's own tournaments from"; set by a standings import):
the hub's own tournaments dated after it earn `play` on their own. A standings import and rosters both count when both are present — the page
warns ("Both count"). **Walnut Creek's 2026 season was loaded in SQL on Dec 2** (matched in SQL the same way, `_rev` bumped, `org_sites.doc`
updated): the 12 rosters (the Individual Match Play file came twice) at the owner's allotments — Two Man Shamble 30 · Turkey Shoot 30 · Frostbite
20 · Two Man Chapman 20 · Individual Match Play 20 · Two Man Hole Improvement 30 · Stag Day Morning 20 · Stag Day Afternoon 20 · 27 Hole
Member/Guest 20 (members only, 38 guests left out) · Three-Man Stableford 30 · Member Member 30 · **One-Man Hole Improvement 20 (no allotment was
given; my assumption, editable on the event)** —, `through` 2026-12-02 so the hub's Member-Member and Turkey Shoot are not counted twice, the
earlier Golf Genius totals import removed (it would double count). 1,115 roster rows, 2 unmatched (Daniel Munoz, Robert Pernell — in no
directory). The owner's "Two Man Match Play 20" has no roster yet; his last line, "Individual Match Play - 20", was meant to read One-Man Hole Improvement (confirmed the same day — both are 20). These are placeholders until his accurate spreadsheet arrives. **Meetings pay two ways** (the owner: "Meeting + golf is 20 pts and meeting only is 10 pts"; a meetings spreadsheet is coming, from which only the meeting attendance is taken — the rosters stay the source of truth for tournaments): `db.pointsRules.meeting` (10, attended) and `meetingGolf` (20, attended and played the golf after it); a meeting record carries `attendees` and `golfers` (the drawer's two boxes per member; ticking golf ticks attended), a golfer's line reads "… · meeting + golf". **A Golf Genius sign-in sheet imports as a meeting** (the import drawer's "This file is" select, preset to meeting when the title says Meeting; the date from "April 16" in the title; "Everyone on the sheet also played the golf" → `golfAll`): `attendees` = the matched rows, `rows` = the unmatched names (name-only lines until linked from the player drawer, like an event's), `source` / `at`. **The four 2026 meetings were loaded in SQL on Dec 2** (the owner: "Give everyone full meeting + golf points"): April 16, June 18, August 20, September 17 — 179 sign-ins, all matched, 20 each; then eight meeting-only lines added by hand (June: McGough, Brooks, Trevino, Walls; September: Garcia, Walls, K. Welch, McGough — `golfAll` off on those two, `golfers` = the sheet). **A meeting can pay double** (`mt.double`, the drawer's and the import's "Double points" box; the owner: "the sept meeting was double points" — September 17 is): ×2 on both figures, the line reads "· double points". The owner's words for the allotments: "Major tournaments are 30, standard tournaments are 20" — the hub's rule text and the website's tile say so when the events' points differ. Not built: an
event-by-event report import, points for finishes.

### Sessions, sign-up questions and a tournament's own points (Dec 3, 2026)
The owner's 2027 schedule (loaded by SQL that day: 13 MGA tournaments; the Creek Classic is the club's, not the MGA's; the names carry no
format — "Frostbite", "Turkey Shoot" — the format lives in the rule sheet): **Tournament details → Sign-up questions** (`setFieldQuestions`,
one per line → `t.fieldQuestions` with stable keys; the registration page asks them yes / no per player, the Field tab counts them) and
**a round for the players who said yes to one** (`r.onlyQ` = the question key; the round editor's "Who plays this round"; `syncRoundEvent`
pulls only those field entries, the Rounds tab's row says "Morning players only") make **MGA Stag Day one tournament with a morning and an
afternoon registration** — "people can play in one, both, or none": two questions, two rounds, two scoring events. **Season points per
tournament**: `t.points` (Tournament details → Season points; blank = `pointsRules().play`, 0 = not a points event, the Top 50 itself),
`tournamentPoints(t)`, `pointsRange(y)` (the real low–high across event rosters and hub tournaments, for the rules text and the website's
tile); a tournament whose rounds carry `onlyQ` pays its points **per session** a player signed up for (Stag Day's 2026 rosters paid the
morning and the afternoon 20 each). Not built: the MGA Match Play brackets (solo and team) — the owner asked for a bracket system with
registrations for both, as tabs on the tournament page; design to be talked through first.

### Update indexes only — the club Directory (Dec 3, 2026)
The owner: "a button on the club directory side… to update indexes only. The system's going to start managing its own information,
so this should be an index update only. It shouldn't try to overwrite addresses and birthdays." Directory → **Update indexes** (`mHcp`,
club hub only, never an admin link or a scoped login) → `updateIndexes()` (ui.js): any spreadsheet with names and an Index / Handicap
column (`mapRoster` + `readRosterFile`, the same reader as the roster import; refused without an index column) → `planIndexes` matches
each row through `matchPerson` (member number → Golf Genius ID → GHIN → e-mail → name) and compares the normalised index (`parseIndex`,
one decimal, plus handicaps as "+1.2"): change · same · older (the hub's `hcpAt` is newer than the file) · blank · unmatched → `previewIndexes`
(KPIs, the changes with from → to, the skipped and the unmatched) → Save writes **only `hcp` and `hcpAt`** through `upsertMember`, nobody
is added or removed, every other column in the file is ignored; undo through `memberSnapshot`; `db.hcpUpdatedAt` / `db.hcpFile`.
The roster import still updates everything — it is for a club software export, not the weekly index run.

### Contacts — the CRM layer (`crm.js`, `crm-setup.sql`, `tests/test_crm.py`)
**The nonprofit pass (Nov 20; the owner: "a company that sponsors the event has a billing lady or an HR director who is the primary point of
contact… but also four golfers playing with them as part of their sponsorship level… an individual becomes a sponsor, not tied to a company…
households can be family grouped as one donor… Contacts works fine for the name… let's only work in the nonprofit section"):** on a nonprofit
(`contactsOn()` = `crmOn()` + `isNonprofit()`) one rail entry **Contacts** (section Contacts) replaces Donors & guests and Companies — `vContacts`
with a **People / Companies & households** switch (`view.cseg`), the **tag filters** (`TAGS`: donor, sponsor, guest, player, vendor, volunteer,
board, partner, media) and a search; the `members` page renders it too (`NAV_OWNS.contacts`, the page map). A record in `CLUB.companies` carries
`kind` company | household (`orgKind`, `orgLabel`; "The Walls family", Known as, family roles `HOUSEHOLD_TYPES`; `companyDrawer(null,'household')`,
the family member's last name prefilled); a person's `ctypes` are their **role** at the company (`CONTACT_TYPES`: primary contact, decision maker,
billing, HR, golfer…), `tags` are added by hand, and **relationship tags are derived** by `contactIndex()` from what people and companies did —
donor (paid at an event: `e.payments` by paddle through the guest's `personId`), guest (on a guest list), player (in a field), sponsor (on a
sponsorship as the party, primary or billing contact), vendor (named on an event expense: `x.vendorId`, the expense drawer's Vendor box), volunteer
/ board (the Users list) — `tagsOfP` / `tagsOfC`, `IX.given` (what a person paid at events and on their own sponsorships), `IX.guest`. **A
sponsorship names its sponsor and its cast**: `s.companyId` (a company or household) **or `s.personId` (an individual)** — the Sponsor box
(`companyPickHTML(…,{people:true})`) searches companies, households and people on a nonprofit —, `s.contactId` (the **Primary contact** box),
`s.billingId` (the **Billing contact** box, `s.billing`), and the players are the field seats carrying `sponsorId`: `sponsorContactSync` puts both
contacts on the company with their roles (an individual sponsor is their own contact unless one is named), `sponsorPlayersSync(t)` (the team editor's
Save, the sponsor drawer, Link them) makes a named seat on a sponsor's team a person of the company typed **Golfer**. `personSponsorships(p)` =
every row a person has a part in with `roles` (Sponsor · Primary contact · Billing · Player); `tRows` / `eRows` carry `team`, `players`, `tbd`,
`billing`. **The person record** (`vContact`, `view.contactId`, from the People list or a company's People card): company · title (a chip that opens
the company), roles, tags, lifetime given / this year / events, Sponsorships (with the part they play), Events (guest-list entries with ticket,
table, paddle and what was paid, → the event's Guests tab), Notes (`p.log`), Edit → `editMember`. A company record adds **Paid to** (`vendorLines`)
and the sponsorship rows read "Team 7: Ann, Bo, 2 TBD". Clubs and associations keep the Companies page as before (the same code without the people
view and with the company-only picker). The first pass, below, still describes the shared machinery.

### Companies — the CRM layer, first pass (`crm.js`, `crm-setup.sql`, `tests/test_crm.py`)
The owner, Nov 20, 2026: "associations, golf shops and even course management have the need for some level of CRM functionality… companies
purchase sponsorships… contacts within their company that should have different contact types — golfer, decision maker, their titles… DCO
needs the ability to see the company, its contacts, the type of sponsorship level that company has paid for." **Companies** sits on the rail
right after the Directory / Donors & guests / Members (club, nonprofit and association hubs; `crmOn()` — never an admin link; a scoped board
login reads and cannot change, `crmEdit()`). The list is club-wide like the directory: `CLUB.companies = [{id, name, industry, website, phone,
email, address1, city, state, zip, notes, log:[{id, at, by, text}], createdAt}]` (`companies()` reads without touching the document; `companiesW()`
for writers; `companyFor(name,{create})` matches by name, case-insensitive). **A person carries `company` (the id), `title` and `ctypes`**
(`CONTACT_TYPES`: Decision maker, Golfer, Billing, Marketing, Assistant, Owner, Volunteer, Sponsor contact — chips, several at once) — in
`PERSON_KEYS`, on the Directory editor (`crmPersonFields`), the directory rows ("Acme Bank · President" under the name, searchable) and the
roster import (Company / Title columns; a company named in a file is made on import, `rosterSet` / `rosterVal`). **A sponsorship carries
`companyId` and `contactId`**: the tournament sponsor drawer and the fundraising event's sponsor drawer take the company through
`companyPickHTML` / `wireCompanyPick` / `readCompanyPick` (search as you type; a new name becomes a company on Save; `s.company` / `s.name` stay
the company's name) and the contact through `contactPickHTML` (the company's people as suggestions); `sponsorContactSync` puts the contact on
the directory (matched by name, else added as a `memberType:'Contact'` person with the Sponsor contact type) so DCO's sponsor contact is a
person of that company at once. `sponsorshipsOf(c)` is every sponsor row the hub can see that carries the company's id **or matches its
name** (older rows): the hub's own tournaments, on the club tier every organization's tournaments (read-only, named by organization) and the
fundraising events — each with level, pledged, received and status (`spStatus`); the Companies page offers **Link them** (`linkSponsors`)
for rows without an id. **The record** (`vCompany`, `view.companyId`): chips (this year's level · status, industry, site, phone, place),
KPIs (lifetime, the year, contacts), People (→ `contactDrawer`: name, title, company, types, e-mail, phone; the full directory record is a
link on the club tier), Notes (`companyNoteDrawer`: dated, signed), Sponsorships (tap an own row → that tournament's / event's Sponsors tab).
Deleting a company keeps its people (without a company) and its sponsor rows (without the link). `crm-setup.sql` teaches `scoped_read` to
hand the companies to a board login.

### Surveys (`surveys.js`, `survey_src.html` → `survey.html?k=TOKEN`, `survey-setup.sql`)
Any organization's hub (and the club) has **Surveys**: `db.surveys = [{id, title, intro, status:'draft'|'open'|'closed', token,
sections:[{id, title, intro, comments (an open box at the end), questions:[{id, type:'rating'|'slider'|'choice'|'multi'|'yesno'|'text',
text, help, options, left, right, comment (a comment box under the question)}]}]}]`. Opening a survey mints `token` and writes
`surveyPub(s)` (questions only) to `survey_share`; every later edit while open republishes (`pushSurvey`). Members answer on
`survey.html` without a sign-in; `survey_submit` stores answers + the day. **100% anonymous — the owner's requirement:** no
name/e-mail/sign-in asked, nothing about the sender or device stored, times cut to the day, the hub only ever shows aggregates
and the text answers; the one-response-per-phone mark is a localStorage flag the member can clear. Results tab: averages and
0–10 distributions, the trade-off slider's lean (left / either / right), option counts, comments, CSV export (`svExportCSV`).
`memberSurveyTemplate()` = the first survey (Thursday night golf · Weekend tournaments · Membership; food-vs-payouts slider in
both golf sections; comment boxes per section and on key questions). Answer keys: `qid`, `qid:c` (comment), `sec:<id>`.
`SV_R` (responses) is device-local. `tests/test_survey.py` covers template → link → answers → results → close → delete.

**A name on any leaderboard opens the full scorecard** (the owner, Nov 7): the phone board (`data-card` → `showCardFor`), the hub's
event Leaderboard tab (`data-lbg` → `viewCard`), the game page's standings (`data-vc`), the dashboard's Leaderboard card (`data-dbcard`,
a document-level delegate in golf.js → `viewCard`), a round's cell in a tournament's Results table (`data-rcard` in rounds.js; the
results carry `groupId` / `pid` per round) and GameCast's board (`data-card` → `showCard`: the group's card in a `.ovl` overlay with the
player highlighted, Close or tap outside; not on the TV view). `tests/test_score.py` taps a GameCast row.

### GameCast (`gamecast_src.html` → `gamecast.html?e=<slug>`, `&view=tv` for the bar screen, `&follow=<player id>`)
A spectator page, **read-only**: it reads the same `golf_event` + `golf_scores` (+ realtime) the scoring page reads and never
writes — built so it cannot disturb a game in progress (the owner, Oct 2026: "don't build it where it messes with the live
scoring"). Shows **the course on an aerial map**: `COURSE_GEO` in golfcore (tee → green centerlines for all 36 holes, pulled from
OpenStreetMap's `golf=hole` ways — © OpenStreetMap contributors, ODbL — sorted into Oak / Pecan by the Oak polygon and
checked hole by hole against the card: every line is within a few yards of the Gold yardage, and runs tee → green), drawn
with **Leaflet 1.9.4** (unpkg, loaded on demand, `loadLeaflet`; the one map instance `MAP` survives every render by moving
its host div into the new card) over **Esri World Imagery** tiles (attribution shown; licence to confirm before Flagstick
sells it — Mapbox is the paid alternative). Gold hole lines with hole-number labels near the tee, green dots, every group as
a navy marker on the hole it is playing (`groupPos`: first hole in play order not scored by the whole group; finished
groups on 18's green), tap a line / label / bar number to fly to that hole, Whole course to zoom out; a slim 1–18 bar under
the map; the schematic SVG cards (`holeSVG`) remain the fallback for a course without geometry or when Leaflet fails to
load (`mapFailed`), a **hole panel** (par, hcp, yardage per tee, who is on it, everyone's score on it with a tally, a live skins
comp's state), the **Live feed** (`buildFeed`: scores replayed in `updated_at` order — birdies, eagles, aces, blow-ups, lead
changes on the chosen competition's board, skins taken/lost **only for skins comps marked live**), the **board** per live
competition, **Follow** a player (highlights, feed filtered, hole panel on their group). **Quiet competitions stay quiet**:
`liveComps()` filters `live===false` everywhere. Links: the hub's game page (Live scoring card), the Golf event page, the
quick setup's share step (`gamecastLink(ev)` in golf.js). `tests/test_score.py` opens it against the fake; smoke renders it.

### Member accounts & billing (`billing.js`, `billcore.js`, `billing-setup.sql`, `member-setup.sql`, module `billing`, `tests/test_billing.py`)
**Flagstick is the club's billing system (replacing Club Essentials); each club bills its own members, Flagstick bills the
club** (the owner, Oct 2026). The club's accounts receivable live in real tables, staff only: `acct_items` (one row per
**charge / payment / credit**: `member_id` = the directory person, `item` = the catalog item it was billed as, `source`, `gl`,
`amount` = the total with `tax` and `svc` (service charge) broken out, `ref` = the source record / idempotency key, `method` +
`reference` on payments, `posted`, `void_at`/`void_reason` — a void is never a delete), `acct_statements` (one row per member
per run: period, opening, charges, payments, closing, due, `run_id`, `sent_at`) and `member_users` (who has signed in to the
portal, autopay and the card on file). RLS = `can_staff(tenant)`; board logins, scoped logins and admin links never see any of
it (`acctOn()`). `ACCT` caches the ledger per visit (background reload after 20 s); local mode keeps the same shapes in
localStorage. `acctPost(o)` is the one way anything lands on an account.
- **Setup in `CLUB.billing`** (`acctSettings()`): `items` (the catalog: `DEFAULT_ITEMS` dues, cart, locker, trail, capital, F&B,
  unspent minimum, pro shop, guest, tee, facility, lesson, finance charge, late fee, other — each with `source`, `gl`,
  `taxable`, `svc`), `classes` (membership classes: `charges:[{itemId, amount, every month|quarter|year, month}]`,
  `minimum:{amount, every}`), `tax.rate`, `svc.rate`, `finance:{pct,min}`, `lateFee.amount`, `dueDays`, `message`, `gl`
  (AR, cash, tax payable, service charge, credits), `runs` (billing runs done), `online` (the Stripe snapshot). A person
  carries `p.billing = {class, status active|loa|suspended|resigned, since, until}` (`pBilling`; the Directory editor and
  the account page's Membership drawer).
- **Money math**: `chargeFor(itemId, base)` → `{amount, tax, svc, net}` (service charge on F&B, tax on net + service where
  taxable). **Run monthly billing** (`billingPlan(ym)` / `runBilling`): every class charge due in the month (`dueThisMonth`)
  to every billable member (`billable`: a class, not Inactive, not on leave, resigned only through `until`), prorated by days
  (`prorate`) for a mid-month join or resignation, plus **unspent F&B minimums** for periods that closed the month before
  (spend = net F&B charges; the minimum itself prorated by the member's share of the period); idempotent by `ref`
  (`run:<ym>:<charge id>:<member>`, `min:<period>:<member>`). **Aging** (`agingOf`): payments and credits settle the oldest
  charges first (FIFO), the rest bucketed current / 31–60 / 61–90 / 90+. **Run statements** first posts `lateCharges()` —
  a finance charge (`finance.pct` on what is still owed from the previous statement after its due date) and the late fee,
  dated the period end, refs `fc:`/`lf:<statement id>` — then one statement per member with a balance or activity
  (`buildStatement`), one PDF with a page per member (`statementsPDF` → `statementPage` in **billcore.js**, shared with
  the portal), optionally e-mails each (`mailStatements` → Edge Function **`mail`**, Resend; `sent_at`) and charges autopay
  cards (`autopayRun`). **GL export** (`glJournal` / `glExportCSV`): a month's journal — AR debit and item revenue / service
  charge / sales tax credits per charge, cash against AR per payment, credits as adjustments — with a summary by account.
- **The account page's ledger** (`vAccount`): every charge has **Receipt** (`chargeReceipt` → `receiptPDF`: the register's own ticket
  when the charge came from one, `ticketOfCharge` by the `pos:` ref — a split portion gets its own slip —, else a slip built from the
  charge itself) and a live charge has **Adjust** (`adjustDrawer`: "it should have been" + a reason → the difference posted as a credit
  or a further charge, ref `adj:<charge id>`, descr "Adjustment · <original> · <reason>"; the original row is never edited) besides Void.
- **A Payments card on both billing pages** (the owner, Nov 24: "a payments section that lists all payments… rather than… just statements"):
  the hub's account page (`#acPays`, after Statements: every payment newest first — method, reference, online / autopay chips, who paid on a
  family account, void state; received / in all / this year in the header; Record payment, Refund on a Deluxe payment, Void) and the
  member portal (between Statements and Activity: the last 36 with the same totals). The running ledger still shows them in order.
  **The account page is tabbed under the KPIs** (the owner, Nov 24: "rather than scrolling to the end of the page these should be on the
  top in tabs"): Account · Payments · Statements · Family (`view.aseg`, `data-aseg`; counts on the chips), every pane rendered and the
  others `hidden`, so ids and handlers stay the same and a test may read any pane without switching.
- **Pages**: Member accounts (`vAccounts`: outstanding, past due by bucket, charged / received this month; Owing · Past due ·
  In credit · With activity · Everyone; search; Post charge (item picker with the tax / service preview), Record payment,
  Run monthly billing, Run statements, Export balances (with aging columns), GL export, Billing setup), the account
  (`vAccount`: aging on the balance, Membership, running ledger with tax / service detail, void with a reason, statements,
  e-mail the latest), **Billing setup** (`vBillSetup`: Online payments & the member portal card, classes, items, Rates &
  accounts, Statement rules).
- **Family accounts** (`family-setup.sql`, core.js, `tests/test_family.py`; the owner, Nov 24, 2026: "main account holders and sub-account
  holders. For instance, I'm the main account holder… my children are Peyton, Camden and Beckham… my wife is Kelsey"): a person with
  `p.account = {of:<the holder's id>, rel: spouse|partner|child|parent|other, pay:bool}` is a **sub-account holder** (`ACCT_RELS`,
  `acctHolderId(p|id)` = the holder's id, `isSubAccount`, `familyOf(holderId)`, `subCanPay`, `familyLabel` "Spouse of Zach Walls"; a holder's
  own `account` is ignored, so holders never nest). A sub-account has **no billing class** (`billable()` is false; the holder's class is the
  family's) and its own member number (the editor keeps whatever is typed; the seed uses 1500-1, 1500-2…). **Every charge a family member
  makes lands on the holder's account, named**: `acctPost` maps `member_id` → the holder, keeps the family member in **`by_member`** and
  puts their name in front of the description ("Beckham Walls · Grill · Club sandwich"); the database trigger **`acct_items_family`** does the
  same for every other path (a station's `pos_close` / `pos_pay`, a booking fee, the payments function), so a charge can never land on a
  sub-account. Member accounts lists holders only ("family of 3" on the line; a search finds a family member's name); a sub-account's account
  page is the holder's (`vAccount` redirects) with a **Family** card (members, relationship, number, portal rights, Add a family member →
  `addFamilyMember` presets the editor through `FAM_PRESET`). The Directory editor's Billing block starts with **Account**: own account
  (class, status, dates) or *Family member on someone else's account* (`membershipFields` / `wireMembershipFields` / `readMembership`: an
  account-holder search over non-sub Active people, the relationship, "Can pay and manage the account in the portal"); the directory row and
  the register pickers read "Child of Zach Walls" (the hub's `psM` picker; `pos_members` returns `family` and the holder's suspension).
  **The portal**: `member_me` / `member_me_as` resolve a sub-account to the holder's document through `member_family(club, m)` and add
  `sub` {id, first, last, rel}, `holderName`, `family` (names) and **`canPay`**; the page shows the holder's name, a banner "Zach Walls's
  account — you are signed in as Kelsey Walls (spouse) · on this account: …", and hides Pay / Payment methods / autopay when `canPay` is
  false ("Payments on this account are made by Zach Walls"); the payments function refuses `pay` / wallet / autopay for such a member
  ("managed by the account holder"); the wallet and autopay are the holder's. The fake emulates the trigger (`_fam`), `member_family` and
  the gate. The Shady Valley seed has 54 households (the Walls family — Zach the holder, Kelsey the spouse who may pay, Peyton, Camden and
  Beckham —, the Smails and the Havercamps, generated spouses and children, the generated juniors re-homed as children) and 975 family
  charges on holders' accounts; the tour's Membership chapter stops on the Walls account.
- **Charge privileges per member and a gender on every person** (the owner, Nov 24: "a gender selector of each member… turn on and off charge
  privileges on a per member basis"): `p.account.charge === false` (the editor's Billing block and the Membership drawer: **Charge privileges**
  checkbox, on by default; on an own account `account` carries only that switch — `readMembership`) takes the registers, the tee sheet, lessons
  and guest fees off the account for that person, and on a holder for the whole family (`chargeOff`, `canCharge(p|id)` in core.js); dues, a
  charge posted by the office and payments are never gated. The hub register refuses (`closeTicket`, the picker reads "no charging"), a
  booking fee refuses (`bkSave`), the account page shows a *No charge privileges* chip and the Family card marks the member; `pos_members`
  returns `nocharge` (the station greys the name) and the trigger `acct_items_family` raises on a charge with source fnb / proshop / tee /
  facility / lesson / guest from any path (a station, `member_book`, the payments function). `p.gender` M | F | X | '' (`GENDERS`; the editor's
  Gender select; `normalize` folds the seed's old `sex` in) — `personSet(p)` gives a player from the directory the W tee set when F. The fake
  mirrors `nocharge` and the refusals; `tests/test_family.py` checks 6 and 7. The Shady Valley seed gives Beckham Walls no charge privileges.
- **Spending allowances on a family account** (`allowance-setup.sql`, core.js from `ALLOW_SOURCES` down, `tests/test_allowance.py`; the owner, Dec 7, 2026:
  "the allowance can cover anything billable. Allow the parent to select what that allowance can be used for… check boxes… a checkbox on every sub-account on
  whether they have charge privileges or not. If it has charge privileges with no allowance set… they can freely spend. If it has charge privileges with an
  allowance, the allowance sets how much charging privileges they have"; a charge past it: "I would refuse the transaction"): a sub-account carries
  `p.account.allowance = {amount, per:'day'|'week'|'month', sources:[fnb|proshop|tee|facility|lesson|guest]}` (`[]` = anything billable; `ALLOW_SOURCES`,
  `allowanceOf(x)` = null unless a sub-account with an amount > 0). **A charge of a source not ticked is refused, a charge past what is left is refused — never
  trimmed**; dues, an office charge (`manual`) and payments are never gated; the charge-privileges checkbox (`account.charge === false`) sits above it and wins.
  The period is the club's day / the week from Monday / the calendar month (`allowPeriodStart`; the club's time zone `booking.tz` in SQL); spend = every
  non-void charge with `by_member` = the sub, of a gated source, posted since the period start (`allowanceSpent`, `allowanceState(x)` → `{amount, per, sources,
  spent, left, from}`, `allowanceCheck(x, source, amount)` → `{ok}` or `{why}` "Over Beckham Walls’s allowance — $20.00 of $50.00 left this week" /
  "…’s allowance doesn’t cover pro shops"; `allowanceText(st)`). **Enforced on every path**: the hub's `acctPost` (gated kinds only), the register's picker and
  who-line read "allowance $20.00 left" (`#psML`, pos.js), a booking fee in `bkSave`, and in SQL the trigger `acct_items_family` (a station's `pos_close` /
  `pos_pay`, `member_book`, the payments function) with `allowance_left(p_tenant, club, mid)`; `pos_members` returns `allow` so the station's search says what
  is left. **Set by the office or the parent**: the Directory editor's Billing block (`allowanceFields` in billing.js — amount, per, the source boxes; blank
  removes it) and the Family card on the account page ("allowance $50.00 a week · Food & beverage · $3.48 left this week" / "no allowance — charges freely");
  in the portal the holder — and a spouse with `account.pay` — gets a **Family** card (`familyCard` / `wireFamily` in member_src.html: every family member with
  their allowance and what is left, Edit → amount / per / the sources / charge privileges → RPC `member_allowance_set(p_tenant, p_member, p_allowance,
  p_charge)`, security definer: the caller must be the holder or a paying member of that family, never themselves; it writes the club document and bumps
  `_rev`), a sub-account sees "Your allowance … $0.00 left today" (`member_me` → `allowance`, `familyAcct`). `member_family` is now `(p_tenant, club, m)`.
  The fake mirrors the trigger, `pos_members`, `member_me` and the RPC (`_allow_state` / `_allow_err` in `_harness.py`).
  **Every member and family member carries a birthday** (the owner, Nov 24): `p.dob` (YYYY-MM-DD) — the editor's **Date of birth** beside
  Gender (a hint when it is missing), the Directory's **No birthday** filter on the club tier (active people without one), the Family card
  reads "born Nov 30, 2018 (7)" or flags *no birthday on file* (`ageOf(dob, on?)` in core.js). The seeds give everyone one (adults by class,
  spouses near the holder, children 5–17; the Walls family's are fixed).
- **The member portal is tabbed — Home · Book · Account · Wallet** (the owner, Nov 24: "one massive scroll… optimized for web and mobile with
  some kind of tab structure… if they want to book a tee time or pickleball court it just needs to be smarter and cleaner"): `UI.tab` /
  `setTab` in member_src.html (remembered in localStorage `fs_portal_tab`); **on a desktop (≥ 900px) the portal is laid out like the hub** —
  the owner, Nov 24: "still a half hearted attempt at desktop optimized" — a navy rail on the left (`.rail`: the club's logo and name, the
  member and number, the four pages, Sign out; the `.top` header hides), a page heading row (`.ph`) and **two-column panes** (`.cols`: Home =
  balance with three KPI tiles + Recent activity | Up next, What's on, Autopay; Book = the choices card, sticky, | the times card
  (`bookTimes`); Wallet = methods | autopay); on a phone (≤ 640px) the top bar stays and the tabs are a fixed bottom bar with icons. Every
  pane is rendered and the others `hidden`, so the existing ids and selectors still work. **Home**: the
  balance and Pay, *Up next* (the member's upcoming bookings, Cancel), What's on, the autopay state. **Book** (`bookCard`, `BKV`): one choice
  at a time — What (the facilities), Day, *Course / Court / With* (**Any** or one unit, `BKV.unit`), When (Morning · Midday · Afternoon with the
  open count each, `PARTS` / `BKV.part`, only when the sheet spans more than five hours; today drops the times already gone), Players (a
  stepper for a tee time, `BKV.party`) — then only the times that fit as **pills** (`.pills .sl`, `data-bs="time|unit"`; with Any a pill
  carries the unit with the most room and names it; full and closed times stay small and dashed, yours navy), the open count on top, then
  My bookings. **Account**: a segmented Activity · Payments · Statements (`UI.acct`, `data-asub`). **Wallet** (only when the member may pay
  online): Payment methods and Autopay. The Book and Wallet tabs only appear when there is something to book / a way to pay.
- **Dues collection → the account**: *Put on account* posts the association's charge once (`acctPostDues`), *Collected* the
  matching payment once (`acctCollectDues`); the association is credited in its own books as before.
- **The member portal** (`member_src.html` → `member.html`, markers `/*PDFFONTS*/` `/*BILLCORE*/` `/*AUTOUPDATE*/`): a member
  signs in with a one-time e-mail link (Supabase Auth OTP, no password; the e-mail must be on the club directory);
  `member_me(tenant)` (security definer) returns only that member's account — balance, activity, statements (PDF built in
  the browser with `statementPage`), autopay state, and `online` (whether the club takes payments). **Online payments** go
  to the **club's own Stripe account** (Stripe Connect, Standard): Billing setup → *Connect with Stripe* (`stripeConnect`
  → Edge Function **`stripe`** `connect` → onboarding link; `status` refreshes `tenants.stripe_status` and the hub's
  `b.online`); the portal's Pay / Other amount / Set up autopay call `pay` / `setup` (Stripe Checkout, card or US bank
  account; `pay` with "save this card" sets `setup_future_usage`), `member_autopay_off` turns it off; the **`stripe-webhook`**
  function (no JWT, signature-checked, listens to connected-account events) posts each `payment_intent.succeeded` as a
  payment once (`ref` = `stripe:<pi>`), saves the card for autopay, posts refunds; `autopay_run` (staff, from Run
  statements) charges each autopay member's balance due off-session. Flagstick takes no application fee. Secrets:
  `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `MAIL_FROM` (docs/tenancy.md §6). Without the keys the
  functions answer "not configured" and the hub / portal say so; the fake (`_harness.py`) emulates `member_me`,
  `member_autopay_off`, a `mail` that records what it sent and a `stripe` that is never configured.

### Online payments — Deluxe (`pay.js`, `payments-setup.sql`, `supabase/functions/payments`, `supabase/functions/payments-webhook`, `tests/test_payments.py`)
The owner, Nov 20, 2026, with the Deluxe solution guide for Flagstick: "start building the entire payment integration… use it in our demo
client, Bushwood, and then as a template for other clients." Deluxe Payments Platform on the club's OWN merchant account (Trinity Merchant Group
onboards it; Deluxe e-mails the credentials); the Stripe Connect path is retired (functions still deployed, nothing calls them). **Card data
never touches Flagstick**: Deluxe's **Hosted Payment Form** (`https://hostedform2.deluxe.com/V2/deluxe.js`, `HostedForm.init({containerId,
xtoken, xrtype:'Generate Token', xpm, xAmount, xcheckSurcharge, xbtntext}, {onSuccess, onFailure, onInvalid}).then(i=>i.renderHpf())`) turns the
card or bank account into a **token** in the browser; the Edge Function **`payments`** charges the token (or a card kept in Deluxe's vault) and
posts the payment once (ref `deluxe:<payment id>`). **Per club** (`payment_accounts`, service role only; `payConfigureDrawer` in Billing setup →
*Set up Deluxe*: env sandbox | production, Client ID, Client Secret, Partner Token, HPF token, webhook secret; *Save & check* = `configure` →
an OAuth client-credentials token at `/secservices/oauth2/v2/token` + the gateway health call; the webhook URL shown is
`…/functions/v1/payments-webhook?tenant=<slug>`). `acctSettings().online = {provider:'deluxe', ok, connected, env, at, message}`
(`payState`; `charges_enabled` kept as an alias), `payOn()`, `payFn(body)`. **Actions**: `configure` / `status` / `transactions` (staff), `hpf`
(what the form needs), `pay {token, amount, save}` / `setup {token}` (the member, by the directory e-mail; `save` keeps the card → `member_users
.pay_customer / pay_method / pm_label`, autopay on), `sale {token, amount, ref, descr, member_id?}` (staff, or a **station by its key**),
`refund {payment_id, amount, reason}` (the reversal posts on the account, "Online payment refunded · reason"), `charge_vault {member_id, amount}`,
`autopay_run`. Every processor call is logged in **`payments`** (kind sale | refund | vault, the processor's id, status, label "Visa ·4242",
`ref` = acct | autopay | pos:<ticket> | fund:<event>:<paddle>, `acct_item`). **`cardSheet({amount, descr, ref, member_id})`** (pay.js; the same
in `pos_src.html`) is the one modal with the hosted form → the token → `sale`; used by the hub register's Card (`t.card`), a station's Card
(`B.pay` from `pay_online`, the label on the payment), and the fund checkout's *Charge a card now* (`e.payments[].pid`). The portal
(`member_src.html`): `pay_online` after `member_me` sets `ME.online`; the pay sheet asks the amount and *save this card*, then shows the form;
*Set up autopay* shows it with no amount. **The webhook** verifies `x-dpp-signature` (HMAC-SHA256 hex of the raw body with the club's secret),
marks the sale's status, logs sales made outside Flagstick (`ref 'external'`), posts a refund made from the Deluxe portal, and **voids the
account payment when the bank returns an ACH** (autopay off for that member); a *Merchant Loaded* payload is kept on the account row. **Verified against the
sandbox the same night with Bushwood's credentials** (the shapes are in the function's header comment): `amount` is an object, a token rides as
`paymentMethod.token {token, expiry 'MM/YY'}`, a vaulted card as `paymentMethod.vault {paymentMethodId, customerId (a number)}`,
**`paymentType` is 'Sale' for a card sale** ('Credit' / 'Debit' are the ACH directions — the first probes sent 'Credit' and
Deluxe answered "Merchant not enabled for Credit", which read as a merchant problem until the owner's virtual-terminal sale showed
`paymentType: SALE` in `/payments/search`; a card, a form token and a vaulted card all approved with 'Sale' that night), `customData` is an
array of {name, value}; a sale answers `responseCode` 0 = approved (10 = error, with `responseMessage` as a list), `paymentId`, `authResponse`
(the approval code), `amountApproved`; `isSavePaymentMethod` on a sale returns no vault ids, so the wallet is filled through `/paymentmethods`; a refund the same day is refused ("not settled") so the function
voids the whole payment through `/payments/cancel` instead and logs it as kind `void`; the hosted form renders with the **Partner Token** as
`xtoken` (the function falls back to it when no HPF token is saved) and answers `{type:'Token', status:'success', data:{token, expDate,
cardType, maskedPan, nameOnCard}}` — the browsers send that object on whole (`hpfToken`), the function reads it with `tokenOf`. Still
unseen: an ACH sale (sent as 'Debit' with the form's aba / dda token) and the webhook's real payloads. The fake (`_payments` in `_harness.py`) answers as the sandbox would (a token ending 0005
or `tok_decline` is declined) and `HPF_STUB` stands in for the hosted form (`.hpf-stub`, `#hpfGo`). docs/tenancy.md §8 has the per-client steps.
**Card present — Deluxe cloud terminals (Dec 4, 2026; the owner: "I have a device online. I would like to fire a cc transaction to it"):** the
EMV calls live under **`/dpp/v1/emv`** (found by probing the sandbox — the solution guide names the endpoints, not their paths; Deluxe's docs render
client-side and the developer portal refuses automated fetches): `GET /devices` → the merchant's terminals (`deviceId` a number, `deviceDisplayName`
"Move5000-Val-002", `cloudStatus` Online | Offline, `terminalStatus`, the access keys — never returned to the hub), `POST /payment {amount:{amount,
currency}, callbackUrl (≤ 100 characters!), deviceId (a STRING), transactionType SALE | AUTHORIZE}` → `{paymentId, requestId, responseMessage
"…being processed…"}` and the terminal prompts for the card; the result is POSTed to callbackUrl as `{body: "<a JSON string>", headers, statusCode}`
whose string is `{iConnRESTResponse:{transactionId, posAccessKey, terminalAccessKey}, response:[{status:'timeout_on_user_input' | …}]}` (the one
shape seen so far: nobody tapped within the terminal's window, about a minute); `POST /refund {amount, callbackUrl, deviceId}` the same way (a probe
fired a real $1.00 refund prompt). `payments` function: `devices`, `terminal_sale {device_id, amount, ref, descr, member_id}` (a `payments` row
`status 'pending'`, `label 'Terminal'`, `response.cb` = a 16-hex key, callbackUrl `…/payments-device?k=<cb>`), `terminal_status {id}`,
`terminal_cancel {id}` (the row only — the terminal is not told). **`payments-device`** (no JWT; finds the row by `response->>cb`, index
`payments_cb`) keeps the raw payload on the row (`response.callback`) and derives the status: responseCode 0 / an approving word → approved;
timeout → `timeout`; cancel → `cancelled`; else declined; a card brand / masked PAN becomes the label when the payload carries one (an approved
callback has not been seen yet — read `response.callback` of the first real one and tighten `pick`). The hub (`pay.js`): `payDevices()` (cached a
minute), **`terminalSheet(o)`** = pick the terminal (online first, remembered in localStorage `fs_terminal`) → Send to the terminal → polls every 2 s
for 2½ minutes → the same answer as `cardSheet`; `cardSheet` offers **On the terminal instead** when the merchant has devices (the hub register,
the fund checkout), Billing setup's Online payments card lists the terminals with **Test sale $1.00**; the station page (`pos_src.html`) has the
same sheet on its Card button. Bushwood's sandbox merchant has two: Desk2600-Val-001 (offline) and Move5000-Val-002 (online, id 282).

**The member portal, second pass (`portal-wallet-setup.sql`; the owner, Nov 20: "every member should have a login… add payment information,
settle open balances… see each month's statement and their full balance owed… set up autopay… I should also be able to masquerade as any
member"):** the **wallet** is `member_payment_methods` (one row per card or bank account in Deluxe's vault: `method_id`, `customer_id`, `kind`,
`label`, `nickname`, `exp`, `is_default`, `removed_at`; staff read it, the function writes it) — the portal's *Payment methods* card (Add →
the hosted form → `wallet_add {token, nickname, make_default}`; Make default → `wallet_default`; Remove → `wallet_remove`, which PATCHes the
vault method inactive); the pay sheet offers the wallet as chips (default on) and pays with `pay {amount, method_id}` in one tap, or *New card
or bank account* → the form → `pay {token, save, make_default}`; **autopay runs on the wallet's default** (`autopay_on` / `autopay_off`;
`syncAutopay` keeps `member_users.autopay / pay_method / pm_label` = the default, so `autopay_run`, the hub's chips and *Charge card on file*
read one place); `setup` = wallet_add + autopay_on. **Statements** show each month's closing balance with a status (Nothing due · Paid ·
Open · Past due — `paidAfter(s)`: payments and credits posted after the period end against the closing) and a *Pay* button for the open
amount. `member_portal_doc(tenant, member, club)` builds the document for `member_me()` (now with `wallet`, `autopay_method`, `dueDays`,
`online` from `pay_online()`) and for **`member_me_as(tenant, member)`** — staff only — behind **View portal as member** on the account page
(`member.html?as=<id>`, the hub's session carries over on the same origin): `ME.staffView` puts a *Staff view* banner up and turns Sign out into Close; **every control stays live** (the owner: "I don't want the staff view
to gate saving payment information or making a payment") — the portal sends `as` with each call and the function resolves the member through
`member_me_as` when the caller is staff, so the payment, card or autopay change lands on that member. **Every member gets a login**: Member accounts → *Invite N to the portal*
(`invitePortal`: every active member with an e-mail who has never signed in gets the portal link through `sendMail`; signing in is the
one-time e-mail link, no password); the account page's chip reads *Portal · signed in / never signed in / No e-mail — no portal* and lists
the wallet. The fake emulates the wallet actions and `member_me_as`; `tests/test_payments.py` covers the wallet, the staff view and the invitations.

### Point of sale (`pos.js`, `pos-setup.sql`, module `pos`) and Bookings (`bookings.js`, `booking-setup.sql`, module `club`)
- **POS** (`posOn()`, staff only): `CLUB.pos = {outlets:[{id,name,kind fnb|proshop,item (the billing item it charges as)}],
  products:[{id,outlet,cat,name,price (before tax),sku,taxable|null,svc|null (null = as the outlet's item),track,stock,active}]}`
  (`posSettings()`, defaults Grill + Pro shop); tickets are rows in `pos_tickets` (`POS.tickets`, local mode in localStorage).
  The register (`vPos`): outlet seg, product grid by category with search and **Open item**, the ticket (member picker or a
  walk-in, qty ±, tip for F&B), `ticketTotals` (service charge on lines marked for it, tax on taxable lines + their service
  charge, tip on top), **Charge to account** (`closeTicket('account')` → one `acctPost` charge with `tax`/`svc`, `ref pos:<id>`,
  `descr` "Grill · 2× Club sandwich"; refused for a suspended member or when billing is off), Cash / Card (recorded, no
  account), Hold / On hold; stock moves on close. Tickets (`vPosTickets`: a day's tickets, KPIs, void with a reason →
  `voidTicket` voids the account charge and restores stock, CSV); Setup (`vPosSetup`: outlets, products, CSV import
  `importProducts`). F&B minimums read the net F&B charges these post.
- **Bookings** (`bookOn()`, staff on the hub; members in the portal): `CLUB.booking.facilities = [{id,name,kind
  tee|court|pool|lesson|room, units, unitNames, open, close, slot (min), cap (per slot; players per tee time), lead (days
  members may book ahead), members (bookable in the portal), onePerDay, fee:{item,amount,per booking|player}|null}]`
  (`bookSettings()`, defaults: Tee sheet Oak/Pecan every 10 min ×4, Tennis ×4 courts, Pickleball ×4, Pool, Lessons
  office-only); rows in `bookings` (`BK.rows`). The sheet (`vBookings`): facility seg, day nav, a time × unit grid
  (`.sheet`: names, player count, checked-in green, portal bookings with a gold edge), tap a slot → `bookingDrawer`
  (booked by, players / guests up to cap, note; Check in, Cancel booking; a facility fee → `acctPost` ref `bk:<id>`,
  voided on cancel), **Print the sheet** (`sheetPDF`, branded, a page set per day), Facilities (`vBookSetup` /
  `facilityDrawer`). Members: `member_me` returns `facilities` (members:true) and upcoming `bookings`; the portal's Book
  card (`bookCard` / `loadSlots` / `bookSheet` in member_src.html) shows the next `lead` days, taken / open / yours per slot,
  books through `member_book(tenant, facility, date, time, unit, players, note)` — the database enforces the rules
  (hours, slot grid, lead days, capacity, one a day, office-only, suspended members, the fee posted to acct_items) — and
  cancels through `member_cancel` (voids the fee). `member_slots` gives a day's taken slots without names.

### Public booking with a card payment (`src/book_src.html` → `book.html?c=<slug>`, `public-booking-setup.sql`, `tests/test_public.py`)
The owner, Dec 6, 2026 (Shady Valley: "their new racket sports facility be available to non-members… a credit card page to pay for their booking";
prepaid, "refundable inside 24 hours or outside 24 hours… the cancellation window the club should definitely be able to set"; "No account for the
public… just a confirmation email with a management link"; "semi-private courses will need this functionality for their golf course as well";
"certain days or time frame windows that courts are available to the public"). Module `club`, only when Deluxe is connected (`payOn()`). **Per
facility** (Facilities → Edit → *Open to the public*): `f.pub = {on, price:{amount, per booking|player}, lead (days ahead, 7), cancelHours (24),
lateRefund (% after the cut-off, 0), windows:[{days:[0..6] ([] = every day), from, to}] ([] = every open hour)}`; the Facilities page's **Public
booking** card shows who is open, the page link (`pubLink()`), *Page settings* (`pubSettingsDrawer`: the welcome text `booking.pubIntro`, the club's
time zone `booking.tz` — cut-offs and "today" are worked out in it; set from the staff browser on first save). **The page**: `public_booking_doc`
(the club, the public facilities, never a name) → facility · day strip (the lead days inside a window) · time pills from `public_slots` (counts
only; a court with room is picked, the unit chips choose another) · how many · name / e-mail / mobile / note · **Continue to payment** → Deluxe's
hosted form in the page (`public_hpf`) → `public_book` in the `payments` function (no sign-in: `public_*` actions skip the JWT): `public_hold`
in SQL checks every rule and inserts a **`pending` row that holds the slot for 10 minutes** (`booking_live()`: booked, checked in, or a hold under
10 minutes — `member_slots` / `member_book` / `public_slots` all count it; stale holds are deleted on the next hold), the sale (ref `pub:<booking>`,
no member, no account), the row booked with `paid` / `payment_id` / `pay_log` / `manage_hash` (sha256 of a token), a confirmation e-mail through
the `mail` function called **as the service role** (`internal` in mail) with the manage link `book.html?c=<slug>&m=<token>`; a declined card
deletes the hold. **The manage link** (`public_manage`): the booking and `public_refund_due` — the whole payment at or before the cut-off, the late
share after it, nothing once it has started — **Cancel** → `public_cancel` (`refundDPP`, the refund helper the account page's refund shares;
the row cancelled with `refunded`; an e-mail). **The hub**: `.bb.pub` rows read "Public · paid $20.00" (a hold `.bb.hold` "paying…"), the drawer
names the guest and the payment with **Refund…**, *Cancel booking* offers the refund (`pubRefund` → the `refund` action, which also marks the
booking). The fake emulates the three RPCs and the three actions; `tests/test_public.py` runs staff set-up → the page → a second visitor → refusals
→ a declined card → the sheet → the manage link outside and inside the cut-off → a hub cancel with refund. Not built: a Reports line for public
money (it is in the payments log), e-mail reminders, member-priority holds.

### Settings — white label and module setup (`settings.js`, `mail-setup.sql`)
Every hub has **Settings** (last entry on the rail; not in key mode). **Branding:** `db.brand = {logo (PNG data URL ≤ 600 px,
from `logoFromFile`), w, h, at}` on the club or the organization; `brandOf()` / `brandLogo()` = the organization's own logo,
else the club's, else nothing — and `crestPNG()` (calcutta.js) / `crestSrc()` (golf.js) prefer it, so every PDF band
(`drawCrest(doc, src, x, y, h)` in billcore fits any logo shape and returns the width; the band text starts after it),
the printed scorecards, the draw / call-out overlays, the game sheet, receipts, e-mails and the member portal header
(`member_me` → `brand`) carry the club's or the association's own mark; the app chrome stays Flagstick. **Outgoing
e-mail** (the owner, Oct 2026: the MGA's domain is wcccmga.org, the club's walnutcreekcountryclub.com): one row per
organization in `mail_settings` (RLS `can_org`): `provider` resend | m365, `from_name`, `from_email`, `reply_to`,
`mailbox`, `m365_tenant`, `m365_client`, `m365_secret` (write-only in the hub — `mailDrawer` never shows it). `sendMail(msg)`
is the one way out (adds `tenant` + `org`); the Edge Function `mail` resolves the organization's row (falling back to the
club's, then Flagstick's `MAIL_FROM`), sends through Resend with that from / reply-to, or through **Microsoft 365**
(client-credentials token from login.microsoftonline.com → Graph `users/{mailbox}/sendMail` with attachments; the Azure
app needs the application permission Mail.Send with admin consent). `mailHTML({title, paragraphs, cta, footer})` is the
branded HTML body (logo + organization name, no Flagstick mark); statements and receipts use it. **Module setup** (club
only): restaurants and the golf shop are POS outlets (`outletDrawer(null,'fnb'|'proshop')`), plus links to Billing setup,
Facilities, the Game library, Organizations and Logins. **Receipts** (`receiptPDF(t)`, pos.js): a narrow branded slip —
logo, outlet, lines, service / tax / tip, total, how it was paid — from the tickets page, the register's "Last ticket" bar,
and by e-mail to the member (`emailReceipt`).

### Restaurants on the floor — stations, kitchen screens, servers (`pos-stations-setup.sql`, `pos_src.html` → `pos.html`, `expo_src.html` → `expo.html`, `poscore.js`)
The owner, Oct 2026: a club has several restaurants (Creekside Grill, Nines Bistro, the men's locker room…), each with
more than one register; bartenders never see the hub; a salad fires to one expo station and a steak to another; drinks
rung at the bar fire nowhere; servers sign in with a PIN and see their own tables; a manager PIN leaves the station. Set up
in **Settings → Food & beverage** (and **Golf shop** for the shop's registers): per outlet (`CLUB.pos.outlets[]`, `outletSetup`)
**prep stations** `expos:[{id,name}]`, **tables** (`parseTables`: "1-12, Patio 1-6, Bar"), **menus** `[{id,name,active}]`; each
product carries `route` (the expo id it fires to, null = nowhere) and `menus` ([] = every menu); **staff** `CLUB.pos.staff =
[{id,name,role server|bartender|manager, outlets ([] = all), pin (sha256 of `<tenant>:<pin>`, `pinHash`), active}]`. A
**station** is a row in `pos_stations` (`kind` register | expo, `expo` = the prep station an expo screen follows, `key_hash`
of a token — `newStation` / `stationLinkModal`, QR included; the token itself is kept in `pos_stations.token` (staff-only
table, `pos-reopen-setup.sql`) so the card's **Link** button (`stationLink`) shows it again — a station from before that
gets a fresh token from Link; `revokeStation`); the device opens
`pos.html?s=TOKEN` / `expo.html?k=TOKEN` once and keeps the token in localStorage (`fs_station` / `fs_expo`). Everything a
station does goes through security-definer functions keyed by the token: `pos_boot` (outlet, products, staff names, rates,
the brand, whether billing is on), `pos_pin` (→ {id,name,role} or null), `pos_members` (name, number, suspended — never
e-mail or balance), `pos_checks` / `pos_check_put` (open checks = `pos_tickets` rows with `status open`, `table_no`, `server`,
`server_id`, `guests`, `station`; every station of the outlet sees them), `pos_fire` (one `pos_fires` row per expo for the
unfired routed lines, lines marked `fired`), `pos_close` (paid account | cash | card; account → the acct_items charge with
tax / svc, suspended members refused), `pos_void`, **`pos_reopen`** (`pos-reopen-setup.sql`: a closed or voided check back to open — its payments cleared, the
account charges it posted voided "Check reopened at the station", lines kept), `pos_expo` / `pos_bump` (the kitchen screen; `pos_fires` has an anon
select policy and is in the realtime publication so screens update at once). **The station page**: lock screen with a PIN
pad (wrong PIN shakes; 6 digits auto-submit; 4-minute idle lock; "Leave this station" needs a manager PIN and forgets the
token), the floor (My checks / All open, the table grid — yours green, others gold — and tabs by name; a check on a table that is
not on the outlet's list shows as a tab "Table X", so the count and the tiles always agree; a manager's **Closed today**
(`closedSheet`, `pos_shift` for any day through a date box) lists the closed checks with **Reopen**), the check (lines
with sent ✓, qty ± / note / remove on a selected line, menus and categories, products with their expo, Open item, **Send**,
Receipt, **Pay**: tip presets, member search → charge to the account, Cash / Card, a manager may void; the menu has a **search box** (`Q`, `renderGrid` redraws only the grid — name, category and modifier words; Enter rings the first hit; Clear) and the product grid **scrolls inside its own box** (`.menu .pg`, the check card sticky beside it on a tablet, 60vh on a phone) so a long menu never scrolls the check away), the receipt slip
(brand logo). `checkTotals(lines, tip, rates)` in poscore is the one money function (the hub's `ticketTotals` wraps it).
The hub's Tickets page shows station checks (table, server) alongside its own, and every closed or voided ticket has **Reopen**
(`reopenTicket`: voids the account charges by id / `pos:<id>` ref, restores tracked stock, clears the payments) — the owner, Oct
2026: closed tabs for the day from the station, older ones from the hub. The fake emulates every `pos_*` function;
`tests/test_billing.py` runs setup → station → kitchen → account → hub → revoke end to end.
- **The item libraries** (`src/poslib.js`, the owner, Oct 2026: "an F&B item library with modifiers and a pro shop library"): `FNB_LIBRARY`
  (14 categories, ~170 items: starters, salads, sandwiches & burgers, entrées, sides, kids, desserts, breakfast, the turn, beer,
  wine, cocktails, spirits, non-alcoholic — each `[name, price, modsDSL?]` under a category that carries `route` kitchen |
  grill | bar and `course`), `SHOP_LIBRARY` (9 categories, ~100 items: balls, gloves and apparel with sizes, shoes, accessories,
  bags, green fees & carts and lessons as non-taxable, club repair with grip / shaft choices) and `RACKET_LIBRARY` (balls and
  rackets, stringing with string and tension, rentals and court fees, lessons, apparel). `posLibraryFor(o)` picks by outlet
  kind and department; **Add from the library** (Menus & products, and the Library button on each outlet in Settings) opens
  `posLibraryDrawer(outletId)`: categories with their items (expand, untick), items already in the outlet disabled, for a
  restaurant the route → prep-station mapping (`libRouteGuess` by station name, or "Create Kitchen, Grill and Bar" when it has
  none; bar items fire nowhere). Everything lands as an ordinary product (category, price, `parseMods`, course, route).
- **The next layer** (`pos-split-setup.sql`, Oct 2026): **modifiers** — a product's `mods:[{name,required,multi,options:[{name,price}]}]`
  typed as one group per line (`parseMods` / `modsText` in poscore: "Temperature*: Rare, Medium, Well", "Add-ons+: Bacon +2");
  tapping such a product opens the sheet (station `modsSheet`, hub `modsDrawer`); a line carries `mods:[{name,price}]` and
  `lineUnit` / `lineTotal` add the deltas, the kitchen sees them. **Courses** — `product.course` 0 with the order | 1 starters |
  2 mains | 3 dessert (`COURSES`), a line's course cycles from its actions; **Send** fires course 0 + the lowest unfired course
  and reads "Fire mains" afterwards (`pos_fire(key, ticket, course)`; held lines say so; More → Fire everything now); a
  fire row of course ≥ 2 carries `note` "Course n" and the expo shows it. **Seats** — `line.seat` from the seat chips on the
  check. **Split payments** — `pos_pay(key, ticket, {method, amount (incl. tip), tip, member_id, label, totals, lines})`
  appends to `pos_tickets.payments` and closes the check once the payments cover subtotal + service + tax (`paid` =
  'split' when more than one); the pay sheet offers Whole check · Split evenly (2–6 ways) · By seat · Pick items, each
  portion with its own tip (presets on the portion's subtotal, `portion()` / `portionTotals` / `balanceDue` / `paidSoFar`)
  and its own method; an account portion is its own `acct_items` charge (`ref pos:<ticket>:<payment>`, tax and service in
  proportion). `pos_void` voids every charge of the check. **Transfer** — More → Transfer to… (the check's server or a
  manager) rewrites `server` / `server_id`. **Shift** — `shiftStats(tickets)` (poscore): net sales, service, tax, tips, by
  payment type, per server, voids, items; the hub's Tickets page shows it per outlet with a branded PDF (`shiftPDF`); a
  manager at the station reads today's through `pos_shift` (More → Shift numbers).

### The budget change log (`budgetlog.js`, `budget-log-setup.sql`, `tests/test_budgetlog.py`)
The owner, Dec 11, 2026: "a logging feature for budget changes. We need to see the changes and who made them somehow." **No editor knows about it.**
`pushCloud` (core.js) calls `budgetLogSaved(D, was, next)` the moment a save LANDS — `was` = the server's copy before it, `next` = the copy just written —
and `budgetDiff(A, B)` (pure) turns every budget figure that differs into a row of the table `budget_log`: so a drawer, an import, an undo and anything built
later are all caught, and a change merged in from another device is never put on this login (the comparison is against the server's copy, which already
holds theirs). **What counts**: a tournament's income lines, expense lines, per-player items and meals & events (added, removed, name, group, budget,
per-player amount, quantity, unit cost, a menu's total, the typed actual), its entry fee, skins fee, planned players and budget basis, the three typed
actuals (`t.actuals`), its sponsors (added, removed, level, **pledged**); the organization's own lines and the dues (`s.lines`, `s.dues`); a fundraising event's
goal, stream plans and expense lines; a tournament or an event added or removed (one row, no figures). **Not logged**: Treasury ledger entries and payments
received (records of their own), notes, anything that is not a budget figure. Comparisons are tolerant (`blNum` to the cent, `blTxt` trimmed; blank = 0 = missing),
a season's dues only when the old copy already carried them (a season saved without dues gets `newSeason`'s defaults on load — the test caught that as a phantom
row), an event still carrying the old `budget.expenses` list is skipped (it folds on load); a save with more than `BL_MAX` (60) changes writes 59 and one line
"n more changes in the same save". **Who**: `blWho()` = the login's e-mail (`ACCESS.email`) and the directory person of that e-mail, else the grant's name;
the row's `by_email` and `at` are then overwritten by the database trigger, so they are the login's and the server's whatever the browser sent. **Two people on
one login read as that login** (the owner's own login used by the pro shows as the owner). An admin link writes and reads through `hub_key_budget_log` /
`hub_key_budget_log_read`: signed "Admin link · <label>", no e-mail. Nothing is written in local mode, and the first save of a brand-new row is not compared.
**On the page** (`budgetLogCard(o)` → a card `[data-blog]`, `blInner`; never there in local mode): a tournament's Budget tab (`{scope:'tournament', id}`, the newest
eight, *Show all n*), a fundraising event's Budget tab (`{scope:'event', id, tid}` — the linked tournament's rows too), the Budget page (`{scope:'year', year}`: the
year's rows with a Program column, the newest fifteen) — When · Who (the e-mail in the hover title) · Change in words ("**Prizes** · Budget $500 → **$750** (+$250)",
"Added **Sponsor · Acme Bank** · Pledged $2,500", "Removed … · Budget was $750"), and **CSV** (`budgetLogCSV`). `BLOG` holds the organization's last 500 rows
(`blLoad`, PENDING while in flight, a `CACHE_RESETS` entry); the cards repaint in place (`blRepaint`, never a render: a drawer may be open) when this device's
own rows are written, 2.5 s after another device's save is merged in (`budgetLogStale` from `mergeIn`), and when a card is painted more than 45 s after the last
read. The log costs no write to `mga_hub` (test_sync's counts are unchanged). Not built: a log of who changed what OUTSIDE the budget (the field, the ledger,
members), a filter by person or line, undo from the log, a notification when a budget changes, rows older than the last 500 on screen (they are in the table).

### A tournament's Communications tab (`notices.js` from `ntT` and `tComms` down, `notices-event-setup.sql`, `tests/test_eventcomms.py`)
The owner, Dec 11, 2026: "comunictions hub inside the tournament. That would be comunications for just that event with templates curated for that event. Those
comunications should show up in the main hub but only comms about that tournament should show up in the tournament hub." **One log, one composer, filed by
tournament.** `notices.tid` (new nullable column, applied) = the tournament a notice is about; the Communications hub still lists every notice of the organization
and puts the tournament's name on those rows as a gold chip (`ntRowHTML`, `[data-ntt]`); the tournament's tab lists only its own (`ntRowsFor(t)` → `ntAbout(x,t)`:
the id, or — for notices from before the column — a field notice whose audience label names the tournament; past the hub's newest 200 rows `ntLoadT` reads the
tournament's by id). **The tab** — `TT` 'comms' "Communications", right after Rounds & results, always on, never on an admin link (`tournamentTabs`); `tComms(el,t)`:
*Send new notice*, *E-mail pairings & rules* (the existing `emailFieldDrawer`, once groups exist; its log row now carries `tid`), a line of counts (in the field ·
with an e-mail · OK to text · entry fees due), the **template tiles** (`.tpls` / `.tplc`, `[data-tpl]`) and *Sent about this tournament* (`#tcRows`; a tap reads it
again, Send again reopens it on the tournament). **Templates written for that tournament** (`ntEventTemplates(t)` from `ntEventFacts(t)`: the name, date, course,
team size and round formats, entry fee, the shotgun time, the links its pages have right now — the sign-up page while registration is open, the rules & pairings
page once groups exist, live scoring and the leaderboard — who is in, who has not paid, the sponsors): Registration is open · Last call to sign up (both to *active
members not signed up*) · What to know before you play (with the schedule) · Pairings & hole assignments are posted · Entry fee reminder (only while someone is not
marked paid; to them) · Schedule change or weather (a blank in [brackets]) · Live scoring is on · Results (the top three of each flight, filled in from the scores — see *The Results template fills itself* below; to all active members) · Thank you (names the sponsors). Each fills the subject, the e-mail, a short text and the audience; all
of it is editable before it goes. **A board's own**: the composer's *Save as a template* keeps the notice on the tournament (`t.commsTpl = [{id, name, subject, html,
sms, band, aud}]`, one write to the organization's document), listed under *Start from* and as a tile with ✕. **The composer is the hub's** (`ntComposer`), opened
with `NT.draft.scope = <tournament id>` (`ntEventDraft(t, template)`): it renders inside the tab (`emb`), adds *Start from* (asks before replacing what is written),
offers the tournament's own audiences with their counts (`ntEventAudiences(t)`: everyone in the field — **every field player on the directory, a guest from outside
the organization and an inactive member included, TBD seats never** (`ntFieldPeople`; the hub's own "a tournament's field" now means the same) —, entry fee not paid,
said yes to each sign-up question (`q:<key>`), active members not signed up (`notin`), sponsors' contacts (`ntSponsorPeople`: the directory person or the name and
address typed on the sponsor), then all active members · everyone · the board · pick people) and files the row under the tournament. A notice written in the hub to
"a tournament's field" is filed under that tournament too. On a club still locked to Flagstick's own text notices (`smsHouseLocked()`) the text is Flagstick's
picker with the event preset to the tournament. **Send asks first when a blank in [brackets] is still in the message** (any notice). **Found on the way**: a
background render (a remote save, the 20 s live-score poll on a tournament page) rebuilt the rich editor under the cursor — `render()` now keeps a contenteditable
box's cursor (`caretOffset` / `caretSet`, ui.js) and `scoresShown()` holds the poll while one is focused; the tournament's tab bar keeps the open tab in sight when
it scrolls sideways. **The Results template fills itself** (the owner, Dec 13, 2026, the day after the Fall Bash, on a Results notice that still read
"[The winners]": "the winners should be automatically filled in on these templates… Send the top 3 automatically when I go to send results"). Two causes: the
template waited for every round to be CLOSED (`R.final`), and this tab never loaded the scores, so a hub opened straight onto Communications had none.
Now `ntEventWinners(t)` → `{lines, lead, out, final}` ranks the units with a FINISHED card in every round (`tournamentResults` answers `waiting` = those
without one) and lists the top three of each flight — "1. Team 6 — names (−22)", a tie as "T2", the team number when the unit is a field team — whether
or not anyone pressed Close scoring; `lead` (first place, last names) goes into the typed text ("Winners: …"; a club on Flagstick's own notices keeps
Flagstick's words). While scoring is open and a team has no finished card, the e-mail carries one line in [brackets] naming them ("[No finished card yet
for Team 4, Team 6 — check the top three before sending]"), which Send asks about; a closed round carries none. **The scores are read fresh the moment
the template is picked** (`ntEventTemplate(t, id)` → `ntScoresFresh(t)` for a template marked `scores`; the tile and the composer's *Start from* both go
through it), and the tab loads them for the tile's hint. Rounds in different units (`R.mixed`) still leave the blank. `tests/test_resultsmail.py`. Not
built: the skins winners or the full finishing order in the notice, gross winners beside net, the winners in Flagstick's own text notice.
Not built: templates shared across tournaments or kept for next year's copy of the tournament, a notice sent by itself on a schedule (the night
before, on publishing pairings), a per-round audience by tee time or flight, a filter on the main hub by tournament, the same tab on a Golf event that is not a
tournament or on a small group's game, a tournament's text threads (replies stay in Settings → Communications → the inbox).

### Other
Checklist (95-task 2026 template, assignees from members/board, notes, print). Golf (courses, WHS, flights,
groups, printed scorecards — the printed cards include a live-scoring QR that isn't being used). Treasury.

---

## 5. Conventions

- **Product mark: Flagstick — the only logo in the app** (the owner's call, Oct 2026: "our logo will be present
  throughout"; identity deck and SVG/PNG masters were delivered in chat). The crest carries a two-tone trim: on navy a
  white outer line with a gold inner rule, white stick and cup, gold pennant (`flagstick-crest-light.svg` / `.png`); on
  light grounds navy and gold (`flagstick-crest.svg` / `.png`). The word is live text in Public Sans 800, tracked, with
  "GOLF SOFTWARE" in gold caps beneath (`.fs` in head.html; `.fs.light` on white). Where it appears: the sidebar lockup
  on every hub (the `.org` line beneath names the club or organization in words only), the mobile top bar, the picker
  and the login card (club name as text), every organization card and row (`crestHTML()` always returns the navy crest;
  `o.crest` in stored documents is ignored and the editor no longer offers it), the draw / skins call-out / 50-50
  overlays, the printed scorecards and every PDF band (`crestSrc()` in golf.js = the light PNG as a data URL, loaded
  once at start-up; `crestPNG()` in calcutta.js for jsPDF, ratio 850/1024), the scoring/cashier/check-in headers,
  `favicon.png`, `apple-touch-icon.png`, `icon-192/512.png`, `flagstick-icon.svg`. The old club and MGA artwork
  (`club-logo*.png`, `club-mark.png`, `mga-crest.png`, `crest.png`) is gone from the tree (in git history if ever
  needed). Trademark search on FLAGSTICK (Classes 9 and 41) still to be done before print.
- **Brand colours:** navy `#0F2A38`, gold `#C7A13A` / light gold `#D8B75F` / dark gold `#7E5F1A`, ivory `#FBFAF5`,
  line `#E1D9C6`. Cormorant Garamond for display, Public Sans for UI. **Always lining numerals** (`font-variant-numeric: lining-nums`) — Cormorant's default old-style
  "1" reads as "I"; the PDF font in `pdffonts.js` has lining digits baked in.
- **UI pattern:** screens are read-only; edits happen in the drawer (`openDrawer({title, body, wire, save, del})`),
  `save` returns `false` to keep it open. After mutating `db`: `persist(); render();`. **A block in the drawer never shrinks** (`.dbody>*{flex-shrink:0}`; the owner, Dec 18, 2026, on Pick teams with 20 players on a phone: "This page doesn't let me scroll" — the
  drawer body is a flex column, and a clipped card such as `.mini` (overflow hidden) was squeezed to the screen instead of making the body scroll, so the rows past the fold
  could not be reached). `tests/test_drawerscroll.py`.
- **Mobile matters** (phones at registration, cashier, auction). Check 390 px width; no horizontal overflow. Tables
  stack on phones automatically (≤640px, see head.html); give a table `keep` only when it has its own phone layout.
- **Check numbers, signed slips and the daily close-out** (`pos-closeout-setup.sql`, applied; pos.js from `CO=` down; the owner, Oct
  2026: paper slips stay, the scans tie them to the digital tickets, the day closes and locks). Every check gets **`check_no`**
  `MMDD-NNNC` (`pos_check_no`: a counter per outlet per day in `pos_counters`, a check digit — `checkDigit` / `checkNoFor` /
  `checkNoValid` in poscore match `pos_check_digit`) and **`day`** (the club's local date, sent by the client: the server is UTC);
  `pos_check_put` assigns both on a new check, the hub's register asks `pos_next_check`. The slip prints **CHECK 1027-0143** large
  (people and OCR) and a **QR** `fs:<ticket>:<payment>` per slip block (`drawQR` / `loadQRLib` in billcore). **Daily close-out**
  (`vCloseout`, rail: Food & beverage → Daily close-out; `CO`): outlet + day; drop the scanner's PDF or photos → `fileToCanvases`
  (pdf.js pages, images downscaled) → `readSlipImage` (jsQR, else tesseract.js; tests inject `CO.reader`) → the QR, else
  `matchSlipText(text, the day's numbers)` (poscore: OCR look-alikes mapped to digits, exact or one-character-off against the
  list only) → `attachSlip` (bucket **`slips`**, private, `<tenant>/<ticket>/<payment>.jpg`; the path on `payments[].slip` and on
  the charge's **`acct_items.slip`**); anything unread, or a ticket with more than one payment, waits in the **tray** for a tap.
  The page shows slips scanned / expected (`slipPays`: account + card payments; a hub-register ticket from before split payments
  counts one implied payment), what is still open or out for a tip, tips to enter from the scans (`settleTicket(t,tips,{partial})`),
  tips by server with the ones over the limit (`CLUB.pos.tipFlag` {pct 30, amount 50}, Settings → F&B → Service charge & tips),
  the cash drawer against the count, voids, notes, **Close-out PDF** (`closeoutPDF`, letter, branded) and e-mail (`CLUB.pos.closeoutTo`),
  **Close the day** (`closeDay` → a `pos_days` row; refused with a check open or a slip out; missing scans only ask) and **Reopen the
  day** (`reopenDay`, a manager's PIN: `managerPIN` checks `clubStaff` managers' PIN hashes in the hub). A closed day is locked:
  `pos_reopen` / `pos_void` refuse at the station (`pos_day_closed`), the hub's `reopenTicket` / `voidTicket` / `settleTicket` go through
  `dayLockOK` (manager PIN). The account page and the member portal show **Signed slip** on a charge that has one (`showSlip` /
  `slipURL` → a signed URL; storage policies: staff by tenant path, a member only the slips behind their own charges).
- **Receipts and slips print on 80 mm Epson-style thermal printers** (the owner, Oct 2026): `RECEIPT` in billcore = 227 pt wide, 14 pt
  margins (inside the 72 mm printable width), **black only** — no greys, no gold, no colour (they dither), rules 0.75–1 pt, type
  ≥ 8.5 pt — and the logo cut to one bit through `monoLogo(src)` (canvas threshold, cached). `receipt` (station) and `receiptPDF`
  (hub) are the two slips; keep anything new on paper to the same rules. Statements and reports stay full-colour letter pages.
- **Printed/PDF output must look as polished as the rest of the brand** — the user rejected a plain browser
  print view as "lazy". PDFs are generated files the user downloads (jsPDF), not print-preview windows.
- **Privacy on public-facing sheets:** no emails, GHIN numbers or handicap indexes on anything left on a table.
- **Club prices are all-in** (no tax & service line on menus). **The service charge is mandatory on every F&B check** (`b.svc.rate`,
  18% by default — Settings → Food & beverage's Service charge card, `svcCard` / `svcDrawer` in pos.js) and **no tip is asked for
  in the app**: a check paid on account or by card becomes a **slip** (`pos_tickets.status 'slip'`, `pos-tips-setup.sql`): the
  printed slip carries Additional tip / Total / Signature per such payment (`receipt` on the station, `receiptPDF` in the hub),
  the floor lists it under **Slips out**, and the server closes it out with the written tip (`settleSheet` → `pos_settle`; the hub's
  Tickets page: Close out → `settleDrawer` / `settleTicket`): the tip goes on the payment (`payments[].tip`, null while pending), an
  account tip onto the member's `acct_items` charge (amount + **`tip`** column + "· tip" in descr — `netOf()` leaves it out, so it is
  never F&B spend toward a minimum and the GL export credits it to `gl.tips` Tips payable, not revenue), and the ticket closes. A tip
  over $20 that is more than the payment itself asks "is that what is written on the slip?" before it posts. `shiftStats` counts a slip as a sale.
  Tips by server (`payments[].tip` × `server_id`) are what a payroll feature will read — the owner: "we can build that later".
- No payout or handicap-allowance details on player handouts. (One exception, the owner's own: a tournament's rules sheet states the allowance, as his printed rule sheet does.)

## 6. Status / history

- **Built Dec 8, 2026 (the price book, proposals a client accepts online, the agreement; the owner, with his draft MSA, a nonprofit services agreement
  and his pricing paper: "an estimating or proposals module for contract acceptance and sending to our clients… flow into contracts and from contracts into
  invoicing… my item library as well as bundles of those items that can be priced… an on brand proposal… we chose the contract length, add any promotional
  discounts"):** `src/propcore.js` + `src/proposals.js` + `src/proposal_src.html` + `flagstick-proposals-setup.sql` (applied). **The price book is DATA in the
  live tables and is never committed** — Render serves the repo root, and the owner's rate cards are confidential; the tests use made-up prices and this file
  describes structure only. The portal's rail entry is **Price book** (key still `catalog`; `vCatalog`, tabs `OF.lseg`): **Plans** (`fs_bundles`, `bundleDrawer`:
  the items in it with quantities, who it fits, monthly / yearly / one-time, `price_mode` fixed — a price, optionally one per contract length in `term_prices`
  {12, 24, 36} — or `sum` = its items' prices less `discount_pct`, `prBundleList`; `packages` = what it switches on), **Items** (`fs_catalog`, `catalogDrawer`:
  `code` (slug, the key plans and lines use), `kind` module | subscription | addon | setup | service (`LIB_KINDS`; a *platform area* is a module with no price
  whose `includes` lines are the scope a proposal and the agreement print), `segment`, `includes`, `packages`, `term_prices`), **Promotions** (`fs_promos`,
  `promoDrawer`: a window `starts_on` / `ends_on` (`promoLive`), a **rate card** `prices` {plan code: {12, 24, 36} | {"0": n}}, `rec_pct`, `once_pct` (set-up
  only; 100 = waived), `free_months`, `intro_pct` / `intro_months`, `lock`, `optout_months`, `perks` / `duties` = the program), **Agreement** (the Services
  Agreement as plain text in `fs_settings` 'agreement' — `AGREEMENT_TEXT` is the standard: one clause a line "Head. Text", `#` starts a numbered section,
  tokens {client} {number} {term} {start} {notice} {optout} {escalator} {billing} {net} {promo} {perks} {duties}, a line starting [optout] / [lock] / [rise] /
  [fixed] / [program] is kept only when it applies; condensed from the owner's drafts and **to be reviewed by counsel**), **Settings** (`fs_settings` 'proposal':
  valid days, the annual rise, Net days, who signs, the optional services a new proposal shows, the terms text; then Billing and Remit to as before).
  **Pricing** (`propPrice(deal, lib, T)` in propcore, pure): a line is a plan, an item or a custom line; list = the price book at T (or a price typed on the
  line, used at every length); net = the rate card's price for that plan and length when a promotion carries one, else list less every promotion's `rec_pct`;
  a set-up line less `once_pct` (a service is never "set-up"); then the line's own discount; → `{lines (name, list, net, why, parts (the plan's items with
  their scope), also, packages, fits), monthly, yearly, listMonthly, once, onceList, freeMonths, free, intro, tcv, savings, notice}` — notice 30 / 60 / 90 days
  for 12 / 24 / 36 months (`PR_NOTICE`). **The builder** (`estimateDrawer(e, o)` → `OF.draft` → view `propbuild`, `vPropBuild`; a full page, the offer priced
  in a sticky column as you type): who it is for (legal name for the agreement, the contact's title), the plan (segment filter `OF.bseg`, plan cards, lines with
  quantity / list override / discount / the net and why), the contract length (the one proposed + the others the client may choose; billed monthly or yearly;
  target start; valid until), promotions (the library's, plus *A discount for this proposal* → an ad hoc snapshot `x-…`) and the price after signing (locked ·
  rises n% · fixed) with the opt-out month, optional services (shown as rates), the timeline (`PROP_STEPS` per kind of client, editable), the words.
  **Every re-render reads the inputs first, then changes the draft** (`read()` then `redo()`); `redo()` must not read. `draftRecord(D)` → the row: `items` =
  the lines at the chosen length in the old shape **plus `net_price`** (the final unit price, exact to the cent — `lineNet` / `effPct` in office.js honour it
  through `hasNet`; a percentage would round), `deal` = `{v:2, lines, promos (snapshots), term, terms, start_on, lock, escalator_pct, optout_months, options,
  steps, intro, legal, short, contact_title, priced:{T: propPrice}}`. A proposal from before the builder (no `deal.v`) still shows and prints
  (`pricedFromItems`) and opens in the builder as custom lines. **Publishing** (`publishProposal` — on Send, on Client link, on a save once a token exists):
  `token` (48 hex) and `pub` = `buildPub(e)`: the client, Flagstick's signer, every offered length priced, promotions as name / perks / duties, options, steps,
  the agreement text — **no library ids, nothing about the lead**. `pub` is the one copy the client's page and both PDFs are drawn from. **The PDFs**
  (propcore: `prDoc` layout engine — kicker, Cormorant H1, lede, double gold rule, tiles, navy-headed tables that break across pages, numbered clauses —,
  `prCover`): `proposalPDF` (navy cover with the crest · key terms · what is included · your investment by length · getting started · the program ·
  acceptance / signatures) and `agreementPDF` (cover · key terms · the numbered agreement · Schedule A scope · Schedule B fees · signatures, DRAFT until
  accepted), in the look of the owner's own documents. **Send** (`sendEstimate`): the mail function with the house sender, a button to the page
  (`ofMailHTML`'s `cta`), both PDFs attached, status Sent, the lead → Proposal sent. **The client's page** (`proposal.html?k=TOKEN`, no sign-in):
  `fs_proposal_get` (counts a view when anonymous) → hero, tiles, key terms, *Choose your term* cards that reprice the whole page, scope cards, fees,
  optional services, timeline, the program, **Accept** (name, title, e-mail, the authorization box → `fs_proposal_accept`, which checks the status, the expiry,
  the fields and that the length was offered, and records `accept = {name, title, email, term, at, ip, ua}`), then the signed PDFs. **Back in the hub**
  `absorbAccepts()` (after `loadOffice`) takes an online acceptance once (`deal.accept_seen`): the accepted length becomes the proposal's
  (`setProposalTerm`: `items` from `deal.priced[T]`, republished), logged, the lead moved; *Accepted* by hand asks the length too. **Subscribe**
  (`convertDrawer`) carries `term_months`, `notice_days`, no rise when locked, Net days, the lines with `net_price` and `packages`, `promos` = the promotional
  cycles (`contractPromos`: free months → 100% off the first n invoices, an introductory discount → its % for its months; pro-rated into the first invoice on
  a non-monthly cycle) and `deal` {proposal, lock, optout_months, promos, accepted_by}; `ctModules` reads a line's `packages` first; `applySubscription` renews
  at the end of the term; `genInvoice` scales `net_price` with the escalator and takes the promotional cycles off as the invoice's discount (a free month is a
  $0 invoice that still shows the list price); the contract page's Billing card shows the term and its last day, the notice date, the contract value, the price
  rule, the opt-out date (`ctTermKV`); `itemsEditor` / `readItems` carry a line's net price and packages through an edit that leaves its price alone (`data-x`).
  The fake emulates the two functions (`fdb.anon` = count views). Not built: an e-mail to Flagstick when a client accepts (the hub shows it on its next load),
  proration of a partial first month, tiered per-unit prices on a plan (a regional plan is priced per region at one rate), editing the term on the contract
  drawer, online payment of a Flagstick invoice.
- **Built Dec 8, 2026 (packages and sub-modules):** `src/modcore.js` + the gates above; no SQL change (the normalizer reads the old `tenants.modules`
  rows; the portal writes the new shape on its next save). The live rows that day: wccc and ccc golf-only; bushwood, shadyvalley, sjcc the full club;
  botn and dco nonprofit with the registers. Known stale tests, not from this: `test_tenants.py`'s three Team-page checks (`[data-rm]` rows, gone with
  the Dec 3 one-line Team rows) and `test_billing.py`'s six statement checks + the `[data-stmt]` click. Also failing on `main` before the Dec 9
  publish-folder change, untouched by it: two checks in `test_formats.py` (the Nassau by total score at full handicaps, the reverse waltz published
  before `matchBy`) and two in `test_site.py` (the top bar's tabs on the first page, Season switching the pane).
- **Built Oct 2026 (the Finish tab):** `wrap-setup.sql` (applied to the project) + the scoring page's Finish tab + the hub's
  `wrapSync`: the players close scoring, call out the skins, draw and record the payouts from their phones (§2, small groups).
  (The phone-first quick setup built then — three steps, Same as last time — was scrapped on Nov 20, 2026: New game is the designer.)
- **Built Oct 2026 (surveys):** `src/surveys.js` + `survey.html` + `survey-setup.sql` (applied to the project); the MGA's first
  survey comes from `memberSurveyTemplate()`.
- **Built Oct 2026 (tenants, portal, logins):** `tenants-setup.sql` + `portal-setup.sql`, `src/portal.js` (the client
  portal: clients by status, client records, staff logins, team, activity), `src/logins.js` (staff / board logins and
  scope in the hub, invite and reset links), the Edge Function `supabase/functions/admin-users`; the owner's go-live
  steps are in `docs/tenancy.md` §6. Roadmap there: Club management (billing, POS) as modules, finer roles, Flagstick's
  own subscriptions.

- **Built Oct 2026 (client types, the nonprofit feature set):** `client-kinds-setup.sql` (`tenants.kind`, `tenant_lookup` returns it;
  `CLIENT_KINDS` in core.js: private country club · country club · semi-private golf club · municipal course · nonprofit · other, each
  with the plan and modules it starts with — the portal's New client asks the type first and sets the boxes; `clientKind()` /
  `isNonprofit()` in the hub) and the **Fundraising events** module (`events`; `src/fund.js`, `fund-setup.sql`, `auction_src.html` →
  `auction.html?k=TOKEN`, `tests/test_fund.py`). A nonprofit's rail: **Fundraising** (first section) · Golf (Tournaments = the golf
  tournament, with its sponsors, check-in, rounds and the 50/50) · Membership (Directory reads **Donors & guests**) · Club. One event
  (`CLUB.fund.events[]`, `normFundEvent`): tickets (price, fair market value, qty) and tables, guests (from the directory or by name;
  each holds a **paddle** 101 up; RSVPs from the page land as `fund_rsvps` and are accepted onto the list), sponsors and levels, the
  **silent auction** (items with opening bid / buy now / value, `minRaise`, `closesAt`, `closed`; bids are `fund_bids` placed on the
  page through `fund_bid`, which refuses under the minimum, after close, or on a bought item; the hub reads the high bid per item,
  `fundLoad` → `FB.bids`, polled every 10 s on the tabs that show money), the **live auction** (lots sold by paddle), **paddle raise**
  donations, **raffles** (tickets numbered in order of sale by paddle, a draw with `secureInt` over every ticket in the drum, the
  winner recorded before the reveal, a log line per draw), **checkout** (`paddles(e)` = guests + page bidders 500 up; `paddleTotals`
  = tickets + silent wins + lots + raffle tickets + donations − payments; record a payment by method; the **acknowledgement PDF**
  `fundReceiptPDF`: what they paid, the fair market value received, the amount that may be deductible, the tax ID and thank-you line
  from Fundraising → Settings; e-mail through `sendMail`), **money** (streams, expenses, net, CSV). `fundPub(e)` → `fund_share` is what
  the page shows (`pushFund` on every edit that matters); the page (`auction.html`) has The evening · Tickets (RSVP, pay at the door) ·
  Silent auction (join with name + phone → `fund_join` → a paddle; bid; buy now) · My bids (leading / outbid / won), re-read every 6 s.
  No money moves online yet: tickets, bids and raffle tickets are settled at checkout (card / cash / check / Zelle recorded); Stripe
  for tickets and bids is the next layer. The golf tournament is the existing Tournaments page.
  **The package, second pass** (the owner, Oct 29: "a nonprofit is going to have its own set of features… point of sale, obviously…
  not the restaurant… raffle drawings… a live auction and a silent auction with cashier… it's not a Calcutta… reserves… paddle numbers…
  annual budgeting… budgeting for each event"): a nonprofit's modules are golf + events + **pos** (never club); its rail is
  Fundraising · Golf (Tournaments, Events & live scoring, Game library) · **Point of sale** (Register, Tickets, Daily close-out,
  Products) · **Donors** (Donors & guests, Logins) · **Organization** (Calendar, Events, Treasury, Annual budget, Surveys,
  Organizations) · Settings (`NAV_SECTIONS.nonprofit`, `navHTML`); `posSettings()` seeds one outlet **Event sales** (kind proshop,
  dept club) instead of Grill + Pro shop, Settings has General · Point of sale (no Food & beverage). **Reserves**: silent items and
  live lots carry `reserve` (bidders never see it; a high bid under it is not a sale — `silentWins`; the Sold drawer and the
  cashier warn under it). **The cashier** (`fund-cashier-setup.sql`): `e.cashierKey` → `auction.html?k=TOKEN&c=KEY` (`cashierDrawer`,
  Overview and Live auction tabs); `fund_share.priv` = `fundPriv(e)` (guests with paddles and tickets, items and lots with reserves,
  raffle tickets, gifts, payments, `absorbed`) is pushed with every `pushFund`; the page's **Cashier** tab (`cashierHTML` /
  `wireCashier`) lists every paddle with what it owes (`cashState` applies the actions the hub has not absorbed yet), takes a
  payment, records a live-auction sale, raffle tickets and a gift through `fund_cashier(token, key, kind, data)` → one `fund_actions`
  row each; `fundLoad` reads them and `absorbActions(e)` takes each into the event once (by action id, `e.absorbed`), then the event
  is the record. **Raffle legitimacy, as the 50/50**: Lock the list (`raffleLock`: a SHA-256 fingerprint of every ticket, `raffleCanon`)
  before a draw; selling stops while locked; the draw refuses a list that changed; a void (`raffleVoid`) or an unlock needs a reason
  and is logged; **Record** prints `raffleRecordPDF` (tickets, buyers, the fingerprint, every draw, the log). **Budgets**: the event's
  **Budget** tab (`e.budget = {streams:{tickets,sponsors,silent,live,raffles,donations}}` is the plan per stream — the ticket plan
  falls back to `ticketPlan(e)`, the seats on offer × price —, `e.expenses = [{id,name,budget,actual,note}]` **one list with a
  budget and an actual per line** (Nov 2026: the old planned list in `e.budget.expenses` and the actual-only `amount` lines fold in
  by name in `normFundEvent`), `ftBudget`, `fundPlan(e,{own})`, `fundTotals(e,{own})`: `raised` = committed, `collected` = checkout
  payments + the sponsors' `payments[]` (`fspPaid`; the old Paid tick became one payment), `past`, `own` leaves the linked
  tournament out); the **Annual budget** page carries a Fundraising events card (`fundBudgetCard(y)`, own money only — the
  tournament is under Tournaments); the Fundraising page shows the year's planned and actual net. **Events are programs of the
  year** (`docs/budgeting.md` is the reference): `scalc` adds `yearEvents(y)` (`es`, `eRev/eExp/eRevA/eExpA/eProj`, `ePast/eUp`;
  `pledged/received` include event sponsors), `INCOME_KINDS` has `fstream`, `budgetLines` lists an event's streams (`fund:<id>|fstream|<k>`)
  and expense lines (`fund:<id>|fexp|<line id>`), `bookEntries` carries checkout payments (`fp:`) and event sponsor payments (`fs:`),
  `budgetRows(y)` (treasury.js) is the one source for Treasury → Budget vs actual (a card per tournament, event and the
  organization-level lines), `budgetPDF(y)` and `budgetCSV(y)` (buttons on the Budget page and on Budget vs actual). A linked
  tournament's sponsors are the event's (`ftSponsors` renders `tSponsors`, `fundLevels` publishes its tiers); `fundTabs(e)` leads a
  golf-day event with Sponsors · Budget · Money. `orgLevel()` = "Organization" on the club tier, else the short name — no "MGA" copy
  anywhere but the MGA's own hub.
  **A fundraiser with a golf tournament, and per-event thermometers** (Battle of the Nines, Oct 29: "a fundraising event can also be a golf
  tournament… keep track of how much money has been raised for that entire tournament and the evening event after… a big status bar";
  then "it's not really a year goal. It's a per event goal… multiple goals and thermometers"): `e.tournamentId` links an event to a
  tournament (`fundTournament(e)`); the event drawer's *Includes a golf tournament* box (new events) and the Overview's golf card
  (`golfCardHTML` / `linkGolfDrawer`: create one of the same name, `tournamentForFund`, or pick an existing one; Open, Prizes, Unlink)
  make the link, and ui.js's New tournament calls `fundForTournament(t)` on a nonprofit so every tournament gets its event; a charity
  tournament starts with `NONPROFIT_FEATURES` (sponsors, budget, 50/50 on; meals, checklist, Calcutta off). `golfMoney(t)` reads
  `tcalc`: actual revenue (entries received, sponsor payments, the 50/50, income lines) and expenses (actual once played, budget until
  then); `fundTotals` carries `golf` / `golfExp` / `golfB` / `golfExpB`, `raised` and `net` include them, `FUND_STREAMS` has a read-only
  `golf` row on the Budget tab (its plan is the tournament's own budget, `fundPlan`), and the Money tab lists it. **Places get donated
  gifts, never payouts** (the owner: "payouts on the golf side of things for charity events aren't really all that important"): the
  golf card's Prizes box (`e.golfPrizes`, free text) is the only prize tooling on a fundraiser. **Goals are per event** (`e.goal`; no
  year goal): `fundThermoHTML(e,{small,click,always,actions})` is the one bar (event Overview with *Goal & progress page* →
  `progressDrawer`; the Fundraising page shows every event of the year with a goal; `fundDashThermos()` puts up to four on the club
  dashboard, next ones first); `fundPub(e).progress = fundProgress(e)` ({goal, raised, pct, streams by name — the tournament under its
  own name —, golf, at}) rides the event's own `fund_share` row, the event page shows the bar on The evening, and `auction.html?k=TOKEN&p=1`
  (`PROG`, `renderProgress`) is the **public progress page**: the goal, raised, "to go", where it came from, a link to the event page —
  never a name. Turning the event page off turns it off. `tests/test_fund.py` covers the golf box, the dashboard's auto-created event,
  the thermometers, the goal drawer and the public page.
  **The nonprofit pass (Oct 29, the owner: "go through this entire software and make it tailored for a nonprofit organization that also
  runs golf tournaments"):** the rail is exactly its sections (`navHTML` appends no leftovers for a nonprofit — Dues collection, Staff &
  schedule, Organizations and Logins no longer leak in): Fundraising · Golf · Point of sale · **Donors & guests** · Organization (Treasury,
  Budget, Surveys) · Settings. **Users** replace staff: Settings → **Users** (`usersCards` in staff.js: the people with `NP_ROLES` board
  member / committee member / staff / volunteer / manager, a `title` ("Treasurer", "Gala committee"), an optional register PIN, their
  login e-mail; then the staff logins through `staffLoginsCard` from logins.js — the Logins page shares it). `staffMemberDrawer` hides
  departments and does not demand a PIN for a nonprofit. **Donors & guests** is the directory in their words (`vMembers` / `editMember` /
  `importRoster` with `np`: "Add a person", "Import a list", City and Since columns, no member number, "Known since"). The register hides
  *Charge to account* when billing is off and the Tickets page is a **Sales & daily report** (no shifts, servers or tips: sales, cash, card,
  sales tax, items sold, top items; `shiftPDF` reads "Sales report"). Surveys drop the member template. **No rail flash**: core.js
  remembers the tenant row per host (`seedTenantFromCache` / `applyTenant`, localStorage `fs_tenant_<host>`) so the first paint knows the
  client's kind and modules; a first visit waits for `tenant_lookup` instead of painting the club rail. The brand line reads "Nonprofit
  hub". **The sign-in starts blank on every client's hub** (`paintLogin` only prefills `CFG.boardEmail` where there is no tenancy).
  `.stack` (head.html) gives tab bodies the page's rhythm; `.cardhead+.empty` keeps in-card empties short; fund cards that hold `.lr` rows
  carry `lg`. `fundPublishIfChanged` republishes an event page when its published copy would differ (data written outside the drawers, a
  new build). Demo data for the Battle of the Nines tenant was written straight to its row (people, users, products, the event, the
  tournament field, bids, register sales) for the owner's presentation.
  **Staff logins from the hub** (the owner, Oct 29: "create a login for users of Battle of the Nines… set the email and password"):
  `staffLoginDrawer(u, {email,name})` in logins.js — New login (e-mail, name, *Set a password now* shown once after creation, or *E-mail
  an invite*), and for an existing login the name, Set password, a reset link, Remove (never yourself). `iAmStaff()` (Flagstick, or a
  staff login of this club) gates it; the Edge Function `admin-users` already allows a tenant's staff to create / invite / set_password
  for its own logins. The Logins page's staff card and Settings → Users's Logins card carry **New login**; a user row with an e-mail and
  no login shows *Create login* prefilled. On a nonprofit, a login created with a name also lands on the Users list.
  **A waltz pays places (Oct 30; and the stakes bug):** the designer's "18 worth $" box shared its element id with Number of teams
  (`gdNT_`), so saving a waltz wrote the team count into the 18 stake and the entry — the stake box is `gdN18_` now. A Nassau played as
  **total score** carries a **Pays** editor (`paysEditor(d,pot,true,{auto:[100],…})`): no places = the lowest team takes each bet (as
  before); places (e.g. 60/40) split each bet's pool — every player's stake — among the teams by total, tied teams sharing, each team's
  share among its members to the cent. `nassauSegments` gives a field segment its `order` (sides by total, with ties), `nassauSettle`
  reads `st.places`, `nassauPayouts` passes `comp.places` (already published by `potComp`) so the phones' Finish tab and the hub's
  Settle the match agree; `potRulesText` says "split by total score — 60% to 1st, 40% to 2nd". Match play by holes keeps two sides, no places.
  **The call-out's word for a failed validation is per game** (the Misfits, Oct 30: "say loser with exclamation marks"): `g.failWord`
  (the designer's "When a skin fails validation, the call-out says"; blank = "Didn’t validate"), published through `gameInfo` →
  `pub.game.failWord`, read by the hub's `skinsCallout` flash and the phones' `calloutStage`. Set on that day's game only.
- **Built Nov 26, 2026 (the back office in the portal; the owner: "build invoicing, clients, estimating, and some kind of lead pipeline / CRM
  for us to be selling to these clubs out of, as well as a contracts section for automated billing and invoicing… model the automated
  invoicing and billing off of the PSA app" — then: "this shouldn't be a direct copy of the PSA, just guidelines… tailor what you're building
  to be specific to the industry we're working in and the types of product we're selling"):** `src/office.js` + `flagstick-office-setup.sql`
  (applied). The shape is the PSA's (lead → proposal → contract → recurring invoices → payments); the words, fields and actions are this
  industry's. The portal's rail is sectioned — **Sales** (Pipeline, Proposals) · **Clients** (Clients, Contracts, Invoices) · **Library**
  (Courses) · **Flagstick** (Catalog & billing, Team, Activity); `vOffice(m)` answers the dispatcher first, `loadOffice()` rides `loadPortal()`
  and ends with `ofRunBilling({quiet:true})`. `OF` is the state (every fs_ table loaded whole — Flagstick's own volume). Numbers come from
  `fs_next_number(kind)` (L-2000, P-1000, C-7000, INV-9000; the fake emulates it). **Pipeline** (`vPipeline`, `leadDrawer`): **a lead is a
  club** — its type (`CLIENT_KINDS`), holes, members, what it runs on today (`SYSTEMS`: Golf Genius, Club Essentials, Jonas…), the modules it
  is after (`l.modules`, the chips on the card), the contact and their role (`CONTACT_ROLES`: head pro, GM, board president…), when it wants
  to be live (`live_by`, the season), the subscription value per month and the set-up money, a `log` of dated notes. **The stages are our
  motion**: New · Contacted · **Demo given** (`demo_at`) · Proposal sent · **Trial hub** · Won / Lost. From the lead: **Set up a trial hub**
  (`editClient(null, preset)` with status trial, the lead's modules and plan, the contact onto the record — `officeClientCreated` links the
  lead and leaves it on Trial), **Won — set the club up as a client**, or link an existing one. KPIs: clubs in the pipeline (with the top
  current systems), pipeline MRR, demos & trials, won this year with the win rate. **Proposals** (`vEstimates` / `vEstimate` /
  `estimateDrawer`, table `fs_estimates`): **built from the product** — the drawer's product block (`offeringsBlock` / `wireOfferings`) lists
  the catalog items that are modules (`fs_catalog.module` golf | pos | club | events, with a monthly price and a `price_year`) as tick boxes,
  **Subscription billed Monthly | Yearly** (`e.billing`; `offerPrice`) reprices them; a new proposal starts from the modules the lead asked
  for (or the client has), each line's detail = the module's description so the PDF says what is included; set-up, the roster import, course
  cards and training come from the catalog list under the lines (`itemsEditor` / `ofWireItems` / `readItems`, per-line and whole-document
  discounts). `estSplit(e)` = the subscription per month and the one-time money. PDF (`estimatePDF`: "The subscription · billed monthly",
  "Set-up & training"), **Send** (`sendEstimate` → `ofMail`: the `mail` function with `tenant ''` → Flagstick's MAIL_FROM, the PDF attached),
  Accepted / Declined, **Subscribe** (`convertDrawer`: the club must have a hub — a client or a trial; the subscription lines → a contract
  titled after its modules, frequency annual when the proposal was billed yearly; the one-time lines → the first invoice "Set-up and training";
  the proposal reads Subscribed, the lead is won). **Contracts** (`vContracts` / `vContract` / `contractDrawer`): **the subscription is the
  club's modules** — `ctModules(c)` from the lines' catalog items, and `applySubscription(c)` on activation (and on Subscribe) writes
  `tenants.modules` / `plan` (club includes pos + billing), `started_on`, `renews_on` (a year from the start), and makes a prospect, trial or
  suspended tenant **active** — the hub picks it up on its next load. Lines per cycle, `start_on`, `billing_day` (1–28), `frequency` monthly |
  quarterly | semiannual | annual, `timing` advance | arrears, `terms_days`, `lead_days`, `escalator_pct` (the price rise on each anniversary),
  `discount_pct`, `end_on`, `last_period`; the cycle engine is the PSA's (`cycleFor`, `kForNow`, `billableCycle`, `nextCycle`, `periodCovered`
  = a non-void invoice for the period or `last_period` ≥ it — never bill a covered period); `genInvoice(c, cy)` makes the period's invoice once
  and moves `last_period` forward; **`ofRunBilling`** runs every active contract: mode **auto** (Catalog & billing → Billing) generates on the
  invoice date whenever the portal loads or Run billing is pressed, optionally e-mailing it at once (`autosend`); mode **review** lists what is
  due on the Contracts page and waits for Generate. **Pause** can pause the club's hub too (`pauseHub` → status suspended, the paused notice,
  data kept); **End** can mark the club inactive on the last day; Run next invoice on the record. **Invoices** (`vInvoices` / `vInvoice` /
  `invoiceDrawer`): draft → sent (Send e-mails the PDF to the club's billing e-mail; asks for an address when there is none) → partly paid /
  paid as payments land (`paymentDrawer` → `fs_payments`, `recalcPaid`) · void with a reason (the row stays); Overdue = sent past `due_on`, and
  an overdue invoice offers **Pause the hub** (non-payment, logged); the PDF reads "Subscription invoice" for a contract's and carries the hub
  address. The **client record** carries a Billing card (`officeClientCard`: the subscription with its next invoice, invoices with the open
  balance, proposals; New proposal / contract / invoice). **Catalog & billing** (`vCatalog`): the items (`fs_catalog`: kind, price, monthly /
  yearly / one-time, the module it switches on, the yearly price, taxable — seeded with the four modules, set-up and migration off Golf Genius,
  the member data import, course card builds and training days), the billing settings (`fs_settings` 'billing': mode, autosend, terms, tax rate,
  proposal terms) and the remit-to block (`fs_settings` 'company': on every PDF and e-mail). The public accept link came on Dec 8 (the proposals entry in §6). Not built: online
  payment of a Flagstick invoice, a scheduled run outside the portal (`ofRunBilling` is idempotent, so a cron calling the same logic is the next
  step if needed). `tests/test_office.py` runs it against the fake.
- **Communications — e-mail per club and organization, text messaging per club with a house number (Dec 1, 2026; the owner: "integrating
  email for Office 365 for the Walnut Creek MGA… a dashboard built for each organization to have the ability to integrate email independently…
  integrated text messaging… build it per club now… as well as have the house number… a setup tool in app.flagstickhub.com so we can set up our
  house domain no reply address, as well as customization on a per organization and per club basis… the club might not want its MGA to use its
  email… some kind of consent on the club level"):** `src/comms.js` + `comms-setup.sql` (applied) + the Edge Functions `sms`, `sms-inbound` and
  the updated `mail` (all deployed). Every hub has **Communications** on the rail (never an admin link); Settings' e-mail card points there.
  **E-mail — where an organization sends from** (`mail_settings.mode`, `mailModeDrawer`): **Flagstick** (the house address, nothing to set up),
  **the club's domain** (an organization only; works while the club's own row says **`share_domain`** — the club's consent, a checkbox on the
  club's own-domain settings: "Let our organizations send from this domain"; the organization sets its own from name, an address on that domain
  and a reply-to; when the club turns it off the organization falls back to Flagstick and its page says why), **our own domain** (through
  Flagstick's mailer: `domain_add` registers the domain in Flagstick's Resend account and shows the DNS records, `domain_verify` checks them —
  `domain` / `domain_id` / `domain_status` / `dns` on the row; or the organization's own Microsoft 365 as before). The `mail` function resolves
  the sender on every send (`modeOf` / `ready`: own and ready → own; club and shared and the club ready → the club's sender with the
  organization's name; else the house address from `fs_settings` 'mail', else `MAIL_FROM`) and answers `from` / `viaClub`. The portal's
  **Communications** page (`vCommsAdmin`) sets the house address and domain (`house_domain` / `house_status`). **Text messaging** (Twilio,
  `sms` function; secrets `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN`): `sms_numbers` holds **the house number** (tenant null; the portal buys and
  verifies it in Flagstick's name) and **a club's own** toll-free number (Communications → Get our own number → `buy` → **Submit verification**,
  `tfvDrawer`: the legal name, EIN, address, contact, use case, a sample message, how members opt in → Twilio's Tollfree Verifications →
  pending → `status` → verified / rejected with the reason); a club texts from its own verified number, else from the house number
  (`smsNumberInUse`), and **every text opens with the organization's name** ("MGA: …"). **Consent per club per phone** (`sms_consent`, in |
  out, source portal | staff | keyword): the member portal's Home card "Text messages" (`my_consent` / `consent` by the directory e-mail), the
  directory editor's **Texts OK** (`smsConsentStaff`), STOP / START by keyword; a send skips anyone without an 'in' row and says so; a reply to
  someone who texted us needs no consent unless they opted out. **Send a text** (`smsSendDrawer`: everyone who said yes, a tournament's field,
  or picked people; templates in `db.smsTemplates`, `SMS_TEMPLATES_DEFAULT`; the preview with the prefix and the segment count). **Inbox &
  log** (`sms_messages`, per organization: direction, the person, status; a tap opens the thread — `smsThreadDrawer`, reply from the same
  number, read marks). **Routing of a reply** (`sms-inbound`, Twilio's signature checked): the number it came to names the club when it is a
  club's own; on the house number the phone is matched to the last text we sent it within 14 days (its club, organization and person), else
  to the one club directory that knows it (`sms_phone_lookup`); a phone two clubs know gets "Reply 1 for X, 2 for Y" and waits in
  **Flagstick's inbox** (tenant null; the portal's Communications page routes it by hand — `route`) until a digit arrives. The fake emulates the
  `sms` actions, the inbound routing (`fdb.sms_inbound`) and the mail modes (`_mail` answers the resolved sender); `tests/test_comms.py`.
  **Opt-in confirmation and the disclosures (Dec 1, for the toll-free verification):** the moment a phone opts in — the portal's
  Turn on, the editor's Texts OK, a registration source — the `sms` function texts the confirmation (`confirmOptIn`: "<Club>: You're
  signed up for texts from <Club> and its organizations. Msg & data rates may apply, frequency varies. Reply STOP to opt out, HELP for
  help.", `template 'optin'`, never twice for a phone already in); the portal card and the editor's checkbox carry the disclosure
  (frequency varies, rates may apply, STOP / HELP, never shared). **`site/sms-opt-in.html`** is the hosted opt-in documentation the
  carriers ask for (the program, the ways in with screenshots `site/img/sms-portal-*.jpg` from a fictional
  club, the confirmation / STOP / HELP texts, privacy); submit it as the opt-in URL on every toll-free verification.
  **Twilio's 30507 on the house number (Dec 8, 2026: "Opt-In Does Not Match Use Case/ Website Details"):** the consent wording named only the club,
  never Flagstick LLC (the verified business), and did not list the message types. Now every opt-in point — the portal card, the registration page's
  box (`memreg.js`), the directory editor's Texts OK — names Flagstick on behalf of the club, lists the types, frequency, rates, STOP / HELP and links
  the privacy policy, the terms and `site/sms-opt-in.html`; the hosted page documents the four ways in with fresh screenshots (`site/img/sms-*.jpg`,
  a fictional club, captured on the fake — the script is a one-off, re-capture the same way when a screen changes); the house verification drawer
  (`tfvDrawer({house:true})`, `OPTIN_URLS`) is prefilled with the ISV use case, three samples, `use_cases` ACCOUNT_NOTIFICATIONS + CUSTOMER_CARE and
  `optin_urls` = the page plus each screenshot; the site's footers read Flagstick LLC. Resubmit from the portal's Communications page.
  **The house number is Flagstick Golf's own (Dec 10, 2026).** Twilio rejected the Dec 8 submission with **30474** ("End Business Details Must Be Accurate and
  Complete") and its support wrote that Flagstick was "operating as an ISV on behalf of the golf clubs… the end business information must correspond to each
  individual end business… Each business must have its own dedicated TFN". The owner's answer — "the users both golfers and staff are customers of flagstick. We
  can have the header of the message be Flagstick Golf" — and, after asking support, "They said that should work". The product now IS that model (a submission may
  never say one thing while the number does another): on the house number (`smsOnHouse()` = no verified number of the club's own) **(1) the sender is Flagstick
  Golf** — every text opens `Flagstick Golf: ` (`HOUSE_BRAND`, `smsPrefix()`) and names the club in full inside the sentence; **(2) Flagstick writes every message** —
  `HOUSE_TEMPLATES` (tee · pairings · scoring · reg · results · statement · dues · band; ONE list between `/*HOUSE_TEMPLATES*/` markers in `src/comms.js` and in
  `supabase/functions/sms/index.ts`, kept identical — test_comms compares them — and read from comms.js by the fake): `send` takes `{template, vars}` and the
  SERVER writes the text (`houseBody`: the event must be one of the organization's own, the link an https page on flagstickhub.com / the tenant's hosts / its
  website's hosts — band.us for the BAND invite —, the time formatted server-side); a free `body` is refused (`HOUSE_ONLY`), a typed `reply` is refused, and a golfer
  who texts the number gets one automatic note a day (`template 'noreply'`, sms-inbound) while the message still lands in the club's inbox; **(3) the golfer opts in
  themselves, to Flagstick Golf** — the portal card, the registration page's box (`regPub().smsHouse` / `smsFrom` choose the wording) or START; **the office cannot
  tick Texts OK on the house number** (`smsEditorHTML(mm)` in comms.js is the directory editor's line: off and explained, untick to turn off; the `consent` action
  refuses a staff "in" with `HOUSE_OPTIN` unless source `registration` matches a `member_reg_entries` row whose member ticked the box). The hub: `housePickHTML` /
  `houseWire` / `houseVars` / `housePreview` are the picker in Send a text (`smsSendDrawer`) and in the notice composer's Text card (`d.smsT`, kept on the row as
  `results.sms.pick` for Send again); Templates → `houseTemplatesDrawer` (read-only); the thread drawer's reply box is off. **A club with its own verified number
  keeps everything as before** (its name in front, its own words and templates, replies, Texts OK by staff). The submission: `tfvDrawer` carries DBA, business
  type, the opt-in confirmation, the HELP reply, privacy / terms URLs and — on a rejected number — *What changed*; `verify` **edits a `TWILIO_REJECTED`
  verification** (`POST …/Tollfree/Verifications/{sid}` with `EditReason`, which keeps the place in Twilio's priority queue for 7 days) instead of opening a second
  one, refuses while one is in review, and `status` keeps `error_code` / `edit_allowed`. On a toll-free number Twilio answers HELP itself ("Reply STOP to
  unsubscribe. Msg&Data Rates May Apply.") and never forwards it, so that is what the form and the page say. `site/sms-opt-in.html` is rewritten to the same
  model (every notice listed, three ways in, screenshots `sms-portal-*.jpg`, `sms-register.jpg`, `sms-send.jpg` from the fictional Bushwood on the fake;
  privacy.html / terms.html follow). The owner's first resubmissions the same day taught two rules of the edit call, both now in the function: **`EditReason` is 100 characters at most** (the drawer's box is capped and the function cuts it), and **an approved customer profile's fields may not be sent in an edit** (address and contact: `PROFILE_FIELDS` are left out when the verification has a `customer_profile_sid`, and any field Twilio names in "Customer profile fields: …" is dropped and the edit sent once more; a resubmission no longer asks for the address). The prefilled use case and additional information are kept to 500 characters each (Twilio documents no limit; its 400 names the field). Not built: notices that send
  themselves (a tee-time reminder the night before, pairings on publish) — today a person picks the notice; a per-club count of house texts.
  **The house number, opened club by club (Dec 10, 2026, the day Twilio verified it; the owner: "We have consent from every MGA member its part of their original sign up years
  ago. Also MGA board and WCCC staff are representatives of flagstick they should be able to send texts on behalf of flagstick golf… I will work on getting the MGA their own number
  but for now open up texting from the house number").** `sms_numbers.open_to text[]` on the HOUSE row (comms-setup.sql) lists the clubs the number is opened for; Flagstick sets it in
  the portal (Communications → House number → *Clubs that write their own texts* → Choose clubs → the `sms` function's `house_open {club, open}`, admins only, logged on the
  client's activity). **Walnut Creek (`wccc`) is the one club on it.** At an opened club — comms.js `smsHouseOpen()`; `smsHouseLocked()` = on the house number and NOT opened,
  which is what every gate that used to read `smsOnHouse()` now reads (the Send a text drawer, the notice composer's Text card, the Templates button, the thread's reply box, the
  directory editor's Texts line) — staff and board logins **write their own texts** (prefix **"Flagstick Golf (MGA): "**, `typedPrefix` in the function: brand first, then the
  organization), **answer replies** in the thread (sms-inbound sends no "notices only" note for an opened club), tick **Texts OK** in the directory editor, and **Record consent on
  file…** (Settings → Communications → Consent, `smsOnFileDrawer`: every member with a mobile and no consent record, each untickable; *Where the consent is on file* is required and
  remembered in `db.smsOnFile`; the confirmation text every one of them gets is shown word for word; `consent_bulk {people, note}` 40 at a time → rows with `source 'on_file'`,
  `note`, `by` = the login — two new columns on `sms_consent`). Server rules: a send on the house number is a NOTICE when it carries `vars` or the club is not opened (Flagstick's
  words, "Flagstick Golf: "), else the typed body; **STOP always wins** — a phone opted out by keyword is refused by `consent` (`STOP_WINS`) and skipped by `consent_bulk`, for
  every club; a bulk record never touches an existing in or out. A club that is not opened behaves exactly as before (notices only, no typed reply, no office opt-in). **This
  departs from what Twilio approved** (the filing and the page then said Flagstick is the sole writer and nobody opts a golfer in for them); the owner decided it knowingly, after
  being told three times, as a stop-gap until the MGA has its own number. `site/sms-opt-in.html`, privacy.html and terms.html were rewritten the same day to say what the number
  now does (authorized clubs' administrators may write a notice and answer; a fourth way in: a membership form recorded by an administrator) — **keep those pages true to the
  product whenever this changes**. Open a club only at the owner's word: one bad sender risks the number every club shares. `tests/test_comms.py` §10.
  Not built: notifications to the board when a reply arrives (the inbox shows it), quiet hours.
- **The Communications hub (Dec 1, 2026; the owner: "a communications hub under membership… any board member to send out notifications, whether it
  be via text message or email… a rich HTML email, just like Outlook… style and add images… go out using the notification template… sign off using
  a signature of the board member that sent it out"; "that same hub should also live club level"; "labeled Communications hub"):** `src/notices.js`
  + `notices-setup.sql` (applied: table **`notices`**, RLS `can_org`; the public bucket **`notices`** for pictures) + the `mail` function's
  **`broadcast`** action (deployed: `to:[{email}]` ≤ 200 a call, one message per recipient — Resend in batches of 100 through `/emails/batch`,
  Graph one by one four at a time; `{sent, failed, errors}`). The rail entry **Communications hub** (key `notices`) sits under Membership on
  every kind (club, association, group; a nonprofit's Donors & guests); the old Communications page left the rail and is **Settings →
  Communications** (`vComms(m,{head})`, `NAV_GATE.comms` false; `go('comms')` still renders it). `vNotices`: KPIs, the log (`notices` rows,
  newest first; a tap reads the message again in the template, **Send again** reloads the composer), **New e-mail** → `ntComposer` (a full page,
  the draft in `NT.draft` so a background render never loses it): subject, **To** (everyone with an e-mail · active members · the board · a
  tournament's field · pick people — `ntAudiences` / `ntRecipients`, members with a valid address), the editor (`contenteditable` +
  `execCommand`: bold / italic / underline, Heading / Text, lists, align, link, **Picture** → `ntUploadImage` downscales to 1200 px JPEG and
  uploads to the bucket (`<tenant>/<org>/<id>.jpg`, the public URL; a data URL in local mode), a rule, clear, undo; pasted HTML is cleaned),
  **Sign off with my signature** (`mySignature()`: the login's e-mail → the directory person → their `db.board` seat → name · title ·
  organization · phone · e-mail; staff sign as Staff; every line editable for the message), Preview (an iframe of the finished message), Send to
  me, Send (confirm → `mailBroadcast` in chunks of 60 → `ntSaveRow`). `mailBody(html)` cleans the editor's HTML (no scripts, handlers, ids,
  javascript: links) and gives every tag inline styles (`NT_STYLE`) because e-mail clients drop stylesheets; `mailHTML` now takes `o.html` (a
  raw body) and `o.signature` (`signatureHTML` block above the footer), so a notice goes out in the same template as statements, with the
  logo in the band. **New text** → `smsSendDrawer({onSent})` logs the blast as a notice too. The fake: `broadcast` in `_mail` (an address
  containing "bounce" fails), `getPublicUrl` on the storage client, `my_access` answers the signed-in e-mail. `tests/test_notices.py`.
- **One notice, the channels ticked — and BAND (Dec 1, 2026; the owner: "send new notice… a page that has checkboxes for whether it should be
  email, text message, or both. If it's both, the text message obviously is going to have to be shorter, so it should have a separate field…
  build a band integration as an extra communications option. They have an open API"):** the Communications hub has one button, **Send new
  notice** → `ntComposer`: a row of channel boxes on top (`d.ch` email / sms / band; `.chrow` / `.chbox`; a channel that cannot send is greyed
  with the reason — no verified number, BAND not connected), one audience (Everyone · Active members · The board · a tournament's field ·
  picked people; `ntPeople` → `ntRecipients` = those with an address, `ntTextRecipients` = mobiles that said yes, the rest counted "3 have not
  said yes · 1 without a mobile"), then a box per channel: the rich e-mail as before; a **separate short text** (a template, or *From the
  e-mail* = subject + first lines cut to 150, the prefix preview and the segment count; `smsFn send`); a plain-text **BAND post** (empty = the
  subject + the e-mail's text + the signature; a push to the band's members). Send runs each channel and writes ONE row: `channels`,
  `results` {email:{sent,failed,errors}, sms:{sent,skipped,failed}, band:{post_key,band_name|error}}, `sms_text`, `band_text`
  (`notices-channels.sql`, applied; `kind` keeps them joined with +); the log shows a chip per channel and what each did; read-again shows all
  three and Send again restores them. **The page is one column for board members** (the owner, Dec 1, on the first cut: "cleaned up and optimized…
  MGA board members using this, not tech gurus"): `.ntc` — card 1 is To + Send it by (the three boxes) + the count line; card 2 the e-mail with a
  short toolbar (B / I / U · Heading / Text / List · Link / Picture · Undo) and a one-line signature footer ("Signed Pat Prez, President, …" ·
  Sign off · Change → `ntSignatureDrawer`, the fields in a drawer, never on the page); cards 3 and 4 appear only when their channel is ticked. **HTML on / off** on the toolbar (the owner, Dec 1: "toggle HTML on and off in the email entry to drop HTML emails in"): `d.src` swaps the editor for a source box (`#ntSrc`, `.ntsrc`) holding the same message; a whole HTML document pasted there comes back into the editor as its body only (`ntBodyOnly`: no head, style or script) and is sent the same way. **BAND** (`supabase/functions/band`, deployed; comms.js from `const BAND=` down): Flagstick registers ONE
  app on developers.band.us (redirect domain `app.flagstickhub.com`) — its client id and secret are the house `band` row in `integrations`
  (the portal's API keys card; `integrations` takes provider 'band' for the house only). An organization connects **its own** BAND account on
  Settings → Communications (the BAND card): **Connect BAND** opens `auth.band.us/oauth2/authorize` in a popup with `redirect_uri` =
  `https://app.<domain>/?bandcb=1` (`bandRedirectURI`; the hub's own origin in local / file mode), the landing page (`BAND_CB` → `bandCallbackPage`
  from boot) posts the code to the hub window (`postMessage {bandcb, code}`) and closes, the hub calls `connect` → the function swaps the code
  for the token (`GET auth.band.us/oauth2/token`, Basic client_id:client_secret; the token lives ≈10 years, no refresh call documented), reads
  the profile and the account's bands (`openapi.band.us/v2.1/bands`) → `bandPickDrawer` → `choose` checks `v2/band/permissions` for `posting`
  (a band's leader decides who writes) and stores band_key / band_name on the organization's `band` row (scope tenant, org; `label` = the
  band). **Paste a token** takes the token My Apps → "Connect BAND account" gives the app's owner. `post` = `POST v2.2/band/post/create`
  {access_token, band_key, content, do_push}; a 10401 marks the row failed ("connect again"). `BAND.st` (`bandLoad`, `bandOn()` = connected
  with a band) gates the composer's box. The fake: `_band` (code 'code-ok' / a 'tok-…' token connect as Jordan Lee with two bands, writing
  allowed in Golf Club only; posts in `fdb.band_posts`), provider 'band' in `_integ`. `tests/test_notices.py` runs the connect through the
  popup message, the pick, and a notice on all three channels. Not built: BAND's photo upload (the post is text; pictures stay in the e-mail),
  a refresh of the token (BAND documents none), reading replies from the band.
- **Who an e-mail is from, and where replies go (Dec 10, 2026; the owner: "when sending an email… choose who it's from or type who it's from… a reply as address that can be
  manually typed in. For instance, if Reese Carson uses my login to set up this tournament, he can send it as himself with his custom email as the reply as address"):** notices.js
  `mailFromChoices()` (the login · every filled board seat with its roles and the person's e-mail as the reply address · senders typed on this device before, localStorage
  `fs_mailfrom_<tenant>_<org>` through `mailFromRemember` · *Someone else — type who it is from*), `mailFromHTML(sig, idp, {compact})` / `mailFromWire` / `mailFromRead` = the one set of
  fields: **Who it is from**, Name, Title, (Phone, the e-mail shown in the signature), **Replies go to** (any address, checked for shape; blank = the organization's usual reply
  address). `sig.replyTo` rides the signature object (so the `notices` row keeps it, no schema change) and goes to the `mail` function as **`reply_to`** on a single send and on
  `broadcast` (function v9, deployed: it wins over the organization's `mail_settings.reply_to`; a malformed one is refused). The message still leaves from the organization's own
  sender — only the signature and the reply address change. A message always STARTS as the login; a sender used before is one pick away, never the default. Where: the Communications
  hub's composer (`ntSignatureDrawer`, now "Who the e-mail is from"; the footer line reads "Signed … · replies go to …") and the tournament's **E-mail pairings & rules** drawer
  (`emailFieldDrawer`, the fields inline, `fmF*`; the confirm names the sender and the reply address). **The test goes to the reply address** when one is typed (Send to me / "Send a
  test to reese@…") — the person really sending it. `tests/test_notices.py`, `tests/test_rules.py`. Not built: a different From name or address per message (Microsoft 365 shows the
  mailbox's own name whatever is sent), a reply address on statements, invites or the other system e-mails.
- **Delivery tracking on the Communications hub (Dec 1, 2026; the owner: "some kind of email tracking to see how many have been delivered, how
  many got rejected, etc."):** `notice-tracking.sql` (applied) — table **`notice_recipients`** (one row per recipient of a notice's e-mail:
  status sent · failed · delivered · bounced · complained, `error`, Resend's `message_id`, `opens` / `opened_at`; RLS `can_org` to read, the
  functions write). The hub names the notice before sending (`nid` in `ntComposer`, `mailBroadcast(to,b,noticeId)` → `notice_id`); the `mail`
  function's `broadcast` inserts the rows, puts a **tracking pixel** in every message (`mail-open?n=<notice>&r=<row>`, the `mail-open` function,
  no JWT: a 1×1 GIF that counts the open — a floor, since mail apps that block pictures never load it), keeps Resend's message ids, and marks
  refusals `failed`. **Bounces**: a Resend sender's come through **`mail-events`** (no JWT; Resend's Svix-signed webhook — the secret is
  `fs_settings` 'mail'.`resend_webhook_secret` or `RESEND_WEBHOOK_SECRET`; email.delivered / bounced / complained / opened by message id); a
  Microsoft 365 sender's are non-delivery reports in the sending mailbox — the `mail` function's **`bounces`** action
  `{tenant, org, notice_id}` reads the inbox since the notice went out through Graph (**the Azure app needs the application permission
  Mail.Read** with admin consent, on top of Mail.Send), matches the addresses in "Undeliverable…" reports to the notice's recipients and marks
  them bounced. notices.js: `ntDelivLoad` (aggregates per notice for the log line: "48 e-mailed · 2 bounced · 19 opened", `ntDelivText`),
  `ntDelivRows` + the **Delivery** card on a read-again (every recipient with a chip and their opens, **Check for bounces**). Delivered is
  confirmed only on Resend; on Microsoft 365 the figures are handed-to-the-mailer minus what came back. The fake: broadcast rows with the
  pixel, `bounces` marks an address containing "ndr"; `tests/test_notices.py` covers the rows, the panel, a bounce and the log line.
- **API keys entered in the software (Dec 1, 2026; the owner: "all the email integrations for Flagstick and for each MGA hub or club itself
  needs the ability to throw API keys into the software itself… I also don't want to set up render variables for every single club whenever
  they onboard"):** `integrations-setup.sql` (applied) — table **`integrations`** (scope `'flagstick'` | a tenant slug, org, provider
  resend | twilio | m365, `data` jsonb = the secret, `label` masked, `status` ok | failed, `message`, `checked_at`; **no policies, the
  service role only**) and `sms_numbers.account_sid` (the Twilio account that holds a number). The Edge Function **`integrations`** (JWT;
  `list` / `set` / `test` / `clear`) stores a key and **checks it live** (Resend GET /domains, Twilio GET the account, a Microsoft
  client-credentials token), answering the hub only the masked label and the status. Resolution in `mail`: a Resend key = the
  organization's own row → the club's → Flagstick's house row → `RESEND_API_KEY`; an M365 secret = the organization's m365 row → the
  legacy `mail_settings.m365_secret` (the hub no longer writes that column: `mailModeDrawer` saves the secret through the function, which
  also writes the ids onto `mail_settings` and nulls the column). In `sms`: a club's own Twilio row → Flagstick's → `TWILIO_*`;
  `credsForNumber(n)` picks the account whose SID is the number's `account_sid`; `sms-inbound` tries the number's account token, then
  Flagstick's, then the secret. UI: the portal's Communications page leads with an **API keys** card (Resend, Twilio: Enter / Change,
  status chip, the provider's message — `integKeyDrawer` in comms.js, shared with the hub); a club's Communications page has a **Twilio
  account** line (Flagstick's, nothing to set up · Use our own Twilio account); the e-mail settings drawer's own-domain branch has
  **Mailer** (Flagstick's mailer · Use our own Resend account) and the M365 secret is checked on Save. `INTEG` state, `integLoad` rides
  `mailLoadAll`. The fake emulates the function (`_integ`: a key saying "bad" fails) and the resolution; `tests/test_comms.py` §7.
  **The house e-mail is Flagstick's Microsoft 365, and every club picks O365 / Resend / the house** (the owner, the same day: "house email
  needs to be office 365 not resend. All clubs can chose either O365/Resend/Or Flagstick House email"): `fs_settings` 'mail' carries
  `provider` ('m365' | 'resend'), `mailbox`, `m365_tenant`, `m365_client`; the secret is the integrations row scope 'flagstick' / m365
  (the portal's House e-mail drawer saves the ids and the secret through `integrations set`, which writes the ids onto the setting when
  there is no tenant and checks the sign-in). `mail` sends a house message through Graph (`viaM365(H, true)`) when the house provider is
  m365, else Resend as before; the hub's e-mail settings seg reads **Flagstick house e-mail · (The club's domain) · Our Microsoft 365 ·
  Resend — our own domain** (stored as before: mode 'own' + provider), and the Communications page names the house mailer
  (`INTEG.houseMail` from `integrations list`). **Every Edge Function is syntax-checked by `build.sh`** (esbuild → node --check): a
  TypeScript error means the function never boots and every call answers 503 ("Failed to send a request to the Edge Function") — a
  duplicate `const c` in `sms` did exactly that on Dec 1.
  **Invites go out as our own e-mail, through the house sender** (the owner, Dec 1: "the email sender for team invites should route
  through the flagstick house account"): `admin-users` `invite` no longer calls `inviteUserByEmail` (Supabase's SMTP); it makes the link
  with `auth.admin.generateLink({type:'invite'})` and sends a branded message through the `mail` function with the caller's JWT —
  tenant '' (the house: Microsoft 365) for a Flagstick admin (the Team page and staff logins made in the portal), the club's sender for a
  club's staff, the organization's sender for a board administrator (`mailOrg`); if `mail` answers an error, Supabase's own invite goes
  out instead and the answer carries `sent:'supabase'` + `mailErr`, which `loginResult` shows. The fake's invite records the message. **The link is ours too**: `<redirect>#invite=<hashed_token>` — the hub's `authLanding` verifies it with `verifyOtp({type:'invite'})`
  and shows the password screen. GoTrue's own `action_link` redirect was tried first and landed on `localhost:3000`: an address not on the
  project's redirect allow-list falls back to the Site URL, which the project never had set. **A password reset is our e-mail too** (the owner, Dec 1: "The reset password link is coming from the supabase email as well as its just going to
local host"): `admin-users` `reset {user_id|email, tenant?, admin?, redirect}` — a recovery token from `generateLink`, the link `<redirect>#reset=<hash>`,
the same senders and look as the invite (subject "Reset your password for …", button "Choose a new password", one hour); `authLanding` verifies
`#reset=` with `verifyOtp({type:'recovery'})` and shows the password screen titled "Choose a new password". `sendReset(u, email, {tenant, redirect,
admin})` in logins.js is what every Reset button calls (the hub's staff and board login drawers, the portal's staff-login drawer); Supabase's own
`resetPasswordForEmail` only when the function is missing, and the caller is told when the house sender could not. The sign-in card still has no
"forgot password" (that needs a no-JWT path; a board member asks their administrator). **Resend and delete on the Team page** (the owner, the same day): a
  row that never signed in reads *Invited* with **Resend invite** → `admin-users` `reinvite` (a magic-link token for the existing login,
  `#reinvite=<hash>`, the same e-mail and senders; refused once they have signed in — a reset is the tool then), and the trash icon now
  **deletes the login itself** through `delete` (the auth user; `flagstick_admins` cascades), not just the team row.
- **The team's profiles and the house e-mail signature (Nov 30, 2026; the owner: "everyone should use this signature… they should be able to
  enter their profile info and copy the signature from there… a profile section"):** `flagstick_admins` carries `name`, `title`, `phone`, `photo`
  (a 256 px JPEG data URL, `photoFromFile`), `updated_at` (in `flagstick-office-setup.sql`, applied). The portal's rail ends with **My profile**
  (`vProfile`: photo, name, title, mobile, the login e-mail read-only, Save → the admin's own row) and the rail's footer is the person
  (`paintWho`: avatar or initials, name, title; a tap opens the profile). **The signature** (`fsSignatureHTML({name,title,email,phone})`): the
  name in Cormorant, the crest at the right (`app.flagstickhub.com/flagstick-crest.png`), a gold rule, the wordmark as text and the contact
  line (mobile · flagstickhub.com — no e-mail, the owner, Dec 1) — one table with inline styles so Gmail, Apple Mail and Outlook keep it; `signatureCard` on the
  profile and `signatureDrawer` from a Team row (Copy signature = rich clipboard through `ClipboardItem`, falling back to a selection copy;
  Copy HTML = the source) with the install notes per client (`SIG_HOW`). The Team page shows the avatar and title per person; your own row
  reads **My profile**. **Every Team row is one line: Edit profile and a ⋯ menu** (the owner, Dec 3, 2026 — three buttons in a fixed column stacked into a mess: "This looks like shit"): `popMenu(btn, items)` / `closePopMenu` (portal.js, `.pmenu` in head.html: a floating menu under the button, one open at a time, closed by a tap elsewhere, Escape or a scroll) holds Resend invite (never signed in), Reset password, Signature and Delete login (never on your own row); `teamProfileDrawer(a, done)`
  edits another member's name, title, mobile and photo on their `flagstick_admins` row (the RLS policy lets any Flagstick admin write any
  row; your own row opens My profile), and Reset password sends `sendReset` with `admin:true` and the portal address — our one-hour reset
  e-mail through the house sender. `tests/test_tenants.py` covers both. The static `site/signatures.html` was retired for this. `tests/test_tenants.py` covers the profile, the signature's
  contents and the rail footer.
- **The guided demo (Nov 24, 2026; the owner: "a button inside each tenant… right next to Open Hub, there should be a demo button… a
  guided, interactive walkthrough of the entire software… this is how we're going to sell and demo this software to each club"):**
  `src/tour.js`. The portal's client record has **Demo** beside Open hub → `openHub(t,'?demo=1')`: the hub opens signed in with the
  tour running. `tourScript()` is the script — chapters (Welcome · Membership and the month-end · Food & beverage · Golf · A
  tournament, start to finish · Member games and live scoring · Pro shops, courts and the pool · Staff and the calendar · Reports and
  the office · Wrap-up), each a list of steps `{t, say, go(), at(), qr(), link}`: `go` opens the real page (`go` / `navGo` with the
  view keys), `at` finds the element to light (`card('Statements')` = the card whose heading says so, `first('.grid')`, an id), `say` is
  the talking point, `qr` a link worth scanning (the portal as a member through `?as=`, the Grill register and the kitchen screen by
  their station tokens from `STN.rows`, the registration page, live scoring joined to a group, GameCast). A chapter names the hub it
  runs on — `club`, `assoc` (the club's first association) or `group` (its first member group, `tourOrgs()`); a step on another hub
  hops there with `?demo=go` and resumes (the position is in localStorage `fs_tour_<tenant>`; `?demo=1` starts over). The engine:
  `tourStart` / `tourGo` / `tourPaint` (finds the element for up to six seconds while a loader is in flight, scrolls to it) / `tourFrame`
  (a fixed `.tour-box` with a 9999px box-shadow follows the element every frame, pointer-events none — **the page stays live**, the
  presenter can click anything) / `tourCard` (the caption card: chapter ▾ picker, n of N, Back / Next, the QR, Esc / ← → keys);
  `render()` calls `tourAfterRender()` so a rebuilt page is re-lit. The chapter order is what changes a club's day: the floor and
  the month-end, the portal, golf out of Golf Genius, one roster, staff on the same PINs, reports. `tests/test_tour.py`.
- **Prospect tenants from the Bushwood seed** (Shady Valley Country Club, Arlington TX, `shadyvalley.flagstickhub.com`, Nov 24, 2026 — a
  full-club demo for a club on Club Essentials): `tools/demo/brands/<slug>.json` is an ordered list of literal replacements over
  `seed_bushwood.js` (club name, short, courses, city / state / zip, phone prefix, e-mail domain, TODAY) plus `must_not_remain`;
  `python3 tools/demo/run_seed.py --brand tools/demo/brands/shadyvalley.json --out tools/demo/seed-shadyvalley.json` (from `tests/`),
  then `TENANT=shadyvalley DEMO_EMAIL=… DEMO_PW=… SEED=tools/demo/seed-shadyvalley.json python3 -I tools/demo/reseed_rest.py`. The tenant
  row, the four empty `mga_hub` rows and the demo staff login (`auth.users` + `auth.identities` + `tenant_users`; the token columns
  must be `''`, not null, or GoTrue answers "Database error querying schema") are made once in SQL; Bushwood's `payment_accounts` row
  was copied so the Deluxe sandbox works there too. The Caddyshack cast stays; only the club's own names change.
- **The nonprofit demo, seeded (Dec 2, 2026; the owner: "build in demo seed data for battle of the nines. They are a non profit charity. make it fit
  accordingly"):** `tools/demo/seed_botn.js` is the `botn` tenant's own generator — a charity's year, not a club's: the 2026 Battle complete (sponsors
  by tier with the packages' seats in the field, a 108-player scramble scored on the captains' cards, the 50/50 at lunch, the gala with 22 tables,
  silent bids from 58 phones as `fund_bidders` / `fund_bids` rows, lots sold, raffles locked and drawn, the paddle raise, checkout, the tent's
  register with the day closed), the 2027 Battle in planning (sponsors pledging, TBD seats, registration open with entries waiting, RSVPs on the
  page), the CRM (companies, households, contacts with roles), the Users list with PINs, the organization's lines and treasury (the grants paid
  out), a closed survey, five notices, the calendar and the website. `run_seed.py --seed seed_botn.js --out seed-botn.json`, then `reseed_rest.py`
  with `TENANT=botn DEMO_EMAIL=demo@battleofthenines.org` — the loader now takes whatever keys a seed carries and loads the fund tables, notices and
  `org_sites` too. The demo staff login was made in SQL that day (the Shady Valley recipe). Found seeding it: the Field tab threw on a short team
  whenever the tournament also had field questions (`ansLine` on an empty seat — fixed in ui.js).
- **The demo tenant (Nov 2026):** `bushwood.flagstickhub.com` — Bushwood Country Club, a private club seeded with six months of
  activity across every module for presentations (`tools/demo/`: the generator runs inside the hub in local mode, the loader
  goes through the REST API as the demo staff login). Re-seed it from there rather than by hand. Found while seeding: group
  building hardcoded the Oak and Pecan course ids (`buildFlightGroups` / `buildGroupsFromField` / `tFlightPlan` now use the
  club's own course list and names) and the 1000-row cap above.
- **Legacy app (retired):** the original Member-Member app used to live on `main` (its history is still in git);
  its `mm_tournament` table is still in Supabase as an archive, to be dropped when that system is deprecated. The
  hub's import / Verify / two-way sync / "Retire current app" code was removed in Oct 2026. Stored documents may still carry `db.legacy`, `t.source` (`kind:'mm-app'`) and
  `t.sync` from that era; nothing reads them and `normalize()` leaves them alone.
- 2026 Member-Member: Oct 2–4. 150 players / 75 teams (Team 84, Regina & Cagle, added late as Lot 75).
- **Removed Oct 2026 (Hub sync, migration, sidebar status):** `hubSync()`, `migrateFromHub()`, the Hub-shape converters, the
  `hubRow` flag, the sidebar status line and the Switch hub / Backup / Restore buttons — the owner: "kill the sync process…
  remove the sync status… the switch hub buttons and all that kind of stuff". `tests/test_sync.py` seeds the club and
  MGA rows directly (`seed_from_main` in `_harness.py`) and covers the empty set-up card instead.
- **Built Oct 2026 (always-on live scoring, phone layout):** every tournament round and every game has an open scoring
  event from creation (see Rounds & results); `head.html` ≤640px rules stack every `.t` table (name block on top, cells
  wrap, header row = legend) except `.t.keep` / `.t.bt`, and shrink titles, KPIs and buttons.
- **Built Oct 2026 (admin links, dues collection, club calendar):** `admin-links-setup.sql` + key mode in core.js
  (see §2); associations bill dues (`duesCharges`) and the club's **Dues collection** page charges/collects them; the
  club hub opens every organization's document and shows their tournaments (calendar + fields, never their money);
  the club has no dues and no 50/50 of its own. Tests: `test_sync.py` scenario 3 (admin link end to end against the
  fake, incl. revoke), smoke checks for billing/collection and the club calendar.
- **Built Oct 2026 (pots):** games hold any number of pots (finish, skins, dots, side games scored as another game,
  by hand); small groups get Tournaments and the feature toggles; `tests/smoke.py` small-group scenario covers a
  four-pot game end to end.
- **Built Oct 2026 (game library):** `GAME_CATALOG` / `gameCatalog()` / `enabledGames()` / `catalogOf(pub)` in golfcore;
  the club hub's **Game library** page stores switches in `CLUB.games.disabled`; `gameOptions()` + `engineFrom(C,…)`
  (golf.js) drive the pickers in editEvent, editRound and editGame; events carry `game` (catalog id) plus the engine
  fields (`quotaBase`, `cap`, `matchScoring` nassau/hilo, `matchForm` foursomes, `countPattern` 123/123rot/par345/yellow).
  Teams may span groups (`eventTeams`) so post-round partner draws score. `drawPartners(ev)`: random / ABCD / snake.
- **Built Oct 2026 (formats):** `docs/formats.md` is the reference. Event fields: `format` (stroke, stableford, modstable,
  quota, parbogey, match, bestball, aggregate, scramble, shamble, foursomes, greensome, teamstable, split), `teamSize`
  1–6, `count` (balls that count), `countPattern` ('123'), `scoring`, `allow` (overrides by `allowKey`; defaults in
  `USGA_ALLOW` + `defaultAllow`). `unitOf(pub)` = strokes | points | holes | match drives every leaderboard column.
  Skins (`skinsResult`): gross/net, carry, gross-beats-net, validation by par / net par on the next hole in play order.
  **No pops on par 3s** (`noPar3` on Golf events and tournament rounds; in a small group's game it is **per competition**,
  `pot.rules.noPar3`, carried by `potComp` → `COMP_KEYS` → `compPub`; the same checkbox in editEvent, editRound and on each
  competition card in the game designer): `strokesAt(pub,c,set,h,ph)` in golfcore is the one place per-hole strokes come
  from (boards, skins, matches, team nets, printed cards, the phones). With the switch a par 3 never gives or takes a
  stroke — the stroke is **lost**, not moved (the owner: "they lose them is the proper way"); every other hole keeps
  its classic 18-hole allocation (`strokesOn`). Plus handicaps the same way: a stroke given back on a par 3 is not given back. Index
  inputs take a leading + everywhere (`parseIndex`); the two in-table index boxes use the full keyboard for it.
  **Points per score are adjustable** (`points:{[fmt]:{'-3'..'2'}}` on events, rounds and `pot.rules.points`; `PTS` holds the
  standard tables, `pointsTable(pub,fmt)` the one in force, `pointsEditor`/`readPoints` in golf.js draw and read the six
  boxes; only a table that differs from the standard is stored; `COMP_KEYS` carries it to the phones).
- **Built Oct 2026 (step 3, small groups):** Games, payouts by finish and skins, live scoring through golf events,
  season/quarter Ledger with settle-ups, a group dashboard; the Members page without dues for groups.
- **Built Oct 2026 (step 1):** per-organization rows, the club directory + memberships, path routing, the picker,
  the Organizations page (create associations / small groups, archive), the club-side roster import (member number →
  Golf Genius ID → GHIN → email → name; name-only matches that disagree on an identifier are decided by hand), and the
- **Decided for the club hub (Oct 2026):** the club owns the master roster, seeded from the MGA list, then grown by
  importing the club software's export (merge duplicates by member number → GHIN → email → name, create the rest).
  Sign-in stays the single shared board login for now (it is master access to every tier); **admin links** give a
  small group's organizer their own hub without it; individual sign-in (Microsoft 365 / SSO / email) and per-tier
  visibility rules come later. The club charges no dues and runs no 50/50 of its own; associations' dues are
  collected by the club on their behalf (Dues collection) and credited to the association. Associations keep their own treasury; what
  the club may see of association finances is decided when access levels exist. One club for now; the club becomes
  a tenant in a master system later — don't hardcode WCCC where a setting will do. Small groups get a season ledger
  of money games (who is up or down, by how much).
- Not built / ideas: individual sign-in; Golf Genius replacement features (registration, pairings/tee sheets,
  scoring formats, GHIN posting); real bank-statement format test for Treasury.

### Git
- Repo: `github.com/elevatesystemsinc/mga-app`. Work on **`main`**; confirm with `git branch --show-current` before
  committing. Always push explicitly: `git push origin main`. **No side branches or pull requests unless the owner asks** (Nov 20, 2026:
  "stop building on side branches, I'll tell you when") — Render deploys only `main`, so work on a branch is invisible to him. Touch `Hub` only for a season bug fix, and port the
  same fix here. Commit messages: say what changed ("Calcutta: split Results and Payouts tabs"), not "update".

## 7. Working with the owner

Zach is technical and direct. Build, test, then report briefly what changed and how it was verified. Be honest
about uncertainty and limitations; don't re-suggest approaches he has rejected. When a request is ambiguous and the
answer changes what you'd build, ask one question first (he has said "let's talk it through before you make a
change" for bigger shifts). Ask before adding scope. Don't over-explain basics.
