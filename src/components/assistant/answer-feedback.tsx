"use client"

import { ActivityIcon, ThumbsDownIcon, ThumbsUpIcon } from "lucide-react"
import { type FormEvent, useState } from "react"

import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ApiError } from "@/lib/api/client"
import type { ChatFeedback, ChatMessage } from "@/lib/api/types"
import { cn } from "@/lib/utils"

// Quick reasons for a thumbs-down; they become the start of the note.
const reasons = [
  "Wrong information",
  "Missing or wrong source",
  "Didn't answer my question",
  "Should have found a ticket",
]

export type RateAnswer = (
  messageId: string,
  feedback: ChatFeedback | null,
) => Promise<void>

export function AnswerFeedback({
  message,
  onRate,
}: {
  message: ChatMessage
  onRate: RateAnswer
}) {
  const rating = message.feedback?.rating ?? null
  const [explaining, setExplaining] = useState(false)
  const [reason, setReason] = useState<string | null>(null)
  const [note, setNote] = useState("")
  const [saving, setSaving] = useState(false)
  const [thanks, setThanks] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /** True when saved; on failure the reason is shown next to the buttons. */
  async function save(feedback: ChatFeedback | null): Promise<boolean> {
    setSaving(true)
    setError(null)
    try {
      await onRate(message.id, feedback)
      setThanks(feedback !== null)
      window.setTimeout(() => setThanks(false), 2000)
      return true
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Could not save your rating. Check that the API is running.",
      )
      return false
    } finally {
      setSaving(false)
    }
  }

  function thumbsUp() {
    setExplaining(false)
    void save(rating === "up" ? null : { rating: "up", note: null })
  }

  function thumbsDown() {
    if (rating === "down") {
      setExplaining(false)
      void save(null)
      return
    }
    setExplaining(true)
  }

  async function submitDown(event: FormEvent) {
    event.preventDefault()
    const text = [reason, note.trim()].filter(Boolean).join(": ")
    // Keep the form open (and the note) if saving failed.
    if (!(await save({ rating: "down", note: text || null }))) return
    setExplaining(false)
    setReason(null)
    setNote("")
  }

  return (
    <div className="w-full">
      <div className="flex items-center gap-0.5">
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label="Good answer"
          aria-pressed={rating === "up"}
          disabled={saving}
          onClick={thumbsUp}
          className={cn(
            "text-muted-foreground",
            rating === "up" && "text-emerald-600 dark:text-emerald-400",
          )}
        >
          <ThumbsUpIcon className={cn(rating === "up" && "fill-current")} />
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label="Bad answer"
          aria-pressed={rating === "down"}
          aria-expanded={explaining}
          disabled={saving}
          onClick={thumbsDown}
          className={cn(
            "text-muted-foreground",
            rating === "down" && "text-amber-600 dark:text-amber-400",
          )}
        >
          <ThumbsDownIcon className={cn(rating === "down" && "fill-current")} />
        </Button>
        <TraceButton message={message} />
        {error && (
          <span role="alert" className="ml-1 text-xs text-destructive">
            {error}
          </span>
        )}
        {thanks && (
          <span role="status" className="ml-1 animate-in text-xs fade-in">
            Thanks, noted.
          </span>
        )}
      </div>

      {explaining && (
        <form
          onSubmit={submitDown}
          className="mt-2 max-w-lg animate-in space-y-2.5 rounded-lg border bg-card p-3 duration-200 fade-in slide-in-from-top-1"
        >
          <p className="text-sm font-medium">What was wrong with this answer?</p>
          <div className="flex flex-wrap gap-1.5">
            {reasons.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={reason === item}
                onClick={() => setReason(reason === item ? null : item)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs transition-colors",
                  reason === item
                    ? "border-primary/50 bg-primary/10 text-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {item}
              </button>
            ))}
          </div>
          <label className="sr-only" htmlFor={`note-${message.id}`}>
            Details (optional)
          </label>
          <textarea
            id={`note-${message.id}`}
            rows={2}
            maxLength={900}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Optional: what should it have said?"
            className="block w-full resize-none rounded-md border bg-transparent px-2.5 py-1.5 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20"
          />
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setExplaining(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              Send feedback
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}

/** How this answer was produced: for reporting a problem precisely. */
function TraceButton({ message }: { message: ChatMessage }) {
  const meta = message.meta
  if (!meta?.prompt_version) return null
  const seconds = typeof meta.duration_ms === "number" ? meta.duration_ms / 1000 : null
  const rows: [string, string][] = [
    ["Model", String(meta.model ?? message.model ?? "—")],
    ["Prompt version", String(meta.prompt_version)],
    ["Model rounds", String(meta.rounds ?? "—")],
    ["Time", seconds === null ? "—" : `${seconds.toFixed(1)} s`],
    ["Request ID", String(meta.request_id ?? "—")],
  ]
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label="How this answer was produced"
            className="text-muted-foreground"
          />
        }
      >
        <ActivityIcon />
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-left">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="opacity-70">{label}</dt>
              <dd className="font-mono break-all">{value}</dd>
            </div>
          ))}
        </dl>
      </TooltipContent>
    </Tooltip>
  )
}
