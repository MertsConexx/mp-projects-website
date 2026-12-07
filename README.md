# MP Project Management website

The public website of MP Project Management (Pty) Ltd, George:
**https://mp-projects.co.za** (also https://mpprojectmanagement.pages.dev).

Plain HTML, CSS and JavaScript in `site/`. No framework and no build step.

## Run it locally

Needs Node 22 or newer.

```sh
npm start        # http://localhost:8788  (or ./launch.sh, or .\launch.ps1)
npm test         # the same checks GitHub runs on every pull request
```

The local server follows Cloudflare Pages' URL rules: `/associates` serves
`associates.html`, `/health` serves `health.html`, unknown paths get `404.html`.

## How a change goes live

Idea → card → branch → build → check → pull request → merge → live.

1. Make a branch: `git switch -c yourname/topic`. Never work on `main`.
2. Change files in `site/`. Add or update a test in `tests/` for anything new.
3. `npm test`, then click through it with `npm start`.
4. Push and open a pull request. GitHub Actions runs the tests and, once the
   Cloudflare secrets are set, posts a preview link in the run summary.
5. Merge. GitHub Actions tests again, deploys to Cloudflare Pages and checks
   that `/health` on the live site shows the new commit. If the deploy fails,
   the previous version stays live.

## Where things are

| What | Where |
|---|---|
| Pages | `site/index.html`, `site/associates.html` |
| Styles and scripts | `site/assets/` |
| Health check | `site/health.html`, served at `/health` |
| Tests | `tests/` (Node's built-in test runner) |
| Workflow | `.github/workflows/ci.yml` |
| Brief and phases | `docs/brief.md` |
| Decisions | `docs/decisions.md` |
| Rules | `CLAUDE.md` |

## Hosting

Cloudflare Pages project `mpprojectmanagement`. The domain mp-projects.co.za
is registered at Axxess with its nameservers on Cloudflare. Deploys come only
from GitHub Actions, using the repository secrets `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID`. See `docs/decisions.md`.
