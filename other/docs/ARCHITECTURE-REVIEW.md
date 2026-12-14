# Daily Habits: architecture review and proposed structure

*Review date: 2026-12-14. Based on `index.html` (1,367 lines, 158 KB).*

---

## 1. Where the app stands today

| What | Today |
|---|---|
| Files | One `index.html`: ~500 lines of CSS, ~840 lines of JS, plus 19 full copies in `versions/` (2.1 MB) |
| Size | 158 KB in 1,367 lines, so many lines are 600 to 1,400 characters long |
| Code units | ~180 functions and arrow helpers in one block scope, 74 tap actions in one `if/else` chain |
| State | One global `S` object with ~40 keys (`od`, `om`, `osr`, `oq`, `ofr`, `oty`, `of`, `pm`, `zn`…) |
| Rendering | Whole-tab `innerHTML` string rebuilt on every tap (`render()` is called from 37 places) |
| Storage | `window.claude.use('db')`, a Firestore-style API hosted by Claude. If it is missing, the app falls back to **demo mode, where nothing is saved** |
| Backups | Only when the Mac desktop app is open and has file access |
| History | Manual `versions/index-before-*.html` copies, no git |
| Tests | None |

### What's already good (keep these)

You've made some solid calls, and they're worth keeping through any rewrite:

- **One document per day plus a pending buffer** (`S.pend`, `flush()`, `serial()`, 400 ms debounce). Taps feel instant and writes are batched and kept in order. That's the right idea, and it's the core of offline-first.
- **Safe backups.** Writing to `.tmp` and then `rename` is atomic, and `old > n` refuses to overwrite a bigger backup with a partly loaded one. Most hobby apps don't do this.
- **Escaping everywhere** with `esc()`, so there's no HTML injection from habit names or notes.
- **Accessibility**: `aria-label`, `aria-pressed`, `aria-live` toasts, `prefers-reduced-motion`, focus rings.
- **Tolerant readers for old data**: `stp()`, `plc()` and `tys()` read every past outing shape.
- **CSS custom properties** for the theme (`--bg`, `--card`, `--ink`…). This makes splitting out a `tokens.css` easy.

---

## 2. Feedback, ordered by impact

### 2.1 The app can't run without Claude's server *(the biggest issue)*
`boot()` at `index.html:1353` asks `window.claude.use('db')`. With no answer, it calls `demo()` and nothing is ever saved. The page itself is also served by claude.ai. So if you're signed out, or Claude is down, you can't log a habit. The `S.slow` banner covers a slow connection, but not "no Claude at all".

**Fix:** make the browser's own database (IndexedDB) the source of truth, and treat any server as an optional sync target. See section 3.

### 2.2 No version control
`versions/` holds 19 full copies of the file. You can't see *what* changed between two copies, revert one feature, or let two Claude sessions work safely. Your notes already record a publish conflict between parallel sessions.

**Fix:** `git init` today. Each `index-before-X.html` becomes a commit named "X". Branches replace the "two sessions editing one file" problem.

### 2.3 Everything lives in one scope, so every change touches everything
Domain rules (Quran page wrap-around, khatm counting, streaks, gym days), drawing (SVG rings, charts), data (flush, snapshots) and UI (sheets, toasts) all sit side by side. For example, `card()` (`index.html:663`) decides the habit type, builds 7 different layouts and writes ARIA text in one 20-line function.

**Fix:** split by **layer** (domain / data / UI) and by **feature** (today / trends / outings / habits). See section 4.

### 2.4 Names are too short to maintain
- Day fields `F=['v','b','q','p','g','w','s','z','k']` (`index.html:576`) mean value, bitmask, late-mask, page, gym flag, workout, sets, sleep, khatm flag. You only know that by reading all the code.
- Helpers like `frx`, `fr`, `kf`, `mk`, `pk`, `fd`, `nk`, `grp`, `wc`.
- State keys like `S.od`, `S.ofr`, `S.oty`.

