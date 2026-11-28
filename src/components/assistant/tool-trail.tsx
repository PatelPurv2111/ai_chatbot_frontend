import {
  BookOpenTextIcon,
  PencilLineIcon,
  CheckIcon,
  ChevronRightIcon,
  LoaderCircleIcon,
  FileSearchIcon,
  MessagesSquareIcon,
  TicketIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react"

import type { ToolCallRecord, ToolStatus } from "@/lib/api/types"
import { cn } from "@/lib/utils"

const toolIcons: Record<string, LucideIcon> = {
  find_tickets: FileSearchIcon,
  ticket_details: TicketIcon,
  read_ticket_comments: MessagesSquareIcon,
  search_knowledge: BookOpenTextIcon,
  draft_ticket_change: PencilLineIcon,
}

const statusNotes: Record<Exclude<ToolStatus, "ok">, string> = {
  not_found: "not found or outside your access",
  invalid: "rejected: invalid request",
  denied: "blocked by policy",
  timeout: "timed out",
  error: "source unavailable",
}

function describeArguments(args: Record<string, unknown>) {
  return Object.entries(args)
    .filter(([key]) => key !== "limit")
    .map(([, value]) => String(value))
    .join(" · ")
}

function formatDuration(ms: number) {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`
}

/** The lookups behind an answer, folded away by default like a work log. */
export function ToolTrail({ calls }: { calls: ToolCallRecord[] }) {
  if (calls.length === 0) return null
  const problems = calls.filter((call) => call.status !== "ok").length
  const total = calls.reduce((sum, call) => sum + call.duration_ms, 0)

  return (
    <details className="group/trail -mx-2 rounded-lg text-sm open:bg-muted/40">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-2 py-1.5 text-muted-foreground transition-colors select-none hover:text-foreground [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon className="size-3.5 transition-transform group-open/trail:rotate-90" />
        <WrenchIcon className="size-3.5" />
        <span>
          Checked {calls.length} {calls.length === 1 ? "source" : "sources"}
          {problems > 0 && (
            <span className="text-amber-700 dark:text-amber-400">
              {" "}
              · {problems} blocked or failed
            </span>
          )}
        </span>
        <span className="ml-auto font-mono text-xs tabular-nums opacity-70">
          {formatDuration(total)}
        </span>
      </summary>
      <ol className="space-y-0.5 px-2 pt-0.5 pb-2">
        {calls.map((call) => {
          const Icon = toolIcons[call.name] ?? WrenchIcon
          const detail = describeArguments(call.arguments)
          const failed = call.status !== "ok"
          return (
            <li
              key={call.id}
              className="flex items-start gap-2.5 rounded-md py-1 pr-1 pl-5 text-[0.82rem]"
            >
              <Icon
                className={cn(
                  "mt-0.5 size-3.5 shrink-0",
                  failed ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground",
                )}
              />
              <div className="min-w-0 flex-1">
                <span className="text-foreground/90">{call.summary}</span>
                {detail && (
                  <span className="ml-1.5 font-mono text-xs break-all text-muted-foreground">
                    “{detail}”
                  </span>
                )}
                {failed && (
                  <span className="block text-xs text-amber-700 dark:text-amber-400">
                    {statusNotes[call.status as Exclude<ToolStatus, "ok">]}
                  </span>
                )}
              </div>
              <span className="shrink-0 font-mono text-[0.7rem] text-muted-foreground/80 tabular-nums">
                {formatDuration(call.duration_ms)}
              </span>
            </li>
          )
        })}
      </ol>
    </details>
  )
}

const runningLabels: Record<string, string> = {
  find_tickets: "Searching tickets",
  ticket_details: "Opening ticket",
  read_ticket_comments: "Reading comments on",
  search_knowledge: "Searching documents for",
  draft_ticket_change: "Drafting a change to",
}

export type LiveCall = {
  id: string
  name: string
  arguments: Record<string, unknown>
  /** Set once the backend has run (or refused) the call. */
  record?: ToolCallRecord
}

/** Lookups as they happen, while the answer is still being written. */
export function LiveToolList({ calls }: { calls: LiveCall[] }) {
  if (calls.length === 0) return null
  return (
    <ol className="space-y-1 text-[0.82rem]" aria-label="Lookups in progress">
      {calls.map((call) => {
        const detail = describeArguments(call.record?.arguments ?? call.arguments)
        const record = call.record
        const failed = record && record.status !== "ok"
        return (
          <li
            key={call.id}
            className={cn(
              "flex animate-in items-center gap-2 rounded-md px-1.5 py-0.5 duration-300 fade-in slide-in-from-left-1 motion-reduce:animate-none",
              !record && "bg-primary/5 text-primary",
            )}
          >
            {!record ? (
              <span className="relative flex size-3.5 items-center justify-center">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/40 opacity-75 motion-reduce:hidden" />
                <LoaderCircleIcon className="size-3.5 shrink-0 animate-spin text-primary" />
              </span>
            ) : failed ? (
              <WrenchIcon className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            ) : (
              <CheckIcon className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            )}
            <span className={record ? "text-muted-foreground" : "font-medium text-foreground/95"}>
              {record ? record.summary : (runningLabels[call.name] ?? "Looking up")}
            </span>
            {detail && (
              <span className="truncate font-mono text-xs text-muted-foreground">
                “{detail}”
              </span>
            )}
            {failed && (
              <span className="text-xs text-amber-700 dark:text-amber-400">
                {statusNotes[record.status as Exclude<ToolStatus, "ok">]}
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
