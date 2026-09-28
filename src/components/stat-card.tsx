import type { LucideIcon } from "lucide-react"

import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const tones = {
  primary: "bg-primary/10 text-primary",
  sky: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  rose: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
} as const

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "primary",
}: {
  label: string
  /** `undefined` while loading. */
  value: number | undefined
  hint?: string
  icon: LucideIcon
  tone?: keyof typeof tones
}) {
  return (
    <Card className="flex-row items-center gap-4 px-4 py-4">
      <div
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-lg",
          tones[tone],
        )}
      >
        <Icon className="size-5" />
      </div>
      <div className="min-w-0 space-y-0.5">
        <p className="truncate text-sm text-muted-foreground">{label}</p>
        {value === undefined ? (
          <Skeleton className="h-7 w-12" />
        ) : (
          <p className="text-2xl leading-7 font-semibold tracking-tight tabular-nums">
            {value}
          </p>
        )}
        {hint && <p className="truncate text-xs text-muted-foreground">{hint}</p>}
      </div>
    </Card>
  )
}
