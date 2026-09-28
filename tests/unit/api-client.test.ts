import { describe, expect, it, vi } from "vitest"

import { apiClient, ApiError, ticketsUrl } from "@/lib/api/client"

function mockFetch(body: unknown, status = 200) {
  return vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(JSON.stringify(body), { status }))
}

describe("ticketsUrl", () => {
  it("keeps the API path from the base URL and omits empty filters", () => {
    expect(ticketsUrl({})).toBe("http://api.test/api/v1/tickets")
    expect(ticketsUrl({ query: "vpn", status: "", page: 2, pageSize: 10 })).toBe(
      "http://api.test/api/v1/tickets?query=vpn&page=2&page_size=10",
    )
  })

  it("maps status to the backend's ticket_status parameter", () => {
    expect(ticketsUrl({ status: "In progress" })).toContain("ticket_status=In+progress")
  })
})

describe("apiClient", () => {
  it("sends the development user header", async () => {
    const fetch = mockFetch({ items: [] })

    await apiClient.getTicketComments("INC-1")

    const [, init] = fetch.mock.calls[0]
    expect((init?.headers as Record<string, string>)["X-Development-User"]).toBe("nikunj")
  })

  it("encodes ticket IDs in the path", async () => {
    const fetch = mockFetch({})

    await apiClient.getTicket("../admin?x=1")

    expect(fetch.mock.calls[0][0]).toBe(
      "http://api.test/api/v1/tickets/..%2Fadmin%3Fx%3D1",
    )
  })

  it("surfaces the backend's error detail", async () => {
    mockFetch({ detail: "Ticket not found" }, 404)

    const error = await apiClient.getTicket("INC-0").catch((caught) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 404, message: "Ticket not found" })
  })
})
