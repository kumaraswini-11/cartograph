import { afterAll, beforeEach, describe, expect, it, vi } from "vitest"

import { readAnalysis, readResult } from "@workspace/database"
import type { StorageClient } from "@workspace/database"
import {
  detectFrameworks,
  DETECTION_SCHEMA_VERSION,
} from "@workspace/frameworks"
import { isTooLarge, parseRepository, SCHEMA_VERSION } from "@workspace/parser"
import { makeRepository } from "@workspace/parser/testing"

import { readStoredAnalysis } from "./stored-analysis.server"

vi.mock("@tanstack/react-start/server-only", () => ({}))
vi.mock("@workspace/database", () => ({
  readAnalysis: vi.fn(),
  readResult: vi.fn(),
}))

// A real small repository, parsed and detected, so a current result passes
// the strict parse for the right reason alone.
const repository = makeRepository({
  "package.json": '{ "name": "demo" }',
  "index.js": "import './lib/app.js'\n",
  "lib/app.js": "export const app = 1\n",
})
const parsed = parseRepository(repository.directory)
if (isTooLarge(parsed)) throw new Error("tiny repository is too large")
afterAll(() => repository.remove())
const detected = detectFrameworks(repository.directory, parsed)

// The storage is only passed through to the mocked reads.
const storage = {} as unknown as StorageClient

const versions = {
  parserVersion: SCHEMA_VERSION,
  detectionVersion: DETECTION_SCHEMA_VERSION,
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(readAnalysis).mockResolvedValue({
    id: "a1",
    repository: "owner/demo",
    latestRun: null,
  })
})

describe("reading a stored analysis (spec 013, FR-028..FR-030)", () => {
  it("reads nothing before a run has stored a result", async () => {
    vi.mocked(readResult).mockResolvedValue(null)
    const read = await readStoredAnalysis(storage, "a1")
    expect(read?.result.state).toBe("none")
  })

  it("reads a current result through the contracts, with the map's input", async () => {
    vi.mocked(readResult).mockResolvedValue({
      commit: "c".repeat(40),
      parsed,
      detection: detected,
      ...versions,
      storedAt: "t",
    })
    const read = await readStoredAnalysis(storage, "a1")
    expect(read?.result.state).toBe("current")
    if (read?.result.state !== "current") throw new Error("unreachable")
    expect(read.result.input.files.map((file) => file.path)).toContain(
      "lib/app.js"
    )
  })

  it("reads an older parser version as older, without enforcing the contract", async () => {
    // Garbage under an old version: the strict parse would throw, and must
    // never run — the version is compared before the contract is enforced.
    vi.mocked(readResult).mockResolvedValue({
      commit: "c".repeat(40),
      parsed: { not: "a parse result" },
      detection: { not: "a detection" },
      parserVersion: SCHEMA_VERSION - 1,
      detectionVersion: DETECTION_SCHEMA_VERSION,
      storedAt: "t",
    })
    const read = await readStoredAnalysis(storage, "a1")
    expect(read?.result.state).toBe("older-version")
  })

  it("reads an older detection version as older", async () => {
    vi.mocked(readResult).mockResolvedValue({
      commit: "c".repeat(40),
      parsed,
      detection: detected,
      parserVersion: SCHEMA_VERSION,
      detectionVersion: DETECTION_SCHEMA_VERSION - 1,
      storedAt: "t",
    })
    const read = await readStoredAnalysis(storage, "a1")
    expect(read?.result.state).toBe("older-version")
  })

  it("reads null versions — stored before they were recorded — as older", async () => {
    vi.mocked(readResult).mockResolvedValue({
      commit: "c".repeat(40),
      parsed,
      detection: detected,
      parserVersion: null,
      detectionVersion: null,
      storedAt: "t",
    })
    const read = await readStoredAnalysis(storage, "a1")
    expect(read?.result.state).toBe("older-version")
  })

  it("is simply not there for another organization's analysis", async () => {
    vi.mocked(readAnalysis).mockResolvedValue(null)
    const read = await readStoredAnalysis(storage, "a1")
    expect(read).toBeNull()
  })
})
