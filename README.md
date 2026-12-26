# Club Hub

The hub for Walnut Creek Country Club and the organizations inside it. It began as the MGA Hub
(members, board, every tournament with its meals, events, field, sponsors and budget, the season budget,
the Calcutta, check-in, the 50/50 drawing, live scoring) and is growing into a club-wide hub with three tiers:
the **club** (master member directory, club-run tournaments), **associations** (MGA, LGA, SMGA — each with its
own hub) and **small groups** (a roster, games with entry fees and payouts, live scoring, a money-game ledger).

One static `index.html` (plus the cashier, check-in and scoring pages), Supabase, Render. The hub keeps its
own table (`mga_hub`), one row per organization.


The product is **Flagstick** (golf software), and its crest is the only logo in the app: the white-and-gold crest leads the
sidebar on every hub and the scoring, cashier and check-in pages; the navy-and-gold crest marks every organization card
and row, the login card and the picker; printed scorecards, PDFs and the drawing overlays carry it too. The hub you are
in is named in words beneath the mark.

Flagstick serves many clubs from one installation: each client has its own address (`<club>.flagstickhub.com`), its own
logins and the modules its subscription turns on. Golf management is the package (everything in this guide); Club
management, member billing and point of sale are the coming tier, switched on per client in Flagstick's portal at
app.flagstickhub.com. A club's **staff** logins see the whole club and invite **board** logins for each association from
the club hub's Logins page; a board login sees its own organization only. See `docs/tenancy.md`.

