import { useMemo } from "react"
import {
  SUMMARY_LIST_LENGTH,
  mostDependedOn,
  startingPoints,
} from "@workspace/graph"
import type { MapInput } from "@workspace/graph"
import { Badge } from "@workspace/ui/components/shadcn-ui/badge"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
} from "@workspace/ui/components/shadcn-ui/sidebar"

import { FactList } from "@/components/detail/fact-list"
import type { Fact } from "@/components/detail/fact-list"
import { FileList } from "@/components/detail/file-list"
import type { FileRow } from "@/components/detail/file-list"
import { Insights } from "@/components/detail/insights"
import { useCentre } from "@/components/map/centre"
import { useMapData } from "@/components/map/map-data"

/** The summary's first heading, where the focus goes when a selection is cleared. */
export const SUMMARY_HEADING = "summary-heading"

/**
 * The routes fact, read as the routes section reads (spec 005 plan D-06): with
 * no adapter no route could be found, so none, not 0 (004 edge cases); with
 * none recovered from a framework that can't recover them, not 0 either. A
 * count is a button: choosing it shows the routes in the centre column
 * (spec 013, FR-018).
 */
function routesValue(
  { frameworks, routes, routesNotRecovered }: MapInput,
  showRoutes: (view: "map" | "routes") => void
): React.ReactNode {
  if (frameworks.length === 0) return "None found"
  if (routes.length === 0 && routesNotRecovered.length > 0)
    return "Not recovered"
  if (routes.length === 0) return 0
  return (
    <button
      type="button"
      onClick={() => showRoutes("routes")}
      className="cursor-pointer rounded-sm underline decoration-muted-foreground/40 underline-offset-2 hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      {routes.length}
    </button>
  )
}

/**
 * The repository's summary (spec 004, FR-001 to FR-005): the detail pane's
 * resting state, not a placeholder (C-01), rendered on the server so the
 * first paint already says what the repository is; then its routes and,
 * closed, its insights (spec 005).
 */
export function Summary() {
  const { input } = useMapData()
  const centre = useCentre()
  const unidentified =
    input.taxonomy.find((t) => t.tier === "unidentified")?.files ?? 0
  const depended = useMemo(
    () =>
      mostDependedOn(input.files).map((f): FileRow => ({
        path: f.path,
        count: f.fanIn,
      })),
    [input.files]
  )
  const starts = useMemo(
    () =>
      startingPoints(input.files).map((f): FileRow => ({
        path: f.path,
        mark: f.reachedBy !== null ? "entry point" : undefined,
      })),
    [input.files]
  )
  const counts: Array<Fact> = [
    { term: "Files", value: input.files.length },
    { term: "Imports", value: input.imports.seen },
    { term: "Resolved", value: input.imports.resolved },
    { term: "Routes", value: routesValue(input, centre.show) },
    { term: "Unidentified files", value: unidentified },
  ]

  return (
    <>
      <SidebarGroup>
        <SidebarGroupLabel id={SUMMARY_HEADING} render={<h3 />} tabIndex={-1}>
          Repository
        </SidebarGroupLabel>
        <SidebarGroupContent className="flex flex-col gap-3 px-2">
          <p className="font-mono text-path break-all">{input.repository}</p>
          <div className="flex flex-wrap gap-1">
            {input.frameworks.length === 0 ? (
              <span className="text-sm text-muted-foreground">
                No framework detected
              </span>
            ) : (
              input.frameworks.map((name) => (
                <Badge key={name} variant="secondary">
                  {name}
                </Badge>
              ))
            )}
          </div>
          <FactList facts={counts} />
        </SidebarGroupContent>
      </SidebarGroup>
      <FileList
        heading="Most depended on"
        rows={depended}
        limit={SUMMARY_LIST_LENGTH}
        empty="No file is imported by another."
      />
      <FileList
        heading="Where to start reading"
        rows={starts}
        limit={SUMMARY_LIST_LENGTH}
        empty="Every file is imported by another."
      />
      {/* Last, and closed: never the first thing shown (spec 005, C-04). */}
      <Insights />
    </>
  )
}
