# Project brief: MP Project Management website redesign

Date: 7 December 2026 · Owner: Merton Pheiffer · Follows the Project Brief
Template in the build process.

## Problem

The website (mp-projects.co.za) explains the offer well but reads as one
long, static document. The strongest idea on it, the distance cost
worksheet, sits behind a wall of number fields that a busy contractor won't
fill in. The site also lived only on Cloudflare, uploaded by hand, with no
repo, no tests and no way to preview a change before it went live.

## Who uses it

- **Primary:** project, contracts and operations managers at Johannesburg,
  Cape Town and other non-local firms that have won (or are bidding for) a
  Garden Route municipal or provincial tender. Often reading on a phone,
  between meetings.
- **Also:** municipal officials and past clients checking that MP is a real,
  registered, local firm.

## What success looks like

- A visitor sees their own cost of distance within **30 seconds**, with two
  taps (where is head office, how often must someone be on site).
- More discovery calls booked: the WhatsApp and "email me these numbers"
  buttons are the measures. (Count by asking new leads where they found us
  until analytics are added.)
- The site looks current and trustworthy on a phone, and loads fast on
  mobile data.
- Every change goes through a pull request with tests, and deploys itself
  after merge. `/health` answers on the live site.

## What the MVP does

1. **Distance cost calculator, made quick:** pick head office city and site
   town, the calculator fills in realistic flight, travel time and nights.
   Fine-tune in an "adjust the numbers" panel. Live animated total, a
   breakdown bar, a contract-length view (cost over the whole contract), and
   a share link that carries only the numbers.
2. **Interactive corridor map:** Mossel Bay to Plettenberg Bay plus the Klein
   Karoo, with approximate drive time from George for each town.
3. **Support levels you can click through:** Lighter, Active, Embedded, with
   what each includes, under a basic monthly retainer card (from R20 000 / month
   excl. VAT). Anything beyond it is quoted after scoping.
4. **How an engagement runs:** four steps from award to close-out.
5. Better mobile layout, a sticky section menu, gentle scroll animations
   (off when the visitor has asked for reduced motion).
6. Everything the current site says stays: client stories, company facts,
   contact details. (The associate panel page was removed on 7 Dec 2026 at
   the owner's request.)

## What the MVP does not do

- No forms that store data, no database, no login, no cookies, no tracking.
  Contact stays on WhatsApp, email and phone.
- One price only: the basic monthly retainer from R20 000 / month excl. VAT (owner,
  7 Dec 2026; the old "from R10 000" was removed). No other prices.
- The calculator prices only travel, accommodation and an optional local office.
  The risk of having no one local is stated in words, not as a number.
- No new client claims or testimonials. Client stories are the ones already
  published.
- No blog or CMS.

## Phases (cards for the board)

| Phase | Card | Owner |
|---|---|---|
| Set-up | Repo on GitHub, CI tests every PR, `/health`, deploy on merge | Merton (repo, secrets), Claude (code) |
| Set-up | Cloudflare API token as a GitHub secret; branch protection on `main` | Merton |
| Set-up | First small PR merged and deployed by itself (pipeline proof) | Merton (merge) |
| MVP | Quick-start distance calculator with share link | Claude |
| MVP | Corridor map with drive times | Claude |
| MVP | Support levels, engagement steps, sticky menu, motion | Claude |
| MVP | Review copy and drive times; merge the redesign PR | Merton |
| Phase 1 | `www.mp-projects.co.za` redirect to the bare domain | Merton |
| Phase 1 | Privacy-friendly visit counts (Cloudflare Web Analytics, no cookies) | Merton |
| Phase 1 | Business email on the domain (e.g. merton@mp-projects.co.za) | Merton |
| Phase 2 | Client testimonials as they arrive (TMT, Infrastructure Solutions) | Merton |
| Phase 2 | Downloadable one-page PDF of the worksheet result | Claude |
