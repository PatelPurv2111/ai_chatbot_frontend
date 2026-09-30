import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { ChangeCard } from "@/components/changes/change-card"
import { TicketChanges } from "@/components/changes/ticket-changes"
import { apiClient } from "@/lib/api/client"
import type {
  ChangePolicy,
  TicketChange,
  TicketChangeList,
  Ticket,
} from "@/lib/api/types"

const ticket: Ticket = {
  id: "INC-1042",
  subject: "Network latency at north site",
  status: "Open",
  priority: "High",
  customer_id: "customer-alpha",
  site_id: "alpha-north",
  category: "Network",
  updated_at: "2026-09-26T08:30:00Z",
  requester: "Operations",
  summary: "Intermittent latency reported by users.",
}

const policy: ChangePolicy = {
  enabled: true,
  approval_hours: 72,
  can_approve: true,
  actions: [
    {
      action: "add_comment",
      label: "Add a comment",
      description: "Adds a work note.",
      requires_approval: false,
      reversible: false,
      options: [],
      allowed: true,
    },
    {
      action: "set_status",
      label: "Change status",
      description: "Needs a second person's approval.",
      requires_approval: true,
      reversible: true,
      options: ["Open", "In progress", "Resolved"],
      allowed: true,
    },
  ],
}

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
    ticket_subject: ticket.subject,
    customer_id: "customer-alpha",
    site_id: "alpha-north",
    action: "set_status",
    value: "Resolved",
    previous_value: "Open",
    reason: "Uplink replaced and latency is back to normal.",
    status: "draft",
    requires_approval: true,
    approver_roles: ["noc_team_lead"],
    created_by: "dev-kuldeep",
    created_by_name: "Kuldeep",
    created_via: "ui",
    created_at: "2026-09-30T09:00:00Z",
    updated_at: "2026-09-30T09:00:00Z",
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

function renderSection(items: TicketChange[]) {
  const list: TicketChangeList = { items, total: items.length }
  vi.spyOn(apiClient, "getChangePolicy").mockResolvedValue(policy)
  vi.spyOn(apiClient, "getTicketChanges").mockResolvedValue(list)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <TicketChanges ticket={ticket} />
    </QueryClientProvider>,
  )
}

describe("ChangeCard", () => {
  it("shows what would change and who still has to agree", () => {
    renderCard(change({ status: "pending_approval", can: noPermissions }))

    expect(screen.getByText("Change status")).toBeInTheDocument()
    expect(screen.getByText("Open")).toBeInTheDocument()
    expect(screen.getByText("Resolved")).toBeInTheDocument()
    expect(screen.getByText("Waiting for approval")).toBeInTheDocument()
    expect(screen.getByText(/NOC team lead/)).toBeInTheDocument()
  })

  it("asks before sending a change for approval", async () => {
    const user = userEvent.setup()
    const confirm = vi
      .spyOn(apiClient, "confirmChange")
      .mockResolvedValue(change({ status: "pending_approval", can: noPermissions }))
    renderCard(change())

    await user.click(screen.getByRole("button", { name: /send for approval/i }))

    // The dialog explains the consequence, and nothing has been sent yet.
    const dialog = await screen.findByRole("alertdialog")
    expect(within(dialog).getByText(/nothing changes yet/i)).toBeInTheDocument()
    expect(confirm).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole("button", { name: "Send for approval" }))
    expect(confirm).toHaveBeenCalledWith("c1")
  })

  it("warns that applying a comment is immediate and cannot be undone", async () => {
    const user = userEvent.setup()
    vi.spyOn(apiClient, "confirmChange").mockResolvedValue(change())
    renderCard(
      change({
        action: "add_comment",
        value: "Checked the uplink.",
        previous_value: null,
        requires_approval: false,
        reason: null,
      }),
    )

    await user.click(screen.getByRole("button", { name: /confirm and apply/i }))

    const dialog = await screen.findByRole("alertdialog")
    expect(within(dialog).getByText(/cannot be undone/i)).toBeInTheDocument()
  })

  it("cancelling the dialog sends nothing", async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(apiClient, "confirmChange").mockResolvedValue(change())
    renderCard(change())

    await user.click(screen.getByRole("button", { name: /send for approval/i }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }))

    expect(confirm).not.toHaveBeenCalled()
  })

  it("requires a reason before a rejection can be sent", async () => {
    const user = userEvent.setup()
    const reject = vi
      .spyOn(apiClient, "rejectChange")
      .mockResolvedValue(change({ status: "rejected", can: noPermissions }))
    renderCard(
      change({
        status: "pending_approval",
        is_mine: false,
        can: { ...noPermissions, approve: true, reject: true },
      }),
    )

    await user.click(screen.getByRole("button", { name: "Reject" }))
    const dialog = await screen.findByRole("alertdialog")
    const send = within(dialog).getByRole("button", { name: "Reject" })
    expect(send).toBeDisabled()

    await user.type(within(dialog).getByLabelText("Reason"), "Root cause unconfirmed")
    await user.click(send)

    expect(reject).toHaveBeenCalledWith("c1", "Root cause unconfirmed")
  })

  it("offers no approval button on your own change", () => {
    renderCard(change({ status: "pending_approval", is_mine: true, can: noPermissions }))

    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument()
  })

  it("explains a failed write and offers a retry when it may be retried", () => {
    renderCard(
      change({
        status: "failed",
        error: "The ticket system did not accept the change. You can try again.",
        attempts: 1,
        can: { ...noPermissions, retry: true, cancel: true },
      }),
    )

    expect(screen.getByRole("alert")).toHaveTextContent(/did not accept/i)
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument()
  })

  it("marks a change the assistant drafted", () => {
    renderCard(change({ created_via: "assistant" }))

    expect(screen.getByText(/drafted by the assistant/i)).toBeInTheDocument()
  })
})

