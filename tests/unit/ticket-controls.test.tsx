import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { TicketDetailSheet } from "@/components/tickets/ticket-detail-sheet"
import { TicketDashboard } from "@/components/tickets/ticket-dashboard"
import { TooltipProvider } from "@/components/ui/tooltip"
import { apiClient } from "@/lib/api/client"
import type { Ticket } from "@/lib/api/types"

const ticket: Ticket = {
  id: "INC-1",
  subject: "Example network ticket",
  summary: "Example summary",
  category: "Network",
  status: "Open",
  priority: "High",
  customer_id: "example",
  site_id: "example-site",
  updated_at: "2026-12-18T00:00:00Z",
  requester: "Example",
}

function wrap(children: React.ReactNode) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <TooltipProvider>{children}</TooltipProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.spyOn(apiClient, "getTicket").mockResolvedValue(ticket)
  vi.spyOn(apiClient, "getTicketComments").mockResolvedValue({ items: [] })
  vi.spyOn(apiClient, "getTickets").mockResolvedValue({
    items: [ticket],
    total: 1,
    page: 1,
    page_size: 10,
    status_counts: { Open: 1 },
  })
})

describe("ticket close ownership", () => {
  it.each(["loading", "error", "loaded"])(
    "has exactly one close and an accessible title while %s",
    async (state) => {
      if (state === "loading")
        vi.mocked(apiClient.getTicket).mockImplementation(() => new Promise(() => {}))
      if (state === "error")
        vi.mocked(apiClient.getTicket).mockRejectedValue(new Error("Unavailable"))
      const close = vi.fn()
      wrap(<TicketDetailSheet ticketId="INC-1" onClose={close} />)
      const panel = screen.getByRole("dialog", { name: "Ticket INC-1" })
      if (state === "error") await within(panel).findByText("Unavailable")
      if (state === "loaded") await within(panel).findByText("Example summary")
      expect(within(panel).getAllByRole("button", { name: /^Close/ })).toHaveLength(1)
      await userEvent.click(within(panel).getByRole("button", { name: "Close" }))
      expect(close).toHaveBeenCalledOnce()
    },
  )

  it("supports Escape, focus return and reopening from a programmatic ticket link", async () => {
    function Harness() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button onClick={() => setOpen(true)}>INC-1</button>
          <TicketDetailSheet
            ticketId={open ? "INC-1" : null}
            onClose={() => setOpen(false)}
          />
        </>
      )
    }
    const user = userEvent.setup()
    wrap(<Harness />)
    const link = screen.getByRole("button", { name: "INC-1" })
    await user.click(link)
    await screen.findByText("Example summary")
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(link).toHaveFocus()
    await user.click(link)
    expect(screen.getByRole("dialog", { name: "Ticket INC-1" })).toBeInTheDocument()
  })
})

describe("ticket list visibility", () => {
  it("keeps both desktop controls synchronized with the rendered layout", async () => {
    const user = userEvent.setup()
    wrap(<TicketDashboard />)
    await user.click(await screen.findByRole("button", { name: ticket.subject }))
    expect(screen.getByRole("complementary", { name: "Ticket list" })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Hide Ticket List" }))
    expect(
      screen.queryByRole("complementary", { name: "Ticket list" }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Split view" }))
    expect(screen.getByRole("complementary", { name: "Ticket list" })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Full screen" }))
    expect(
      screen.queryByRole("complementary", { name: "Ticket list" }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Show Ticket List" }))
    expect(screen.getByRole("complementary", { name: "Ticket list" })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Back to Tickets" }))
    expect(
      await screen.findByRole("heading", { name: "Service tickets" }),
    ).toBeInTheDocument()
  })

  it("shows one primary pane on mobile and returns to detail after selecting a ticket", async () => {
    const media = window.matchMedia("(max-width: 767px)")
    vi.spyOn(window, "matchMedia").mockReturnValue({ ...media, matches: true })
    const user = userEvent.setup()
    wrap(<TicketDashboard />)
    await user.click(await screen.findByRole("button", { name: ticket.subject }))
    expect(
      screen.queryByRole("complementary", { name: "Ticket list" }),
    ).not.toBeInTheDocument()
    expect(await screen.findByText("Example summary")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Show Ticket List" }))
    expect(screen.getByRole("complementary", { name: "Ticket list" })).toBeInTheDocument()
    expect(screen.getByText("Example summary")).not.toBeVisible()
    await user.click(
      within(screen.getByRole("complementary", { name: "Ticket list" })).getByRole(
        "button",
      ),
    )
    expect(await screen.findByText("Example summary")).toBeInTheDocument()
    expect(
      screen.queryByRole("complementary", { name: "Ticket list" }),
    ).not.toBeInTheDocument()
  })

  it("preserves the similar-ticket trail while switching mobile panes", async () => {
    const media = window.matchMedia("(max-width: 767px)")
    vi.spyOn(window, "matchMedia").mockReturnValue({ ...media, matches: true })
    const other = {
      ...ticket,
      id: "INC-2",
      subject: "Historical example",
      summary: "Historical summary",
    }
    vi.mocked(apiClient.getTicket).mockImplementation(async (id) =>
      id === other.id ? other : ticket,
    )
    vi.spyOn(apiClient, "getSimilarIncidents").mockResolvedValue({
      ticket_id: ticket.id,
      indexed: true,
      items: [
        {
          ticket: other,
          score: 0.9,
          confidence: "high",
          reasons: ["Same category"],
          useful: null,
        },
      ],
    })
    const user = userEvent.setup()
    wrap(<TicketDashboard />)
    await user.click(await screen.findByRole("button", { name: ticket.subject }))
    await user.click(screen.getByRole("tab", { name: "Seen Before" }))
    await user.click(await screen.findByText(other.subject))
    expect(await screen.findByText(other.summary)).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Show Ticket List" }))
    expect(screen.getByText(other.summary)).not.toBeVisible()
    await user.click(screen.getByRole("button", { name: "Hide Ticket List" }))
    expect(screen.getByText(other.summary)).toBeVisible()
    await user.click(screen.getByRole("button", { name: `Back to ${ticket.id}` }))
    expect(await screen.findByText(ticket.summary)).toBeVisible()
  })
})
