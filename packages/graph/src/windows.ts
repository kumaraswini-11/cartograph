// A panel's window into its files (spec 013, FR-001 to FR-005): the rows it
// shows at an offset, the arithmetic pure and apart, so the panel, the map's
// state and the layout all read the one source.
import { PANEL_ROW_LIMIT } from "./limits.ts"
import type { Box } from "./boxes.ts"

/** The window a panel shows at an offset (FR-001, FR-002). */
export type PanelWindow = {
  /** The window's files, in the box's path order. */
  rows: Array<string>
  /** rows[0]'s index among the box's files. */
  firstIndex: number
  /** Files scrolled out above the window. */
  above: number
  /** Files scrolled out below the window. */
  below: number
  /** Whether the box holds more files than the window shows (FR-007). */
  scrolls: boolean
}

/**
 * The furthest an offset may go: the window full at the box's end, or zero
 * when every file fits. Offsets are whole rows; the drawing accumulates the
 * wheel's fractions against ROW_HEIGHT before they reach here.
 */
export function clampOffset(offset: number, files: number): number {
  return Math.min(
    Math.max(0, Math.round(offset)),
    Math.max(0, files - PANEL_ROW_LIMIT)
  )
}

/**
 * The window at `offset`, clamped (FR-001). A box of at most
 * `PANEL_ROW_LIMIT` files doesn't scroll: every row, no overflow (FR-007).
 * A scrolling panel's window is always full — `PANEL_ROW_LIMIT` rows — so
 * its size never depends on where it's scrolled to (FR-004).
 */
export function windowOf(box: Pick<Box, "files">, offset: number): PanelWindow {
  const files = box.files
  if (files.length <= PANEL_ROW_LIMIT) {
    return { rows: files, firstIndex: 0, above: 0, below: 0, scrolls: false }
  }
  const firstIndex = clampOffset(offset, files.length)
  return {
    rows: files.slice(firstIndex, firstIndex + PANEL_ROW_LIMIT),
    firstIndex,
    above: firstIndex,
    below: files.length - firstIndex - PANEL_ROW_LIMIT,
    scrolls: true,
  }
}

/**
 * The offset that puts the file at `index` in the window, centred (FR-005):
 * selection reveals a file in the middle of its panel, the rows it depends
 * on and those depending on it both in reach.
 */
export function offsetFor(index: number, files: number): number {
  return clampOffset(index - Math.floor(PANEL_ROW_LIMIT / 2), files)
}

/**
 * The offset a window should take to reveal the file at `index` (FR-005):
 * centred, so the rows it depends on and those depending on it are both in
 * reach — unless the row is in the window already, when nothing moves (C-02:
 * clicking a visible row must not shift what was clicked). `current` is the
 * window's present offset, or undefined when the panel was closed.
 */
export function revealOffset(
  current: number | undefined,
  index: number,
  files: number
): number {
  if (current !== undefined) {
    const first = clampOffset(current, files)
    const rows = Math.min(PANEL_ROW_LIMIT, files)
    if (index >= first && index < first + rows) return first
  }
  return offsetFor(index, files)
}
