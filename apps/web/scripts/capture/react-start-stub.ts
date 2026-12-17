// The capture harness's stand-in for `@tanstack/react-start` (aliased in
// vite.config.ts): the shell's modules evaluate `createServerFn(...)` chains
// and import `useServerFn` as the bundle loads, but a static picture never
// clicks anything, so the chain only has to exist. What draws is the
// product's own; what would fetch on a click is inert, as any picture's is.

/** The chain a server-function module builds at evaluation, callable at its end. */
type ServerFnStub = {
  (): Promise<never>
  inputValidator: (...args: ReadonlyArray<unknown>) => ServerFnStub
  validator: (...args: ReadonlyArray<unknown>) => ServerFnStub
  middleware: (...args: ReadonlyArray<unknown>) => ServerFnStub
  handler: (...args: ReadonlyArray<unknown>) => ServerFnStub
}

export const make = (): ServerFnStub => {
  const fn = (() =>
    Promise.reject(
      new Error("No server answers the capture harness's picture")
    )) as ServerFnStub
  fn.inputValidator = make
  fn.validator = make
  fn.middleware = make
  fn.handler = make
  return fn
}

export const createServerFn = (_options?: unknown) => make()

/** One already-made chain, for the functions modules' stand-in. */
export const serverFn = make()

export const useServerFn = <T>(fn: T): T => fn
