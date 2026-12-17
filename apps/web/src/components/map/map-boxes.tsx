import { memo, useEffect, useRef } from "react"
import type { WheelEvent } from "react"
import { Handle, Position, useUpdateNodeInternals } from "@xyflow/react"
import type { Node, NodeProps } from "@xyflow/react"
import {
  PANEL_ROW_LIMIT,
  ROW_HEIGHT,
  countOf,
  fanMarks,
  matchCount,
  overflowLabel,
} from "@workspace/graph"
import type { Tier } from "@workspace/frameworks/taxonomy"
import { Badge } from "@workspace/ui/components/shadcn-ui/badge"
import { Button } from "@workspace/ui/components/shadcn-ui/button"
import { Card } from "@workspace/ui/components/shadcn-ui/card"
import {
  Item,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@workspace/ui/components/shadcn-ui/item"
import { cn } from "@workspace/ui/lib/utils"

import { useMapData } from "@/components/map/map-data"
import {
  MARKED,
  useHoverHandlers,
  useHovered,
} from "@/components/map/map-hover"
import { TierSwatch } from "@/components/map/tier"

/** A file row as the map shows it. */
export type RowView = {
  path: string
  name: string
  tier: Tier
  /** Its dependents and its dependencies (spec 013, FR-008). */
  fanIn: number
  fanOut: number
  /** Kept at full strength (FR-013, FR-016). */
  strong: boolean
  selected: boolean
}

export type BoxData = {
  label: string
  files: number
  /** The closed box's counts line, as `panelCounts` words it (spec 013, FR-009). */
  counts: Array<string>
  strong: boolean
  selected: boolean
  onOpen: () => void
  onFocused: () => void
  /** Take focus when drawn: the box or panel this one just replaced had it. */
  focusOnMount: boolean
}

export type PanelData = BoxData & {
  /** The header's counts, as `panelCounts` (@workspace/graph) words them. */
  counts: Array<string>
  /** The window's rows (spec 013, FR-001). */
  rows: Array<RowView>
  /** Files scrolled out above and below the window (FR-002). */
  above: number
  below: number
  /** Whether the panel scrolls at all: at most the row limit, it doesn't (FR-007). */
  scrolls: boolean
  /** Files in the role chosen on the rail, or null with none chosen. */
  matches: number | null
  /** Scrolls the window by rows: the wheel's few, a page's PANEL_ROW_LIMIT. */
  onScrollRows: (rows: number) => void
  onClose: () => void
  onSelectRow: (path: string) => void
}

export type BoxElement = Node<BoxData, "box">
export type PanelElement = Node<PanelData, "panel">

/**
 * Dimmed, not faded: text takes the muted colour, which keeps WCAG's 4.5:1
 * in both themes (4.7:1 light, 6.9:1 dark), where 25% opacity left 1.8:1.
 * Only decoration (a row's tier dot) fades (spec 003 plan D-13).
 */
const DIMMED = "text-muted-foreground"

/**
 * Where edges attach: one handle in on the leading edge, one out on the
 * trailing edge, out of sight, since the map draws and never connects.
 * `id` names a row; without it, the handles are the box's own.
 */
function EdgeHandles({ id }: { id?: string }) {
  const hidden = "pointer-events-none opacity-0"
  return (
    <>
      <Handle
        id={id === undefined ? "in" : `in:${id}`}
        type="target"
        position={Position.Left}
        isConnectable={false}
        className={hidden}
      />
      <Handle
        id={id === undefined ? "out" : `out:${id}`}
        type="source"
        position={Position.Right}
        isConnectable={false}
        className={hidden}
      />
    </>
  )
}

/** Moves focus to `ref` when this box or panel replaces one that had it. */
function useFocusOnMount(focus: boolean) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (focus) ref.current?.focus()
  }, [focus])
  return ref
}

/**
 * A closed box: its label, opened by Enter, Space or a click (FR-007). The
 * selection is marked as current (`aria-current`), not pressed: selecting
 * isn't a toggle. A file hovered in the pane marks the closed box that holds
 * it (spec 004, FR-013).
 */
