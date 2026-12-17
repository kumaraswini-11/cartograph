import { useCallback } from "react"

import { useCentre } from "@/components/map/centre"
import { useMapData } from "@/components/map/map-data"
import { useMapActions } from "@/components/map/map-state"

/**
 * Choosing a file path in the detail pane (spec 004, FR-011): the map's
 * selection moves to that file. Selecting opens its box and scrolls the
 * window so the row is in it (spec 013, FR-005), and the centre column
 * shows the map, since a path chosen is a file someone wants to see in
 * context (spec 013, FR-019) — unless the choosing row is one the centre is
 * already showing for, as the routes table's are: those pass `stay`, so
 * scanning a table against its files never closes it (spec 013, D-13).
 */
export function useChooseFile(): (
  path: string,
  options?: { stay?: boolean }
) => void {
  // The boxes are read when a file is chosen, not while rendering, so the
  // server never builds them (map-data.tsx).
  const data = useMapData()
  const actions = useMapActions()
  const centre = useCentre()
  return useCallback(
    (path: string, options?: { stay?: boolean }) => {
      const box = data.boxMap.boxOf.get(path)
      if (box === undefined) return
      actions.select({ box, file: path })
      if (options?.stay !== true) centre.show("map")
    },
    [data, actions, centre]
  )
}
