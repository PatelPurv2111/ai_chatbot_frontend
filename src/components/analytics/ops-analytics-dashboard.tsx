"use client"

import { useQuery } from "@tanstack/react-query"
import {
  ActivityIcon,
  AlertTriangleIcon,
  BarChart3Icon,
  CheckCircle2Icon,
  ClockIcon,
  FlameIcon,
  LayersIcon,
  NetworkIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TicketIcon,
  TrendingUpIcon,
  TrophyIcon,
  UsersIcon,
} from "lucide-react"
import Link from "next/link"
import { useMemo, useState } from "react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { PageHeader } from "@/components/page-header"
import { PriorityBadge, StatusBadge } from "@/components/tickets/ticket-badges"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { apiClient } from "@/lib/api/client"
import type { Ticket } from "@/lib/api/types"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

// Team domain palette
const DOMAIN_COLORS = {
  NOC: {
    primary: "#0284c7", // Sky/Blue
    gradient: "from-sky-500/20 to-sky-500/5",
    border: "border-sky-500/30",
    text: "text-sky-400",
    bg: "bg-sky-500/10",
  },
  SOC: {
    primary: "#f43f5e", // Rose/Red
    gradient: "from-rose-500/20 to-rose-500/5",
    border: "border-rose-500/30",
    text: "text-rose-400",
    bg: "bg-rose-500/10",
  },
  INFRA: {
    primary: "#10b981", // Emerald/Green
    gradient: "from-emerald-500/20 to-emerald-500/5",
    border: "border-emerald-500/30",
    text: "text-emerald-400",
    bg: "bg-emerald-500/10",
  },
}

