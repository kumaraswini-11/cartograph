import { afterEach, describe, expect, it } from "vitest"

import { cleanUp, detected, manifest, roles, routes } from "../../testing.ts"

afterEach(cleanUp)

const NEXT = manifest(["next", "react"])

describe("the app folder (FR-010, FR-014, AC-01, AC-08)", () => {
  it("gives routing, special and habit files their roles and entry points", () => {
    const result = detected({
      "package.json": NEXT,
      "app/page.tsx": "",
      "app/layout.tsx": "",
      "app/loading.tsx": "",
      "app/@modal/default.tsx": "",
      "app/(shop)/cart/page.tsx": "",
      "app/api/posts/route.ts": "export async function GET() {}",
      "app/opengraph-image.tsx": "",
      "app/blog/_components/post.tsx": "",
      "app/_lib/data.ts": "",
      "components/button.tsx": "",
      "hooks/use-cart.ts": "",
      "lib/utils.ts": "",
      "lib/actions.ts": '"use server"\nexport async function add() {}',
      "proxy.ts": "",
      "instrumentation.ts": "",
      "next.config.ts": "export default {}",
    })
    expect(result.packages).toEqual([
      { path: "", framework: "Next.js", routesRecovered: true },
    ])
    expect(roles(result)).toEqual([
      ["app/(shop)/cart/page.tsx", "Page routes", "page route"],
      ["app/@modal/default.tsx", "Loading and error UI", "route UI"],
      ["app/_lib/data.ts", "Utilities", null],
      ["app/api/posts/route.ts", "API endpoints", "route handler"],
      ["app/blog/_components/post.tsx", "Components", null],
      ["app/layout.tsx", "Layouts", "layout"],
      ["app/loading.tsx", "Loading and error UI", "route UI"],
      ["app/opengraph-image.tsx", "Metadata files", "metadata file"],
      ["app/page.tsx", "Page routes", "page route"],
      ["components/button.tsx", "Components", null],
      ["hooks/use-cart.ts", "Hooks", null],
      ["instrumentation.ts", "Instrumentation", "instrumentation"],
      ["lib/actions.ts", "Server actions", null],
      ["lib/utils.ts", "Utilities", null],
      ["next.config.ts", "Configuration", "config file"],
      ["proxy.ts", "Proxy", "middleware"],
    ])
    expect(
      result.taxonomy
        .filter((t) => t.tier === "surface")
        .map((t) => [t.role, t.files])
    ).toEqual([
      ["Page routes", 2],
      ["API endpoints", 1],
      ["Server actions", 1],
      ["Metadata files", 1],
    ])
  })

  it("reads `middleware`, Proxy's earlier name, and folders under src", () => {
    const result = detected({
      "package.json": NEXT,
      "src/app/page.tsx": "",
      "src/middleware.ts": "",
    })
    expect(roles(result)).toEqual([
      ["src/app/page.tsx", "Page routes", "page route"],
      ["src/middleware.ts", "Proxy", "middleware"],
    ])
  })

  it("ignores src/app when app sits at the root, as Next.js does", () => {
    const result = detected({
      "package.json": NEXT,
      "app/page.tsx": "",
      "src/app/page.tsx": "",
    })
    expect(roles(result)).toEqual([
      ["app/page.tsx", "Page routes", "page route"],
      ["src/app/page.tsx", "Unidentified", null],
    ])
  })
})

describe("the pages folder (FR-010, FR-018, AC-12)", () => {
  it("makes pages Page routes and entry points, pages/api endpoints with no route", () => {
    const result = detected({
      "package.json": NEXT,
      "pages/index.tsx": "",
      "pages/blog/[slug].tsx": "",
      "pages/_app.tsx": "",
      "pages/404.tsx": "",
      "pages/api/hello.ts": "export default function handler() {}",
    })
    expect(roles(result)).toEqual([
      ["pages/404.tsx", "Loading and error UI", "route UI"],
      ["pages/_app.tsx", "Layouts", "layout"],
      ["pages/api/hello.ts", "API endpoints", "route handler"],
      ["pages/blog/[slug].tsx", "Page routes", "page route"],
      ["pages/index.tsx", "Page routes", "page route"],
    ])
    expect(result.routes).toEqual([])
    // The endpoint is left out, so the routes weren't all recovered (spec 005).
    expect(result.packages[0]?.routesRecovered).toBe(false)
  })
})

describe("routes (FR-015, FR-017, AC-07, AC-10)", () => {
  it("recovers one route per exported method, with the exact path pattern", () => {
    const result = detected({
      "package.json": NEXT,
      "app/api/posts/route.ts":
        "export async function GET() {}\nexport const POST = async () => {}",
      "app/api/posts/[postId]/route.ts":
        "const handler = () => {}\nexport { handler as DELETE, handler as PATCH }",
      "app/(admin)/@panel/stats/route.ts": "export function GET() {}",
      "app/route.ts": "export function HEAD() {}\nexport const helper = 1",
    })
    expect(routes(result)).toEqual([
      "HEAD /",
      "GET /api/posts",
      "POST /api/posts",
      "DELETE /api/posts/[postId]",
      "PATCH /api/posts/[postId]",
      "GET /stats",
    ])
    expect(result.routes[1]).toEqual({
      method: "GET",
      path: "/api/posts",
      file: "app/api/posts/route.ts",
      line: 1,
    })
    expect(result.packages[0]?.routesRecovered).toBe(true)
  })

  it("gives no route under an intercepting segment, or with no method by name", () => {
    for (const [path, source] of [
      ["app/feed/(..)photo/route.ts", "export function GET() {}"],
      ["app/api/route.ts", 'export * from "./handlers"'],
    ] as const) {
      const result = detected({ "package.json": NEXT, [path]: source })
      expect(result.routes).toEqual([])
      // An endpoint with no route: not all recovered (spec 005, plan D-02).
      expect(result.packages[0]?.routesRecovered, path).toBe(false)
      cleanUp()
    }
  })

  it("leads every path with a literal base path", () => {
    const result = detected({
      "package.json": NEXT,
      "next.config.mjs": 'export default { basePath: "/docs" }',
      "app/route.ts": "export function GET() {}",
      "app/api/route.ts": "export function GET() {}",
    })
    expect(routes(result)).toEqual(["GET /docs", "GET /docs/api"])
  })

  it("gives no routes when the base path isn't a literal", () => {
    const result = detected({
      "package.json": NEXT,
      "next.config.js": "module.exports = { basePath: process.env.BASE }",
      "app/api/route.ts": "export function GET() {}",
    })
    expect(result.routes).toEqual([])
    expect(result.packages[0]?.routesRecovered).toBe(false)
  })
})
