import "@tanstack/react-start/server-only"

import { clerkClient } from "@clerk/tanstack-react-start/server"

import { memberRow } from "./members"
import type { MemberRow } from "./members"
import type { SignedInSession } from "./session"

/** The organization's page as its lists read it (spec 013, FR-040). */
export type MembersPage = {
  members: Array<MemberRow>
  /** The invited emails not yet accepted, in the order they were invited. */
  pending: Array<string>
}

/**
 * The organization's members and its invitations not yet accepted, read
 * through the identity provider's backend client in the loader, so they're
 * in the first paint (spec 013, FR-040). Read-only: removal and revocation
 * stay with the provider's own screens. Everyone in the organization may
 * read this — membership isn't a secret inside it — so the session itself
 * is the only check: a member reads their own organization's, never
 * another's, since the id comes from the session and nowhere else.
 */
export async function readMembers(
  session: SignedInSession
): Promise<MembersPage> {
  const clerk = clerkClient()
  const organizationId = session.organization.id
  const [memberships, invitations] = await Promise.all([
    clerk.organizations.getOrganizationMembershipList({ organizationId }),
    clerk.organizations.getOrganizationInvitationList({
      organizationId,
      status: ["pending"],
    }),
  ])
  return {
    members: memberships.data.map((membership) =>
      memberRow(
        {
          userId: membership.publicUserData?.userId,
          firstName: membership.publicUserData?.firstName ?? null,
          lastName: membership.publicUserData?.lastName ?? null,
          identifier: membership.publicUserData?.identifier ?? "",
          role: membership.role,
        },
        session.userId
      )
    ),
    pending: invitations.data.map((invitation) => invitation.emailAddress),
  }
}
