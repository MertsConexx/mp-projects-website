# CLAUDE.md: rules for this repo

The public website of MP Project Management (Pty) Ltd. It follows the shared
build process (the same route as Pentara): idea → brief → board → branch →
build → check → pull request → merge to `main` → automatic deploy → live.

## Rules

- **Never push to `main`.** `main` is production. Every change is a branch
  (`name/topic`) and a pull request. Merging is the owner's decision.
- **Tests on every change.** Run `npm test` before pushing; add a test for
  anything new (calculator logic goes in `site/assets/js/calc.js` with tests
  in `tests/calc.test.mjs`).
- **No secrets and no client data in the repo.** Cloudflare tokens live in
  GitHub repository secrets and the password manager. Only information that
  is already public on the site (company facts, published client stories)
  belongs here.
- **No deploying by hand.** GitHub Actions deploys on merge to `main`.
- **One published price, no new client claims** without the owner's say-so.
  The only price is the basic monthly retainer, from R20 000 / month excl. VAT
  (owner, 7 Dec 2026), kept in `RETAINER_FROM` in calc.js. Anything beyond it is
  quoted after scoping. The
  calculator counts travel, accommodation and an optional office only; the risk
  of having no one local is described in words, not priced (owner's decision).
- **No tracking, cookies or data-storing forms.** Contact is WhatsApp, email
  and phone. A share link may carry calculator numbers only, never names,
  emails or phone numbers.
- Respect `prefers-reduced-motion`; keep it fast on mobile; no framework.

## Brand

- Logo: blue-to-teal "M", `site/assets/img/logo.png` (119×53), alt "MP logo".
- Gradient: `linear-gradient(100deg, #4F5BE8 0%, #21B6A8 100%)`.
- Colours: accent `#17A99B`, deep navy `#1B2348`, ink `#161B2C`,
  ink-soft `#4C5670`, paper `#F3F6FB`, line `#D2DAE8`.
- Fonts: Bricolage Grotesque (headings), Spline Sans (body), IBM Plex Mono.
- Tagline: "Where Ideas Meet Implementation".

## Contact details used on the site

Email mpheifferprojects@gmail.com, mobile and WhatsApp +27 78 174 0616.

## Decisions

See `docs/decisions.md` (dated). In short, 7 December 2026: Cloudflare Pages
(project `mpprojectmanagement`), deployed from GitHub Actions; domain
mp-projects.co.za registered at Axxess, nameservers on Cloudflare; plain
HTML/CSS/JS with Node's built-in test runner.
