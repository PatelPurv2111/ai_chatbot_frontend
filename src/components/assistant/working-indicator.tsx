"use client"

import { useEffect, useState } from "react"

/*
 * Status lines shown while the local model works. They set the mood, they are
 * not a live trace: the real steps appear in the "Checked N sources" trail once
 * the answer arrives. Kept to our own domain: tickets, runbooks, sites, the NOC.
 */
export const WORKING_PHRASES = [
  "Triaging your question",
  "Checking the service desk queue",
  "Reading through work notes",
  "Leafing through the runbooks",
  "Matching error codes",
  "Confirming your site access",
  "Cross-checking incident history",
  "Following the escalation path",
  "Consulting the NOC playbook",
  "Checking the change calendar",
  "Correlating alerts",
  "Reading the fine print in policy",
  "Lining up citations",
  "Tightening the wording",
] as const

const PHRASE_INTERVAL_MS = 2800
const SLOW_AFTER_SECONDS = 25

function shuffledPhrases(): string[] {
  // Always open with triage; the rest in a fresh order each time.
  const [first, ...rest] = WORKING_PHRASES
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[rest[i], rest[j]] = [rest[j], rest[i]]
  }
  return [first, ...rest]
}

function formatElapsed(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`
}

/** Signal-strength bars rising in turn: our "spinner". */
function SignalBars() {
  return (
    <span aria-hidden className="flex h-3.5 items-end gap-[3px]">
      {[0.45, 0.7, 1].map((height, index) => (
        <span
          key={index}
          className="w-[3px] origin-bottom animate-[signal_1.2s_ease-in-out_infinite] rounded-full bg-primary motion-reduce:animate-none"
          style={{ height: `${height * 100}%`, animationDelay: `${index * 150}ms` }}
        />
      ))}
    </span>
  )
}

export function WorkingIndicator({ startedAt }: { startedAt: number }) {
  const [phrases] = useState(shuffledPhrases)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [])

  const elapsedMs = Math.max(0, now - startedAt)
  const seconds = Math.floor(elapsedMs / 1000)
  const phrase = phrases[Math.floor(elapsedMs / PHRASE_INTERVAL_MS) % phrases.length]

  return (
    <div className="space-y-1.5">
      <p role="status" className="sr-only">
        Working on your answer. This can take a minute or two.
      </p>
      <div className="flex items-center gap-2.5 text-sm" aria-hidden>
        <SignalBars />
        <span
          key={phrase}
          className="animate-in text-foreground/80 duration-300 fade-in slide-in-from-bottom-1 motion-reduce:animate-none"
        >
          {phrase}
          <span className="inline-block w-4 animate-pulse text-muted-foreground">…</span>
        </span>
        <span className="ml-auto font-mono text-xs text-muted-foreground tabular-nums">
          {formatElapsed(seconds)}
        </span>
      </div>
      {seconds >= SLOW_AFTER_SECONDS && (
        <p className="animate-in pl-[1.35rem] text-xs text-muted-foreground duration-500 fade-in">
          The assistant runs on a local model, so a detailed answer can take a minute or
          two. You can stop and rephrase at any time.
        </p>
      )}
    </div>
  )
}
