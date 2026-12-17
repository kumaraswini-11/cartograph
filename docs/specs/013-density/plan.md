# 013 — Density: plan

**Spec:** [spec.md](spec.md)
**Status:** Draft

## Approach

The spec lands in three layers. First the contracts: the parser learns to
read export names, detection learns to say which convention reaches an entry
point, and both stored schema versions step up — guarded by the new
versioning feature itself, which therefore lands first. Then the map's
mechanics: panels become scrolling windows with overflow rows, rows and
boxes gain their counts, edges gain thickness. Then the surfaces: the centre
column's two views, the pane's new facts, the insights' fence and sentences,
explanation provenance, the dashboard's table, and the theme's delivery.
Every constant already lives in `packages/graph/src/limits.ts` or joins it;
the new arithmetic (windows, fence) goes in `@workspace/graph`, pure, where
the tests can reach it.

## Modules and interfaces

### `@workspace/parser` — exports (FR-024, C-05)

`extract.ts` already walks every import kind; it grows a sibling read of
export declarations per file:

- `export const x` / `export function f` / `export class C` / `export
interface` / `export type` → the declared names.
- `export { a, b as c }` → the exported names (`c`, not `b`).
- `export { x } from "./y"` (a re-export) → the names, here too: they are
  what the barrel offers.
- `export default` → the literal name `default`.
- `export * from "./y"` → nothing: what it re-exports can't be known without
  resolving the target, and the contract doesn't guess. (Coverage already
  tracks the edge; the names stay unknown honestly.)

And the CommonJS forms, which the first draft of this list missed and the
express golden repo exposed (it read zero names, a checked-and-empty lie on
one of the two pinned repositories — FR-024 says the names the file
exports, and these are):

- `exports.name = …`, `module.exports.name = …` and their `["name"]`
  spellings → the name.
- `Object.defineProperty(exports, "name", …)` → the name, except
  `__esModule`, the compiler's own marker.
- `module.exports = { a, b }` written plainly → the keys; with a spread or
  a computed key, and for `module.exports =` anything else and `export =`,
  → `default`: the whole module is one value, which is how its consumers
  import it.

`fileRecord` gains `exports: z.array(z.string())`, sorted, deduplicated.
`SCHEMA_VERSION` steps `1 → 2`. Golden counts are re-pinned with export
counts added (the `golden` command fails on drift, which is the pin).

### `@workspace/frameworks` — reached-by (FR-025)