Minified-style code saves nothing here. The browser doesn't care, and a build tool minifies for you. It costs you (and Claude) time on every change.

**Fix:** readable names in the source, and a typed data model (section 5).

### 2.5 Full re-render on every tap
`setVal()` → `render()` rebuilds the whole tab as an HTML string. `anim()`, `prevF`, `sameDays()` and the `.hb::before` scaleX trick all exist to hide that. Your notes show the phone lag you chased came from this.

**Fix:** a small component library that updates only what changed (section 4.2). Then the animation workarounds can go.

### 2.6 Data shape has no version or migrations
The backup has `format: 1`, but the live docs don't. Outings already exist in three shapes, and every reader must handle all of them forever.

**Fix:** a `schemaVersion` and a `migrations.ts` that upgrades old records once, on load. Readers then only see the latest shape.

### 2.7 No tests on tricky logic
`isWrap`, `readW`, `khatmD`, `hstats` (streaks) and `dayFr` are pure functions with edge cases (finishing the Quran and starting again, a habit added mid-month, sleep crossing midnight). One wrong change silently corrupts history.

**Fix:** move them to `src/domain/` and add unit tests (Vitest). They're already almost pure, so this is cheap.

### 2.8 Smaller items
- **Google Fonts** (`index.html:11`) is a network request. Offline it falls back to system fonts. Self-host Inter and Nunito, or drop them, since the system font is listed first anyway.
- **`setInterval` every 60 s** for the date change. `visibilitychange` plus one timer to midnight is cheaper on battery.
- **One giant click handler** (`index.html:1188`). A map of `action → function` per feature is easier to search and test.
- **Demo data generator** (`demo()`) ships in production code. Move it to `src/dev/`.
- **Backup path is hard-coded** (`BK`), so it only works on your Mac.

---

## 3. Fully offline: how to get there

### The idea in one line
> Save every tap to the device first. Sync to a server later, if there is one.

This pattern is called **local-first** (or offline-first). It has three layers:

