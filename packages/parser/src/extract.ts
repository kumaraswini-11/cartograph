import { Visitor } from "oxc-parser"

import type { ImportKind } from "./result.ts"
import { lineFinder, literalValue, parseSource } from "./syntax.ts"
import type { AstNode, Literalish } from "./syntax.ts"

/** One import as written in a file, before it's resolved. */
export type ExtractedImport = {
  line: number
  /** The module as written; "" when the argument isn't a literal. */
  specifier: string
  kind: ImportKind
  /** Exists only at compile time (spec 001, FR-010). */
  typeOnly: boolean
  /** False for `import(name)` or `require(name)` (FR-014). */
  literal: boolean
}

export type Extraction =
  | {
      imports: Array<ExtractedImport>
      /** The names the file exports, sorted, deduplicated (spec 013, FR-024). */
      exports: Array<string>
    }
  | { error: string }

type WithKind = { importKind?: string; exportKind?: string }

type Patternish = AstNode & {
  name?: string
  properties?: Array<Patternish | null>
  elements?: Array<Patternish | null>
  value?: unknown
  argument?: Patternish
  left?: Patternish
}

/** Every name a binding pattern declares: destructured ones included. */
function bindingNames(pattern: Patternish): Array<string> {
  if (pattern.type === "Identifier" && pattern.name !== undefined)
    return [pattern.name]
  if (pattern.type === "ObjectPattern")
    return (pattern.properties ?? []).flatMap((property) =>
      property === null
        ? []
        : bindingNames(
            (property.type === "RestElement"
              ? property.argument
              : property.value) as Patternish
          )
    )
  if (pattern.type === "ArrayPattern")
    return (pattern.elements ?? []).flatMap((element) =>
      element === null ? [] : bindingNames(element)
    )
  if (pattern.type === "AssignmentPattern" && pattern.left !== undefined)
    return bindingNames(pattern.left)
  if (pattern.type === "RestElement" && pattern.argument !== undefined)
    return bindingNames(pattern.argument)
  return []
}

/** The names one export declaration offers (spec 013, plan D-09). */
function declaredNames(
  declaration: Patternish | null | undefined
): Array<string> {
  if (declaration === null || declaration === undefined) return []
  if (declaration.type === "VariableDeclaration")
    return (
      declaration as unknown as { declarations: Array<{ id: Patternish }> }
    ).declarations.flatMap((declarator) => bindingNames(declarator.id))
  // Function, class, interface, type alias, enum, namespace: the name is
  // the declaration's own. Anonymous default declarations are handled at
  // the ExportDefaultDeclaration, never here.
  const id = (declaration as { id?: Patternish | null }).id
  return id === undefined || id === null ? [] : bindingNames(id)
}

type Memberish = AstNode & {
  name?: string
  object?: Memberish
  property?: Memberish
  computed?: boolean
  value?: unknown
}

/** True for `module.exports`, exactly. */
function isModuleExports(node: Memberish | undefined): boolean {
  return (
    node?.type === "MemberExpression" &&
    node.object?.type === "Identifier" &&
    node.object.name === "module" &&
    node.property?.type === "Identifier" &&
    node.property.name === "exports" &&
    node.computed !== true
  )
}

/** True where CommonJS names land: `exports` itself or `module.exports`. */
function isExportsTarget(node: Memberish | undefined): boolean {
  return (
    isModuleExports(node) ||
    (node?.type === "Identifier" && node.name === "exports")
  )
}

/** The TypeScript compiler's own marker on a compiled module, never a name the file offers. */
const COMPILER_MARKER = "__esModule"

/**
 * The name a member access assigns to, if it's written plainly:
 * `exports.name`, `module.exports.name`, and their `["name"]` spellings.
 */
function assignedName(node: Memberish | undefined): string | null {
  if (node?.type !== "MemberExpression") return null
  if (!isExportsTarget(node.object)) return null
  const property = node.property
  if (node.computed === true) {
    // Only a literal string names one: `exports["name"]`, never `exports[x]`.
    return property?.type === "Literal" && typeof property.value === "string"
      ? property.value
      : null
  }
  return property?.type === "Identifier" && property.name !== undefined
    ? property.name
    : null
}

/**
 * The names `module.exports = <value>` offers (spec 013, FR-024): the keys
 * of a plainly written object; `default` for anything else — the whole
 * module is one value, which is how its consumers import it. An object
 * with a spread or a computed key is one value too: a partial list would
 * present as checked-and-complete what was never read whole.
 */
function wholeModuleNames(value: Patternish | undefined): Array<string> {
  if (value?.type !== "ObjectExpression") return ["default"]
  const properties = (
    value as unknown as {
      properties: Array<{
        type: string
        key?: Memberish
        computed?: boolean
      } | null>
    }
  ).properties
  const names: Array<string> = []
  for (const property of properties) {
    if (property === null || property.type === "SpreadElement")
      return ["default"]
    if (property.type !== "Property" || property.computed === true)
      return ["default"]
    const key = property.key
    if (key?.type === "Identifier" && key.name !== undefined)
      names.push(key.name)
    else if (key?.type === "Literal" && typeof key.value === "string")
      names.push(key.value)
    else return ["default"]
  }
  return names
}

