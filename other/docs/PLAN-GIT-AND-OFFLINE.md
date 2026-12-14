# Plan: git, then the offline app

Nothing here has been done yet. Each step says what it is, how it works, and whether it needs you.

---

## Part A: Git (about 15 minutes, all on your Mac)

| # | Step | How it works | Needs you? |
|---|------|--------------|------------|
| A1 | `git init` in the Habit Track folder | Turns the folder into a repository. Nothing leaves your Mac. | Your go-ahead |
| A2 | Add a `.gitignore` | Keeps out `backups/` (your personal habit data), `.DS_Store` and `.claude/`. | Choose: keep `backups/` out (recommended) or in |
| A3 | Bring in the old versions as history (optional) | Each `versions/index-before-*.html` becomes one commit, oldest first, so `git log` shows how the app grew. After that, `versions/` is no longer needed for restore points. | Choose: import or skip |
| A4 | First real commit and tag `v2-modules` | Snapshot of today's code. Going back is then `git checkout v2-modules`. | No |
| A5 | Pre-commit check | A small git hook runs `npm test` (Node's built-in runner, nothing to install) and blocks a commit if a test fails. | No |
| A6 | Private GitHub repo (optional) | Off-Mac copy of the code, and needed for hosting in Part B. | Yes: your GitHub account; you create the repo |

**Day to day after this:** every change is a commit with a message, `git diff` shows exactly what changed, and undoing a bad change is `git revert`, with no file copies.

---

## Part B: Offline app (works with no Claude and no internet)

**Key fact:** a page inside Claude can't run a service worker, which is what makes a web app work offline. So the offline app is **the same files hosted somewhere else** and installed to your iPhone Home Screen. The Claude version keeps working alongside it.

| # | Step | How it works | Needs you? |
|---|------|--------------|------------|
| B1 | Storage interface | One file, `js/data/store.js`, with `loadHabits`, `saveDay`, `saveOuting`… Today's Claude database code moves behind it. The app stops caring where data lives. | No |
| B2 | Local storage adapter | A second adapter saves to IndexedDB (the browser's built-in database) on the device. Written by hand (about 150 lines), or with Dexie, a small library that is a download. | Choose: hand-written (no download) or Dexie |
| B3 | Data version and migrations (review 2.6) | Every saved record gets `schemaVersion`. Future changes to data shapes run once, in order, so old data never breaks. Lands with B2 so local data starts versioned. | No |
| B4 | Pick storage at start | Inside Claude: Claude database. Anywhere else: IndexedDB, plus `navigator.storage.persist()` so iOS doesn't clear it. | No |
| B5 | Offline shell (PWA) | `manifest.webmanifest` (name, colours, icon made from the existing dock icon) and `service-worker.js`, which caches every file so the app opens in airplane mode. | No |
| B6 | Fonts | Done 2026-12-14: the Google Fonts link was removed; the app uses the system font only, so nothing loads from the internet for text. | Done |
| B7 | Import and export | An "Import backup" button reads the `habits-latest.json` the Mac app already writes; "Export" saves one. This is how data moves from the Claude version on day one. | No |
| B8 | Host it | Free static hosting: GitHub Pages or Cloudflare Pages. On iPhone: open the link in Safari → Share → Add to Home Screen. | Yes: your account, and the choice of host |
| B9 | Sync between devices | Pick one: **(a)** one device only, plus export and import (simplest); **(b)** Mac app file backups as the bridge; **(c)** keep the Claude database as the sync when online, with local as the offline copy; **(d)** a hosted database (Supabase or Firebase, needs an account). Start with (a) or (c). | Yes: your choice |
| B10 | Tests | Storage adapters get the same rule tests run against both. The old-vs-new browser check runs on the hosted copy before switching over. | No |

**iPhone caveats:** Safari can clear website storage after 7 days without use, but **not** for apps added to the Home Screen. Keep exporting a backup now and then anyway (B7).

---

## Suggested order

A1 → A5 (git), then B1 → B5 + B7 (works offline on one device), then B8 and B9 when you've decided.

Say "do Part A" or "do B1–B5" and I'll do just that part.
