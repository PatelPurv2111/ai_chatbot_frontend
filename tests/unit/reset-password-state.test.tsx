import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"
import { ResetPasswordDialog } from "@/components/users/user-dialog"
import type { Account } from "@/lib/api/types"
import { apiClient } from "@/lib/api/client"

const account: Account = {
  id: "test-a",
  display_name: "Example A",
  email: "a@example.test",
  role: "support",
  customer_ids: [],
  site_ids: [],
  is_active: true,
  locked_until: null,
  last_login_at: null,
  created_at: "2026-12-18T00:00:00Z",
  updated_at: "2026-12-18T00:00:00Z",
  is_me: false,
}
const other = { ...account, id: "test-b", display_name: "Example B" }

function Harness() {
  const [selected, setSelected] = useState<Account | null>(null)
  return (
    <>
      <button onClick={() => setSelected(account)}>Reset A</button>
      <button onClick={() => setSelected(other)}>Reset B</button>
      <ResetPasswordDialog
        account={selected}
        minLength={8}
        onOpenChange={(open) => !open && setSelected(null)}
      />
    </>
  )
}
function setup() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Harness />
    </QueryClientProvider>,
  )
}

describe("reset password dialog cleanup", () => {
  it.each(["Cancel", "Close", "Escape"])(
    "clears the entered password and server error after %s",
    async (method) => {
      const user = userEvent.setup()
      vi.spyOn(apiClient, "resetUserPassword").mockRejectedValue(
        new Error("Example failure"),
      )
      setup()
      await user.click(screen.getByRole("button", { name: "Reset A" }))
      await user.type(screen.getByLabelText("New password"), "synthetic password")
      await user.click(screen.getByRole("button", { name: "Set password" }))
      expect(await screen.findByRole("alert")).toHaveTextContent("Example failure")
      if (method === "Escape") await user.keyboard("{Escape}")
      else await user.click(screen.getByRole("button", { name: method }))
      await user.click(screen.getByRole("button", { name: "Reset A" }))
      expect(screen.getByLabelText("New password")).toHaveValue("")
      expect(screen.queryByRole("alert")).not.toBeInTheDocument()
      expect(screen.getByRole("button", { name: "Set password" })).toBeDisabled()
    },
  )

  it("does not let a late completion for A close or overwrite B", async () => {
    const user = userEvent.setup()
    let resolve!: (value: Account) => void
    vi.spyOn(apiClient, "resetUserPassword").mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done
        }),
    )
    setup()
    await user.click(screen.getByRole("button", { name: "Reset A" }))
    await user.type(screen.getByLabelText("New password"), "synthetic password A")
    await user.click(screen.getByRole("button", { name: "Set password" }))
    await user.click(screen.getByRole("button", { name: "Cancel" }))
    await user.click(screen.getByRole("button", { name: "Reset B" }))
    await user.type(screen.getByLabelText("New password"), "synthetic password B")
    await act(async () => resolve(account))
    expect(screen.getByRole("dialog", { name: "Reset password" })).toHaveTextContent(
      "Example B",
    )
    expect(screen.getByLabelText("New password")).toHaveValue("synthetic password B")
  })

  it("clears state when the selected account is replaced while open", async () => {
    const user = userEvent.setup()
    const client = new QueryClient()
    function View({ value }: { value: Account }) {
      return (
        <QueryClientProvider client={client}>
          <ResetPasswordDialog account={value} minLength={8} onOpenChange={() => {}} />
        </QueryClientProvider>
      )
    }
    const view = render(<View value={account} />)
    await user.type(screen.getByLabelText("New password"), "synthetic password")
    view.rerender(<View value={other} />)
    await waitFor(() => expect(screen.getByLabelText("New password")).toHaveValue(""))
    expect(screen.getByRole("dialog")).toHaveTextContent("Example B")
  })
})
