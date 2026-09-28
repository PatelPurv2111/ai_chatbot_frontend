import { LockIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"

const variants: Record<string, "outline" | "secondary" | "destructive"> = {
  public: "outline",
  internal: "secondary",
  restricted: "destructive",
}

export function ClassificationBadge({ classification }: { classification: string }) {
  return (
    <Badge variant={variants[classification] ?? "outline"} className="capitalize">
      {classification === "restricted" && <LockIcon data-icon="inline-start" />}
      {classification}
    </Badge>
  )
}
