"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircleIcon,
  BotIcon,
  CheckIcon,
  RotateCcwIcon,
  UndoIcon,
  XIcon,
} from "lucide-react"
import { useState } from "react"

import { ConfirmDialog } from "@/components/changes/confirm-dialog"
import {
  ChangeStatusBadge,
  actionLabels,
  changeSummary,
} from "@/components/changes/change-status"
import { Button } from "@/components/ui/button"
import { apiClient } from "@/lib/api/client"
import { formatDateTime } from "@/lib/format"
import { roleLabel } from "@/lib/roles"
import type { TicketChange } from "@/lib/api/types"

type Step = "confirm" | "approve" | "reject" | "cancel" | "retry" | "revert"

/** What each dialog says. The wording is the last thing a person reads before a write. */
function dialogFor(step: Step, change: TicketChange) {
  const what = changeSummary(change)
  const target = `${change.ticket_id}`
  switch (step) {
    case "confirm":
      return {
        title: change.requires_approval ? "Send for approval?" : "Apply this change?",
        description: change.requires_approval
          ? `${what} on ${target}. Nothing changes yet: it goes to a second person to approve.`
          : `${what} on ${target}. This is written to the ticket straight away and cannot be undone.`,
        actionLabel: change.requires_approval ? "Send for approval" : "Apply now",
        destructive: !change.requires_approval,
      }
    case "approve":
      return {
        title: "Approve this change?",
        description: `${what} on ${target}, asked for by ${change.created_by_name ?? change.created_by}. Approving applies it to the ticket now.`,
        actionLabel: "Approve and apply",
        destructive: true,
        note: { label: "Note (optional)", placeholder: "Why you agree", required: false },
      }
    case "reject":
      return {
        title: "Reject this change?",
        description: `${what} on ${target} will not be applied. The person who asked for it sees your reason.`,
        actionLabel: "Reject",
        destructive: true,
        note: {
          label: "Reason",
          placeholder: "Why this should not go ahead",
          required: true,
        },
      }
    case "cancel":
      return {
        title: "Withdraw this change?",
        description: `${what} on ${target} will not go ahead. The record of the request is kept.`,
        actionLabel: "Withdraw",
        destructive: true,
      }
    case "retry":
      return {
        title: "Try this change again?",
        description: `${what} on ${target} did not go through last time. The approval already given still stands.`,
        actionLabel: "Try again",
        destructive: true,
      }
    case "revert":
      return {
        title: "Undo this change?",
        description: `This drafts the opposite change on ${target}, back to ${change.previous_value}. It goes through confirmation and approval like any other change.`,
        actionLabel: "Draft the undo",
        note: {
          label: "Reason (optional)",
          placeholder: "Why it should be put back",
          required: false,
        },
      }
  }
}

/** What a screen reader hears once the action has gone through. */
const outcomeSpoken: Record<Step, (change: TicketChange) => string> = {
  confirm: (c) =>
    c.requires_approval
      ? `Change to ${c.ticket_id} sent for approval.`
      : `Change applied to ${c.ticket_id}.`,
  approve: (c) => `Change approved and applied to ${c.ticket_id}.`,
  reject: (c) => `Change to ${c.ticket_id} rejected.`,
  cancel: (c) => `Change to ${c.ticket_id} withdrawn.`,
  retry: (c) => `Change to ${c.ticket_id} tried again.`,
  revert: (c) => `Undo drafted for ${c.ticket_id}. It still needs confirming.`,
}

function run(step: Step, changeId: string, note: string) {
  switch (step) {
    case "confirm":
      return apiClient.confirmChange(changeId)
    case "approve":
      return apiClient.approveChange(changeId, note)
    case "reject":
      return apiClient.rejectChange(changeId, note)
    case "cancel":
      return apiClient.cancelChange(changeId)
    case "retry":
      return apiClient.retryChange(changeId)
    case "revert":
      return apiClient.revertChange(changeId, note)
  }
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <p className="text-xs text-muted-foreground">
      <span className="font-medium text-foreground/80">{label}</span> {children}
    </p>
  )
}

