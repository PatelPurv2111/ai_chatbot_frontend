/**
 * Accessibility behaviour that is easy to break by accident.
 *
 * These lock in the parts a sighted mouse user never notices: that a disabled
 * control says why it is disabled, that a status change is announced, and that
 * meaning is never carried by colour alone.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { ChangeCard } from "@/components/changes/change-card"
import { ChangeStatusBadge } from "@/components/changes/change-status"
import { apiClient } from "@/lib/api/client"
import type { TicketChange } from "@/lib/api/types"

const noPermissions = {
  confirm: false,
  approve: false,
  reject: false,
  cancel: false,
  retry: false,
  revert: false,
}

function change(overrides: Partial<TicketChange> = {}): TicketChange {
  return {
    id: "c1",
    ticket_id: "INC-1042",
    ticket_subject: "Network latency at north site",
    customer_id: "customer-alpha",
    site_id: "alpha-north",
    action: "set_status",
    value: "Resolved",
    previous_value: "Open",
    reason: "Uplink replaced.",
    status: "draft",
    requires_approval: true,
    approver_roles: ["noc_team_lead"],
    created_by: "dev-kuldeep",
    created_by_name: "Kuldeep",
    created_via: "ui",
    created_at: "2026-10-02T09:00:00Z",
    updated_at: "2026-10-02T09:00:00Z",
    submitted_at: null,
    expires_at: null,
    decided_by_name: null,
    decided_at: null,
    decision_note: null,
    applied_at: null,
    attempts: 0,
    error: null,
    reverts_id: null,
    reverted_by_id: null,
    is_mine: true,
    can: { ...noPermissions, confirm: true },
    ...overrides,
  }
}

function renderCard(value: TicketChange) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ChangeCard change={value} />
    </QueryClientProvider>,
  )
}

function pendingApproval() {
  return change({
    status: "pending_approval",
    is_mine: false,
    can: { ...noPermissions, approve: true, reject: true },
  })
}

describe("change status badge", () => {
  it("names the status rather than relying on colour and an icon", () => {
    render(<ChangeStatusBadge status="pending_approval" />)

    // Colour alone must never carry meaning (WCAG 1.4.1).
    expect(screen.getByText(/waiting for approval/i)).toBeInTheDocument()
    expect(screen.getByText("Status:")).toBeInTheDocument()
  })
})

describe("change card", () => {
  it("gives each card a name, so cards can be told apart", () => {
    renderCard(change())

    expect(
      screen.getByRole("article", { name: "Change status on INC-1042" }),
    ).toBeInTheDocument()
  })

  it("announces the outcome, which is otherwise a silent badge change", async () => {
    const user = userEvent.setup()
    vi.spyOn(apiClient, "confirmChange").mockResolvedValue(
      change({ status: "pending_approval", can: noPermissions }),
    )
    renderCard(change())

    await user.click(screen.getByRole("button", { name: /send for approval/i }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: "Send for approval" }))

    expect(await screen.findByRole("status")).toHaveTextContent(/sent for approval/i)
  })

  it("says why a blocked action is blocked instead of only disabling it", async () => {
    const user = userEvent.setup()
    renderCard(pendingApproval())

    await user.click(screen.getByRole("button", { name: "Reject" }))
    const dialog = await screen.findByRole("alertdialog")
    const send = within(dialog).getByRole("button", { name: "Reject" })

    expect(send).toBeDisabled()
    // A disabled control with no explanation is a dead end for a screen reader.
    expect(send).toHaveAccessibleDescription(/write a reason first/i)
  })

  it("marks the reason field as required", async () => {
    const user = userEvent.setup()
    renderCard(pendingApproval())

    await user.click(screen.getByRole("button", { name: "Reject" }))
    const dialog = await screen.findByRole("alertdialog")

    expect(within(dialog).getByLabelText("Reason")).toBeRequired()
  })

  it("reports a failed write through an alert, not only in colour", () => {
    renderCard(
      change({
        status: "failed",
        error: "The ticket system did not accept the change. You can try again.",
        can: { ...noPermissions, retry: true },
      }),
    )

    expect(screen.getByRole("alert")).toHaveTextContent(/did not accept/i)
  })
})
