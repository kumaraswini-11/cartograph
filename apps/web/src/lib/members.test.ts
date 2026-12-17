import { expect, it } from "vitest"

import { memberRow } from "./members"

it("joins the parts of a name, first and last", () => {
  expect(
    memberRow(
      {
        userId: "user_2",
        firstName: "Ada",
        lastName: "Lovelace",
        identifier: "ada@example.com",
        role: "org:member",
      },
      "user_1"
    )
  ).toEqual({
    userId: "user_2",
    name: "Ada Lovelace",
    role: "member",
    you: false,
  })
})

it("falls back on the email when no part of a name exists", () => {
  expect(
    memberRow(
      {
        userId: "user_2",
        firstName: null,
        lastName: null,
        identifier: "ada@example.com",
        role: "org:member",
      },
      "user_1"
    ).name
  ).toBe("ada@example.com")
})

it("joins on one part alone when that's all there is", () => {
  expect(
    memberRow(
      {
        userId: "user_2",
        firstName: "Ada",
        lastName: null,
        identifier: "ada@example.com",
        role: "org:member",
      },
      "user_1"
    ).name
  ).toBe("Ada")
})

it("says the role in words, the provider's prefix and underscores gone", () => {
  const member = {
    userId: "user_2",
    firstName: null,
    lastName: null,
    identifier: "ada@example.com",
  }
  expect(memberRow({ ...member, role: "org:admin" }, "user_1").role).toBe(
    "admin"
  )
  expect(
    memberRow({ ...member, role: "org:billing_manager" }, "user_1").role
  ).toBe("billing manager")
})

it("marks the reader by the account's id, and no one else", () => {
  const member = {
    userId: "user_1",
    firstName: null,
    lastName: null,
    identifier: "ada@example.com",
    role: "org:member",
  }
  expect(memberRow(member, "user_1").you).toBe(true)
  expect(memberRow(member, "user_2").you).toBe(false)
})