## A side game in your cart (Wolf, Hammer, Banker, Flip, Round robin)
On the scoring page, once your group of three to five has joined, the hole screen asks whether you are playing a game in your cart.
**Set up** takes who you are, the game, net or gross, and whether birdies double the hole (gross birdies or net birdies; an eagle
triples, and the losing side's own birdie shaves the layer off). **Hammer** is Wolf with a hammer: once the sides are set either side
can throw it; accept it and the hole doubles and the hammer passes to you; hammered back, it doubles again; decline it and your side
forfeits the hole at the bet before it (the winners' birdie still counts unless you birdied too). **Banker**: one player banks the hole
and plays each of the others one-on-one. On every tee the banker names the range for the hole, inside the game's allowable range ($1 to
$100 by default, bets in $5 steps), and each of the others steps their bet through the amounts in it on the strip (a bet nobody names is
the bottom of the range); the hole settles from the scores, net zero; win the hole outright and the bank is yours (or let it rotate with
the tee order), or tap *change* to hand it to someone; if two players beat the banker with the same score the bank is tied, and the
next tee draws for it on the phone (or the cart taps who takes it). **Flip**: call each player's coin on the tee — heads play heads, tails play tails,
best ball, whatever the split (the smaller side shares the larger side's stakes); every coin the same and it is everyone for themselves,
low ball takes the stake from each, one tie all tie. **Round robin** (four players): two against two, best ball — and the low total too if you like, each worth the stake — with
partners drawn on the phone and switched every 6 holes (every pairing once) or every 3 (every pairing twice, never the same partners
twice running); **Draw again** if the cart wants another shuffle. Paid per hole, or each robin is a match: the pair ahead on holes at
the end of the stretch takes the denomination, all square is a push (a birdie hole counts two when birdies double). In a four-man cart Wolf and Hammer name one figure ($5 a player, two against two; a lone wolf plays the three of them for $15). **Wolf**: net or gross, the money per hole for the smaller and the larger side (a 6-4 wolf: two against three is $6 and $4 each,
$12 a side; a lone wolf against three plays for $12) and the tee order. Every hole then names the wolf, takes the pick — a partner or
**Lone wolf** for 1x, 2x or 3x — and settles the hole from the scores you are already entering, net zero every time; a tie is a push.
At the 16th hole the cart is asked about **Big Lou**: from there the player most down is the wolf and names the dollar amount on each hole before anyone hits — the only time the amount changes. A tie for most down is drawn at random on the phone, or the cart taps who it is. The
game's tab is the ledger. Every phone in the cart sees the same game — a second phone only says who it is — and the hub's game page
shows each cart's money.

## The organization's website

Every hub can publish a public page — the MGA's at www.wcccmga.org, or always at `wccc.flagstickhub.com/mga/site`. **Settings → Website**:
turn it on, copy the address, name your own domain (the DNS note is on the card), write the tagline and the welcome, and choose what shows:
the board (every filled seat on the Board page, by role), Next up and the year calendar (your tournaments — with the sign-up link while a
tournament's registration is open —, plus any meetings or socials you add under Other dates), documents (upload the bylaws, the code of
conduct, the directory; anything uploaded here is public), the members as first and last names only (off unless you turn it on), and Join
(the new-member registration link with this season's dues, and the BAND invite). The page follows the hub: fill a seat or date a tournament
and it is there a moment later. Nothing else about a member is ever on it.

## Season points — the Top 50

An association's **Members** page has a second tab, **Top 50** (the number follows your rules). It ranks every member by season points:
so many for each tournament played, so many for a win, so many for each membership meeting — set under **Rules**, with how many qualify.
**Import from Golf Genius** takes either file Golf Genius exports: an event's golfer spreadsheet (the roster becomes an event worth its
points to everyone on it, matched by GHIN, e-mail, then name; tick *members only* to leave guests out) or the season points standings
(the totals per player, matched by name, two Golf Genius profiles combined). Anything that does not match is linked by hand from the list. From the export's
date on, the hub counts its own tournaments (everyone in the field of a played tournament, the winners once the results are final) and the
meetings you record (**Record a meeting**: the date and who signed in). Tap a player for where the points came from, or to adjust them with
a reason. The website gets a **Top 50** tab with the same list (names and figures only) when that section is on under Settings → Website.

## Player registration
A tournament's Field tab has **Player registration**: open it and share the link (`register.html?k=…`). The page carries the
organization's own crest, the date, course and schedule, the entry fee, the format in plain words with the points table, the handicap
allowance and the partner differential cap, how many places pay and how, the rule sheet (Tournament details → Rule sheet) and who is
already in. A member finds their own name, adds their partners, or ticks **Need help finding a 2nd / 3rd player** and the golf shop pairs
them — every spot is a name or that box before Enter lights up, nobody can be entered twice. Entries become teams in the field on their
own (open spots show as *Shop pairing*). Close registration when the field is full; Turn off drops the page.

## Surveys

Every hub has a **Surveys** page. Build a survey in sections (Thursday nights, weekend tournaments, membership…) with 0–10
ratings, trade-off sliders (better food ↔ higher payouts), pick-one / pick-any questions, yes/no and written answers, with
a comment box under any question and a suggestions box at the end of each section. *From the member survey template* gives
you the full season-review survey in one click. **Open the survey** creates the private link to send out; members answer
on their phones with no sign-in. Surveys are **anonymous**: nothing about who answered is asked or stored, only the answers
and the day. The Results tab shows averages, distributions, how the sliders lean, option counts and every comment, with a
CSV export. Close the survey when you are done; the link then says so.

## Branches and sites

- `main` → **app.wcccmga.org** — the club hub, the product going forward. The club is at `/`; each organization has its
  own address: `/mga`, `/lga`, `/smga`, and `/<id>` for a small group. (Render: one Rewrite rule, `/*` → `/index.html`.)
- **hub.wcccmga.org** — the MGA's address, served from `main` as well (bare host = the MGA hub, `/club` = the club
  hub) once the Render site for that domain points at `main`. The old MGA Hub code and its data are history; nothing
  syncs with them any more.

## Organizations and members

The **club hub** keeps the **Directory** (every club member, one record each — import the club software's export, or
add people by hand) and the list of **Organizations**: associations (MGA, LGA, SMGA) and small groups, each with its
own hub. An organization's **Members** page is the club members who belong to it: add one from the directory, import
the organization's own list (club members are matched and joined; new people are added to the directory too), and keep
status, join date, notes and dues per organization. Editing a person's details anywhere updates the directory.

## Contacts (nonprofits): people, companies and households, and what they did

A nonprofit's rail has **Contacts** in place of a directory: everyone the organization knows — donors, sponsors and their people, guests,
players, vendors, volunteers — and the **companies and households** they belong to. The Walls family is a household with its family members
under it, exactly as Acme Bank is a company with its contacts; either can sponsor an event, and so can an individual on their own. A
sponsorship names its sponsor (a company, a household or a person) and its cast: the **primary contact**, the **billing contact** and the
golfers who play under it — name a seat on the sponsor's team and that golfer joins the company as one of its people, typed Golfer.
**Tags** are earned, not typed: someone who paid at an event is a donor, someone on a guest list a guest, someone in a field a player, a
company named on an expense a vendor; add your own tags on top. A person's record shows their company and role, every sponsorship they have
a part in, the events they came to with their paddle and what they paid, and the notes; a company's record shows its people, its
sponsorships with the team, what it has been paid for, and the notes. Clubs and associations keep the simpler **Companies** page below.

## Companies: sponsors, vendors, partners and their people

**Companies** sits right after the directory on the club hub, a nonprofit's hub and every association's hub — one list for the whole club.
A company has its details, a dated log of notes (calls, meetings, who said what) and its **people**: anyone on the directory can carry a
company, a **title** and **contact types** (decision maker, golfer, billing, marketing, assistant, owner, volunteer, sponsor contact — tick
all that apply) from the person editor, the company record or a spreadsheet import with Company and Title columns. When you add a sponsor to
a tournament or a fundraising event, the Company box searches the list as you type (a new name becomes a company on Save) and the Contact
box suggests that company's people; the contact you name lands on the directory as the company's sponsor contact. The company record then
shows **every sponsorship** the company has bought, across every tournament and event the hub can see — the level, what was pledged, what
has come in and whether it is paid — with this year's level and status as a chip at the top. Sponsors entered before Companies existed match
by name; one tap on *Link them* makes each a company. The Companies page filters to this year's sponsors, past sponsors and companies not
yet sponsoring, and searches by company, city or a person's name.

## Live scoring, always

Every tournament round and every small-group game has an open scoring event the moment it exists — nothing to switch
on. A tournament's rounds are suggested from its length and team size (change them under Rounds & results), the field
flows into each round's event as players sign up, and the Golf page, the scoring link and the leaderboard are ready
from day one. The sidebar and dashboards show the leaderboards of events happening today.


## GameCast

Every game and event has a **GameCast** link (the game page's Live scoring card, the Golf event page, the share step of a new
game): a page for everyone who is not scoring — the bar, the spouses, the group chat. No group ID. It shows the real course from the
air — Oak and Pecan's holes drawn on satellite imagery — with each group on the hole it is playing, a hole's story (par, yardage, who has played it and what they made), a live feed of the
moments as they come in (birdies, eagles, skins taken, the lead changing hands) and the leaderboard for each competition that is
on the live board. Follow one player and the page stays on them. `&view=tv` is the bar-screen version that cycles through the
groups. It only reads; nothing on it can touch the game. Competitions kept quiet for the call-out never appear on it.

## Rounds & results

Each tournament declares its rounds — one or more per day, each with a format (a day can be scramble on the front
and shamble on the back, the next day best ball). **Create scoring events** builds the live-scoring events from the
field in one click, teams and all; later days copy the first day's flights, and groups can be copied too. **Results**
total every round per team or player, overall and by flight, print to a branded **results sheet (PDF)**, and can be
sent to the Calcutta as finishes. **Flights** are set once per tournament by combined Handicap Index (with the optional
partner handicap differential cap, e.g. 10 strokes: a +2 and a 12 play as +2 and 8) and pushed to every round; day one
groups are built by handicap, later days **paired by the standings** (leaders off last with tee times, on hole 1 for a
shotgun), and every group stays editable. Tournament
details has checkboxes for which tabs a tournament uses: the Calcutta, sponsors, meals, checklist and the 50/50 drawing
are optional; registration, check-in and rounds are always there.

## Game library

The club hub's **Game library** lists every game the hub can score — stroke play, maximum score, Stableford and modified,
quota and Chicago, par/bogey, singles, Nassau, four-ball, Hi-Lo and foursomes match play, best ball of any size,
aggregate, 1-2-3, cha-cha-cha, 1-2-3 by par, yellow ball, shamble, team Stableford, scramble and Florida scramble,
foursomes, greensome, Chapman, a front/back split, and the side games (skins, dots, closest to the pin, long drive,
low gross/net pots, blind-draw partners, hole-in-one) plus random, ABCD and balanced partner draws — and lets the club
switch any of them off for its associations and small groups. **Draw partners** on an event (or a game) draws teams
before or after the round.

## Formats

Scoring events (and small-group games) support stroke play, Stableford, modified Stableford, quota, par/bogey, singles
and four-ball match play, best ball (any 1 to size−1 balls of a 2- to 6-player team, or 1-2-3), aggregate, scramble
(2–6 players), shamble, foursomes, greensome/Chapman, team Stableford, and a front/back split. Allowances default to
the USGA tables (club defaults where the USGA has none) and are editable per event. `docs/formats.md` spells out every
format's team score and handicap math, with worked examples.

## Small groups

**Setting up a game.** New game opens the designer with the last game's day already filled in (name, course, tee, tee
time, house rules) and its competitions as a starting point, and nobody in it. *Who's in*: type a name — the search looks
across the whole club directory, the group's own members first — and tap to add; guests by name. Change, add or remove
competitions, set the entries and the payout split, tick who is in which pot, save. The game page then carries the
scoring link with Copy, the leaderboard screen and GameCast, the groups with their IDs, and the sheet images for the
group chat.

