import { describe, expect, it } from "vitest"

import {
  cycles,
  farOutFence,
  insights,
  sentenceOf,
  sentenceText,
} from "./insights.ts"
import {
  FAR_OUT_RANGES,
  HEAVY_FAN_IN_FLOOR,
  OVERSIZED_LINES,
} from "./limits.ts"
import { edge, file } from "./testing.ts"
import type { MapFile } from "./input.ts"

const counted = (path: string, counts: Partial<MapFile>): MapFile => ({
  ...file(path, "Utilities"),
  ...counts,
})
const kinds = (files: Array<MapFile>, edges = [edge("x.ts", "y.ts")]) =>
  insights({ files, edges })

describe("unimported files (FR-002, C-02)", () => {
  it("lists a file nothing imports, with a role, that isn't an entry point (AC-01)", () => {
    expect(kinds([counted("lib/unused.ts", { fanIn: 0 })])).toEqual([
      { kind: "unimported", file: "lib/unused.ts" },
    ])
  })

  it("leaves out a page nothing imports, and a file with no role (AC-02)", () => {
    const page = counted("app/page.tsx", { fanIn: 0, reachedBy: "page route" })
    const unknown = { ...file("test/auth.js"), fanIn: 0 }
    expect(kinds([page, unknown])).toEqual([])
  })
})

describe("the far-out fence (spec 013, FR-020, AC-08)", () => {
  it("sits the upper quartile plus FAR_OUT_RANGES interquartile ranges", () => {
    // Sorted 1..8: nearest-rank quartiles 2 and 6, the range 4, the fence 6 + 3×4.
    expect(farOutFence([8, 3, 1, 7, 2, 6, 4, 5])).toBe(6 + FAR_OUT_RANGES * 4)
  })

  it("never separates a flat distribution: zero range, the fence at the one value", () => {
    // Every imported file at 2: nothing is unusual, however many files.
    expect(farOutFence([2, 2, 2, 2, 2])).toBe(2)
  })

  it("of a tiny repository sits low, and the floor does the work instead", () => {
    // Quartiles both 1: the fence sits at 1, far under the floor.
    expect(farOutFence([1, 1, 1, 2])).toBeLessThan(HEAVY_FAN_IN_FLOOR)
  })

  it("of a skewed one lets only the far tail past", () => {
    // Many at 1, some at 2, one at 30: quartiles 1 and 2, fence 2 + 3×1 = 5.
    const skewed = [...Array(12).fill(1), ...Array(4).fill(2), 30]
    expect(farOutFence(skewed)).toBe(2 + FAR_OUT_RANGES * 1)
  })
})

describe("thresholds (spec 013 FR-020; `005` FR-004)", () => {
  it("lists only what passes the fence and the floor, nothing at or below either", () => {
    // Imported fan-ins 1, 5, 10 and 40: quartiles 1 and 10, the fence 37.
    // The file at the floor (5) is short of the fence; the one at 10 sits
    // under it; only the one past both is heavily imported.
    const found = kinds([
      counted("flat.ts", { fanIn: 1 }),
      counted("floor.ts", { fanIn: HEAVY_FAN_IN_FLOOR }),
      counted("under.ts", { fanIn: 10 }),
      counted("past.ts", { fanIn: 40 }),
    ])
    expect(found).toEqual([
      { kind: "heavily imported", file: "past.ts", fanIn: 40 },
    ])
  })

  it("lists a file oversized and heavily imported under both kinds", () => {
    // Mass at 1 pins the fence low, so 6 is past it and the floor.
    const both = counted("big.ts", {
      fanIn: HEAVY_FAN_IN_FLOOR + 1,
      lines: OVERSIZED_LINES,
    })
    expect(
      kinds([
        both,
        counted("a.ts", { fanIn: 1 }),
        counted("b.ts", { fanIn: 1 }),
        counted("c.ts", { fanIn: 1 }),
      ]).map((i) => i.kind)
    ).toEqual(["heavily imported", "oversized"])
  })

  it("lists only files at the oversized lines, not one below", () => {
    const found = kinds([
      counted("c.ts", { fanIn: 1, lines: OVERSIZED_LINES - 1 }),
      counted("d.ts", { fanIn: 1, lines: OVERSIZED_LINES }),
    ])
    expect(found).toEqual([
      { kind: "oversized", file: "d.ts", lines: OVERSIZED_LINES },
    ])
  })
})