describe("TicketChanges", () => {
  it("says nothing has been requested when the ticket has no changes", async () => {
    renderSection([])

    expect(await screen.findByText(/no changes have been requested/i)).toBeInTheDocument()
  })

  it("drafts a status change with a reason and never writes directly", async () => {
    const user = userEvent.setup()
    renderSection([])
    const draft = vi.spyOn(apiClient, "draftChange").mockResolvedValue(change())

    await user.click(await screen.findByRole("button", { name: /request a change/i }))
    await user.click(screen.getByLabelText(/what would you like to change/i))
    await user.click(await screen.findByRole("option", { name: "Change status" }))
    await user.click(screen.getByLabelText("New status"))
    await user.click(await screen.findByRole("option", { name: "Resolved" }))
    await user.type(screen.getByLabelText("Reason"), "Uplink replaced and verified.")
    await user.click(screen.getByRole("button", { name: /save as draft/i }))

    expect(draft).toHaveBeenCalledWith(
      {
        ticket_id: "INC-1042",
        action: "set_status",
        value: "Resolved",
        reason: "Uplink replaced and verified.",
      },
      expect.any(String),
    )
  })

  it("will not save a status change without a reason", async () => {
    const user = userEvent.setup()
    renderSection([])

    await user.click(await screen.findByRole("button", { name: /request a change/i }))
    await user.click(screen.getByLabelText(/what would you like to change/i))
    await user.click(await screen.findByRole("option", { name: "Change status" }))
    await user.click(screen.getByLabelText("New status"))
    await user.click(await screen.findByRole("option", { name: "Resolved" }))

    expect(screen.getByRole("button", { name: /save as draft/i })).toBeDisabled()
  })

  it("does not offer the status the ticket already has", async () => {
    const user = userEvent.setup()
    renderSection([])

    await user.click(await screen.findByRole("button", { name: /request a change/i }))
    await user.click(screen.getByLabelText(/what would you like to change/i))
    await user.click(await screen.findByRole("option", { name: "Change status" }))
    await user.click(screen.getByLabelText("New status"))

    expect(await screen.findByRole("option", { name: "Resolved" })).toBeInTheDocument()
    expect(screen.queryByRole("option", { name: "Open" })).not.toBeInTheDocument()
  })

  it("hides the form when ticket changes are switched off", async () => {
    vi.spyOn(apiClient, "getChangePolicy").mockResolvedValue({
      ...policy,
      enabled: false,
    })
    vi.spyOn(apiClient, "getTicketChanges").mockResolvedValue({ items: [], total: 0 })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <TicketChanges ticket={ticket} />
      </QueryClientProvider>,
    )

    expect(await screen.findByText(/switched off for this service/i)).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: /request a change/i }),
    ).not.toBeInTheDocument()
  })
})