**Just a cart game.** Five of you, nothing in the pots, playing banker (or wolf, hammer, flip, a round robin) in the cart:
save the game with no competitions and it is a cart game. It has no competitions, up to five play as one group under one
Group ID, and the phones do the rest — the first one to join is asked "Playing a game in your cart?", picks the game, who
they are, the stakes and the order, and every other phone in the cart picks it up. The money settles hole by hole on the
phones and shows on the game page under *Side games in the carts*; there is nothing to pay out from the hub and no Finish
tab on the phones. Add a competition from Design and it becomes an ordinary game.

A small group's hub is the regular game, and small tournaments when it wants them (the same Tournaments page as an
association, with the Calcutta, meals and the rest switched on per tournament).

**Designing a game.** One screen: the day (date, course, tee time, whether money changes hands before or after the
round, pot or net settlement), the **competitions**, and who's in. A game can run any number of competitions on the
same scores, each with its own entry, its own players and its own payout: stroke play paying three places, a best
ball paying two with partners **drawn after the round**, skins, dots, closest to the pin… Team competitions set how
the partners come about: picked by hand, drawn before the round, or drawn after it. **Skins** is one pot for the day
divided by the skins won: a tied hole is nobody's, and a skin that fails validation is lost. Gross or net,
gross-beats-net and the validation standard on the next hole (par, net par, bogey or net bogey) are each a switch;
a per-hole format (the pot split over 18 holes, ties carrying forward) is there for groups that play it that way.
Skins stay off the screen during the round unless you switch "announce live" on; afterwards **Call out the skins**
walks the cards one hole per tap, a skin stays pending until its validation hole comes up, and a failed validation
flashes "Didn't validate" before that hole's result. Every other competition has its own **Show on the live
leaderboard** switch in the designer, and the live scoring page shows one board per competition that is switched on
(dots are tallied by hand and never show). Removing a player, from the game page or the designer, takes them out
of every competition, the scoring event, the leaderboard and live scoring, scores and all. Games are deleted from the designer; deleting a scoring event
that belongs to a game or a tournament round removes that game or round with it. A game plays **full handicaps, 100% across the board** unless the designer switches to the USGA allowances.

**The players finish the game themselves.** On the live scoring page, anyone who has joined with a group ID gets a
**Finish** tab for a game, and walks the room through it in order: **Close scoring** (shows whose cards are complete;
after it nobody can change a score), **Call out the skins** (the same hole-by-hole reveal, with the validations),
**Draw the partners** (random, A-B-C by handicap or snake; saved before the reveal), **The winners** (every competition's
result and what it pays, computed from the cards by the competition's own rules — a tap records exactly what is shown,
nothing can be edited there) and **Who's owed what** (in, out and net per player; who pays whom when the game settles
net). Every phone in the game sees the same steps, a step can only be taken once, and the hub picks it all up — the
event closed, the teams, the skins called out, the payouts in the game and the ledger — the next time the game page is
open, marked "from the course by Group …". Reopen scoring in the hub takes it back. Dots and winners entered by hand
stay in the hub. The **who's-in grid** ticks every player into every competition
they want, so nine can be in the skins while eight play the team game. A new game starts from the last one.

**On the day.** Everyone plays their own ball; every competition is scored live from those cards. A team competition
whose partners are not drawn yet shows individual standings until the **drawing**: a full-screen stage that draws
with real randomness, saves the result first, then reveals the teams one at a time. A competition can be added at any point, even after you have teed off: Design, add it, pick the teams ("Teams =
the groups" for a group-against-group challenge) and the standings pick up the scores already on the cards. Two
team matches are built for exactly that: the **Waltz** (front, back and 18, each bet going to the side with
the lower total of its counted balls; you choose how the balls count hole by hole — 1-2-3, 2-3-4, 3-2-1 or 4-3-2
repeating every three holes, 1-2 or 2-1 every two, with every ball counting on 9 and 18 if you want it — and the board shows each side's
total to par for the front, the back and the 18) and a plain **team Nassau** on best ball. Set what each segment is worth per player and the match is settled segment by
segment. **Groups & handicaps** on the game page: move players between groups, set each group's starting hole or tee time,
pick a player's tee box, and type an index for the day where it differs from the directory. Course and playing
handicaps update on the spot, and the same card works mid-round: correct an index on the 7th tee and the standings,
the leaderboard and every phone scoring the round pick it up within half a minute, no reload needed. The **settlement** shows what
each player put in, pulled out and nets, and for net settlement the fewest payments that square it. The **game sheet
PDF** carries the competitions and denominations, the teams when they are known, and the groups as they play with
each player's strokes. The **Ledger** shows who is up or down for the season or any quarter, with a one-click
settle-up.

**Admin links.** A small group (or an association) can be run without the board password: in the club hub, open the
organization under Organizations and create an **admin link** (`app.wcccmga.org/misfits#key=…`). Whoever opens it gets
that organization's hub — its games, tournaments, members and live scoring — and sees the club directory (they can add
people to it, not change them). Nothing else in the club is reachable with the link, it works on the device it was
opened on until "Leave this hub", and the club can revoke it at any time. Run `admin-links-setup.sql` once to turn
this on.

## Dues collected by the club

The club charges no dues of its own. An association sets its dues (Members → Dues settings), and new members are
billed automatically; **Bill dues** bills everyone who still owes (full year or an installment). Each bill goes to the
club hub's **Dues collection** page: the club exports the open charges for its billing software (or ticks them off
one by one), marks them *on account*, and when the money is in marks them *collected* — that records the payment on
the member in the association's books, credited to the association. The club's own budget and treasury never count it.

