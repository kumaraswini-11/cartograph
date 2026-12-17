// The harness's build (scripts/map-home.ts): just enough of the app's own
// for the real components — React, Tailwind, the `@` alias — and none of
// the server's, since nothing server-side ever runs here.
import { fileURLToPath } from "node:url"

import tailwindcss from "@tailwindcss/vite"
import viteReact from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  root: import.meta.dirname,
  plugins: [viteReact(), tailwindcss()],
  resolve: {
    alias: {
      // The server-function modules, cut at the framework's own seam:
      // nothing interactive fires in a picture, so nothing server-side
      // builds at all (see functions-stub.ts). Before the "@" alias.
      "@/lib/analyses.functions": fileURLToPath(
        new URL("./functions-stub.ts", import.meta.url)
      ),
      "@/lib/explanations.functions": fileURLToPath(
        new URL("./functions-stub.ts", import.meta.url)
      ),
      "@/lib/invitations.functions": fileURLToPath(
        new URL("./functions-stub.ts", import.meta.url)
      ),
      "@": fileURLToPath(new URL("../../src", import.meta.url)),
      // Server functions never fire in a static picture; the chain only
      // has to evaluate (see react-start-stub.ts).
      "@tanstack/react-start": fileURLToPath(
        new URL("./react-start-stub.ts", import.meta.url)
      ),
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: fileURLToPath(new URL("./map-home.html", import.meta.url)),
    },
  },
})
