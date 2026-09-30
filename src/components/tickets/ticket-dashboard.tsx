"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import {
  AlertCircleIcon,
  CircleCheckIcon,
  CircleDotIcon,
  InboxIcon,
  LoaderIcon,
  TicketIcon,
} from "lucide-react"
import { useCallback, useState } from "react"

import {
  ALL,
  emptyFilters,
  TicketFilters,
  type TicketFilterState,
} from "@/components/tickets/ticket-filters"
import { PageHeader } from "@/components/page-header"
import { StatCard } from "@/components/stat-card"
import { TicketDetailSheet } from "@/components/tickets/ticket-detail-sheet"
import { TicketPagination } from "@/components/tickets/ticket-pagination"
import { TicketStatusChart } from "@/components/tickets/ticket-status-chart"
import { TicketTable, TicketTableSkeleton } from "@/components/tickets/ticket-table"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { apiClient } from "@/lib/api/client"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 10

const summaryTiles = [
  { key: "total", label: "Accessible tickets", icon: TicketIcon, tone: "primary" },
  { key: "Open", label: "Open", icon: CircleDotIcon, tone: "sky" },
  { key: "In progress", label: "In progress", icon: LoaderIcon, tone: "amber" },
  { key: "Resolved", label: "Resolved", icon: CircleCheckIcon, tone: "emerald" },
] as const

export function TicketDashboard() {
  const [filters, setFilters] = useState<TicketFilterState>(emptyFilters)
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const debouncedQuery = useDebouncedValue(filters.query.trim(), 300)

  const ticketQuery = {
    query: debouncedQuery,
    status: filters.status === ALL ? "" : filters.status,
    priority: filters.priority === ALL ? "" : filters.priority,
    page,
    pageSize: PAGE_SIZE,
  }
  const tickets = useQuery({
    queryKey: ["tickets", ticketQuery],
    queryFn: ({ signal }) => apiClient.getTickets(ticketQuery, signal),
    // Keep showing the current rows while the next page or filter loads: no flashing.
    placeholderData: keepPreviousData,
  })

  const changeFilters = useCallback((next: TicketFilterState) => {
    setFilters(next)
    setPage(1)
  }, [])
  const closeDetail = useCallback(() => setSelectedId(null), [])

  const data = tickets.data
  const counts = data?.status_counts ?? {}

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <PageHeader
        icon={TicketIcon}
        title="Service tickets"
        description="The tickets your role and sites allow. Open one to request a change."
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {summaryTiles.map((tile) => (
          <StatCard
            key={tile.key}
            label={tile.label}
            icon={tile.icon}
            tone={tile.tone}
            value={
              data
                ? tile.key === "total"
                  ? data.total
                  : (counts[tile.key] ?? 0)
                : undefined
            }
          />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="order-2 xl:order-1">
          <CardHeader>
            <CardTitle>Tickets</CardTitle>
            <CardDescription>
              Development data, filtered by your customer and site access.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <TicketFilters filters={filters} onChange={changeFilters} />
            {tickets.isPending ? (
              <div className="overflow-hidden rounded-lg border">
                <TicketTableSkeleton />
              </div>
            ) : tickets.isError ? (
              <div
                role="alert"
                className="flex flex-col items-center gap-3 rounded-lg border border-dashed py-10 text-center"
              >
                <AlertCircleIcon className="size-6 text-destructive" />
                <div>
                  <p className="font-medium">Tickets are unavailable</p>
                  <p className="text-sm text-muted-foreground">{tickets.error.message}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => tickets.refetch()}>
                  Try again
                </Button>
              </div>
            ) : data && data.items.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed py-10 text-center">
                <InboxIcon className="size-6 text-muted-foreground" />
                <p className="font-medium">No tickets found</p>
                <p className="text-sm text-muted-foreground">
                  Try a different search or reset the filters.
                </p>
              </div>
            ) : (
              data && (
                <div
                  aria-busy={tickets.isFetching}
                  className={cn(
                    "transition-opacity",
                    tickets.isPlaceholderData && "opacity-60",
                  )}
                >
                  <div className="overflow-hidden rounded-lg border">
                    <TicketTable tickets={data.items} onSelect={setSelectedId} />
                  </div>
                </div>
              )
            )}
            {data && data.total > 0 && (
              <TicketPagination
                page={data.page}
                pageSize={data.page_size}
                total={data.total}
                onPageChange={setPage}
              />
            )}
          </CardContent>
        </Card>

        <Card className="order-1 xl:order-2">
          <CardHeader>
            <CardTitle>Tickets by status</CardTitle>
            <CardDescription>All tickets matching the current filters.</CardDescription>
          </CardHeader>
          <CardContent>
            {data ? (
              <TicketStatusChart counts={counts} />
            ) : (
              <Skeleton className="h-56 w-full" />
            )}
          </CardContent>
        </Card>
      </div>

      <TicketDetailSheet ticketId={selectedId} onClose={closeDetail} />
    </div>
  )
}
