# Daily Habits

A personal habit and outings tracker, published as a Claude artifact. No build step and nothing to install: the browser loads `index.html`, which loads `css/` and `js/` directly.

## Where things are

```
index.html          Page shell: tab bar, sheet and toast containers. Loads the CSS files and js/main.js.
css/                One file per area, loaded in this order:
  tokens, base, today, trends, forms, shell, theme-night-paper, today-extras, gym-sleep, layout, outings, motion
js/
  main.js           Starts the app.
  domain/           The rules. Plain functions, no screen code: dates, numbers, habits, quran (pages and
                    finishing the book), sleep, streaks, gym, outings. types.js describes every saved shape.
  data/             App state, saving (with undo), loading from the Claude database, Mac app backups.
  features/         One file per tab (today, trends, habits, outings) plus the bottom sheets.
                    Each file also registers the tap actions for its own buttons.
  ui/               Shared drawing: rings, charts, icons, colours, toast, and dom.js with patch().
  app/              Wiring: render, router (tabs, midnight), events (taps and keys), actions (the tap registry).
  dev/demo.js       Sample data, loaded only when the page isn't signed in to Claude.
tests/              Rule tests (Node's built-in runner) and the type check.
other/              Not used by the app: docs (architecture review, git and offline plan), mockups,
                    and versions/ (older copies kept as restore points).
backups/            Where the Mac app writes backups unless you pick another folder (Habits › Backups › Change folder). Your data: never published.
```

**The rule between folders:** `domain/` imports nothing from the screen. `features/` and `ui/` can use `domain/` and `data/`.

## How a tap works

1. The button has `data-act="name"`.
2. `app/events.js` finds the handler that a feature registered for that name (`registerActions` in `app/actions.js`).
3. The handler changes `state` and saves.
4. `render()` builds the tab's HTML, and `patch()` in `ui/dom.js` changes only what is different on screen.

## Checks

```
npm test            # 42 tests for the rules (or: node --test tests/)
npm run typecheck   # type check with the TypeScript that ships inside VS Code
```

Neither needs `npm install`.

## Restore points

- `other/versions/index-before-modules.html`: the last single-file version, before the split into folders.
- `other/versions/modules-before-outings/`: the split version, before the Outings upgrade.
- Published artifact versions `1797235251-0e49` (readable single file) and `1797232616-1c29` (before renaming).

## Next

See `other/docs/PLAN-GIT-AND-OFFLINE.md` and `other/docs/ARCHITECTURE-REVIEW.md`.
