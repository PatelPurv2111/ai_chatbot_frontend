"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AlertCircleIcon, HistoryIcon, PlusIcon } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useLayoutEffect, useRef, useState } from "react"

import { Composer } from "@/components/assistant/composer"
import { AnswerReveal } from "@/components/assistant/answer-reveal"
import { ConversationList } from "@/components/assistant/conversation-list"
import { EmptyState } from "@/components/assistant/empty-state"
import { MessageThread, type PendingTurn } from "@/components/assistant/message-thread"
import { BrandMark } from "@/components/brand"
import { TicketDetailSheet } from "@/components/tickets/ticket-detail-sheet"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { ApiError, apiClient } from "@/lib/api/client"
import { currentToken, displayName, useSession } from "@/lib/auth/session"
import type {
  ChatFeedback,
  ChatSessionDetail,
  ChatStreamEvent,
  SendMessageResponse,
} from "@/lib/api/types"

const sessionsKey = ["chat", "sessions"] as const
const sessionKey = (id: string) => ["chat", "session", id] as const

/** Applies one stream event to the answer being written. */
export function applyStreamEvent(turn: PendingTurn, event: ChatStreamEvent): PendingTurn {
  switch (event.type) {
    case "tool_started":
      return {
        ...turn,
        calls: [
          ...turn.calls,
          { id: event.id, name: event.name, arguments: event.arguments },
        ],
      }
    case "tool_finished":
      return {
        ...turn,
        citations: event.citations,
        calls: turn.calls.map((call) =>
          call.id === event.call.id ? { ...call, record: event.call } : call,
        ),
      }
    case "delta":
      return { ...turn, text: turn.text + event.text }
    case "reset":
      return { ...turn, text: "" }
    default:
      return turn
  }
}

function friendlyError(error: unknown) {
  if (error instanceof ApiError) return error.message
  return "Could not reach the assistant. Check that the API is running, then try again."
}

