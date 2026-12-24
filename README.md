# Outweigh

A Public Forum debate prep app: AI-judged speech drills, openCaselist import, evidence library, card cutter, case and block builder, live flow, timers, scouting and tournament math.

**Live:** https://arithapar78.github.io/DEBATE-APP/

It is a static site. All your data stays in your browser.

## Start
1. Open the site, fill in the short welcome form.
2. **Settings → Anthropic API key**, paste your key, press *Test key*. A full drill costs roughly $0.10 on the default model; a daily spend cap is on by default ($5).
3. Get a case: **openCaselist** (connect, or download a .docx there and open it here), upload a file, or write one.
4. **Speech Drills** → pick speech and judge (lay, flay, tech) → *Start drill*.

Use Chrome or Edge for live transcription.

## openCaselist
Three routes, in order of reliability:
1. **Extension** (Settings → Download extension; load unpacked at `chrome://extensions`), then sign in on opencaselist.com as usual.
2. **Connect** on the openCaselist page with your Tabroom login. Some browsers block the cross-site cookie this needs.
3. Download a file from the wiki and press **Open downloaded file**.

## Local development
```bash
npm ci
npm run dev
```
Checks:
```bash
npm run lint && npm test && npm run build && npm run e2e
```
`npm run e2e` needs a Chromium: `npx playwright install chromium`, or set `CHROMIUM_PATH`.

## AI configuration
Key and model are set in the app. Models are listed in `src/config.ts`. No server or environment variable is needed; `.env` is ignored by git and not used by the site.

## Database
None to set up: IndexedDB, schema in `src/db.ts`. To change it, add a new `this.version(n).stores(...)` block. Back up in Settings.

## Deploy
```bash
npm run build
```
Publish the contents of `dist/` to the `gh-pages` branch (with an empty `.nojekyll` file), then in the repo choose Settings → Pages → Deploy from a branch → `gh-pages`.

## Rename it
`src/config.ts`, the `<title>` in `index.html`, `public/icon.svg`, `extension/manifest.json`.

See also [ARCHITECTURE](ARCHITECTURE.md), [FEATURE_PARITY](FEATURE_PARITY.md), [SECURITY](SECURITY.md), [ROADMAP](ROADMAP.md).