describe("cycles (FR-005, C-03)", () => {
  it("lists each cycle once, from its first-sorting file", () => {
    const edges = [
      edge("c.ts", "a.ts"),
      edge("a.ts", "b.ts"),
      edge("b.ts", "c.ts"),
      edge("x.ts", "y.ts"),
    ]
    expect(cycles(edges)).toEqual([["a.ts", "b.ts", "c.ts"]])
  })

  it("names shortest cycles: a's first, then one through b, not yet named", () => {
    const edges = [
      edge("a.ts", "b.ts"),
      edge("b.ts", "c.ts"),
      edge("c.ts", "a.ts"),
      edge("a.ts", "c.ts"),
    ]
    // a's shortest is a → c → a; b is on none of it, so b → c → a → b
    // follows, listed from a.
    expect(cycles(edges)).toEqual([
      ["a.ts", "b.ts", "c.ts"],
      ["a.ts", "c.ts"],
    ])
  })

  it("names every file of a group on some cycle, each cycle once", () => {
    // Two cycles share article: one with comment, one with user.
    const edges = [
      edge("article.ts", "comment.ts"),
      edge("article.ts", "user.ts"),
      edge("comment.ts", "article.ts"),
      edge("user.ts", "article.ts"),
    ]
    expect(cycles(edges)).toEqual([
      ["article.ts", "comment.ts"],
      ["article.ts", "user.ts"],
    ])
  })

  it("lists a cycle from its first-sorting file, whichever file found it", () => {
    // b's shortest cycle, b → c → b, starts from... b, its first file.
    // a's, a → b → a, is found first; c is then on no cycle named yet.
    const edges = [
      edge("a.ts", "b.ts"),
      edge("b.ts", "a.ts"),
      edge("b.ts", "c.ts"),
      edge("c.ts", "b.ts"),
    ]
    expect(cycles(edges)).toEqual([
      ["a.ts", "b.ts"],
      ["b.ts", "c.ts"],
    ])
  })

  it("finds a file importing itself, and each separate group, in order", () => {
    const edges = [
      edge("z.ts", "z.ts"),
      edge("m.ts", "n.ts"),
      edge("n.ts", "m.ts"),
    ]
    expect(cycles(edges)).toEqual([["m.ts", "n.ts"], ["z.ts"]])
  })

  it("leaves out a cycle only type-only edges close", () => {
    const edges = [
      edge("a.ts", "b.ts"),
      { ...edge("b.ts", "a.ts"), typeOnly: true },
    ]
    expect(cycles(edges)).toEqual([])
  })

  it("completes on a chain far deeper than a call stack (AC-04)", () => {
    const depth = 100_000
    const name = (i: number) => `f${String(i).padStart(6, "0")}.ts`
    const edges = Array.from({ length: depth }, (_, i) =>
      edge(name(i), name(i + 1))
    )
    edges.push(edge(name(depth), name(depth - 2)))
    expect(cycles(edges)).toEqual([
      [name(depth - 2), name(depth - 1), name(depth)],
    ])
  })
})

describe("the insights' order and sentences", () => {
  const all = kinds(
    [
      counted("lib/big.ts", { fanIn: 1, lines: 812 }),
      counted("lib/utils.ts", { fanIn: 66 }),
      counted("components/ui/badge.tsx", { fanIn: 0 }),
      // Mass at the low end, so the fence sits under 66 (spec 013, FR-020).
      counted("lib/a.ts", { fanIn: 1 }),
      counted("lib/b.ts", { fanIn: 1 }),
      counted("lib/c.ts", { fanIn: 1 }),
    ],
    [edge("a.ts", "b.ts"), edge("b.ts", "a.ts")]
  )

  it("lists unimported, heavily imported, cycles, then oversized (AC-10)", () => {
    expect(all.map((i) => i.kind)).toEqual([
      "unimported",
      "heavily imported",
      "cycle",
      "oversized",
    ])
  })

  it("states each in its fixed sentence, word for word (AC-08, FR-006)", () => {
    expect(all.map((i) => sentenceText(sentenceOf(i)))).toEqual([
      "No file imports components/ui/badge.tsx, and it isn't an entry point.",
      "66 files import lib/utils.ts.",
      "A cycle of 2 files: a.ts → b.ts → a.ts.",
      "lib/big.ts has 812 lines.",
    ])
    expect(sentenceText(sentenceOf({ kind: "cycle", files: ["a.ts"] }))).toBe(
      "A cycle of 1 file: a.ts → a.ts."
    )
  })

  it("names every file in a sentence as a part someone can choose (FR-009)", () => {
    const parts = sentenceOf({ kind: "cycle", files: ["a.ts", "b.ts"] })
    expect(parts.filter((p) => typeof p !== "string")).toEqual([
      { file: "a.ts" },
      { file: "b.ts" },
      { file: "a.ts" },
    ])
  })
})
