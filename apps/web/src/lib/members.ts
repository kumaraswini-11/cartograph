// The organization's members and its pending invitations as the page lists
// them (spec 013, FR-040): the shaping of what the identity provider
// answers into the rows, pure so it's tested without it.

/** What the identity provider knows of one member, as little as the page reads. */
export type MemberAnswer = {
  userId: string | undefined
  firstName: string | null
  lastName: string | null
  /** The email the account was made with, when there's no name. */
  identifier: string
  /** The role as the provider names it: `org:admin`, `org:member`, a custom one. */
  role: string
}

/** A member as one row: who, their role in words, the reader marked. */
export type MemberRow = {
  /** The account's id, the row's key: names repeat, it never does. */
  userId: string
  name: string
  role: string
  you: boolean
}

/**
 * One member's row. Named when the account carries any part of a name, by
 * the email otherwise; the role in words — its `org:` prefix is the
 * provider's namespacing, not a word anyone reads; the reader marked
 * (you), matched on the account's id, never its name.
 */
export function memberRow(member: MemberAnswer, readerId: string): MemberRow {
  const names = [member.firstName, member.lastName].filter(
    (part): part is string => typeof part === "string" && part.length > 0
  )
  return {
    userId: member.userId ?? member.identifier,
    name: names.length > 0 ? names.join(" ") : member.identifier,
    role: member.role.replace(/^org:/, "").replaceAll("_", " "),
    you: member.userId === readerId,
  }
}
