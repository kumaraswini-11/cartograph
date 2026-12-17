import { createServerFn } from "@tanstack/react-start"

import { themeChoice } from "./theme.server"

/**
 * The palette choice for the root's document: the server reads the cookie
 * and the root writes it onto `<html>` in the first byte, so the right
 * palette renders with no script and no flash of the other (spec 013,
 * FR-035).
 */
export const getThemeChoice = createServerFn({ method: "GET" }).handler(() =>
  themeChoice()
)
