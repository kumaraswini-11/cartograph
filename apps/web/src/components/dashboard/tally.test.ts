import { describe, expect, it } from "vitest"

import type { RunState } from "@workspace/database"

import type { DashboardAnalysis } from "@/lib/analyses.functions"

import { tallyMatters, tallyOf } from "./tally"

const analysis = (run: DashboardAnalysis["latestRun"]): DashboardAnalysis => ({
  id: "a",
  repository: "o/r",
  latestRun: run,
})

const run = (state: RunState, stale = false) => ({
  state,
  stale,
  commit: null,
  startedAgo: null,
  finishedAgo: null,
})

describe("the dashboard's tally (spec 013, FR-033)", () => {
  it("counts each state once, stale before running", () => {
    const tally = tallyOf([
      analysis(run("parsing")),
      analysis(run("fetching")),
      analysis(run("storing", true)),
      analysis(run("done")),
      analysis(run("done", true)),
      analysis(run("failed")),
      analysis(null),
    ])
    // A stale run counts stale, never running or done as well.
    expect(tally).toEqual({ running: 2, stale: 2, done: 1, failed: 1 })
  })

  it("counts an analysis that hasn't run nowhere: it isn't work in any state", () => {
    expect(tallyOf([analysis(null)])).toEqual({
      running: 0,
      stale: 0,
      done: 0,
      failed: 0,
    })
  })

  it("matters only while something is unfinished or stale (FR-033)", () => {
    expect(tallyMatters({ running: 1, stale: 0, done: 5, failed: 0 })).toBe(
      true
    )
    expect(tallyMatters({ running: 0, stale: 1, done: 5, failed: 0 })).toBe(
      true
    )
    expect(tallyMatters({ running: 0, stale: 0, done: 5, failed: 2 })).toBe(
      false
    )
  })
})
