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
}

export type ChatCitation = Citation & {
  /** The number the answer cites, as in "[2]". */
  source: number
  snippet: string
  classification: string
  /** False when the passage was retrieved but the answer did not cite it. */
  cited: boolean
}

export type ChatMessage = {
  id: string
  role: "user" | "assistant"
  content: string
  tool_calls: ToolCallRecord[]
  citations: ChatCitation[]
  model: string | null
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
export type ChatToolList = { model: string; items: ChatTool[] }