1. **App shell offline.** A *service worker* caches the HTML, JS, CSS, icons and fonts, so the app opens with no connection. You add a *web app manifest* so it installs to the home screen like a real app (a **PWA**).
2. **Data on the device.** **IndexedDB** (the browser's built-in database) holds habits, days and outings. Every tap writes here first, instantly.
3. **Optional sync.** A background step pushes local changes to a server and pulls changes from other devices. If the server is down, nothing breaks. Changes just wait in a queue.

### Recommended stack

| Piece | Choice | Why |
|---|---|---|
| Build tool | **Vite** | Dev server with instant reload; bundles and minifies many files into a small build |
| Offline shell | **vite-plugin-pwa** (Workbox) | Generates the service worker and manifest for you |
| Local database | **Dexie.js** (wraps IndexedDB) | Simple API, live queries, widely used, small |
| Hosting | **Cloudflare Pages** or **GitHub Pages** | Free static hosting; push to git and it deploys |
| Sync (optional) | See options below | |

### Sync options (pick one; you can add it later)

| Option | Effort | Notes |
|---|---|---|
| **A. No sync, file backups only** | Lowest | Each device has its own data. Export and import JSON to move it. Good enough if you only track on your phone. |
| **B. Firebase Firestore with offline cache** | Low | Claude's db API is already Firestore-shaped (`doc`, `collection`, `onSnapshot`, `update`, `set`, `where/orderBy/limit`, `metadata.fromCache`), so `flush()` and `boot()` barely change. Firestore keeps its own IndexedDB cache, so it works offline and syncs phone ↔ Mac. You need a free Google project. |
| **C. Dexie Cloud** | Low-medium | Sync add-on built for Dexie, with sign-in included. |
| **D. Self-hosted (PocketBase, Supabase)** | Medium-high | Full control, more to run yourself. |
| **E. Keep Claude's db as one sync target** | Medium | Write a `ClaudeSync` adapter behind the same interface. It only works when the page runs inside Claude, so it's a nice extra but can't be the only one. |

**My recommendation:** start with **Dexie plus PWA plus option A** (fully offline, zero dependencies). Your existing `backups/habits-latest.json` already holds every habit, day and outing in one file, so it doubles as the import for moving your data over. If you want phone ↔ Mac sync, add **option B** next. It's the smallest change from what you have now.

### The key design rule: a storage adapter
The UI should never call `db.doc(...)` directly. It calls a repository:

```ts
// src/data/repo.ts
export interface Repo {
  habits$(): Observable<Habit[]>;          // live list
  days$(from: string, to: string): Observable<DayEntry[]>;
  saveEntry(e: DayEntry): Promise<void>;
  saveHabit(h: Habit): Promise<void>;
  deleteHabit(id: string): Promise<void>;
  outings$(): Observable<Outing[]>;
  saveOuting(o: Outing): Promise<void>;
}
```

Then `LocalRepo` (Dexie), `DemoRepo` (in memory), and later a sync layer all fit behind it. Swapping storage never touches a view again.

### iPhone caveats (important for "fully offline")
- **Install it to the Home Screen.** Safari can clear site data that hasn't been used for a while. Installed Home Screen web apps are treated far better, and WebKit grants `navigator.storage.persist()` mostly to them. Call `persist()` on first launch and show the result in Settings.
- **Home Screen and Safari keep separate storage.** Data logged in a Safari tab won't show in the installed app, so use one or the other.
- **Still keep backups.** Add an "Export backup" button (JSON + CSV via the Share sheet → Files or iCloud Drive) and a weekly reminder. Keep the Mac auto-backup you already built.
- If you ever want a "real" App Store-style app, **Capacitor** can wrap the same code later without a rewrite.

---

## 4. Proposed project structure

```
habit-track/
├── index.html                  # tiny: <div id="app"> + <script type="module" src="/src/main.ts">
├── package.json
├── vite.config.ts              # includes vite-plugin-pwa
├── tsconfig.json
├── public/
│   ├── manifest.webmanifest    # name, icons, theme colour, display: standalone
│   ├── icons/                  # 192, 512, maskable, apple-touch-icon
│   └── fonts/                  # self-hosted Inter / Nunito (optional)
├── src/
│   ├── main.ts                 # boot: open db, run migrations, mount app, register SW
│   ├── app/
│   │   ├── App.tsx             # tab bar + router outlet
│   │   ├── router.ts           # #today, #trends/:id, #outings, #habits
│   │   └── store.ts            # UI state only (selected day, open sheet, search text)
│   │
│   ├── domain/                 # PURE logic: no DOM, no storage. 100% unit tested.
│   │   ├── dates.ts            # key(), addDays(), parseKey(), weekOf()
│   │   ├── habit.ts            # goalFor(), valueFor(), isDone(), progressText()
│   │   ├── streaks.ts          # currentStreak(), bestStreak(), perfectDays()
│   │   ├── quran.ts            # page wrap-around, khatm count
│   │   ├── prayers.ts          # bitmask on-time / made-up
│   │   ├── sleep.ts            # hours from intervals, crosses midnight
│   │   ├── gym.ts              # workout sets, personal bests
│   │   └── outings.ts          # normalise stops/places/tags
│   │
│   ├── data/
│   │   ├── schema.ts           # TypeScript types + SCHEMA_VERSION
│   │   ├── migrations.ts       # v1 → v2 → … run once on load
│   │   ├── db.ts               # Dexie tables + indexes
│   │   ├── repo.ts             # Repo interface (section 3)
│   │   ├── localRepo.ts        # Dexie implementation
│   │   ├── demoRepo.ts         # in-memory sample data
│   │   ├── backup.ts           # export/import JSON, CSV
│   │   └── sync/               # optional, later
│   │       ├── queue.ts        # outbox of unsynced changes
│   │       └── firestore.ts    # or claude.ts / dexieCloud.ts
│   │
│   ├── features/
│   │   ├── today/
│   │   │   ├── TodayView.tsx
│   │   │   ├── WeekStrip.tsx
│   │   │   ├── RingsHero.tsx
│   │   │   └── cards/          # one component per habit type
│   │   │       ├── CheckCard.tsx
│   │   │       ├── CountCard.tsx
│   │   │       ├── LabelsCard.tsx   # prayers
│   │   │       ├── PageCard.tsx     # Quran
│   │   │       ├── SetsCard.tsx     # push-ups
│   │   │       ├── GymCard.tsx
│   │   │       └── SleepCard.tsx
│   │   ├── trends/
│   │   │   ├── TrendsView.tsx
│   │   │   ├── HabitDetail.tsx
│   │   │   ├── YearCalendar.tsx
│   │   │   ├── Heat6.tsx
│   │   │   └── ExerciseView.tsx
│   │   ├── outings/
│   │   │   ├── OutingsView.tsx
│   │   │   ├── OutingSheet.tsx
│   │   │   └── OutingSearch.tsx
│   │   └── habits/
│   │       ├── HabitsView.tsx
│   │       ├── HabitEditor.tsx
│   │       └── BackupCard.tsx
│   │
│   ├── ui/                     # reusable, feature-agnostic
│   │   ├── Rings.tsx           # the SVG ring drawing
│   │   ├── LineChart.tsx       # monotone curve, drag-to-read
│   │   ├── Sheet.tsx
│   │   ├── Toast.tsx           # with undo
│   │   ├── Icon.tsx + icons.ts
│   │   └── confetti.ts
│   │
│   └── styles/
│       ├── tokens.css          # colours, radii, fonts, Night Paper theme
│       ├── base.css            # reset, buttons, focus
│       └── (component CSS sits next to each component, or CSS modules)
│
├── tests/
│   ├── domain/                 # quran.test.ts, streaks.test.ts …
│   └── e2e/                    # Playwright: log a habit offline, reload, still there
│
└── docs/
    ├── ARCHITECTURE.md
    └── DATA-MODEL.md
```

### 4.1 The dependency rule
```
features/ ─▶ ui/
    │
    ▼
 domain/  ◀── data/
```
- `domain/` imports **nothing** from the app. It can be tested on its own.
- `features/` read data only through `repo`, never through Dexie or Firestore directly.
- `ui/` knows nothing about habits; it draws rings, charts and sheets.

### 4.2 Which UI library?
You're writing components already, just as strings. Pick one that keeps the same feel:

- **Preact + Signals** (my pick): React-style components in about 4 KB. Signals update only the changed text or ring, which removes the full re-render and most of `anim()`. It has the most examples for you and for Claude to draw on.
- **Svelte**: also great and very fast, but it has its own file format.
- **Stay vanilla + lit-html**: the smallest jump from your template strings, but you manage more yourself.

Use **TypeScript** whichever you choose. Most of the bugs you've hit (wrong field, old shape, missing `labels`) are the kind it catches before you run the app.

---

## 5. A clearer data model

Today one day document holds nine parallel maps keyed by habit id:
```js
{ d:'2026-12-14', v:{pray:3,water:3}, b:{pray:7}, q:{pray:1}, p:{quran:120}, s:{pushups:[20]}, z:{sleep:[…]}, … }
```

Proposed: **one entry per habit per day**, with readable fields:

```ts
// src/data/schema.ts
export const SCHEMA_VERSION = 2;

export type HabitType = 'check' | 'count' | 'page' | 'sleep';

export interface Habit {
  id: string; name: string; icon: string; color: string;
  type: HabitType; goal: number; unit?: string;
  labels?: string[];          // prayers: Fajr, Dhuhr…
  allowMakeUp?: boolean;
  quickAdds?: number[];
  trackSets?: boolean; gymMode?: boolean; gymGoalSets?: number;
  pageTotal?: number; startPage?: number; khatmBase?: number;
  order: number; since?: string; archived?: boolean;
  updatedAt: number;          // for sync
}

export interface DayEntry {
  id: string;                 // `${date}:${habitId}`
  date: string;               // '2026-12-14'
  habitId: string;
  value: number;              // was v
  doneMask?: number;          // was b (prayers ticked)
  lateMask?: number;          // was q (made up)
  page?: number;              // was p
  finishedBook?: boolean;     // was k
  sets?: number[];            // was s
  sleep?: { start: number; end: number }[];   // was z
  gym?: { on: boolean; exercises: { name: string; sets: { reps: number; kg: number }[] }[] }; // was g + w
  updatedAt: number;
}

export interface Outing {
  id: string; date: string; time?: string;
  stops: { place: string; tags: string[] }[];
  with: string[]; rating?: number; goAgain?: boolean; note?: string;
  updatedAt: number;
}
```

Dexie tables and indexes:
```ts
db.version(2).stores({
  habits:  'id, order',
  entries: 'id, date, habitId, [habitId+date]',
  outings: 'id, date',
  meta:    'key',              // schemaVersion, lastBackupAt, persistGranted
});
```

Why this shape is better:
- A habit's history is one indexed query (`[habitId+date]`), not a scan of every day.
- Each tap writes one small record, which makes sync conflicts rare and easy to settle (last `updatedAt` wins per habit per day).
- Adding a new habit type adds a field, not a new parallel map.

`migrations.ts` converts your current `habits-latest.json` (format 1) into this shape, so moving your data over is one import.

---

## 6. Roadmap (do it in small, safe steps)

| Phase | What | Result | Size |
|---|---|---|---|
| **0. Safety** | `git init`, commit the current `index.html`, add `.gitignore`, stop making `versions/` copies | Real history; parallel sessions use branches | 15 min |
| **1. Split, don't change** | Vite project; move CSS to `styles/`, JS into `domain/`, `data/`, `features/` as plain modules; keep the Claude db | Same app, readable files | 1 to 2 sessions |
| **2. Test the rules** | Vitest tests for quran, streaks, prayers, sleep, gym | Safe to refactor | 1 session |
| **3. Go offline** | Dexie + `LocalRepo`, import `habits-latest.json`, PWA manifest and service worker, host on Cloudflare or GitHub Pages, `persist()` + export button | **Works with no Claude and no internet** | 1 to 2 sessions |
| **4. Modernise UI** | TypeScript + Preact, one component per card type, new data model via migration | Smooth taps, easy new features | 2 to 3 sessions |
| **5. Sync (optional)** | Firestore or Dexie Cloud behind `repo` | Phone ↔ Mac in sync | 1 session |

Keep the current Claude artifact running until phase 3 is in daily use on your phone, then retire it or keep it as a read-only view.

---

## Sources
- [Workout Tracker PWA (Vite + Dexie + vite-plugin-pwa + Vitest/Playwright)](https://cdn.jsdelivr.net/gh/alexanderop/workouttracker@main/README.md)
- [Local-First Architecture for Progressive Web Apps (OpenReplay)](https://blog.openreplay.com/local-first-pwa-architecture/)
- [Building True Offline-First PWAs: Architecture Patterns (2026)](https://alamb-hex.github.io/blog/2026/01/21/building-true-offline-first-pwas)
- [Meelio architecture: local-first app with vite-plugin-pwa](https://www.mintlify.com/zainzafar90/meelio/development/architecture)
- [Comparing local-first frameworks and approaches (Neon)](https://dev.to/neon-postgres/comparing-local-first-frameworks-and-approaches-1hgn)
- [Best IndexedDB wrapper (RxDB, vendor article)](https://rxdb.info/articles/indexeddb/best-indexeddb-wrapper.html)
- [WebKit: Updates to Storage Policy](https://webkit.org/?p=14403)
- [Apple forums: Safari iOS PWA data persistence beyond 7 days](https://developer.apple.com/forums/thread/710157)
- [iOS Safari limitations for offline apps](https://swoff.netlify.app/docs/concepts/ios-safari-limitations)