export function OpsAnalyticsDashboard() {
  const [activeDomainFilter, setActiveDomainFilter] = useState<string>("ALL")

  const ticketsQuery = useQuery({
    queryKey: ["all-tickets-analytics"],
    queryFn: ({ signal }) =>
      apiClient.getTickets({ page: 1, pageSize: 100 }, signal),
  })

  const changesQuery = useQuery({
    queryKey: ["changes-analytics"],
    queryFn: ({ signal }) => apiClient.getChanges(false, signal),
  })

  const rawTickets: Ticket[] = ticketsQuery.data?.items ?? []

  // Pre-calculate comprehensive operational metrics
  const stats = useMemo(() => {
    let nocTotal = 0, nocOpen = 0, nocCritical = 0
    let socTotal = 0, socOpen = 0, socCritical = 0
    let infraTotal = 0, infraOpen = 0, infraCritical = 0

    const siteDistribution: Record<string, number> = {}
    const priorityDistribution: Record<string, number> = {
      Critical: 0,
      High: 0,
      Medium: 0,
      Low: 0,
    }

    rawTickets.forEach((t) => {
      // Normalize category to NOC / SOC / INFRA
      const cat = t.category.toLowerCase()
      const isCritical = t.priority === "Critical" || t.priority === "High"
      const isOpen = t.status !== "Resolved"

      if (cat.includes("network")) {
        nocTotal++
        if (isOpen) nocOpen++
        if (isCritical) nocCritical++
      } else if (cat.includes("security")) {
        socTotal++
        if (isOpen) socOpen++
        if (isCritical) socCritical++
      } else {
        infraTotal++
        if (isOpen) infraOpen++
        if (isCritical) infraCritical++
      }

      // Sites
      siteDistribution[t.site_id] = (siteDistribution[t.site_id] || 0) + 1

      // Priority
      if (t.priority in priorityDistribution) {
        priorityDistribution[t.priority]++
      }
    })

    const totalTickets = rawTickets.length
    const overallResolved = rawTickets.filter((t) => t.status === "Resolved").length
    const overallResolutionRate = totalTickets ? Math.round((overallResolved / totalTickets) * 100) : 0

    // Multi-tier category chart data
    const categoryBarData = [
      {
        name: "NOC (Network)",
        Total: nocTotal,
        Active: nocOpen,
        Resolved: nocTotal - nocOpen,
        fill: DOMAIN_COLORS.NOC.primary,
      },
      {
        name: "SOC (Security)",
        Total: socTotal,
        Active: socOpen,
        Resolved: socTotal - socOpen,
        fill: DOMAIN_COLORS.SOC.primary,
      },
      {
        name: "INFRA (Access)",
        Total: infraTotal,
        Active: infraOpen,
        Resolved: infraTotal - infraOpen,
        fill: DOMAIN_COLORS.INFRA.primary,
      },
    ]

    // Radial / Donut breakdown of volume
    const volumeShareData = [
      { name: "NOC Team", value: nocTotal, fill: DOMAIN_COLORS.NOC.primary },
      { name: "SOC Team", value: socTotal, fill: DOMAIN_COLORS.SOC.primary },
      { name: "INFRA Team", value: infraTotal, fill: DOMAIN_COLORS.INFRA.primary },
    ]

    // Severity matrix
    const severityData = [
      { priority: "Critical", count: priorityDistribution.Critical, fill: "#ef4444" },
      { priority: "High", count: priorityDistribution.High, fill: "#f97316" },
      { priority: "Medium", count: priorityDistribution.Medium, fill: "#3b82f6" },
      { priority: "Low", count: priorityDistribution.Low, fill: "#10b981" },
    ]

    // Top Sites activity
    const topSites = Object.entries(siteDistribution)
      .map(([site, count]) => ({ site, count }))
      .sort((a, b) => b.count - a.count)

    // Top Critical / High Priority Action Queue
    const topUrgentTickets = [...rawTickets]
      .filter((t) => t.status !== "Resolved")
      .sort((a, b) => {
        const pOrder: Record<string, number> = { Critical: 4, High: 3, Medium: 2, Low: 1 }
        return (pOrder[b.priority] || 0) - (pOrder[a.priority] || 0)
      })
      .slice(0, 5)

    return {
      totalTickets,
      overallResolved,
      overallResolutionRate,
      noc: { total: nocTotal, open: nocOpen, critical: nocCritical },
      soc: { total: socTotal, open: socOpen, critical: socCritical },
      infra: { total: infraTotal, open: infraOpen, critical: infraCritical },
      categoryBarData,
      volumeShareData,
      severityData,
      topSites,
      topUrgentTickets,
    }
  }, [rawTickets])

  // Compute Top Solvers per team (NOC, SOC, INFRA) from applied Resolved changes
  const topSolvers = useMemo(() => {
    const changes = changesQuery.data?.items ?? []
    const ticketCategory = new Map(rawTickets.map((t) => [t.id, t.category]))
    const counts: Record<"NOC" | "SOC" | "INFRA", Record<string, number>> = {
      NOC: {},
      SOC: {},
      INFRA: {},
    }

    changes.forEach((c) => {
      if (c.action !== "set_status" || c.value !== "Resolved" || c.status !== "applied") {
        return
      }
      const solver = c.created_by_name || c.created_by
      const cat = (ticketCategory.get(c.ticket_id) ?? "").toLowerCase()
      const team: "NOC" | "SOC" | "INFRA" = cat.includes("network")
        ? "NOC"
        : cat.includes("security")
          ? "SOC"
          : "INFRA"
      counts[team][solver] = (counts[team][solver] || 0) + 1
    })

    const rank = (team: "NOC" | "SOC" | "INFRA") =>
      Object.entries(counts[team])
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5)

    return {
      NOC: rank("NOC"),
      SOC: rank("SOC"),
      INFRA: rank("INFRA"),
    }
  }, [changesQuery.data, rawTickets])

  if (ticketsQuery.isPending) {
    return (
      <div className="mx-auto w-full max-w-7xl space-y-6" aria-busy>
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 pb-16">
      {/* Header section with quick refresh */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          icon={BarChart3Icon}
          title="Operations Command Analytics"
          description="Real-time multi-tenant telemetry and volume distribution across NOC, SOC, and INFRA teams."
        />
        <Button
          variant="outline"
          size="sm"
          className="gap-2 self-start text-xs sm:self-auto"
          onClick={() => ticketsQuery.refetch()}
        >
          <RefreshCwIcon className={cn("size-3.5", ticketsQuery.isFetching && "animate-spin")} />
          <span>Sync telemetry</span>
        </Button>
      </div>

      {/* TOP TRIO STATS: NOC, SOC, INFRA TOTALS & HEALTH */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {/* NOC Card */}
        <Card className="relative overflow-hidden border-sky-500/20 bg-gradient-to-br from-card via-card to-sky-950/20 shadow-xs">
          <div className="absolute top-0 right-0 h-24 w-24 translate-x-6 -translate-y-6 rounded-full bg-sky-500/10 blur-xl" />
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/10 px-2 py-0.5 text-xs font-semibold text-sky-400">
                <NetworkIcon className="size-3" />
                NOC Team
              </span>
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Network Operations Center
              </CardTitle>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-400">
              <ActivityIcon className="size-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline justify-between">
              <div className="text-3xl font-extrabold tracking-tight text-foreground">
                {stats.noc.total}
              </div>
              <span className="text-xs text-muted-foreground">Total Tickets</span>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-sky-500/10 pt-3 text-xs">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-full bg-sky-400 animate-pulse" />
                {stats.noc.open} Active
              </span>
              <span className="font-medium text-amber-400">
                {stats.noc.critical} Critical/High
              </span>
            </div>
          </CardContent>
        </Card>

        {/* SOC Card */}
        <Card className="relative overflow-hidden border-rose-500/20 bg-gradient-to-br from-card via-card to-rose-950/20 shadow-xs">
          <div className="absolute top-0 right-0 h-24 w-24 translate-x-6 -translate-y-6 rounded-full bg-rose-500/10 blur-xl" />
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/10 px-2 py-0.5 text-xs font-semibold text-rose-400">
                <ShieldCheckIcon className="size-3" />
                SOC Team
              </span>
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Security Operations Center
              </CardTitle>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-400">
              <FlameIcon className="size-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline justify-between">
              <div className="text-3xl font-extrabold tracking-tight text-foreground">
                {stats.soc.total}
              </div>
              <span className="text-xs text-muted-foreground">Total Tickets</span>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-rose-500/10 pt-3 text-xs">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-full bg-rose-400 animate-pulse" />
                {stats.soc.open} Active
              </span>
              <span className="font-medium text-rose-400">
                {stats.soc.critical} Critical/High
              </span>
            </div>
          </CardContent>
        </Card>

        {/* INFRA Card */}
        <Card className="relative overflow-hidden border-emerald-500/20 bg-gradient-to-br from-card via-card to-emerald-950/20 shadow-xs">
          <div className="absolute top-0 right-0 h-24 w-24 translate-x-6 -translate-y-6 rounded-full bg-emerald-500/10 blur-xl" />
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-400">
                <LayersIcon className="size-3" />
                INFRA Team
              </span>
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Infrastructure & Access
              </CardTitle>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
              <CheckCircle2Icon className="size-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline justify-between">
              <div className="text-3xl font-extrabold tracking-tight text-foreground">
                {stats.infra.total}
              </div>
              <span className="text-xs text-muted-foreground">Total Tickets</span>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-emerald-500/10 pt-3 text-xs">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
                {stats.infra.open} Active
              </span>
              <span className="font-medium text-emerald-400">
                {stats.infra.critical} Critical/High
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* UNIQUE CHARTS SECTION: COMPARATIVE BARS & DONUT VOLUME SHARE */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Domain Comparison Stacked/Grouped Bar Chart (7 Cols) */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold">
                  Team Operations Breakdown
                </CardTitle>
                <CardDescription>
                  Active vs. Resolved resolution status by operational domain
                </CardDescription>
              </div>
              <span className="rounded-md border bg-muted/40 px-2 py-1 text-xs font-mono text-muted-foreground">
                Total: {stats.totalTickets}
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0} initialDimension={{ width: 320, height: 288 }}>
                <BarChart
                  data={stats.categoryBarData}
                  margin={{ top: 20, right: 30, left: 0, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                  <XAxis
                    dataKey="name"
                    stroke="#888888"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#888888"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(15, 23, 42, 0.95)",
                      borderRadius: "8px",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      color: "#fff",
                      fontSize: "12px",
                    }}
                  />
                  <Legend />
                  <Bar dataKey="Active" fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="Resolved" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Volume Share Donut Chart (5 Cols) */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              Operational Volume Share
            </CardTitle>
            <CardDescription>
              Proportion of total incident load by responding division
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center">
            <div className="relative h-64 w-full">
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-extrabold tracking-tight text-foreground tabular-nums">
                  {stats.totalTickets}
                </span>
                <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                  Total
                </span>
              </div>
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0} initialDimension={{ width: 320, height: 288 }}>
                <PieChart>
                  <Pie
                    data={stats.volumeShareData}
                    cx="50%"
                    cy="50%"
                    innerRadius={65}
                    outerRadius={95}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {stats.volumeShareData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(15, 23, 42, 0.95)",
                      borderRadius: "8px",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      color: "#fff",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs">
              {stats.volumeShareData.map((item) => (
                <div key={item.name} className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: item.fill }} />
                  <span className="text-muted-foreground">{item.name}:</span>
                  <span className="font-semibold text-foreground">
                    {item.value} ({stats.totalTickets ? Math.round((item.value / stats.totalTickets) * 100) : 0}%)
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ADDITIONAL ANALYTICS: SEVERITY SPECTRUM & TOP SITES & URGENT QUEUE */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Incident Severity Spectrum (4 Cols) */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Priority Spectrum</CardTitle>
            <CardDescription>Incidents grouped by SLA severity ranking</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4 pt-1">
              {stats.severityData.map((s) => {
                const percent = stats.totalTickets ? Math.round((s.count / stats.totalTickets) * 100) : 0
                return (
                  <div key={s.priority} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">{s.priority}</span>
                      <span className="text-muted-foreground tabular-nums">
                        {s.count} ({percent}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted/60">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${percent}%`,
                          backgroundColor: s.fill,
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Top Sites Impacted (3 Cols) */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Top Active Sites</CardTitle>
            <CardDescription>Locations generating highest telemetry events</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3 pt-1">
              {stats.topSites.map((site, idx) => (
                <li
                  key={site.site}
                  className="flex items-center justify-between rounded-lg border bg-muted/20 px-3 py-2 text-xs"
                >
                  <span className="font-mono font-medium text-foreground">
                    #{idx + 1} {site.site}
                  </span>
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary">
                    {site.count} tickets
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* Top Action Queue: Urgent Tickets Across NOC / SOC / INFRA (5 Cols) */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold">
                  Top Priority Queue
                </CardTitle>
                <CardDescription>High urgency items requiring team triage</CardDescription>
              </div>
              <Link
                href="/"
                className="text-xs font-medium text-primary hover:underline"
              >
                View all &rarr;
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2.5">
              {stats.topUrgentTickets.map((t) => (
                <Link
                  key={t.id}
                  href={`/tickets/${encodeURIComponent(t.id)}`}
                  className="group flex items-start justify-between gap-3 rounded-lg border p-2.5 transition-all hover:border-primary/40 hover:bg-muted/40"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-semibold text-muted-foreground group-hover:text-primary">
                        {t.id}
                      </span>
                      <span className="text-xs text-muted-foreground">•</span>
                      <span className="text-xs font-medium text-foreground">{t.category}</span>
                    </div>
                    <p className="line-clamp-1 text-xs font-medium text-muted-foreground group-hover:text-foreground">
                      {t.subject}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <PriorityBadge priority={t.priority} />
                    <span className="text-[10px] text-muted-foreground">{t.site_id}</span>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* TOP SOLVERS LEADERBOARD: NOC, SOC, INFRA */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <TrophyIcon className="size-4 text-amber-400" />
                <span>Top Solvers by Team</span>
              </CardTitle>
              <CardDescription>
                Engineers with the most resolved &amp; approved tickets across NOC, SOC, and INFRA
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {(
              [
                {
                  key: "NOC",
                  label: "NOC Team",
                  icon: NetworkIcon,
                  badgeClass: "bg-sky-500/10 text-sky-400",
                  pillClass: "bg-sky-500/10 text-sky-400",
                },
                {
                  key: "SOC",
                  label: "SOC Team",
                  icon: ShieldCheckIcon,
                  badgeClass: "bg-rose-500/10 text-rose-400",
                  pillClass: "bg-rose-500/10 text-rose-400",
                },
                {
                  key: "INFRA",
                  label: "INFRA Team",
                  icon: LayersIcon,
                  badgeClass: "bg-emerald-500/10 text-emerald-400",
                  pillClass: "bg-emerald-500/10 text-emerald-400",
                },
              ] as const
            ).map((team) => {
              const Icon = team.icon
              const list = topSolvers[team.key]
              return (
                <div
                  key={team.key}
                  className="rounded-xl border bg-muted/15 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                        team.badgeClass,
                      )}
                    >
                      <Icon className="size-3.5" />
                      {team.label}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {list.length} {list.length === 1 ? "solver" : "solvers"}
                    </span>
                  </div>

                  {list.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">
                      No resolved changes recorded yet.
                    </p>
                  ) : (
                    <ol className="space-y-2">
                      {list.map((solver, idx) => (
                        <li
                          key={solver.name}
                          className="flex items-center justify-between gap-2 rounded-lg border bg-card/70 px-3 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={cn(
                                "flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold",
                                idx === 0
                                  ? "bg-amber-500/20 text-amber-400"
                                  : idx === 1
                                    ? "bg-slate-400/20 text-slate-300"
                                    : idx === 2
                                      ? "bg-orange-500/20 text-orange-400"
                                      : "text-muted-foreground",
                              )}
                            >
                              #{idx + 1}
                            </span>
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-foreground">
                              {solver.name.charAt(0).toUpperCase()}
                            </span>
                            <span className="truncate font-medium text-foreground">
                              {solver.name}
                            </span>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 font-semibold tabular-nums",
                              team.pillClass,
                            )}
                          >
                            {solver.count} solved
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
