# Recalled

Everything worth remembering. A private diary of the films, TV and books you enjoy, which you fill in yourself.

- Text only. No posters or cover images.
- No account, no server, no paid data, no tracking. Everything stays on the device (IndexedDB).
- Installs to the home screen and works offline.
- No runtime dependencies. TypeScript is the only build tool.

## Put it online with GitHub Pages

1. Create a repository and upload everything in this folder.
2. In the repository open **Settings > Pages**, choose **Deploy from a branch**, then your main branch and the **/docs** folder.
3. Open the address GitHub gives you on your iPhone in Safari, tap Share, then **Add to Home Screen**. Do this before adding titles: the installed app may not share data with Safari.

`docs/` already holds the built app, so no build step is needed to publish it.

## Change it

    npm install        # once, installs TypeScript
    npm run build      # src/ to docs/js, and a fresh offline version
    npm start          # http://localhost:8080
    npm test           # logic tests
    node tools/icons.cjs    # icon.svg to the PNG sizes, needs Playwright
    node test/browser.mjs   # full run in Chrome, needs Playwright (set PW and CHROME if it isn't found)

## How it is laid out

| File | Does |
| --- | --- |
| `src/model.ts` | What a title is, and making any input safe |
| `src/library.ts` | Finishing, episodes, telling same-name titles apart, search, filters, timeline, who recommended what, adding many |
| `src/store.ts` | IndexedDB, schema version 1 |
| `src/insights.ts` | Year totals |
| `src/share.ts` | Recommendation text and picture |
| `src/backup.ts` | JSON backup and restore, CSV export |
| `src/views/` | The screens |
| `src/app.ts` | Actions and navigation |
| `docs-dev/` | Design notes and plans, kept out of the published app |
| `docs/app.css` | The whole look, colours at the top |

## Known limits

- Data lives in one browser on one device. Clearing browser data removes it, so save backups.
- No reminders. A web app cannot schedule them reliably without a server.
- No app lock or encrypted backup yet. Backups are readable files.
- No imports from Letterboxd, Goodreads or IMDb yet. "Add several" takes a pasted list.
- Tested in Chrome only. Try it in Safari on your iPhone before relying on it.
