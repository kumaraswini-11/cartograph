import { afterEach, describe, expect, it } from "vitest"

import { detection } from "./result.ts"
import { cleanUp, detected, manifest, roles } from "./testing.ts"

afterEach(cleanUp)

describe("packages (FR-001, FR-004)", () => {
  it("gives each file its innermost package, workspace or not", () => {
    const result = detected({
      "package.json": manifest([]),
      "scripts/seed.ts": "",
      "client/package.json": manifest([]),
      "client/src/app.ts": "",
      "packages/ui/package.json": manifest([]),
      "packages/ui/src/button.ts": "",
      "packages/ui/src/deep/no-manifest/x.ts": "",
    })
    expect(result.packages).toEqual([
      { path: "", framework: null, routesRecovered: true },
      { path: "client", framework: null, routesRecovered: true },
      { path: "packages/ui", framework: null, routesRecovered: true },
    ])
    expect(result.files.map((f) => [f.path, f.package])).toEqual([
      ["client/src/app.ts", "client"],
      ["packages/ui/src/button.ts", "packages/ui"],
      ["packages/ui/src/deep/no-manifest/x.ts", "packages/ui"],
      ["scripts/seed.ts", ""],
    ])
  })

  it("records the repository itself even with no manifest", () => {
    expect(detected({ "a.ts": "" }).packages).toEqual([
      { path: "", framework: null, routesRecovered: true },
    ])
  })
})

describe("the generic adapter (FR-003, AC-04)", () => {
  it("leaves every file Unidentified, with no routes and no framework", () => {
    const result = detected({
      "package.json": manifest(["lodash"]),
      "src/a.ts": "export const a = 1",
      "src/b.ts": 'import { a } from "./a"',
    })
    expect(roles(result)).toEqual([
      ["src/a.ts", "Unidentified", null],
      ["src/b.ts", "Unidentified", null],
    ])
    expect(result.routes).toEqual([])
    expect(result.taxonomy).toEqual([
      { role: "Unidentified", tier: "unidentified", files: 2 },
    ])
  })
})

describe("entry points every package has (FR-007, AC-14)", () => {
  it("marks manifest-named files, scripts, configuration and tests", () => {
    const result = detected({
      "package.json": manifest([], {
        main: "./dist/index.js",
        exports: {
          ".": "./src/index.ts",
          "./cli": { import: "./src/cli.mjs" },
        },
        bin: { tool: "bin/tool.js" },
        scripts: { seed: "node scripts/seed.ts --fast", build: "tsc" },
      }),
      "src/index.ts": "",
      "src/cli.mjs": "",
      "src/internal.ts": "",
      "bin/tool.js": "",
      "scripts/seed.ts": "",
      "vite.config.ts": "",
      ".eslintrc.cjs": "",
      "src/index.test.ts": "",
      "test/app.e2e-spec.ts": "",
      "src/__tests__/helpers.ts": "",
    })
    expect(
      result.files
        .filter((f) => f.reachedBy !== null)
        .map((f) => [f.path, f.reachedBy])
    ).toEqual([
      [".eslintrc.cjs", "config file"],
      ["bin/tool.js", "package manifest"],
      ["scripts/seed.ts", "script"],
      ["src/__tests__/helpers.ts", "test file"],
      ["src/cli.mjs", "package manifest"],
      ["src/index.test.ts", "test file"],
      ["src/index.ts", "package manifest"],
      ["test/app.e2e-spec.ts", "test file"],
      ["vite.config.ts", "config file"],
    ])
  })

  it("maps a manifest's .js path to the .ts source beside it", () => {
    const result = detected({
      "package.json": manifest([], { main: "lib/index.js" }),
      "lib/index.ts": "",
    })
    expect(roles(result)).toEqual([
      ["lib/index.ts", "Unidentified", "package manifest"],
    ])
  })

  it("lets the package's own offering speak before a script that runs it", () => {
    const result = detected({
      "package.json": manifest([], {
        bin: { tool: "bin/tool.js" },
        scripts: { seed: "node bin/tool.js" },
      }),
      "bin/tool.js": "",
    })
    expect(roles(result)).toEqual([
      ["bin/tool.js", "Unidentified", "package manifest"],
    ])
  })
})

describe("the result", () => {
  it("matches its schema", () => {
    const result = detected({ "package.json": manifest([]), "a.ts": "" })
    expect(detection.parse(result)).toEqual(result)
  })
})

describe("test files (FR-005)", () => {
  it("take no role from their folder, and stay entry points", () => {
    const result = detected({
      "package.json": manifest(["express"]),
      "src/models/user.model.js": "",
      "tests/unit/models/user.model.test.js": "",
    })
    expect(roles(result)).toEqual([
      ["src/models/user.model.js", "Models", null],
      ["tests/unit/models/user.model.test.js", "Unidentified", "test file"],
    ])
  })
})
