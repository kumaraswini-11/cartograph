import "@tanstack/react-start/server-only"

import { pathIndex } from "@workspace/ai"
import type { AnalysisFacts } from "@workspace/ai"
import { readAnalysis, readResult } from "@workspace/database"
import type { AnalysisDetail, StorageClient } from "@workspace/database"
import { detection, DETECTION_SCHEMA_VERSION } from "@workspace/frameworks"
import { toMapInput } from "@workspace/graph"
import type { MapInput } from "@workspace/graph"
import { isTooLarge, parseResult, SCHEMA_VERSION } from "@workspace/parser"
import type { ParsedRepository } from "@workspace/parser"

/** An analysis's stored result, read back and turned into the map's input. */
export type MappedResult = {
  commit: string
  parsed: ParsedRepository
  input: MapInput
}

/**
 * What an analysis's stored result reads as (spec 013, FR-028, FR-029):
 * nothing before a run has stored one, a result written under contracts
 * older than the current ones — the versions are compared before the
 * strict parse, which would only fail by design — or the current result
 * itself.
 */
export type ResultState =
  | { state: "none" }
  | { state: "older-version" }
  | ({ state: "current" } & MappedResult)

/**
 * An analysis and its stored result (spec 008, plan D-12), read with the
 * member's token, so another organization's is simply not there (spec 007,
 * C-02): null for no such analysis. A current result is read back through
 * the parser's and detection's own schemas. One source for the page,
 * explanations and chat.
 */
export async function readStoredAnalysis(
  storage: StorageClient,
  analysisId: string
): Promise<{ analysis: AnalysisDetail; result: ResultState } | null> {
  const analysis = await readAnalysis(storage, analysisId)
  if (analysis === null) return null
  const stored = await readResult(storage, analysisId)
  if (stored === null) return { analysis, result: { state: "none" } }
  // The versions the result declares, compared before its contracts are
  // enforced (spec 013, D-07): a strict parse of a versioned-out result
  // fails by design, and a lenient full-schema read would manufacture
  // facts the parser never checked. Null — from before the columns
  // existed — never matches: those results predate what the current
  // contracts read.
  if (
    stored.parserVersion !== SCHEMA_VERSION ||
    stored.detectionVersion !== DETECTION_SCHEMA_VERSION
  ) {
    return { analysis, result: { state: "older-version" } }
  }
  const parsed = parseResult.parse(stored.parsed)
  if (isTooLarge(parsed)) {
    throw new Error(`Analysis ${analysisId} stored a result too large to map`)
  }
  return {
    analysis,
    result: {
      state: "current",
      commit: stored.commit,
      parsed,
      input: toMapInput(
        { repository: analysis.repository, commit: stored.commit },
        parsed,
        detection.parse(stored.detection)
      ),
    },
  }
}

/** A stored result as explaining reads it (`@workspace/ai`'s facts). */
export function analysisFacts(
  repository: string,
  result: MappedResult
): AnalysisFacts {
  return {
    repository,
    input: result.input,
    hashes: new Map(result.parsed.files.map((file) => [file.path, file.hash])),
    paths: pathIndex(result.input.files.map((file) => file.path)),
  }
}
