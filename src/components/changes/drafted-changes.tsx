"use client"

import { useQuery } from "@tanstack/react-query"

import { ChangeCard } from "@/components/changes/change-card"
import { Skeleton } from "@/components/ui/skeleton"
import { apiClient } from "@/lib/api/client"
import type { ToolCallRecord } from "@/lib/api/types"

function DraftedChange({ changeId }: { changeId: string }) {
  const change = useQuery({
    queryKey: ["change", changeId],
    queryFn: ({ signal }) => apiClient.getChange(changeId, signal),
  })

  if (change.isPending) return <Skeleton className="h-28 w-full" />
  if (change.isError) return null
  return <ChangeCard change={change.data} showTicket />
}

/**
 * Changes the assistant drafted in this answer. It can only write them down;
 * confirming and approving happen here, by a person.
 */
export function DraftedChanges({ calls }: { calls: ToolCallRecord[] }) {
  const ids = calls
    .map((call) => call.change_id)
    .filter((id): id is string => Boolean(id))
  if (ids.length === 0) return null

  return (
    <section className="space-y-2" aria-label="Changes drafted in this answer">
      <p className="text-xs text-muted-foreground">
        Drafted for you. Nothing has changed on the ticket yet.
      </p>
      {ids.map((id) => (
        <DraftedChange key={id} changeId={id} />
      ))}
    </section>
  )
}
