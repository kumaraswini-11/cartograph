// The capture harness's stand-in for the app's server-function modules
// (`@/lib/*.functions`, aliased in vite.config.ts): components evaluate the
// functions' chain shapes as the bundle loads, but a static picture clicks
// nothing, so no server is ever asked — and no server module (the database,
// Clerk, the ai) enters the build at all. Every export is the same inert
// chain; the names mirror the real modules one to one.
import { serverFn } from "./react-start-stub.ts"

export const getAnalyses = serverFn
export const submitRepository = serverFn
export const rerunAnalysis = serverFn
export const getLatestRun = serverFn
export const getAnalysis = serverFn
export const explain = serverFn
export const staleness = serverFn
export const inviteMember = serverFn
