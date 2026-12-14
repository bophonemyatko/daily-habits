# Plan: git, then the offline app

Status as of 2026-12-14: all done. The offline app is live at https://bophonemyatko.github.io/daily-habits/ (code: github.com/bophonemyatko/daily-habits). Each step says what it is, how it works, and whether it needs you.

---

## Part A: Git (about 15 minutes, all on your Mac)

| # | Step | How it works | Needs you? |
|---|------|--------------|------------|
| A1 | `git init` in the Habit Track folder | Turns the folder into a repository. Nothing leaves your Mac. | **Done** (branch `main`) |
| A2 | Add a `.gitignore` | Keeps out `backups/` (your personal habit data), `.DS_Store` and `.claude/`. | **Done** with the recommended choice: `backups/` kept out. Say if you want it in. |
| A3 | Bring in the old versions as history (optional) | Each `versions/index-before-*.html` becomes one commit, oldest first, so `git log` shows how the app grew. After that, `versions/` is no longer needed for restore points. | **Done**: 22 old copies are the first commits (dated when each was saved); the files also stay in `other/versions/`. The history before this is kept as tag `before-history-import`. |
| A4 | First real commit and tag `v2-modules` | Snapshot of today's code. Going back is then `git checkout v2-modules`. | **Done** |
| A5 | Pre-commit check | A small git hook runs `npm test` (Node's built-in runner, nothing to install) and blocks a commit if a test fails. | **Done**: `tools/hooks/pre-commit` (tests + type check), turned on with `git config core.hooksPath tools/hooks` |
| A6 | GitHub repo | Off-Mac copy of the code, and needed for hosting in Part B. | **Decided: public** (free GitHub Pages needs a public repo; your data is never in git). **Done**: github.com/bophonemyatko/daily-habits, commits under your GitHub private address. |

**Day to day after this:** every change is a commit with a message, `git diff` shows exactly what changed, and undoing a bad change is `git revert`, with no file copies.

---

## Part B: Offline app (works with no Claude and no internet)

**Key fact:** a page inside Claude can't run a service worker, which is what makes a web app work offline. So the offline app is **the same files hosted somewhere else** and installed to your iPhone Home Screen. The Claude version keeps working alongside it.

| # | Step | How it works | Needs you? |
|---|------|--------------|------------|
| B1 | Storage interface | One file, `js/data/store.js`, with `loadHabits`, `saveDay`, `saveOuting`… Today's Claude database code moves behind it. The app stops caring where data lives. | **Done**: `js/data/store.js`, `stores/claude.js` |
| B2 | Local storage adapter | A second adapter saves to IndexedDB (the browser's built-in database) on the device. Written by hand (about 150 lines), or with Dexie, a small library that is a download. | **Done**, hand-written (no download): `stores/local.js` + `stores/idb.js` |
| B3 | Data version and migrations (review 2.6) | Every saved record gets `schemaVersion`. Future changes to data shapes run once, in order, so old data never breaks. Lands with B2 so local data starts versioned. | **Done** for the device and imports: `js/domain/migrations.js`, one version number for all data (not per record, so the Claude data is unchanged) |
| B4 | Pick storage at start | Inside Claude: Claude database. Anywhere else: IndexedDB, plus `navigator.storage.persist()` so iOS doesn't clear it. | **Done** (`?demo` in the address shows sample data) |
| B5 | Offline shell (PWA) | `manifest.webmanifest` (name, colours, icon made from the existing dock icon) and `service-worker.js`, which caches every file so the app opens in airplane mode. | **Done**. Tested in Node; the built-in browser blocks service workers, so the first real check is on your phone |
| B6 | Fonts | Done 2026-12-14: the Google Fonts link was removed; the app uses the system font only, so nothing loads from the internet for text. | Done |
| B7 | Import and export | An "Import backup" button reads the `habits-latest.json` the Mac app already writes; "Export" saves one. This is how data moves from the Claude version on day one. | **Done** (offline app only, in Habits › This device) |
| B8 | Host it | Free static hosting: GitHub Pages or Cloudflare Pages. On iPhone: open the link in Safari → Share → Add to Home Screen. | **Decided: GitHub Pages** from `main`, root folder. Checked: the app and all 60 offline files load from a folder address like `/daily-habits/`; `.nojekyll` added. **Live**: https://bophonemyatko.github.io/daily-habits/; checked that all 60 files match and a second visit loads entirely from the offline cache |
| B9 | Sync between devices | Pick one: **(a)** one device only, plus export and import (simplest); **(b)** Mac app file backups as the bridge; **(c)** keep the Claude database as the sync when online, with local as the offline copy; **(d)** a hosted database (Supabase or Firebase, needs an account). Start with (a) or (c). | **Decided: (a)**, each device keeps its own data; move it with Export and Import in Habits › This device |
| B10 | Tests | Storage adapters get the same rule tests run against both. The old-vs-new browser check runs on the hosted copy before switching over. | **Done**: the same store tests run against both adapters, plus backup files, migrations, the offline file list and the service worker |

**iPhone caveats:** Safari can clear website storage after 7 days without use, but **not** for apps added to the Home Screen. Keep exporting a backup now and then anyway (B7).

---

## Suggested order

Left for you: add it to your iPhone Home Screen (Safari › Share › Add to Home Screen) and import your backup.
