import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it } from "vitest"

import { PasswordInput } from "@/components/auth/password-input"

it("keeps one accessible visibility toggle without changing the entered password", async () => {
  const user = userEvent.setup()
  render(<PasswordInput aria-label="Password" defaultValue="example-password" />)
  const input = screen.getByLabelText("Password")
  expect(screen.getAllByRole("button")).toHaveLength(1)
  expect(input).toHaveAttribute("type", "password")
  expect(input).toHaveAttribute("data-password-input", "true")
  await user.click(screen.getByRole("button", { name: "Show password" }))
  expect(input).toHaveAttribute("type", "text")
  expect(input).toHaveValue("example-password")
  await user.click(screen.getByRole("button", { name: "Hide password" }))
  expect(input).toHaveAttribute("type", "password")
  expect(input).toHaveValue("example-password")
})

it("disables visibility changes when the password field is disabled", () => {
  render(<PasswordInput aria-label="Password" disabled />)
  expect(screen.getByLabelText("Password")).toBeDisabled()
  expect(screen.getByRole("button", { name: "Show password" })).toBeDisabled()
})
