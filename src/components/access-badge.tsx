import {
  EyeIcon,
  EyeOffIcon,
  MessageSquareIcon,
  PencilIcon,
  ShieldCheckIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import type { TicketAccess } from "@/lib/api/types"
import { accessHints, accessLabels } from "@/lib/roles"
import { cn } from "@/lib/utils"

const styles: Record<TicketAccess, string> = {
  none: "border-transparent bg-muted text-muted-foreground",
  read: "border-border text-muted-foreground",
  comment: "border-sky-500/30 bg-sky-500/[0.06] text-sky-700 dark:text-sky-300",
  work: "border-amber-500/30 bg-amber-500/[0.07] text-amber-700 dark:text-amber-300",
  manage:
    "border-emerald-500/30 bg-emerald-500/[0.08] text-emerald-700 dark:text-emerald-300",
}

const icons = {
  none: EyeOffIcon,
  read: EyeIcon,
  comment: MessageSquareIcon,
  work: PencilIcon,
  manage: ShieldCheckIcon,
} satisfies Record<TicketAccess, typeof EyeIcon>

/** One access level, e.g. "Manage", with its meaning as a tooltip. */
export function AccessBadge({
  level,
  className,
}: {
  level: TicketAccess
  className?: string
}) {
  const Icon = icons[level]
  return (
    <Badge
      variant="outline"
      title={accessHints[level]}
      className={cn("gap-1 font-medium", styles[level], className)}
    >
      <Icon aria-hidden data-icon="inline-start" />
      {accessLabels[level]}
    </Badge>
  )
}
