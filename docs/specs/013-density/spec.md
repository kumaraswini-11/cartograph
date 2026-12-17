# 013 — Density

**Status:** Draft
**Milestone:** M6 Depth
**Depends on:** 003-dependency-map, 004-detail-pane, 005-structural-insights, 007-organization-dashboard, 008-repository-analysis, 009-file-explanations

## Summary

The map, the pane, the dashboard and every stored answer carry more of what
the product already knows, in less space, and say where each fact came from.

Cartograph is a dense developer tool: someone scans a lot of names at once,
and the layout should assume that rather than fight it (`docs/project-doc.md`,
the interface). Today the map knows things it doesn't show — how many files
lean on a row, what kind of import each edge is, which files a folder holds
past the first few — and stored answers age silently when the parser moves
on. This spec deepens what every screen carries per glance, without one
pixel moving for its own sake, and makes the product honest about its own
versions. Nothing here is guessed either: every addition is a fact the
parser, the edges or storage already holds.

## Requirements

### Panels that scroll

- **FR-001** When a panel holds more than `PANEL_ROW_LIMIT` = 12 files, its
  rows shall form a window of `PANEL_ROW_LIMIT` rows that scrolls through the
  panel's files, rather than a fixed first few with the rest unreachable on
  the map.
- **FR-002** While rows of a panel are scrolled out above the window, the
  panel shall show a row at its top saying how many; the same below. Each is
  a button: the top one pages the window up, the bottom one down.
- **FR-003** Edges shall connect to a file's row while it's in the window,
  and to the overflow row standing for it while it isn't, so no edge
  vanishes because its file scrolled away.
- **FR-004** Scrolling a panel's window shall never change the panel's size,
  so the layout never recomputes for it.
- **FR-005** When a file is selected from the detail pane or anywhere a path
  is chosen, the window of its panel shall scroll so the file's row is in it.
- **FR-006** Scrolling the window shall work with the pointer's wheel over
  the rows and from the keyboard alone, with the focus always visible.
- **FR-007** A panel of at most `PANEL_ROW_LIMIT` files shall show no
  overflow rows and no scroll behaviour.

### What the map carries

- **FR-008** Every file row in a panel shall show the file's fan-in and
  fan-out, each in its direction's colour and with a mark that carries the
  direction without colour.
- **FR-009** A closed box shall show how many files it holds and its fan-in
  and fan-out, as its panel's header already does.
- **FR-010** An edge standing for several file edges shall draw thicker than
  one standing for a few, the thickness growing gently enough that one
  heavily imported file doesn't dominate, and never as the edge's only
  meaning.
- **FR-011** Every count on the map shall equal what the detail pane lists
  for the same file or box.

### The centre column

- **FR-012** The centre column shall offer two views, the map and the
  routes, as named tabs in a bar that is always present, the routes tab
  carrying its count.
- **FR-013** When the routes view is chosen, the map shall stay as it was —
  its position, its open panels, its selection — so returning to it loses
  nothing.
- **FR-014** The routes view shall be a table of every route recovered: its
  method, its full path, and the file and line that declare it, with the
  header held in view while the table scrolls.
- **FR-015** When a route's row is chosen, the selection shall move to the
  file that declares it, and the detail pane shall show that file while the
  table stays open.
- **FR-016** While a route's row is hovered, the file shall be marked as
  paths are marked everywhere, in the pane and on the map.
- **FR-017** Where no route was recovered, the routes view shall say why, as
  the detail pane says today: no routes in the code, or a framework whose
  routes can't be recovered exactly, and what was left out with its reason.
- **FR-018** When the summary's routes count is chosen, the centre column
  shall show the routes view.
- **FR-019** When a file's path is chosen anywhere but the routes view's
  rows — a list of dependents, an explanation, the chat — the centre column
  shall show the map, where the file stands revealed, since a path chosen is
  a file someone wants to see in context.

### Insights that mean something here

- **FR-020** The system shall report a file as heavily imported when its
  fan-in passes the far-out fence — the upper quartile of the fan-in of all
  imported files, plus `FAR_OUT_RANGES` = 3 times the interquartile range —
  and is at least `HEAVY_FAN_IN_FLOOR` = 5. This supersedes the fixed
  threshold of `005` FR-003: unusual means unusual in this repository.
- **FR-021** Each kind of insight shall state one fixed sentence under its
  heading saying what the kind means, in the glossary's words, so someone
  new to the repository learns what they're looking at.
- **FR-022** The insights section shall still carry no count anywhere, so it
  never reads as a number of issues found (`005` C-05).

