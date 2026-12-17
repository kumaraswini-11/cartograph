// `pnpm --filter web map-home`: draws public/map-home.webp, the home page's
// picture (spec 013, FR-038, plan D-14) — the real map of a real repository:
// express, analysed by the real pipeline (parser, detection, the map's own
// input) from the archive evals pins, so no network and no database answer
// for any of it, and the drawing is the signed-in page's own MapShell, never
// a mockup. Run it when the map's drawing materially changes, as og-image's
// header says of the brand; the webp is committed, so builds never need a
// browser.
import { createServer } from "node:http"
import type { Server } from "node:http"
import { readFileSync, writeFileSync } from "node:fs"
import { extname, join } from "node:path"

import { analyse } from "@workspace/evals"
import { build } from "vite"

import { openBrowser, wait } from "./browser.ts"

const OUT = join(import.meta.dirname, "..", "public", "map-home.webp")
const HARNESS = join(import.meta.dirname, "capture")

// The vercel/commerce pin evals' cases are drawn from, committed as an
// archive: a Next.js storefront, so the picture carries what the lines
// beneath it say an analysis carries — a framework, roles, routes.
const PIN = {
  repository: "vercel/commerce",
  commit: "3761e52e60df9c6a316e067dbfd7032e494d3634",
}

// The picture's size, captured and shown (the markup reserves it): wide
// enough that a folder's structure reads, small enough that it does so at
// the column's width.
const WIDTH = 1152
const HEIGHT = 720

const MIME: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".map": "application/json",
}

/** The harness's build, served plainly: workers don't load from file://. */
function serve(directory: string): Promise<{ server: Server; origin: string }> {
  const server = createServer((request, reply) => {
    const path = join(
      directory,
      request.url === "/"
        ? "map-home.html"
        : ((request.url ?? "").split("?").at(0) ?? "")
    )
    let body: Buffer
    try {
      body = readFileSync(path)
    } catch {
      reply.writeHead(404).end()
      return
    }
    reply.writeHead(200, {
      "content-type": MIME[extname(path)] ?? "application/octet-stream",
    })
    reply.end(body)
  })
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address()
      if (typeof address === "object" && address !== null) {
        resolve({ server, origin: `http://127.0.0.1:${address.port}` })
      }
    })
  })
}

/** What the page answers, one expression's worth. */
async function evaluate(
  page: {
    send: (
      m: string,
      p?: Record<string, unknown>
    ) => Promise<Record<string, unknown>>
  },
  expression: string
): Promise<unknown> {
  const reply = await page.send("Runtime.evaluate", {
    expression,
    returnByValue: true,
  })
  return (reply.result as { result?: { value?: unknown } } | undefined)?.result
    ?.value
}

// The analysis, written where the harness's build can import it.
const { input } = await analyse({ ...PIN })
writeFileSync(join(HARNESS, "input.json"), JSON.stringify(input))
console.log(
  `Analysed ${PIN.repository}: ${input.files.length} files, ${input.edges.length} edges`
)

// The harness, built in this process: a spawned command line breaks on the
// space in the repository's path.
await build({ configFile: join(HARNESS, "vite.config.ts"), logLevel: "warn" })

const { server, origin } = await serve(join(HARNESS, "dist"))
const session = await openBrowser("about:blank")
try {
  await session.page.send("Emulation.setDeviceMetricsOverride", {
    width: WIDTH,
    height: HEIGHT,
    deviceScaleFactor: 1,
    mobile: false,
  })
  await session.page.send("Page.navigate", { url: `${origin}/map-home.html` })
  // The map lays itself out in a worker, then draws: wait for its nodes to
  // exist, then a moment more for the fit and the fonts.
  for (let tries = 0; tries < 60; tries++) {
    const nodes = await evaluate(
      session.page,
      `document.querySelectorAll(".react-flow__node").length`
    )
    if (typeof nodes === "number" && nodes > 0) break
    await wait(500)
  }
  await wait(2500)
  // The first fit races the worker's layout, so fit once the map has
  // settled, with the drawing's own button — what a member sees when they
  // fit the map is what the picture shows.
  await evaluate(
    session.page,
    `document.querySelector('[aria-label="Fit the map"]')?.click()`
  )
  await wait(1200)
  const shot = await session.page.send("Page.captureScreenshot", {
    format: "webp",
    quality: 82,
  })
  if (typeof shot.data !== "string") {
    throw new Error("The browser drew nothing")
  }
  writeFileSync(OUT, Buffer.from(shot.data, "base64"))
  console.log(`Wrote ${OUT}`)
} finally {
  session.end()
  server.close()
}
