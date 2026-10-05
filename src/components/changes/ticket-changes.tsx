"use client"

import { useQuery } from "@tanstack/react-query"
import { AlertCircleIcon, EyeIcon, PencilLineIcon } from "lucide-react"

import { ChangeCard } from "@/components/changes/change-card"
import { ChangeForm } from "@/components/changes/change-form"
import { Skeleton } from "@/components/ui/skeleton"
import { apiClient } from "@/lib/api/client"
import type { Ticket } from "@/lib/api/types"
import { accessLabels } from "@/lib/roles"

/** The change section of the ticket sheet: what is open, what happened, and a form. */
export function TicketChanges({ ticket }: { ticket: Ticket }) {
  const policy = useQuery({
    // Per category: a NOC lead may manage a Network ticket but only read a
    // Security one. The backend enforces it; this only shapes the form.
    queryKey: ["change-policy", ticket.category],
    queryFn: ({ signal }) => apiClient.getChangePolicy(ticket.category, signal),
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

      {policy.data?.enabled && policy.data.access === "read" && (
        <p className="flex items-start gap-2 rounded-lg border bg-muted/40 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
          <EyeIcon aria-hidden className="mt-px size-3.5 shrink-0" />
          <span>
            <span className="font-medium text-foreground">
              {accessLabels.read} for your role.
            </span>{" "}
            You can follow {ticket.category} tickets, but changes are made by the team
            that owns them.
          </span>
        </p>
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