/**
 * Type-only when the declaration says so (`import type`, `export type`), or
 * when every name it imports or exports is marked `type`.
 */
function isTypeOnly(
  declaration: WithKind,
  specifiers: ReadonlyArray<object>,
  key: "importKind" | "exportKind"
): boolean {
  if (declaration[key] === "type") return true
  // A default or namespace import has no kind of its own: it's a value.
  return (
    specifiers.length > 0 &&
    specifiers.every((s) => (s as WithKind)[key] === "type")
  )
}

/**
 * Reads every import in one file with oxc's parser (FR-008, FR-009): static
 * imports, re-exports, dynamic imports and `require()` calls — and the
 * names the file exports (spec 013, FR-024), in the same walk. A file that
 * doesn't parse returns its first error instead (FR-004).
 */
export function extractImports(path: string, source: string): Extraction {
  const parsed = parseSource(path, source)
  const [firstError] = parsed.errors
  if (firstError !== undefined) return { error: firstError.message }

  const lineOf = lineFinder(source)
  const imports: Array<ExtractedImport> = []
  const exported = new Set<string>()
  const add = (
    node: AstNode,
    from: Literalish | undefined,
    kind: ImportKind,
    typeOnly: boolean
  ) => {
    const value = literalValue(from)
    imports.push({
      line: lineOf(node.start),
      specifier: value ?? "",
      kind,
      typeOnly,
      literal: value !== undefined,
    })
  }
  /** The name a specifier exports under — the alias when there is one. */
  const exportedName = (specifier: {
    exported?: { name?: string; value?: unknown }
  }) => {
    const name = specifier.exported?.name ?? specifier.exported?.value
    if (typeof name === "string") exported.add(name)
  }

  new Visitor({
    ImportDeclaration(node) {
      add(
        node,
        node.source,
        "static",
        isTypeOnly(node, node.specifiers, "importKind")
      )
    },
    ExportNamedDeclaration(node) {
      for (const name of declaredNames(node.declaration)) exported.add(name)
      for (const specifier of node.specifiers) exportedName(specifier)
      if (node.source === null) return // `export { a }`: not an import
      add(
        node,
        node.source,
        "re-export",
        isTypeOnly(node, node.specifiers, "exportKind")
      )
    },
    ExportAllDeclaration(node) {
      // `export *` re-exports what can't be known without resolving the
      // target: no name is recorded (spec 013, plan). `export * as ns`
      // offers `ns`.
      const named = node.exported as { name?: string } | null
      if (named?.name !== undefined) exported.add(named.name)
      add(node, node.source, "re-export", node.exportKind === "type")
    },
    ExportDefaultDeclaration() {
      exported.add("default")
    },
    TSExportAssignment(node) {
      // `export = x`: TypeScript's spelling of `module.exports = x`.
      for (const name of wholeModuleNames(node.expression as Patternish))
        exported.add(name)
    },
    AssignmentExpression(node) {
      // CommonJS: `module.exports = …` and `exports.name = …` (spec 013,
      // FR-024). Compiled or not, these are the names the file offers.
      if (node.operator !== "=") return
      const left = node.left as Memberish
      if (isModuleExports(left)) {
        for (const name of wholeModuleNames(node.right as Patternish))
          exported.add(name)
        return
      }
      const name = assignedName(left)
      if (name !== null && name !== COMPILER_MARKER) exported.add(name)
    },
    ImportExpression(node) {
      add(node, node.source, "dynamic", false)
    },
    CallExpression(node) {
      const callee = node.callee as AstNode & { name?: string }
      if (callee.type === "Identifier" && callee.name === "require") {
        add(node, node.arguments[0], "require", false)
        return
      }
      // `Object.defineProperty(exports, "name", …)`: how compiled CommonJS
      // writes its exports.
      const member = callee as unknown as Memberish
      const onDefineProperty =
        member.type === "MemberExpression" &&
        member.object?.type === "Identifier" &&
        member.object.name === "Object" &&
        member.property?.type === "Identifier" &&
        member.property.name === "defineProperty"
      if (!onDefineProperty) return
      const [object, key] = node.arguments as Array<Memberish | undefined>
      if (!isExportsTarget(object)) return
      if (key?.type === "Literal" && typeof key.value === "string") {
        if (key.value !== COMPILER_MARKER) exported.add(key.value)
      }
    },
    TSImportEqualsDeclaration(node) {
      // `import x = require("y")`: TypeScript's form of a CommonJS import.
      const reference = node.moduleReference as AstNode & {
        expression?: Literalish
      }
      if (reference.type !== "TSExternalModuleReference") return
      add(node, reference.expression, "require", node.importKind === "type")
    },
    TSImportType(node) {
      // `typeof import("y")` in a type: a compile-time import only.
      add(
        node,
        (node as unknown as { source: Literalish }).source,
        "static",
        true
      )
    },
  }).visit(parsed.program)

  return {
    imports: imports.sort((a, b) => a.line - b.line),
    exports: [...exported].sort(),
  }
}
