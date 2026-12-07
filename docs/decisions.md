# Decisions

Each choice with its date and reason, as the build process requires.
Newest first.

## 7 December 2026: hosting, deploys and domain

**Decision: stay on Cloudflare Pages, keep the existing `mpprojectmanagement`
project and the `mp-projects.co.za` domain, and deploy only from GitHub
Actions.**

What we found on 7 December 2026:

- The domain is **mp-projects.co.za**, registered at Axxess. Its nameservers
  already point to Cloudflare (`carl` / `carla.ns.cloudflare.com`), and it is
  already attached to the Pages project. Nothing needs to change at Axxess.
- The Pages project `mpprojectmanagement` was a **direct upload** (no Git).
  Its last deploy was about three months ago, done by hand. The source was
  not on GitHub or on any PC in up-to-date form: the live site was the only
  copy. This repo starts from the live HTML.

Why Cloudflare Pages, deployed by GitHub Actions:

1. **It is already live there.** Domain, HTTPS and DNS are working. Moving to
   Netlify would mean moving the domain records, new HTTPS certificates and a
   second dashboard, for no gain on a static marketing site.
2. **One DNS home.** The build process already uses Cloudflare for DNS and
   Access, and conexxus.co.za is on Cloudflare too. Keeping the nameservers
   at Cloudflare (not DNS records at Axxess) means every domain is managed
   in one place, with `www` redirects, email records and Access next to the
   site.
3. **Same route as Pentara.** GitHub is the centre: `main` changes only
   through pull requests, the workflow runs the tests on every pull request,
   and a merge to `main` tests then deploys by itself. Deploying from Actions
   (`wrangler pages deploy`) instead of Cloudflare's own Git connection means
   **tests gate every deploy**, and the existing project and domain stay as
   they are (Cloudflare cannot connect Git to a direct-upload project; it
   would need a new project and moving the domain).
4. **Previews for free.** Each pull request gets its own preview URL, so a
   change can be clicked through before it is merged.
5. **Free**, with no build minutes or bandwidth limits that matter at this
   size.

Why not Netlify: it fits internal tools (React/Vite apps with Supabase, like
the admin board), and stays the host for those. For a static marketing site
it offers nothing Pages lacks, and it would split DNS from hosting.

Why not Fly.io: it runs the main platforms (Phoenix apps with a database).
A static site does not need a server.

**For future projects:** marketing and static sites go on Cloudflare Pages,
deployed from GitHub Actions; internal tools on Netlify; platforms with a
database on Fly.io. Every domain's nameservers point to Cloudflare; Axxess
stays the registrar only.

Needs, set once by the owner (never in the repo):

- GitHub repository secret `CLOUDFLARE_API_TOKEN`: a Cloudflare API token
  with only **Account > Cloudflare Pages > Edit**.
- GitHub repository secret `CLOUDFLARE_ACCOUNT_ID`.
- Branch protection on `main`: require a pull request and the **Test** check.

## 7 December 2026: stack

**Plain HTML, CSS and JavaScript, no framework, no build step.** The site is a
few pages with one calculator. Node is used only for the tests
(`node --test`, no dependencies) and the local preview server. Reason: nothing
to update or break, and it loads fast on mobile data.
