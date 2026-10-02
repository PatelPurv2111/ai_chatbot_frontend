"use client"

import { useState } from "react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

/**
 * The gate in front of every change. It states in plain words what will happen
 * if the person says yes, and nothing is sent until they do.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  actionLabel,
  destructive = false,
  note,
  busy = false,
  error,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  actionLabel: string
  destructive?: boolean
  /** Adds a note field; ``required`` blocks the action until it is filled in. */
  note?: { label: string; placeholder: string; required: boolean }
  busy?: boolean
  error?: string | null
  onConfirm: (note: string) => void
}) {
  const [text, setText] = useState("")
  const missing = note?.required === true && text.trim().length < 3
  // A disabled button with no explanation is a dead end for a screen-reader user.
  const blockedHint = missing ? "Write a reason first, at least 3 characters." : ""

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setText("")
        onOpenChange(next)
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {note && (
          <div className="space-y-1.5 text-left">
            <Label htmlFor="change-note">{note.label}</Label>
            <Textarea
              id="change-note"
              rows={3}
              maxLength={500}
              placeholder={note.placeholder}
              aria-required={note.required}
              aria-describedby={blockedHint ? "change-note-hint" : undefined}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            {blockedHint && (
              <p id="change-note-hint" className="text-xs text-muted-foreground">
                {blockedHint}
              </p>
            )}
          </div>
        )}
        {error && (
          <p
            id="change-dialog-error"
            role="alert"
            className="text-left text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? "destructive" : "default"}
            disabled={busy || missing}
            aria-describedby={
              [blockedHint && "change-note-hint", error && "change-dialog-error"]
                .filter(Boolean)
                .join(" ") || undefined
            }
            // Kept open on failure so the reason stays on screen.
            onClick={(event) => {
              event.preventDefault()
              onConfirm(text.trim())
            }}
          >
            {busy ? "Working…" : actionLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
