import type { Explained, TracingState } from "@workspace/ai"

/**
 * What to explain: a file by its path, or a box by its id, the folder it
 * stands for ("" for the root).
 */
export type ExplainSubject = { kind: "file" | "box"; path: string }

/**
 * Whether a shown explanation still matches the repository (spec 009,
 * FR-014, FR-015, plan D-10).
 */
export type Staleness =
  /** The default branch is still at the analysed commit. */
  | { status: "current" }
  /** The branch moved; the file itself is unchanged, or it's a box. */
  | { status: "moved" }
  /** The file is different at the branch's commit. */
  | { status: "changed" }
  /** The file is gone at the branch's commit (spec 013, FR-027). */
  | { status: "deleted" }
  /** GitHub didn't say; no notice rather than a wrong one. */
  | { status: "unknown" }

/**
 * What explaining gives the tab: the explanation, or why there is none
 * (spec 009). Shared by the server, which makes it, and the browser, which
 * shows it.
 */
export type ExplainResult = { tracing: TracingState } & (
  | {
      status: "explained"
      explanation: Explained
      cached: boolean
      /** Which model wrote it, the server's constant, never a browser copy (spec 013, FR-026). */
      model: string
    }
  /** Two answers in a row named files that aren't there (FR-006). */
  | { status: "ungrounded" }
  /** The model's request limit is reached (plan D-02). */
  | { status: "limited" }
  /** The organization's model calls are spent until then (`012` FR-007). */
  | { status: "paused"; resumesAt: string }
  /** Something else went wrong, in words a member can read. */
  | { status: "failed"; message: string }
)

/**
 * The provenance line at an explanation's foot (spec 013, FR-026): which
 * model wrote it, whether it was written then or read from the cache, and
 * whether the call was traced — and where, or why not. One sentence, in
 * words, composed once here so the tab never assembles its own.
 */
export function provenanceLine({
  model,
  cached,
  tracing,
}: {
  model: string
  cached: boolean
  tracing: TracingState
}): string {
  const written = cached
    ? `Written by ${model}, read from the cache`
    : `Written by ${model}, new`
  const traced = tracing.on
    ? `traced in the ${tracing.project} project`
    : `not traced — ${tracing.reason}`
  return `${written}, ${traced}.`
}