export function ChangeCard({
  change,
  showTicket = false,
  onOpenTicket,
}: {
  change: TicketChange
  /** On the queue page, where changes from several tickets sit together. */
  showTicket?: boolean
  onOpenTicket?: (ticketId: string) => void
}) {
  const queryClient = useQueryClient()
  const [step, setStep] = useState<Step | null>(null)
  const [spoken, setSpoken] = useState("")

  const mutation = useMutation({
    mutationFn: ({ step, note }: { step: Step; note: string }) =>
      run(step, change.id, note),
    onSuccess: (updated, { step }) => {
      setStep(null)
      setSpoken(outcomeSpoken[step](updated))
      // The ticket itself may have just changed, so refresh what is on screen.
      queryClient.invalidateQueries({ queryKey: ["changes"] })
      queryClient.invalidateQueries({ queryKey: ["ticket-changes", change.ticket_id] })
      queryClient.invalidateQueries({ queryKey: ["ticket", change.ticket_id] })
      queryClient.invalidateQueries({ queryKey: ["ticket-comments", change.ticket_id] })
      queryClient.invalidateQueries({ queryKey: ["tickets"] })
    },
  })

  const dialog = step ? dialogFor(step, change) : null
  const can = change.can
  const waitingOnMe = can.confirm || can.approve

  return (
    <article
      aria-label={`${actionLabels[change.action]} on ${change.ticket_id}`}
      className={
        waitingOnMe
          ? "space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/[0.04] p-3"
          : "space-y-2 rounded-lg border bg-card p-3"
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <p className="text-sm leading-snug font-medium">
            {actionLabels[change.action]}
            {showTicket && (
              <>
                {" on "}
                <button
                  type="button"
                  onClick={() => onOpenTicket?.(change.ticket_id)}
                  className="font-mono text-xs underline-offset-2 hover:underline"
                >
                  {change.ticket_id}
                </button>
              </>
            )}
          </p>
          <p className="text-xs text-muted-foreground">
            {change.created_by_name ?? change.created_by}
            {change.created_via === "assistant" && (
              <span className="ml-1.5 inline-flex items-center gap-1 align-middle">
                <BotIcon className="size-3" />
                drafted by the assistant
              </span>
            )}
            {" · "}
            <time dateTime={change.created_at}>{formatDateTime(change.created_at)}</time>
          </p>
        </div>
        <ChangeStatusBadge status={change.status} />
      </div>

      {change.action === "add_comment" ? (
        <blockquote className="rounded-md border-l-2 border-muted-foreground/30 bg-muted/40 px-3 py-2 text-sm whitespace-pre-wrap">
          {change.value}
        </blockquote>
      ) : (
        <p className="text-sm">
          <span className="text-muted-foreground line-through">
            {change.previous_value}
          </span>
          <span className="mx-1.5 text-muted-foreground">→</span>
          <span className="font-medium">{change.value}</span>
        </p>
      )}

      {change.reason && <Line label="Reason:">{change.reason}</Line>}

      {change.status === "pending_approval" && (
        <Line label="Needs:">
          approval from {change.approver_roles.map(roleLabel).join(" or ")}
          {change.expires_at && ` · expires ${formatDateTime(change.expires_at)}`}
        </Line>
      )}

      {change.decided_by_name && (
        <Line label={change.status === "rejected" ? "Rejected by:" : "Approved by:"}>
          {change.decided_by_name}
          {change.decision_note && ` — ${change.decision_note}`}
        </Line>
      )}

      {change.status === "applied" && change.applied_at && (
        <Line label="Applied:">{formatDateTime(change.applied_at)}</Line>
      )}

      {change.error && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive"
        >
          <AlertCircleIcon className="mt-0.5 size-3.5 shrink-0" />
          {change.error}
        </p>
      )}

      {mutation.isError && step === null && (
        <p role="alert" className="text-xs text-destructive">
          {mutation.error.message}
        </p>
      )}

      {(can.confirm ||
        can.approve ||
        can.reject ||
        can.cancel ||
        can.retry ||
        can.revert) && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {can.confirm && (
            <Button size="sm" onClick={() => setStep("confirm")}>
              <CheckIcon data-icon="inline-start" />
              {change.requires_approval ? "Send for approval" : "Confirm and apply"}
            </Button>
          )}
          {can.approve && (
            <Button size="sm" onClick={() => setStep("approve")}>
              <CheckIcon data-icon="inline-start" />
              Approve
            </Button>
          )}
          {can.reject && (
            <Button size="sm" variant="outline" onClick={() => setStep("reject")}>
              <XIcon data-icon="inline-start" />
              Reject
            </Button>
          )}
          {can.retry && (
            <Button size="sm" variant="outline" onClick={() => setStep("retry")}>
              <RotateCcwIcon data-icon="inline-start" />
              Try again
            </Button>
          )}
          {can.cancel && (
            <Button size="sm" variant="ghost" onClick={() => setStep("cancel")}>
              Withdraw
            </Button>
          )}
          {can.revert && (
            <Button size="sm" variant="ghost" onClick={() => setStep("revert")}>
              <UndoIcon data-icon="inline-start" />
              Undo
            </Button>
          )}
        </div>
      )}

      {/* Announces the outcome; the badge alone is a silent change. */}
      <p role="status" aria-live="polite" className="sr-only">
        {spoken}
      </p>

      {dialog && step && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setStep(null)
              mutation.reset()
            }
          }}
          title={dialog.title}
          description={dialog.description}
          actionLabel={dialog.actionLabel}
          destructive={dialog.destructive}
          note={dialog.note}
          busy={mutation.isPending}
          error={mutation.isError ? mutation.error.message : null}
          onConfirm={(note) => mutation.mutate({ step, note })}
        />
      )}
    </article>
  )
}
