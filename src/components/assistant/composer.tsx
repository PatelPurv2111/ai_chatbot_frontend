"use client"

import { ArrowUpIcon, SquareIcon } from "lucide-react"
import { type FormEvent, type KeyboardEvent, forwardRef } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export const MAX_MESSAGE_LENGTH = 4000

type ComposerProps = {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  onStop: () => void
  busy: boolean
}

export const Composer = forwardRef<HTMLTextAreaElement, ComposerProps>(function Composer(
  { value, onChange, onSubmit, onStop, busy },
  ref,
) {
  const canSend = !busy && value.trim().length > 0
  const nearLimit = value.length > MAX_MESSAGE_LENGTH * 0.85

  function submit(event?: FormEvent) {
    event?.preventDefault()
    if (canSend) onSubmit()
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends; Shift+Enter adds a line. Ignore Enter while composing (IME).
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit()
    }
  }

  return (
    <form
      onSubmit={submit}
      className="group/composer rounded-xl border bg-card shadow-xs transition-[border-color,box-shadow] focus-within:border-ring/60 focus-within:ring-3 focus-within:ring-ring/15"
    >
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
        className="block field-sizing-content max-h-48 min-h-[3.25rem] w-full resize-none bg-transparent px-3.5 pt-3.5 pb-1 text-[0.94rem] leading-6 outline-none placeholder:text-muted-foreground/80"
      />
      <div className="flex items-center gap-3 px-2.5 pb-2.5">
        <p id="composer-hint" className="hidden text-xs text-muted-foreground sm:block">
          <kbd className="font-sans">Enter</kbd> to send ·{" "}
          <kbd className="font-sans">Shift + Enter</kbd> for a new line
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
        <div className="ml-auto">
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
