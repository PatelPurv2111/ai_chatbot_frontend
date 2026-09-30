"use client"

import { useQuery } from "@tanstack/react-query"
import { AlertCircleIcon, PencilLineIcon } from "lucide-react"

import { ChangeCard } from "@/components/changes/change-card"
import { ChangeForm } from "@/components/changes/change-form"
import { Skeleton } from "@/components/ui/skeleton"
import { apiClient } from "@/lib/api/client"
import type { Ticket } from "@/lib/api/types"

/** The change section of the ticket sheet: what is open, what happened, and a form. */
export function TicketChanges({ ticket }: { ticket: Ticket }) {
  const policy = useQuery({
    queryKey: ["change-policy"],
    queryFn: ({ signal }) => apiClient.getChangePolicy(signal),
    staleTime: 10 * 60_000,
  })
  const changes = useQuery({
    queryKey: ["ticket-changes", ticket.id],
    queryFn: ({ signal }) => apiClient.getTicketChanges(ticket.id, signal),
  })

  return (
    <section className="space-y-3" aria-labelledby={`changes-${ticket.id}`}>
      <div className="space-y-0.5">
        <h3
          id={`changes-${ticket.id}`}
          className="flex items-center gap-2 text-sm font-medium"
        >
          <PencilLineIcon className="size-4 text-muted-foreground" />
          Changes
        </h3>
        <p className="text-xs text-muted-foreground">
          {policy.data?.enabled === false
            ? "Ticket changes are switched off for this service."
            : "Every change is written down first, then confirmed. Status and priority also need a second person."}
        </p>
      </div>

      {changes.isPending ? (
        <div className="space-y-2" aria-busy>
          <Skeleton className="h-20 w-full" />
        </div>
      ) : changes.isError ? (
        <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
          <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
          {changes.error.message}
        </p>
      ) : changes.data.items.length === 0 ? (
        <p className="rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
          No changes have been requested on this ticket.
        </p>
      ) : (
        <ul className="space-y-2">
          {changes.data.items.map((change) => (
            <li key={change.id}>
              <ChangeCard change={change} />
            </li>
          ))}
        </ul>
      )}

      {policy.data && (
        <ChangeForm
          ticket={ticket}
          policy={policy.data}
          onDrafted={() => changes.refetch()}
        />
      )}
    </section>
  )
}
