import { createFileRoute } from "@tanstack/react-router"

import { AccountHeader } from "@/components/account/account-header"
import { InviteForm } from "@/components/organization/invite-form"
import { ONLY_ADMINS } from "@/lib/invitations"
import { getMembers } from "@/lib/members.functions"
import { pageTitle } from "@/lib/site"

/**
 * The current organization's page, which the switcher's "Manage" opens
 * (spec 006 plan D-06): an admin invites from here (FR-007). Clerk's own
 * organization screen isn't used, since its invitations can't lead to this
 * app's sign-in (FR-008). Below the invite, its members — each named with
 * their role, the reader marked — and its invitations not yet accepted
 * (spec 013, FR-040), read in the loader so they're in the first paint.
 * Read-only: removal and revocation stay with the identity provider's own
 * screens for now, and the page says nothing about them.
 */
export const Route = createFileRoute("/_identity/_signed-in/organization")({
  head: () => ({ meta: [{ title: pageTitle("Organization") }] }),
  // Whose members these are is the token's, which a switch changes without
  // changing the address: never serve an earlier organization's list.
  loader: () => getMembers(),
  shouldReload: true,
  component: OrganizationPage,
})

function OrganizationPage() {
  const { organization } = Route.useRouteContext().session
  const { members, pending } = Route.useLoaderData()
  return (
    <div className="flex min-h-svh flex-col">
      <AccountHeader />
      <main className="flex flex-1 flex-col gap-6 p-6">
        <h1 className="text-lg font-medium">{organization.name}</h1>
        <section
          aria-labelledby="invite-heading"
          className="flex flex-col gap-3"
        >
          <h2 id="invite-heading" className="font-medium">
            Invite a member
          </h2>
          {organization.admin ? (
            <InviteForm organization={organization.name} />
          ) : (
            <p className="text-sm text-muted-foreground">{ONLY_ADMINS}</p>
          )}
        </section>
        <section
          aria-labelledby="members-heading"
          className="flex flex-col gap-3"
        >
          <h2 id="members-heading" className="font-medium">
            Members
          </h2>
          <ul className="flex flex-col gap-1 text-sm">
            {members.map((member) => (
              <li key={member.userId} className="flex items-baseline gap-2">
                <span>
                  {member.name}
                  {member.you && (
                    <span className="text-muted-foreground"> (you)</span>
                  )}
                </span>
                <span className="text-muted-foreground">{member.role}</span>
              </li>
            ))}
          </ul>
        </section>
        {pending.length > 0 && (
          <section
            aria-labelledby="pending-heading"
            className="flex flex-col gap-3"
          >
            <h2 id="pending-heading" className="font-medium">
              Invitations
            </h2>
            <ul className="flex flex-col gap-1 text-sm">
              {pending.map((email) => (
                <li key={email} className="flex items-baseline gap-2">
                  <span>{email}</span>
                  <span className="text-muted-foreground">pending</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  )
}
