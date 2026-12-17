// The map itself (spec 003): React Flow drawing what @workspace/graph lays
// out. Browser-only, loaded inside <ClientOnly> (plan D-03).
import "@xyflow/react/dist/base.css"

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import {
  MarkerType,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from "@xyflow/react"
import type { Edge } from "@xyflow/react"
import { MaximizeIcon, MinusIcon, PlusIcon } from "lucide-react"
import {
  BOX_MIN_HEIGHT,
  EDGE_WIDTH_BASE,
  EDGE_WIDTH_MAX,
  edgeEndKey,
  fullStrength,
  isBoxStrong,
  isRowStrong,
  panelCounts,
  projectEdges,
  roleCounts,
  windowOf,
} from "@workspace/graph"
import type { BoxMap, Layout, MapEdge, Selection } from "@workspace/graph"
import { fileName } from "@workspace/parser/paths"
import { EmptyState } from "@workspace/ui/components/empty-state"
import { Button } from "@workspace/ui/components/shadcn-ui/button"
import { ButtonGroup } from "@workspace/ui/components/shadcn-ui/button-group"

import { useMapData } from "@/components/map/map-data"
import { useMapState } from "@/components/map/map-state"
import { BoxView, PanelView } from "@/components/map/map-boxes"
import type { BoxElement, PanelElement } from "@/components/map/map-boxes"
import { MapPlaceholder } from "@/components/map/map-view"
import { reportBrowserError } from "@/lib/telemetry.browser"
import type { LayoutReply, LayoutRequest } from "@/components/map/layout.worker"

const ELEMENT_TYPES = { box: BoxView, panel: PanelView }
const ANIMATION_MS = 200
/** Room around what a fit shows, as a share of the view. */
const FIT_PADDING = 0.1

/**
 * The least zoom the first view fits to: a box's button, at least
 * `BOX_MIN_HEIGHT` tall, stays 24 px, WCAG 2.2's least target (2.5.8, spec
 * 012, FR-010). A map too large for the view at that zoom opens at its
 * centre, to be panned or zoomed out; a refit for a panel (FR-011) still
 * zooms out as far as the panel needs.
 */
const FIRST_FIT_MIN_ZOOM = 24 / BOX_MIN_HEIGHT

/**
 * React Flow turns pointer events off for a node that's neither draggable
 * nor selectable, so a mouse click would reach the pane behind it; a node's
 * own style comes last and wins. Its buttons handle every click (FR-007,
 * FR-010; spec 003 plan, stack notes).
 */
const NODE_STYLE: React.CSSProperties = { pointerEvents: "all" }

/**
 * An edge's opacity: full with nothing selected, where a grey edge keeps 3:1
 * against the page (WCAG 1.4.11: 4.7:1 light, 7.6:1 dark); low when a
 * selection leaves it out. Those are background then: the selection's own
 * edges carry the information, in their own colours at full strength, and
 * clearing the selection brings every edge back (spec 003 plan D-13).
 */
const EDGE_OPACITY = { plain: 1, dimmed: 0.15 }

/** A selection as one comparable value. */
const selectionKey = (selection: Selection | null) =>
  selection === null
    ? null
    : edgeEndKey({ box: selection.box, file: selection.file })

/** Whether the system asks for reduced motion (FR-020). */
function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia("(prefers-reduced-motion: reduce)")
      query.addEventListener("change", onChange)
      return () => query.removeEventListener("change", onChange)
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => true
  )
}

/** A layout, and the open panels it was laid out with. */
type LaidOut = { layout: Layout; open: ReadonlySet<string> }

/**
 * The map's layout, made in a worker (spec 012, FR-009, plan D-08): dagre
 * was most of the map page's blocking time. Null until the first arrives;
 * after that, the last one stays drawn while the next is made, and a
 * layout overtaken by a newer request is dropped. It's drawn in a
 * transition, so React renders the map in slices rather than one long task.
 * A worker that fails (its script doesn't load, the layout throws, a reply
 * can't be read) is reported and said, never left loading.
 */
