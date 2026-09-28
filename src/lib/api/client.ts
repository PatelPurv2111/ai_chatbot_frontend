import type {
  ChatSessionDetail,
  ChatSessionList,
  ChatToolList,
  HealthStatus,
  KnowledgeDocumentList,
  KnowledgeSearchResponse,
  SendMessageResponse,
  Ticket,
  TicketComments,
  TicketList,
  TicketQuery,
} from "@/lib/api/types"

const apiBaseUrl = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000/api/v1"
).replace(/\/+$/, "")
const apiOrigin = new URL(apiBaseUrl).origin

// Development only: the backend accepts this header just when APP_ENV=development.
// Replaced by the OIDC bearer token once company login is connected (Phase 4).
const developmentUser = process.env.NEXT_PUBLIC_DEV_USER

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message)
    this.name = "ApiError"
  }
}

async function errorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: unknown }
    if (typeof body.detail === "string") return body.detail
  } catch {
    // Non-JSON error body; fall through to the generic message.
  }
  return "The API request could not be completed."
}

async function request(url: string, init: RequestInit = {}): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json" }
  if (init.body) headers["Content-Type"] = "application/json"
  if (developmentUser) headers["X-Development-User"] = developmentUser

  const response = await fetch(url, { ...init, headers })
  if (!response.ok) {
    throw new ApiError(await errorMessage(response), response.status)
  }
  return response
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  return (await request(url, { signal })).json() as Promise<T>
}

async function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const response = await request(url, {
    method: "POST",
    body: JSON.stringify(body),
    signal,
  })
  return response.json() as Promise<T>
}

export function ticketsUrl({ query, status, priority, page, pageSize }: TicketQuery) {
  const params = new URLSearchParams()
  if (query) params.set("query", query)
  if (status) params.set("ticket_status", status)
  if (priority) params.set("priority", priority)
  if (page) params.set("page", String(page))
  if (pageSize) params.set("page_size", String(pageSize))
  const search = params.toString()
  return `${apiBaseUrl}/tickets${search ? `?${search}` : ""}`
}

const ticketUrl = (ticketId: string) =>
  `${apiBaseUrl}/tickets/${encodeURIComponent(ticketId)}`

const chatSessionUrl = (sessionId: string) =>
  `${apiBaseUrl}/chat/sessions/${encodeURIComponent(sessionId)}`

export const apiClient = {
  getLiveHealth: (signal?: AbortSignal) =>
    getJson<HealthStatus>(`${apiOrigin}/health/live`, signal),
  getReadyHealth: (signal?: AbortSignal) =>
    getJson<HealthStatus>(`${apiOrigin}/health/ready`, signal),
  getTickets: (query: TicketQuery, signal?: AbortSignal) =>
    getJson<TicketList>(ticketsUrl(query), signal),
  getTicket: (ticketId: string, signal?: AbortSignal) =>
    getJson<Ticket>(ticketUrl(ticketId), signal),
  getTicketComments: (ticketId: string, signal?: AbortSignal) =>
    getJson<TicketComments>(`${ticketUrl(ticketId)}/comments`, signal),
  searchKnowledge: (query: string, limit = 8, signal?: AbortSignal) =>
    getJson<KnowledgeSearchResponse>(
      `${apiBaseUrl}/knowledge/search?${new URLSearchParams({ q: query, limit: String(limit) })}`,
      signal,
    ),
  getKnowledgeDocuments: (signal?: AbortSignal) =>
    getJson<KnowledgeDocumentList>(`${apiBaseUrl}/knowledge/documents`, signal),
  getChatTools: (signal?: AbortSignal) =>
    getJson<ChatToolList>(`${apiBaseUrl}/chat/tools`, signal),
  getChatSessions: (signal?: AbortSignal) =>
    getJson<ChatSessionList>(`${apiBaseUrl}/chat/sessions`, signal),
  getChatSession: (sessionId: string, signal?: AbortSignal) =>
    getJson<ChatSessionDetail>(chatSessionUrl(sessionId), signal),
  deleteChatSession: async (sessionId: string) => {
    await request(chatSessionUrl(sessionId), { method: "DELETE" })
  },
  /** Omit ``sessionId`` to start a new conversation. */
  sendChatMessage: (content: string, sessionId: string | null, signal?: AbortSignal) =>
    postJson<SendMessageResponse>(
      `${apiBaseUrl}/chat/messages`,
      sessionId ? { content, session_id: sessionId } : { content },
      signal,
    ),
}
