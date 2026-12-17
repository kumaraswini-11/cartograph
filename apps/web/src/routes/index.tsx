import { Link, createFileRoute } from "@tanstack/react-router"

import { buttonVariants } from "@workspace/ui/components/shadcn-ui/button"

import { ThemeToggle } from "@/components/theme/theme-toggle"
import { SITE, seo, websiteJsonLd } from "@/lib/site"

/**
 * The home page: what Cartograph is, and the way in. Every map is an
 * analysis an organization stored (spec 008, C-07), so the way in is the
 * dashboard: signed out, it leads through sign-in and back. The page itself
 * loads no identity script.
 */
export const Route = createFileRoute("/")({
  head: () => ({
    ...seo({ title: SITE.title, description: SITE.description, path: "/" }),
    // The site's name for Google, on the home page only.
    scripts: [websiteJsonLd()],
  }),
  component: Home,
})

function Home() {
  return (
    <main className="flex min-h-svh flex-col gap-6 p-6">
      <div className="flex max-w-md min-w-0 flex-col gap-4 text-sm leading-loose">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-medium">Cartograph</h1>
          <ThemeToggle />
        </div>
        <p>
          A dependency map of any public TypeScript or JavaScript repository,
          drawn from the code itself.
        </p>
        <p>
          An analysis carries the map, the blast radius of every file, and
          answers grounded in the parsed facts. Nothing on the map is guessed.
        </p>
        <Link
          to="/dashboard"
          className={buttonVariants({ className: "self-start" })}
        >
          Map a repository
        </Link>
      </div>
      {/* The picture (spec 013, FR-038): the map the product itself draws of
          vercel/commerce, captured by scripts/map-home.ts — never a mockup.
          Width and height reserve its ratio, so nothing shifts as it loads. */}
      <img
        src="/map-home.webp"
        alt="Cartograph's map of the vercel/commerce repository: folders as boxes joined by the imports parsed between them, the roles rail and the run's summary beside"
        width={1152}
        height={720}
        fetchPriority="high"
        className="h-auto w-full max-w-3xl rounded-md border"
      />
    </main>
  )
}
