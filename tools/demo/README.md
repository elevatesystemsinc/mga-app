# Bushwood Country Club — the demo tenant

`bushwood.flagstickhub.com` is a demo client seeded with about six months of activity (May–Nov 2026) across every module:
a 176-person directory with the Caddyshack cast, three organizations (MGA, LGA, Czervik's Thursday Game), five MGA
tournaments (the Member-Member with its Calcutta, 50/50, sponsors, meals and checklist), 26 group games with payouts and a
live one, member accounts with monthly runs, minimums, statements, payments and late charges, ~2,800 register tickets,
bookings, closed times, staff, shifts, the time clock, surveys and an open registration page.

- `seed_bushwood.js` builds every document and table row **inside the hub page in local mode** with the app's own
  functions (`normalize`, `ensureTournamentScoring`, `compPayouts`, `chargeFor`, …), so the shapes always match the code.
  Deterministic randomness: the same script gives the same data (new ids each run).
- `run_seed.py` runs it under Playwright and writes `seed.json` next to itself.
- `reseed_rest.py` loads `seed.json` into the live project through the REST API **as the demo staff login**
  (`DEMO_PW` in the environment): the four `mga_hub` documents are updated in place, every table is cleared and reloaded,
  survey answers and sign-ups go through the public functions. The tenant row and the login are created once by hand.

```
cd tests && python3 ../tools/demo/run_seed.py        # → tools/demo/seed.json
DEMO_PW=… python3 -I tools/demo/reseed_rest.py       # replace what is in the database
```
Two things still take the SQL console afterwards (no RLS path for them): spreading `survey_responses.day` over the
seeded dates, and dropping a `golf_side` row whose event no longer exists (`fixup2.sql`, written by the reseed).

## Another prospect from the same seed

`brands/<slug>.json` re-labels the generator for a prospect (ordered literal replacements over `seed_bushwood.js`; `must_not_remain`
lists what must be gone afterwards). Shady Valley Country Club was the first:

```
cd tests && python3 ../tools/demo/run_seed.py --brand ../tools/demo/brands/shadyvalley.json --out ../tools/demo/seed-shadyvalley.json
TENANT=shadyvalley DEMO_EMAIL=demo@shadyvalleycc.com DEMO_PW=… SEED=tools/demo/seed-shadyvalley.json python3 -I tools/demo/reseed_rest.py
```
Before the first load: the `tenants` row, four empty `mga_hub` rows (club, mga, lga, czerviks) and the demo staff login in SQL (see
CLAUDE.md §6). The portal's **Demo** button on the client record opens the hub with the guided walkthrough (`src/tour.js`).

## Battle of the Nines — the nonprofit demo

`botn.flagstickhub.com` is a 501(c)(3) that runs one day a year: 27 foursomes at Walnut Creek Country Club, then the gala that night.
`seed_botn.js` is its own generator (the same approach, a nonprofit's shape): a directory of 274 donors, players, sponsor contacts and
volunteers; 26 companies and 6 households in the CRM with their primary and billing contacts; the 12 users (board, committees, staff,
volunteers, register PINs); the **2026 Battle, complete** — the sponsors by tier (the packages' seats in the field), a 108-player
scramble with its scores and results, the 50/50 at lunch, the gala with 22 tables and 226 guests, 26 silent items with the bids from
58 phones, 8 live lots sold from the stage, three raffles locked and drawn, the paddle raise, checkout with 77 payments and three still
owing, the register's 214 tickets at the tent and the bar with the day closed — and the **2027 Battle in planning**: sponsors pledging
(the packages' TBD seats in the field, the presenting sponsor's team named), registration open with five paid teams and two entries
waiting, the first auction items and lots, two RSVPs on the event page. Plus the year's own lines and treasury (the grants and
scholarships paid out in November), a closed post-event survey with 61 answers, five notices in the Communications hub, the calendar,
and the website on.

```
cd tests && python3 ../tools/demo/run_seed.py --seed seed_botn.js --out ../tools/demo/seed-botn.json
TENANT=botn DEMO_EMAIL=demo@battleofthenines.org DEMO_PW=… SEED=tools/demo/seed-botn.json python3 -I tools/demo/reseed_rest.py
```
The loader skips the tables this tenant has nothing for and loads the fundraising rows (`fund_share`, `fund_bidders`, `fund_bids`,
`fund_rsvps`), the notices and the website. The demo login (`demo@battleofthenines.org`, a staff login) was made once in SQL on Dec 2, 2026.
