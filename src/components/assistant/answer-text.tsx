import { CheckIcon, CopyIcon, TerminalIcon } from "lucide-react"
import { useState, type ReactNode } from "react"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { ChatCitation } from "@/lib/api/types"
import { cn } from "@/lib/utils"

type InlineContext = {
  citations: Map<number, ChatCitation>
  /** Ticket IDs a tool actually returned; only these become links. */
  tickets: Set<string>
  onCite: (source: number) => void
  onOpenTicket: (ticketId: string) => void
}

type Block =
  | { kind: "table"; headers: string[]; rows: string[][] }
  | { kind: "paragraph"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "list"; ordered: boolean; items: string[]; start?: number }
  | { kind: "code"; language: string; lines: string[] }

const HEADING = /^#{1,4}\s+(.*)$/
const BULLET = /^\s*[-*•]\s+(.*)$/
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/
// A code fence, possibly after text on the same line ("Set the speed: ```shell").
const FENCE_OPEN = /^(.*?)```\s*([\w+-]*)\s*$/
const FENCE_CLOSE = /^\s*```\s*$/
// A whole code block on one line: "Set the speed: ```shell Device(config-if)# speed 100```".
const FENCE_INLINE =
  /^(.*?)```(?:(shell|bash|cmd|console|text|cli|ios)\b)?\s*(.+?)\s*```\s*$/
// Splits one-line CLI runs before each prompt: "Device# ... Device(config)# ...".
const CLI_PROMPT = /\s+(?=[\w.-]+(?:\([\w-]+\))?[#>]\s)/
// Bold, inline code, citation markers and ticket-like IDs (INC-1035, SR-22).
const INLINE =
  /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[\d{1,2}\]|\b[A-Z]{2,5}-(?:[A-Z0-9]+-)*\d{1,8}\b)/g

function tableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, "|").replace(/\\\\/g, "\\"))
}

/** Splits the model's light Markdown into blocks. Never renders raw HTML. */
export function parseBlocks(content: string): Block[] {
  const blocks: Block[] = []
  let paragraph: string[] = []
  let code: { language: string; lines: string[] } | null = null

  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ kind: "paragraph", text: paragraph.join(" ") })
    paragraph = []
  }

  const pushCode = (language: string, lines: string[]) => {
    flushParagraph()
    blocks.push({ kind: "code", language, lines })
  }

  const pushText = (line: string) => {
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
      if (last?.kind === "list" && last.ordered === ordered) {
        last.items.push(item[1])
      } else {
        const list: Extract<Block, { kind: "list" }> = {
          kind: "list",
          ordered,
          items: [item[1]],
        }
        // Steps split by code blocks keep counting: 1, [code], 2, [code], 3.
        const start = ordered ? nextStepNumber(blocks) : 1
        if (start > 1) list.start = start
        blocks.push(list)
      }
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

  const lines = content.split("\n")
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const line = lines[lineIndex]
    if (code) {
      if (FENCE_CLOSE.test(line)) {
        pushCode(code.language, code.lines)
        code = null
      } else {
        code.lines.push(line.replace(/^\s{0,4}/, ""))
      }
      continue
    }

    if (line.includes("|") && lines[lineIndex + 1]?.includes("|")) {
      const headers = tableCells(line)
      const separators = tableCells(lines[lineIndex + 1])
      if (
        headers.length === separators.length &&
        separators.every((cell) => /^:?-{3,}:?$/.test(cell))
      ) {
        flushParagraph()
        const rows: string[][] = []
        lineIndex++
        while (lines[lineIndex + 1]?.includes("|")) {
          const cells = tableCells(lines[lineIndex + 1])
          if (cells.length !== headers.length) break
          rows.push(cells)
          lineIndex++
        }
        blocks.push({ kind: "table", headers, rows })
        continue
      }
    }

    const inline = line.includes("```") ? FENCE_INLINE.exec(line) : null
    const open = inline ? null : line.includes("```") ? FENCE_OPEN.exec(line) : null
    if (inline) {
      if (inline[1].trim()) pushText(inline[1].trimEnd())
      pushCode(inline[2] ?? "", inline[3].split(CLI_PROMPT))
    } else if (open) {
      if (open[1].trim()) pushText(open[1].trimEnd())
      flushParagraph()
      code = { language: open[2], lines: [] }
    } else {
      pushText(line)
    }
  }
  // A block still open while the answer streams in is shown as it stands.
  if (code?.lines.length) pushCode(code.language, code.lines)
  flushParagraph()
  return blocks
}

/** Code blocks and bullet points directly under a numbered step belong to it. */
const belongsToStep = (block: Block | undefined) =>
  block?.kind === "code" || (block?.kind === "list" && !block.ordered)

