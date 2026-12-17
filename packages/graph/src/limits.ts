// The map's named values, one source for each (specs 003 to 005, plans).

/** The lowest folding threshold: a folder of fewer files folds (FR-004). */
export const FOLD_MIN_FILES = 2

/** The most boxes the map holds (FR-004). */
export const FOLD_TARGET = 24

/** The most file rows an open panel shows (FR-008). */
export const PANEL_ROW_LIMIT = 12

/** Below this coverage figure, the map shows a banner (FR-017). */
export const COVERAGE_PARTIAL_BELOW = 0.95

/** The files each of the summary's lists shows before "Show all" (`004` FR-004). */
export const SUMMARY_LIST_LENGTH = 10

/**
 * The export names the pane shows before counting the rest (spec 013,
 * FR-024): a cap on display alone — storage keeps them all.
 */
export const EXPORTS_SHOWN = 10

/** The levels of a blast radius or dependency chain listed open (`004` FR-016). */
export const REACH_OPEN_LEVELS = 2

/** The fence sits the upper quartile plus this many interquartile ranges (spec 013, FR-020). */
export const FAR_OUT_RANGES = 3

/** However low the fence sits, fewer dependents than this is never heavily imported (spec 013, FR-020). */
export const HEAVY_FAN_IN_FLOOR = 5

/** A file of at least this many lines is oversized (`005` FR-004). */
export const OVERSIZED_LINES = 500

/**
 * One monospace character at the label's size, in pixels (plan D-04): labels
 * are set at 13px (the theme's `--text-path`, packages/ui globals.css), whose
 * monospace characters are 7.8px wide. Change both together.
 */
export const CHAR_WIDTH = 8

/** Space on each side of a label. */
export const BOX_PADDING = 16

/** A box's border, on each side. */
export const BOX_BORDER = 1

/**
 * A box with no dependents (spec 013, FR-009): two lines — its label, then
 * its counts — at the row height, plus its padding.
 */
export const BOX_MIN_HEIGHT = 64

/**
 * Added each time a box's dependents double, so a box with more dependents
 * is always taller (FR-005) without one hub dwarfing the map.
 */
export const BOX_HEIGHT_PER_DOUBLING = 12

/** A count badge in a panel's header: one character at its size, and its padding. */
export const BADGE_CHAR_WIDTH = 7
export const BADGE_PADDING = 8

/** Space between the items of a panel's header. */
export const HEADER_GAP = 8

/** A row's tier swatch and the space after it. */
export const ROW_MEDIA_WIDTH = 18

/** Space between a row's file name and its fan counts, and between them. */
export const ROW_FAN_GAP = 8

/**
 * An edge's thickness in pixels (spec 013, FR-010): one at a single file
 * edge, growing by half a pixel per doubling of what it stands for, capped
 * so one heavily imported file never dominates the map.
 */
export const EDGE_WIDTH_BASE = 1
export const EDGE_WIDTH_MAX = 3

/** A panel's header, and each of its rows. */
export const ROW_HEIGHT = 28
