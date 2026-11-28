"use client"

import { useQuery } from "@tanstack/react-query"
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CalendarIcon,
  ClockIcon,
  CopyIcon,
  ExternalLinkIcon,
  MapPinIcon,
  MessageSquareIcon,
  ShieldAlertIcon,
  TicketIcon,
  UserIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { AccessBadge } from "@/components/access-badge"
import { TicketChanges } from "@/components/changes/ticket-changes"
import { SimilarIncidents } from "@/components/tickets/similar-incidents"
import { PriorityBadge, StatusBadge } from "@/components/tickets/ticket-badges"
import {
  Comments,
  CategoryAccess,
  ErrorNote,
} from "@/components/tickets/ticket-detail-sheet"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { apiClient } from "@/lib/api/client"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

export function TicketDetailPage({ ticketId }: { ticketId: string }) {
  const router = useRouter()
  const [copied, setCopied] = useState(false)

  const ticket = useQuery({
    queryKey: ["ticket", ticketId],
    queryFn: ({ signal }) => apiClient.getTicket(ticketId, signal),
  })

  function handleCopyId() {
    navigator.clipboard?.writeText(ticketId)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleOpenSimilar(nextId: string) {
    router.push(`/tickets/${encodeURIComponent(nextId)}`)
  }

  if (ticket.isPending) {
    return (
      <div className="mx-auto w-full max-w-7xl space-y-6" aria-busy>
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-4" />
          <Skeleton className="h-4 w-28" />
        </div>
        <div className="space-y-3">
          <Skeleton className="h-9 w-2/3" />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-20" />
            <Skeleton className="h-6 w-20" />
          </div>
        </div>
        <Skeleton className="h-32 w-full rounded-xl" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-96 w-full lg:col-span-2 rounded-xl" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      </div>
    )
  }

  if (ticket.isError) {
    return (
      <div className="mx-auto w-full max-w-7xl space-y-6">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href="/" />}>Tickets</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{ticketId}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle>Ticket Unavailable</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ErrorNote>{ticket.error.message}</ErrorNote>
            <Button variant="outline" onClick={() => router.push("/")}>
              <ArrowLeftIcon className="mr-1.5 size-4" />
              Return to tickets list
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const data = ticket.data

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 pb-12">
      {/* Dynamic Breadcrumbs Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink
                render={<Link href="/" className="inline-flex items-center gap-1.5 font-medium" />}
              >
                <TicketIcon className="size-4" />
                Tickets
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <span className="text-muted-foreground">{data.category}</span>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="font-mono font-semibold">{data.id}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeftIcon className="size-3.5" />
          <span>All tickets</span>
        </Link>
      </div>

      {/* Hero Header Card */}
      <Card className="border-border/80 shadow-xs">
        <CardContent className="p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="group inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 font-mono text-xs font-semibold text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                  title="Click to copy ticket ID"
                >
                  <span>{data.id}</span>
                  <CopyIcon className="size-3 opacity-60 group-hover:opacity-100" />
                </button>
                {copied && <span className="text-xs text-brand-green">Copied!</span>}
                <span className="text-muted-foreground/50">•</span>
                <StatusBadge status={data.status} />
                <PriorityBadge priority={data.priority} />
                <span className="text-muted-foreground/50">•</span>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  {data.category}
                  <CategoryAccess category={data.category} />
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {data.subject}
              </h1>
            </div>
          </div>

          <Separator className="my-5" />

          {/* Quick Properties Strip */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Requester</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-medium">
                <UserIcon className="size-3.5 text-muted-foreground" />
                {data.requester}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Customer</p>
              <p className="mt-1 text-sm font-medium">{data.customer_id}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Site Location</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-medium">
                <MapPinIcon className="size-3.5 text-muted-foreground" />
                {data.site_id}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Last Updated</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-medium">
                <ClockIcon className="size-3.5 text-muted-foreground" />
                {formatDateTime(data.updated_at)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Domain</p>
              <p className="mt-1 text-sm font-medium">{data.category} Team</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Full-Screen Layout: 2 Columns */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column (8 cols): Description, Changes, Comments */}
        <div className="space-y-6 lg:col-span-8">
          {/* Issue Summary */}
          <Card>
            <CardHeader className="py-4 pb-2">
              <CardTitle className="text-sm font-semibold tracking-wide uppercase text-muted-foreground">
                Issue Description
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                {data.summary}
              </p>
            </CardContent>
          </Card>

          {/* Activity: Discussion & Comments */}
          <Card>
            <CardHeader className="py-4 pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold tracking-wide uppercase text-muted-foreground">
                <MessageSquareIcon className="size-4 text-primary" />
                Discussion & Updates
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Comments ticketId={data.id} />
            </CardContent>
          </Card>

          {/* Change Requests Section */}
          <Card>
            <CardHeader className="py-4 pb-2">
              <CardTitle className="text-sm font-semibold tracking-wide uppercase text-muted-foreground">
                Ticket Changes & Workflow
              </CardTitle>
            </CardHeader>
            <CardContent>
              <TicketChanges ticket={data} />
            </CardContent>
          </Card>
        </div>

        {/* Right Column (4 cols): AI Similar Incidents / Historical Intelligence */}
        <div className="space-y-6 lg:col-span-4">
          <Card className="sticky top-20">
            <CardHeader className="py-4 pb-2">
              <CardTitle className="text-sm font-semibold tracking-wide uppercase text-muted-foreground">
                Similar Incidents (RAG)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SimilarIncidents ticketId={data.id} onOpen={handleOpenSimilar} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
