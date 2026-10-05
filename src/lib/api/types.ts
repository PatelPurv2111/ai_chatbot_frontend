export type HealthStatus = {
  service: string
  status: "ok" | "ready"
}

export type Ticket = {
  id: string
  subject: string
  status: string
  priority: string
  customer_id: string
  site_id: string
  category: string
  updated_at: string
  requester: string
  summary: string
}

export type TicketList = {
  items: Ticket[]
  total: number
  page: number
  page_size: number
  /** Counts across every accessible match, not only this page. */
  status_counts: Record<string, number>
}

export type TicketComment = { author: string; body: string; created_at: string }
export type TicketComments = { items: TicketComment[] }

export type Citation = {
  document_id: string
  title: string
  version: number
  page: number
  section: string | null
}

export type KnowledgeSearchResult = {
  citation: Citation
  snippet: string
  score: number
  classification: string
}

export type KnowledgeSearchResponse = {
  query: string
  /** Query terms to highlight in snippets. */
  terms: string[]
  results: KnowledgeSearchResult[]
}

export type KnowledgeDocument = {
  id: string
  title: string
  file_name: string
  version: number
  status: "ready" | "processing" | "failed" | string
  classification: string
  customer_id: string
  site_id: string
  owner: string | null
  page_count: number
  chunk_count: number
  updated_at: string
  error: string | null
}

export type KnowledgeDocumentList = { items: KnowledgeDocument[] }

export type TicketQuery = {
  query?: string
  status?: string
  priority?: string
  page?: number
  pageSize?: number
}

export type ToolStatus = "ok" | "not_found" | "invalid" | "denied" | "timeout" | "error"

export type ToolCallRecord = {
  id: string
  name: string
  arguments: Record<string, unknown>
  status: ToolStatus
  summary: string
  duration_ms: number
  /** Tickets this call returned: IDs the answer may link to. */
  ticket_ids: string[]
  /** Set when the call drafted a ticket change, so the UI can show it for review. */
  change_id?: string | null
}

export type ChatCitation = Citation & {
  /** The number the answer cites, as in "[2]". */
  source: number
  snippet: string
  classification: string
  /** False when the passage was retrieved but the answer did not cite it. */
  cited: boolean
}

export type ChatFeedback = { rating: "up" | "down"; note: string | null }

/** How an answer was produced: prompt version, model, timings, request ID. */
export type AnswerMeta = {
  prompt_version?: string
  model?: string
  rounds?: number
  duration_ms?: number
  request_id?: string | null
  [key: string]: unknown
}

export type ChatMessage = {
  id: string
  role: "user" | "assistant"
  content: string
  tool_calls: ToolCallRecord[]
  citations: ChatCitation[]
  model: string | null
  meta?: AnswerMeta
  /** The current user's own rating of this answer. */
  feedback?: ChatFeedback | null
  created_at: string
}

export type ChatSession = {
  id: string
  title: string
  created_at: string
  updated_at: string
}

export type ChatSessionList = { items: ChatSession[] }
export type ChatSessionDetail = ChatSession & { messages: ChatMessage[] }

export type SendMessageResponse = {
  session: ChatSession
  user_message: ChatMessage
  assistant_message: ChatMessage
}

export type ChatTool = { name: string; label: string; description: string }
export type ChatToolList = {
  model: string
  /** True when the model runs on the organisation's own server. */
  local: boolean
  prompt_version?: string
  items: ChatTool[]
}

/** Events of POST /chat/messages/stream, one JSON object per line. */
export type ChatStreamEvent =
  | { type: "session"; session_id: string }
  | {
      type: "tool_started"
      id: string
      name: string
      arguments: Record<string, unknown>
    }
  | { type: "tool_finished"; call: ToolCallRecord; citations: ChatCitation[] }
  | { type: "delta"; text: string }
  | { type: "reset" }
  | { type: "done"; response: SendMessageResponse }
  | { type: "error"; detail: string }

/** What a role may do with tickets of one category; each level includes the ones below. */
export type TicketAccess = "none" | "read" | "comment" | "work" | "manage"

export type Me = {
  subject: string
  username: string | null
  /** Set for accounts; development identities have none. */
  email: string | null
  roles: string[]
  customer_ids: string[]
  site_ids: string[]
  /** Knowledge classifications this user can read. */
  classifications: string[]
  /** Ticket category → access, e.g. { Network: "manage", Security: "read" }. */
  ticket_access: Record<string, TicketAccess>
  /** Account-wide permissions, e.g. "users.manage". */
  permissions: string[]
  auth_mode: "password" | "development"
}

export type SignedIn = {
  access_token: string
  token_type: "bearer"
  expires_at: string
  user: Me
}

export type RoleDefinition = {
  key: string
  label: string
  description: string
  /** Ticket category → access level. */
  tickets: Record<string, TicketAccess>
  /** Access to tickets of any category not listed. */
  other_tickets: TicketAccess
  permissions: string[]
  /** Roles it may create accounts for. */
  can_create: string[]
}

