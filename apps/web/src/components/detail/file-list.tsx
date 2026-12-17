import {
  createContext,
  use,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { useVirtualizer } from "@tanstack/react-virtual"
import { ChevronDownIcon } from "lucide-react"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/ui/components/shadcn-ui/collapsible"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@workspace/ui/components/shadcn-ui/sidebar"
import { cn } from "@workspace/ui/lib/utils"

import { PathLabel, pathLabelText } from "@/components/detail/path-label"
import { ShowAllButton, useShowAll } from "@/components/detail/show-all"
import { useFileButton } from "@/components/detail/use-file-button"
import { MARKED } from "@/components/map/map-hover"

/** A list longer than this renders only the rows in view (plan D-06). */
const LIST_VIRTUAL_FROM = 100

/** One row: a SidebarMenuButton is h-8, and a SidebarMenu has no gap. */
const ROW_PX = 32

/**
 * The detail pane's scroll container. Every virtualized list scrolls with
 * it, so the pane never scrolls inside a scroll (plan D-06).
 */
export const PaneScrollContext =
  createContext<React.RefObject<HTMLDivElement | null> | null>(null)

/**
 * A file in a list, with an optional count at the row's end, a short mark
 * after its path (such as "entry point"), or the kinds its edge runs by —
 * a muted tail, quieter than a mark (spec 013, FR-023).
 */
export type FileRow = {
  path: string
  count?: number
  mark?: string
  kinds?: string
}

/**
 * The detail pane's one list of files (spec 004, plan D-05), used by the
 * summary, a file's neighbours and each level of a walk: a heading with the
 * full count (FR-004), a row per file that selects it on the map (FR-011),
 * and, with `limit`, the first rows and "Show all N" for the rest. With
 * `defaultOpen`, the heading opens and closes the list (FR-016): shadcn's
 * collapsible sidebar group, its trigger inside the heading.
 */
export function FileList({
  heading,
  rows,
  limit,
  empty,
  headingLevel = "h3",
  defaultOpen,
}: {
  heading: string
  rows: ReadonlyArray<FileRow>
  limit?: number
  /** What the list says when it has no rows. */
  empty: string
  headingLevel?: "h3" | "h4"
  /** Set to make the list open and close by its heading. */
  defaultOpen?: boolean
}) {
  const headingId = useId()
  const { shown, toggle } = useShowAll(rows, limit)
  const Heading = headingLevel
  const label = (
    <>
      {heading} <span className="ms-auto tabular-nums">{rows.length}</span>
    </>
  )

  const content = (
    <SidebarGroupContent>
      {rows.length === 0 ? (
        <p className="px-2 text-sm text-muted-foreground">{empty}</p>
      ) : shown.length > LIST_VIRTUAL_FROM ? (
        <VirtualRows rows={shown} labelledBy={headingId} />
      ) : (
        <SidebarMenu aria-labelledby={headingId}>
          {shown.map((row) => (
            <Row key={row.path} row={row} />
          ))}
        </SidebarMenu>
      )}
      {toggle && <ShowAllButton {...toggle} count={rows.length} />}
    </SidebarGroupContent>
  )

  if (defaultOpen === undefined) {
    return (
      <SidebarGroup>
        <SidebarGroupLabel
          id={headingId}
          render={<Heading />}
          className="gap-2"
        >
          {label}
        </SidebarGroupLabel>
        {content}
      </SidebarGroup>
    )
  }
  return (
    <Collapsible defaultOpen={defaultOpen} className="group/collapsible">
      <SidebarGroup>
        <Heading>
          <SidebarGroupLabel
            id={headingId}
            render={<CollapsibleTrigger />}
            className="w-full gap-2 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            {label}
            <ChevronDownIcon className="transition-transform group-data-open/collapsible:rotate-180 motion-reduce:transition-none" />
          </SidebarGroupLabel>
        </Heading>
        <CollapsibleContent>{content}</CollapsibleContent>
      </SidebarGroup>
    </Collapsible>
  )
}

/** A file's row: its path label, and its count over the row's end. */
function Row({
  row,
  ...props
}: { row: FileRow } & React.ComponentProps<typeof SidebarMenuItem>) {
  const button = useFileButton(row.path)
  return (
    <SidebarMenuItem {...props}>
      <SidebarMenuButton
        title={row.path}
        aria-label={pathLabelText(row.path, row.mark, row.kinds)}
        {...button}
        // The count sits over the button's end: room is kept for it.
        className={cn(
          "@container font-mono text-path",
          MARKED,
          row.count !== undefined && "pe-10"
        )}
      >
        <PathLabel path={row.path} mark={row.mark} kinds={row.kinds} />
      </SidebarMenuButton>
      {row.count !== undefined && (
        <SidebarMenuBadge className="tabular-nums">
          {row.count}
        </SidebarMenuBadge>
      )}
    </SidebarMenuItem>
  )
}

/**
 * A long list, rendering only the rows in view (plan D-06). Its rows say
 * their place in the whole list, so a screen reader still hears its length.
 */
function VirtualRows({
  rows,
  labelledBy,
}: {
  rows: ReadonlyArray<FileRow>
  labelledBy: string
}) {
  const scroller = use(PaneScrollContext)
  const list = useRef<HTMLUListElement>(null)
  // Where the list starts inside the pane's scroll container; anything above
  // it may change height, so it's read after every render.
  const [offset, setOffset] = useState(0)
  useLayoutEffect(() => {
    const top = list.current?.getBoundingClientRect().top
    const container = scroller?.current
    if (top === undefined || !container) return
    setOffset(top - container.getBoundingClientRect().top + container.scrollTop)
  })
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller?.current ?? null,
    estimateSize: () => ROW_PX,
    overscan: 10,
    scrollMargin: offset,
  })

  return (
    <SidebarMenu
      ref={list}
      aria-labelledby={labelledBy}
      className="relative"
      style={{ height: virtualizer.getTotalSize() }}
    >
      {virtualizer.getVirtualItems().map((item) => {
        const row = rows[item.index]
        if (row === undefined) return null
        return (
          <Row
            key={row.path}
            row={row}
            aria-setsize={rows.length}
            aria-posinset={item.index + 1}
            className="absolute inset-x-0 top-0"
            style={{ transform: `translateY(${item.start - offset}px)` }}
          />
        )
      })}
    </SidebarMenu>
  )
}
