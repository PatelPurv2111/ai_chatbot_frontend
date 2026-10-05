"use client"

import { useQuery } from "@tanstack/react-query"
import {
  AlertCircleIcon,
  LockIcon,
  MonitorIcon,
  MoonIcon,
  SunIcon,
  type LucideIcon,
} from "lucide-react"
import { useTheme } from "next-themes"
import { type ReactNode, useSyncExternalStore } from "react"

import { AccessBadge } from "@/components/access-badge"
import { ClassificationBadge } from "@/components/knowledge/classification-badge"
import { ChangePassword } from "@/components/settings/change-password"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { apiClient } from "@/lib/api/client"
import { roleLabel } from "@/lib/roles"
import { cn } from "@/lib/utils"

const serviceLabels: Record<string, string> = {
  postgres: "Database",
  redis: "Cache",
  qdrant: "Vector search",
  ollama: "Model server",
  chat_model: "Chat model",
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section className="grid gap-4 border-b py-7 last:border-b-0 md:grid-cols-[15rem_1fr] md:gap-10">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold">{title}</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-2.5 sm:grid-cols-[9rem_1fr] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-sm">{children}</dd>
    </div>
  )
}

function Chips({ items, mono }: { items: string[]; mono?: boolean }) {
  if (items.length === 0) return <span className="text-muted-foreground">None</span>
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <Badge key={item} variant="secondary" className={cn(mono && "font-mono")}>
          {item}
        </Badge>
      ))}
    </div>
  )
}

function ErrorLine({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
      <AlertCircleIcon className="size-4" />
      {children}
    </p>
  )
}

function Profile() {
  const me = useQuery({
    queryKey: ["me"],
    queryFn: ({ signal }) => apiClient.getMe(signal),
  })

  if (me.isPending) return <Skeleton className="h-40 w-full" />
  if (me.isError) return <ErrorLine>{me.error.message}</ErrorLine>
  const user = me.data
  const restricted = user.classifications.includes("restricted")

  return (
    <dl className="divide-y">
      <Row label="Name">{user.username ?? "—"}</Row>
      <Row label="Signed in with">
        {user.auth_mode === "development" ? (
          <span className="inline-flex items-center gap-2">
            Development identity
            <Badge
              variant="outline"
              className="border-amber-500/40 text-amber-700 dark:text-amber-400"
            >
              Not for production
            </Badge>
          </span>
        ) : (
          (user.email ?? "Email and password")
        )}
      </Row>
      <Row label="Roles">
        <Chips items={user.roles.map((role) => roleLabel(role))} />
      </Row>
      <Row label="Tickets">
        <ul className="space-y-1.5">
          {Object.entries(user.ticket_access).map(([category, level]) => (
            <li key={category} className="flex items-center gap-2">
              <span className="w-20 shrink-0">{category}</span>
              <AccessBadge level={level} />
            </li>
          ))}
        </ul>
      </Row>
      <Row label="Customers">
        <Chips items={user.customer_ids} mono />
      </Row>
      <Row label="Sites">
        <Chips items={user.site_ids} mono />
      </Row>
      <Row label="Documents">
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {user.classifications.map((classification) => (
              <ClassificationBadge key={classification} classification={classification} />
            ))}
          </div>
          {!restricted && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <LockIcon className="size-3" />
              Restricted documents need a lead, SOC, IT/OT, project head or director role.
            </p>
          )}
        </div>
      </Row>
    </dl>
  )
}

/** Only accounts have a password; development identities do not. */
function PasswordSection() {
  const me = useQuery({
    queryKey: ["me"],
    queryFn: ({ signal }) => apiClient.getMe(signal),
  })
  if (me.data?.auth_mode !== "password") return null
  return (
    <Section
      title="Password"
      description="Changing it signs you out on every other device."
    >
      <ChangePassword />
    </Section>
  )
}

function Assistant() {
  const tools = useQuery({
    queryKey: ["chat", "tools"],
    queryFn: ({ signal }) => apiClient.getChatTools(signal),
    staleTime: 10 * 60_000,
  })

  if (tools.isPending) return <Skeleton className="h-28 w-full" />
  if (tools.isError) return <ErrorLine>{tools.error.message}</ErrorLine>

  return (
    <dl className="divide-y">
      <Row label="Model">
        <span className="font-mono">{tools.data.model}</span>
        <span className="text-muted-foreground">
          {tools.data.local ? " · runs on your own server" : " · hosted provider"}
        </span>
      </Row>
      <Row label="Can look up">
        <ul className="space-y-1.5">
          {tools.data.items.map((tool) => (
            <li key={tool.name}>
              <span className="font-medium">{tool.label}</span>
              <span className="text-muted-foreground"> — {tool.description}</span>
            </li>
          ))}
        </ul>
      </Row>
      <Row label="Can change">
        <span className="text-muted-foreground">
          Nothing on its own. It can draft a ticket change for you to review; you confirm
          it, and status and priority also need a second person&apos;s approval. Every
          lookup and every change is recorded in the audit log.
        </span>
      </Row>
    </dl>
  )
}

function SystemStatus() {
  const readiness = useQuery({
    queryKey: ["platform", "health", "ready"],
    queryFn: ({ signal }) => apiClient.getReadiness(signal),
    refetchInterval: 30_000,
  })

  if (readiness.isPending) return <Skeleton className="h-36 w-full" />
  if (readiness.isError) {
    return (
      <ErrorLine>The API is not reachable. Start the backend on port 8000.</ErrorLine>
    )
  }

  return (
    <ul className="divide-y">
      {Object.entries(readiness.data.services).map(([name, { status }]) => (
        <li key={name} className="flex items-center gap-3 py-2.5 text-sm">
          <span
            aria-hidden
            className={cn(
              "size-2 rounded-full",
              status === "ok" ? "bg-emerald-500" : "bg-red-500",
            )}
          />
          <span className="flex-1">{serviceLabels[name] ?? name}</span>
          <span
            className={cn(
              "text-xs",
              status === "ok" ? "text-muted-foreground" : "font-medium text-destructive",
            )}
          >
            {status === "ok"
              ? "Working"
              : status === "missing"
                ? "Not installed on the model server"
                : "Unavailable"}
          </span>
        </li>
      ))}
    </ul>
  )
}

const themes: { value: string; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "Match system", icon: MonitorIcon },
]

const subscribe = () => () => {}

function Appearance() {
  const { theme, setTheme } = useTheme()
  // The stored theme is only known in the browser; avoid a hydration mismatch.
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )

  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex flex-wrap gap-2">
      {themes.map(({ value, label, icon: Icon }) => {
        const selected = mounted && theme === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setTheme(value)}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm transition-colors",
              selected
                ? "border-primary/50 bg-primary/[0.07] font-medium text-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            {label}
          </button>
        )
      })}
    </div>
  )
}

export function SettingsView() {
  return (
    <div className="mx-auto w-full max-w-5xl">
      <header className="space-y-1 pb-2">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Your access, the assistant’s limits and how the workspace looks.
        </p>
      </header>

      <Section
        title="Your access"
        description="What you can see is decided by the backend on every request, including the assistant’s lookups."
      >
        <Profile />
      </Section>
      <PasswordSection />
      <Section
        title="Assistant"
        description="The model and the tools it can use on your behalf."
      >
        <Assistant />
      </Section>
      <Section
        title="System status"
        description="Services the workspace depends on. Checked every 30 seconds."
      >
        <SystemStatus />
      </Section>
      <Section title="Appearance" description="Stored in this browser only.">
        <Appearance />
      </Section>
    </div>
  )
}
