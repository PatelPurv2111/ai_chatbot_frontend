"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircleIcon,
  ArrowRightIcon,
  BuildingIcon,
  SearchIcon,
  ShieldCheckIcon,
} from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { type FormEvent, useState } from "react"

import { BrandLogo, COMPANY_NAME, PRODUCT_NAME } from "@/components/brand"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { apiClient } from "@/lib/api/client"
import type { DevelopmentIdentity } from "@/lib/api/types"
import { signIn } from "@/lib/auth/session"
import { roleLabel } from "@/lib/roles"
import { cn } from "@/lib/utils"

// Pre-selected on the login page: the developer's usual identity, if set.
const suggestedUser = process.env.NEXT_PUBLIC_DEV_USER || null

/** Only same-site paths, so ?next= cannot send people to another website. */
export function safeNext(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/"
}

function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`
}

function accessSummary(identity: DevelopmentIdentity) {
  return `${plural(identity.customer_ids.length, "customer")} · ${plural(identity.site_ids.length, "site")}`
}

const promises = [
  ["Approved first", "A ticket changes only after you confirm it."],
  ["Checked", "Every answer respects your customers, sites and document levels."],
  ["Traceable", "Each lookup is written to the audit log, with its source."],
] as const

function BrandPanel() {
  return (
    <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand-navy p-12 text-white lg:flex">
      {/* Dot grid fading downwards: a quiet nod to network maps. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:radial-gradient(circle,rgb(255_255_255/0.14)_1px,transparent_1px)] [mask-image:linear-gradient(to_bottom,black_10%,transparent_75%)] [background-size:24px_24px]"
      />
      {/* The arrow's green, echoed once as a low glow behind the headline. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 bottom-24 size-[26rem] rounded-full bg-brand-green/20 blur-3xl"
      />

      <BrandLogo tone="light" priority className="relative w-56" />

      <div className="relative max-w-md space-y-8">
        <div className="space-y-4">
          <p className="text-sm font-medium tracking-wide text-white/60 uppercase">
            {PRODUCT_NAME}
          </p>
          <p className="text-[2.1rem] leading-[1.15] font-semibold tracking-tight text-balance">
            Service desk answers, with the source attached.
          </p>
        </div>
        <ul className="space-y-3">
          {promises.map(([title, text]) => (
            <li key={title} className="flex gap-3 text-sm leading-relaxed">
              <span className="mt-2 h-px w-4 shrink-0 bg-brand-green" />
              <span>
                <span className="font-medium text-white">{title}.</span>{" "}
                <span className="text-white/65">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-xs text-white/45">
        © {new Date().getFullYear()} {COMPANY_NAME}. Internal use only.
      </p>
    </aside>
  )
}

function IdentityOption({
  identity,
  checked,
  onSelect,
}: {
  identity: DevelopmentIdentity
  checked: boolean
  onSelect: () => void
}) {
  const name = identity.username ?? identity.key
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/40",
        checked
          ? "border-primary/50 bg-primary/[0.06]"
          : "border-transparent hover:border-border hover:bg-muted/60",
      )}
    >
      <input
        type="radio"
        name="identity"
        value={identity.key}
        checked={checked}
        onChange={onSelect}
        className="sr-only"
      />
      <span
        aria-hidden
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors",
          checked
            ? "bg-brand-navy text-white dark:bg-primary dark:text-primary-foreground"
            : "bg-muted text-foreground/80",
        )}
      >
        {name.charAt(0)}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-sm font-medium">{name}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {identity.roles.map(roleLabel).join(", ")}
        </span>
      </span>
      <span className="shrink-0 text-right text-[0.7rem] leading-tight text-muted-foreground tabular-nums">
        {accessSummary(identity)}
      </span>
    </label>
  )
}

export function LoginView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState("")
  const [selected, setSelected] = useState<string | null>(suggestedUser)

  const identities = useQuery({
    queryKey: ["auth", "development-identities"],
    queryFn: ({ signal }) => apiClient.getDevelopmentIdentities(signal),
    retry: false,
  })

  const needle = filter.trim().toLowerCase()
  const visible = (identities.data?.items ?? []).filter(
    (identity) =>
      !needle ||
      `${identity.username} ${identity.key} ${identity.roles.map(roleLabel).join(" ")}`
        .toLowerCase()
        .includes(needle),
  )
  const chosen = identities.data?.items.find((identity) => identity.key === selected)

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!chosen) return
    // Nothing cached for a previous identity may leak into this one.
    queryClient.clear()
    signIn(chosen.key)
    router.replace(safeNext(searchParams.get("next")))
  }

  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <BrandPanel />

      <main className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[26rem] space-y-7">
          {/* Phones only: on wide screens the navy panel carries the logo. */}
          <div className="lg:hidden">
            <BrandLogo priority className="w-44" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
            <p className="text-sm text-muted-foreground">
              Use your {COMPANY_NAME} account to open the {PRODUCT_NAME}.
            </p>
          </div>

          <div className="space-y-2">
            <Button variant="outline" className="h-10 w-full" disabled>
              <BuildingIcon data-icon="inline-start" />
              Continue with company sign-in
            </Button>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Company sign-in is still being connected. Until then, choose a development
              identity below.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            <span className="h-px flex-1 bg-border" />
            Development identities
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            {identities.isPending ? (
              <div className="space-y-2" aria-busy>
                {Array.from({ length: 4 }, (_, index) => (
                  <Skeleton key={index} className="h-[3.25rem] w-full rounded-lg" />
                ))}
              </div>
            ) : identities.isError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
              >
                <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
                <span>
                  Could not load the development identities. Check that the API is running
                  with <code className="font-mono">APP_ENV=development</code>.
                </span>
              </div>
            ) : (
              <>
                <div className="relative">
                  <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    aria-label="Filter identities"
                    placeholder="Filter by name or role"
                    className="h-9 pl-9"
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                  />
                </div>
                <fieldset>
                  <legend className="sr-only">Development identity</legend>
                  <div className="-mx-1 max-h-[19rem] space-y-0.5 overflow-y-auto px-1">
                    {visible.map((identity) => (
                      <IdentityOption
                        key={identity.key}
                        identity={identity}
                        checked={identity.key === selected}
                        onSelect={() => setSelected(identity.key)}
                      />
                    ))}
                    {visible.length === 0 && (
                      <p className="px-3 py-4 text-sm text-muted-foreground">
                        No identity matches “{filter}”.
                      </p>
                    )}
                  </div>
                </fieldset>
              </>
            )}

            <Button type="submit" className="h-10 w-full" disabled={!chosen}>
              {chosen
                ? `Continue as ${chosen.username ?? chosen.key}`
                : "Choose an identity"}
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          </form>

          <p className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
            <ShieldCheckIcon className="mt-px size-3.5 shrink-0" />
            Test identities with fixed roles and access. They only work while the API runs
            in development mode; there is no password because there is nothing real to
            protect.
          </p>
        </div>
      </main>
    </div>
  )
}
