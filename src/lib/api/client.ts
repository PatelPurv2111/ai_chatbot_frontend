import type {
  Account,
  AccountCreate,
  AccountList,
  AccountUpdate,
  ChangeDraft,
  ChangePolicy,
  ChatSessionDetail,
  ChatStreamEvent,
  ChatFeedback,
  ChatSessionList,
  ChatToolList,
  HealthStatus,
  Me,
  Readiness,
  RoleCatalog,
  SignedIn,
  KnowledgeDocumentList,
  KnowledgeSearchResponse,
  SendMessageResponse,
  SimilarIncidentList,
  SuggestionResponse,
  Ticket,
  TicketChange,
  TicketChangeList,
  TicketComments,
  TicketList,
  TicketQuery,
} from "@/lib/api/types"
import { currentToken, signOut } from "@/lib/auth/session"

const apiBaseUrl = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000/api/v1"
).replace(/\/+$/, "")
const apiOrigin = new URL(apiBaseUrl).origin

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
    const body = (await response.json()) as { detail?: unknown; message?: unknown }
    if (typeof body.detail === "string") return body.detail
    if (typeof body.message === "string") return body.message
    if (Array.isArray(body.detail) && body.detail.length > 0) {
      // Standardize FastAPI / Pydantic validation error lists:
      // e.g. [{ loc: ["body", "email"], msg: "value is not a valid email address" }]
      const first = body.detail[0] as { loc?: unknown[]; msg?: string }
      if (typeof first?.msg === "string") {
        const field = Array.isArray(first.loc) && first.loc.length > 0
          ? String(first.loc[first.loc.length - 1])
          : null
        return field ? `${field}: ${first.msg}` : first.msg
      }
    }
  } catch {
    // Non-JSON error body; fall through to the generic message.
  }
  return "The API request could not be completed."
}

async function request(
  url: string,
  init: RequestInit = {},
  extraHeaders: Record<string, string> = {},
): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json", ...extraHeaders }
  if (init.body) headers["Content-Type"] = "application/json"
  const token = currentToken()
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(url, { ...init, headers })
  // The session ended (expired, signed out elsewhere, account disabled): back to
  // the login page. A 401 from the login form itself carries no token.
  if (response.status === 401 && token) signOut()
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

async function putJson<T>(url: string, body: unknown): Promise<T> {
  const response = await request(url, { method: "PUT", body: JSON.stringify(body) })
  return response.json() as Promise<T>
}

const userUrl = (userId: string) => `${apiBaseUrl}/users/${encodeURIComponent(userId)}`

const ticketUrl = (ticketId: string) =>
  `${apiBaseUrl}/tickets/${encodeURIComponent(ticketId)}`

const changeUrl = (changeId: string) =>
  `${apiBaseUrl}/changes/${encodeURIComponent(changeId)}`

/** One step on a change: confirm, approve, reject, cancel, retry or revert. */
async function changeStep(
  changeId: string,
  step: string,
  body: unknown = {},
): Promise<TicketChange> {
  const response = await request(`${changeUrl(changeId)}/${step}`, {
    method: "POST",
    body: JSON.stringify(body),
  })
  return response.json() as Promise<TicketChange>
}

const chatSessionUrl = (sessionId: string) =>
  `${apiBaseUrl}/chat/sessions/${encodeURIComponent(sessionId)}`

/**
 * Reads the NDJSON answer stream, calling ``onEvent`` for each event, and
 * resolves with the stored turn. Errors before streaming arrive as HTTP statuses;
 * errors after it starts arrive as an ``error`` event.
 */
async function streamChat(
  content: string,
  sessionId: string | null,
  onEvent: (event: ChatStreamEvent) => void,
  signal?: AbortSignal,
): Promise<SendMessageResponse> {
  const response = await request(`${apiBaseUrl}/chat/messages/stream`, {
    method: "POST",
    body: JSON.stringify(sessionId ? { content, session_id: sessionId } : { content }),
    signal,
  })
  if (!response.body) throw new ApiError("Streaming is not supported here.", 500)

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ""
  for (;;) {
    const { value, done } = await reader.read()
    if (value) buffer += value
    const lines = buffer.split("\n")
    buffer = done ? "" : (lines.pop() ?? "")
    for (const line of lines) {
      if (!line.trim()) continue
      const event = JSON.parse(line) as ChatStreamEvent
      if (event.type === "error") throw new ApiError(event.detail, 503)
      onEvent(event)
      if (event.type === "done") return event.response
    }
    if (done) break
  }
  throw new ApiError("The answer was cut off. Try again.", 502)
}

