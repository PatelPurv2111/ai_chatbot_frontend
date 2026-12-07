"use client"

import { useQueryClient } from "@tanstack/react-query"
import { BellIcon, CheckCircle2Icon, XIcon } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"

import { currentToken } from "@/lib/auth/session"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

const API_ORIGIN = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"

export type ApprovalNotification = {
  id: string
  type: "change.pending_approval" | "change.approved"
  change_id: string
  ticket_id: string
  category: string
  action: string
  value: string
  requested_by: string
  approved_by?: string
  created_at: string
  read: boolean
}

function wsUrl(token: string): string {
  const base = API_ORIGIN.replace(/^http/, "ws")
  return `${base}/api/v1/notifications/ws?token=${encodeURIComponent(token)}`
}

export function NotificationBell() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<ApprovalNotification[]>([])
  const [toast, setToast] = useState<ApprovalNotification | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const unreadCount = items.filter((n) => !n.read).length

  useEffect(() => {
    const token = currentToken()
    if (!token || typeof WebSocket === "undefined") return

    let ws: WebSocket | null = null
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null
    let closed = false

    function connect() {
      if (closed) return
      const current = currentToken()
      if (!current) return
      ws = new WebSocket(wsUrl(current))

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as {
            type?: string
            change_id?: string
            ticket_id?: string
            category?: string
            action?: string
            value?: string
            requested_by?: string
            approved_by?: string
            created_at?: string
          }
          if (
            (data.type !== "change.pending_approval" && data.type !== "change.approved") ||
            !data.change_id ||
            !data.ticket_id
          ) {
            return
          }
          const notification: ApprovalNotification = {
            id: `${data.change_id}-${data.type}-${Date.now()}`,
            type: data.type,
            change_id: data.change_id,
            ticket_id: data.ticket_id,
            category: data.category ?? "",
            action: data.action ?? "status",
            value: data.value ?? "",
            requested_by: data.requested_by ?? "Engineer",
            approved_by: data.approved_by,
            created_at: data.created_at ?? new Date().toISOString(),
            read: false,
          }
          setItems((prev) => [notification, ...prev].slice(0, 20))
          setToast(notification)
          void queryClient.invalidateQueries({ queryKey: ["changes"] })
        } catch {
          // Ignore malformed frames
        }
      }

      ws.onclose = () => {
        if (!closed) {
          reconnectTimer = setTimeout(connect, 5000)
        }
      }
    }

    connect()
    return () => {
      closed = true
      if (reconnectTimer) clearTimeout(reconnectTimer)
      ws?.close()
    }
  }, [queryClient])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 6000)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutside)
      return () => document.removeEventListener("mousedown", handleOutside)
    }
  }, [open])

  function markAllRead() {
    setItems((prev) => prev.map((n) => ({ ...n, read: true })))
  }

  function markRead(id: string) {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
    setOpen(false)
  }

  return (
    <>
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label={
            unreadCount > 0
              ? `Notifications (${unreadCount} unread)`
              : "Notifications"
          }
          className="relative flex size-8 items-center justify-center rounded-full border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <BellIcon className="size-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground tabular-nums">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border bg-card shadow-xl z-50">
            <div className="flex items-center justify-between border-b px-3.5 py-2.5">
              <span className="text-xs font-semibold">Notifications</span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-[11px] font-medium text-primary hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-72 overflow-y-auto">
              {items.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                  No new approval notifications.
                </p>
              ) : (
                <ul className="divide-y">
                  {items.map((n) => (
                    <li key={n.id}>
                      <Link
                        href="/changes"
                        onClick={() => markRead(n.id)}
                        className={cn(
                          "block px-3.5 py-2.5 text-xs transition-colors hover:bg-muted/60",
                          !n.read && "bg-primary/5",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-foreground">
                            {n.ticket_id}
                          </span>
                          <span className="text-[10px] text-muted-foreground tabular-nums">
                            {formatDateTime(n.created_at)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-muted-foreground">
                          {n.type === "change.approved" ? (
                            <>
                              Solved by{" "}
                              <span className="font-medium text-foreground">
                                {n.requested_by}
                              </span>{" "}
                              · Approved by{" "}
                              <span className="font-medium text-foreground">
                                {n.approved_by}
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="font-medium text-foreground">
                                {n.requested_by}
                              </span>{" "}
                              requested {n.action} →{" "}
                              <span className="font-medium text-foreground">{n.value}</span>
                            </>
                          )}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Live Toast Popup */}
      {toast && (
        <div
          role="status"
          className="fixed right-5 bottom-5 z-50 flex w-80 items-start gap-3 rounded-xl border bg-card p-3.5 shadow-2xl"
        >
          <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1 text-xs">
            <p className="font-semibold text-foreground">
              {toast.type === "change.approved"
                ? `Change approved · ${toast.ticket_id}`
                : `Approval needed · ${toast.ticket_id}`}
            </p>
            <p className="mt-0.5 text-muted-foreground">
              {toast.type === "change.approved" ? (
                <>
                  Solved by <span className="font-medium text-foreground">{toast.requested_by}</span> · Approved by{" "}
                  <span className="font-medium text-foreground">{toast.approved_by}</span>.
                </>
              ) : (
                <>
                  {toast.requested_by} marked {toast.action} as{" "}
                  <span className="font-medium text-foreground">{toast.value}</span>.
                </>
              )}
            </p>
            <Link
              href="/changes"
              onClick={() => {
                markRead(toast.id)
                setToast(null)
              }}
              className="mt-1.5 inline-block font-medium text-primary hover:underline"
            >
              {toast.type === "change.approved" ? "View in changes →" : "Review change →"}
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-muted-foreground hover:text-foreground"
          >
            <XIcon className="size-3.5" />
          </button>
        </div>
      )}
    </>
  )
}
