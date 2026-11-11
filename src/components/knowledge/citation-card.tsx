"use client"

import { FileTextIcon } from "lucide-react"
import { memo } from "react"

import { ClassificationBadge } from "@/components/knowledge/classification-badge"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import type { KnowledgeSearchResult } from "@/lib/api/types"

export const CitationCard = memo(function CitationCard({
  result,
  rank,
}: {
  result: KnowledgeSearchResult
  rank: number
}) {
  const { citation } = result
  return (
    <Card size="sm">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="flex items-start gap-2">
            <FileTextIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span><span className="sr-only">Result {rank}: </span>{citation.title}</span>
          </CardTitle>
          <ClassificationBadge classification={result.classification} />
        </div>
        <p className="text-xs text-muted-foreground">
          Page {citation.page}{citation.section && <> · {citation.section}</>} · v{citation.version}
        </p>
        <p className="text-xs text-muted-foreground">PDF preview and download are disabled.</p>
      </CardHeader>
    </Card>
  )
})
