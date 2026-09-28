"use client"

import { memo } from "react"
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts"

import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"

const chartConfig = {
  count: { label: "Tickets", color: "var(--series-1)" },
} satisfies ChartConfig

// Fixed order so bars don't jump around when a filter removes a status.
const STATUS_ORDER = ["Open", "In progress", "Resolved"]

function orderedCounts(counts: Record<string, number>) {
  const known = STATUS_ORDER.filter((status) => status in counts)
  const other = Object.keys(counts).filter((status) => !STATUS_ORDER.includes(status))
  return [...known, ...other].map((status) => ({ status, count: counts[status] }))
}

export const TicketStatusChart = memo(function TicketStatusChart({
  counts,
}: {
  counts: Record<string, number>
}) {
  const data = orderedCounts(counts)

  if (data.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
        No tickets match the current filters.
      </div>
    )
  }

  return (
    <ChartContainer
      config={chartConfig}
      className="h-56 w-full"
      role="img"
      aria-label={`Tickets by status: ${data.map((d) => `${d.status} ${d.count}`).join(", ")}`}
    >
      <BarChart data={data} margin={{ top: 20, left: -20, right: 8 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="status" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
        <ChartTooltip
          cursor={{ fill: "var(--muted)" }}
          content={<ChartTooltipContent />}
        />
        <Bar
          dataKey="count"
          fill="var(--color-count)"
          radius={[4, 4, 0, 0]}
          maxBarSize={48}
          isAnimationActive={false}
        >
          <LabelList
            dataKey="count"
            position="top"
            className="fill-muted-foreground"
            fontSize={12}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  )
})
