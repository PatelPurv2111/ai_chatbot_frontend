"use client"

import { useQuery } from "@tanstack/react-query"

import { Badge } from "@/components/ui/badge"
import { apiClient } from "@/lib/api/client"
import { cn } from "@/lib/utils"

const labels = {
  checking: "Checking API…",
  offline: "API offline",
  online: "API online",
}

export function PlatformStatus() {
  const health = useQuery({
    queryKey: ["platform", "health", "live"],
    queryFn: ({ signal }) => apiClient.getLiveHealth(signal),
    refetchInterval: 60_000,
  })

  const state = health.isPending ? "checking" : health.isError ? "offline" : "online"

  return (
    <Badge
      variant="outline"
      className="gap-1.5"
      title={state === "offline" ? "Start the backend on port 8000." : undefined}
    >
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full",
          state === "online" && "bg-emerald-500",
          state === "offline" && "bg-red-500",
          state === "checking" && "animate-pulse bg-muted-foreground",
        )}
      />
      <span role="status">{labels[state]}</span>
    </Badge>
  )
}
