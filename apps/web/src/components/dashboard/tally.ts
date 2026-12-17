import { STAGES } from "@workspace/database"

import type { DashboardAnalysis } from "@/lib/analyses.functions"

/** The states the tally counts, in the order they read (spec 013, FR-033). */
export type Tally = {
  running: number
  stale: number
  done: number
  failed: number
}

/**
 * The dashboard's analyses tallied by their latest runs' states (spec 013,
 * FR-033): a stale run is stale before anything, an unfinished one counts
 * as running, and an analysis that hasn't run isn't work in any state, so
 * it counts nowhere.
 */
export function tallyOf(analyses: ReadonlyArray<DashboardAnalysis>): Tally {
  const tally = { running: 0, stale: 0, done: 0, failed: 0 }
  for (const analysis of analyses) {
    const run = analysis.latestRun
    if (run === null) continue
    if (run.stale) tally.stale += 1
    else if (run.state === "done") tally.done += 1
    else if (run.state === "failed") tally.failed += 1
    else if ((STAGES as ReadonlyArray<string>).includes(run.state))
      tally.running += 1
  }
  return tally
}

/** True while the tally is worth reading: anything unfinished or stale. */
export function tallyMatters(tally: Tally): boolean {
  return tally.running > 0 || tally.stale > 0
}
