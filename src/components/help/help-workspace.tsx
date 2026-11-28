"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import {
  AlertCircleIcon,
  BookOpenIcon,
  HistoryIcon,
  LifeBuoyIcon,
  Loader2Icon,
  MessageSquareIcon,
  SearchXIcon,
} from "lucide-react"
import Link from "next/link"
import { useId, useState } from "react"

import { CitationCard } from "@/components/knowledge/citation-card"
import { PageHeader } from "@/components/page-header"
import { ConfidenceMeter } from "@/components/tickets/similar-incidents"
import { StatusBadge } from "@/components/tickets/ticket-badges"
import { TicketDetailSheet } from "@/components/tickets/ticket-detail-sheet"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { apiClient } from "@/lib/api/client"
import type { SimilarIncident } from "@/lib/api/types"
import { cn } from "@/lib/utils"

// Matches the API: shorter fragments match too loosely to help.
const MIN_LENGTH = 12
const MAX_LENGTH = 2000

const examples = [
  "VPN error VPN-809, cannot reach the gateway from a hotel",
  "Video calls keep dropping and file shares are slow",
  "Uplink down at the north site, traffic on LTE backup",
]

const normalize = (text: string) => text.split(/\s+/).filter(Boolean).join(" ")

function TicketSuggestion({
  item,
  onOpen,
}: {
  item: SimilarIncident
  onOpen: (ticketId: string) => void
}) {
  const solved = item.ticket.status === "Resolved"
  return (
    <li className="space-y-2 rounded-lg border bg-card p-3 transition-colors hover:border-primary/30">
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpen(item.ticket.id)}
          className="min-w-0 text-left"
        >
          <span className="block font-mono text-xs text-muted-foreground">
            {item.ticket.id}
          </span>
          <span className="block text-sm leading-snug font-medium underline-offset-2 hover:underline">
            {item.ticket.subject}
          </span>
        </button>
        <StatusBadge status={item.ticket.status} />
      </div>
      <p className="line-clamp-3 text-[0.82rem] leading-relaxed text-muted-foreground">
        <span className="font-medium text-foreground/80">
          {solved ? "How it was fixed: " : "Already reported: "}
        </span>
        {item.ticket.summary}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {item.reasons.length > 0 ? (
          <ul className="flex flex-wrap gap-1" aria-label="Why it matches">
            {item.reasons.map((reason) => (
              <li
                key={reason}
                className="rounded-full bg-muted px-2 py-0.5 text-[0.7rem] text-foreground/80"
              >
                {reason}
              </li>
            ))}
          </ul>
        ) : (
          <span />
        )}
        <ConfidenceMeter level={item.confidence} />
      </div>
    </li>
  )
}

function SectionTitle({
  icon: Icon,
  children,
}: {
  icon: typeof HistoryIcon
  children: string
}) {
  return (
    <h2 className="flex items-center gap-2 text-sm font-medium">
      <Icon className="size-4 text-muted-foreground" />
      {children}
    </h2>
  )
}

function Unavailable({ what }: { what: string }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground"
    >
      <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
      {what} are unavailable right now.
    </p>
  )
}

