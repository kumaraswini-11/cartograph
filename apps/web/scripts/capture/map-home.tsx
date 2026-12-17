// The capture harness for the home page's picture (spec 013, FR-038,
// scripts/map-home.ts): the real MapShell, as the signed-in page renders
// it, over a real golden repository's analysis — written here by the
// capture script as input.json. Nothing is mocked but the run's frame:
// the picture is the product's own drawing of real parsed code.
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import type { MapInput } from "@workspace/graph"

import { MapShell } from "@/components/map/map-shell"

import "./capture.css"

import input from "./input.json"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MapShell input={input as MapInput} />
  </StrictMode>
)
