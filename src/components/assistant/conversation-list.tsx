"use client"

import {
  differenceInCalendarDays,
  format,
  formatDistanceToNowStrict,
  isToday,
  isYesterday,
} from "date-fns"
import { PlusIcon, Trash2Icon } from "lucide-react"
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
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import type { ChatSession } from "@/lib/api/types"
import { cn } from "@/lib/utils"

function groupLabel(date: Date) {
  if (isToday(date)) return "Today"
  if (isYesterday(date)) return "Yesterday"
  if (differenceInCalendarDays(new Date(), date) < 7) return "Earlier this week"
  return format(date, "MMMM yyyy")
}

function grouped(sessions: ChatSession[]) {
  const groups = new Map<string, ChatSession[]>()
  for (const session of sessions) {
    const label = groupLabel(new Date(session.updated_at))
    groups.set(label, [...(groups.get(label) ?? []), session])
  }
  return [...groups]
}

function when(value: string) {
  const date = new Date(value)
  return isToday(date)
    ? formatDistanceToNowStrict(date, { addSuffix: true })
    : format(date, "d MMM, HH:mm")
}

export function ConversationList({
  sessions,
  loading,
  error,
  activeId,
  onSelect,
  onNew,
  onDelete,
}: {
  sessions: ChatSession[] | undefined
  loading: boolean
  /** Set when the history could not be loaded. */
  error?: string
  activeId: string | null
  onSelect: (id: string) => void
  onNew: () => void
  onDelete: (id: string) => Promise<void>
}) {
  const [pendingDelete, setPendingDelete] = useState<ChatSession | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function confirmDelete() {
    if (!pendingDelete) return
    setDeleting(true)
    try {
      await onDelete(pendingDelete.id)
      setPendingDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
        <h2 className="text-sm font-semibold">Conversations</h2>
        <Button size="sm" variant="outline" onClick={onNew}>
          <PlusIcon data-icon="inline-start" />
          New
        </Button>
      </div>

      <nav
        aria-label="Conversations"
        className="min-h-0 flex-1 overflow-y-auto px-2 pb-3"
      >
        {loading ? (
          <div className="space-y-1.5 px-1 pt-2">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-11 w-full rounded-md" />
            ))}
          </div>
        ) : error ? (
          <p role="alert" className="px-2 pt-3 text-sm leading-relaxed text-destructive">
            Could not load your conversations. {error}
          </p>
        ) : !sessions?.length ? (
          <p className="px-2 pt-3 text-sm leading-relaxed text-muted-foreground">
            Nothing here yet. Questions you ask are kept here so you can pick them up
            later. Only you can see them.
          </p>
        ) : (
          grouped(sessions).map(([label, items]) => (
            <div key={label} className="pt-3 first:pt-1">
              <p className="px-2 pb-1 text-[0.7rem] font-medium tracking-wide text-muted-foreground uppercase">
                {label}
              </p>
              <ul className="space-y-px">
                {items.map((session) => {
                  const active = session.id === activeId
                  return (
                    <li key={session.id} className="group/item relative">
                      <button
                        type="button"
                        onClick={() => onSelect(session.id)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "block w-full rounded-md py-2 pr-8 pl-2.5 text-left transition-colors",
                          active
                            ? "bg-accent text-accent-foreground"
                            : "text-foreground/85 hover:bg-muted",
                        )}
                      >
                        <span className="block truncate text-[0.84rem] leading-snug font-medium">
                          {session.title}
                        </span>
                        <span className="block text-[0.72rem] text-muted-foreground">
                          {when(session.updated_at)}
                        </span>
                      </button>
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        aria-label={`Delete “${session.title}”`}
                        onClick={() => setPendingDelete(session)}
                        className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground opacity-0 group-hover/item:opacity-100 hover:text-destructive focus-visible:opacity-100"
                      >
                        <Trash2Icon />
                      </Button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))
        )}
      </nav>

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && !deleting && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this conversation?</AlertDialogTitle>
            <AlertDialogDescription>
              “{pendingDelete?.title}” and its answers will be removed from your history.
              The audit log of what was looked up is kept.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleting}
              onClick={confirmDelete}
            >
              {deleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
