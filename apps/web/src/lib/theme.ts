/**
 * The palette choice, as the cookie carries it (spec 013, FR-035): light or
 * dark explicitly, or nothing — the cookie absent — while the system's is
 * the choice. There's no "system" value: not choosing is the absence of a
 * choice, so the cookie itself is the whole of it.
 */
export type ThemeChoice = "light" | "dark"

/** The cookie's name, one source for the server's read and the toggle's write. */
export const THEME_COOKIE = "theme"

/** A year, in seconds: how long a choice is kept. */
const THEME_MAX_AGE = 60 * 60 * 24 * 365

/**
 * The palette on screen right now: the explicit choice when one is written
 * on the root, the system's preference when it isn't.
 */
export function effectiveTheme(): ThemeChoice {
  const written = document.documentElement.dataset.theme
  if (written === "light" || written === "dark") return written
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light"
}

/**
 * Writes the choice: the attribute on the root now, so nothing repaints
 * late, and the cookie, so the server writes the attribute into the first
 * byte of every page after (spec 013, FR-035). Client-side, so the cookie
 * is same-site by construction; Secure where the page is secure, since
 * localhost plain HTTP would drop it otherwise.
 */
export function writeTheme(choice: ThemeChoice): void {
  document.documentElement.dataset.theme = choice
  const secure = window.location.protocol === "https:" ? "; Secure" : ""
  document.cookie = `${THEME_COOKIE}=${choice}; Path=/; Max-Age=${THEME_MAX_AGE}; SameSite=Lax${secure}`
}