## Member accounts (billing)

Flagstick is the club's billing system: each club bills its own members (Flagstick bills the club). It lives in the club
hub under **Member accounts** (staff logins only, once the billing module is on).

- **Billing setup**: membership classes (Full, Social, Junior…) with what each is charged — monthly, quarterly or yearly —
  and a food & beverage minimum; the items the club bills with their revenue account and whether sales tax and the service
  charge apply; the rates; statement rules (due days, finance charge, late fee, the message on statements). Give each
  member a class and a billing status (active, leave of absence, suspended, resigned) in the Directory.
- **Run monthly billing** posts every class charge due that month to every billable member, prorated by the day for a
  mid-month join or resignation, plus unspent minimums for the period that just closed. Running a month twice posts nothing
  twice.
- **Accounts**: dues put on account from Dues collection land here; the office posts charges by hand (the item picker adds
  tax and service charge), records payments (card, check, ACH, cash) and credits; a mistake is **voided with a reason**,
  never deleted. The list shows who owes, who is **past due** (31–60, 61–90, 90+ by oldest-first settlement), credits, this
  month's charges and receipts; search by name, member number or e-mail; **Export balances** with aging.
- **Run statements** first posts the finance charge and late fee on what stayed past due, then closes the period for
  everyone with a balance or activity, keeps each statement on the member's account, downloads one PDF with a branded page
  per member, and can **e-mail** each statement and **charge autopay** cards on file.
- **GL export**: a month's journal (receivables, revenue by item, service charge, sales tax, cash, credits) as CSV for the
  bookkeeper.
- **The member portal** (`member.html` on the club's address): a member signs in with a one-time e-mail link — the e-mail
  the club has on file — and sees their balance, activity and statements (PDF). With online payments switched on in
  Billing setup, members **pay online** by card or bank account straight into the club's own merchant account, and can turn
  on **autopay** so each statement is paid for them. Flagstick never holds the money. **Payments are processed by Deluxe** on the
  club's own merchant account, set up through Trinity Merchant Group: the card or bank account is entered in Deluxe's secure form inside
  the portal (never on a Flagstick page), the payment posts to the account at once, refunds post back, and the office can charge a card
  on file. The same card sheet sits behind the registers' Card button and a fundraising checkout.
- **The member's wallet**: on the portal a member keeps any number of cards and bank accounts (in Deluxe's vault, never on Flagstick),
  names them, picks a default, pays an open statement or any amount in one tap from a saved method, and turns **autopay** on so each
  statement's balance is paid from the default. Each month's statement shows its closing balance, due date and whether it is paid.
  **Every member gets a login**: Member accounts → *Invite to the portal* e-mails the link to everyone with an e-mail who has not signed
  in yet (sign-in is a one-time e-mail link, no password). Staff open **View portal as member** from a member's account page to see the
  portal exactly as that member sees it, and can pay, save a card or set autopay on the member's behalf from there.

## Point of sale

**Point of sale** (staff, with the module on) is the register for the grill, the halfway house and the pro shop: pick
the outlet, tap the products (or an open item), pick the member or a walk-in, add a tip, and close the ticket **to the
member's account** — one line on their statement with tax and service charge broken out — or as cash or card. Tickets can
be held and picked up again, voided with a reason (the account charge goes with it), and the day's tickets export to CSV.
Setup holds the outlets and products with prices, categories, tax and service flags and stock counts (CSV import).

## The restaurant floor: registers, servers, the kitchen

Set up each restaurant in **Settings → Food & beverage**: its prep stations (Kitchen, Grill line, Bar…), its tables
("1-12, Patio 1-6, Bar"), its menus, and for every item where it fires — a salad to the kitchen, a steak to the grill
line, a drink rung at the bar nowhere. Add the servers, bartenders and managers with a PIN each. Then make a **register
station** for every device at a register and an **expo screen** for every kitchen display: each gets its own link, opened
once on that device, which stays signed in (the link stays behind the station's **Link** button if a device needs it
again; revoke the station if a device is lost). Bartenders never see the hub: the station shows a PIN pad, then the floor
(their own tables green, the rest gold, tabs by name), then the check — tap items, **Send** fires each course to the right
kitchen screen, **Pay** charges the member's account (name or number), or cash / card. Every food & beverage check carries the
club's service charge (18% unless Settings → Food & beverage says otherwise), and no tip is asked for on the screen: a check
charged to an account or a card prints a slip with Additional tip, Total and Signature lines, sits on the floor under **Slips
out**, and the server closes it out with the tip that was written — an account tip lands on the member's charge. A
manager's PIN is needed to leave the station, and to void a check; a manager's **Closed today** lists the day's closed
checks (or any earlier day) with **Reopen** — the payments are cleared, an account charge is voided, and the check goes
back on the floor to be changed and paid again; the hub's Tickets page has the same Reopen on every ticket.
Every check carries a number, printed large on the slip ("CHECK 1027-0143") with a small QR beneath it. At the end of the
night the signed slips go through a document scanner, and **Daily close-out** (under Food & beverage) takes the scanner's
PDF or phone photos: each page is read, matched to its check and stored against the payment and the member's charge, so
the account page and the member portal show the signed slip beside the digital one. The page lists slips scanned against
slips expected, anything still open or out for a tip, tips by server with the ones over the club's limit flagged, the
cash drawer against the count, and voids. **Close the day** records it and locks it: nothing on that day can be reopened,
voided or re-tipped from a station, and the hub asks for a manager's PIN. The close-out PDF is what the paper stack is
stapled to. The kitchen screen shows every fired course for its
station with the table, the server and the minutes elapsed; **Bump** clears it. The golf shop works the same way from
**Settings → Shops** (a golf shop and a racket sports shop each sit under their own rail section), without tables or kitchens.

On a member's account page every charge has a **Receipt** button (the register's own ticket when it came from one) and a live
charge has **Adjust**: say what it should have been and why, and the difference posts as a credit or a further charge against it;
the original line is never rewritten.

