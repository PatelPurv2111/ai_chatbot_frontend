"use client"

import { PlusIcon, XIcon } from "lucide-react"
import { type KeyboardEvent, useId, useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

// Same rule as the backend: letters, digits, dot, dash and underscore.
const VALID = /^[A-Za-z0-9_.-]+$/

/**
 * A list of customer or site IDs. Type and press Enter (or comma) to add one;
 * the IDs underneath add with a click. With ``restrictTo`` only those IDs may
 * be chosen: a team lead can give out only their own customers and sites.
 */
export function ScopeInput({
  label,
  description,
  values,
  suggestions,
  restrictTo,
  onChange,
}: {
  label: string
  description: string
  values: string[]
  suggestions: string[]
  restrictTo?: string[] | null
  onChange: (values: string[]) => void
}) {
  const id = useId()
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(null)
  const offered = suggestions.filter((item) => !values.includes(item))

  function add(raw: string) {
    const value = raw.trim()
    if (!value) return
    if (!VALID.test(value)) {
      setError("Use letters, digits, dots, dashes or underscores only.")
      return
    }
    if (restrictTo && !restrictTo.includes(value)) {
      setError(`${value} is not one of yours to give. Pick from the list below.`)
      return
    }
    if (!values.includes(value)) onChange([...values, value])
    setText("")
    setError(null)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault()
      add(text)
    } else if (event.key === "Backspace" && !text && values.length > 0) {
      onChange(values.slice(0, -1))
    }
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border border-input px-2 py-1.5 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30">
        {values.map((value) => (
          <Badge key={value} variant="secondary" className="gap-1 pr-1 font-mono">
            {value}
            <button
              type="button"
              aria-label={`Remove ${value}`}
              onClick={() => onChange(values.filter((item) => item !== value))}
              className="rounded-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <XIcon className="size-3" />
            </button>
          </Badge>
        ))}
        <Input
          id={id}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => add(text)}
          placeholder={values.length === 0 ? "Type an ID and press Enter" : ""}
          aria-describedby={`${id}-hint`}
          aria-invalid={error ? true : undefined}
          className="h-6 min-w-32 flex-1 border-0 bg-transparent px-1 font-mono shadow-none focus-visible:ring-0 dark:bg-transparent"
        />
      </div>
      <p
        id={`${id}-hint`}
        className={error ? "text-xs text-destructive" : "text-xs text-muted-foreground"}
      >
        {error ?? description}
      </p>
      {offered.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {offered.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => add(item)}
              className="inline-flex items-center gap-1 rounded-md border border-dashed px-1.5 py-0.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
              <PlusIcon aria-hidden className="size-3" />
              {item}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
