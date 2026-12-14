# Daily Habits

A personal habit and outings tracker. One set of files runs in two places:

- **Inside Claude** (the published artifact): data lives in the Claude database and syncs between devices.
- **Anywhere else** (the offline app): data lives on the device in IndexedDB, and a service worker caches
  every file, so it opens with no internet. Add it to the iPhone Home Screen from Safari.

No build step and nothing to install: the browser loads `index.html`, which loads `css/` and `js/` directly.

## Where things are

```
index.html            Page shell: tab bar, sheet and toast containers. Loads the CSS files and js/main.js.
manifest.webmanifest  Offline app: name, colours and icons for Add to Home Screen.
service-worker.js     Offline app: caches every file. Its file list is written by tools/precache.js.
icons/                App icons (drawn by tools/make-icons.js).
css/                  One file per area, loaded in this order:
  tokens, base, today, trends, forms, shell, theme-night-paper, today-extras, gym-sleep, layout, outings, motion
js/
  main.js             Starts the app.
  domain/             The rules. Plain functions, no screen code: dates, numbers, habits, quran, sleep, streaks,
                      gym, outings, backup-folder, backup-file (reading backups), migrations (data versions).
                      types.js describes every saved shape.
  data/               App state, saving (with undo), loading, Mac app backups.
    store.js          The storage interface. The app only talks to `store`.
    stores/claude.js  …kept in the Claude database (inside Claude).
    stores/local.js   …kept on this device (offline app), on stores/idb.js (IndexedDB).
  features/           One file per tab (today, trends, habits, outings), the bottom sheets, and
                      device-data.js (Export / Import backup, offline app only).
                      Each file also registers the tap actions for its own buttons.
  ui/                 Shared drawing: rings, charts, icons, colours, toast, and dom.js with patch().
  app/                Wiring: render, router (tabs, midnight), events, actions (the tap registry),
                      offline.js (service worker and keeping data on the device).
  dev/demo.js         Sample data: inside Claude when signed out, or with ?demo in the address.
tests/                Tests (Node's built-in runner) and the type check.
tools/                serve.js (try the offline app on this Mac), precache.js, make-icons.js,
                      hooks/pre-commit (runs the tests before every commit).
backups/              Where the Mac app writes backups unless you pick another folder
                      (Habits › Backups › Change folder). Your data: never committed or published.
other/                Not used by the app: docs (architecture review, git and offline plan), mockups,
                      and versions/ (older copies from before git).
```

**The rule between folders:** `domain/` imports nothing from the screen. `features/` and `ui/` can use `domain/` and `data/`.

## How a tap works

1. The button has `data-act="name"`.
2. `app/events.js` finds the handler that a feature registered for that name (`registerActions` in `app/actions.js`).
3. The handler changes `state` and saves through `store`.
4. `render()` builds the tab's HTML, and `patch()` in `ui/dom.js` changes only what is different on screen.

## Commands

```
npm test              # all tests (or: node --test tests/)
npm run typecheck     # type check with the TypeScript that ships inside VS Code
npm start             # the offline app on this Mac: http://localhost:8080
npm run precache      # after changing any app file: update service-worker.js (a test fails if you forget)
npm run icons         # redraw the app icons
```

None of them needs `npm install`.

## Changing saved data shapes

Raise `SCHEMA_VERSION` in `js/domain/migrations.js` and add one step to `MIGRATIONS`. The offline app runs it
once on the device's data, and Import runs it on older backup files.

## History and restore points

The folder is a git repository (`git log`). Before every commit, the tests and type check run.

- Tag `v2-modules`: the version published to Claude as `1797257279-007e`.
- Tag `v3-offline`: the version published to Claude as `1797263510-2305` (storage layer, device backups, offline files).
- The first 22 commits are the old copies (`Copy saved before: …`); the files also stay in `other/versions/`.
- Tag `before-history-import`: the history as it was before those copies were added.
- Published artifact versions `1797263510-2305` (current), `1797257279-007e`, `1797257060-8a2f`, `1797235251-0e49` (single file).

## Hosting (offline app)

Live at https://bophonemyatko.github.io/daily-habits/ (code: github.com/bophonemyatko/daily-habits).
GitHub Pages serves `main` from the root folder (`.nojekyll` turns off Jekyll). Every push updates the
site; run `npm run precache` before committing app changes so phones pick up the new version.
Each device keeps its own data: move it with Export and Import in Habits › This device.

## Plan

`other/docs/PLAN-GIT-AND-OFFLINE.md`: every step and its status.
