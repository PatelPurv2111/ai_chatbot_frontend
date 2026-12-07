import { EyeIcon } from "lucide-react"

import type { ChatToolList } from "@/lib/api/types"

// Written against the development tickets and sample documents.
const starters = [
  { kind: "Ticket", question: "What's the latest on INC-1035?" },
  { kind: "Ports", question: "What ports are used for RADIUS Disconnect in FortiOS 8.0.0?" },
  { kind: "Queue", question: "Which critical tickets are still open?" },
  { kind: "Firewall", question: "Which ports are used for OFTP and FortiPortal API in FortiOS 8.0.0?" },
]

export function EmptyState({
  name,
  tools,
  onPick,
}: {
  name: string | undefined
  tools: ChatToolList | undefined
  onPick: (question: string) => void
}) {
  return (
    <div className="flex min-h-full flex-col justify-end gap-8 pb-4 sm:justify-center">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-[1.7rem]">
          {name ? `Hi ${name}, what` : "What"} are you working on?
        </h1>
        <p className="max-w-xl text-[0.94rem] leading-relaxed text-muted-foreground">
          Ask about a ticket, an alarm or a procedure. Answers come from the tickets and
          approved documents you already have access to, with the source shown for every
          step.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {starters.map((starter) => (
          <button
            key={starter.question}
            type="button"
            onClick={() => onPick(starter.question)}
            className="group rounded-xl border bg-card px-4 py-3 text-left transition-[border-color,background-color,transform] hover:border-primary/40 hover:bg-accent/40 active:translate-y-px"
          >
            <span className="block font-mono text-[0.68rem] font-medium tracking-wider text-muted-foreground uppercase group-hover:text-primary">
              {starter.kind}
            </span>
            <span className="mt-0.5 block text-sm leading-snug">{starter.question}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t pt-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <EyeIcon className="size-3.5" />
          It looks things up, and can draft a ticket change for you to confirm.
        </span>
        {tools && tools.items.length > 0 && (
          <span>
            Can use: {tools.items.map((tool) => tool.label.toLowerCase()).join(", ")}
          </span>
        )}
        {tools && (
          <span className="font-mono sm:ml-auto">
            {tools.model} · {tools.local ? "running locally" : "hosted"}
          </span>
        )}
      </div>
    </div>
  )
}