export type RoleCatalog = {
  categories: string[]
  levels: { key: TicketAccess; label: string; description: string }[]
  roles: RoleDefinition[]
}

export type Account = {
  id: string
  email: string
  display_name: string
  role: string
  customer_ids: string[]
  site_ids: string[]
  is_active: boolean
  /** Set while the account is locked after too many wrong passwords. */
  locked_until: string | null
  last_login_at: string | null
  created_at: string
  updated_at: string
  /** The signed-in administrator's own account. */
  is_me: boolean
}

export type AccountList = {
  /** Only the accounts the signed-in manager may manage. */
  items: Account[]
  /** Customers and sites to suggest in the form. */
  known_customer_ids: string[]
  known_site_ids: string[]
  /** Roles this manager may give out. */
  assignable_roles: string[]
  /** The customers and sites they may give out; `null` means any. */
  allowed_customer_ids: string[] | null
  allowed_site_ids: string[] | null
  password_min_length: number
}

export type AccountFields = {
  email: string
  display_name: string
  role: string
  customer_ids: string[]
  site_ids: string[]
}

export type AccountCreate = AccountFields & { password: string }
export type AccountUpdate = AccountFields & { is_active: boolean }

export type Readiness = {
  status: "ready" | "not_ready"
  services: Record<string, { status: "ok" | "unavailable" | "missing" | string }>
}

export type DevelopmentIdentity = {
  key: string
  /** Sign-in email of the seeded account (python -m app.auth seed-dev). */
  email: string
  username: string | null
  roles: string[]
  customer_ids: string[]
  site_ids: string[]
}

export type DevelopmentIdentityList = { items: DevelopmentIdentity[] }

export type SimilarIncident = {
  ticket: Ticket
  /** Similarity of the two tickets' text, 0–1. */
  score: number
  confidence: "high" | "medium" | "low"
  /** Computed by the backend from the tickets, e.g. "Same code: LNK-DOWN-17". */
  reasons: string[]
  /** This user's verdict on the suggestion, if given. */
  useful: boolean | null
}

export type SimilarIncidentList = {
  ticket_id: string
  items: SimilarIncident[]
  /** False until the similar-incidents index has been built. */
  indexed: boolean
}

/** Past tickets and articles matching a problem as it is being described. */
export type SuggestionResponse = {
  text: string
  /** Words to highlight in article snippets. */
  terms: string[]
  /** Resolved ones carry the fix; open ones mean it is already reported. */
  tickets: SimilarIncident[]
  /** Best passage per document. */
  articles: KnowledgeSearchResult[]
  /** False until the similar-incidents index has been built. */
  indexed: boolean
  /** Sources that failed; the rest are still returned. */
  unavailable: ("tickets" | "articles")[]
}

// --- Controlled ticket changes (Phase 11) -------------------------------------------

export type ChangeAction = "add_comment" | "set_status" | "set_priority"

export type ChangeStatus =
  | "draft"
  | "pending_approval"
  | "applying"
  | "applied"
  | "rejected"
  | "cancelled"
  | "expired"
  | "failed"

/** What the current user may do with this change right now. Decided by the backend. */
export type ChangePermissions = {
  confirm: boolean
  approve: boolean
  reject: boolean
  cancel: boolean
  retry: boolean
  revert: boolean
}

export type TicketChange = {
  id: string
  ticket_id: string
  ticket_subject: string
  customer_id: string
  site_id: string
  action: ChangeAction
  /** The comment text, or the new status or priority. */
  value: string
  /** The status or priority when it was drafted. */
  previous_value: string | null
  reason: string | null
  status: ChangeStatus
  requires_approval: boolean
  approver_roles: string[]
  created_by: string
  created_by_name: string | null
  /** "ui" or "assistant": where the draft came from. */
  created_via: string
  created_at: string
  updated_at: string
  submitted_at: string | null
  expires_at: string | null
  decided_by_name: string | null
  decided_at: string | null
  decision_note: string | null
  applied_at: string | null
  attempts: number
  error: string | null
  reverts_id: string | null
  reverted_by_id: string | null
  is_mine: boolean
  can: ChangePermissions
}

export type TicketChangeList = { items: TicketChange[]; total: number }

export type ChangeActionOption = {
  action: ChangeAction
  label: string
  description: string
  requires_approval: boolean
  reversible: boolean
  /** New status or priority values; empty for comments. */
  options: string[]
  /** Whether the current user may draft this action. */
  allowed: boolean
}

export type ChangePolicy = {
  /** False when ticket changes are switched off for the whole service. */
  enabled: boolean
  approval_hours: number
  actions: ChangeActionOption[]
  can_approve: boolean
  /** Set when the policy was asked for one ticket category. */
  access?: TicketAccess | null
}

export type ChangeDraft = {
  ticket_id: string
  action: ChangeAction
  value: string
  reason?: string
}