`fileRole` gains `reachedBy: z.string().nullable()`: null for files reached
only by imports, otherwise a short convention name in the glossary's spirit.
Each adapter already knows _why_ it marks entry points; the knowledge is
made explicit at the one seam where entry points are decided
(`commonEntryPoints` and each adapter's `describe`):

- Next.js: `"file convention"` is refused as vague; use the framework's own
  words — `"page route"`, `"layout"`, `"route handler"`, `"middleware"`,
  `"metadata file"`, `"instrumentation"`, `"config file"`.
- Manifest entries (`main`, `exports`, `bin`) → `"package manifest"`.
- Tool-found (`*.config.*`, test runner patterns) → `"config file"` /
  `"test file"`.
- Scripts nothing else reaches → `"script"`.

`DETECTION_SCHEMA_VERSION` steps `2 → 3`. The taxonomy already carries
zero-count roles (`detect.ts` writes `counts.get(entry.role) ?? 0`); the
rail change is interface-only (FR-037).

The `entryPoint` boolean dies in the same step, in the contract and on
`MapFile` alike: every entry point is now reached by a named convention,
so the boolean was `reachedBy !== null` stored twice — one fact, one place
(the repository's own rule). Readers derive it where they need it. The
convention names the adapters use: Next.js per its loaded roles (`"page
route"`, `"route handler"`, `"layout"`, `"route UI"` for the loading and
error files, `"metadata file"`, `"middleware"`, `"instrumentation"`,
`"config file"`); the file a Nest or Express server starts from is its
`"server entry"`, the file a React tree mounts from its `"browser entry"`;
the common conventions give `"package manifest"`, `"config file"`, `"test
file"` and `"script"`, in that precedence when more than one reaches a
file — the package's own offering speaks first, a script last, since it
names whatever it runs.

### `@workspace/graph` — windows, counts, fence

Pure additions, each tested on its own:

```ts
// The window a panel shows at an offset (FR-001, FR-002, FR-005).
export type PanelWindow = {
  rows: Array<string> // the window's files, in path order
  firstIndex: number // rows[0]'s index among the box's files
  above: number // files scrolled out above
  below: number // files scrolled out below
  scrolls: boolean // files.length > PANEL_ROW_LIMIT
}
export function windowOf(box: Box, offset: number): PanelWindow
export function clampOffset(offset: number, files: number): number
// The offset that puts index in the window, centred (FR-005).
export function offsetFor(index: number, files: number): number
```

`panelOf` is re-shaped around the window: a scrolling panel's height is
constant — header + `PANEL_ROW_LIMIT` rows + two overflow rows — and its
width is computed from the _longest row over the whole box_, never the
rows in the window, so neither dimension moves while scrolling (FR-004).
The width gains the fan counts: each row is label + swatch + both counts,
measured at their widest over the box's files, so the counts joining never
resizes a panel either. The `pinned` parameter dies: selection scrolls the
window instead of appending a row (FR-005 supersedes the pinning of `004`
plan D-07). The "more" row dies with it — the overflow rows are its honest
form, since every file is now reachable.

**The layout becomes scroll-independent.** Today `layoutMap` projects each
edge end onto a row or the `MORE` handle, because the rows shown decide
both. Once a panel's size never depends on its offset, the worker's input
is just which boxes are open — scrolling must never re-run it. So the
projection moves out of the worker into the drawing layer: `layoutMap`
returns each edge end as the box and the file, and `MORE` and `rowFiles`
die. The drawing — which knows the offsets — projects an end onto the box
when it's closed, the file's row when it's in the window, and the overflow
row standing for it when it isn't (FR-003). The projection is cheap set
arithmetic, and only the scrolled panel's edges change, so a wheel tick
never re-runs the worker and never re-lays the map out. As built, the
arithmetic is `projectEdges` in `@workspace/graph` — pure, so the rule
that no edge vanishes is unit-tested rather than browser-only — and the
render memo calls it with the windows it already computes.

Refinement, found in the doing: an edge whose ends project to the _same_
place isn't drawn — both inside one closed box (the rule since `003`), or
both inside one overflow region of one panel. FR-003's rule is that a
scrolled-away file's edges stay attached to what stands for it; an edge
whose every end collapses onto the same overflow row would draw as a loop
on that row, which says nothing the row's count doesn't already. The
projection drops it as it has always dropped edges inside a closed box,
and its doc comment says so.

`BoxEdge.count` already exists; the drawing reads it for thickness (FR-010).
`MapEdge` gains `kinds: Array<ImportKind>` — the parser's edges already
carry them; `toMapInput` has been dropping them. No storage change: the
stored result holds everything already (C-03, and the reason this item
needs no migration).

```ts
// The fence, over fan-in of files with fanIn > 0 (FR-020).
export function farOutFence(values: ReadonlyArray<number>): number
```

`insights()` changes only in its heavily-imported test: `fanIn >
max(farOutFence(values), 0)` with the floor applied — a file passes when
`fanIn >= HEAVY_FAN_IN_FLOOR` _and_ `fanIn > fence`. Quartiles by nearest
rank over the sorted values. `HEAVY_FAN_IN` leaves
`limits.ts`; `FAR_OUT_RANGES` and `HEAVY_FAN_IN_FLOOR` enter it.

### `@workspace/database` — versions on the row (FR-028..FR-030)

The results table's rows already carry the full parsed and detection JSON,
each with a literal `schemaVersion` enforced at read — which is why an old
result currently _fails_ rather than degrades. Migration:

```sql
alter table results
  add column parser_version integer,
  add column detection_version integer;
```

Written by the run's storing stage from the contracts it holds. Read
leniently — a small Zod schema of just the two version fields — before the
strict parse: the loader compares them against the current contracts, and
only a match reaches the strict parse. pgTAP gains a case: a row at the old
versions reads its versions back without error. Rows existing before the
migration get `null` versions, which never match: correct — they predate
exports.

### The map screen — scrolling, counts, thickness (apps/web)

`map-state.tsx`: `open` becomes `ReadonlyMap<string, number>` — box id to
window offset — replacing the boolean set. `openBox` seeds 0; `scrollBox`
sets an offset; `reveal`-style selection computes `offsetFor` so the row
lands in the window (FR-005). All still transitions.

`map-drawing.tsx` / `map-boxes.tsx`:

- `PanelView` renders `windowOf(box, offset)`: overflow row (top), the
  window's rows, overflow row (bottom). Overflow rows are real `Button`s —
  keyboard paging is click activation (FR-006) — disabled at count 0. Wheel
  deltas accumulate in a ref against `ROW_HEIGHT` (line-mode deltas multiply
  first), each whole row a `scrollBox` call; React Flow's `nowheel` class
  keeps the wheel off the canvas zoom over the rows.
- `EdgeHandles` gains `above`/`below` handle ids per panel, always present
  in a scrolling panel — their positions never move, since every row slot
  is fixed. The drawing projects each edge end per the current offsets
  (moved out of the worker — see `@workspace/graph` above). React Flow
  measures handles on node resize; since scrolling swaps rows at constant
  size, `useUpdateNodeInternals` is called per offset change so edges
  re-attach to the rows that entered.
- Rows gain `<Fan>` — `←N` / `N→` spans in `text-map-edge-into` /
  `text-map-edge-out-of`, `tabular-nums`, `aria-hidden` — with the counts in
  the row's `aria-label` in words (`12 dependents, 5 dependencies`), so the
  arrows' direction never depends on colour or glyphs alone (C-01).
- `BoxView` gains its meta line: file count and fan-in/out in the same
  notation. `BOX_MIN_HEIGHT` and the width arithmetic move in `limits.ts`;
  the first-fit zoom floor (`24 / BOX_MIN_HEIGHT`) is recomputed from the
  new constant, so the WCAG target floor still holds.
- Edge thickness: `strokeWidth = min(EDGE_WIDTH_MAX, EDGE_WIDTH_BASE +
log2(count) / 2)` — `EDGE_WIDTH_BASE` = 1, `EDGE_WIDTH_MAX` = 3, new in
  `limits.ts`. Thickness encodes the count at all times, selected or not —
  today selection bumps width 1 to 2, and that bump dies: selection adds
  the direction's colour and nothing else, so thickness carries one meaning
  always and colour carries one meaning always (FR-010).
- The rail's zero-count rows gain `disabled` (FR-037) — they already render.

### The centre column (FR-012..FR-019)

`MapShell` owns a `centre: "map" | "routes"` state in a small context, so
the summary's routes count can switch views (FR-018). The tab bar sits
inside the centre column under the header — always rendered, so nothing
shifts when it first appears. The map stays mounted under the routes view
(`invisible`, not unmounted): its viewport, open panels and selection
survive (FR-013).

`RoutesTable` leaves `components/detail/` for `components/map/routes-table.tsx`,
rebuilt full-width: `Table` with sticky `TableHeader`, columns Method /
Path / Declared in (file:line, monospace), row click selects the file, hover
flows through the existing hover store (FR-016). The empty and not-recovered
wording moves with it (FR-017), as does the not-recovered detail under the
table. The summary keeps its `Routes` count fact, now a `Button` when the
count is non-zero.

The centre's response to a selection splits in two (FR-015, FR-019). The
existing path-selection channel — the pane's lists, explanations, the
chat — gains a side effect: it sets the centre to the map, since a path
chosen there is a file someone wants to see in context. The routes table's
rows deliberately do _not_ use that channel: they select through the same
`select` action but leave the centre alone, so scanning a table of routes
against their files keeps the table open. One channel, one flag — the
routes rows pass `stay: true`.

Refinement, found in the doing: the chat's routes lookup embedded the pane's
table, which this move deletes. The chat keeps its own compact rows (method,
path, the file muted, the row choosing the file) — as its other lookups
already render compactly — since a full-width table doesn't belong inside a
chat line, and the routes themselves read best in the centre column. Both
panels use the registry `Tabs` with Base UI's `keepMounted`: the map panel
stays mounted under the routes view, so nothing of it is rebuilt or lost
(FR-013).

### The pane (FR-023..FR-025)

- `NEIGHBOUR_LISTS` rows carry `kinds` from the edge index. `EdgeIndex` and
  `walk` keep ignoring kinds (the walk is direction-only); a parallel
  `neighbourKinds` index maps `path → path → marks`. Row rendering: the
  differing kinds as a muted `·`-separated tail (`re-export · dynamic ·
require · type`), nothing for a plain static edge (FR-023).
- `fileFacts` gains Exports (from the new parsed contract, through
  `toMapInput` — `MapFile` gains `exports`) and replaces the boolean entry
  point row with `Reached by` reading the convention or `imports only`
  (FR-025). Exports render monospace, wrapped, capped at `EXPORTS_SHOWN`
  with `and N more` (FR-024).

### Explanations (FR-026, FR-027)

`ExplainResult`'s `explained` variant gains `model` (the server's `MODEL`,
never hardcoded in the browser) and the traced flag widens to
`tracing: { on: true; project: string } | { on: false; reason: string }`
mirroring what `@workspace/ai`'s tracing already knows. The tab renders the
provenance line last, muted, `text-xs`. The staleness server function
splits `changed`: `fileAtCommit` answering "not found" becomes
`{ status: "deleted" }` — the notice reads "This file no longer exists at
the repository's latest commit", with re-run as before (FR-027).

### The dashboard (FR-031..FR-034)

`analysis-list.tsx` becomes a `Table`: sticky header, columns Repository /
State / Commit / Started / Finished. The list query today selects
`runs(state, stale, started_at)` — it gains `commit` and `finished_at`,
both already written on every run (`RunDetail` reads them for the analysis
page, so the columns are confirmed). Times as `ago`: a tiny pure helper
(`lib/time.ts`,
`minutes/hours/days ago`, frozen at render — the server computes them, so
the browser renders text it was sent; live stage updates still repaint
states, times stay of-the-render, matching how progress already reads).
The tally sits in the `h1` row, right-aligned: counts of analyses by
latest-run state, running then stale then done then failed, each present
only when non-zero, `tabular-nums`. `getAnalyses` orders `created_at`
descending, limited to `DASHBOARD_LIMIT`, and the count line reads "Latest
100 analyses" at the cap (FR-034).

### The theme (FR-035, FR-036)

The mechanism, end to end:

1. Tokens migrate to `light-dark()` in `globals.css`: each token is written
   once with both hand-tuned values — `--background: light-dark(oklch(1 0 0),
oklch(0.145 0 0))` — so the palettes keep their exact measured values
   (FR-036) while the browser resolves the pair through `color-scheme`.
2. `:root` carries `color-scheme: light dark` — the system case, resolved
   by the browser with zero scripts. `:root[data-theme="light"]` and
   `:root[data-theme="dark"]` force one side.
3. The server reads a `theme` cookie and writes `data-theme` onto `<html>`
   for an explicit choice — correct in the first byte, no inline script,
   scripts optional (FR-035). The toggle writes the cookie (same-site,
   one year) and sets the attribute; "system" deletes it.
4. The `@custom-variant dark` — the one place the `.dark` class contract
   lives, our own file, not the registry — is redefined to cover both
   explicit and system: the explicit attribute, and inside a media query
   for the system case, so the registry components' own `dark:` utilities
   (21 uses, files we never edit) keep working in all three modes. The
   `ThemeProvider` and its `ScriptOnce` script die; `useTheme` survives as
   a thin cookie-writing hook since the toggle needs it.

### The older-version page (FR-029)

`analyses.$analysisId.tsx` reads versions leniently in its loader: a
mismatch renders a plain state — the analysis header as usual, then "This
analysis was stored by an older version of the parser, which didn't read
everything the current one does. Re-run it to map it with the current one."
and the re-run button, no map. The strict parse error path stays for
genuine corruption.

### The quiet pages (FR-038..FR-040)

The home page keeps its quiet narrow column — the change is what the column
carries, not its character. After the pitch, a few short lines say what an
analysis carries (the map, the blast radius, answers grounded in the parsed
facts) and the rule it rests on; then the picture; the button is unchanged.
The picture is `public/map-home.webp`: a capture of a real analysis's map —
one of the golden repositories, since they're pinned and known — taken with
the same headless-browser pattern `scripts/og-image.ts` and
`scripts/browser-check.ts` already use, run against a local analysis and
committed. Width and height are set on the element, so the page never
shifts (FR-038); it's the page's largest paint candidate, so it's compressed
hard, eager-loaded, and regenerated whenever the map's drawing materially
changes — the script says so in its header, as `og-image` does. No identity
script joins the page: nothing about this changes `006`'s rule.

The organization page gains its lists under the invite section: members
— name or email, their role in words (`admin` / `member`), the reader
marked `(you)` — and invitations not yet accepted, each as the invited
email with `pending`. The loader reads them through the same Clerk backend
client `invitations.server.ts` already uses, server-side, so they're in the
first paint; everyone in the organization sees the same lists — membership
isn't a secret inside it. Read-only: removal and revocation stay with the
identity provider's own screens for now, and the page says nothing about
them.

Refinement, found in the doing: the capture doesn't run the signed-in page
against a local analysis — an unattended script can't pass the sign-in wall
without staging one — but renders the same `MapShell` in a small harness
over the pinned archive's analysis, exactly as evals analyses one (parser,
detection, the map's own input; no network, no database). Nothing is mocked
but the run's frame: the server-function modules are cut at the framework's
own seam, since a static picture clicks nothing. Two harness-only lessons
cost time and are recorded here: the harness's build scans none of the
app's sources without an explicit `@source` — a class the scan never sees
is a rule the picture never draws — and the first fit races the worker's
layout, so the script fits again with the drawing's own button once the map
has settled.

## Data

```ts
// parser — fileRecord, schema v2
exports: string[]            // sorted, deduplicated; "default" for export default

// detection — fileRole, schema v3
reachedBy: string | null     // the convention that reaches an entry point

// graph — MapFile gains
exports: string[]
reachedBy: string | null

// graph — MapEdge gains
kinds: ImportKind[]          // already in storage; plumbed through

// graph — limits
EDGE_WIDTH_BASE = 1
EDGE_WIDTH_MAX = 3
FAR_OUT_RANGES = 3
HEAVY_FAN_IN_FLOOR = 5
EXPORTS_SHOWN = 10           // display cap; storage keeps them all

// database — results row
parser_version: integer | null
detection_version: integer | null

// web — ExplainResult.explained gains
model: string
tracing: { on: true; project: string } | { on: false; reason: string }

// web — Staleness gains
{ status: "deleted" }

// web — theme cookie
theme = "light" | "dark"     // absent means system; samesite=lax, one year
```

## Decisions

- **D-01** The window keeps `PANEL_ROW_LIMIT` = 12 and path order. _Why:_
  predictable positions while scrolling; importance is already readable per
  row in the new fan counts. _Rejected:_ fan-in ranking (rows reorder as
  the repository changes, and position memory dies) and raising the limit
  itself (no reason to move a settled constant).
- **D-02** Overflow rows are always present in a scrolling panel, disabled
  at count zero. _Why:_ constant height is what makes scrolling free of
  re-layout (FR-004); disabled rows also teach the direction of travel.
  _Rejected:_ rendering them only when non-empty — the panel would gain and
  lose rows at the ends, and height would jump mid-scroll.
- **D-03** Pinning dies. _Why:_ scrolling supersedes it — the selected row
  scrolls into the window rather than appending out of order (FR-005).
  _Rejected:_ keeping both — two mechanisms for one guarantee.
- **D-04** Counts on rows and boxes use `←`/`→` arrows in the direction
  colours, with words in the accessible name. _Why:_ the glyphs carry
  direction without colour (WCAG 1.4.1) at a fraction of the width of
  words; the panel header keeps its badge words. _Rejected:_ repeating
  "in/out" words per row (width cost in the densest part of the screen) and
  colour-only arrows (fails 1.4.1).
- **D-05** The routes view keeps the table open when a row is chosen, and
  the pane follows. _Why:_ scanning routes against their files is the
  primary use; the map is one tab away with the selection kept. _Rejected:_
  switching to the map on click — the table vanishes per row and scanning
  dies; and hover-only marking, which leaves out anyone on a keyboard (C-01).
- **D-06** `light-dark()` plus `color-scheme`, not the `.dark` class, for
  tokens. _Why:_ correct in the first byte with scripts off; each token
  still carries both hand-tuned values, so nothing about the measured
  palettes moves. _Rejected:_ cookie plus class plus keeping the inline
  script for the system case — the machinery the change exists to retire;
  and a single hex value per mode in one palette — ours stays oklch,
  hand-tuned per mode.
- **D-07** Versions live in columns, leniently read. _Why:_ the strict
  contract schemas use literals, so a versioned-out result fails parsing by
  design; the version must be read before the contract is enforced
  (FR-030). _Rejected:_ a lenient full-schema read — C-06: filling gaps
  with defaults manufactures facts the parser never checked.
- **D-08** The heavily-imported fence keeps a floor. _Why:_ in a repository
  where nothing exceeds fan-in 3, a file with 4 is not meaningfully
  "heavily imported" — the floor keeps small repositories honest; the fence
  adapts the large ones. _Rejected:_ the bare fence (noise at the small
  end) and the fixed 15 of `005` (blind at both ends).
- **D-09** Re-exported names count as a barrel's exports; `export *`
  contributes none. _Why:_ the names written in the file are facts; what a
  star re-exports can't be known without resolution and the contract
  doesn't guess. _Rejected:_ resolving star exports through the edge —
  possible, and wrong here: the edge exists, but the pane's fact is about
  what the file declares.
- **D-10** Insight sentences are fixed strings, one per kind, verbatim
  below. _Why:_ `005` C-01 — no model anywhere near the insights.
  - unimported: "Nothing imports these files, and no framework or tool
    reaches them."
  - heavily imported: "Far more files import these than import a typical
    file here."
  - cycle: "Each file in a loop imports the next, and the last imports the
    first."
  - oversized: "These files are over 500 lines long." — the number reads
    `OVERSIZED_LINES`, not a copy of it.
- **D-11** No depth cap on the walk (C-07), and no shrinking rows to
  densify: `ROW_HEIGHT` stays 28px and pane rows 32px, inside WCAG 2.5.8.
  Density comes from carrying more per row, not smaller rows.
- **D-12** `export default` reads as the literal name `default`. _Why:_
  the pane's question is "what does this file offer", and a default export
  is the answer to exactly that.
- **D-13** A path chosen outside the routes rows returns the centre to the
  map (FR-019). _Why:_ a path chosen in a list, an explanation or the chat
  is a file someone wants in context; leaving the reveal hidden under the
  routes view would answer their click with nothing they can see.
  _Rejected:_ never switching (the click seems to do nothing) and switching
  for the routes rows too (the table vanishes per row and scanning dies —
  D-05).
- **D-14** The home page's picture is a committed capture of a real, pinned
  analysis, regenerated when the drawing changes. _Why:_ honest about what
  the product draws, cheap to serve, and nothing renders at request time.
  _Rejected:_ a live embedded map (that is the shared-public-analysis of
  `docs/future-improvements.md`, a capability of its own, not a picture); a
  drawn mockup (decoration that lies — the exact failure the product exists
  against); and the README's banner (it predates this spec's map).