**Starting a menu.** Menus & products → **Add from the library** drops a whole club menu into a restaurant — starters, salads,
sandwiches and burgers, entrées, kids, desserts, breakfast, the turn, beer, wine, cocktails, spirits, soft drinks — every item
with its modifiers (temperature, sides, add-ons, pours) and its course, fired to the right kitchen station (made on the spot if
the restaurant has none). The golf shop gets balls, gloves and apparel with sizes, shoes, accessories, bags, green fees and
carts, lessons and fittings, club repair; the racket shop gets balls, rackets and paddles, stringing with string and tension
choices, rentals, lessons and apparel. Untick what you don't sell; prices are a starting point and every item is an ordinary
product afterwards. Items you already have are skipped.

On the check: items with **modifiers** (temperature, add-ons with their prices — set on the product), **seats**, and
**courses** — starters go with the order, mains and dessert hold until the server fires them. **Pay** takes the whole check,
an even split, a seat, or picked items, each with its own tip and its own method, until the check is covered. A check can
be **transferred** to another server. A manager sees the **shift numbers** at the station; the hub's Tickets page has the
shift report per outlet (sales, payment types, tips by server, voids, items) as a branded PDF.

## Bookings

**Bookings** (staff, with the module on) is the tee sheet and every other sheet: tennis and pickleball courts, the pool,
lessons by instructor, rooms. Each facility has its hours, slot length, how many per slot (players per tee time), how far
ahead members may book, whether members may book it at all, and a fee that goes on the member's account. Staff book on
the sheet, check people in, cancel, and print the day's sheet. Members book from the **member portal** inside the same
rules — the next days, open and taken slots, their own bookings with Cancel.

## Settings: your own brand on everything that goes out

Every hub — the club and each association — has **Settings**. **Branding:** upload your logo and it replaces the Flagstick
crest on statements, receipts, the tee sheet, results sheets, game sheets, printed scorecards, e-mails and the member
portal; an association can carry its own logo, otherwise the club's. **Outgoing e-mail:** statements and receipts come
from your own address (the MGA from wcccmga.org, the club from its own domain), either through Flagstick's mailer once
your domain is verified, or straight out of your own Microsoft 365 mailbox through an app registration you control.
The club's Settings also gathers the setup of each module: restaurants (Creekside Grill, Nines Bistro…) and the golf
shop, billing, facilities, the game library.

## The club calendar

The club's Tournaments page and dashboard also list every association's and small group's tournaments — name, dates,
field size and status, with a button into that organization's hub. Their budgets and money stay in their own hubs.

First time on a database the club hub offers **Set up the club**: an empty directory with the three associations
registered; the roster is then imported from the Directory page.

Both use the same Supabase project. Render serves the `public/` folder that `build.sh` writes (never the rest of the
repository); the built pages are committed, so a push is a deploy (see `CLAUDE.md` for the build).

## Supabase (same project)

SQL Editor → run `hub-setup.sql` (creates `public.mga_hub` with RLS and realtime), `calcutta-setup.sql`
(cashier and check-in links), `golf-setup.sql` (live scoring), `admin-links-setup.sql` (admin links for small
groups and associations) and `wrap-setup.sql` (the Finish tab: games wrapped up from the course). The hub signs in with the shared board login; admin links work without it.

## Staying up to date

`version.json` is written by every build. The hub, cashier and scoring pages check it about once a minute
and reload themselves when a newer build is live — only at a safe moment (nothing unsaved, no editor or
sale panel open, not mid-typing; the scoring page waits for its offline queue to empty). Upload
`version.json` along with the pages each time.

## Working together

Several board members can use the hub at the same time. Every save is checked against the latest
server copy (a revision number inside the record); if someone else saved in between, the hub fetches
their version, merges it with yours item by item — tournaments, lots, bidders, members, ledger lines are
matched by id — and saves the combined result. Changes to different things never collide; if two people
change the very same field, the later edit wins. Incoming changes merge into the records on your screen in place
— even with an editor open — so you see others' work live, your typing and scroll position are kept, and
nothing you're editing is lost. Edits made while a save is still uploading go up right after. Only real edits are saved: browsing, opening
records and the background sync checks never write anything, so nobody else's screen updates unless
something actually changed. No setup needed.

## 50/50 Drawing

Each tournament has a **50/50 Drawing** tab. **Upload** the "All tickets sold" export (CSV or Excel): tickets are
tournament + ticket number (numbers restart each tournament); tickets sold by hand without a number are included
and identified by their sheet row. Players are identified by name — email and phone are ignored because they were
often the seller's. **Look-alike names** (e.g. "Nate Huneycutt" / "Nate Honeycutt") must be ruled same or different
before **locking**, which records a SHA-256 **fingerprint** of every ticket; the list can't change after. **Open the
drawing screen** for the projector: each draw uses the browser's cryptographic random generator (every eligible
ticket equally likely) and is saved the instant it's drawn; a winner's tickets all leave the drum before the next
drawing. Voids need a written reason and stay in the log. **Official record (PDF)**: ticket list, fingerprint,
method, each drawing (random value, eligible count, winning ticket and sheet row), witness lines, tickets by player.

## Check-in

Each tournament has a **Check-in** tab (next to Field) listing every player in the field, alphabetical by last
name with letter dividers. Search a name (own name first; partners only if no one matches) or a team number;
filter Not yet / Checked in / Par 3. **Check in** marks the time; tap again to undo. Counts show checked in,
still to arrive and teams complete. **Create registration link** gives the registration table a private page
(`checkin.html`, no board password) with the same list and big buttons — several devices can check players in
at once, it keeps working through a dropped connection, and **Turn off** ends access. Uses the same Supabase
setup as the cashier link (`calcutta-setup.sql`).

## Checklist

Each tournament has a **Checklist** tab. **Start a checklist** from the 2026 Member-Member weekend checklist
(95 tasks across Pre-event, Thursday set-up and each tournament day, with the NEW / FIX marks), by copying
another tournament's checklist (tasks come over open and unassigned), or blank. Click any task to edit it,
**assign** it (type a name — board members come first, with their roles), add **notes**, or mark it done;
checkboxes work right in the list. Filter by person, Open / Done / Unassigned, or search. **Print** the whole
checklist or one person's tasks, with names in the Assigned-to column. Add days, sections and tasks anywhere.

## Calcutta (players auction)

