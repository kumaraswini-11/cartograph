import type { ReactNode } from "react"

import type { MapInput } from "@workspace/graph"
import { Badge } from "@workspace/ui/components/shadcn-ui/badge"
import {
  SidebarInset,
  SidebarProvider,
} from "@workspace/ui/components/shadcn-ui/sidebar"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/shadcn-ui/tabs"

import { DetailPane } from "@/components/detail/detail-pane"
import { CentreProvider, useCentre } from "@/components/map/centre"
import { CoverageBanner } from "@/components/map/coverage-banner"
import { HoverProvider } from "@/components/map/map-hover"
import { MapDataProvider, useMapData } from "@/components/map/map-data"
import { MapStateProvider } from "@/components/map/map-state"
import { MapView } from "@/components/map/map-view"
import { RoutesTable } from "@/components/map/routes-table"
import { Rail } from "@/components/map/rail"
import { ThemeToggle } from "@/components/theme/theme-toggle"

/**
 * The three-column shell every later spec adds to (spec 003, FR-001,
 * FR-002): the rail, the map and the detail pane, at every width. Both side
 * columns are shadcn Sidebars kept always open, so their widths are fixed
 * before the map draws (FR-022) and the pane is never an overlay.
 * `actions` sit in the header, beside the theme toggle: what the page the
 * map is on lets a member do with it (spec 008: back to the dashboard, the
 * latest run, re-run).
 */
export function MapShell({
  input,
  actions,
}: {
  input: MapInput
  actions?: ReactNode
}) {
  return (
    <MapDataProvider input={input}>
      <MapStateProvider>
        <HoverProvider>
          <CentreProvider>
            <SidebarProvider className="h-dvh min-h-0">
              <Rail taxonomy={input.taxonomy} />
              <SidebarInset className="min-h-0 min-w-0">
                <header className="flex items-center justify-between gap-4 border-b px-4 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <h1 className="truncate font-medium">{input.repository}</h1>
                    <Badge variant="outline" className="font-mono">
                      {input.commit.slice(0, 7)}
                    </Badge>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {actions}
                    <ThemeToggle />
                  </div>
                </header>
                <div className="p-2 empty:hidden">
                  <CoverageBanner coverage={input.coverage} />
                </div>
                <CentreColumn />
              </SidebarInset>
              <DetailPane />
            </SidebarProvider>
          </CentreProvider>
        </HoverProvider>
      </MapStateProvider>
    </MapDataProvider>
  )
}

/**
 * The centre column's two views (spec 013, FR-012): the map and the routes,
 * as named tabs in a bar that is always present — nothing shifts when it
 * first appears — the routes tab carrying its count. Both panels stay
 * mounted (`keepMounted`): switching back to the map finds its position,
 * its open panels and its selection as they were (FR-013), because nothing
 * ever unmounted.
 */
function CentreColumn() {
  const { input } = useMapData()
  const centre = useCentre()
  return (
    <Tabs
      value={centre.view}
      onValueChange={(view: "map" | "routes") => centre.show(view)}
      className="flex min-h-0 flex-1 flex-col gap-0"
    >
      <div className="border-b px-2">
        <TabsList variant="line">
          <TabsTrigger value="map">Map</TabsTrigger>
          <TabsTrigger value="routes">
            Routes{" "}
            <span className="text-muted-foreground tabular-nums">
              {input.routes.length}
            </span>
          </TabsTrigger>
        </TabsList>
      </div>
      <TabsContent
        value="map"
        keepMounted
        className="flex min-h-0 flex-1 flex-col"
      >
        <h2 className="sr-only">Dependency map</h2>
        <MapView />
      </TabsContent>
      <TabsContent
        value="routes"
        keepMounted
        className="flex min-h-0 flex-1 flex-col"
      >
        <h2 className="sr-only">Routes</h2>
        <RoutesTable />
      </TabsContent>
    </Tabs>
  )
}
