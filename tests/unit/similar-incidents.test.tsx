import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { SimilarIncidents } from "@/components/tickets/similar-incidents"
import { apiClient } from "@/lib/api/client"
import type { SimilarIncidentList } from "@/lib/api/types"

const list: SimilarIncidentList = {
  ticket_id: "INC-1042",
  indexed: true,
  items: [
    {
      ticket: {
        id: "INC-0987",
        subject: "Uplink UPL-N1 down, north site traffic on LTE backup",
        status: "Resolved",
        priority: "High",
        customer_id: "customer-alpha",
        site_id: "alpha-north",
        category: "Network",
        updated_at: "2026-08-14T10:20:00Z",
        requester: "Operations",
        summary: "The faulty SFP on the fibre uplink was replaced.",
      },
      score: 0.81,
      confidence: "high",
      reasons: ["Same category: Network", "Same site: alpha-north"],
      useful: null,
    },
  ],
}

function renderSimilar(onOpen = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <SimilarIncidents ticketId="INC-1042" onOpen={onOpen} />
    </QueryClientProvider>,
  )
  return onOpen
}

describe("SimilarIncidents", () => {
  it("shows past incidents with their resolution, reasons and confidence", async () => {
    vi.spyOn(apiClient, "getSimilarIncidents").mockResolvedValue(list)
    renderSimilar()

    expect(await screen.findByText(/uplink upl-n1 down/i)).toBeInTheDocument()
    expect(screen.getByText(/faulty SFP/)).toBeInTheDocument()
    expect(screen.getByText("Resolution:")).toBeInTheDocument()
    const reasons = screen.getByRole("list", { name: "Why it matches" })
    expect(within(reasons).getByText("Same site: alpha-north")).toBeInTheDocument()
    expect(screen.getByText("Strong match")).toBeInTheDocument()
  })

  it("opens a suggestion and records a verdict", async () => {
    const user = userEvent.setup()
    vi.spyOn(apiClient, "getSimilarIncidents").mockResolvedValue(list)
    const rate = vi.spyOn(apiClient, "rateSimilarIncident").mockResolvedValue()
    const onOpen = renderSimilar()

    await user.click(await screen.findByText(/uplink upl-n1 down/i))
    await user.click(screen.getByRole("button", { name: "INC-0987 was useful" }))

    expect(onOpen).toHaveBeenCalledWith("INC-0987")
    expect(rate).toHaveBeenCalledWith("INC-1042", "INC-0987", true)
    expect(
      await screen.findByRole("button", { name: "INC-0987 was useful" }),
    ).toHaveAttribute("aria-pressed", "true")
  })

  it("explains an empty result", async () => {
    vi.spyOn(apiClient, "getSimilarIncidents").mockResolvedValue({
      ...list,
      items: [],
    })
    renderSimilar()

    expect(await screen.findByText(/nothing similar/i)).toBeInTheDocument()
  })
})
