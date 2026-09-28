"use client"

import { format } from "date-fns"
import { AlertCircleIcon, CheckIcon, CopyIcon, RotateCcwIcon } from "lucide-react"
import { memo, useMemo, useState } from "react"

import { AnswerText } from "@/components/assistant/answer-text"
import { SourceList, focusSource } from "@/components/assistant/source-list"
import { ToolTrail } from "@/components/assistant/tool-trail"
import { WorkingIndicator } from "@/components/assistant/working-indicator"
import { Button } from "@/components/ui/button"
import type { ChatMessage } from "@/lib/api/types"

const time = (value: string | number) => format(new Date(value), "HH:mm")

function AssistantMark() {
  return (
    <span
      aria-hidden
      className="flex size-6 shrink-0 items-center justify-center rounded-md bg-foreground font-mono text-[0.62rem] font-bold tracking-tight text-background"
    >
      SA
    </span>
  )
}

function UserMark({ initial }: { initial: string }) {
  return (
    <span
      aria-hidden
      className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/12 text-[0.7rem] font-semibold text-primary uppercase ring-1 ring-primary/20"
    >
      {initial}
    </span>
  )
}

function Question({
  content,
  at,
  initial,
}: {
  content: string
  at: string | number
  initial: string
}) {
  return (
    <div className="flex gap-3">
      <UserMark initial={initial} />
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-[0.95rem] leading-6 font-medium whitespace-pre-wrap text-foreground">
          {content}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">You · {time(at)}</p>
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
}: {
  message: ChatMessage
  onOpenTicket: (ticketId: string) => void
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
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <span>
            Assistant · {time(message.created_at)}
            {message.model && <span className="font-mono"> · {message.model}</span>}
          </span>
          <CopyButton text={message.content} />
        </div>
      </div>
    </div>
  )
})

export type PendingTurn = {
  question: string
  startedAt: number
  error?: string
}

export function MessageThread({
  messages,
  pending,
  initial,
  onOpenTicket,
  onRetry,
}: {
  messages: ChatMessage[]
  pending: PendingTurn | null
  initial: string
  onOpenTicket: (ticketId: string) => void
  onRetry: () => void
}) {
  return (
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
            <Answer message={message} onOpenTicket={onOpenTicket} />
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
            />
          </li>
          <li className="flex gap-3">
            <AssistantMark />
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
                <WorkingIndicator startedAt={pending.startedAt} />
              )}
            </div>
          </li>
        </>
      )}
    </ol>
  )
}
