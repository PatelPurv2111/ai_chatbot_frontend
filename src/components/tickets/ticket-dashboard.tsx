"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CircleCheckIcon,
  CircleDotIcon,
  FilterIcon,
  InboxIcon,
  LoaderIcon,
  Maximize2Icon,
  Minimize2Icon,
  SearchIcon,
  SlidersHorizontalIcon,
  TicketIcon,
  XIcon,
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
import {
  TicketDetailView,
  TicketDetailSheet,
} from "@/components/tickets/ticket-detail-sheet"
import { TicketPagination } from "@/components/tickets/ticket-pagination"
import { TicketStatusChart } from "@/components/tickets/ticket-status-chart"
import { PriorityBadge, StatusBadge } from "@/components/tickets/ticket-badges"
import { TicketTable, TicketTableSkeleton } from "@/components/tickets/ticket-table"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useIsMobile } from "@/hooks/use-mobile"
import { apiClient } from "@/lib/api/client"
import { formatDateTime } from "@/lib/format"
import type { Ticket } from "@/lib/api/types"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 10

const summaryTiles = [
  { key: "total", label: "Accessible tickets", icon: TicketIcon, tone: "primary" },
  { key: "Open", label: "Open", icon: CircleDotIcon, tone: "sky" },
  { key: "In progress", label: "In progress", icon: LoaderIcon, tone: "amber" },
  { key: "Resolved", label: "Resolved", icon: CircleCheckIcon, tone: "emerald" },
] as const

/** Left sidebar ticket item in master-detail / full screen view */
function TicketSidebarItem({
  ticket,
  isSelected,
  onSelect,
}: {
  ticket: Ticket
  isSelected: boolean
  onSelect: (id: string) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(ticket.id)}
      className={cn(
        "group w-full rounded-lg border p-3 text-left transition-all hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        isSelected
          ? "border-primary/50 bg-primary/5 shadow-xs"
          : "border-border/60 bg-card/60 hover:border-border",
      )}
    >
      <div className="flex items-center justify-between gap-1.5">
        <span className="font-mono text-xs font-semibold text-muted-foreground group-hover:text-foreground">
          {ticket.id}
        </span>
        <div className="flex items-center gap-1.5">
          <StatusBadge status={ticket.status} />
        </div>
      </div>
      <p className="mt-1 line-clamp-1 text-sm font-semibold text-foreground group-hover:text-primary">
        {ticket.subject}
      </p>
      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
        <span className="truncate">{ticket.category}</span>
        <span className="tabular-nums">{ticket.site_id}</span>
      </div>
    </button>
  )
}

export function TicketDashboard() {
  const [filters, setFilters] = useState<TicketFilterState>(emptyFilters)
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [layout, setLayout] = useState<"split" | "detail" | "list">("split")
  const isMobile = useIsMobile()
  const showList = isMobile ? layout === "list" : layout !== "detail"
  const showDetail = !isMobile || layout !== "list"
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
    placeholderData: keepPreviousData,
  })

  const changeFilters = useCallback((next: TicketFilterState) => {
    setFilters(next)
    setPage(1)
  }, [])

  const closeDetail = useCallback(() => {
    setSelectedId(null)
    setLayout("split")
  }, [])

  const handleSelectTicket = useCallback(
    (id: string) => {
      setSelectedId(id)
      if (isMobile) setLayout("detail")
    },
    [isMobile],
  )

  const toggleFullScreen = useCallback(() => {
    setLayout(showList ? "detail" : "split")
  }, [showList])

  const data = tickets.data
  const counts = data?.status_counts ?? {}

  // Master-detail / full screen view when a ticket is selected
  if (selectedId) {
    return (
      <div className="flex h-[calc(100vh-5rem)] flex-col overflow-hidden rounded-xl border bg-background shadow-sm">
        {/* Top Control Bar */}
        <div className="flex min-h-13 shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-4 py-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={closeDetail}
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeftIcon className="size-4" />
              <span>Back to Tickets</span>
            </Button>
            <span className="text-muted-foreground/40">|</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setLayout(showList ? "detail" : isMobile ? "list" : "split")}
              className="h-8 gap-1.5 text-xs"
            >
              <SlidersHorizontalIcon className="size-3.5" />
              <span>{showList ? "Hide Ticket List" : "Show Ticket List"}</span>
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={toggleFullScreen}
              className="hidden h-8 gap-1.5 text-xs md:inline-flex"
            >
              {!showList ? (
                <>
                  <Minimize2Icon className="size-3.5" />
                  <span>Split view</span>
                </>
              ) : (
                <>
                  <Maximize2Icon className="size-3.5" />
                  <span>Full screen</span>
                </>
              )}
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={closeDetail}
              className="rounded-full text-muted-foreground hover:text-foreground"
              aria-label="Close"
            >
              <XIcon className="size-4" />
            </Button>
          </div>
        </div>

        {/* Master Detail Panels */}
        <div className="flex flex-1 overflow-hidden">
          {/* Ticket List Sidebar */}
          {showList && (
            <aside
              aria-label="Ticket list"
              className="flex w-full shrink-0 flex-col border-r bg-muted/10 md:w-80 lg:w-96"
            >
              {/* Mini Filter Header */}
              <div className="border-b bg-card/60 p-3">
                <div className="relative">
                  <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    aria-label="Filter sidebar tickets"
                    placeholder="Search tickets..."
                    className="h-8 pl-8 text-xs"
                    value={filters.query}
                    onChange={(e) => changeFilters({ ...filters, query: e.target.value })}
                  />
                </div>
              </div>

              {/* Ticket Items List */}
              <div className="flex-1 space-y-2 overflow-y-auto p-3">
                {tickets.isPending ? (
                  Array.from({ length: 5 }, (_, i) => (
                    <Skeleton key={i} className="h-20 w-full rounded-lg" />
                  ))
                ) : data && data.items.length > 0 ? (
                  data.items.map((t) => (
                    <TicketSidebarItem
                      key={t.id}
                      ticket={t}
                      isSelected={t.id === selectedId}
                      onSelect={handleSelectTicket}
                    />
                  ))
                ) : (
                  <div className="py-8 text-center text-xs text-muted-foreground">
                    No tickets match
                  </div>
                )}
              </div>

              {/* Mini Pagination footer */}
              {data && data.total > PAGE_SIZE && (
                <div className="flex items-center justify-between border-t bg-card/40 p-2 text-xs text-muted-foreground">
                  <span>
                    Page {data.page} of {Math.ceil(data.total / PAGE_SIZE)}
                  </span>
                  <div className="flex gap-1">
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      aria-label="Previous ticket list page"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      &larr;
                    </Button>
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      aria-label="Next ticket list page"
                      disabled={page >= Math.ceil(data.total / PAGE_SIZE)}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      &rarr;
                    </Button>
                  </div>
                </div>
              )}
            </aside>
          )}

          {/* Ticket Detail Main Workspace */}
          <main
            hidden={!showDetail}
            className="min-w-0 flex-1 overflow-hidden bg-background"
          >
            <TicketDetailView
              key={selectedId}
              ticketId={selectedId}
              isFullScreen={!showList}
            />
          </main>
        </div>
      </div>
    )
  }

  // Standard Table Dashboard view
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <PageHeader
        icon={TicketIcon}
        title="Service tickets"
        description="The tickets your role and sites allow. Select any ticket to view its full details, discussion, and requested changes."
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
                    <TicketTable tickets={data.items} onSelect={handleSelectTicket} />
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
    </div>
  )
}
