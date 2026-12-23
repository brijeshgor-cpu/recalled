# Recalled

- Every change that reaches `main` is a new version. Before merging, raise `version` in `package.json` and add a matching entry at the top of `CHANGELOG.md`. Fixes raise the last number, new features the middle one. The number at the bottom of every page comes from there.
- Run `npm test`, then `node test/browser.mjs` and `node test/sync-browser.mjs`. Commit the rebuilt `docs/` with the source: GitHub Pages publishes `docs/` from `main`, so pushing `main` makes it live.
- Keep notes and plans in `docs-dev/`, never in `docs/`.
- No runtime dependencies, no accounts. Nothing leaves the device unless sync is on, and then only encrypted. Every local change to a title goes through `put`, `stamp` or `drop` in `src/app.ts`, or sync will miss it. Existing records and backups must keep working.
- Colour means type: films coral, TV blue, books yellow. Everything else is black and white. No green.
- The owner has said to release each update to `main` without asking first, once every test suite passes. Still ask before anything that deletes data, costs money, or touches another app or the Cloudflare account.
