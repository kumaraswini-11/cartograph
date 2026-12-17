import "@tanstack/react-start/server-only"

import { getCookie } from "@tanstack/react-start/server"

import { THEME_COOKIE } from "./theme"
import type { ThemeChoice } from "./theme"

/**
 * The palette choice the request carries, or null while there isn't one —
 * read inside the request, never at module scope, so no two requests ever
 * share it (spec 013, FR-035).
 */
export function themeChoice(): ThemeChoice | null {
  const cookie = getCookie(THEME_COOKIE)
  return cookie === "light" || cookie === "dark" ? cookie : null
}
