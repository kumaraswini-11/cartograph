import { describe, expect, it } from "vitest"

import { PANEL_ROW_LIMIT } from "./limits.ts"
import { clampOffset, offsetFor, revealOffset, windowOf } from "./windows.ts"

/** A box of `n` files, named in path order. */
const boxOf = (n: number) => ({
  files: Array.from(
    { length: n },
    (_, i) => `f${String(i).padStart(2, "0")}.ts`
  ),
})

describe("windowOf (FR-001, FR-002, FR-007)", () => {
  it("shows every row of a small box, with nothing scrolled out", () => {
    const window = windowOf(boxOf(PANEL_ROW_LIMIT), 0)
    expect(window.rows).toHaveLength(PANEL_ROW_LIMIT)
    expect(window).toMatchObject({
      firstIndex: 0,
      above: 0,
      below: 0,
      scrolls: false,
    })
    // Even asked, a small box never scrolls (FR-007).
    expect(windowOf(boxOf(PANEL_ROW_LIMIT), 5).scrolls).toBe(false)
  })

  it("windows a larger box, counting what scrolled out on each side", () => {
    const files = PANEL_ROW_LIMIT + 5
    const window = windowOf(boxOf(files), 3)
    expect(window.rows).toHaveLength(PANEL_ROW_LIMIT)
    expect(window.rows[0]).toBe("f03.ts")
    expect(window.rows[PANEL_ROW_LIMIT - 1]).toBe("f14.ts")
    expect(window).toMatchObject({
      firstIndex: 3,
      above: 3,
      below: 2,
      scrolls: true,
    })
  })

  it("scrolls by one row at exactly one past the limit (spec edge case)", () => {
    const files = PANEL_ROW_LIMIT + 1
    expect(windowOf(boxOf(files), 0)).toMatchObject({ above: 0, below: 1 })
    expect(windowOf(boxOf(files), 1)).toMatchObject({ above: 1, below: 0 })
    expect(windowOf(boxOf(files), 2).firstIndex).toBe(1) // clamped, not past
  })

  it("clamps offsets negative, fractional and past the end", () => {
    const files = PANEL_ROW_LIMIT + 10
    expect(windowOf(boxOf(files), -4).firstIndex).toBe(0)
    expect(windowOf(boxOf(files), 999).firstIndex).toBe(10)
    expect(windowOf(boxOf(files), 999).below).toBe(0)
    // A full window at every clamped end, so the panel's size never moves.
    expect(windowOf(boxOf(files), 999).rows).toHaveLength(PANEL_ROW_LIMIT)
  })
})

describe("clampOffset", () => {
  it("holds the offset inside the scrolling room", () => {
    expect(clampOffset(-1, 20)).toBe(0)
    expect(clampOffset(3, 20)).toBe(3)
    expect(clampOffset(99, 20)).toBe(20 - PANEL_ROW_LIMIT)
    expect(clampOffset(99, PANEL_ROW_LIMIT)).toBe(0)
    expect(clampOffset(2.6, 20)).toBe(3)
  })
})

describe("offsetFor (FR-005)", () => {
  it("centres the file in the window, clamped at the ends", () => {
    const files = 3 * PANEL_ROW_LIMIT
    const centred = offsetFor(PANEL_ROW_LIMIT + 3, files)
    expect(centred + Math.floor(PANEL_ROW_LIMIT / 2)).toBe(PANEL_ROW_LIMIT + 3)
    // The first files can't centre: the window is home.
    expect(offsetFor(1, files)).toBe(0)
    // Nor the last: it sits at the window's end.
    expect(offsetFor(files - 1, files)).toBe(files - PANEL_ROW_LIMIT)
    // And the row is always inside what the window shows.
    for (const index of [0, 5, 17, files - 1]) {
      const offset = offsetFor(index, files)
      expect(index).toBeGreaterThanOrEqual(offset)
      expect(index).toBeLessThan(offset + PANEL_ROW_LIMIT)
    }
  })
})

describe("revealOffset (FR-005, C-02)", () => {
  const files = 3 * PANEL_ROW_LIMIT

  it("keeps the window where the row already is", () => {
    // Index 5 is in the window at offset 0: revealing it moves nothing.
    expect(revealOffset(0, 5, files)).toBe(0)
    expect(revealOffset(3, 3 + PANEL_ROW_LIMIT - 1, files)).toBe(3)
  })

  it("centres a row outside the window", () => {
    const index = 2 * PANEL_ROW_LIMIT
    expect(revealOffset(0, index, files)).toBe(offsetFor(index, files))
    expect(revealOffset(undefined, index, files)).toBe(offsetFor(index, files))
  })

  it("centres a closed panel's row: there was no window to keep", () => {
    expect(revealOffset(undefined, 1, files)).toBe(0) // clamped home
  })

  it("never scrolls a small box", () => {
    expect(revealOffset(0, 2, PANEL_ROW_LIMIT)).toBe(0)
    expect(revealOffset(undefined, 2, PANEL_ROW_LIMIT)).toBe(0)
  })
})
