"use client"

import { memo } from "react"

import { PriorityBadge, StatusBadge } from "@/components/tickets/ticket-badges"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { Ticket } from "@/lib/api/types"
import { formatDateTime } from "@/lib/format"

const columns = ["Ticket", "Subject", "Status", "Priority", "Site", "Updated"]

export function TicketTableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Table
      aria-label="Tickets, loading"
      aria-busy
      className="[&_td]:py-2.5 [&_td:first-child]:pl-4"
    >
      <TableHeader className="bg-muted/50 [&_th]:h-9 [&_th]:text-xs [&_th]:font-medium [&_th]:tracking-wide [&_th]:text-muted-foreground [&_th]:uppercase">
        <TableRow>
          {columns.map((column) => (
            <TableHead key={column} className="first:pl-4">
              {column}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: rows }, (_, row) => (
          <TableRow key={row}>
            {columns.map((column) => (
              <TableCell key={column}>
                <Skeleton className="h-4 w-full max-w-32" />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export const TicketTable = memo(function TicketTable({
  tickets,
  onSelect,
}: {
  tickets: Ticket[]
  onSelect: (ticketId: string) => void
}) {
  return (
    <Table aria-label="Tickets" className="[&_td]:py-2.5 [&_td:first-child]:pl-4">
      <TableHeader className="bg-muted/50 [&_th]:h-9 [&_th]:text-xs [&_th]:font-medium [&_th]:tracking-wide [&_th]:text-muted-foreground [&_th]:uppercase">
        <TableRow>
          {columns.map((column) => (
            <TableHead key={column} className="first:pl-4">
              {column}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {tickets.map((ticket) => (
          <TableRow
            key={ticket.id}
            className="cursor-pointer"
            onClick={() => onSelect(ticket.id)}
          >
            <TableCell className="font-mono text-xs text-muted-foreground">
              {ticket.id}
            </TableCell>
            <TableCell className="max-w-80 truncate">
              {/* The button makes each row reachable and openable by keyboard. */}
              <button
                // A visible ring, not just an underline: an underline alone is easy
                // to lose against the row it sits in.
                className="truncate rounded-sm text-left font-medium hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:outline-none"
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  onSelect(ticket.id)
                }}
              >
                {ticket.subject}
              </button>
            </TableCell>
            <TableCell>
              <StatusBadge status={ticket.status} />
            </TableCell>
            <TableCell>
              <PriorityBadge priority={ticket.priority} />
            </TableCell>
            <TableCell className="text-muted-foreground">{ticket.site_id}</TableCell>
            <TableCell className="text-muted-foreground tabular-nums">
              {formatDateTime(ticket.updated_at)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
})
