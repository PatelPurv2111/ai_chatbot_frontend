"use client"

import { ArrowUpIcon, SquareIcon } from "lucide-react"
import { type FormEvent, type KeyboardEvent, forwardRef, useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export const MAX_MESSAGE_LENGTH = 4000

const SLASH_COMMANDS = [
  {
    command: "/summarize",
    label: "Summarize incident",
    prompt: "Summarize the current status, impact, and next steps for ",
  },
  {
    command: "/rca",
    label: "Root cause analysis",
    prompt: "Analyze the root cause and contributing factors for ",
  },
  {
    command: "/change",
    label: "Draft change request",
    prompt: "Draft a change request with rollback plan and validation steps for ",
  },
  {
    command: "/sop",
    label: "Find procedure / SOP",
    prompt: "Find the standard operating procedure and step-by-step instructions for ",
  },
  {
    command: "/status",
    label: "Active tickets & alerts",
    prompt: "List all active high-priority incidents and pending change requests.",
  },
] as const

type ComposerProps = {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  onStop: () => void
  busy: boolean
  revealing?: boolean
  onReveal?: () => void
}

export const Composer = forwardRef<HTMLTextAreaElement, ComposerProps>(function Composer(
  { value, onChange, onSubmit, onStop, busy, revealing, onReveal },
  ref,
) {
  const canSend = !busy && value.trim().length > 0
  const nearLimit = value.length > MAX_MESSAGE_LENGTH * 0.85
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [dismissedQuery, setDismissedQuery] = useState<string | null>(null)

  const slashQuery =
    value.startsWith("/") && !value.includes(" ") ? value.toLowerCase() : null
  const matchingCommands = useMemo(() => {
    if (!slashQuery || dismissedQuery === slashQuery) return []
    return SLASH_COMMANDS.filter(
      (item) =>
        item.command.startsWith(slashQuery) ||
        item.label.toLowerCase().includes(slashQuery.slice(1)),
    )
  }, [slashQuery, dismissedQuery])

  const showCommands = matchingCommands.length > 0
  const activeIndex = showCommands
    ? Math.min(selectedIndex, matchingCommands.length - 1)
    : 0

  function applyCommand(prompt: string) {
    onChange(prompt)
    setSelectedIndex(0)
    setDismissedQuery(null)
  }

  function submit(event?: FormEvent) {
    event?.preventDefault()
    if (canSend) onSubmit()
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (showCommands) {
      if (event.key === "ArrowDown") {
        event.preventDefault()
        setSelectedIndex((prev) => (prev + 1) % matchingCommands.length)
        return
      }
      if (event.key === "ArrowUp") {
        event.preventDefault()
        setSelectedIndex(
          (prev) => (prev - 1 + matchingCommands.length) % matchingCommands.length,
        )
        return
      }
      if (event.key === "Escape") {
        event.preventDefault()
        setDismissedQuery(slashQuery)
        return
      }
      if (
        (event.key === "Enter" || event.key === "Tab") &&
        !event.shiftKey &&
        !event.nativeEvent.isComposing
      ) {
        event.preventDefault()
        applyCommand(matchingCommands[activeIndex].prompt)
        return
      }
    }

    // Enter sends; Shift+Enter adds a line. Ignore Enter while composing (IME).
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit()
    }
  }

  return (
    <form
      onSubmit={submit}
      className="group/composer relative rounded-xl border bg-card shadow-xs transition-[border-color,box-shadow] focus-within:border-ring/60 focus-within:ring-3 focus-within:ring-ring/15"
    >
      {showCommands && (
        <div
          role="listbox"
          aria-label="Slash commands"
          className="absolute right-0 bottom-full left-0 z-20 mb-2 overflow-hidden rounded-lg border bg-popover p-1 text-popover-foreground shadow-md"
        >
          {matchingCommands.map((item, idx) => (
            <button
              key={item.command}
              type="button"
              role="option"
              aria-selected={idx === activeIndex}
              onMouseDown={(event) => {
                event.preventDefault()
                applyCommand(item.prompt)
              }}
              className={cn(
                "flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors",
                idx === activeIndex
                  ? "bg-accent text-accent-foreground"
                  : "hover:bg-accent/60",
              )}
            >
              <span className="font-mono font-medium">{item.command}</span>
              <span className="truncate text-muted-foreground">{item.label}</span>
            </button>
          ))}
        </div>
      )}
      <label htmlFor="assistant-input" className="sr-only">
        Message the assistant
      </label>
      <textarea
        id="assistant-input"
        ref={ref}
        rows={1}
        value={value}
        maxLength={MAX_MESSAGE_LENGTH}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        aria-describedby="composer-hint"
        placeholder="Ask about a ticket, an alarm or a procedure"
        className="block field-sizing-content max-h-48 min-h-[3.25rem] w-full max-w-full min-w-0 resize-none bg-transparent px-3.5 pt-3.5 pb-1 text-[0.94rem] leading-6 [overflow-wrap:anywhere] outline-none placeholder:text-muted-foreground/80"
      />
      <div className="flex items-center gap-3 px-2.5 pb-2.5">
        <p id="composer-hint" className="hidden text-xs text-muted-foreground sm:block">
          <kbd className="font-sans">Enter</kbd> to send ·{" "}
          <kbd className="font-sans">Shift + Enter</kbd> for a new line ·{" "}
          <kbd className="font-sans">/</kbd> for commands
        </p>
        {nearLimit && (
          <p
            className={cn(
              "font-mono text-xs tabular-nums",
              value.length >= MAX_MESSAGE_LENGTH
                ? "text-destructive"
                : "text-muted-foreground",
            )}
          >
            {value.length}/{MAX_MESSAGE_LENGTH}
            <span className="sr-only"> characters used</span>
          </p>
        )}
        <div className="ml-auto flex items-center gap-2">
          {revealing && !busy && (
            <Button type="button" size="sm" variant="outline" onClick={onReveal}>
              Show full answer
            </Button>
          )}
          {busy ? (
            <Button type="button" size="sm" variant="outline" onClick={onStop}>
              <SquareIcon data-icon="inline-start" className="fill-current" />
              Stop
            </Button>
          ) : (
            <Button type="submit" size="icon-sm" disabled={!canSend} aria-label="Send">
              <ArrowUpIcon />
            </Button>
          )}
        </div>
      </div>
    </form>
  )
})