function useLayout(
  boxMap: BoxMap,
  edges: ReadonlyArray<MapEdge>,
  open: ReadonlySet<string>
): { laidOut: LaidOut | null; failed: boolean } {
  const [laidOut, setLaidOut] = useState<LaidOut | null>(null)
  const [failed, setFailed] = useState(false)
  const worker = useRef<Worker | null>(null)
  const asked = useRef({ id: 0, open })

  useEffect(() => {
    const made = new Worker(new URL("./layout.worker.ts", import.meta.url), {
      type: "module",
    })
    made.addEventListener("message", (event: MessageEvent<LayoutReply>) => {
      const { id, layout } = event.data
      if (id !== asked.current.id) return
      const laidOutWith = asked.current.open
      startTransition(() => setLaidOut({ layout, open: laidOutWith }))
    })
    const fail = (error: Error) => {
      reportBrowserError(error)
      setFailed(true)
    }
    made.addEventListener("error", (event) =>
      fail(
        event.error instanceof Error
          ? event.error
          : new Error(
              `The map's layout failed: ${event.message || "no message"}`
            )
      )
    )
    made.addEventListener("messageerror", () =>
      fail(new Error("A layout from the map's worker couldn't be read"))
    )
    made.postMessage({ kind: "map", boxMap, edges } satisfies LayoutRequest)
    worker.current = made
    return () => {
      made.terminate()
      worker.current = null
    }
  }, [boxMap, edges])

  useEffect(() => {
    asked.current = { id: asked.current.id + 1, open }
    worker.current?.postMessage({
      kind: "layout",
      id: asked.current.id,
      open,
    } satisfies LayoutRequest)
  }, [boxMap, edges, open])

  return { laidOut, failed }
}

function Drawing() {
  const { input, boxMap } = useMapData()
  const { state } = useMapState()
  const { open } = state

  // The layout knows only which boxes are open, never their offsets
  // (spec 013, FR-004): keying the set keeps its identity across scrolls,
  // so a wheel tick never reaches the worker.
  const openKey = JSON.stringify([...open.keys()].sort())
  const openBoxes = useMemo(
    () => new Set<string>(JSON.parse(openKey) as Array<string>),
    [openKey]
  )
  const { laidOut, failed } = useLayout(boxMap, input.edges, openBoxes)
  if (failed) {
    // The rest of the page, the detail pane and the chat, still works.
    return (
      // An alert, so a screen reader hears the map failed: it replaces the
      // placeholder's "Loading the map".
      <EmptyState
        role="alert"
        className="size-full"
        title="The map couldn't be drawn"
        description="Reload the page to try again. The files and their details are still in the pane."
      />
    )
  }
  if (laidOut === null) return <MapPlaceholder />
  return <Picture layout={laidOut.layout} open={laidOut.open} />
}

/**
 * A layout drawn. `open` is the panels it was laid out with, which may lag
 * the state's while the next layout is made: what's drawn is what's read.
 */
