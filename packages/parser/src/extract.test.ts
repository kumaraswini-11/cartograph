import { afterEach, describe, expect, it } from "vitest"

import { extractImports } from "./extract.ts"
import type { ExtractedImport } from "./extract.ts"
import { parseRepository } from "./parse.ts"
import { isTooLarge } from "./result.ts"
import { makeRepository } from "./testing.ts"
import type { Repository } from "./testing.ts"

function importsOf(path: string, source: string): Array<ExtractedImport> {
  const extraction = extractImports(path, source)
  if ("error" in extraction) throw new Error(extraction.error)
  return extraction.imports
}

function exportsOf(path: string, source: string): Array<string> {
  const extraction = extractImports(path, source)
  if ("error" in extraction) throw new Error(extraction.error)
  return extraction.exports
}

const summary = (imports: Array<ExtractedImport>) =>
  imports.map((i) => [i.specifier, i.kind, i.typeOnly])

describe("kinds of import (FR-009)", () => {
  it("reads static imports, re-exports, dynamic imports and require()", () => {
    const source = [
      'import a from "./a"',
      'import "./side"',
      'export { b } from "./b"',
      'export * from "./all"',
      'export * as ns from "./ns"',
      'const c = import("./c")',
      "const t = import(`./template`)",
      'const d = require("./d")',
      'import e = require("./e")',
    ].join("\n")
    expect(summary(importsOf("a.ts", source))).toEqual([
      ["./a", "static", false],
      ["./side", "static", false],
      ["./b", "re-export", false],
      ["./all", "re-export", false],
      ["./ns", "re-export", false],
      ["./c", "dynamic", false],
      ["./template", "dynamic", false],
      ["./d", "require", false],
      ["./e", "require", false],
    ])
  })

  it("never records an export with no source", () => {
    expect(importsOf("a.ts", "const a = 1\nexport { a }")).toEqual([])
  })

  it("records the line each import is on", () => {
    const imports = importsOf("a.ts", 'const é = "ü"\n\nimport x from "./x"')
    expect(imports.map((i) => i.line)).toEqual([3])
  })
})

describe("type-only imports (FR-010)", () => {
  it("marks declarations and all-type specifier lists as type-only", () => {
    const source = [
      'import type { T } from "./t"',
      'import { type U, type V } from "./u"',
      'import { type W, x } from "./w"',
      'export type { Z } from "./z"',
      'type Q = typeof import("./q")',
    ].join("\n")
    expect(summary(importsOf("a.ts", source))).toEqual([
      ["./t", "static", true],
      ["./u", "static", true],
      ["./w", "static", false],
      ["./z", "re-export", true],
      ["./q", "static", true],
    ])
  })
})

describe("a real parser (FR-008, AC-12)", () => {
  it("records nothing written inside a string or a comment", () => {
    const source = [
      'const s = "import a from \\"./not-an-import\\""',
      '// import b from "./also-not"',
      '/* require("./nor-this") */',
      "const t = `require('./or-this')`",
    ].join("\n")
    expect(importsOf("a.ts", source)).toEqual([])
  })

  it("parses JSX in a .js file", () => {
    const source = 'import React from "react"\nexport const A = () => <div />'
    expect(summary(importsOf("a.js", source))).toEqual([
      ["react", "static", false],
    ])
  })
})

describe("non-literal imports (FR-014, AC-15)", () => {
  it("marks import(name) and require(name) as not literal", () => {
    const imports = importsOf(
      "a.js",
      'const x = import(name)\nconst y = require(base + "/y")\nconst z = import(`./${n}`)'
    )
    expect(imports.map((i) => [i.kind, i.literal, i.specifier])).toEqual([
      ["dynamic", false, ""],
      ["require", false, ""],
      ["dynamic", false, ""],
    ])
  })
})

describe("parse errors (FR-004, AC-11)", () => {
  let repository: Repository | undefined
  afterEach(() => repository?.remove())

  it("skips a file that doesn't parse, with the error as the reason", () => {
    repository = makeRepository({
      "good.ts": 'import "./bad"',
      "bad.ts": "const = ;",
    })
    const result = parseRepository(repository.directory)
    if (isTooLarge(result)) throw new Error("unexpectedly too large")
    expect(result.files.map((f) => f.path)).toEqual(["good.ts"])
    expect(result.skipped).toHaveLength(1)
    expect(result.skipped[0]?.path).toBe("bad.ts")
    expect(result.skipped[0]?.reason).toMatch(/^parse error: /)
    expect(result.imports.map((i) => [i.from, i.specifier])).toEqual([
      ["good.ts", "./bad"],
    ])
  })
})

