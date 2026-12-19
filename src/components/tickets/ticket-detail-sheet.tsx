"use client"

import { useQuery } from "@tanstack/react-query"
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ClockIcon,
  ExternalLinkIcon,
  HistoryIcon,
  MapPinIcon,
  Maximize2Icon,
  Minimize2Icon,
  MessageSquareIcon,
  PencilLineIcon,
  SparklesIcon,
  UserIcon,
  XIcon,
} from "lucide-react"
import Link from "next/link"
import { type ReactNode, useState } from "react"

import { AccessBadge } from "@/components/access-badge"
import { TicketChanges } from "@/components/changes/ticket-changes"
import { SimilarIncidents } from "@/components/tickets/similar-incidents"
import { PriorityBadge, StatusBadge } from "@/components/tickets/ticket-badges"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { apiClient } from "@/lib/api/client"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

export function ErrorNote({ children }: { children: ReactNode }) {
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
export function CategoryAccess({ category }: { category: string }) {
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
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground">{value}</dd>
    </div>
  )
}

export function Comments({ ticketId }: { ticketId: string }) {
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
          className="rounded-lg border bg-muted/30 p-3.5 transition-colors hover:bg-muted/50"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-foreground">
              {comment.author}
            </span>
            <time
              className="text-xs text-muted-foreground tabular-nums"
              dateTime={comment.created_at}
            >
              {formatDateTime(comment.created_at)}
            </time>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {comment.body}
          </p>
        </li>
      ))}
    </ol>
  )
}

