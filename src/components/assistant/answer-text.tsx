import type { ReactNode } from "react"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { ChatCitation } from "@/lib/api/types"

type InlineContext = {
  citations: Map<number, ChatCitation>
  /** Ticket IDs a tool actually returned; only these become links. */
  tickets: Set<string>
  onCite: (source: number) => void
  onOpenTicket: (ticketId: string) => void
}

type Block =
  | { kind: "paragraph"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }

const HEADING = /^#{1,4}\s+(.*)$/
const BULLET = /^\s*[-*•]\s+(.*)$/
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/
// Bold, inline code, citation markers and ticket-like IDs (INC-1035, SR-22).
const INLINE = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[\d{1,2}\]|\b[A-Z]{2,5}-\d{2,6}\b)/g

/** Splits the model's light Markdown into blocks. Never renders raw HTML. */
export function parseBlocks(content: string): Block[] {
  const blocks: Block[] = []
  let paragraph: string[] = []

  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ kind: "paragraph", text: paragraph.join(" ") })
    paragraph = []
  }

  for (const line of content.split("\n")) {
    const heading = HEADING.exec(line)
    const bullet = BULLET.exec(line)
    const numbered = bullet ? null : NUMBERED.exec(line)
    const item = bullet ?? numbered

    if (!line.trim()) {
      flushParagraph()
    } else if (heading) {
      flushParagraph()
      blocks.push({ kind: "heading", text: heading[1] })
    } else if (item) {
      flushParagraph()
      const ordered = numbered !== null
      const last = blocks.at(-1)
      if (last?.kind === "list" && last.ordered === ordered) last.items.push(item[1])
      else blocks.push({ kind: "list", ordered, items: [item[1]] })
    } else {
      const last = blocks.at(-1)
      // An indented line right after a list item continues that item.
      if (!paragraph.length && last?.kind === "list" && /^\s{2,}/.test(line)) {
        last.items[last.items.length - 1] += ` ${line.trim()}`
      } else {
        paragraph.push(line.trim())
      }
    }
  }
  flushParagraph()
  return blocks
}

function CitationMarker({
  citation,
  onCite,
}: {
  citation: ChatCitation
  onCite: (source: number) => void
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={`Source ${citation.source}: ${citation.title}, page ${citation.page}`}
            onClick={() => onCite(citation.source)}
            className="mx-0.5 inline-flex h-[1.15rem] min-w-[1.15rem] -translate-y-px items-center justify-center rounded-[5px] border border-primary/25 bg-primary/[0.07] px-1 align-middle font-mono text-[0.68rem] font-semibold text-primary tabular-nums transition-colors hover:border-primary/50 hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
          />
        }
      >
        {citation.source}
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        <p className="font-medium">{citation.title}</p>
        <p className="opacity-80">
          Page {citation.page}
          {citation.section && <> · {citation.section}</>}
        </p>
      </TooltipContent>
    </Tooltip>
  )
}

function renderInline(text: string, context: InlineContext): ReactNode[] {
  return text.split(INLINE).map((part, index) => {
    if (index % 2 === 0) return part
    if (part.startsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>
    if (part.startsWith("`")) {
      return (
        <code
          key={index}
          className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] text-foreground"
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    if (part.startsWith("[")) {
      const citation = context.citations.get(Number(part.slice(1, -1)))
      return citation ? (
        <CitationMarker key={index} citation={citation} onCite={context.onCite} />
      ) : null
    }
    if (context.tickets.has(part)) {
      return (
        <button
          key={index}
          type="button"
          onClick={() => context.onOpenTicket(part)}
          className="rounded-[5px] bg-muted px-1 py-px font-mono text-[0.85em] font-medium text-foreground underline decoration-muted-foreground/40 decoration-dotted underline-offset-[3px] transition-colors hover:bg-accent hover:text-accent-foreground hover:decoration-current"
        >
          {part}
        </button>
      )
    }
    return (
      <span key={index} className="font-mono text-[0.9em]">
        {part}
      </span>
    )
  })
}

export function AnswerText({
  content,
  trailing,
  ...context
}: {
  content: string
  /** Rendered at the end of the last block, e.g. a caret while streaming. */
  trailing?: ReactNode
} & InlineContext) {
  const blocks = parseBlocks(content)
  const end = (index: number) => (index === blocks.length - 1 ? trailing : null)
  return (
    <div className="space-y-3 text-[0.94rem] leading-7 text-foreground/90">
      {blocks.map((block, index) => {
        if (block.kind === "heading") {
          return (
            <p key={index} className="pt-1 font-semibold text-foreground">
              {renderInline(block.text, context)}
              {end(index)}
            </p>
          )
        }
        if (block.kind === "list") {
          const List = block.ordered ? "ol" : "ul"
          return (
            <List
              key={index}
              className={
                block.ordered
                  ? "list-decimal space-y-1.5 pl-5 marker:font-mono marker:text-xs marker:text-muted-foreground"
                  : "list-disc space-y-1.5 pl-5 marker:text-muted-foreground/60"
              }
            >
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex} className="pl-1">
                  {renderInline(item, context)}
                  {itemIndex === block.items.length - 1 && end(index)}
                </li>
              ))}
            </List>
          )
        }
        return (
          <p key={index}>
            {renderInline(block.text, context)}
            {end(index)}
          </p>
        )
      })}
    </div>
  )
}
