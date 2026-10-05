"use client"

import { useQuery } from "@tanstack/react-query"
import { AlertCircleIcon, ArrowLeftIcon, MessageSquareIcon } from "lucide-react"
import { type ReactNode, useState } from "react"

import { AccessBadge } from "@/components/access-badge"
import { TicketChanges } from "@/components/changes/ticket-changes"
import { SimilarIncidents } from "@/components/tickets/similar-incidents"
import { PriorityBadge, StatusBadge } from "@/components/tickets/ticket-badges"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { apiClient } from "@/lib/api/client"
import { formatDateTime } from "@/lib/format"

function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
    >
      <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </div>
  )
}

/** Your access to tickets of this category, from /me; nothing while it loads. */
function CategoryAccess({ category }: { category: string }) {
  const me = useQuery({
    queryKey: ["me"],
    queryFn: ({ signal }) => apiClient.getMe(signal),
    staleTime: 5 * 60_000,
  })
  const level = me.data?.ticket_access[category]
  return level ? <AccessBadge level={level} /> : null
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{value}</dd>
    </div>
  )
}

function Comments({ ticketId }: { ticketId: string }) {
  const comments = useQuery({
    queryKey: ["ticket-comments", ticketId],
    queryFn: ({ signal }) => apiClient.getTicketComments(ticketId, signal),
  })

  if (comments.isPending) {
    return (
      <div className="space-y-2" aria-busy>
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    )
  }
  if (comments.isError) return <ErrorNote>{comments.error.message}</ErrorNote>
  if (comments.data.items.length === 0) {
    return <p className="text-sm text-muted-foreground">No comments yet.</p>
  }

  return (
    <ol className="space-y-3">
      {comments.data.items.map((comment) => (
        <li
          key={`${comment.author}-${comment.created_at}`}
          className="rounded-lg border bg-muted/30 p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium">{comment.author}</span>
            <time
              className="text-xs text-muted-foreground tabular-nums"
              dateTime={comment.created_at}
            >
              {formatDateTime(comment.created_at)}
            </time>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{comment.body}</p>
        </li>
      ))}
    </ol>
  )
}

function TicketDetail({
  ticketId,
  onOpen,
}: {
  ticketId: string
  onOpen: (ticketId: string) => void
}) {
  const ticket = useQuery({
    queryKey: ["ticket", ticketId],
    queryFn: ({ signal }) => apiClient.getTicket(ticketId, signal),
  })

  if (ticket.isPending) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>
            <Skeleton className="h-5 w-3/4" />
          </SheetTitle>
          <SheetDescription render={<div />}>
            <Skeleton className="mt-1 h-4 w-1/3" />
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-3 px-4" aria-busy>
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </>
    )
  }

  if (ticket.isError) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>Ticket {ticketId}</SheetTitle>
          <SheetDescription>This ticket could not be loaded.</SheetDescription>
        </SheetHeader>
        <div className="px-4">
          <ErrorNote>{ticket.error.message}</ErrorNote>
        </div>
      </>
    )
  }

  const data = ticket.data
  return (
    <>
      <SheetHeader className="pr-12">
        <SheetDescription className="font-mono text-xs">{data.id}</SheetDescription>
        <SheetTitle className="text-lg">{data.subject}</SheetTitle>
        <div className="flex flex-wrap gap-1.5 pt-1">
          <StatusBadge status={data.status} />
          <PriorityBadge priority={data.priority} />
        </div>
      </SheetHeader>
      <div className="flex-1 space-y-6 overflow-y-auto px-4 pb-6">
        <p className="text-sm leading-relaxed">{data.summary}</p>
        <dl className="grid grid-cols-2 gap-4">
          <Field
            label="Category"
            value={
              <span className="inline-flex flex-wrap items-center gap-1.5">
                {data.category}
                <CategoryAccess category={data.category} />
              </span>
            }
          />
          <Field label="Requester" value={data.requester} />
          <Field label="Customer" value={data.customer_id} />
          <Field label="Site" value={data.site_id} />
          <Field label="Last updated" value={formatDateTime(data.updated_at)} />
        </dl>
        <Separator />
        <section className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-medium">
            <MessageSquareIcon className="size-4 text-muted-foreground" />
            Comments
          </h3>
          <Comments ticketId={data.id} />
        </section>
        <Separator />
        <TicketChanges ticket={data} />
        <Separator />
        <SimilarIncidents ticketId={data.id} onOpen={onOpen} />
      </div>
    </>
  )
}

/** Keeps the tickets opened from "Seen before", so the user can step back. */
function TicketTrail({ ticketId }: { ticketId: string }) {
  const [trail, setTrail] = useState<string[]>([ticketId])
  const current = trail[trail.length - 1]
  return (
    <>
      {trail.length > 1 && (
        <div className="px-4 pt-3">
          <Button
            size="sm"
            variant="ghost"
            className="-ml-2 text-muted-foreground"
            onClick={() => setTrail((previous) => previous.slice(0, -1))}
          >
            <ArrowLeftIcon data-icon="inline-start" />
            Back to {trail[trail.length - 2]}
          </Button>
        </div>
      )}
      <TicketDetail
        key={current}
        ticketId={current}
        onOpen={(next) => setTrail((previous) => [...previous, next])}
      />
    </>
  )
}

export function TicketDetailSheet({
  ticketId,
  onClose,
}: {
  ticketId: string | null
  onClose: () => void
}) {
  return (
    <Sheet open={ticketId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-lg">
        {/* Keyed: opening another ticket from outside starts a fresh trail. */}
        {ticketId && <TicketTrail key={ticketId} ticketId={ticketId} />}
      </SheetContent>
    </Sheet>
  )
}
