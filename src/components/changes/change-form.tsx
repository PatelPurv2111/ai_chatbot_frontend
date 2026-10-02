"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { PlusIcon } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { apiClient } from "@/lib/api/client"
import type { ChangeAction, ChangePolicy, Ticket } from "@/lib/api/types"

/** A fresh key per attempt, so a resend after a lost reply cannot draft twice. */
const newKey = () =>
  globalThis.crypto?.randomUUID?.() ?? `key-${Date.now()}-${Math.random()}`

export function ChangeForm({
  ticket,
  policy,
  onDrafted,
}: {
  ticket: Ticket
  policy: ChangePolicy
  onDrafted: () => void
}) {
  const queryClient = useQueryClient()
  const allowed = policy.actions.filter((option) => option.allowed)
  const [open, setOpen] = useState(false)
  const [action, setAction] = useState<ChangeAction>(allowed[0]?.action ?? "add_comment")
  const [value, setValue] = useState("")
  const [reason, setReason] = useState("")
  const [key, setKey] = useState(newKey)

  const option = allowed.find((item) => item.action === action)
  const current = action === "set_status" ? ticket.status : ticket.priority
  // Changing to the value it already has is refused by the backend; do not offer it.
  const choices = (option?.options ?? []).filter((choice) => choice !== current)

  const draft = useMutation({
    mutationFn: () =>
      apiClient.draftChange(
        {
          ticket_id: ticket.id,
          action,
          value: value.trim(),
          ...(reason.trim() ? { reason: reason.trim() } : {}),
        },
        key,
      ),
    onSuccess: () => {
      setValue("")
      setReason("")
      setKey(newKey())
      setOpen(false)
      queryClient.invalidateQueries({ queryKey: ["ticket-changes", ticket.id] })
      queryClient.invalidateQueries({ queryKey: ["changes"] })
      onDrafted()
    },
  })

  if (!policy.enabled || allowed.length === 0) return null

  if (!open) {
    return (
      <Button
        size="sm"
        variant="outline"
        aria-expanded={false}
        onClick={() => setOpen(true)}
      >
        <PlusIcon aria-hidden data-icon="inline-start" />
        Request a change
      </Button>
    )
  }

  const needsReason = option?.requires_approval === true
  const ready = value.trim().length > 0 && (!needsReason || reason.trim().length >= 5)
  // Say why the button is unavailable rather than leaving a dead disabled control.
  const blockedHint = ready
    ? ""
    : value.trim().length === 0
      ? action === "add_comment"
        ? "Write the comment first."
        : "Choose the new value first."
      : "Write a reason first, at least 5 characters."

  return (
    <form
      aria-label={`Request a change to ${ticket.id}`}
      className="space-y-3 rounded-lg border bg-muted/30 p-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) draft.mutate()
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="change-action">What would you like to change?</Label>
        <Select
          items={allowed.map((item) => ({ value: item.action, label: item.label }))}
          value={action}
          onValueChange={(next) => {
            setAction((next as ChangeAction) ?? "add_comment")
            setValue("")
          }}
        >
          <SelectTrigger id="change-action" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {allowed.map((item) => (
              <SelectItem key={item.action} value={item.action}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {option && <p className="text-xs text-muted-foreground">{option.description}</p>}
      </div>

      {action === "add_comment" ? (
        <div className="space-y-1.5">
          <Label htmlFor="change-value">Comment</Label>
          <Textarea
            id="change-value"
            rows={3}
            maxLength={2000}
            required
            placeholder="What you want recorded on the ticket"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </div>
      ) : (
        <div className="space-y-1.5">
          <Label htmlFor="change-value">
            New {action === "set_status" ? "status" : "priority"}
          </Label>
          <Select
            items={choices.map((choice) => ({ value: choice, label: choice }))}
            value={value}
            onValueChange={(next) => setValue(next ?? "")}
          >
            <SelectTrigger id="change-value" className="w-full">
              <SelectValue placeholder={`Currently ${current}`} />
            </SelectTrigger>
            <SelectContent>
              {choices.map((choice) => (
                <SelectItem key={choice} value={choice}>
                  {choice}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {needsReason && (
        <div className="space-y-1.5">
          <Label htmlFor="change-reason">Reason</Label>
          <Textarea
            id="change-reason"
            rows={2}
            maxLength={500}
            required
            aria-describedby="change-reason-hint"
            placeholder="Why this change is needed. The approver reads this."
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <p id="change-reason-hint" className="text-xs text-muted-foreground">
            At least 5 characters. The approver reads this.
          </p>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {option?.requires_approval
          ? `This is only written down. You confirm it, then someone else approves it before the ticket changes.`
          : "This is only written down. Nothing changes until you confirm it."}
      </p>

      {draft.isError && (
        <p id="change-draft-error" role="alert" className="text-sm text-destructive">
          {draft.error.message}
        </p>
      )}

      {blockedHint && (
        <p id="change-blocked-hint" className="sr-only">
          {blockedHint}
        </p>
      )}

      <div className="flex gap-2">
        <Button
          size="sm"
          type="submit"
          disabled={!ready || draft.isPending}
          aria-describedby={
            [blockedHint && "change-blocked-hint", draft.isError && "change-draft-error"]
              .filter(Boolean)
              .join(" ") || undefined
          }
        >
          {draft.isPending ? "Saving…" : "Save as draft"}
        </Button>
        <Button
          size="sm"
          type="button"
          variant="ghost"
          onClick={() => {
            setOpen(false)
            draft.reset()
          }}
        >
          Cancel
        </Button>
      </div>
    </form>
  )
}