### What the pane carries

- **FR-023** In a file's lists of dependencies and dependents, each row
  shall name every way its edge differs from a plain value import:
  re-export, dynamic import, `require()`, or type-only. A plain edge carries
  no mark.
- **FR-024** When a file is selected, the detail pane shall show the names
  the file exports, the first `EXPORTS_SHOWN` = 10 of them with how many
  more when there are more, or that it exports nothing named.
- **FR-025** When a file is an entry point, the detail pane shall say which
  convention reaches it — its framework loads it, a package manifest names
  it, or a tool finds it by name — in place of the bare fact that it is one.

### Explanations that show their provenance

- **FR-026** With every explanation shown, the detail pane shall state which
  model wrote it, whether it was written then or read from the cache, and
  whether the call was traced — and where, or why not.
- **FR-027** When a file no longer exists at the repository's latest commit,
  its stale explanation shall say the file is gone, distinct from having
  changed.

### Results that know their version

- **FR-028** Every stored analysis shall record which version of the
  parser's contract and which version of detection's contract produced it.
- **FR-029** When an analysis was stored under a contract older than the
  current one, its page shall say so and offer a re-run, instead of showing
  the map. _Why not show it:_ an older result never looked for what the
  current contract reads, so its map would present as checked-and-empty what
  was never checked.
- **FR-030** Reading a stored result shall never fail for its version alone:
  the version is read leniently, before the contract is enforced.

### The dashboard's table

- **FR-031** The dashboard shall list analyses as a table — repository,
  latest run's state, the commit mapped, when the run started and when it
  finished — with the header held in view while the table scrolls.
- **FR-032** Times on the dashboard shall read as how long ago — minutes,
  hours or days — frozen at the moment the page was rendered.
- **FR-033** While any run is unfinished or stale, the dashboard shall tally
  its analyses by state — running, stale, done, failed — so the page's
  header says how the organization's work stands at a glance.
- **FR-034** The dashboard shall show at most `DASHBOARD_LIMIT` = 100
  analyses, the latest first, and say when it's showing the latest rather
  than all of them.

### The theme, without a script

- **FR-035** The page shall render in the right palette — the person's
  choice, or the system's while they haven't chosen — from the first byte
  the server sends, with no inline script and no flash of the other palette,
  whether or not scripts run at all.
- **FR-036** Both palettes shall stay the hand-tuned palettes they are; this
  spec changes how the choice reaches the page, never the colours.

### The rail's fixed places

- **FR-037** A role no file has shall stay listed in the rail, disabled, so
  the rail's rows sit in the same places for every repository and a missing
  role reads as a fact.

### The quiet pages

- **FR-038** The home page shall show what an analysis looks like: a picture
  of a real map, drawn from a real repository — never a mockup, never
  decoration — with the picture's size reserved so the page doesn't shift as
  it loads.
- **FR-039** The home page shall say, in a few short lines, what an analysis
  carries — the map, the blast radius, answers grounded in the parsed facts —
  and the rule it rests on: nothing on the map is guessed.
- **FR-040** The organization page shall list the organization's members,
  each named with their role in it and the reader marked among them, and its
  invitations not yet accepted, as pending.

## Constraints

- **C-01** Density never costs reachability. Every new row, count, tab and
  button works from the keyboard alone, targets stay at least WCAG 2.2's
  minimum size, and no text drops below its contrast floor.
  _Why:_ density invites two easy failures — text dimmed with opacity below
  the contrast floor, and rows that answer only to the mouse.
  _Looks fine until:_ a row shrinks under 24 pixels to fit more in, and
  someone on keyboard or touch can't reach it.
- **C-02** Nothing moves that wasn't clicked. Scrolling a panel, opening the
  routes view and tallying the dashboard animate nothing, and reduced motion
  is respected as before.
  _Why:_ the project doc's rule.
  _Looks fine until:_ a scrolling window "smoothly" animates and the rows
  swim under the pointer.
- **C-03** Every added fact is derivable or parsed. Counts, kinds, exports
  and conventions come from the parser's result or the edges, never inferred
  by a model and never recomputed against the rule that counts equal lists.
  _Why:_ the rule everything rests on, applied to the new facts.
  _Looks fine until:_ a fan count is derived one way on the map and another
  in the pane, and they disagree on one file.
- **C-04** The shell's columns don't move. The rail, the centre and the
  detail pane stay where `003` settled them; the centre gains views within
  its own column, the pane loses the routes table to them, and nothing else
  relocates.
  _Why:_ the shell is built once; this spec adds within it.
  _Looks fine until:_ someone reads "routes move to the centre" as licence
  to rearrange the columns.
