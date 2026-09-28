import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { TicketDashboard } from "@/components/tickets/ticket-dashboard"
import { apiClient } from "@/lib/api/client"
import type { Ticket, TicketList } from "@/lib/api/types"

const ticket: Ticket = {
  id: "INC-1035",
  subject: "SIEM alert review",
  status: "Open",
  priority: "Critical",
  customer_id: "customer-bravo",
  site_id: "bravo-central",
  category: "Security",
  updated_at: "2026-09-26T06:05:00Z",
  requester: "SOC",
  summary: "Suspicious authentication pattern requires review.",
}

function page(items: Ticket[], total = items.length): TicketList {
  return {
    items,
    total,
    page: 1,
    page_size: 10,
    status_counts: items.length ? { Open: total } : {},
  }
}

function renderDashboard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <TicketDashboard />
    </QueryClientProvider>,
  )
}

describe("TicketDashboard", () => {
  it("lists tickets and opens the detail sheet with comments", async () => {
    vi.spyOn(apiClient, "getTickets").mockResolvedValue(page([ticket]))
    vi.spyOn(apiClient, "getTicket").mockResolvedValue(ticket)
    vi.spyOn(apiClient, "getTicketComments").mockResolvedValue({
      items: [{ author: "Rohan", body: "Triaged.", created_at: "2026-09-26T06:20:00Z" }],
    })
    renderDashboard()

    await userEvent.click(await screen.findByRole("button", { name: ticket.subject }))

    expect(await screen.findByText(ticket.summary)).toBeInTheDocument()
    expect(await screen.findByText("Triaged.")).toBeInTheDocument()
  })

  it("shows an empty state when nothing matches", async () => {
    vi.spyOn(apiClient, "getTickets").mockResolvedValue(page([]))
    renderDashboard()

    expect(await screen.findByText("No tickets found")).toBeInTheDocument()
  })

  it("shows the API error and lets the user retry", async () => {
    const getTickets = vi
      .spyOn(apiClient, "getTickets")
      .mockRejectedValue(new Error("Audit log unavailable"))
    renderDashboard()

    expect(await screen.findByText("Audit log unavailable")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Try again" }))
    await waitFor(() => expect(getTickets).toHaveBeenCalledTimes(2))
  })

  it("debounces search and returns to page one", async () => {
    const getTickets = vi
      .spyOn(apiClient, "getTickets")
      .mockResolvedValue(page([ticket], 25))
    renderDashboard()

    await userEvent.click(await screen.findByRole("button", { name: /next/i }))
    await waitFor(() =>
      expect(getTickets).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 }),
        expect.anything(),
      ),
    )
    getTickets.mockClear()

    await userEvent.type(screen.getByLabelText("Search tickets"), "siem")

    await waitFor(() =>
      expect(getTickets).toHaveBeenCalledWith(
        expect.objectContaining({ query: "siem", page: 1 }),
        expect.anything(),
      ),
    )
    // One request for the page reset, one for the settled query: not one per keystroke.
    expect(getTickets.mock.calls.length).toBeLessThanOrEqual(2)
  })
})
