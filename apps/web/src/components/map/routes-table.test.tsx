// The centre column's routes view (spec 013, FR-014, FR-017): what the
// pane's table said before the move, said now where the routes live.
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import type { MapFile, MapInput } from "@workspace/graph"
import { SidebarProvider } from "@workspace/ui/components/shadcn-ui/sidebar"

import { RoutesTable } from "./routes-table"
import { CentreProvider } from "@/components/map/centre"
import { MapDataProvider } from "@/components/map/map-data"
import { HoverProvider } from "@/components/map/map-hover"
import { MapStateProvider } from "@/components/map/map-state"

const file = (path: string): MapFile => ({
  path,
  folder: "lib",
  lines: 1,
  fanIn: 0,
  fanOut: 0,
  role: "Utilities",
  reachedBy: null,
  exports: [],
})

const input = (overrides: Partial<MapInput> = {}): MapInput => ({
  repository: "owner/name",
  commit: "0".repeat(40),
  files: [file("app/route.ts")],
  edges: [],
  taxonomy: [],
  coverage: 1,
  frameworks: ["Next.js"],
  imports: { seen: 40, resolved: 30 },
  routes: Array.from({ length: 6 }, (_, i) => ({
    method: "GET" as const,
    path: `/r${i}`,
    file: "app/route.ts",
    line: i + 1,
  })),
  routesNotRecovered: [],
  ...overrides,
})

const render = (map: MapInput) =>
  renderToStaticMarkup(
    <MapDataProvider input={map}>
      <MapStateProvider>
        <HoverProvider>
          <CentreProvider>
            <SidebarProvider>
              <RoutesTable />
            </SidebarProvider>
          </CentreProvider>
        </HoverProvider>
      </MapStateProvider>
    </MapDataProvider>
  ).replaceAll("&#x27;", "'")

describe("the routes view (spec 013, FR-014, FR-017)", () => {
  it("lists method, path and where it's declared, the row choosing the file", () => {
    const html = render(input())
    for (const head of ["Method", "Path", "Declared in"]) {
      expect(html).toContain(`scope="col"`)
      expect(html).toMatch(new RegExp(`<th[^>]*>${head}</th>`))
    }
    expect(html.match(/<tr data-slot="table-row"/g)).toHaveLength(1 + 6)
    // The file and its line, in monospace columns.
    expect(html).toContain("route.ts:3")
    expect(html).toContain('aria-label="route.ts app, line 3"')
    // The header is held in view while the table scrolls (FR-014).
    expect(html).toMatch(/<thead[^>]*sticky/)
  })

  it("says the code has none, or which frameworks' routes can't be recovered (FR-017)", () => {
    expect(render(input({ routes: [] }))).toContain("No routes in the code.")
    const express = render(
      input({ routes: [], routesNotRecovered: ["Express", "React"] })
    )
    expect(express).toContain(
      "Express and React routes can't be recovered exactly."
    )
    expect(express).not.toContain("<table")
    // Some routes, some left out: the table says so (plan D-06).
    const some = render(input({ routesNotRecovered: ["Next.js"] }))
    expect(some).toContain("<table")
    expect(some).toContain(
      "Next.js routes that can't be recovered exactly aren't listed."
    )
  })
})
