import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

const priorityVariant: Record<
  string,
  "destructive" | "default" | "secondary" | "outline"
> = {
  critical: "destructive",
  high: "default",
  medium: "secondary",
  low: "outline",
}

const statusDot: Record<string, string> = {
  open: "bg-sky-500",
  "in progress": "bg-amber-500",
  resolved: "bg-emerald-500",
}

export function PriorityBadge({ priority }: { priority: string }) {
  return (
    <Badge variant={priorityVariant[priority.toLowerCase()] ?? "outline"}>
      {priority}
    </Badge>
  )
}

/** Status is always shown as text; the dot is a secondary cue, never the only one. */
export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className="gap-1.5">
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full",
          statusDot[status.toLowerCase()] ?? "bg-muted-foreground",
        )}
      />
      {status}
    </Badge>
  )
}