- **C-05** The parser's result stays the contract. Exports join it as a
  parsed fact; nothing the pane shows about exports is derived in the
  browser beyond counting them.
  _Why:_ `001` C-01 — the parser is the one place that reads code.
  _Looks fine until:_ someone parses export names out of the file's source
  in the browser "just for display".
- **C-06** Backwards honesty. Contracts change here — the parser reads more,
  detection says more — and everything stored before them falls under
  FR-029, shown honestly rather than read leniently into gaps.
  _Why:_ a result missing whole fields isn't a partial answer; it's a wrong
  one with missing evidence.
  _Looks fine until:_ a lenient reader fills absent exports with empty
  lists and every old file reads "exports nothing named".
- **C-07** The blast radius stays complete. Nothing in this spec caps the
  walk; a cap at any depth, however wide, is refused.
  _Why:_ "what breaks if this changes" is the question the product exists
  for; a partial answer to it is the exact failure it's meant to prevent.
  _Looks fine until:_ "two levels is most of the answer" quietly becomes
  "two levels is the answer".

## Edge cases

- A panel of exactly `PANEL_ROW_LIMIT` + 1 files → the window scrolls by one
  row; both overflow rows are present, one disabled at the window's end.
- A file selected while its panel is closed → the box opens and the window
  lands with the row in it, as opening already reveals.
- A file whose edges are all plain → its neighbour rows carry no marks at
  all; the column of marks never appears for its own sake.
- A barrel file exporting hundreds of names → the pane shows the first
  `EXPORTS_SHOWN` and how many more, never a wall of names.
- A file with no exports and no dependents → its facts say so plainly; the
  rows don't vanish.
- A repository whose files all share one fan-in → the interquartile range is
  zero, the fence is the fan-in itself, and nothing passes it: no heavily
  imported insight, which is right — nothing is unusual there.
- A repository of very few files → `HEAVY_FAN_IN_FLOOR` keeps a fan-in of
  two or three from reading as heavy.
- No routes recovered and none recoverable → the routes tab shows zero and
  the view says why; the tab is not hidden, so the bar never shifts.
- An analysis stored before this spec → falls under FR-029 the day this
  ships, by design: this spec's own contract steps are the first thing the
  versioning guards.
- An organization with more analyses than `DASHBOARD_LIMIT` → the latest
  are shown and the page says so.
- A member who has never chosen a theme, with scripts off → the system
  palette from the first byte.
- The routes view open with a file in the pane, and a dependent's path
  chosen from the pane → the centre returns to the map, the file revealed;
  choosing another route's row keeps the table open (the two never fight).
- An organization of one member and no pending invitations → the members
  list holds the reader's one row, and the pending list reads as none.
- A home page visited with a slow connection → the picture's space is
  already there; the page never shifts as it arrives.

## Acceptance criteria

