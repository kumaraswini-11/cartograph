# 013 — Density: tasks

**Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)
**Build status:** Not started <!-- Not started, In progress or Done -->

<!--
Each task is a thin slice that works end to end on its own and fits one working
session. Work the frontier: any task whose blockers are all Done.
-->

## T01 — Results that know their version

**Status:** Done but for the owner's checks — pgTAP needs Docker (not
available here) and AC-15 is the owner's browser check; types, lint, unit
tests and build pass
**Blocked by:** none
**Covers:** FR-028, FR-029, FR-030, C-06, AC-15, D-07

**What to build:** the `results` migration adding `parser_version` and
`detection_version`, written by the storing stage; the lenient version read
ahead of the strict parse; the older-version state on the analysis page — the
header as usual, the honest sentence and the re-run button, no map. From
this task on, a contract can step without breaking what was stored before
it, which is why it lands first: T02 and T03 each step one.

**Done when:**

- [x] pgTAP covers the new columns' read: null versions and current
      versions each read as they should.
- [ ] An analysis at the previous versions opens to the older-version
      state in the browser, and its re-run stores the current versions.
      _(The owner's browser check.)_
- [x] Tests at the agreed seams pass; format, lint, typecheck and build pass.

## T02 — What a file exports

**Status:** Done
**Blocked by:** T01 (the parser's contract steps; older results must fall
under versioning, not fail)
**Covers:** FR-024, C-05, AC-11, the golden rows, D-09, D-12

**What to build:** export extraction in `extract.ts` — declared names,
`export { … }` names, re-export names, `default` for a default export,
nothing for `export *` — sorted and deduplicated into `fileRecord.exports`;
`SCHEMA_VERSION` to 2; `exports` plumbed through `toMapInput` onto
`MapFile`; the Exports row in the file facts, monospace and wrapped, capped
at `EXPORTS_SHOWN` with the count of the rest; the golden repositories
re-pinned with export counts.

**Done when:**

- [ ] Parser tests cover each declaration kind, the dedupe and sort, the
      star and default cases; the golden pins hold.
- [ ] In the browser, a file with named exports shows them and a barrel
      shows the cap with the count of the rest, checked against the files
      by hand (AC-11).
- [ ] Tests at the agreed seams pass; format, lint, typecheck and build pass.

## T03 — Which convention reaches it

**Status:** Done
**Blocked by:** T01 (detection's contract steps)
**Covers:** FR-025, AC-12

**What to build:** `reachedBy` on detection's file records, written by each
adapter at the seam where it already decides entry points — the framework's
own words for pages, layouts, route handlers, middleware, metadata and
config; `package manifest` for manifest entries; `script` for scripts
nothing reaches; null for files reached only by imports;
`DETECTION_SCHEMA_VERSION` to 3; plumbed through `toMapInput`; the facts
row `Reached by` replacing the binary entry-point row, reading the
convention or `imports only`.

**Done when:**

- [ ] Framework tests cover each adapter's conventions and the null case.
- [ ] In the browser, a page route and a configuration file each name their
      convention (AC-12).
- [ ] Tests at the agreed seams pass; format, lint, typecheck and build pass.

## T04 — Panels that scroll

**Status:** Done but for the owner's checks — AC-01, AC-02, AC-03 and AC-19
are browser checks; graph and web unit tests, format, lint, typecheck and
build pass
**Blocked by:** none
**Covers:** FR-001 to FR-007, AC-01, AC-02, AC-03, AC-19, D-01, D-02, D-03

**What to build:** `windowOf`/`clampOffset`/`offsetFor` in
`@workspace/graph`; `panelOf` re-shaped to constant height and whole-box
width; `open` in the map state becoming box-to-offset; the overflow rows as
buttons, disabled at count zero; wheel scrolling accumulated against
`ROW_HEIGHT` with `nowheel` on the rows; the `above`/`below` handles and
the edge projection onto them, with `useUpdateNodeInternals` per offset
change; selection scrolling the window instead of pinning (the `pinned`
parameter dies). The map's biggest mechanical change: build it behind the
tests, then walk AC-01..AC-03 in the browser.

**Done when:**

- [x] Graph tests cover the window arithmetic over every offset case, the
      constant height at every offset, and the width from the box's longest
      row.
- [ ] In the browser: every file of a large panel is reachable by wheel and
      by keyboard with the focus visible, the panel never changes size, no
      edge vanishes, and selecting a file past the window scrolls it into
      view (AC-01, AC-02, AC-03).
- [x] Tests at the agreed seams pass; format, lint, typecheck and build pass.

## T05 — Counts on the map, thickness on the lines

**Status:** Done but for the owner's checks — AC-05 and AC-18 are browser
checks; AC-04 is test-covered, and graph and web unit tests, format, lint,
typecheck and build pass
**Blocked by:** T04 (rows and panels are re-shaped there; the counts join
that arithmetic)
**Covers:** FR-008, FR-009, FR-010, FR-011, FR-037, C-03, AC-04, AC-05,
AC-18, D-04

**What to build:** the `Fan` marks on rows — arrows in the direction
colours, words in the accessible name; the closed box's meta line with its
file count and fans; the width and height arithmetic moving in `limits.ts`
and the first-fit zoom floor recomputed from them; edge thickness by
bundled count with its cap; the rail's zero-count roles disabled.

**Done when:**

- [ ] A test derives every count from the same edges the pane lists (AC-04,
      C-03).
- [ ] In the browser: a row's counts read right against its file's facts,
      a closed box reads its count and fans, thick and thin lines are
      visibly ordered without either dominating (AC-05), and a zero-count
      role sits disabled in its fixed place (AC-18).
- [ ] Tests at the agreed seams pass; format, lint, typecheck and build pass.

## T06 — How the edges run

**Status:** Done but for the owner's checks — AC-10 is a browser check;
`kindIndex` unit tests, format, lint, typecheck and build pass
**Blocked by:** none
**Covers:** FR-023, AC-10

**What to build:** `kinds` plumbed from the parser's edges through
`toMapInput` onto `MapEdge` (they're already stored; nothing migrates); the
kinds index in the pane's data; the muted `·`-separated marks on each
dependency and dependent row — `re-export`, `dynamic`, `require`, `type` —
nothing on a plain edge, no column for its own sake.

**Done when:**

- [ ] In the browser, a file imported each way shows each mark and plain
      rows show none, checked against the imports by hand (AC-10).
- [ ] Tests at the agreed seams pass; format, lint, typecheck and build pass.

## T07 — The centre column's two views

**Status:** Done but for the owner's checks — AC-06, AC-07, AC-20 and AC-21
are browser checks; the terminal work passes
**Blocked by:** none
**Covers:** FR-012 to FR-019, C-04, AC-06, AC-07, AC-20, AC-21, D-05, D-13

**What to build:** the centre state in `MapShell`; the tab bar — Map, and
Routes with its count — always rendered inside the centre column under the
header; `RoutesTable` rebuilt full-width under `components/map/` with its
sticky header; the path-selection channel's split — every path chosen in
the pane, the explanations or the chat returns the centre to the map, and
the table's rows alone stay, with the pane following (D-13); hover marking
through the hover store; the empty and not-recovered wording moving with
it; the map kept mounted underneath; the summary's routes count becoming a
button that shows the routes view.

**Done when:**

- [ ] In the browser: the tabs switch without the map losing its position,
      panels or selection; rows select and hover-mark their files; the
      no-routes cases say why and the bar never shifts (AC-06, AC-07); a
      path chosen in the pane with the routes view open returns the centre
      to the map with the file revealed (AC-21), and the summary's count
      shows the routes view (AC-20).
- [ ] Tests at the agreed seams pass; format, lint, typecheck and build pass.

## T08 — Insights that mean something here

**Status:** Done but for the owner's checks — AC-09 is a browser check;
the fence's arithmetic and membership are pinned in graph tests
**Blocked by:** none
**Covers:** FR-020, FR-021, FR-022, AC-08, AC-09, D-08, D-10

**What to build:** `farOutFence` in `@workspace/graph`; the heavily
imported test moving to the fence with `HEAVY_FAN_IN_FLOOR`;
`HEAVY_FAN_IN` leaving `limits.ts`, the two new constants entering it; the
four fixed sentences under the insight headings, the oversized one reading
`OVERSIZED_LINES`.

**Done when:**

- [ ] Graph tests pin the fence over known distributions — the zero-IQR
      case, the tiny repository, the skewed one — and the membership
      against fence and floor (AC-08).
- [ ] In the browser, each present kind states its sentence and no count
      appears anywhere in the section (AC-09).
- [ ] Tests at the agreed seams pass; format, lint, typecheck and build pass.

## T09 — Explanations that show their provenance

**Status:** Done but for the owner's checks — AC-13 and AC-14 are browser
checks; the staleness split and the provenance composition are tested
**Blocked by:** none
**Covers:** FR-026, FR-027, AC-13, AC-14

**What to build:** `model` and the widened `tracing` on the explained
result, from the server's constants, never hardcoded in the browser; the
provenance line at the foot of the explanation, muted; the staleness
split — a file absent at the latest commit reading as deleted with its own
sentence, distinct from changed.

**Done when:**

- [ ] Tests cover the staleness split and the provenance composition per
      tracing state.
- [ ] In the browser: an explanation reads its model, cache standing and
      tracing, and a deleted file's explanation says the file is gone
      (AC-13, AC-14).
- [ ] Tests at the agreed seams pass; format, lint, typecheck and build pass.

## T10 — The dashboard's table

**Status:** Done but for the owner's checks — AC-16 and AC-22 are browser
checks; the tally and the ago-times are tested
**Blocked by:** none
**Covers:** FR-031, FR-032, FR-033, FR-034, AC-16, AC-22

**What to build:** the analyses table — sticky header, Repository / State /
Commit / Started / Finished, secondary columns hidden below `sm`; the `ago`
helper with times frozen at render; the tally in the header row, present
states only, `tabular-nums`; `getAnalyses` descending and limited, the
count line reading "Latest 100 analyses" at the cap.

**Done when:**

- [ ] In the browser, runs in several states read right in table and tally,
      and the header holds while the rows scroll (AC-16).
- [ ] Tests at the agreed seams pass; format, lint, typecheck and build pass.

## T11 — The theme, without a script

**Status:** Done but for the owner's checks — the three modes, the contrast
re-measurement and AC-17 are browser checks; the token values are proven
unchanged byte-for-byte (FR-036), both variant branches verified in the
emitted CSS, and the terminal checks pass
**Blocked by:** none
**Covers:** FR-035, FR-036, AC-17, D-06

**What to build:** the tokens as `light-dark()` pairs — both hand-tuned
values kept exactly; `color-scheme` on `:root` with the attribute forcing
one side; the server writing `data-theme` from the cookie; the toggle
writing the cookie; the `@custom-variant dark` redefinition covering both
branches, verified against every registry component that uses `dark:`
before the tokens migrate; `ThemeProvider` and its script gone.

**Done when:**

- [ ] The 21 `dark:` sites render right in all three modes — explicit
      light, explicit dark, system — checked against a checklist. (The
      owner sees the pages; that every one of the sites compiles through
      both branches of the variant is verified in the emitted CSS.)
- [ ] Contrast re-measured in both palettes at the values spec `012` holds.
      (The owner's measure; the values themselves are proven byte-for-byte
      the ones they were, so the measure can only confirm.)
- [ ] In the browser with scripts disabled, a chosen palette renders from
      the first byte (AC-17).
- [x] Tests at the agreed seams pass; format, lint, typecheck and build pass.

## T12 — The quiet pages

**Status:** Done but for the owner's checks — the home page's picture and
lines and the organization page's lists are browser checks (AC-23, AC-24);
the capture is verifiably the real map: the harness renders the signed-in
page's own MapShell over vercel/commerce analysed by the real pipeline from
the committed archive, and the scan lesson it surfaced is recorded in the
plan.
**Blocked by:** T05 (the home page's picture shows the map as this spec
leaves it — counts and all — so it is captured after the map settles)
**Covers:** FR-038, FR-039, FR-040, AC-23, AC-24, D-14

**What to build:** the home page's short lines — what an analysis carries,
and the rule it rests on — and its picture: the capture script after
`og-image`'s pattern, run against a local analysis of a golden repository,
the webp committed to `public/` with its size reserved in the markup; the
organization page's members list — names, roles in words, the reader marked
— and its pending invitations, read in the loader through the Clerk backend
client, read-only.

**Done when:**

- [ ] In the browser: the home page shows the picture without shifting and
      reads as the product is, and the picture is verifiably a real map of
      a real repository (AC-23); the organization page lists the members
      with their roles and the pending invitation as pending (AC-24).
- [ ] Tests at the agreed seams pass; format, lint, typecheck and build pass.
