// Edge projection (spec 013, FR-003): which handle each edge end attaches
// to, given where every open panel is scrolled to. Pure arithmetic apart
// from the drawing, so the rule that no edge ever vanishes is tested, not
// hoped for.
import type { BoxMap } from "./boxes.ts"
import type { EdgeEnd, LaidOutEdge } from "./layout.ts"
import type { PanelWindow } from "./windows.ts"

/**
 * Where an edge end projects: the node it attaches to, and the place on it
 * — a file's path for a row in the window, `"above"` or `"below"` for the
 * overflow row standing for it, or `""` for the box itself while closed.
 */
export type Projection = { node: string; place: string }

/** A drawn edge: the file edges that project to the same pair of places. */
export type ProjectedEdge = {
  /** `from`'s place, then `to`'s: unique per pair, stable across scrolls. */
  key: string
  from: Projection
  to: Projection
  /** How many file edges it stands for (FR-010). */
  count: number
  typeOnly: boolean
  /** The ids of the file edges it stands for, in the input's order. */
  edges: Array<string>
}

/**
 * Projects every edge end with the windows the panels are at: onto the box
 * while it's closed, the file's row while it's in the window, and the
 * overflow row standing for it while it isn't — so no edge vanishes because
 * its file scrolled away (FR-003). `windows` holds the boxes whose panels
 * are drawn open, each at its offset; a box missing from it is closed.
 * Ends projecting to the same place aren't drawn: nothing honest can be
 * drawn of an edge inside a closed box, or inside one overflow region.
 */
export function projectEdges(
  edges: ReadonlyArray<LaidOutEdge>,
  map: BoxMap,
  windows: ReadonlyMap<string, PanelWindow>
): Array<ProjectedEdge> {
  const project = (end: EdgeEnd): Projection => {
    const window = windows.get(end.box)
    if (window === undefined || end.file === undefined) {
      return { node: end.box, place: "" }
    }
    if (window.rows.includes(end.file)) {
      return { node: end.box, place: end.file }
    }
    const index = map.byId.get(end.box)?.files.indexOf(end.file) ?? -1
    return {
      node: end.box,
      place: index >= 0 && index < window.firstIndex ? "above" : "below",
    }
  }
  const bundles = new Map<string, ProjectedEdge>()
  for (const edge of edges) {
    const from = project(edge.from)
    const to = project(edge.to)
    if (from.node === to.node && from.place === to.place) continue
    const key = `${from.node}\0${from.place}→${to.node}\0${to.place}`
    const known = bundles.get(key)
    if (known) {
      known.count += 1
      known.typeOnly &&= edge.typeOnly
      known.edges.push(edge.id)
    } else {
      bundles.set(key, {
        key,
        from,
        to,
        count: 1,
        typeOnly: edge.typeOnly,
        edges: [edge.id],
      })
    }
  }
  return [...bundles.values()].sort((a, b) =>
    a.key < b.key ? -1 : a.key > b.key ? 1 : 0
  )
}