## Stack notes

- React Flow measures node internals on resize; a scrolling panel doesn't
  resize, so row handles that enter the window need an explicit
  `useUpdateNodeInternals` per offset change — without it, edges keep
  pointing at rows that have scrolled out.
- React Flow zooms on wheel over the pane; the rows' container needs the
  `nowheel` class so the wheel scrolls the window instead. Trackpads
  deliver pixel deltas, some mice line deltas (`deltaMode === 1`) —
  accumulate against `ROW_HEIGHT` or slow scrolling never moves a row.
- `light-dark()` resolves against the element's `color-scheme`, which is
  settable in CSS — that's the whole mechanism: no JavaScript anywhere in
  the rendering path. Tailwind v4's `@custom-variant` accepts at-rules;
  the dark variant's exact shape (attribute branch plus media branch) is
  verified in the theme task before the tokens migrate — if it can't
  express both branches, the tokens migrate anyway and the variant keeps a
  media-only system branch, with explicit choices handled by the attribute.
  Registry files are never edited either way.
- Node.js 24 runs TypeScript directly in the parser package; there's no
  build step — the extraction additions are plain additions to
  `extract.ts`'s walk.
- Base UI's `Tabs` is already in the registry output for the detail pane;
  the centre column uses the same component, so the two never diverge in
  behaviour.

