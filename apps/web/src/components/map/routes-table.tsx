import { Fragment } from "react"
import type { Route } from "@workspace/frameworks"
import { fileName, folderOf } from "@workspace/parser/paths"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/shadcn-ui/table"
import { cn } from "@workspace/ui/lib/utils"

import { pathLabelText } from "@/components/detail/path-label"
import { useFileButton } from "@/components/detail/use-file-button"
import { useMapData } from "@/components/map/map-data"
import { MARKED } from "@/components/map/map-hover"

const frameworkList = new Intl.ListFormat("en", { type: "conjunction" })

/** Column headings set as the map's own small type is: small and muted. */
const HEAD = "h-8 text-xs text-muted-foreground"

/** Where a path may wrap: after each "/". */
const AFTER_SLASH = /(?<=\/)/

/**
 * Text that may wrap at `at`: a break is allowed at each match, never
 * inside a word. A segment wider than its column still breaks anywhere.
 */
function Wrapping({ text, at }: { text: string; at: RegExp }) {
  return text.split(at).map((piece, i) => (
    <Fragment key={i}>
      {i > 0 && <wbr />}
      {piece}
    </Fragment>
  ))
}

/**
 * The centre column's routes view (spec 013, FR-014, FR-017): a table of
 * every route recovered — its method, its full path, and the file and line
 * that declare it — its header held in view while the table scrolls. With
 * none, why: the code has none, or a framework detected can't have its
 * routes recovered exactly. With some, the routes left out are said under
 * the table, so it never reads as complete when it isn't.
 */
export function RoutesTable() {
  const { input } = useMapData()
  const { routes, routesNotRecovered } = input
  const frameworks =
    routesNotRecovered.length === 0
      ? undefined
      : frameworkList.format(routesNotRecovered)
  const note =
    routes.length === 0
      ? frameworks === undefined
        ? "No routes in the code."
        : `${frameworks} routes can't be recovered exactly.`
      : frameworks === undefined
        ? undefined
        : `${frameworks} routes that can't be recovered exactly aren't listed.`

  return (
    // The view scrolls as one: the header is sticky inside it, so the table
    // keeps the page's single scrollbar rather than growing one of its own.
    <div className="min-h-0 flex-1 overflow-auto">
      {routes.length > 0 && (
        <Table aria-label="Routes" className="table-fixed">
          <TableHeader className="sticky top-0 z-10 bg-background">
            <TableRow>
              <TableHead scope="col" className={cn(HEAD, "w-20")}>
                Method
              </TableHead>
              <TableHead scope="col" className={HEAD}>
                Path
              </TableHead>
              <TableHead scope="col" className={cn(HEAD, "w-2/5")}>
                Declared in
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {routes.map((route) => (
              <RouteRow
                key={`${route.method} ${route.path} ${route.file}:${route.line}`}
                route={route}
              />
            ))}
          </TableBody>
        </Table>
      )}
      {note !== undefined && (
        <p className="px-4 py-8 text-sm text-muted-foreground">{note}</p>
      )}
    </div>
  )
}

/**
 * A route's row (spec 013, FR-015, FR-016): choosing it anywhere moves the
 * selection to the file that declares it and the pane follows, while the
 * table stays open (`stay` — the selection channel's one flag, D-13); the
 * hover mark is the pane's and the map's own. Keyboard and screen readers
 * activate the file's button, which the click handler shadows for the
 * mouse: a table row can't itself be a button.
 */
function RouteRow({ route }: { route: Route }) {
  const button = useFileButton(route.file, { stay: true })
  const folder = folderOf(route.file)
  return (
    <TableRow
      data-marked={button["data-marked"]}
      className={cn("cursor-pointer", MARKED)}
      onPointerEnter={button.onPointerEnter}
      onPointerLeave={button.onPointerLeave}
      onFocus={button.onFocus}
      onBlur={button.onBlur}
      onClick={() => {
        // Dragging across a path to copy it isn't choosing the row.
        if (window.getSelection()?.toString() !== "") return
        button.onClick()
      }}
    >
      <TableCell className="font-mono text-xs">{route.method}</TableCell>
      <TableCell className="font-mono text-path [overflow-wrap:anywhere] whitespace-normal">
        <Wrapping text={route.path} at={AFTER_SLASH} />
      </TableCell>
      <TableCell className="font-mono text-path [overflow-wrap:anywhere] whitespace-normal">
        {/* The row's control: the file and line as a button. It carries no
            handler of its own — activation, mouse or keyboard, is a click
            that bubbles to the row — but it is what keyboard focus and a
            screen reader find, a table row being no control. */}
        <button
          type="button"
          title={`${route.file}:${route.line}`}
          aria-label={`${pathLabelText(route.file)}, line ${route.line}`}
          className="cursor-pointer rounded-sm text-start focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {fileName(route.file)}:{route.line}
          {folder !== "" && (
            <span className="text-muted-foreground">
              {" "}
              <Wrapping text={folder} at={AFTER_SLASH} />
            </span>
          )}
        </button>
      </TableCell>
    </TableRow>
  )
}
