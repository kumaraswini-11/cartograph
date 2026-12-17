import { createServerFn } from "@tanstack/react-start"

import { readMembers } from "./members.server"
import { readSession } from "./session.server"

/**
 * The organization's members and pending invitations (spec 013, FR-040).
 * Signed-in only: an organization is read by its own, and the session
 * decides whose.
 */
export const getMembers = createServerFn({ method: "GET" }).handler(
  async () => {
    const session = await readSession()
    if (!session.signedIn) throw new Error("Sign in to read the members.")
    return readMembers(session)
  }
)
