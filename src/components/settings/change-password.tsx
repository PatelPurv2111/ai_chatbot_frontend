"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { AlertCircleIcon, CheckCircle2Icon, Loader2Icon } from "lucide-react"
import { type FormEvent, useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiClient } from "@/lib/api/client"
import { startSession } from "@/lib/auth/session"

export const PASSWORD_MIN_LENGTH = 8

/** Change your own password. Other devices are signed out; this one stays in. */
export function ChangePassword() {
  const queryClient = useQueryClient()
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [repeat, setRepeat] = useState("")

  const change = useMutation({
    mutationFn: () => apiClient.changePassword(current, next),
    onSuccess: (result) => {
      // The old token stopped working; carry on with the new one.
      startSession(result)
      queryClient.setQueryData(["me"], result.user)
      setCurrent("")
      setNext("")
      setRepeat("")
    },
  })

  const tooShort = next.length > 0 && next.length < PASSWORD_MIN_LENGTH
  const mismatch = repeat.length > 0 && next !== repeat
  const ready =
    current.length > 0 && next.length >= PASSWORD_MIN_LENGTH && next === repeat

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (ready && !change.isPending) change.mutate()
  }

  return (
    <form onSubmit={onSubmit} className="max-w-sm space-y-4" aria-label="Change password">
      <div className="space-y-1.5">
        <Label htmlFor="current-password">Current password</Label>
        <Input
          id="current-password"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(event) => {
            setCurrent(event.target.value)
            change.reset()
          }}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="new-password">New password</Label>
        <Input
          id="new-password"
          type="password"
          autoComplete="new-password"
          aria-invalid={tooShort || undefined}
          aria-describedby="new-password-hint"
          value={next}
          onChange={(event) => {
            setNext(event.target.value)
            change.reset()
          }}
        />
        <p
          id="new-password-hint"
          className={
            tooShort ? "text-xs text-destructive" : "text-xs text-muted-foreground"
          }
        >
          At least {PASSWORD_MIN_LENGTH} characters. A short sentence works well.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="repeat-password">Repeat new password</Label>
        <Input
          id="repeat-password"
          type="password"
          autoComplete="new-password"
          aria-invalid={mismatch || undefined}
          value={repeat}
          onChange={(event) => {
            setRepeat(event.target.value)
            change.reset()
          }}
        />
        {mismatch && <p className="text-xs text-destructive">The passwords differ.</p>}
      </div>

      {change.isError && (
        <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
          <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
          {change.error.message}
        </p>
      )}
      {change.isSuccess && (
        <p
          role="status"
          className="flex items-start gap-2 text-sm text-emerald-700 dark:text-emerald-400"
        >
          <CheckCircle2Icon className="mt-0.5 size-4 shrink-0" />
          Password changed. Your other devices have been signed out.
        </p>
      )}

      <Button type="submit" size="sm" disabled={!ready || change.isPending}>
        {change.isPending && (
          <Loader2Icon data-icon="inline-start" className="animate-spin" />
        )}
        Change password
      </Button>
    </form>
  )
}
