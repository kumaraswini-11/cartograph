import { MockLanguageModelV4 } from "ai/test"
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest"

import {
  modelCallTimesSince,
  readAnalysis,
  readExplanation,
  readResult,
} from "@workspace/database"
import {
  detectFrameworks,
  DETECTION_SCHEMA_VERSION,
} from "@workspace/frameworks"
import { isTooLarge, parseRepository, SCHEMA_VERSION } from "@workspace/parser"
import { makeRepository } from "@workspace/parser/testing"

import type * as Ai from "@workspace/ai"

import { MAX_CHAT_BODY, handleChat } from "./chat.server"
import { MODEL_CALL_LIMIT } from "./limits"
import { readSession } from "./session.server"

vi.mock("@tanstack/react-start/server-only", () => ({}))
vi.mock("./session.server", () => ({ readSession: vi.fn() }))
vi.mock("./background.server", () => ({ runAfterResponse: vi.fn() }))
vi.mock("./telemetry.server", () => ({ track: vi.fn(), reportError: vi.fn() }))
vi.mock("./storage.server", () => ({
  requestStorage: () => Promise.resolve({}),
}))
vi.mock("./env.server", () => ({
  getServerEnv: () => ({ GEMINI_API_KEY: "key" }),
}))
const record = vi.fn((_: unknown) => Promise.resolve())
vi.mock("@workspace/database", () => ({
  readAnalysis: vi.fn(),
  readResult: vi.fn(),
  readExplanation: vi.fn(),
  modelCallTimesSince: vi.fn(),
  modelCallWriter: () => ({ record }),
}))
const usage = {
  inputTokens: {
    total: 1,
    noCache: 1,
    cacheRead: undefined,
    cacheWrite: undefined,
  },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
}
const model = new MockLanguageModelV4({
  doGenerate: [
    {
      content: [
        {
          type: "tool-call",
          toolCallId: "call-1",
          toolName: "explanation",
          input: JSON.stringify({ path: "lib/app.js" }),
        },
      ],
      finishReason: { unified: "tool-calls", raw: undefined },
      usage,
      warnings: [],
    },
    {
      content: [{ type: "text", text: "`lib/app.js` makes the app." }],
      finishReason: { unified: "stop", raw: undefined },
      usage,
      warnings: [],
    },
  ],
})
vi.mock("@workspace/ai", async (actual) => ({
  ...(await actual<typeof Ai>()),
  languageModel: () => model,
}))

// A real repository, parsed and detected, stored as a run stores it.
const repository = makeRepository({
  "package.json": '{ "name": "demo" }',
  "index.js": "require('./lib/app.js')\n",
  "lib/app.js": "module.exports = function app() {}\n",
})
const parsed = parseRepository(repository.directory)
if (isTooLarge(parsed)) throw new Error("tiny repository is too large")
afterAll(() => repository.remove())

const ANALYSIS = "0d7e8a3e-5f63-4a39-9b4e-2f3c1d1e9a10"
const ask = (body: string, analysisId = ANALYSIS) =>
  handleChat(
    new Request(`https://cartograph.test/api/analyses/${analysisId}/chat`, {
      method: "POST",
      body,
    }),
    analysisId
  )
const conversation = JSON.stringify({
  messages: [
    {
      id: "q1",
      role: "user",
      parts: [{ type: "text", text: "What is lib/app.js?" }],
    },
  ],
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(modelCallTimesSince).mockResolvedValue([])
  vi.mocked(readSession).mockResolvedValue({
    signedIn: true,
    userId: "user_1",
    organization: { id: "org_session", name: "Acme", admin: false },
  })
  vi.mocked(readAnalysis).mockResolvedValue({
    id: ANALYSIS,
    repository: "owner/demo",
    latestRun: null,
  })
  vi.mocked(readResult).mockResolvedValue({
    commit: "c".repeat(40),
    parsed,
    detection: detectFrameworks(repository.directory, parsed),
    parserVersion: SCHEMA_VERSION,
    detectionVersion: DETECTION_SCHEMA_VERSION,
    storedAt: "t",
  })
  vi.mocked(readExplanation).mockResolvedValue({
    body: "Exports the app.",
  } as Awaited<ReturnType<typeof readExplanation>>)
})

describe("the chat route (spec 010, plan D-02, D-03)", () => {
  it("answers as a stream, from lookups in the stored analysis", async () => {
    const response = await ask(conversation)
    expect(response.status).toBe(200)
    const text = await response.text()
    // The lookup, then the answer, then how it ended.
    expect(text.indexOf("tool-output-available")).toBeLessThan(
      text.indexOf("`lib/app.js` makes the app.")
    )
    expect(text).toContain("Exports the app.")
    expect(text).toContain('"kind":"answered"')
    // One question, one call against the organization's limit.
    expect(record).toHaveBeenCalledExactlyOnceWith({
      organizationId: "org_session",
      kind: "chat",
    })
  })

  it("refuses someone signed out", async () => {
    vi.mocked(readSession).mockResolvedValue({ signedIn: false })
    expect((await ask(conversation)).status).toBe(401)
  })

  // C-02 of 007: another organization's analysis is simply not there.
  it("finds no analysis the member's token can't read", async () => {
    vi.mocked(readAnalysis).mockResolvedValue(null)
    expect((await ask(conversation)).status).toBe(404)
    expect((await ask(conversation, "not-a-uuid")).status).toBe(404)
  })

  it("refuses what isn't a conversation, or is too long", async () => {
    expect((await ask("{")).status).toBe(400)
    expect((await ask(JSON.stringify({ messages: [] }))).status).toBe(400)
    expect((await ask("x".repeat(MAX_CHAT_BODY + 1))).status).toBe(413)
  })
})

describe("the model call limit (spec 012, FR-007)", () => {
  it("counts nothing for a question with no analysis to answer from", async () => {
    vi.mocked(readAnalysis).mockResolvedValue(null)
    await ask(conversation)
    expect(record).not.toHaveBeenCalled()
  })

  it("at the limit, ends the reply with when answers resume, asking nothing", async () => {
    vi.mocked(modelCallTimesSince).mockResolvedValue(
      Array<string>(MODEL_CALL_LIMIT).fill("2026-10-18T09:30:00.000Z")
    )
    const calls = model.doGenerateCalls.length
    const response = await ask(conversation)
    expect(response.status).toBe(200)
    expect(await response.text()).toContain(
      '"data":{"kind":"paused","resumesAt":"2026-10-19T09:30:00.000Z"}'
    )
    expect(model.doGenerateCalls.length).toBe(calls)
    expect(record).not.toHaveBeenCalled()
  })
})
