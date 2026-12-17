// Test helpers: map files and edges with only what a test cares about.
import { UNIDENTIFIED } from "@workspace/frameworks/taxonomy"
import { folderOf } from "@workspace/parser/paths"

import type { MapEdge, MapFile } from "./input.ts"

/** A file at `path`, in the folder that holds it, with `role`. */
export const file = (path: string, role = UNIDENTIFIED): MapFile => ({
  path,
  folder: folderOf(path),
  lines: 1,
  fanIn: 0,
  fanOut: 0,
  role,
  reachedBy: null,
  exports: [],
})

/** An edge from one file to another, static, not type-only. */
export const edge = (
  from: string,
  to: string,
  rest?: Partial<Pick<MapEdge, "kinds" | "typeOnly">>
): MapEdge => ({
  from,
  to,
  kinds: ["static"],
  typeOnly: false,
  ...rest,
})
