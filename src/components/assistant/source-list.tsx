"use client"

import { BookOpenIcon, ChevronRightIcon } from "lucide-react"

import { ClassificationBadge } from "@/components/knowledge/classification-badge"
import { useDocumentPreview } from "@/components/knowledge/document-preview"
import { Button } from "@/components/ui/button"
import type { ChatCitation } from "@/lib/api/types"
import { cn } from "@/lib/utils"

export const sourceAnchor = (messageId: string, source: number) =>
  `source-${messageId}-${source}`

function SourceRow({
  citation,
  messageId,
}: {
  citation: ChatCitation
  messageId: string
}) {
  const openPreview = useDocumentPreview()
  return (
    <li
      id={sourceAnchor(messageId, citation.source)}
      // Briefly outlined when its [n] marker is clicked (see focusSource).
      className="group/source scroll-mt-24 rounded-lg border bg-card p-3 transition-[box-shadow,border-color] duration-500 data-[flash=true]:border-primary/50 data-[flash=true]:ring-3 data-[flash=true]:ring-primary/15"
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-px inline-flex size-5 shrink-0 items-center justify-center rounded-[5px] bg-primary/10 font-mono text-[0.7rem] font-semibold text-primary tabular-nums">
          {citation.source}
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-sm leading-snug font-medium">{citation.title}</p>
            <ClassificationBadge classification={citation.classification} />
          </div>
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span>
              Page {citation.page}
              {citation.section && <> · {citation.section}</>} · v{citation.version}
            </span>
            <Button
              size="xs"
              variant="link"
              className="h-auto px-0"
              onClick={() => openPreview(citation)}
            >
              <BookOpenIcon data-icon="inline-start" />
              Open page {citation.page}
            </Button>
          </div>
          <p className="line-clamp-3 text-[0.82rem] leading-relaxed text-muted-foreground group-data-[flash=true]/source:line-clamp-none">
            {citation.snippet}
          </p>
        </div>
      </div>
    </li>
  )
}

export function focusSource(messageId: string, source: number) {
  const element = document.getElementById(sourceAnchor(messageId, source))
  if (!element) return
  element.closest("details")?.setAttribute("open", "")
  element.scrollIntoView({ behavior: "smooth", block: "nearest" })
  element.dataset.flash = "true"
  window.setTimeout(() => {
    element.dataset.flash = "false"
  }, 1600)
}

export function SourceList({
  citations,
  messageId,
}: {
  citations: ChatCitation[]
  messageId: string
}) {
  const cited = citations.filter((citation) => citation.cited)
  const other = citations.filter((citation) => !citation.cited)
  if (citations.length === 0) return null

  return (
    <div className="space-y-2">
      {cited.length > 0 && (
        <>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Sources
          </p>
          <ul className="grid gap-2">
            {cited.map((citation) => (
              <SourceRow
                key={citation.source}
                citation={citation}
                messageId={messageId}
              />
            ))}
          </ul>
        </>
      )}
      {other.length > 0 && (
        <details className="group/other">
          <summary
            className={cn(
              "flex cursor-pointer list-none items-center gap-1.5 text-xs text-muted-foreground select-none hover:text-foreground [&::-webkit-details-marker]:hidden",
              cited.length === 0 && "font-medium tracking-wide uppercase",
            )}
          >
            <ChevronRightIcon className="size-3.5 transition-transform group-open/other:rotate-90" />
            {cited.length > 0
              ? `${other.length} more ${other.length === 1 ? "passage" : "passages"} read`
              : `Passages read (${other.length}), not cited in the answer`}
          </summary>
          <ul className="mt-2 grid gap-2">
            {other.map((citation) => (
              <SourceRow
                key={citation.source}
                citation={citation}
                messageId={messageId}
              />
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