function Picture({
  layout,
  open,
}: {
  layout: Layout
  open: ReadonlySet<string>
}) {
  const { input, boxMap, tierOf } = useMapData()
  const { state, actions } = useMapState()
  const { selection, role } = state
  const flow = useReactFlow()
  const wrapper = useRef<HTMLDivElement>(null)
  const reducedMotion = useReducedMotion()
  const duration = reducedMotion ? 0 : ANIMATION_MS

  const strength = useMemo(
    () => (selection ? fullStrength(layout, selection) : null),
    [layout, selection]
  )
  const matches = useMemo(
    () => (role === null ? null : roleCounts(boxMap, input.files, role)),
    [boxMap, input.files, role]
  )
  const fileRole = useMemo(
    () => new Map(input.files.map((f) => [f.path, f.role])),
    [input.files]
  )
  const fileFans = useMemo(
    () =>
      new Map(
        input.files.map((f) => [f.path, { fanIn: f.fanIn, fanOut: f.fanOut }])
      ),
    [input.files]
  )
  const placedById = useMemo(
    () => new Map(layout.boxes.map((placed) => [placed.id, placed])),
    [layout.boxes]
  )

  // The window each open panel shows, at the state's live offset (spec 013,
  // FR-001): scrolling repaints rows and reprojects edges in the one render,
  // never waiting on the worker, whose layout doesn't know offsets at all.
  const windows = useMemo(() => {
    const byId = new Map<string, ReturnType<typeof windowOf>>()
    for (const placed of layout.boxes) {
      if (!placed.open) continue
      const box = boxMap.byId.get(placed.id)
      if (!box) continue
      byId.set(placed.id, windowOf(box, state.open.get(placed.id) ?? 0))
    }
    return byId
  }, [layout.boxes, boxMap, state.open])

  /** Whether a box or panel is fully on screen. */
  const inView = useCallback(
    (id: string) => {
      const placed = placedById.get(id)
      const bounds = wrapper.current?.getBoundingClientRect()
      if (!placed || !bounds) return true
      const { x, y, zoom } = flow.getViewport()
      const left = placed.x * zoom + x
      const top = placed.y * zoom + y
      return (
        left >= 0 &&
        top >= 0 &&
        left + placed.width * zoom <= bounds.width &&
        top + placed.height * zoom <= bounds.height
      )
    },
    [flow, placedById]
  )

  // A box and its panel are different elements: whichever replaces the one
  // that had the focus takes it, so the keyboard keeps its place (FR-023).
  const [focusTarget, setFocusTarget] = useState<string | null>(null)

  // A panel just opened, or the box of a file chosen in the pane (spec 004,
  // FR-011), is brought into view, only ever zooming out (FR-011, C-03):
  // read after the new layout is drawn, never before.
  const shown = useRef({ open, selected: selectionKey(selection) })
  useEffect(() => {
    const added = [...open].find((id) => !shown.current.open.has(id))
    const selected = selectionKey(selection)
    const moved =
      selected !== shown.current.selected ? selection?.box : undefined
    shown.current = { open, selected }
    const id = added ?? moved
    if (id === undefined) return
    const frame = requestAnimationFrame(() => {
      if (inView(id)) return
      void flow.fitView({
        nodes: [{ id }],
        maxZoom: flow.getZoom(),
        padding: FIT_PADDING,
        duration,
      })
    })
    return () => cancelAnimationFrame(frame)
  }, [open, selection, flow, inView, duration])

  /** Keyboard focus brings a box into view (FR-023). */
  const bringIntoView = useCallback(
    (id: string) => {
      if (inView(id)) return
      const placed = placedById.get(id)
      if (!placed) return
      void flow.setCenter(
        placed.x + placed.width / 2,
        placed.y + placed.height / 2,
        {
          zoom: flow.getZoom(),
          duration,
        }
      )
    },
    [flow, inView, placedById, duration]
  )

  const elements = useMemo(() => {
    // Tab order follows the picture: columns left to right, then top down.
    const ordered = [...layout.boxes].sort((a, b) => a.x - b.x || a.y - b.y)
    return ordered.map((placed): BoxElement | PanelElement => {
      const box = boxMap.byId.get(placed.id)
      const label = box?.label ?? placed.id
      const files = box?.files.length ?? 0
      const common = {
        id: placed.id,
        position: { x: placed.x, y: placed.y },
        width: placed.width,
        height: placed.height,
        draggable: false,
        selectable: false,
        connectable: false,
        focusable: false,
        style: NODE_STYLE,
      }
      const selected =
        selection?.box === placed.id && selection.file === undefined
      const base = {
        label,
        files,
        counts: box ? panelCounts(box) : [],
        strong: isBoxStrong(placed.id, strength, matches),
        selected,
        focusOnMount: focusTarget === placed.id,
        onOpen: () => {
          setFocusTarget(placed.id)
          actions.select({ box: placed.id })
          actions.openBox(placed.id)
        },
        onFocused: () => bringIntoView(placed.id),
      }
      if (!placed.open) return { ...common, type: "box", data: base }
      const panelWindow = windows.get(placed.id)
      return {
        ...common,
        type: "panel",
        data: {
          ...base,
          // Inside an open panel, its rows carry the role's strength.
          strong: isBoxStrong(placed.id, strength, null),
          above: panelWindow?.above ?? 0,
          below: panelWindow?.below ?? 0,
          scrolls: panelWindow?.scrolls ?? false,
          matches: matches === null ? null : (matches.get(placed.id) ?? 0),
          rows: (panelWindow?.rows ?? []).map((path) => {
            const fileRoleName = fileRole.get(path) ?? ""
            const fans = fileFans.get(path) ?? { fanIn: 0, fanOut: 0 }
            return {
              path,
              name: fileName(path),
              fanIn: fans.fanIn,
              fanOut: fans.fanOut,
              tier: tierOf(fileRoleName),
              strong: isRowStrong(
                { box: placed.id, file: path, role: fileRoleName },
                strength,
                selection,
                role
              ),
              selected: selection?.file === path,
            }
          }),
          // One channel for every scroll: the wheel's accumulated rows, and
          // the overflow rows' pages of a window each (FR-002, FR-006).
          onScrollRows: (rows: number) => actions.scrollBox(placed.id, rows),
          onClose: () => {
            setFocusTarget(placed.id)
            // A closed box has no rows: a file selected in it becomes the
            // box, or nothing would be one edge away from the selection.
            if (selection?.box === placed.id && selection.file !== undefined) {
              actions.select({ box: placed.id })
            }
            actions.toggleOpen(placed.id)
          },
          onSelectRow: (path: string) =>
            actions.select({ box: placed.id, file: path }),
        },
      }
    })
  }, [
    layout,
    boxMap,
    windows,
    strength,
    matches,
    selection,
    actions,
    bringIntoView,
    fileRole,
    fileFans,
    tierOf,
    role,
    focusTarget,
  ])

  // The drawing projects each edge end with the offsets it knows (spec 013,
  // FR-003): onto the box while it's closed, the file's row while it's in
  // the window, and the overflow row standing for it while it isn't — so no
  // edge vanishes because its file scrolled away. Cheap arithmetic in the
  // render memo, the projection itself tested apart in @workspace/graph:
  // only the scrolled panel's edges move, and the layout never hears of it
  // (FR-004).
  const edges = useMemo(
    () =>
      projectEdges(layout.edges, boxMap, windows).map((bundle): Edge => {
        // A bundle never mixes directions: the selection's rows are always
        // in their windows (FR-005), so its file edges end on them alone,
        // and the bundle takes its direction from any member's.
        const into = bundle.edges.some((id) => strength?.into.has(id) ?? false)
        const outOf = bundle.edges.some(
          (id) => strength?.outOf.has(id) ?? false
        )
        const color = into
          ? "var(--map-edge-into)"
          : outOf
            ? "var(--map-edge-out-of)"
            : "var(--muted-foreground)"
        return {
          id: bundle.key,
          source: bundle.from.node,
          target: bundle.to.node,
          sourceHandle:
            bundle.from.place === "" ? "out" : `out:${bundle.from.place}`,
          targetHandle: bundle.to.place === "" ? "in" : `in:${bundle.to.place}`,
          focusable: false,
          selectable: false,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color,
            width: 16,
            height: 16,
          },
          style: {
            stroke: color,
            // Thickness carries the count, always (spec 013, FR-010): half a
            // pixel per doubling of the file edges bundled, capped so one
            // heavily imported file never dominates. Selection adds the
            // direction's colour and nothing else — one dimension, one
            // meaning.
            strokeWidth: Math.min(
              EDGE_WIDTH_MAX,
              EDGE_WIDTH_BASE + Math.log2(bundle.count) / 2
            ),
            strokeDasharray: bundle.typeOnly ? "4 3" : undefined,
            opacity:
              strength === null || into || outOf
                ? EDGE_OPACITY.plain
                : EDGE_OPACITY.dimmed,
          },
        }
      }),
    [layout.edges, windows, boxMap, strength]
  )

  return (
    // React Flow's attribution stays (its docs allow removing it only with a
    // Pro subscription), without its own white background, which clashes with
    // the dark palette: cleared through React Flow's theming variable.
    // Its link takes the theme's muted text (src/styles.css), as React Flow's
    // own grey fails WCAG's contrast.
    <div
      ref={wrapper}
      className="size-full [--xy-attribution-background-color:transparent]"
      onKeyDown={(event) => {
        if (event.key === "Escape") actions.select(null)
      }}
    >
      <ReactFlow
        nodes={elements}
        edges={edges}
        nodeTypes={ELEMENT_TYPES}
        fitView
        fitViewOptions={{
          padding: FIT_PADDING,
          maxZoom: 1,
          minZoom: FIRST_FIT_MIN_ZOOM,
        }}
        minZoom={0.1}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        elementsSelectable={false}
        disableKeyboardA11y
        zoomOnDoubleClick={false}
        onPaneClick={() => actions.select(null)}
        aria-label={`Dependency map of ${input.repository}`}
      >
        <Panel position="bottom-left">
          <ButtonGroup orientation="vertical" aria-label="Zoom">
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Zoom in"
              onClick={() => void flow.zoomIn({ duration })}
            >
              <PlusIcon />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Zoom out"
              onClick={() => void flow.zoomOut({ duration })}
            >
              <MinusIcon />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Fit the map"
              onClick={() =>
                void flow.fitView({ padding: FIT_PADDING, duration })
              }
            >
              <MaximizeIcon />
            </Button>
          </ButtonGroup>
        </Panel>
      </ReactFlow>
    </div>
  )
}

export default function MapDrawing() {
  return (
    <ReactFlowProvider>
      <Drawing />
    </ReactFlowProvider>
  )
}
