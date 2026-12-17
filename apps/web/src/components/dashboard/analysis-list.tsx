import { Link } from "@tanstack/react-router"

import { DASHBOARD_LIMIT } from "@workspace/database"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/shadcn-ui/table"
import { cn } from "@workspace/ui/lib/utils"

import { RunBadge } from "@/components/analysis/run-badge"
import type { DashboardAnalysis } from "@/lib/analyses.functions"

/** Column headings set small and muted, as the centre's tables set theirs. */
const HEAD = "h-8 text-xs text-muted-foreground"

/** Secondary columns — the commit and the times — hide below `sm`. */
const SECONDARY = "hidden sm:table-cell"

/**
 * An organization's analyses (spec 007, FR-006) as a table (spec 013,
 * FR-031): each repository leading to its analysis, its latest run's state
 * in words, the commit mapped, and when the run started and finished in
 * the ago-words the server rendered them in (FR-032) — the header held in
 * view while the table scrolls. It shows what it's given; the dashboard's
 * loader asks. At the cap, it says the list is the latest rather than all
 * (FR-034).
 */
export function AnalysisList({
  analyses,
}: {
  analyses: ReadonlyArray<DashboardAnalysis>
}) {
  return (
    // The page scrolls, not a box of its own: the header sticks to the
    // viewport's top, so the one scrollbar is the page's (spec 013,
    // FR-031).
    <div className="rounded-md border">
      <Table aria-label="Analyses">
        <TableHeader className="sticky top-0 z-10 bg-background">
          <TableRow>
            <TableHead scope="col" className={HEAD}>
              Repository
            </TableHead>
            <TableHead scope="col" className={cn(HEAD, "w-24")}>
              State
            </TableHead>
            <TableHead scope="col" className={cn(HEAD, SECONDARY, "w-24")}>
              Commit
            </TableHead>
            <TableHead scope="col" className={cn(HEAD, SECONDARY, "w-32")}>
              Started
            </TableHead>
            <TableHead scope="col" className={cn(HEAD, SECONDARY, "w-32")}>
              Finished
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {analyses.map((analysis) => {
            const run = analysis.latestRun
            return (
              <TableRow key={analysis.id}>
                <TableCell className="font-mono text-path">
                  <Link
                    to="/analyses/$analysisId"
                    params={{ analysisId: analysis.id }}
                    className="underline-offset-4 hover:underline"
                  >
                    {analysis.repository}
                  </Link>
                </TableCell>
                <TableCell>
                  <RunBadge run={run} />
                </TableCell>
                <TableCell
                  className={cn(SECONDARY, "font-mono text-path")}
                  title={run?.commit ?? undefined}
                >
                  {/* The commit as it's read everywhere: its short form,
                      the whole of it on hover. */}
                  {run?.commit?.slice(0, 7) ?? ""}
                </TableCell>
                <TableCell className={cn(SECONDARY, "text-muted-foreground")}>
                  {run?.startedAgo ?? ""}
                </TableCell>
                <TableCell className={cn(SECONDARY, "text-muted-foreground")}>
                  {run?.finishedAgo ?? ""}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      {analyses.length >= DASHBOARD_LIMIT && (
        <p className="border-t px-3 py-2 text-xs text-muted-foreground">
          Latest {DASHBOARD_LIMIT} analyses
        </p>
      )}
    </div>
  )
}