Each tournament has a **Calcutta** tab, split into sub-tabs — **Lots**, **Bidders**, **Buyers & shares**,
**Money** (by flight, payments, expenses, cash drawer) and **Setup** (cashier link, minimum bid, buy-in,
team sheet) — with the totals and Run the auction / Export results always at the top. Lots, Bidders and Buyers & shares
each have a search box: names, paddle numbers (101 or #101), lot numbers, flights; it combines with the filters.

- **Upload team sheet:** the auction-order spreadsheet (Lot, Team, Flight, Team index…) or the team
  sheet (Player 1, Player 2, Flight…). Buyers and prices already filled in come across. Re-uploading
  keeps every recorded sale (teams are matched by their players).
- **Payouts** (Payouts sub-tab): give each team its finish in its flight; tied teams get the same number. No
  tie-breaker — tied teams share the money for every place they cover (two tied for 1st split 1st + 2nd; three tied
  for 4th with four places paid split 4th money), to the cent, with any odd cent going to the lowest lot. Each team's
  money is split to its owners (buyer 75% / captain 25%, or captain 100% if pre-bought; the pool's buyer for pool
  teams). **Payouts by person** lists everyone to pay — paddle or not — expandable to the teams behind it, with a
  paid-out mark (cash, check, Zelle, Venmo). The export adds Payouts by flight and Payouts by person sheets.
- **Teams added to the field later:** the Lots sub-tab shows a notice when the field has teams the Calcutta
  doesn't; **Add to the Calcutta** (also on Setup) adds them with a suggested flight (from the team index) and
  the next lot number — or a lot number of your choice, moving later lots down one. The pool renumbers itself.
- **What each buyer owes:** every bidder row shows lots bought and the total owed; click (or tap, on the
  cashier page) to expand the lots — lot, team, flight, price, the pool and its teams — with a total and paid
  status. Filters: All / Buyers / Unpaid; Expand all in the hub.
- **Bidders:** add one at a time (member or guest) or **Number the players** to give everyone in the
  field a bidder number (last-name order, choose the starting number). Each bidder shows what they
  bought, what they owe, and paid / paid-by.
- **Run the auction:** a live screen for the night — type the bidder number, Enter, the price, Enter,
  and it moves to the next lot. Back and Skip are there; any lot can be edited from the Lots list.
  A bidder number that doesn't exist yet is added on the spot.
- **Minimum bid** (default $250, editable): a team that doesn't reach it — a lower bid, **No sale →
  pool**, or no price — goes into **the pool**, auctioned together as one extra lot numbered after the
  last team (Lot 75 for 74 teams). It comes up on the live screen after the last team and sells to one
  bidder for one price. That price is shared by the flights in proportion to their teams in the pool.
  Teams can be taken back out of the pool (the Pool button or the Lots list).
- **Team buy-in & pre-buy** (off unless turned on for that Calcutta — **Turn on buy-in**): each team owns
  a share of itself before the auction (default 25% for $300, $150 a player) — the auction buyer gets the
  rest. A team can **pre-buy** the remainder at registration (default $900 more, $1,200 in all): it then
  owns 100% and is **skipped in the auction**. Buy-ins go into each team's flight pot. Three payments are kept
  separate, each with its own paid status and method: the **auction purchase** (paid by the buyer, marked on
  the bidder), each player's share of the team **buy-in** (e.g. $150 each) and of the **pre-buy** (e.g. $450 each). Payments totals show every method split by kind.
- **Captains and buyers:** every team's captain is the player with the lower Handicap Index (plus handicaps
  count as lower; ties or missing indexes are flagged; switch it by hand on any lot). The captain is the
  buyer of the team's own share — 100% of a pre-bought team, the buy-in share (25%) of an auctioned team —
  and is paid it, with or without a paddle. Each player's $150 buy-in is tracked separately but is a team
  payment only. Bidder numbers are for the auction: when a captain takes a paddle (picked by name), their
  shares join that number automatically. **Buyers & shares** lists everyone to pay out and what they own;
  the export has the same sheet.
- **Expenses** (e.g. the auction dinner) come out of the pot **evenly across every flight**.
- **By flight:** teams sold, gross, expense share, net pot, and the payout by place from each
  flight's net (40/30/20/10 by default, editable, any number of places).
- **Download order (Excel)** and **Bidder sheet (PDF)** (Lots sub-tab): the auction order as a spreadsheet,
  and a blank, downloadable PDF for bettors — the full auction order, then a page per flight with room to write
  the buyer and price for every team and a flight total. Built in the browser; no print dialog.
- **Export results:** a workbook with Lots, Bidders (what each owes), By flight and Expenses.
- **Payments:** totals by Cash, Zelle, Credit card and Check, what's still owed, and a **cash drawer**
  check — starting cash + cash payments = what should be in the drawer; enter the count to see over/short.
- **Cashier link** (one-time setup: run `calcutta-setup.sql`, and upload `cashier.html` with `index.html`):
  **Create cashier link** gives a private address for the cashiers' laptops — no board password. They can
  record sales and pool decisions, add and edit bidders (players in the field come up as they type), mark
  bidders paid by method, and count the cash drawer. Several cashiers can work at once; each change saves
  on its own and appears everywhere within a few seconds (the hub included). Edits to different teams or
  bidders never overwrite each other; on the same one, the latest wins. A laptop that drops offline keeps
  its changes and saves them when it reconnects. **Turn off** locks the link immediately; the data stays.

### Payout exports

On the Payouts sub-tab: **Spreadsheet** (payouts by person, the detail behind each, and the flights), **Payouts PDF**
(the branded sheet with finishes, team payouts and what each person is owed) and **Winners PDF (no amounts)** — the
same sheet with no dollar figure on it, listing finishes and who should see the cashier, for posting on the board or
online.

## Live scoring (Golf)

One-time: Supabase → SQL Editor → run `golf-setup.sql`. Upload `score.html` alongside
`index.html` on the `hub` branch.

- **Golf → Courses:** the club's course cards (par, men's/women's handicap, every tee with its rating and slope). They come
  from the **Flagstick course library** — the portal's Courses page holds every card, tee and rating; a client's default
  courses are set there and a new hub starts with them. **Add from the library** brings in any other course (a tournament away
  from home, a group playing somewhere else), **New course** types a card in and shares it with every hub of the club. Every
  course pick in the app (a game, a group, a flight, Tournament details → Course) ends with **Other course…**, which searches the
  library in place.
- **Golf → New scoring event:** name, date, default tee, a **custom link**, and optionally the
  tournament it belongs to. Add groups by hand, or **Build groups from the field** (keeps
  teams together; all Oak, all Pecan, or split; shotgun or off hole 1).
