"use client"

import { useQuery } from "@tanstack/react-query"
import { AlertCircleIcon } from "lucide-react"

import { ClassificationBadge } from "@/components/knowledge/classification-badge"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { apiClient } from "@/lib/api/client"
import { formatDateTime } from "@/lib/format"

const columns = [
  "Document",
  "Classification",
  "Scope",
  "Pages",
  "Version",
  "Status",
  "Updated",
]

function StatusBadge({ status, error }: { status: string; error: string | null }) {
  if (status === "failed") {
    return (
      <Tooltip>
        <TooltipTrigger render={<span />}>
          <Badge variant="destructive">
            <AlertCircleIcon data-icon="inline-start" />
            Failed
          </Badge>
        </TooltipTrigger>
        <TooltipContent>{error ?? "Import failed"}</TooltipContent>
      </Tooltip>
    )
  }
  return (
    <Badge variant="outline" className="gap-1.5 capitalize">
      <span
        aria-hidden
        className={
          status === "ready"
            ? "size-1.5 rounded-full bg-emerald-500"
            : "size-1.5 animate-pulse rounded-full bg-amber-500"
        }
      />
      {status}
    </Badge>
  )
}

function scope(customer: string, site: string) {
  if (customer === "*") return "All customers"
  return site === "*" ? `${customer} · all sites` : `${customer} · ${site}`
}

export function KnowledgeDocuments() {
  const documents = useQuery({
    queryKey: ["knowledge", "documents"],
    queryFn: ({ signal }) => apiClient.getKnowledgeDocuments(signal),
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Documents</CardTitle>
        <CardDescription>
          Documents you can search, imported by an administrator.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {documents.isPending ? (
          <div className="space-y-2" aria-busy>
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-9 w-full" />
            ))}
          </div>
        ) : documents.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {documents.error.message}
          </p>
        ) : documents.data.items.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No documents are available to you yet.
          </p>
        ) : (
          <div className="overflow-hidden rounded-lg border">
            <Table className="[&_td]:py-2.5 [&_td:first-child]:pl-4">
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
                {documents.data.items.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell>
                      <div className="font-medium">{doc.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {doc.owner ?? "No owner"}
                      </div>
                    </TableCell>
                    <TableCell>
                      <ClassificationBadge classification={doc.classification} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {scope(doc.customer_id, doc.site_id)}
                    </TableCell>
                    <TableCell className="tabular-nums">{doc.page_count}</TableCell>
                    <TableCell className="tabular-nums">v{doc.version}</TableCell>
                    <TableCell>
                      <StatusBadge status={doc.status} error={doc.error} />
                    </TableCell>
                    <TableCell className="text-muted-foreground tabular-nums">
                      {formatDateTime(doc.updated_at)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