## Testing

- `@workspace/parser`: export extraction per declaration kind, dedupe and
  sort, `export *` contributing nothing, `default` named; golden counts
  re-pinned (they fail on drift until re-pinned — that's the check).
- `@workspace/frameworks`: each adapter's entry points carry the right
  `reachedBy`; a file reached only by imports carries null; taxonomy
  entries unchanged.
- `@workspace/graph`: `windowOf`/`clampOffset`/`offsetFor` over offsets
  negative, zero, middling, past-end and exactly-at-limit; constant panel
  height at every offset; width from the box's longest row, not the
  window's; `farOutFence` over known distributions, including the zero-IQR
  and tiny-repository cases of the spec's edge cases; heavily-imported
  membership against fence and floor by hand-computed fixture.
- `@workspace/database`: pgTAP — a row with null versions and a row at the
  current ones, each read as it should be; versions written by the storing
  path.
- `apps/web`: neighbour marks derive from the same edges the counts do
  (C-03); the staleness split returns deleted only when the file is absent;
  provenance line composition per tracing state.
- Browser, by hand (the spec's AC rows): the scrolling round-trip, the
  keyboard round-trip, the routes tab, the older-version page, the theme
  with scripts disabled — each the AC row it covers.

## Risks

- The window's edge projection is the spec's most intricate piece: an edge
  must never point at a row that isn't there. → Contained in
  `@workspace/graph`'s pure functions with the handle mapping tested per
  offset; the AC-01 browser pass watches exactly this.
- The theme's variant redefinition could regress the registry components'
  dark utilities. → Verified first in its task with a checklist of the 21
  usage sites; both palettes' measured values are constants in the test —
  any token that drifts fails typecheck-adjacent review, and contrast is
  re-measured in both modes as the spec's a11y checks already do.
- Layout constants shift (`BOX_MIN_HEIGHT`, widths) move the first-fit
  zoom floor. → The floor is computed from the constant, not restated, so
  it can't silently drop below 24px; AC-17 of `003`'s harness still holds.
- The dashboard's wider table could crowd narrow windows. → `table-fixed`
  with the secondary columns hidden below `sm`; the repository column
  wraps monospace, never sideways scrolls.