/** The numbered list the given block sits under, if only step details come between. */
function parentStep(blocks: Block[], before: number) {
  let index = before - 1
  while (belongsToStep(blocks[index])) index--
  const step = blocks[index]
  return index < before - 1 && step?.kind === "list" && step.ordered ? step : null
}

/** The number the next ordered list should start at, if it continues earlier steps. */
function nextStepNumber(blocks: Block[]): number {
  const step = parentStep(blocks, blocks.length)
  return step ? (step.start ?? 1) + step.items.length : 1
}

// A device prompt before a command: "Device#", "Switch(config-if)#", "Router>".
const PROMPT = /^([\w.-]+(?:\([\w-]+\))?[#>])\s?(.*)$/

function CodeBlock({
  language,
  lines,
  nested,
}: {
  language: string
  lines: string[]
  /** Sits under a numbered step, so it is indented to line up with the step text. */
  nested: boolean
}) {
  const [copied, setCopied] = useState(false)
  const parsed = lines.map((line) => {
    const match = PROMPT.exec(line)
    return match ? { prompt: match[1], command: match[2] } : { prompt: "", command: line }
  })
  // Prompts are not part of the command: copy only what is typed into the device.
  const isCli = parsed.some((line) => line.prompt)
  const label =
    language && !["shell", "bash", "text"].includes(language) ? language : null

  const copy = async () => {
    const text = parsed.map((line) => (isCli ? line.command : line.prompt + line.command))
    try {
      await navigator.clipboard.writeText(text.join("\n"))
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard can be blocked (insecure origin, permissions); nothing to undo.
    }
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border border-border bg-zinc-950 text-zinc-100 shadow-sm dark:bg-black/60",
        nested && "ml-6",
      )}
    >
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-3 py-1.5 text-[0.7rem] text-zinc-400">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <TerminalIcon className="size-3.5" />
          {isCli ? "CLI commands" : (label ?? "Code")}
        </span>
        <button
          type="button"
          onClick={copy}
          aria-label={
            copied ? "Copied" : isCli ? "Copy commands without prompts" : "Copy"
          }
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {copied ? (
            <CheckIcon className="size-3.5" />
          ) : (
            <CopyIcon className="size-3.5" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto px-3.5 py-3 font-mono text-[0.84rem] leading-6">
        <code>
          {parsed.map((line, index) => (
            <span key={index} className="block whitespace-pre">
              {line.prompt && (
                <span className="text-zinc-500 select-none">{line.prompt} </span>
              )}
              <span className="font-semibold text-emerald-300">{line.command}</span>
            </span>
          ))}
        </code>
      </pre>
    </div>
  )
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
  animateStructured = false,
  ...context
}: {
  content: string
  /** Rendered at the end of the last block, e.g. a caret while streaming. */
  trailing?: ReactNode
  animateStructured?: boolean
} & InlineContext) {
  const blocks = parseBlocks(content)
  const end = (index: number) => (index === blocks.length - 1 ? trailing : null)
  return (
    <div className="min-w-0 space-y-3 text-[0.94rem] leading-7 [overflow-wrap:anywhere] text-foreground/90">
      {blocks.map((block, index) => {
        if (block.kind === "table") {
          return (
            <div
              key={index}
              className={cn(
                "overflow-x-auto rounded-lg border",
                animateStructured &&
                  "animate-in duration-150 fade-in motion-reduce:animate-none",
              )}
            >
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    {block.headers.map((header, column) => (
                      <th
                        key={column}
                        scope="col"
                        className="border-b px-3 py-2 font-semibold"
                      >
                        {renderInline(header, context)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rowIndex) => (
                    <tr key={rowIndex} className="border-b last:border-0">
                      {row.map((value, column) => (
                        <td key={column} className="px-3 py-2 align-top">
                          {renderInline(value, context)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {end(index)}
            </div>
          )
        }
        if (block.kind === "code") {
          return (
            <div
              key={index}
              className={
                animateStructured
                  ? "animate-in duration-150 fade-in motion-reduce:animate-none"
                  : undefined
              }
            >
              <CodeBlock
                language={block.language}
                lines={block.lines}
                nested={parentStep(blocks, index + 1) !== null}
              />
            </div>
          )
        }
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
              start={block.ordered ? block.start : undefined}
              className={
                block.ordered
                  ? "list-decimal space-y-1.5 pl-5 marker:font-mono marker:text-xs marker:text-muted-foreground"
                  : cn(
                      "list-disc space-y-1.5 pl-5 marker:text-muted-foreground/60",
                      // Bullets under a numbered step are indented to sit inside it.
                      parentStep(blocks, index + 1) && "ml-6",
                    )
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