export function AssistantWorkspace() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  // A conversation created in this tab is shown at once, before the URL catches up.
  const [createdId, setCreatedId] = useState<string | null>(null)
  const sessionId = searchParams.get("c") ?? createdId
  const queryClient = useQueryClient()
  const auth = useSession()
  const name = auth.status === "signed-in" ? displayName(auth.user) : undefined

  // Handed over from Get help (?ask=): filled in, not sent, so it can be edited.
  const [draft, setDraft] = useState(() => searchParams.get("ask") ?? "")
  const [pending, setPending] = useState<PendingTurn | null>(null)
  const [openTicket, setOpenTicket] = useState<string | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const sequenceRef = useRef(0)
  const activeRef = useRef<{
    id: number
    sessionId: string | null
    reveal: AnswerReveal
    response?: SendMessageResponse
    completedAt?: number
  } | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  // Follow new text only while the reader is at the bottom of the thread.
  const pinnedRef = useRef(true)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const tools = useQuery({
    queryKey: ["chat", "tools"],
    queryFn: ({ signal }) => apiClient.getChatTools(signal),
    staleTime: 10 * 60_000,
  })
  const sessions = useQuery({
    queryKey: sessionsKey,
    queryFn: ({ signal }) => apiClient.getChatSessions(signal),
  })
  const session = useQuery({
    queryKey: sessionKey(sessionId ?? ""),
    queryFn: ({ signal }) => apiClient.getChatSession(sessionId!, signal),
    enabled: sessionId !== null,
    staleTime: Infinity, // only this tab changes it, via setQueryData below
  })

  function selectSession(id: string | null) {
    activeRef.current?.reveal.cancel()
    activeRef.current = null
    abortRef.current?.abort()
    setPending(null)
    setCreatedId(null)
    setHistoryOpen(false)
    router.push(id ? `${pathname}?c=${id}` : pathname, { scroll: false })
  }

  function commitResponse(id: number) {
    const active = activeRef.current
    if (!active || active.id !== id || !active.response) return
    const response = active.response
    if (active.completedAt !== undefined && typeof performance.measure === "function") {
      // Local presentation measurement; backend duration_ms stays unchanged.
      performance.measure("atlas.answer.presentation", {
        start: active.completedAt,
        end: performance.now(),
      })
    }
    active.reveal.cancel()
    activeRef.current = null
    const conversationId = response.session.id
    queryClient.setQueryData<ChatSessionDetail>(
      sessionKey(conversationId),
      (current) => ({
        ...response.session,
        messages: [
          ...(current?.messages ?? []).filter(
            (m) =>
              m.id !== response.user_message.id && m.id !== response.assistant_message.id,
          ),
          response.user_message,
          response.assistant_message,
        ],
      }),
    )
    void queryClient.invalidateQueries({ queryKey: sessionsKey })
    setPending(null)
    setCreatedId(conversationId)
    if (conversationId !== active.sessionId)
      router.replace(`${pathname}?c=${conversationId}`, { scroll: false })
  }

  const send = useMutation({
    mutationFn: ({
      question,
      signal,
      turnId,
      conversationId,
    }: {
      question: string
      signal: AbortSignal
      turnId: number
      conversationId: string | null
    }) =>
      apiClient.streamChatMessage(
        question,
        conversationId,
        (event) => {
          const active = activeRef.current
          if (!active || active.id !== turnId) return
          if (event.type === "delta") active.reveal.append(event.text)
          else if (event.type === "reset") active.reveal.reset()
          else setPending((turn) => turn && applyStreamEvent(turn, event))
        },
        signal,
      ),
    onSuccess: (response: SendMessageResponse, { turnId }) => {
      const active = activeRef.current
      if (!active || active.id !== turnId) return
      active.response = response
      active.completedAt = performance.now()
      setPending(
        (turn) =>
          turn && {
            ...turn,
            networkComplete: true,
            citations: response.assistant_message.citations,
            calls: response.assistant_message.tool_calls.map((record) => ({
              id: record.id,
              name: record.name,
              arguments: record.arguments,
              record,
            })),
          },
      )
      active.reveal.finish(response.assistant_message.content)
    },
    onError: (error, { question, turnId }) => {
      const active = activeRef.current
      if (!active || active.id !== turnId) return
      active.reveal.cancel()
      activeRef.current = null
      if (error instanceof DOMException && error.name === "AbortError") {
        // Stopped by the user: hand the question back for editing.
        setPending(null)
        setDraft(question)
        inputRef.current?.focus()
        return
      }
      setPending((turn) => turn && { ...turn, error: friendlyError(error) })
    },
  })

  function ask(question: string) {
    const trimmed = question.trim()
    if (!trimmed || send.isPending) return
    const conversationId = activeRef.current?.response?.session.id ?? sessionId
    if (activeRef.current?.response) activeRef.current.reveal.flush()
    const controller = new AbortController()
    const turnId = ++sequenceRef.current
    const reveal = new AnswerReveal(
      (text) => {
        if (activeRef.current?.id === turnId)
          setPending((turn) => turn && { ...turn, text })
      },
      () => commitResponse(turnId),
    )
    activeRef.current = { id: turnId, sessionId: conversationId, reveal }
    reveal.setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    abortRef.current = controller
    setPending({
      question: trimmed,
      startedAt: Date.now(),
      calls: [],
      text: "",
      citations: [],
    })
    pinnedRef.current = true
    setDraft("")
    send.mutate({ question: trimmed, signal: controller.signal, turnId, conversationId })
  }

  const retry = () => pending && ask(pending.question)
  const stop = () => abortRef.current?.abort()

  // Save a rating and show it at once in the open conversation.
  async function rateAnswer(messageId: string, feedback: ChatFeedback | null) {
    await apiClient.rateAnswer(messageId, feedback)
    if (!sessionId) return
    queryClient.setQueryData<ChatSessionDetail>(
      sessionKey(sessionId),
      (current) =>
        current && {
          ...current,
          messages: current.messages.map((message) =>
            message.id === messageId ? { ...message, feedback } : message,
          ),
        },
    )
  }

  async function deleteSession(id: string) {
    await apiClient.deleteChatSession(id)
    queryClient.removeQueries({ queryKey: sessionKey(id) })
    await queryClient.invalidateQueries({ queryKey: sessionsKey })
    if (id === sessionId) selectSession(null)
  }

  // Abort an in-flight answer when leaving the page.
  useEffect(
    () => () => {
      activeRef.current?.reveal.cancel()
      activeRef.current = null
      abortRef.current?.abort()
    },
    [],
  )

  const identityToken = currentToken()
  useEffect(() => {
    // Includes logout and switching accounts, even when the page stays mounted.
    return () => {
      activeRef.current?.reveal.cancel()
      activeRef.current = null
      abortRef.current?.abort()
      setPending(null)
    }
  }, [identityToken])

  useEffect(() => {
    if (activeRef.current && activeRef.current.sessionId !== sessionId) {
      activeRef.current.reveal.cancel()
      activeRef.current = null
      abortRef.current?.abort()
      setPending(null)
    }
  }, [sessionId])

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const change = () => activeRef.current?.reveal.setReducedMotion(media.matches)
    media.addEventListener("change", change)
    return () => media.removeEventListener("change", change)
  }, [])

  // Keep the newest turn in view as questions and answers arrive, unless the
  // reader has scrolled up to read something earlier.
  const messageCount = session.data?.messages.length ?? 0
  const streamed = (pending?.text.length ?? 0) + (pending?.calls.length ?? 0)
  useLayoutEffect(() => {
    const element = scrollRef.current
    if (element && pinnedRef.current) element.scrollTo({ top: element.scrollHeight })
  }, [messageCount, pending?.question, pending?.error, streamed])

  function onThreadScroll() {
    const element = scrollRef.current
    if (!element) return
    pinnedRef.current =
      element.scrollHeight - element.scrollTop - element.clientHeight < 80
  }

  useEffect(() => {
    inputRef.current?.focus()
  }, [sessionId])

  const messages = sessionId ? (session.data?.messages ?? []) : []
  const showEmpty = !sessionId && !pending
  const missing =
    session.isError && session.error instanceof ApiError && session.error.status === 404

  const list = (
    <ConversationList
      sessions={sessions.data?.items}
      loading={sessions.isPending}
      error={sessions.isError ? friendlyError(sessions.error) : undefined}
      activeId={sessionId}
      onSelect={selectSession}
      onNew={() => selectSession(null)}
      onDelete={deleteSession}
    />
  )

  return (
    <div className="flex h-[calc(100svh-3.5rem)] min-h-0 max-w-full min-w-0">
      <aside className="hidden w-72 shrink-0 border-r bg-sidebar/60 lg:block">
        {list}
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b px-4 py-2 lg:hidden">
          <Button size="sm" variant="ghost" onClick={() => setHistoryOpen(true)}>
            <HistoryIcon data-icon="inline-start" />
            History
          </Button>
          <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
            {session.data?.title ?? (sessionId ? "" : "New conversation")}
          </p>
          {sessionId && (
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="New conversation"
              onClick={() => selectSession(null)}
            >
              <PlusIcon />
            </Button>
          )}
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden select-none"
          >
            <div className="relative flex items-center justify-center opacity-[0.06] dark:opacity-[0.14] dark:brightness-125 dark:saturate-150">
              <BrandMark className="size-72 md:size-88" />
            </div>
          </div>
          <div
            ref={scrollRef}
            onScroll={onThreadScroll}
            className="relative z-10 min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-x-none"
          >
            <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-6 md:px-8 md:py-10">
              {showEmpty ? (
                <EmptyState name={name} tools={tools.data} onPick={ask} />
              ) : missing ? (
                <div className="m-auto flex max-w-sm flex-col items-center gap-3 text-center">
                  <AlertCircleIcon className="size-6 text-muted-foreground" />
                  <p className="font-medium">This conversation is not available</p>
                  <p className="text-sm text-muted-foreground">
                    It may have been deleted, or it belongs to someone else.
                  </p>
                  <Button variant="outline" size="sm" onClick={() => selectSession(null)}>
                    Start a new one
                  </Button>
                </div>
              ) : sessionId && session.isPending ? (
                <div className="space-y-8" aria-busy>
                  {[0, 1].map((index) => (
                    <div key={index} className="space-y-3">
                      <Skeleton className="h-5 w-2/3" />
                      <Skeleton className="h-24 w-full" />
                    </div>
                  ))}
                </div>
              ) : session.isError ? (
                <p role="alert" className="text-sm text-destructive">
                  {friendlyError(session.error)}
                </p>
              ) : (
                <MessageThread
                  messages={messages}
                  pending={pending}
                  initial={name?.charAt(0) ?? "Y"}
                  onOpenTicket={setOpenTicket}
                  onRetry={retry}
                  onRate={rateAnswer}
                />
              )}
            </div>
          </div>
        </div>

        <div className="border-t bg-background/95 px-4 pt-3 pb-4 backdrop-blur md:px-8">
          <div className="mx-auto w-full max-w-3xl space-y-2">
            <Composer
              ref={inputRef}
              value={draft}
              onChange={setDraft}
              onSubmit={() => ask(draft)}
              onStop={stop}
              busy={send.isPending}
              revealing={!!pending?.networkComplete}
              onReveal={() => activeRef.current?.reveal.flush()}
            />
            <p className="text-center text-[0.72rem] text-muted-foreground">
              Answers can be wrong. Check the cited source before acting on a procedure.
            </p>
          </div>
        </div>
      </section>

      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent
          side="right"
          className="p-0 pt-10"
          style={{ width: "20rem", maxWidth: "100vw" }}
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Conversations</SheetTitle>
            <SheetDescription>Your earlier questions</SheetDescription>
          </SheetHeader>
          {list}
        </SheetContent>
      </Sheet>

      <TicketDetailSheet ticketId={openTicket} onClose={() => setOpenTicket(null)} />
    </div>
  )
}
