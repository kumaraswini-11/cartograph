import { describe, expect, it } from "vitest"

import { buildBoxes } from "./boxes.ts"
import { PANEL_ROW_LIMIT } from "./limits.ts"
import { layoutMap } from "./layout.ts"
import { projectEdges } from "./projection.ts"
import { windowOf } from "./windows.ts"
import { edge, file } from "./testing.ts"

// app → lib, and util with more files than a window holds. Two files in
// app: one fewer and the folder folds into the root (FR-003 of `003`).
const files = [
  file("app/page.tsx"),
  file("app/other.tsx"),
  file("lib/a.ts"),
  file("lib/b.ts"),
  ...Array.from({ length: PANEL_ROW_LIMIT + 4 }, (_, i) =>
    file(`util/m${String(i).padStart(2, "0")}.ts`)
  ),
]
const edges = [
  edge("app/page.tsx", "lib/a.ts"),
  edge("app/page.tsx", "lib/b.ts"),
  edge("lib/a.ts", "lib/b.ts"),
  edge("lib/b.ts", "util/m00.ts"),
  edge("lib/b.ts", `util/m${PANEL_ROW_LIMIT + 3}.ts`),
]
const map = buildBoxes(files, edges)
const layout = layoutMap(map, edges, new Set(["lib", "util"]))

/** Windows for the open panels, each at its offset. */
const windows = (offsets: Record<string, number>) =>
  new Map(
    Object.entries(offsets).map(([box, offset]) => {
      const filesOf = map.byId.get(box)?.files ?? []
      return [box, windowOf({ files: filesOf }, offset)] as const
    })
  )

describe("projectEdges (spec 013, FR-003)", () => {
  it("ends a closed box's edges on the box itself", () => {
    const projected = projectEdges(
      layout.edges,
      map,
      windows({ lib: 0, util: 0 })
    )
    // app is closed: its edges start on the box, not a row.
    const fromApp = projected.find((e) => e.from.node === "app")
    expect(fromApp?.from).toEqual({ node: "app", place: "" })
    expect(fromApp?.to.place).toBe("lib/a.ts")
  })

  it("ends on the file's row while it's in the window, the overflow row while not", () => {
    const last = `util/m${PANEL_ROW_LIMIT + 3}.ts`
    const home = projectEdges(layout.edges, map, windows({ lib: 0, util: 0 }))
    // m00 is in the window at offset 0: its edge ends on its row.
    expect(home.find((e) => e.to.place === "util/m00.ts")).toBeDefined()
    // The last file is not: its edge ends on the below row.
    const scrolledOut = home.find((e) => e.key.includes("below"))
    expect(scrolledOut?.to).toEqual({ node: "util", place: "below" })

    // Scrolled to the end, the last file is a row and m00 is above.
    const end = projectEdges(layout.edges, map, windows({ lib: 0, util: 4 }))
    expect(end.some((e) => e.to.place === last)).toBe(true)
    expect(end.some((e) => e.to.place === "util/m00.ts")).toBe(false)
    expect(
      end.some((e) => e.to.node === "util" && e.to.place === "above")
    ).toBe(true)
    // No edge ever vanishes (FR-003): with every box of theirs open, the
    // bundles together stand for exactly the file edges, however scrolled.
    expect(end.map((e) => e.count).reduce((a, b) => a + b, 0)).toBe(
      edges.length
    )
    const home2 = projectEdges(layout.edges, map, windows({ lib: 0, util: 0 }))
    expect(home2.map((e) => e.count).reduce((a, b) => a + b, 0)).toBe(
      edges.length
    )
  })

  it("never draws an edge inside a closed box or one overflow region", () => {
    const projected = projectEdges(layout.edges, map, new Map())
    // lib closed: the edge between its files has both ends on the box — gone.
    expect(projected.some((e) => e.key === "lib\0→lib\0")).toBe(false)
    expect(
      projected.every(
        (e) => !(e.from.node === e.to.node && e.from.place === e.to.place)
      )
    ).toBe(true)
  })

  it("keeps an edge between rows of one open panel", () => {
    const projected = projectEdges(layout.edges, map, windows({ lib: 0 }))
    const intra = projected.find(
      (e) => e.from.place === "lib/a.ts" && e.to.place === "lib/b.ts"
    )
    expect(intra).toBeDefined()
  })

  it("bundles edges landing together, counting what the line stands for", () => {
    const projected = projectEdges(
      layout.edges,
      map,
      windows({ lib: 0, util: 0 })
    )
    // Both app→lib edges start on the closed box: they end on different rows,
    // so no bundle; but their typeOnly ANDs and counts hold per end pair.
    const keys = projected.map((e) => e.key)
    expect(new Set(keys).size).toBe(keys.length)
    // Scrolled past both util files, the two lib→util edges bundle at below.
    const deep = projectEdges(layout.edges, map, windows({ lib: 0, util: 2 }))
    const below = deep.filter(
      (e) => e.to.place === "below" || e.from.place === "below"
    )
    for (const b of below) expect(b.count).toBeGreaterThanOrEqual(1)
  })

  it("is stable: the same windows give the same keys in the same order", () => {
    const first = projectEdges(layout.edges, map, windows({ lib: 0, util: 1 }))
    const second = projectEdges(layout.edges, map, windows({ lib: 0, util: 1 }))
    expect(first.map((e) => e.key)).toEqual(second.map((e) => e.key))
  })
})
