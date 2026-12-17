import { isObject, readJsonc } from "@workspace/parser/json"
import { SOURCE_EXTENSION_PATTERN } from "@workspace/parser/paths"

/** A package manifest as read: a plain JSON object. */
export type Manifest = { readonly [key: string]: unknown }

/**
 * The manifest at `path`, or undefined when it's missing or not an object.
 * Read as the parser reads it (`@workspace/parser/json`), so both packages
 * agree on every manifest.
 */
export function readManifest(path: string): Manifest | undefined {
  const value = readJsonc(path)
  return isObject(value) ? value : undefined
}

/** The packages a manifest declares, in any of its four lists (plan D-04). */
export function declaredPackages(manifest: Manifest | undefined): Set<string> {
  const declared = new Set<string>()
  for (const field of [
    "dependencies",
    "devDependencies",
    "peerDependencies",
    "optionalDependencies",
  ]) {
    const list = manifest?.[field]
    if (isObject(list)) for (const name of Object.keys(list)) declared.add(name)
  }
  return declared
}

/** Every string an `exports` or `bin` value holds, at any depth. */
function strings(value: unknown): Array<string> {
  if (typeof value === "string") return [value]
  if (Array.isArray(value)) return value.flatMap(strings)
  if (isObject(value)) return Object.values(value).flatMap(strings)
  return []
}

/** A source file path inside a script command: `node scripts/seed.js`. */
const SCRIPT_FILE = new RegExp(
  `^(\\./)?[\\w@.-][\\w@./-]*${SOURCE_EXTENSION_PATTERN}$`
)

/**
 * The entry files a manifest names (spec 002, FR-007), relative to its
 * package: its main, module, browser and types files and every `exports`
 * and `bin` target. These the package itself offers (spec 013, FR-025:
 * reached by the package manifest).
 */
export function manifestEntries(manifest: Manifest | undefined): Array<string> {
  if (!manifest) return []
  return [
    ...["main", "module", "browser", "types", "typings"].flatMap((field) =>
      typeof manifest[field] === "string" ? [manifest[field]] : []
    ),
    ...strings(manifest.exports),
    ...strings(manifest.bin),
  ]
}

/**
 * The source files a manifest's scripts point at (spec 002, FR-007),
 * relative to its package: `node scripts/seed.ts` names `scripts/seed.ts`.
 */
export function scriptFiles(manifest: Manifest | undefined): Array<string> {
  const scripts = manifest?.scripts
  if (!isObject(scripts)) return []
  const named: Array<string> = []
  for (const command of Object.values(scripts)) {
    if (typeof command !== "string") continue
    for (const token of command.split(/[\s"'=]+|&&|\|\|?|;/)) {
      if (SCRIPT_FILE.test(token)) named.push(token)
    }
  }
  return named
}
