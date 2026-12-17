import { createContext, startTransition, use, useMemo, useState } from "react"

/**
 * The centre column's view (spec 013, FR-012): the map, or the routes. A
 * small context of its own, since nothing about the map — its selection,
 * panels or scroll — is part of it, and the map must not re-render when the
 * view flips. `MapShell` holds the provider; the summary's routes count and
 * the path-selection channel write it, the centre column reads it.
 */
type Centre = {
  view: "map" | "routes"
  show: (view: "map" | "routes") => void
}

const CentreContext = createContext<Centre | undefined>(undefined)

export function CentreProvider({ children }: { children: React.ReactNode }) {
  const [view, setView] = useState<Centre["view"]>("map")
  const value = useMemo<Centre>(
    () => ({
      view,
      // A flip can arrive with a selection's reveal, which redraws the map:
      // interruptible, as the map's own state changes are (spec 012).
      show: (next) => startTransition(() => setView(next)),
    }),
    [view]
  )
  return <CentreContext value={value}>{children}</CentreContext>
}

export function useCentre(): Centre {
  const value = use(CentreContext)
  if (!value) throw new Error("useCentre must be used within a CentreProvider")
  return value
}