export const BoxView = memo(function Box({ id, data }: NodeProps<BoxElement>) {
  const ref = useFocusOnMount(data.focusOnMount)
  const { boxMap } = useMapData()
  const marked = useHovered((path) => boxMap.boxOf.get(path) === id)
  return (
    <>
      <EdgeHandles />
      <Button
        ref={ref}
        variant="outline"
        onClick={data.onOpen}
        onFocus={data.onFocused}
        aria-current={data.selected || undefined}
        aria-label={`${data.label}, ${data.counts.join(", ")}. Open`}
        data-marked={marked}
        className={cn(
          "size-full flex-col items-start justify-center gap-1 px-4 font-mono text-path font-normal aria-[current=true]:border-map-selection aria-[current=true]:ring-2 aria-[current=true]:ring-map-selection",
          MARKED,
          !data.strong && DIMMED
        )}
      >
        <span className="max-w-full truncate">{data.label}</span>
        {/* The same counts the panel's header carries (spec 013, FR-009):
            a closed box reads what it would open into. */}
        <span className="flex max-w-full items-center gap-1 overflow-hidden">
          {data.counts.map((count) => (
            <Badge key={count} variant="secondary" className="tabular-nums">
              {count}
            </Badge>
          ))}
        </span>
      </Button>
    </>
  )
})

/**
 * An open box (spec 013, FR-001 to FR-007): a header that closes it, with
 * its counts, and a window of `PANEL_ROW_LIMIT` rows that scrolls through
 * its files. A scrolling panel is constant-size — header, one window, the
 * two overflow rows — so nothing it does re-lays-out the map (FR-004). The
 * overflow rows are buttons: they page the window, the keyboard's way
 * through every row (FR-002, FR-006). Focus rings sit inside, since the
 * card clips what overflows it.
 */
export const PanelView = memo(function Panel({
  id,
  data,
}: NodeProps<PanelElement>) {
  const ref = useFocusOnMount(data.focusOnMount)
  const updateNodeInternals = useUpdateNodeInternals()
  // Rows enter and leave as the window scrolls, and their handles with
  // them: React Flow measures again, so the edges reattach (plan, stack
  // notes).
  useEffect(() => {
    updateNodeInternals(id)
  }, [id, data.rows, updateNodeInternals])

  // The wheel over the rows scrolls the window, not the map (FR-006):
  // `nowheel` turns React Flow's zoom off here. Deltas gather in rows —
  // line-mode ones scaled first — so a smooth-wheel's trickle still moves
  // row by row, never half a row.
  const gather = useRef(0)
  const onWheel = (event: WheelEvent) => {
    if (!data.scrolls) return
    const unit =
      event.deltaMode === 1
        ? ROW_HEIGHT
        : event.deltaMode === 2
          ? ROW_HEIGHT * PANEL_ROW_LIMIT
          : 1
    gather.current += event.deltaY * unit
    const rows = Math.trunc(gather.current / ROW_HEIGHT)
    if (rows === 0) return
    gather.current -= rows * ROW_HEIGHT
    data.onScrollRows(rows)
  }

  const badges = [
    ...data.counts,
    ...(data.matches === null ? [] : [matchCount(data.matches)]),
  ]
  return (
    <Card
      role="group"
      aria-label={`${data.label}, ${data.counts[0] ?? ""}`}
      data-selected={data.selected}
      className="size-full gap-0 rounded-md py-0 data-[selected=true]:ring-2 data-[selected=true]:ring-map-selection"
    >
      <div className="relative" style={{ height: ROW_HEIGHT }}>
        <EdgeHandles />
        <Button
          ref={ref}
          variant="ghost"
          onClick={data.onClose}
          onFocus={data.onFocused}
          aria-expanded="true"
          // The visible label and counts, in their order, then the action.
          aria-label={`${[data.label, ...badges].join(", ")}. Close`}
          // Only a bottom border, the divider: a Button's fill stops inside
          // its border, so a border all round left a 1px gap between the
          // header's fill and the card, odd at the rounded corners. Flush,
          // the card's own rounding clips the fill.
          className={cn(
            "size-full justify-start gap-2 rounded-none border-0 border-b border-border px-4 font-normal focus-visible:ring-inset",
            !data.strong && DIMMED
          )}
        >
          <span className="truncate font-mono text-path font-medium">
            {data.label}
          </span>
          {data.counts.map((count) => (
            <Badge key={count} variant="secondary" className="tabular-nums">
              {count}
            </Badge>
          ))}
          {data.matches !== null && (
            <Badge className="ms-auto tabular-nums">
              {matchCount(data.matches)}
            </Badge>
          )}
        </Button>
      </div>
      {/* nowheel, while the panel scrolls: the wheel here scrolls the rows,
          never the map's zoom. A panel too small to scroll (FR-007) leaves
          the wheel to the map. The keyboard isn't missing the wheel's work:
          paging is the overflow rows', and they're buttons (FR-006). */}
      <div onWheel={onWheel} className={data.scrolls ? "nowheel" : undefined}>
        <ItemGroup className="gap-0 has-data-[size=xs]:gap-0">
          {data.scrolls && (
            <OverflowRow
              side="above"
              count={data.above}
              onPage={() => data.onScrollRows(-PANEL_ROW_LIMIT)}
            />
          )}
          {data.rows.map((row) => (
            <PanelRow
              key={row.path}
              row={row}
              onSelect={data.onSelectRow}
              onFocused={data.onFocused}
            />
          ))}
          {data.scrolls && (
            <OverflowRow
              side="below"
              count={data.below}
              onPage={() => data.onScrollRows(PANEL_ROW_LIMIT)}
            />
          )}
        </ItemGroup>
      </div>
    </Card>
  )
})

