import type { Tier } from "@workspace/frameworks/taxonomy"
import { EXPORTS_SHOWN, kindKey } from "@workspace/graph"
import type { Direction, MapFile } from "@workspace/graph"
import {
  SidebarGroup,
  SidebarGroupContent,
} from "@workspace/ui/components/shadcn-ui/sidebar"

import { FactList } from "@/components/detail/fact-list"
import type { Fact } from "@/components/detail/fact-list"
import { FileList } from "@/components/detail/file-list"
import { Reach } from "@/components/detail/reach"
import { useMapData } from "@/components/map/map-data"
import { TierSwatch } from "@/components/map/tier"

/**
 * What a file exports, capped on display alone (spec 013, FR-024): the
 * first names in monospace, wrapped, then the count of the rest — never a
 * wall of names.
 */
function exportsValue(exports: ReadonlyArray<string>): React.ReactNode {
  if (exports.length === 0) return "Nothing named"
  const shown = exports.slice(0, EXPORTS_SHOWN)
  const rest = exports.length - shown.length
  return (
    <span className="block max-w-52 font-mono text-xs break-words">
      {shown.join(", ")}
      {rest > 0 && (
        <span className="whitespace-nowrap text-muted-foreground">
          {" "}
          and {rest} more
        </span>
      )}
    </span>
  )
}

/**
 * A file's facts, as the pane and a chat lookup show them (spec 004,
 * FR-007; spec 010): its role, whether it's an entry point, its lines, and
 * its counts in the glossary's words — and the names it exports (spec 013,
 * FR-024).
 */
export function fileFacts(
  file: MapFile,
  tierOf: (role: string) => Tier
): Array<Fact> {
  return [
    {
      term: "Role",
      value: file.role,
      media: <TierSwatch tier={tierOf(file.role)} />,
    },
    { term: "Reached by", value: file.reachedBy ?? "imports only" },
    { term: "Lines", value: file.lines },
    { term: "Dependencies", value: file.fanOut },
    { term: "Dependents", value: file.fanIn },
    { term: "Exports", value: exportsValue(file.exports) },
  ]
}

/** A file's two neighbour lists: their headings, and what each says empty. */
export const NEIGHBOUR_LISTS = {
  dependencies: {
    heading: "Dependencies",
    empty: "It imports no file in this repository.",
  },
  dependents: { heading: "Dependents", empty: "No file imports it." },
} as const

/**
 * A selected file's structure (spec 004, FR-007): its role, lines and
 * counts, then the full list of its dependencies and of its dependents. Each
 * count is its list's length (C-02): both come from the same edges (AC-03).
 */
export function FileDetail({
  path,
  reach,
  onReach,
}: {
  path: string
  /** Blast radius or dependency chain, as the pane keeps it (FR-014, FR-015). */
  reach: Direction | null
  onReach: (direction: Direction | null) => void
}) {
  const { input, index, kinds, tierOf } = useMapData()
  const file = input.files.find((f) => f.path === path)
  if (!file) return null
  // Each row's marks are how its edge runs (spec 013, FR-023), read from
  // the same edges the counts come from (C-03).
  const markOf = (from: string, to: string) => {
    const marks = kinds.get(kindKey(from, to))
    return marks === undefined ? undefined : marks.join(" · ")
  }
  const dependencies = (index.dependencies.get(path) ?? []).map((p) => ({
    path: p,
    kinds: markOf(path, p),
  }))
  const dependents = (index.dependents.get(path) ?? []).map((p) => ({
    path: p,
    kinds: markOf(p, path),
  }))

  return (
    <>
      <SidebarGroup>
        <SidebarGroupContent className="px-2">
          <FactList facts={fileFacts(file, tierOf)} />
        </SidebarGroupContent>
      </SidebarGroup>
      <FileList {...NEIGHBOUR_LISTS.dependencies} rows={dependencies} />
      <FileList {...NEIGHBOUR_LISTS.dependents} rows={dependents} />
      <Reach path={path} direction={reach} onDirection={onReach} />
    </>
  )
}
