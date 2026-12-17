import { countOf } from "@workspace/graph"

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/**
 * How long before `now` a time was, in words (spec 013, FR-032): minutes,
 * hours or days, "just now" inside the first minute. Pure — the server
 * computes it at render, so the browser renders text it was sent and the
 * times stay of-the-render, matching how progress already reads.
 */
export function ago(iso: string, now: Date): string {
  const elapsed = now.getTime() - new Date(iso).getTime()
  if (elapsed < MINUTE) return "just now"
  if (elapsed < HOUR)
    return `${countOf(Math.floor(elapsed / MINUTE), "minute", "minutes")} ago`
  if (elapsed < DAY)
    return `${countOf(Math.floor(elapsed / HOUR), "hour", "hours")} ago`
  return `${countOf(Math.floor(elapsed / DAY), "day", "days")} ago`
}