/**
 * A file in an open panel: selected by Enter, Space or a click, and marked
 * while it's hovered here or in the pane (spec 004, FR-013).
 */
function PanelRow({
  row,
  onSelect,
  onFocused,
}: {
  row: RowView
  onSelect: (path: string) => void
  onFocused: () => void
}) {
  const hover = useHoverHandlers(row.path)
  const marked = useHovered((path) => path === row.path)
  return (
    <div role="listitem" className="relative" style={{ height: ROW_HEIGHT }}>
      <EdgeHandles id={row.path} />
      <Item
        size="xs"
        render={<button type="button" />}
        onClick={() => onSelect(row.path)}
        onPointerEnter={hover.onPointerEnter}
        onPointerLeave={hover.onPointerLeave}
        onFocus={() => {
          hover.onFocus()
          onFocused()
        }}
        onBlur={hover.onBlur}
        aria-current={row.selected || undefined}
        aria-label={`${row.name}, ${countOf(row.fanIn, "dependent", "dependents")}, ${countOf(row.fanOut, "dependency", "dependencies")}`}
        data-marked={marked}
        title={row.path}
        className={cn(
          "size-full rounded-none px-4 py-0 focus-visible:ring-inset aria-[current=true]:ring-2 aria-[current=true]:ring-map-selection aria-[current=true]:ring-inset",
          MARKED,
          !row.strong && DIMMED
        )}
      >
        <ItemMedia>
          <TierSwatch
            tier={row.tier}
            className={cn(!row.strong && "opacity-40")}
          />
        </ItemMedia>
        <ItemTitle className="min-w-0 flex-1 font-mono text-path font-normal">
          <span className="truncate">{row.name}</span>
        </ItemTitle>
        <Fan fanIn={row.fanIn} fanOut={row.fanOut} strong={row.strong} />
      </Item>
    </div>
  )
}

/**
 * A row's fan counts (spec 013, FR-008): the dependents arrow in, the
 * dependencies arrow out, each in its direction's colour — the arrows carry
 * the direction without it, so the meaning never rests on colour alone
 * (C-01). Hidden from the accessible name: the row's label already says
 * them in words, so nothing is read twice.
 */
function Fan({
  fanIn,
  fanOut,
  strong,
}: {
  fanIn: number
  fanOut: number
  strong: boolean
}) {
  const marks = fanMarks(fanIn, fanOut)
  return (
    <span
      aria-hidden
      className={cn(
        "ms-auto flex shrink-0 items-center gap-2 font-mono text-path tabular-nums",
        !strong && "opacity-40"
      )}
    >
      <span className="text-map-edge-into">{marks.into}</span>
      <span className="text-map-edge-out-of">{marks.outOf}</span>
    </span>
  )
}

/**
 * An overflow row (spec 013, FR-002): how many files are scrolled out past
 * the window's edge, as a button that pages the window towards them — the
 * keyboard's way through every row (FR-006). Always present in a scrolling
 * panel, so its size never moves; disabled while nothing is scrolled out
 * past it. Edges to files scrolled out attach here, so no edge vanishes
 * (FR-003).
 */
function OverflowRow({
  side,
  count,
  onPage,
}: {
  side: "above" | "below"
  count: number
  onPage: () => void
}) {
  return (
    <div role="listitem" className="relative" style={{ height: ROW_HEIGHT }}>
      <EdgeHandles id={side} />
      <Button
        variant="ghost"
        onClick={onPage}
        disabled={count === 0}
        aria-label={`${overflowLabel(count, side)}. Page ${side === "above" ? "up" : "down"}`}
        className="size-full rounded-none px-4 font-normal text-muted-foreground focus-visible:ring-inset"
      >
        <span className="tabular-nums">{overflowLabel(count, side)}</span>
      </Button>
    </div>
  )
}
