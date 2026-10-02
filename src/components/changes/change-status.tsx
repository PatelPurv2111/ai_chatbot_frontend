import {
  BanIcon,
  CheckCircle2Icon,
  ClockIcon,
  FileEditIcon,
  LoaderIcon,
  TriangleAlertIcon,
  XCircleIcon,
} from "lucide-react"
import type { ComponentType } from "react"

import { Badge } from "@/components/ui/badge"
import type { ChangeAction, ChangeStatus, TicketChange } from "@/lib/api/types"
import { cn } from "@/lib/utils"

type Look = {
  label: string
  icon: ComponentType<{ className?: string }>
  className: string
}

/** Plain words, not jargon: the state a person cares about. */
const looks: Record<ChangeStatus, Look> = {
  draft: {
    label: "Needs your confirmation",
    icon: FileEditIcon,
    className: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
  pending_approval: {
    label: "Waiting for approval",
    icon: ClockIcon,
    className: "border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-400",
  },
  applying: {
    label: "Applying",
    icon: LoaderIcon,
    className: "border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-400",
  },
  applied: {
    label: "Applied",
    icon: CheckCircle2Icon,
    className:
      "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  },
  rejected: {
    label: "Rejected",
    icon: XCircleIcon,
    className: "border-destructive/40 bg-destructive/10 text-destructive",
  },
  cancelled: {
    label: "Cancelled",
    icon: BanIcon,
    className: "text-muted-foreground",
  },
  expired: {
    label: "Expired",
    icon: ClockIcon,
    className: "text-muted-foreground",
  },
  failed: {
    label: "Did not go through",
    icon: TriangleAlertIcon,
    className: "border-destructive/40 bg-destructive/10 text-destructive",
  },
}

export function ChangeStatusBadge({ status }: { status: ChangeStatus }) {
  const look = looks[status] ?? looks.draft
  return (
    <Badge variant="outline" className={cn("gap-1", look.className)}>
      <look.icon
        aria-hidden
        className={cn(
          "size-3",
          status === "applying" && "animate-spin motion-reduce:animate-none",
        )}
      />
      <span className="sr-only">Status: </span>
      {look.label}
    </Badge>
  )
}

export const actionLabels: Record<ChangeAction, string> = {
  add_comment: "Add a comment",
  set_status: "Change status",
  set_priority: "Change priority",
}

/** One line describing the change itself, e.g. "Status: Open → Resolved". */
export function changeSummary(change: TicketChange): string {
  if (change.action === "add_comment") return "Comment"
  const field = change.action === "set_status" ? "Status" : "Priority"
  return `${field}: ${change.previous_value ?? "?"} → ${change.value}`
}
