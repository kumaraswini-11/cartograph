import { createContext, startTransition, use, useMemo, useState } from "react"
import { clampOffset, revealOffset } from "@workspace/graph"
import type { Selection } from "@workspace/graph"

import { useMapData } from "@/components/map/map-data"

/**
 * The map's state, shared by the rail, the map and the pane (spec 003). It
 * lives in the browser only: selecting, opening, scrolling and filtering
 * make no request (FR-014).
 */
type MapState = {
  /** The role chosen on the rail, or null for none (FR-016). */
  role: string | null
  selection: Selection | null
  /**
   * The open boxes, each with its window's offset: how many of its files
   * are scrolled out above the rows it shows (spec 013, FR-001). The
   * offset never leaves the state without passing `windowOf`, which clamps
   * it, so what it is exactly matters less than what the window shows.
   */
  open: ReadonlyMap<string, number>
}

/** What changes the map's state. The same functions for the page's life. */
type MapActions = {
  chooseRole: (role: string | null) => void
  select: (selection: Selection | null) => void
  toggleOpen: (box: string) => void
  /** Opens a box at the top of its files, leaving it as it is if open. */
  openBox: (box: string) => void
  /**
   * Scrolls a box's window by rows, wheel- or paging-sized (spec 013,
   * FR-001): a delta, not a target, so rapid wheel ticks each move the
   * window — they serialize on the state's real offset, never on a stale
   * render's. Clamped here, where the box's files are known.
   */
  scrollBox: (box: string, rows: number) => void
}

// Two contexts: a component that only acts (a row that selects its file)
// reads the actions, which never change, so it doesn't re-render whenever
// the selection, the open boxes or the role do.
const MapStateContext = createContext<MapState | undefined>(undefined)
const MapActionsContext = createContext<MapActions | undefined>(undefined)

export function MapStateProvider({ children }: { children: React.ReactNode }) {
  const [role, chooseRole] = useState<string | null>(null)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [open, setOpen] = useState<ReadonlyMap<string, number>>(new Map())
  const data = useMapData()

  const state = useMemo<MapState>(
    () => ({ role, selection, open }),
    [role, selection, open]
  )
  // Each change is a transition: it redraws the map and the pane, which on a
  // large repository takes longer than a frame, so React paints first and
  // renders it in slices the browser can interrupt; a click never blocks
  // the page (spec 012: interaction to next paint; React: startTransition).
  const actions = useMemo<MapActions>(
    () => ({
      chooseRole: (next) => startTransition(() => chooseRole(next)),
      select: (next) =>
        startTransition(() => {
          setSelection(next)
          // A file chosen anywhere is revealed (spec 013, FR-005): its box
          // opens if it was closed, and the window scrolls so the row is in
          // it — centred, the rows it depends on and those depending on it
          // both in reach. A row already in the window doesn't move the
          // panel: clicking a visible row must not shift what was clicked
          // (C-02: nothing moves that wasn't clicked).
          const file = next?.file
          if (next === null || file === undefined) return
          const files = data.boxMap.byId.get(next.box)?.files ?? []
          const index = files.indexOf(file)
          if (index < 0) return
          setOpen((current) => {
            const offset = revealOffset(
              current.get(next.box),
              index,
              files.length
            )
            if (current.get(next.box) === offset) return current
            return new Map(current).set(next.box, offset)
          })
        }),
      toggleOpen: (box) =>
        startTransition(() =>
          setOpen((current) => {
            const next = new Map(current)
            if (next.has(box)) next.delete(box)
            else next.set(box, 0)
            return next
          })
        ),
      openBox: (box) =>
        startTransition(() =>
          setOpen((current) =>
            current.has(box) ? current : new Map(current).set(box, 0)
          )
        ),
      scrollBox: (box, rows) =>
        startTransition(() =>
          setOpen((current) => {
            const base = current.get(box)
            if (base === undefined || rows === 0) return current
            const files = data.boxMap.byId.get(box)?.files.length ?? 0
            const next = clampOffset(base + rows, files)
            if (next === base) return current
            return new Map(current).set(box, next)
          })
        ),
    }),
    [data]
  )
  return (
    <MapActionsContext value={actions}>
      <MapStateContext value={state}>{children}</MapStateContext>
    </MapActionsContext>
  )
}

/** The map's state and its actions; re-renders when the state changes. */
export function useMapState(): { state: MapState; actions: MapActions } {
  const state = use(MapStateContext)
  if (!state)
    throw new Error("useMapState must be used within a MapStateProvider")
  return { state, actions: useMapActions() }
}

/** The map's actions alone; never re-renders for a change of state. */
export function useMapActions(): MapActions {
  const actions = use(MapActionsContext)
  if (!actions)
    throw new Error("useMapActions must be used within a MapStateProvider")
  return actions
}
