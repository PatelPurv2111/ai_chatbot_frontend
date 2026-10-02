"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { AlertCircleIcon, HistoryIcon, ThumbsDownIcon, ThumbsUpIcon } from "lucide-react"
import { useState } from "react"

import { StatusBadge } from "@/components/tickets/ticket-badges"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { apiClient } from "@/lib/api/client"
import type { SimilarIncident, SimilarIncidentList } from "@/lib/api/types"
import { cn } from "@/lib/utils"

const confidenceLabels = {
  high: "Strong match",
  medium: "Likely related",
  low: "Possibly related",
}
const confidenceBars = { high: 3, medium: 2, low: 1 }

/** Three bars, like signal strength: how close the two tickets are. */
export function ConfidenceMeter({ level }: { level: SimilarIncident["confidence"] }) {
  const filled = confidenceBars[level]
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <span aria-hidden className="flex h-3 items-end gap-[2px]">
        {[0.45, 0.7, 1].map((height, index) => (
          <span
            key={index}
            className={cn(
              "w-[3px] rounded-full",
              index < filled ? "bg-brand-green" : "bg-muted-foreground/25",
            )}
            style={{ height: `${height * 100}%` }}
          />
        ))}
      </span>
      {confidenceLabels[level]}
    </span>
  )
}

function Verdict({ ticketId, item }: { ticketId: string; item: SimilarIncident }) {
  const queryClient = useQueryClient()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)

  async function rate(useful: boolean) {
    setSaving(true)
    setError(false)
    try {
      await apiClient.rateSimilarIncident(ticketId, item.ticket.id, useful)
      queryClient.setQueryData<SimilarIncidentList>(
        ["ticket-similar", ticketId],
        (list) =>
          list && {
            ...list,
            items: list.items.map((entry) =>
              entry.ticket.id === item.ticket.id ? { ...entry, useful } : entry,
            ),
          },
      )
    } catch {
      setError(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <span className="inline-flex items-center gap-0.5">
      <span className="mr-1 text-xs text-muted-foreground">
        {error ? <span className="text-destructive">Not saved</span> : "Useful?"}
      </span>
      <Button
        size="icon-xs"
        variant="ghost"
        aria-label={`${item.ticket.id} was useful`}
        aria-pressed={item.useful === true}
        disabled={saving}
        onClick={() => rate(true)}
        className={cn(
          "text-muted-foreground",
          item.useful === true && "text-emerald-600 dark:text-emerald-400",
        )}
      >
        <ThumbsUpIcon className={cn(item.useful === true && "fill-current")} />
      </Button>
      <Button
        size="icon-xs"
        variant="ghost"
        aria-label={`${item.ticket.id} was not useful`}
        aria-pressed={item.useful === false}
        disabled={saving}
        onClick={() => rate(false)}
        className={cn(
          "text-muted-foreground",
          item.useful === false && "text-amber-600 dark:text-amber-400",
        )}
      >
        <ThumbsDownIcon className={cn(item.useful === false && "fill-current")} />
      </Button>
    </span>
  )
}

export function SimilarIncidents({
  ticketId,
  onOpen,
}: {
  ticketId: string
  onOpen: (ticketId: string) => void
}) {
  const similar = useQuery({
    queryKey: ["ticket-similar", ticketId],
    queryFn: ({ signal }) => apiClient.getSimilarIncidents(ticketId, signal),
    staleTime: 5 * 60_000,
  })

  return (
    <section className="space-y-3" aria-labelledby={`similar-${ticketId}`}>
      <div className="space-y-0.5">
        <h3
          id={`similar-${ticketId}`}
          className="flex items-center gap-2 text-sm font-medium"
        >
          <HistoryIcon className="size-4 text-muted-foreground" />
          Seen before
        </h3>
        <p className="text-xs text-muted-foreground">
          Past tickets like this one, within your customers and sites.
        </p>
      </div>

      {similar.isPending ? (
        <div className="space-y-2" aria-busy>
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : similar.isError ? (
        <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
          <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
          {similar.error.message}
        </p>
      ) : similar.data.items.length === 0 ? (
        <p className="rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
          {similar.data.indexed
            ? "Nothing similar in the ticket history you can access."
            : "The ticket history is still being indexed. Try again in a minute."}
        </p>
      ) : (
        <ul className="space-y-2">
          {similar.data.items.map((item) => (
            <li
              key={item.ticket.id}
              className="space-y-2 rounded-lg border bg-card p-3 transition-colors hover:border-primary/30"
            >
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
                  {item.ticket.status === "Resolved" ? "Resolution: " : "Summary: "}
                </span>
                {item.ticket.summary}
              </p>

              {item.reasons.length > 0 && (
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
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <ConfidenceMeter level={item.confidence} />
                <Verdict ticketId={ticketId} item={item} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
