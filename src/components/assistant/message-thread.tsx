"use client"

import { format } from "date-fns"
import { AlertCircleIcon, CheckIcon, CopyIcon, RotateCcwIcon } from "lucide-react"
import { memo, useMemo, useState } from "react"

import { AnswerFeedback, type RateAnswer } from "@/components/assistant/answer-feedback"
import { AnswerText } from "@/components/assistant/answer-text"
import { SourceList, focusSource } from "@/components/assistant/source-list"
import { LiveToolList, ToolTrail, type LiveCall } from "@/components/assistant/tool-trail"
import { DraftedChanges } from "@/components/changes/drafted-changes"
import { WorkingIndicator } from "@/components/assistant/working-indicator"
import { BrandMark } from "@/components/brand"
import { Button } from "@/components/ui/button"
import type { ChatCitation, ChatMessage } from "@/lib/api/types"
import { cn } from "@/lib/utils"

const time = (value: string | number) => format(new Date(value), "HH:mm")

/** The company mark as the assistant's avatar; glows while an answer is written. */
function AssistantMark({ working = false }: { working?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-lg border bg-card shadow-xs transition-shadow",
        working &&
          "animate-pulse border-brand-green/40 ring-3 ring-brand-green/15 motion-reduce:animate-none",
      )}
    >
      <BrandMark className="size-5" />
    </span>
  )
}

function UserMark({ initial }: { initial: string }) {
  return (
    <span
      aria-hidden
      className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/12 text-[0.7rem] font-semibold text-primary uppercase ring-1 ring-primary/20"
    >
      {initial}
    </span>
  )
}

function Question({
  content,
  at,
  initial,
  optimistic = false,
}: {
  content: string
  at: string | number
  initial: string
  optimistic?: boolean
}) {
  return (
    <div className={cn("flex gap-3", optimistic && "animate-in duration-200 fade-in")}>
      <UserMark initial={initial} />
      <div className="min-w-0 flex-1 pt-0.5">
        <p
          className={cn(
            "text-[0.95rem] leading-6 font-medium [overflow-wrap:anywhere] whitespace-pre-wrap text-foreground",
            optimistic && "opacity-95",
          )}
        >
          {content}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          You · {time(at)}
          {optimistic && (
            <span className="ml-2 inline-flex items-center gap-1 font-normal text-muted-foreground/75">
              <span className="size-1.5 animate-pulse rounded-full bg-brand-green" />
              Sending
            </span>
          )}
        </p>
      </div>
    </div>
  )
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      size="icon-xs"
      variant="ghost"
      aria-label={copied ? "Copied" : "Copy answer"}
      className="text-muted-foreground"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setCopied(true)
          window.setTimeout(() => setCopied(false), 1500)
        } catch {
          // Clipboard blocked (e.g. insecure origin); nothing useful to show.
        }
      }}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
    </Button>
  )
}

const Answer = memo(function Answer({
  message,
  onOpenTicket,
  onRate,
}: {
  message: ChatMessage
  onOpenTicket: (ticketId: string) => void
  onRate: RateAnswer
}) {
  const citations = useMemo(
    () => new Map(message.citations.map((citation) => [citation.source, citation])),
    [message.citations],
  )
  const tickets = useMemo(
    () => new Set(message.tool_calls.flatMap((call) => call.ticket_ids)),
    [message.tool_calls],
  )

  return (
    <div className="flex gap-3">
      <AssistantMark />
      <div className="min-w-0 flex-1 space-y-3">
        <ToolTrail calls={message.tool_calls} />
        <AnswerText
          content={message.content}
          citations={citations}
          tickets={tickets}
          onCite={(source) => focusSource(message.id, source)}
          onOpenTicket={onOpenTicket}
        />
        <SourceList citations={message.citations} messageId={message.id} />
        <DraftedChanges calls={message.tool_calls} />
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <span>
            Assistant · {time(message.created_at)}
            {message.model && <span className="font-mono"> · {message.model}</span>}
          </span>
          <CopyButton text={message.content} />
        </div>
        <AnswerFeedback message={message} onRate={onRate} />
      </div>
    </div>
  )
})

export type PendingTurn = {
  networkComplete?: boolean
  question: string
  startedAt: number
  error?: string
  /** Lookups so far, in order; each gains a record when it finishes. */
  calls: LiveCall[]
  /** Answer text streamed so far. */
  text: string
  citations: ChatCitation[]
}

function Caret() {
  return (
    <span
      aria-hidden
      className="ml-0.5 inline-block h-[1.05em] w-[0.5ch] translate-y-[0.18em] animate-pulse rounded-[1px] bg-primary/70 motion-reduce:animate-none"
    />
  )
}

/**
 * Says "answer ready" once, when a turn finishes. The streamed text itself is not
 * a live region: announcing each token would talk over the reader for a minute.
 */
function AnswerReady({
  messages,
  pending,
}: {
  messages: ChatMessage[]
  pending: PendingTurn | null
}) {
  const last = messages[messages.length - 1]
  const ready = !pending && last?.role === "assistant"
  return (
    <p role="status" aria-live="polite" className="sr-only">
      {ready ? "Answer ready." : ""}
    </p>
  )
}

function StreamingAnswer({
  pending,
  onOpenTicket,
}: {
  pending: PendingTurn
  onOpenTicket: (ticketId: string) => void
}) {
  const citations = new Map(pending.citations.map((c) => [c.source, c]))
  const tickets = new Set(pending.calls.flatMap((call) => call.record?.ticket_ids ?? []))
  return (
    <div className="space-y-3" aria-busy>
      {!pending.text && <WorkingIndicator startedAt={pending.startedAt} />}
      <LiveToolList calls={pending.calls} />
      {pending.text && (
        <AnswerText
          content={pending.text}
          animateStructured
          citations={citations}
          tickets={tickets}
          onCite={() => {}}
          onOpenTicket={onOpenTicket}
          trailing={<Caret />}
        />
      )}
    </div>
  )
}

export function MessageThread({
  messages,
  pending,
  initial,
  onOpenTicket,
  onRetry,
  onRate,
}: {
  messages: ChatMessage[]
  pending: PendingTurn | null
  initial: string
  onOpenTicket: (ticketId: string) => void
  onRetry: () => void
  onRate: RateAnswer
}) {
  return (
    <>
      <AnswerReady messages={messages} pending={pending} />
      <ol className="space-y-8" aria-label="Conversation">
        {messages.map((message) => (
          <li key={message.id}>
            {message.role === "user" ? (
              <Question
                content={message.content}
                at={message.created_at}
                initial={initial}
              />
            ) : (
              <Answer message={message} onOpenTicket={onOpenTicket} onRate={onRate} />
            )}
          </li>
        ))}
        {pending && (
          <>
            <li>
              <Question
                content={pending.question}
                at={pending.startedAt}
                initial={initial}
                optimistic={!pending.networkComplete}
              />
            </li>
            <li className="flex gap-3">
              <AssistantMark working={!pending.error} />
              <div className="min-w-0 flex-1 pt-0.5">
                {pending.error ? (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2.5 text-sm"
                  >
                    <AlertCircleIcon className="size-4 shrink-0 text-destructive" />
                    <span className="flex-1 text-destructive">{pending.error}</span>
                    <Button size="sm" variant="outline" onClick={onRetry}>
                      <RotateCcwIcon data-icon="inline-start" />
                      Try again
                    </Button>
                  </div>
                ) : (
                  <StreamingAnswer pending={pending} onOpenTicket={onOpenTicket} />
                )}
              </div>
            </li>
          </>
        )}
      </ol>
    </>
  )
}
