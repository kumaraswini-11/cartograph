import { MoonIcon, SunIcon } from "lucide-react"
import { Button } from "@workspace/ui/components/shadcn-ui/button"

import { effectiveTheme, writeTheme } from "@/lib/theme"

/**
 * One click flips between light and dark. Which icon shows is decided by
 * the palette in effect in CSS, not by React state, so the server render
 * and the first client render always match — and the flip writes the
 * cookie the server reads, so the choice reaches the first byte of every
 * page after (spec 013, FR-035).
 */
export function ThemeToggle() {
  // The flip is of the palette on screen, which also resolves the system
  // case: it becomes the explicit opposite, since a click is a choice.
  const toggleTheme = () => {
    writeTheme(effectiveTheme() === "dark" ? "light" : "dark")
  }

  return (
    <Button
      variant="outline"
      size="icon"
      onClick={toggleTheme}
      aria-label="Toggle theme"
    >
      <SunIcon className="dark:hidden" />
      <MoonIcon className="hidden dark:block" />
    </Button>
  )
}
