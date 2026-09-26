"use client"

import { useQuery } from "@tanstack/react-query"

import { apiClient } from "@/lib/api/client"

export function PlatformStatus() {
  const health = useQuery({
    queryKey: ["platform", "health", "live"],
    queryFn: apiClient.getLiveHealth,
  })

  if (health.isPending) {
    return <p className="text-sm text-muted-foreground">Checking API connection…</p>
  }

  if (health.isError) {
    return (
      <p className="text-sm text-amber-700">
        API is not available. Start the backend on port 8000.
      </p>
    )
  }

  return (
    <p className="text-sm text-emerald-700">
      {health.data.service} is online.
    </p>
  )
}
