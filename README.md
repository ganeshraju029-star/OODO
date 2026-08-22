# Dayflow

**Every workday, perfectly aligned.**

A human resource management system for companies of 150–2,000 people. Two roles:
**Employee** (their own profile, attendance, leave and pay) and **HR Admin**
(everyone's records, approvals and payroll).

```bash
npm install
npm run dev        # http://localhost:5173
```

Two accounts are seeded, and both are one click away on the sign-in screen:

| Role       | Email                       | Password       |
| ---------- | --------------------------- | -------------- |
| HR Admin   | `avery.stone@dayflow.co`    | `Dayflow!2026` |
| Employee   | `noor.haddad@dayflow.co`    | `Dayflow!2026` |

Other scripts: `npm run build`, `npm test`, `npm run lint`.

---

## The design idea

The product's world is **time** — clocks, shifts, calendars, the turning of a day —
so the interface is built out of that material rather than decorated with it.

### The day-arc

The signature device is a shallow arc spanning **6 AM to 10 PM**, with dawn on the
left and dusk on the right. It is one piece of geometry ([`src/lib/arc.ts`](src/lib/arc.ts))
rendered at four sizes by one component ([`src/components/DayArc.tsx`](src/components/DayArc.tsx)),
so every instance reads as the same object:

- **Sign-in backdrop** — fills to the hour you actually arrived. Sign in at 07:40 and
  it has barely started and is still blue; at 18:20 it is nearly complete and turning
  amber. The caption underneath states the same fact in words.
- **Header clock** — a live arc with today's check-in and check-out plotted on it, so
  the shape of your own day is visible from every screen.
- **Attendance** — the primary visualisation. Check-in is a dawn dot, check-out a dusk
  dot, and the worked span is the filled segment. The stroke runs cool-to-warm across
  the whole day, so a segment's colour says *when* it happened, not just how long.
- **Page headers and table rows** — the same arc at 20% opacity, and in miniature per
  row in the org-wide attendance table.

The stroke fills via `pathLength="1"` and an animated `stroke-dashoffset`, so the one
orchestrated moment — the arc drawing to "now" on sign-in while the dashboard settles
in underneath — needs no path measurement and collapses to an instant state under
`prefers-reduced-motion`.

### Colour

Two lights bound a workday, and the palette is literally that:

| Token     | Value     | Job                                                             |
| --------- | --------- | --------------------------------------------------------------- |
| `--ink`   | `#14213B` | Primary text and dark surfaces — never pure black                |
| `--paper` | `#F7F6F2` | Page background                                                  |
| `--dawn`  | `#2F6FED` | The interactive accent: links, primary buttons, focus rings      |
| `--dusk`  | `#E8873A` | **Only** the check-in/check-out moment and the on-time streak    |
| `--sage`  | `#3D8361` | Approved / present / on-track                                    |
| `--rust`  | `#C7452C` | Rejected / absent / overdue — status only, never decoration      |
| `--slate` | `#6B7280` | Secondary text, captions, metadata                               |

`--dusk` appears in exactly two places in the whole product: the clock button and the
streak chip. `--rust` never appears outside a status.

### Type

- **Source Serif 4** for display sizes only, tracked tight (`-0.025em`) so it reads
  institutional and slightly condensed rather than decorative.
- **Public Sans** for body — drawn originally for civic services, which suits a system
  that handles payroll correctly.
- **IBM Plex Mono** for timestamps, employee IDs, clock times and every column of
  figures. Numbers in HR software should look measured.

### Restraint

Cards are **4px** radius with a 1px hairline border and no shadow — only genuinely
floating things (modals, the palette, popovers, tooltips) get elevation. Motion is
120ms on hover/focus, plus a single 8px slide-up when a leave request resolves from
pending to decided. Numbered `01/02/03` markers appear in exactly one place: the leave
sequence, which is a real process.

---

## What's built

| Route           | Employee                                     | HR Admin                                                        |
| --------------- | -------------------------------------------- | --------------------------------------------------------------- |
| `/sign-up`      | ID, name, email, password, role selector; live password checklist | same                                       |
| `/sign-in`      | Inline error states — never a toast          | same                                                             |
| `/verify-email` | Waiting screen with the arc mid-fill         | same                                                             |
| `/dashboard`    | Today's arc, clock control, quick tiles, quiet activity list | Three-column overview: directory, today's counts, approvals queue |
| `/profile`      | Edits phone, address and photo only — marked with a dawn rule | Edits everything, behind a banner naming whose record it is |
| `/attendance`   | Daily/weekly toggle, arc per day             | Filterable org-wide table with a miniature arc per row, plus amendments |
| `/leave`        | One-screen apply form, 01→02→03 status       | Queue oldest-first, inline approve/reject, a required reason on rejection |
| `/payroll`      | Read-only breakdown, PDF slip                | Structure editor, accuracy checks, run close, register           |
| `/reports`      | —                                            | Attendance trend, headcount, CSV exports, PDF slips and reports  |
| `/employees`    | —                                            | Full directory, sortable and searchable                          |

**⌘K** anywhere opens a command palette that switches HR between employees *without
leaving the page they're on* — the one power-user shortcut in the product.

### Details worth knowing

- **A rejection can't be uncommented.** The reject control demands a sentence before it
  will send, because the employee sees it.
- **Approving leave does three things** — moves the request, draws the days off the
  balance, and marks those dates as leave on the attendance sheet.
- **The on-time streak treats approved leave as neutral**: it neither extends nor breaks
  a run. An absence recorded for today does break it.
- **Payroll won't close over a blocking check** — a missing salary structure or
  deductions exceeding gross pay. Softer flags warn but let you through.
- **Attendance tops itself up.** The demo seeds relative to today, so reopening the tab
  days later fills in the weekdays that passed rather than showing an abandoned org.
- **Weekends never cost leave days** — the apply form counts working days and says so.

### Accessibility

Responsive to 375px with the sidebar folding to a bottom tab bar. Visible `--dawn`
focus rings everywhere. `prefers-reduced-motion` collapses the arc animation to an
instant state. Every status chip pairs its colour with a written label *and* a
shape-distinct glyph, so nothing depends on hue. Tables sort on any column and move
by arrow key. Both charts are single-series with a table-view twin.

---

## How it's put together

React 19 + TypeScript (strict) + Vite, React Router, and no UI framework — the design
system is hand-written CSS in [`src/styles/`](src/styles/).

```
src/
  lib/          arc geometry · dates · the store · seeded org · metrics · exporters
  components/   DayArc and the shell, tables, palette, charts, primitives
  pages/        one file per route
  styles/       tokens → base → components → arc → shell → pages
```

State lives in a small observable store over `localStorage`
([`src/lib/store.ts`](src/lib/store.ts)) read through `useSyncExternalStore`, so a
check-in repaints the header clock, the attendance arc and the admin snapshot in the
same tick. The seeded organisation is deterministic — 46 people, ~12 weeks of
attendance, a live approvals queue — so first load looks the same every time.

The PDF writer is code-split behind [`src/lib/export-actions.ts`](src/lib/export-actions.ts);
it loads on the first export rather than on first paint.

### Tests

`npm test` — 89 tests covering the arc geometry (points sit on the circle, 6 AM and
10 PM anchor the ends), date handling (Monday-anchored weeks, business days, a
spring-forward transition), the metrics (streaks, attendance rates, payroll checks),
the store's leave workflow end to end, and a render smoke test that mounts every page
for both roles.

### Scope

This is a front-end build with no server: accounts, sessions and records live in
`localStorage`, and passwords are stored in the clear because there is nothing to
protect them from. Email verification has no mail behind it, so the waiting screen
offers a button in place of the emailed link. Any real deployment replaces
`src/lib/store.ts` and `src/lib/auth.tsx` with an API client and moves authentication
server-side.
