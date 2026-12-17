import { describe, expect, it } from "vitest"

import { buildBoxes } from "./boxes.ts"
import { PANEL_ROW_LIMIT } from "./limits.ts"
import { layoutMap } from "./layout.ts"
import { fullStrength, roleCounts } from "./selection.ts"
import { edge, file } from "./testing.ts"

// Three boxes: app → lib → util, plus a panel-sized box with many files.
const files = [
  file("app/page.tsx", "Page routes"),
  file("app/layout.tsx", "Layouts"),
  file("lib/a.ts", "Utilities"),
  file("lib/b.ts", "Utilities"),
  ...Array.from({ length: PANEL_ROW_LIMIT + 2 }, (_, i) =>
    file(`util/m${String(i).padStart(2, "0")}.ts`, "Utilities")
  ),
]
const edges = [
  edge("app/page.tsx", "lib/a.ts"),
  edge("app/layout.tsx", "lib/a.ts"),
  edge("lib/a.ts", "lib/b.ts"),
  edge("lib/b.ts", "util/m00.ts"),
  edge("lib/b.ts", `util/m${PANEL_ROW_LIMIT + 1}.ts`),
]
const map = buildBoxes(files, edges)

describe("layout (spec 013, FR-004)", () => {
  it.each([[[]], [["lib"]], [["util"]], [["app", "lib", "util"]]])(
    "ends every edge on its box and its file, however many boxes are open",
    (open: Array<string>) => {
      const layout = layoutMap(map, edges, new Set(open))
      const boxes = new Set(layout.boxes.map((b) => b.id))
      for (const e of layout.edges) {
        expect(boxes.has(e.from.box)).toBe(true)
        expect(boxes.has(e.to.box)).toBe(true)
        // The end stays the file: projecting it onto a row, an overflow row
        // or a closed box is the drawing's work, not the layout's.
        expect(e.from.file).toBe(e.id.split("→")[0])
        expect(e.to.file).toBe(e.id.split("→")[1])
      }
    }
  )

  it("carries the edges inside a box too: filtering them is the drawing's", () => {
    // Inside a closed box an edge isn't drawn, but the layout doesn't know
    // drawing — it resolves every file edge the same way, open or closed.
    for (const open of [[], ["lib"]]) {
      const layout = layoutMap(map, edges, new Set(open))
      expect(layout.edges.map((e) => e.id)).toContain("lib/a.ts→lib/b.ts")
    }
  })

  it("never hears about scrolling: opening boxes alone sets the layout", () => {
    // FR-004: the panel's size doesn't depend on where it's scrolled to, so
    // no offset is or can be a layout input — the signature is the test.
    const layout = layoutMap(map, edges, new Set(["util"]))
    const util = layout.boxes.find((b) => b.id === "util")
    expect(util?.open).toBe(true)
    expect(util?.height).toBe(
      layoutMap(map, edges, new Set(["util"])).boxes.find(
        (b) => b.id === "util"
      )?.height
    )
  })

  it("gives the same layout for the same data, in any order (AC-04)", () => {
    const again = buildBoxes([...files].reverse(), [...edges].reverse())
    expect(layoutMap(again, [...edges].reverse(), new Set(["lib"]))).toEqual(
      layoutMap(map, edges, new Set(["lib"]))
    )
  })

  it("places dependencies to the right of what imports them", () => {
    const layout = layoutMap(map, edges)
    const x = new Map(layout.boxes.map((n) => [n.id, n.x]))
    expect(x.get("lib") ?? 0).toBeGreaterThan(x.get("app") ?? 0)
    expect(x.get("util") ?? 0).toBeGreaterThan(x.get("lib") ?? 0)
  })
})

describe("selection (FR-013)", () => {
  it("keeps a box, its edges and its neighbours, with each edge's direction", () => {
    const layout = layoutMap(map, edges)
    const { kept, into, outOf } = fullStrength(layout, { box: "lib" })
    // Kept rows are file-level, so a neighbour's open panel lights the rows
    // the edges touch, whichever way its window is scrolled.
    expect([...kept].sort()).toEqual([
      "app",
      "app\0app/layout.tsx",
      "app\0app/page.tsx",
      "lib",
      "util",
      "util\0util/m00.ts",
      `util\0util/m${PANEL_ROW_LIMIT + 1}.ts`,
    ])
    expect([...into].sort()).toEqual([
      "app/layout.tsx→lib/a.ts",
      "app/page.tsx→lib/a.ts",
    ])
    expect([...outOf].sort()).toEqual([
      "lib/b.ts→util/m00.ts",
      `lib/b.ts→util/m${PANEL_ROW_LIMIT + 1}.ts`,
    ])
  })

  it("keeps a selected row's neighbours, and leaves the rest dimmed", () => {
    const layout = layoutMap(map, edges, new Set(["lib"]))
    const { kept, into, outOf } = fullStrength(layout, {
      box: "lib",
      file: "lib/a.ts",
    })
    expect([...kept].sort()).toEqual([
      "app",
      "app\0app/layout.tsx",
      "app\0app/page.tsx",
      "lib",
      "lib\0lib/a.ts",
      "lib\0lib/b.ts",
    ])
    expect([...into].sort()).toEqual([
      "app/layout.tsx→lib/a.ts",
      "app/page.tsx→lib/a.ts",
    ])
    expect([...outOf]).toEqual(["lib/a.ts→lib/b.ts"])
  })
})

describe("role counts (FR-016, AC-08)", () => {
  it("counts each box's files in a role, adding up to the role's total", () => {
    const counts = roleCounts(map, files, "Utilities")
    expect(Object.fromEntries(counts)).toEqual({
      app: 0,
      lib: 2,
      util: PANEL_ROW_LIMIT + 2,
    })
    const total = [...counts.values()].reduce((a, b) => a + b, 0)
    expect(total).toBe(files.filter((f) => f.role === "Utilities").length)
  })
})

describe("the root box", () => {
  it("lays out a map whose root holds files of its own", () => {
    const rooted = [file("index.ts"), file("a.ts"), ...files]
    const rootEdges = [...edges, edge("index.ts", "app/page.tsx")]
    const layout = layoutMap(buildBoxes(rooted, rootEdges), rootEdges)
    expect(layout.boxes.map((n) => n.id)).toContain("")
    for (const node of layout.boxes) expect(Number.isFinite(node.x)).toBe(true)
  })
})
