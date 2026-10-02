"use client"

import { useQuery } from "@tanstack/react-query"
import { AlertCircleIcon, CheckCircle2Icon, PencilLineIcon } from "lucide-react"
import { useState } from "react"

import { ChangeCard } from "@/components/changes/change-card"
import { PageHeader } from "@/components/page-header"
import { TicketDetailSheet } from "@/components/tickets/ticket-detail-sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { apiClient } from "@/lib/api/client"
import type { TicketChange } from "@/lib/api/types"

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-12 text-center">
      <CheckCircle2Icon aria-hidden className="size-6 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  )
}

function ChangeGroup({
  items,
  empty,
  label,
  onOpenTicket,
}: {
  items: TicketChange[]
  empty: string
  label: string
  onOpenTicket: (ticketId: string) => void
}) {
  if (items.length === 0) return <Empty>{empty}</Empty>
  return (
    <ul className="space-y-2" aria-label={label}>
      {items.map((change) => (
        <li key={change.id}>
          <ChangeCard change={change} showTicket onOpenTicket={onOpenTicket} />
        </li>
      ))}
    </ul>
  )
}

export function ChangesWorkspace() {
  const [openTicket, setOpenTicket] = useState<string | null>(null)
  const changes = useQuery({
    queryKey: ["changes"],
    queryFn: ({ signal }) => apiClient.getChanges(false, signal),
  })

  const items = changes.data?.items ?? []
  // Sorted by what the person has to do, not by when it happened.
  const waiting = items.filter((change) => change.can.approve)
  const mine = items.filter((change) => change.is_mine)
  const open = mine.filter(
    (change) => change.status === "draft" || change.status === "pending_approval",
  )

  return (
    <div className="space-y-6">
      <PageHeader
        icon={PencilLineIcon}
        title="Changes"
        description="Requested ticket changes: yours, and the ones waiting on your approval."
      />

      {changes.isPending ? (
        <div className="space-y-2" aria-busy>
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : changes.isError ? (
        <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
          <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
          {changes.error.message}
        </p>
      ) : (
        <Tabs defaultValue="waiting">
          <TabsList>
            <TabsTrigger value="waiting">
              Waiting on you
              {waiting.length > 0 && (
                <span className="ml-1.5 rounded-full bg-amber-500/20 px-1.5 text-xs text-amber-800 tabular-nums dark:text-amber-300">
                  {waiting.length}
                  <span className="sr-only"> waiting</span>
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="open">
              Your open requests
              {open.length > 0 && (
                <span className="ml-1.5 rounded-full bg-muted px-1.5 text-xs tabular-nums">
                  {open.length}
                  <span className="sr-only"> open</span>
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="all">Everything you raised</TabsTrigger>
          </TabsList>
          <TabsContent value="waiting" className="mt-4">
            <ChangeGroup
              items={waiting}
              label="Changes waiting for your approval"
              empty="Nothing is waiting for your approval."
              onOpenTicket={setOpenTicket}
            />
          </TabsContent>
          <TabsContent value="open" className="mt-4">
            <ChangeGroup
              items={open}
              label="Your open change requests"
              empty="You have no changes waiting to be confirmed or approved."
              onOpenTicket={setOpenTicket}
            />
          </TabsContent>
          <TabsContent value="all" className="mt-4">
            <ChangeGroup
              items={mine}
              label="Every change you raised"
              empty="You have not requested any ticket changes yet."
              onOpenTicket={setOpenTicket}
            />
          </TabsContent>
        </Tabs>
      )}

      <TicketDetailSheet ticketId={openTicket} onClose={() => setOpenTicket(null)} />
    </div>
  )
}
