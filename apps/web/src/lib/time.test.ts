import { describe, expect, it } from "vitest"

import { ago } from "./time"

const now = new Date("2026-12-17T12:00:00.000Z")
const back = (ms: number) => new Date(now.getTime() - ms).toISOString()

describe("ago (spec 013, FR-032)", () => {
  it("reads just now inside the first minute", () => {
    expect(ago(back(0), now)).toBe("just now")
    expect(ago(back(59_000), now)).toBe("just now")
  })

  it("reads minutes, pluralized honestly, through the hour", () => {
    expect(ago(back(60_000), now)).toBe("1 minute ago")
    expect(ago(back(59 * 60_000), now)).toBe("59 minutes ago")
  })

  it("reads hours through the day", () => {
    expect(ago(back(60 * 60_000), now)).toBe("1 hour ago")
    expect(ago(back(23 * 60 * 60_000), now)).toBe("23 hours ago")
  })

  it("reads days beyond that, never weeks or months", () => {
    expect(ago(back(24 * 60 * 60_000), now)).toBe("1 day ago")
    expect(ago(back(400 * 24 * 60 * 60_000), now)).toBe("400 days ago")
  })

  it("floors partial units: ninety minutes is one hour, not two", () => {
    expect(ago(back(90 * 60_000), now)).toBe("1 hour ago")
  })
})
