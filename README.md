# dazie docs

Mintlify site for docs.dazie.io. Preview locally with `npx mint dev` from this folder.

## API reference pages

`scripts/build-api-pages.mjs` writes one page per operation in `api-reference/openapi.json` and the "API reference" group in `docs.json`. Mintlify's generated API pages jump from the H1 to H4 section titles, which agents split badly; these use H2 and H3. After changing the spec, run `node scripts/build-api-pages.mjs` and commit the pages.

## llms.txt

`llms.txt` replaces the one Mintlify generates, so it follows the llms.txt format: a summary line and one section per navigation group. Add a line to it whenever you add a page; Mintlify no longer lists new pages there by itself.

## Agent proxy (`infra/proxy`)

A Vercel project in front of Mintlify. It serves the `/.well-known/` discovery files (API catalog, OAuth, A2A agent card, ARD, UCP) by redirecting to www.dazie.io and api.dazie.io, and it serves AI agents the docs' Agent Surface version through Peec (`middleware.js`).

To take it live:

1. In Peec (DEMO Dazie project), add docs.dazie.io as an Agent Surface site and copy its site ID and key.
2. Create a Vercel project in the `niksprs-projects` team with root directory `infra/proxy`, and set `PEEC_SITE_ID` and `PEEC_SITE_KEY`.
3. Add docs.dazie.io to that project, then point the docs.dazie.io CNAME at Vercel instead of `cname.mintlify.builders`.
4. Run `node infra/proxy/verify.mjs` and request a fresh agent readiness audit in Peec.

Without the Peec variables the middleware passes every request through, so step 2 can go live before step 1.