describe("the names a file exports (spec 013, FR-024)", () => {
  it("reads declared names of every kind", () => {
    const source = [
      "export const x = 1, y = 2",
      "export function f() {}",
      "export class C {}",
      "export interface I {}",
      "export type T = number",
      "export enum E { A }",
    ].join("\n")
    expect(exportsOf("a.ts", source)).toEqual([
      "C",
      "E",
      "I",
      "T",
      "f",
      "x",
      "y",
    ])
  })

  it("reads destructured declarations, to the names they bind", () => {
    const source = [
      "export const { a, b: { c }, d = 1, ...rest } = obj",
      "export const [arr1, , arr2 = 2, ...arrRest] = list",
    ].join("\n")
    expect(exportsOf("a.ts", source)).toEqual([
      "a",
      "arr1",
      "arr2",
      "arrRest",
      "c",
      "d",
      "rest",
    ])
  })

  it("reads the exported name of a specifier, never its local one", () => {
    const source = ["const b = 1", "export { a, b as c }"].join("\n")
    expect(exportsOf("a.ts", source)).toEqual(["a", "c"])
  })

  it("reads re-export specifiers: what the barrel offers", () => {
    expect(exportsOf("a.ts", 'export { x, y as z } from "./y"')).toEqual([
      "x",
      "z",
    ])
  })

  it("reads a default export as the literal name default", () => {
    expect(exportsOf("a.ts", "export default function () {}")).toEqual([
      "default",
    ])
  })

  it("records nothing for a bare export *, and ns for export * as ns", () => {
    expect(exportsOf("a.ts", 'export * from "./all"')).toEqual([])
    expect(exportsOf("a.ts", 'export * as ns from "./ns"')).toEqual(["ns"])
  })

  it("sorts and deduplicates the names", () => {
    const source = [
      "export const b = 1",
      'export { a } from "./x"',
      "export function b2() {}",
      "export { b }",
    ].join("\n")
    expect(exportsOf("a.ts", source)).toEqual(["a", "b", "b2"])
  })

  it("exports nothing named when nothing is exported", () => {
    const source = ['import x from "./x"', "const y = 1"].join("\n")
    expect(exportsOf("a.ts", source)).toEqual([])
  })

  it("reads CommonJS assignments to module.exports and exports", () => {
    const source = [
      "module.exports.name = x",
      "exports.other = y",
      'exports["computed"] = z',
      "exports[variable] = nothing",
    ].join("\n")
    expect(exportsOf("a.cjs", source)).toEqual(["computed", "name", "other"])
  })

  it("reads the keys of module.exports = { … }, never a partial list", () => {
    expect(
      exportsOf("a.cjs", 'module.exports = { a, b: 1, "c-d": 2 }')
    ).toEqual(["a", "b", "c-d"])
    // A spread or a computed key means the whole can't be read here: the
    // module is one value, imported as its default.
    expect(exportsOf("a.cjs", "module.exports = { a, ...rest }")).toEqual([
      "default",
    ])
    expect(exportsOf("a.cjs", "module.exports = { [key]: 1 }")).toEqual([
      "default",
    ])
  })

  it("reads a whole-module export as default, however written", () => {
    expect(exportsOf("a.cjs", "module.exports = foo")).toEqual(["default"])
    expect(exportsOf("a.cjs", "module.exports = class {}")).toEqual(["default"])
    expect(exportsOf("a.ts", "export = legacy")).toEqual(["default"])
    // Only assignment exports: anything else is just arithmetic.
    expect(exportsOf("a.cjs", "module.exports += x")).toEqual([])
  })

  it("reads compiled CommonJS defineProperty exports, skipping __esModule", () => {
    const source = [
      'Object.defineProperty(exports, "__esModule", { value: true })',
      'Object.defineProperty(exports, "alpha", { get() {} })',
      'Object.defineProperty(module.exports, "beta", {})',
      "exports.__esModule = true",
    ].join("\n")
    expect(exportsOf("a.cjs", source)).toEqual(["alpha", "beta"])
  })
})
