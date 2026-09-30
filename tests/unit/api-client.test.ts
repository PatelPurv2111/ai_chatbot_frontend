import { describe, expect, it, vi } from "vitest"

import { apiClient, ApiError, ticketsUrl } from "@/lib/api/client"
import { currentUser, signOut } from "@/lib/auth/session"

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

  it("sends no identity when signed out", async () => {
    signOut()
    const fetch = mockFetch({ items: [] })

    await apiClient.getTicketComments("INC-1")

    const [, init] = fetch.mock.calls[0]
    expect(init?.headers as Record<string, string>).not.toHaveProperty(
      "X-Development-User",
    )
  })

  it("signs out when the backend rejects the identity", async () => {
    mockFetch({ detail: "Unknown development user" }, 401)

    await apiClient.getMe().catch(() => {})

    expect(currentUser()).toBeNull()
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

function ndjsonResponse(chunks: string[]) {
  const encoder = new TextEncoder()
  const body = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      controller.close()
    },
  })
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson" } })
}

describe("streamChatMessage", () => {
  it("parses events split across chunks and resolves with the stored turn", async () => {
    const done = { type: "done", response: { session: { id: "s1" } } }
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      ndjsonResponse([
        '{"type":"session","session_id":"s1"}\n{"type":"del',
        'ta","text":"Hi"}\n',
        JSON.stringify(done) + "\n",
      ]),
    )
    const events: string[] = []

    const result = await apiClient.streamChatMessage("hi", null, (event) =>
      events.push(event.type),
    )

    expect(events).toEqual(["session", "delta", "done"])
    expect(result).toEqual(done.response)
  })

  it("turns an error event into an ApiError with the safe message", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      ndjsonResponse([
        '{"type":"error","detail":"The assistant model is not responding."}\n',
      ]),
    )

    await expect(apiClient.streamChatMessage("hi", null, () => {})).rejects.toThrow(
      new ApiError("The assistant model is not responding.", 503),
    )
  })

  it("reports a stream that ends without an answer", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      ndjsonResponse(['{"type":"delta","text":"Hal"}\n']),
    )

    await expect(apiClient.streamChatMessage("hi", null, () => {})).rejects.toThrow(
      /cut off/,
    )
  })
})
