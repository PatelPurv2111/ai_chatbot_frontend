import { FileTextIcon } from "lucide-react"
import { memo, type ReactNode } from "react"

import { ClassificationBadge } from "@/components/knowledge/classification-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { KnowledgeSearchResult } from "@/lib/api/types"

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/** Wraps query terms in <mark>; terms arrive longest-first from the API. */
export function highlight(text: string, terms: string[]): ReactNode[] {
  const usable = terms.filter((term) => term.length > 1)
  if (usable.length === 0) return [text]
  const pattern = new RegExp(`(${usable.map(escapeRegExp).join("|")})`, "gi")
  return text.split(pattern).map((part, index) =>
    index % 2 === 1 ? (
      <mark
        key={index}
        className="rounded-sm bg-yellow-200/70 px-0.5 dark:bg-yellow-500/30"
      >
        {part}
      </mark>
    ) : (
      part
    ),
  )
}

export const CitationCard = memo(function CitationCard({
  result,
  terms,
  rank,
}: {
  result: KnowledgeSearchResult
  terms: string[]
  rank: number
}) {
  const { citation } = result
  return (
    <Card size="sm" className="transition-shadow hover:shadow-md">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="flex items-start gap-2">
            <FileTextIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span>
              <span className="sr-only">Result {rank}: </span>
              {citation.title}
            </span>
          </CardTitle>
          <ClassificationBadge classification={result.classification} />
        </div>
        <p className="text-xs text-muted-foreground">
          Page {citation.page}
          {citation.section && <> · {citation.section}</>} · v{citation.version}
        </p>
      </CardHeader>
      <CardContent>
        <blockquote className="border-l-2 pl-3 text-sm leading-relaxed text-muted-foreground">
          {highlight(result.snippet, terms)}
        </blockquote>
      </CardContent>
    </Card>
  )
})