- **Groups:** each has its own **Group ID** (random by default — change it to a cart number or
  tee time), course, starting hole, and players (members, field players, or guests), each with
  a tee and men's/women's par.
- **Open scoring**, then share the link: `…/score.html?e=<your-link>`. Players enter their
  Group ID and score hole by hole. Each hole starts at par and the scorer taps up or down from there;
  **Save & next hole** records par for anyone left untouched, and so do the › arrow and a tap on a later hole once at
  least one player on the hole has been scored — moving ahead over a hole nobody has been scored on is just looking
  (nothing is written, so a cart's wolf or banker never settles on pars nobody played); going back changes nothing.
  Scores save as they tap, queue up in dead zones, and
  send when signal returns. `…&view=board` is a big-screen leaderboard for the clubhouse TV.
- **Leaderboard:** gross stroke play, to par for holes played, both courses combined. It's in the
  event page, on the Dashboard, and a live link sits in the sidebar while scoring is open.
  Click any player to correct a group's scores from the hub.
- **Formats per nine:** Round type can be Stroke play, Best ball, Scramble, Shamble, or "Front & back
  differ" (e.g. Member-Member Saturday: scramble front, shamble back). Scramble holes take one team
  score (the phone shows one entry per team); best ball and shamble holes take every player's score
  and the best net ball counts. Cards, leaderboards and the phone follow each hole's format.
- **Handicap allowances** default to the USGA (WHS Appendix C) recommendations: individual stroke play
  95%, four-ball 85%, 2-player scramble 35/15%, 4-player scramble 25/20/15/10%. Shamble isn't in the
  USGA table — it defaults to 85% (it plays as four-ball after the drive). All editable per event,
  with "Reset to USGA". Scramble team handicap = course handicaps low→high × those percentages.
- **Course & start by flight** (Flights tab): each flight picks its course and Shotgun or Tee times —
  first tee time, gap in minutes, and hole 1 or 10 — all editable. Tee-time groups go off in order of
  combined handicap; a warning shows if one course has both a shotgun and tee times.
- **Round type:** Stroke play or **Best ball**. Best ball: every player scores their own ball; the
  team's score on each hole is its best score (gross, or net after each player's strokes — 90%
  allowance is the usual four-ball setting). Teams come from the linked tournament (Member-Member
  partners) or are set per group. Leaderboards switch between Teams and Players; the phone shows
  each team's best on the current hole. Flights keep best-ball teams together.
- **Handicaps:** each player's Handicap Index comes from their member profile (the Golf Genius
  import); override it in the group for guests. Course handicap = Index × Slope ÷ 113 + (Course
  Rating − Par), using the player's course, tee and men's/women's set, at the event's allowance %.
  Ratings come from the club's printed rating card (all tees, men and women, incl. Blue/White and
  White/Red) and can be edited on Golf → Courses.
- **Flights:** event → Flights → enter how many. Filled evenly by course handicap (or Index),
  lowest in A, sizes differ by at most one. For team events linked to a tournament, teams stay
  together on combined handicap. Ties at a split are flagged; move anyone by hand afterward.
- **Event workflow — 1 Field → 2 Flights → 3 Groups:**
  1. *Field:* **Import field from <tournament>** pulls every player with their team and Handicap
     Index (re-import adds newcomers, updates teams, optionally removes withdrawals). Add guests here.
  2. *Flights:* set the number of flights; players and teams get a flight without being grouped.
  3. *Groups:* **Build groups from flights** forms foursomes inside each flight on the flight's course.
- **Groups by flight:** with "Build groups by flight" on, flights are sized in whole groups
  (two 2-person teams per foursome, so every flight has an even number of teams) and groups are
  formed inside each flight. Whole flights go to one course (split Oak/Pecan, or all on one).
  Starting holes go 1, 2, 3… from the lowest combined handicap up; extra groups double on par 5s.
  Players are re-rated on the course they'll actually play before holes are ordered.
- **Net scoring:** strokes are given by hole handicap (plus handicaps give strokes back). The
  leaderboard ranks gross or net, filters by flight, and the phone shows a dot on holes where a
  player gets a stroke. `…&view=board&flight=A` puts one flight on the TV.
- **Scorecards:** click any leaderboard row (hub or phone) for that group's card, styled after the
  club's printed card — tee rows, handicap and par rows, gross in every cell with birdie circles
  and bogey squares, the net score in the corner on holes where a stroke is given, and Hcp / Net
  totals at the end. Best ball adds a team row per team (the counting score each hole, net or gross
  per the event) and underlines the ball that counted. Final rounds are stamped FINAL; Print gives
  a landscape copy. On phones the card stacks front and back nines.
- **Printed scorecards:** event → Groups → **Print scorecards**. Team events print **one card per team**
  (team name, and the other team in the group as Marker — teams swap cards), two to a page so each page
  is one group; or one card per group. Tee-time groups show the tee time as the headline. Each card:
  event, date, course, format and flight; the group ID and starting hole in a box; yardage, par and
  handicap rows; each player with their playing handicap and a dot on every hole they get a stroke
  (+ where a plus handicap gives one back); a blank best-ball line per team; scorer/attest lines;
  and a QR code that opens live scoring with that group already joined. Two cards per letter page
  (cut in half for the cart) or one large card per page; all groups or one flight. Open scoring
  before the round so the QR codes work.
- **Close scoring** locks it: the public page can no longer change scores.
- Security: the public page can only read an event's public info, look up a group by its ID, and
  save scores for that group's players while the event is open. Group IDs are never exposed.

## How it works