export const apiClient = {
  /** Exchanges an email and password for a token. Does not store it. */
  login: (email: string, password: string) =>
    postJson<SignedIn>(`${apiBaseUrl}/auth/login`, { email, password }),
  /** Ends every session of the signed-in user, on every device. */
  logout: async () => {
    await request(`${apiBaseUrl}/auth/logout`, { method: "POST" })
  },
  /** Returns a fresh token: the old one, and every other session, stop working. */
  changePassword: (currentPassword: string, newPassword: string) =>
    postJson<SignedIn>(`${apiBaseUrl}/auth/password`, {
      current_password: currentPassword,
      new_password: newPassword,
    }),
  getRoles: (signal?: AbortSignal) =>
    getJson<RoleCatalog>(`${apiBaseUrl}/auth/roles`, signal),
  getUsers: (signal?: AbortSignal) => getJson<AccountList>(`${apiBaseUrl}/users`, signal),
  createUser: (account: AccountCreate) =>
    postJson<Account>(`${apiBaseUrl}/users`, account),
  updateUser: (userId: string, account: AccountUpdate) =>
    putJson<Account>(userUrl(userId), account),
  resetUserPassword: (userId: string, password: string) =>
    postJson<Account>(`${userUrl(userId)}/password`, { password }),
  unlockUser: (userId: string) => postJson<Account>(`${userUrl(userId)}/unlock`, {}),
  getUserAssignedTickets: (userId: string, signal?: AbortSignal) =>
    getJson<{
      ticket_ids: string[]
      reassign_targets: Array<{ id: string; display_name: string; role: string }>
    }>(`${userUrl(userId)}/assigned-tickets`, signal),
  deleteUser: async (userId: string, reassignTo?: string, reason?: string) => {
    const params = new URLSearchParams()
    if (reassignTo) params.set("reassign_to", reassignTo)
    if (reason) params.set("reason", reason)
    const qs = params.toString()
    await request(qs ? `${userUrl(userId)}?${qs}` : userUrl(userId), { method: "DELETE" })
  },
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
  getSimilarIncidents: (ticketId: string, signal?: AbortSignal) =>
    getJson<SimilarIncidentList>(`${ticketUrl(ticketId)}/similar`, signal),
  rateSimilarIncident: async (ticketId: string, suggestedId: string, useful: boolean) => {
    await request(
      `${ticketUrl(ticketId)}/similar/${encodeURIComponent(suggestedId)}/feedback`,
      { method: "PUT", body: JSON.stringify({ useful }) },
    )
  },
  /** Past tickets and articles for a problem still being described. */
  getSuggestions: (text: string, signal?: AbortSignal) =>
    postJson<SuggestionResponse>(`${apiBaseUrl}/suggestions`, { text }, signal),
  /** With a category: what this user may do on tickets of that category. */
  getChangePolicy: (category?: string, signal?: AbortSignal) =>
    getJson<ChangePolicy>(
      `${apiBaseUrl}/changes/policy${category ? `?${new URLSearchParams({ category })}` : ""}`,
      signal,
    ),
  getChanges: (openOnly: boolean, signal?: AbortSignal) =>
    getJson<TicketChangeList>(
      `${apiBaseUrl}/changes${openOnly ? "?open_only=true" : ""}`,
      signal,
    ),
  getTicketChanges: (ticketId: string, signal?: AbortSignal) =>
    getJson<TicketChangeList>(`${ticketUrl(ticketId)}/changes`, signal),
  getChange: (changeId: string, signal?: AbortSignal) =>
    getJson<TicketChange>(changeUrl(changeId), signal),
  /**
   * Drafts a change. Nothing is written to the ticket until it is confirmed.
   * ``key`` makes a resend safe: the same key returns the first draft.
   */
  draftChange: async (draft: ChangeDraft, key: string): Promise<TicketChange> => {
    const response = await request(
      `${apiBaseUrl}/changes`,
      { method: "POST", body: JSON.stringify(draft) },
      { "Idempotency-Key": key },
    )
    return response.json() as Promise<TicketChange>
  },
  confirmChange: (changeId: string) => changeStep(changeId, "confirm", { confirm: true }),
  approveChange: (changeId: string, note?: string) =>
    changeStep(changeId, "approve", { confirm: true, note: note || null }),
  rejectChange: (changeId: string, note: string) =>
    changeStep(changeId, "reject", { note }),
  cancelChange: (changeId: string) => changeStep(changeId, "cancel"),
  retryChange: (changeId: string) => changeStep(changeId, "retry"),
  revertChange: (changeId: string, reason?: string) =>
    changeStep(changeId, "revert", { reason: reason || null }),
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
  streamChatMessage: streamChat,
  rateAnswer: async (messageId: string, feedback: ChatFeedback | null) => {
    const url = `${apiBaseUrl}/chat/messages/${encodeURIComponent(messageId)}/feedback`
    if (feedback === null) {
      await request(url, { method: "DELETE" })
      return
    }
    await request(url, { method: "PUT", body: JSON.stringify(feedback) })
  },
  getMe: (signal?: AbortSignal) => getJson<Me>(`${apiBaseUrl}/me`, signal),
  /** Resolves on 503 too: a not-ready report still lists each service. */
  getReadiness: async (signal?: AbortSignal): Promise<Readiness> => {
    const response = await fetch(`${apiOrigin}/health/ready`, {
      headers: { Accept: "application/json" },
      signal,
    })
    if (response.status !== 200 && response.status !== 503) {
      throw new ApiError(await errorMessage(response), response.status)
    }
    return response.json() as Promise<Readiness>
  },
  getDocumentFile: async (documentId: string, signal?: AbortSignal) => {
    const url = `${apiBaseUrl}/knowledge/documents/${encodeURIComponent(documentId)}/file`
    return (await request(url, { signal })).blob()
  },
}