export function HelpWorkspace() {
  const inputId = useId()
  const [draft, setDraft] = useState("")
  const [openTicket, setOpenTicket] = useState<string | null>(null)
  const text = normalize(draft)
  // Each lookup costs an embedding: wait until the typing pauses.
  const settled = useDebouncedValue(text, 700)
  const ready = settled.length >= MIN_LENGTH

  const suggestions = useQuery({
    queryKey: ["suggestions", settled],
    queryFn: ({ signal }) => apiClient.getSuggestions(settled, signal),
    enabled: ready,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  })
  const data = ready ? suggestions.data : undefined
  const typing = text !== settled || (ready && suggestions.isFetching)
  const found = data ? data.tickets.length + data.articles.length : 0

  let status = `Describe the problem in a sentence or two to see answers.`
  if (text.length > 0 && text.length < MIN_LENGTH) status = "Keep typing…"
  else if (typing) status = "Looking for answers…"
  else if (data && found > 0)
    status = `${found} possible ${found === 1 ? "answer" : "answers"} below.`
  else if (data) status = "No matches yet. Add an error code, device or site."

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <PageHeader
        icon={LifeBuoyIcon}
        title="Get help"
        description="Describe what is going wrong. Fixes from past tickets and documents appear as you type."
      />

      <Card className="gap-3 bg-gradient-to-br from-primary/[0.06] via-card to-card p-5 sm:p-6">
        <label htmlFor={inputId} className="text-sm font-medium">
          What is going wrong?
        </label>
        <Textarea
          id={inputId}
          autoFocus
          className="min-h-28 bg-card text-base shadow-xs md:text-sm"
          maxLength={MAX_LENGTH}
          placeholder="e.g. Users at the west site get VPN error VPN-809 when connecting from a hotel"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <p aria-live="polite" className="flex items-center gap-2">
            {typing && (
              <Loader2Icon className="size-3.5 animate-spin motion-reduce:animate-none" />
            )}
            {status}
          </p>
          {text.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              className="bg-card"
              nativeButton={false}
              render={<Link href={`/assistant?ask=${encodeURIComponent(text)}`} />}
            >
              <MessageSquareIcon data-icon="inline-start" />
              Ask the assistant instead
            </Button>
          )}
        </div>
        {text.length === 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            Try:
            {examples.map((example) => (
              <Button
                key={example}
                variant="outline"
                size="sm"
                className="rounded-full bg-card"
                onClick={() => setDraft(example)}
              >
                {example}
              </Button>
            ))}
          </div>
        )}
      </Card>

      {ready && (
        <div
          aria-busy={suggestions.isFetching}
          className={cn(
            "grid gap-6 lg:grid-cols-2",
            suggestions.isPlaceholderData && "opacity-60 transition-opacity",
          )}
        >
          {suggestions.isError ? (
            <p
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive lg:col-span-2"
            >
              <AlertCircleIcon className="size-4 shrink-0" />
              {suggestions.error.message}
            </p>
          ) : !data ? (
            [0, 1].map((column) => (
              <div key={column} className="space-y-3" aria-hidden>
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-28 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-xl" />
              </div>
            ))
          ) : found === 0 && data.unavailable.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed py-10 text-center lg:col-span-2">
              <SearchXIcon className="size-6 text-muted-foreground" />
              <p className="font-medium">Nothing like this yet</p>
              <p className="max-w-md text-sm text-muted-foreground">
                {data.indexed
                  ? "No past ticket or document you can access matches. Add details, or ask the assistant."
                  : "The ticket history is still being indexed. Try again in a minute."}
              </p>
            </div>
          ) : (
            <>
              <section className="space-y-3" aria-label="Past tickets">
                <SectionTitle icon={HistoryIcon}>Seen before</SectionTitle>
                {data.unavailable.includes("tickets") ? (
                  <Unavailable what="Past tickets" />
                ) : data.tickets.length === 0 ? (
                  <p className="rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
                    No past ticket you can access matches.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {data.tickets.map((item) => (
                      <TicketSuggestion
                        key={item.ticket.id}
                        item={item}
                        onOpen={setOpenTicket}
                      />
                    ))}
                  </ul>
                )}
              </section>
              <section className="space-y-3" aria-label="Knowledge articles">
                <SectionTitle icon={BookOpenIcon}>From the knowledge base</SectionTitle>
                {data.unavailable.includes("articles") ? (
                  <Unavailable what="Articles" />
                ) : data.articles.length === 0 ? (
                  <p className="rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
                    No document you can access covers this.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {data.articles.map((result, index) => (
                      <CitationCard
                        key={result.citation.document_id}
                        rank={index + 1}
                        result={result}
                        terms={data.terms}
                      />
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}

      <TicketDetailSheet ticketId={openTicket} onClose={() => setOpenTicket(null)} />
    </div>
  )
}