| ID    | Given / When / Then                                                                                                                                                               | Covers               | Verified by |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ----------- |
| AC-01 | Given a panel of more than `PANEL_ROW_LIMIT` files, when its rows are scrolled through, then every file is reachable, the panel never changes size and no edge vanishes           | FR-001..FR-004       | browser     |
| AC-02 | Given the keyboard alone, when a panel's window is paged with its overflow rows, then every row can be reached and selected, with the focus visible throughout                    | FR-006, C-01         | browser     |
| AC-03 | Given a file past the window, when its path is chosen in the detail pane, then the window scrolls it into view                                                                    | FR-005               | browser     |
| AC-04 | Given a file row and a closed box, when their counts are compared with the detail pane's lists, then every count equals its list's length                                         | FR-008..FR-011, C-03 | test        |
| AC-05 | Given edges bundling different counts, when the map is read, then thicker lines stand for more imports and the thicknesses cap visibly below dominance                            | FR-010               | browser     |
| AC-06 | Given the routes tab chosen, when rows are clicked and hovered, then the pane follows the selection, the table stays open, and the map is unchanged when shown again              | FR-012..FR-016       | browser     |
| AC-07 | Given a repository with no recoverable routes, when the routes view is read, then it says why, and the tab bar never shifts                                                       | FR-017               | browser     |
| AC-08 | Given a repository whose fan-in distribution is known, when the heavily imported insight is computed, then its files are exactly those past the fence and at least the floor      | FR-020               | test        |
| AC-09 | Given the insights section, when it is read, then each kind present states its fixed sentence and no count appears anywhere                                                       | FR-021, FR-022       | browser     |
| AC-10 | Given a file imported by re-export, dynamic import, `require()` and type-only edges, when its dependents are listed, then each row carries its marks and plain rows carry none    | FR-023               | browser     |
| AC-11 | Given a file with named exports, when it is selected, then the pane names them up to `EXPORTS_SHOWN` with the count of the rest; checked against the file by hand                 | FR-024               | browser     |
| AC-12 | Given a page route and a configuration file, when each is selected, then the pane says which convention reaches it                                                                | FR-025               | browser     |
| AC-13 | Given an explanation, when it is read, then its provenance line names the model, says cached or new, and says where it's traced or why not                                        | FR-026               | browser     |
| AC-14 | Given a file deleted since the analysis, when its explanation is shown, then it says the file is gone rather than changed                                                         | FR-027               | browser     |
| AC-15 | Given an analysis stored under the previous contracts, when its page is opened, then it says the analysis was stored by an older version and offers a re-run, and no map is shown | FR-028..FR-030       | browser     |
| AC-16 | Given the dashboard with runs in several states, when it loads, then the table shows the columns, the tally reads right, and the header holds while the rows scroll               | FR-031..FR-033       | browser     |
| AC-17 | Given dark chosen while the system is light, when the page loads with scripts disabled, then it renders dark from the first byte                                                  | FR-035, FR-036       | browser     |
| AC-18 | Given a framework whose repository uses none of one role's files, when the rail is read, then the role is listed, disabled, in its fixed place                                    | FR-037               | browser     |
| AC-19 | Given a panel of `PANEL_ROW_LIMIT` or fewer files, when it opens, then no overflow rows appear and nothing scrolls                                                                | FR-007               | browser     |
| AC-20 | Given an analysis with routes, when the summary's routes count is chosen, then the centre column shows the routes view                                                            | FR-018               | browser     |
| AC-21 | Given the routes view open with a file in the pane, when a dependent's path is chosen in the pane or the chat, then the centre shows the map with the file revealed               | FR-019               | browser     |
| AC-22 | Given an organization with more analyses than `DASHBOARD_LIMIT`, when the dashboard loads, then the latest are shown and the page says it isn't all of them                       | FR-034               | browser     |
| AC-23 | Given the home page, when it loads, then it shows a real map's picture without shifting and says what an analysis carries and that nothing is guessed                             | FR-038, FR-039       | browser     |
| AC-24 | Given an organization with members and a pending invitation, when its page is read, then the members are listed with their roles, the reader marked, and the invitation pending   | FR-040               | browser     |

## Golden data

The parser's and detection's contracts grow here (exports, conventions), so
the golden repositories pin the new facts:

| Input                                                      | Expected                                                                 |
| ---------------------------------------------------------- | ------------------------------------------------------------------------ |
| `expressjs/express` @ its pinned commit                    | Each file's export names, pinned; every entry point's convention, pinned |
| `vercel/commerce` @ its pinned commit                      | The same                                                                 |
| `lujakob/nestjs-realworld-example-app` @ its pinned commit | The same                                                                 |

## Out of scope

- Ordering a panel's rows by anything but path — fan-in ordering was
  considered and refused: path order is stable and predictable while the
  window scrolls, and importance is already readable in each row's counts.
- Capping the blast radius at any depth → refused in C-07; `004` owns the walk.
- Changing the palettes' values → FR-036; only the delivery changes.
- Chat presentation of the new facts — the chat's lookups already read the
  same edges; whether lookups surface export names is left to `010`'s
  evolution, not here.
- A public page for shared analyses → `docs/future-improvements.md`. A live
  map on the home page would want exactly that; the committed picture is
  this spec's honest step short of it.
- Managing members — removing one, revoking an invitation, changing a role.
  The organization page lists; it doesn't yet manage.
- The sign-in page and a run's progress page: both carry what they need to.
  The quiet pages this spec grows are the home page and the organization
  page, the two that didn't.

## Open questions

None. Resolved 2026-12-16: the window keeps `PANEL_ROW_LIMIT` = 12 rather
than growing; export display capped at `EXPORTS_SHOWN` = 10 against barrel
files; the heavily-imported fence gains `HEAVY_FAN_IN_FLOOR` = 5 so small
repositories don't noise the insight; the dashboard keeps its form's
labelled layout as it is — denser than it was is the table's job, not the
form's; a path chosen outside the routes view returns the centre to the
map, since a path chosen is a file someone wants to see; the home page
shows a real map's picture rather than staying bare or embedding a live
one; the organization page lists before it ever manages.
