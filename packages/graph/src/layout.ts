import dagre from "@dagrejs/dagre"
import { compareText } from "@workspace/parser/paths"

import { panelOf } from "./boxes.ts"
import type { BoxMap } from "./boxes.ts"
import type { MapEdge } from "./input.ts"

/**
 * Where an edge ends: the box holding the file, and the file itself. The
 * drawing projects an end onto the box, a row or an overflow row — it knows
 * the offsets; the layout never does (spec 013, FR-004).
 */
export type EdgeEnd = { box: string; file?: string }

export type PlacedBox = {
  /** The box's id. */
  id: string
  open: boolean
  /** Top-left corner and size, in pixels. */
  x: number
  y: number
  width: number
  height: number
}

export type LaidOutEdge = {
  id: string
  from: EdgeEnd
  to: EdgeEnd
  typeOnly: boolean
}

export type Layout = {
  boxes: Array<PlacedBox>
  edges: Array<LaidOutEdge>
  width: number
  height: number
}

/** Space between boxes in a rank, and between ranks. */
const BOX_SEPARATION = 24
const RANK_SEPARATION = 72

/** dagre misreads an empty id, and the root box's id is "": prefix them all. */
const dagreId = (box: string) => `box:${box}`

/** An edge's end as one key: the box, or `box\0file` for a file in it. */
export const edgeEndKey = (e: EdgeEnd) =>
  e.file === undefined ? e.box : `${e.box}\0${e.file}`

/**
 * Lays the map out with dagre, left to right, so a file's dependencies sit
 * to its right (plan D-05). Open boxes take their panel's size; a panel's
 * size never depends on where it's scrolled to, so scrolling is not a
 * layout input — `open` says only which boxes are open (spec 013, FR-004).
 * The edges come back unresolved: each end is its box and its file, and the
 * drawing projects them onto rows, overflow rows or closed boxes with the
 * offsets it knows. The same input gives the same layout (FR-012):
 * everything enters dagre in path order.
 */
export function layoutMap(
  map: BoxMap,
  fileEdges: ReadonlyArray<MapEdge>,
  open: ReadonlySet<string> = new Set()
): Layout {
  const panels = new Map(
    map.boxes.filter((b) => open.has(b.id)).map((b) => [b.id, panelOf(b)])
  )

  // The parser emits one edge per pair of files, so the file-level edges
  // are already unique; how many a drawn edge stands for depends on the
  // projection, which only the drawing knows.
  const edges: Array<LaidOutEdge> = []
  for (const edge of fileEdges) {
    const fromBox = map.boxOf.get(edge.from)
    const toBox = map.boxOf.get(edge.to)
    if (fromBox === undefined || toBox === undefined) continue
    edges.push({
      id: `${edge.from}→${edge.to}`,
      from: { box: fromBox, file: edge.from },
      to: { box: toBox, file: edge.to },
      typeOnly: edge.typeOnly,
    })
  }
  edges.sort((a, b) => compareText(a.id, b.id))

  const graph = new dagre.graphlib.Graph()
  graph.setGraph({
    rankdir: "LR",
    nodesep: BOX_SEPARATION,
    ranksep: RANK_SEPARATION,
    marginx: 0,
    marginy: 0,
  })
  graph.setDefaultEdgeLabel(() => ({}))
  for (const box of map.boxes) {
    const panel = panels.get(box.id)
    graph.setNode(dagreId(box.id), {
      width: panel?.width ?? box.width,
      height: panel?.height ?? box.height,
    })
  }
  const ranked = new Set<string>()
  for (const edge of edges) {
    const pair = `${edge.from.box}\0${edge.to.box}`
    if (edge.from.box === edge.to.box || ranked.has(pair)) continue
    ranked.add(pair)
    graph.setEdge(dagreId(edge.from.box), dagreId(edge.to.box))
  }
  dagre.layout(graph)

  const boxes = map.boxes.map((box): PlacedBox => {
    const placed = graph.node(dagreId(box.id))
    return {
      id: box.id,
      open: panels.has(box.id),
      x: placed.x - placed.width / 2,
      y: placed.y - placed.height / 2,
      width: placed.width,
      height: placed.height,
    }
  })
  const size = graph.graph()
  return {
    boxes,
    edges,
    width: size.width ?? 0,
    height: size.height ?? 0,
  }
}