export function TicketDetailContent({
  ticketId,
  onOpen,
  onClose,
  isFullScreen = false,
  onToggleFullScreen,
}: {
  ticketId: string
  onOpen: (ticketId: string) => void
  onClose?: () => void
  isFullScreen?: boolean
  onToggleFullScreen?: () => void
}) {
  const ticket = useQuery({
    queryKey: ["ticket", ticketId],
    queryFn: ({ signal }) => apiClient.getTicket(ticketId, signal),
  })

  if (ticket.isPending) {
    return (
      <div className="space-y-6 p-6" aria-busy>
        <div className="space-y-2">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-7 w-3/4" />
          <div className="flex gap-2 pt-1">
            <Skeleton className="h-6 w-16" />
            <Skeleton className="h-6 w-16" />
          </div>
        </div>
        <Skeleton className="h-24 w-full" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (ticket.isError) {
    return (
      <div className="space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Ticket {ticketId}</h2>
          {onClose && (
            <Button size="icon-sm" variant="ghost" onClick={onClose} aria-label="Close">
              <XIcon className="size-4" />
            </Button>
          )}
        </div>
        <ErrorNote>{ticket.error.message}</ErrorNote>
      </div>
    )
  }

  const data = ticket.data

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background">
      {/* Compact Header Bar */}
      <div className="border-b bg-card/40 px-6 py-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                {data.id}
              </span>
              <span className="text-muted-foreground/40">•</span>
              <StatusBadge status={data.status} />
              <PriorityBadge priority={data.priority} />
              <span className="text-muted-foreground/40">•</span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                {data.category}
                <CategoryAccess category={data.category} />
              </span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              {data.subject}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Link
              href={`/assistant?ask=${encodeURIComponent(`Summarize ticket ${data.id} (${data.subject}) and suggest next steps`)}`}
              className="hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-muted/80 sm:inline-flex"
              title="Ask Assistant about this ticket"
            >
              <SparklesIcon className="size-3.5" />
              <span>Ask Assistant</span>
            </Link>
            <Link
              href={`/tickets/${encodeURIComponent(data.id)}`}
              className="hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-muted/80 sm:inline-flex"
              title="Open full page view"
            >
              <ExternalLinkIcon className="size-3.5" />
              <span>Full page</span>
            </Link>
            {onToggleFullScreen && (
              <Button
                size="sm"
                variant="outline"
                className="hidden gap-1.5 sm:inline-flex"
                onClick={onToggleFullScreen}
                title={isFullScreen ? "Exit full screen" : "Expand to full screen"}
              >
                {isFullScreen ? (
                  <>
                    <Minimize2Icon className="size-4" />
                    <span>Split view</span>
                  </>
                ) : (
                  <>
                    <Maximize2Icon className="size-4" />
                    <span>Full screen</span>
                  </>
                )}
              </Button>
            )}
            {onClose && (
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={onClose}
                aria-label="Close ticket view"
                className="rounded-full text-muted-foreground hover:text-foreground"
              >
                <XIcon className="size-4" />
              </Button>
            )}
          </div>
        </div>

        {/* Compact Metadata Strip */}
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <UserIcon className="size-3.5" />
            <span className="font-medium text-foreground">{data.requester}</span>
          </span>
          <span>
            Customer:{" "}
            <span className="font-medium text-foreground">{data.customer_id}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPinIcon className="size-3.5" />
            <span className="font-medium text-foreground">{data.site_id}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <ClockIcon className="size-3.5" />
            <span>Updated {formatDateTime(data.updated_at)}</span>
          </span>
        </div>
      </div>

      {/* Tabbed Engineer Workspace */}
      <Tabs defaultValue="overview" className="flex flex-1 flex-col overflow-hidden">
        <div className="border-b bg-muted/20 px-6">
          <TabsList variant="line" className="h-10 gap-2">
            <TabsTrigger value="overview" className="gap-1.5 text-xs font-medium">
              <MessageSquareIcon className="size-3.5" />
              Overview & Discussion
            </TabsTrigger>
            <TabsTrigger value="changes" className="gap-1.5 text-xs font-medium">
              <PencilLineIcon className="size-3.5" />
              Changes & Approvals
            </TabsTrigger>
            <TabsTrigger value="similar" className="gap-1.5 text-xs font-medium">
              <HistoryIcon className="size-3.5" />
              Seen Before
            </TabsTrigger>
          </TabsList>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <div className={cn(isFullScreen ? "mx-auto max-w-4xl" : "max-w-none")}>
            <TabsContent value="overview" className="mt-0 space-y-6">
              <div className="rounded-xl border bg-muted/20 p-4">
                <h3 className="mb-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Summary
                </h3>
                <p className="text-sm leading-relaxed text-foreground">{data.summary}</p>
              </div>

              <div className="space-y-3">
                <h3 className="flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground">
                  <MessageSquareIcon className="size-4 text-primary" />
                  Comments & Discussion
                </h3>
                <Comments ticketId={data.id} />
              </div>
            </TabsContent>

            <TabsContent value="changes" className="mt-0">
              <TicketChanges ticket={data} />
            </TabsContent>

            <TabsContent value="similar" className="mt-0">
              <SimilarIncidents ticketId={data.id} onOpen={onOpen} />
            </TabsContent>
          </div>
        </div>
      </Tabs>
    </div>
  )
}

/** Trail container so navigating through similar incidents allows back navigation */
export function TicketDetailView({
  ticketId,
  onClose,
  isFullScreen = false,
  onToggleFullScreen,
  onTransfer,
}: {
  ticketId: string
  onClose?: () => void
  isFullScreen?: boolean
  onToggleFullScreen?: () => void
  onTransfer?: () => void
}) {
  const [trail, setTrail] = useState<string[]>([ticketId])
  const current = trail[trail.length - 1]

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {trail.length > 1 && (
        <div className="border-b bg-muted/40 px-6 py-2">
          <Button
            size="sm"
            variant="ghost"
            className="-ml-2 h-7 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setTrail((previous) => previous.slice(0, -1))}
          >
            <ArrowLeftIcon className="mr-1 size-3.5" />
            Back to {trail[trail.length - 2]}
          </Button>
        </div>
      )}
      <TicketDetailContent
        key={current}
        ticketId={current}
        onOpen={(next) => setTrail((previous) => [...previous, next])}
        onClose={onClose}
        isFullScreen={isFullScreen}
        onToggleFullScreen={onToggleFullScreen}
      />
    </div>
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
      <SheetContent className="p-0 pt-10" style={{ width: "100%", maxWidth: "42rem" }}>
        <div className="sr-only">
          <SheetTitle>Ticket {ticketId}</SheetTitle>
          <SheetDescription>
            Ticket details, discussion and requested changes.
          </SheetDescription>
        </div>
        {ticketId && <TicketDetailView key={ticketId} ticketId={ticketId} />}
      </SheetContent>
    </Sheet>
  )
}
