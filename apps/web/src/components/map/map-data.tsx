import { createContext, use, useMemo } from "react"
import { pathIndex } from "@workspace/ai/grounding"
import type { PathIndex } from "@workspace/ai/grounding"
import { buildBoxes, edgeIndex, kindIndex } from "@workspace/graph"
import type { BoxMap, EdgeIndex, MapInput } from "@workspace/graph"
import type { Tier } from "@workspace/frameworks/taxonomy"

/**
 * The map's data (spec 004, plan): the loader's map input, its boxes, its
 * edge index and each role's tier, shared by the map and the detail pane.
 * The derived parts are built on first use, once per input: the server renders the summary,
 * which needs neither, so it never pays for them. The data never changes
 * while the page is open, so reading it re-renders nothing; what changes
 * (selection, open boxes, role) is the map state's.
 */
type MapData = {
  input: MapInput
  boxMap: BoxMap
  index: EdgeIndex
  /** The marks behind every edge, keyed `from\0to` (spec 013, FR-023). */
  kinds: ReadonlyMap<string, Array<string>>
  /** The analysis's paths, for links in explanations and answers (`009`). */
  paths: PathIndex
  /** Each role's tier, from the taxonomy; a role not in it is Unidentified. */
  tierOf: (role: string) => Tier
}

const MapDataContext = createContext<MapData | undefined>(undefined)

export function MapDataProvider({
  input,
  children,
}: {
  input: MapInput
  children: React.ReactNode
}) {
  const value = useMemo<MapData>(() => {
    let boxMap: BoxMap | undefined
    let index: EdgeIndex | undefined
    let kinds: ReadonlyMap<string, Array<string>> | undefined
    let paths: PathIndex | undefined
    let tiers: Map<string, Tier> | undefined
    return {
      input,
      get boxMap() {
        return (boxMap ??= buildBoxes(input.files, input.edges))
      },
      get index() {
        return (index ??= edgeIndex(input.edges))
      },
      get kinds() {
        return (kinds ??= kindIndex(input.edges))
      },
      get paths() {
        return (paths ??= pathIndex(input.files.map((file) => file.path)))
      },
      tierOf(role) {
        tiers ??= new Map(input.taxonomy.map((t) => [t.role, t.tier]))
        return tiers.get(role) ?? "unidentified"
      },
    }
  }, [input])
  return <MapDataContext value={value}>{children}</MapDataContext>
}

export function useMapData(): MapData {
  const value = use(MapDataContext)
  if (!value)
    throw new Error("useMapData must be used within a MapDataProvider")
  return value
}