- **Editing:** screens are read-only; every change happens in one side panel.
- **Tournaments:** 1, 2 or 3 days. Each day holds meals and events (fixed quantity,
  or "every player"), plus catered menus (line items at the club's all-in prices). Tournament-
  wide expenses are fixed amounts (prizes, gifts, misc) or per-player (pro shop credit).
  "Start from" copies another tournament's structure with actuals and payments cleared.
- **Members:** Members → Import member list takes the Golf Genius contact list export
  (.xlsx) or any spreadsheet/CSV with name columns. Preview first; re-uploading a newer
  export updates people (matched by Golf Genius ID, GHIN, email, then name) and blank
  cells never erase existing data. Optionally mark people missing from the file Inactive.
- **Field:** Field tab → Import roster takes the Golf Genius registration export for the
  event. Team Id sets the teams, RSVP questions (dinner, plus one, Par 3, anything else)
  are kept per player, and the dinner headcount (players + plus-ones) can be applied to
  a catered menu in one click. Re-uploading a newer export updates the field. Teams can
  also be picked by hand from Members. Players who aren’t current members can still play:
  they’re added to Members as Inactive and marked “Inactive Member” in the field. A later
  member-list import that includes them switches them back to Active. The newest file
  wins for handicap index (by the export’s “created on” time), entry paid and skins per player. The budget
  uses the planned player count until you switch it to the field in Tournament details.
- **Season budget:** all tournaments + annual dues (active members × dues, not
  prorated, recorded per member) + any MGA-level lines. The 50/50 raffle is counted
  inside the tournament it's assigned to, not added twice.
- **Treasury** (sidebar): the treasurer's books for the season.
  - *Ledger* — every dollar in and out: expenses and income recorded here, plus sponsor
    payments and dues recorded elsewhere. Filter, search, export CSV.
  - *Budget vs actual* — a card per program of the year: every tournament, every fundraising
    event (a nonprofit), and the organization's own lines, with variance; a branded **Budget vs
    actual PDF** and a CSV of the whole year. Use + on a line to record money against it. Once a
    line has ledger entries, its actual comes from them (the typed "Actual $" field shows the
    ledger total instead). How the money fits together, for an association and for a nonprofit,
    is in `docs/budgeting.md`.
  - *Reconcile* — upload the bank's activity export (CSV, Excel, or OFX/QFX). Re-uploads and
    overlapping statements are de-duplicated. Suggested matches: same check #, same amount and
    name, nearest date, and one deposit made of several payments. Accept, Find (tick one or more
    entries that add up), Add to books, or Set aside (transfers). Shows bank vs book balances,
    deposits not yet made and checks not yet cleared, and checks the bank's own running balance.
- **Season net (projected):** actual net for tournaments that are over (marked Complete, or past
  their last day) plus budgeted net for upcoming ones, plus MGA-level budget lines.
- **Sync:** last write wins, saved ~0.7s after an edit; open devices update live.
  Own saves are recognized and not echoed back.
- **Backups:** sidebar → Backup / Restore (JSON of everything).

## Later

- Microsoft 365 sign-in per board member (Supabase Azure provider).
- Golf Genius sync for members and signups (needs API access from Golf Genius).

## For a nonprofit: galas, auctions and raffles

A nonprofit client starts with **Fundraising** at the top of its rail and the golf tournament under Golf, Tournaments. **The year
sits in the rail**, under the organization's name (‹ 2027 ›): change it and the whole hub follows — dashboard, tournaments, events and
live scoring, fundraising, budget, treasury. The Fundraising page shows that **fundraising year**: the year's events, any tournament of that year not yet part of
an event (one click makes it one), the thermometers and the year's planned and actual net. A tournament belongs to the year it is
played — set up the 2027 open in 2026 and it is a 2027 program everywhere: Fundraising, the Annual budget, Treasury, the dashboard. An
event holds everything for the night: ticket types with their fair market value, tables and the guest list (guests hold
paddle numbers), sponsors and levels, the **silent auction**, the **live auction**, **raffles**, **checkout** and the money.

**Publish the event page** and guests open it on their phones: the evening and the sponsorship levels, tickets (they
reserve, and pay at the door or at checkout), and the silent auction. They join with a name and phone number, get a
paddle, and bid; a bid under the minimum raise, or after bidding closes, is refused, and "My bids" tells them when they
have been outbid. Close bidding from the hub and the high bids go to checkout. The live auction is recorded by paddle as
the hammer falls, paddle-raise gifts the same way. A raffle sells numbered tickets by paddle and draws with real randomness,
recording every draw: lock the list first (a fingerprint of every ticket goes on the record), and a void needs a reason.
Silent items and live lots can carry a **reserve** the bidders never see. A **cashier link** puts the cashier's table on a phone
or laptop without the hub login: look up any paddle, record live-auction sales, raffle tickets, gifts and payments, and the
hub takes it all in. Each event has a **Budget** tab — the plan per stream (the ticket plan starts from the seats on offer × their
price) and one expense list with a budget and an actual per line — and a **Money** tab (what came in by stream, what was
collected by method, what was spent). An event's sponsors carry their payments, pledged against received, like a tournament's.
The event is a program of the year like a tournament: the Annual budget page and the dashboard's projected net count it, Treasury's
Budget vs actual has a card for it, and its checkout and sponsor payments are in the ledger against the bank. A nonprofit also has a plain **register** for merchandise and payments, with
no restaurant setup. **Checkout** gathers what each paddle owes (tickets, wins, raffle tickets, gifts), takes the payment,
and prints or e-mails the acknowledgement with the fair market value and the deductible portion. The tax ID and the
thank-you line live under Fundraising, Settings.

**Sponsorship packages that include players.** Give a sponsor tier a number of players (Sponsor tiers → Players; 4 for a foursome)
and every sponsor on that tier gets a team in the field the moment it is saved — **TBD** in each seat until the names come in. The
seats count as players in the field and the budget, carry the sponsor's name, owe no entry fee, and stay out of check-in and live
scoring until a person is named from the Field tab (open the team, pick the player). The Sponsors tab shows how many of each package's
seats are named. More generally, a tournament whose teams are sold whole — the usual case for a charity scramble — counts every
seat of every team as a player whether or not it is named yet: Tournament details → *Open seats on a team* → **Count as TBD
players** (the default for a nonprofit). The Field tab reads TBD in those seats, the budget counts them, and the registration
page shows the team as full. Switch it to **Open** for a tournament where singles are paired by the shop.

**A fundraiser can include a golf tournament.** Battle of the Nines is a tournament by day and a gala that night: tick
*Includes a golf tournament* when you create the event and a tournament of the same name is made with it (or link one later
from the event's Overview, *Add a golf tournament*). Its paid entries, sponsors and 50/50 count toward the event's total and
its budget toward the plan; the places get donated gifts, listed under *Prizes*, never payouts. Creating a tournament from the
dashboard makes its fundraising event too, so nothing raised is left out. **Every event has its own goal and thermometer**: set
it from the Overview (*Goal & progress page*); the bar shows on the event, on the Fundraising page and on the dashboard, and
once the event page is published the same link with `&p=1` is a **public progress page** — the goal, what has been raised and
where it came from, never who gave what — for the website, a lobby screen or a post. Several events, several thermometers.
