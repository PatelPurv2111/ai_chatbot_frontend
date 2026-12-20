"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { AlertCircleIcon, Loader2Icon } from "lucide-react"
import { type FormEvent, useEffect, useRef, useState } from "react"

import { AccessBadge } from "@/components/access-badge"
import { PasswordInput } from "@/components/auth/password-input"
import { ScopeInput } from "@/components/users/scope-input"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { apiClient } from "@/lib/api/client"
import type { Account, AccountList, RoleCatalog } from "@/lib/api/types"

function ErrorBox({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
    >
      <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
      <span>{message}</span>
    </div>
  )
}

/** What the signed-in manager may hand out, from ``GET /users``. */
export type Grants = Pick<
  AccountList,
  | "known_customer_ids"
  | "known_site_ids"
  | "assignable_roles"
  | "allowed_customer_ids"
  | "allowed_site_ids"
  | "password_min_length"
>

/**
 * Create an account (``account`` omitted) or edit one. The roles offered and the
 * customers and sites allowed are only those this manager may give; the backend
 * enforces the same. The form is remounted per account by the caller, so its
 * state always starts from that account.
 */
export function UserDialog({
  open,
  onOpenChange,
  account,
  catalog,
  grants,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  account?: Account
  catalog: RoleCatalog
  grants: Grants
}) {
  const queryClient = useQueryClient()
  const editing = account !== undefined
  const roles = catalog.roles.filter((item) => grants.assignable_roles.includes(item.key))
  const [name, setName] = useState(account?.display_name ?? "")
  const [email, setEmail] = useState(account?.email ?? "")
  const [role, setRole] = useState(
    account?.role ?? (roles.length === 1 ? roles[0].key : ""),
  )
  const [customers, setCustomers] = useState(
    account?.customer_ids ??
      (grants.allowed_customer_ids?.length === 1 ? grants.allowed_customer_ids : []),
  )
  const [sites, setSites] = useState(account?.site_ids ?? [])
  const [active, setActive] = useState(account?.is_active ?? true)
  const [password, setPassword] = useState("")
  const limited = grants.allowed_customer_ids !== null

  const save = useMutation({
    mutationFn: () => {
      const fields = {
        email: email.trim(),
        display_name: name.trim(),
        role,
        customer_ids: customers,
        site_ids: sites,
      }
      return editing
        ? apiClient.updateUser(account.id, { ...fields, is_active: active })
        : apiClient.createUser({ ...fields, password })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] })
      onOpenChange(false)
    },
  })

  const chosen = roles.find((item) => item.key === role)
  const ready =
    name.trim().length > 0 &&
    email.includes("@") &&
    chosen !== undefined &&
    // Someone with no customer or site would see nothing at all.
    customers.length > 0 &&
    sites.length > 0 &&
    (editing || password.length >= grants.password_min_length)

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (ready && !save.isPending) save.mutate()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg">
        <form onSubmit={onSubmit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit ${account.display_name}` : "Create a user"}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? "Changes apply on their next click; they do not need to sign in again."
                : "They sign in with this email and the password you set, and can change the password later in Settings."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="user-name">Name</Label>
              <Input
                id="user-name"
                value={name}
                maxLength={255}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-email">Email</Label>
              <Input
                id="user-email"
                type="email"
                autoComplete="off"
                placeholder="name@alterego-technology.com"
                value={email}
                maxLength={255}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="user-role">Role</Label>
            <Select
              items={roles.map((item) => ({ value: item.key, label: item.label }))}
              value={role || null}
              onValueChange={(next) => setRole((next as string | null) ?? "")}
            >
              <SelectTrigger id="user-role" className="w-full">
                <SelectValue placeholder="Choose a role" />
              </SelectTrigger>
              <SelectContent>
                {roles.map((item) => (
                  <SelectItem key={item.key} value={item.key}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {chosen && (
              <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
                <p className="text-xs text-muted-foreground">{chosen.description}</p>
                <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
                  {catalog.categories.map((category) => (
                    <li key={category} className="flex items-center gap-1.5 text-xs">
                      {category}
                      <AccessBadge level={chosen.tickets[category] ?? "none"} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <ScopeInput
            label="Customers"
            description={
              limited
                ? "Only your own customers can be given."
                : "Tickets and documents of these customers only."
            }
            values={customers}
            suggestions={grants.known_customer_ids}
            restrictTo={grants.allowed_customer_ids}
            onChange={setCustomers}
          />
          <ScopeInput
            label="Sites"
            description={
              limited
                ? "Only your own sites can be given."
                : "And within those customers, only these sites."
            }
            values={sites}
            suggestions={grants.known_site_ids}
            restrictTo={grants.allowed_site_ids}
            onChange={setSites}
          />

          {editing ? (
            <label className="flex items-start gap-3 rounded-lg border p-3 text-sm has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/40">
              <input
                type="checkbox"
                checked={active}
                disabled={account.is_me}
                onChange={(event) => setActive(event.target.checked)}
                className="mt-0.5 size-4 accent-primary"
              />
              <span className="space-y-0.5">
                <span className="block font-medium">Account active</span>
                <span className="block text-xs text-muted-foreground">
                  {account.is_me
                    ? "You cannot disable your own account."
                    : "Turn off to block sign-in and end their sessions at once."}
                </span>
              </span>
            </label>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="user-password">Password</Label>
              <PasswordInput
                id="user-password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-describedby="user-password-hint"
              />
              <p id="user-password-hint" className="text-xs text-muted-foreground">
                At least {grants.password_min_length} characters. Share it with them
                privately.
              </p>
            </div>
          )}

          {save.isError && <ErrorBox message={save.error.message} />}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!ready || save.isPending}>
              {save.isPending && (
                <Loader2Icon data-icon="inline-start" className="animate-spin" />
              )}
              {editing ? "Save changes" : "Create user"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Sets a new password; also unlocks the account and signs it out everywhere. */
export function ResetPasswordDialog({
  account,
  minLength,
  onOpenChange,
}: {
  account: Account | null
  minLength: number
  onOpenChange: (open: boolean) => void
}) {
  return account ? (
    <ResetPasswordForm
      key={account.id}
      account={account}
      minLength={minLength}
      onOpenChange={onOpenChange}
    />
  ) : null
}

function ResetPasswordForm({
  account,
  minLength,
  onOpenChange,
}: {
  account: Account
  minLength: number
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const [password, setPassword] = useState("")
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  const reset = useMutation({
    mutationFn: () => apiClient.resetUserPassword(account.id, password),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] })
      if (active.current) handleOpenChange(false)
    },
  })
  function handleOpenChange(next: boolean) {
    if (!next) {
      active.current = false
      setPassword("")
      reset.reset()
    }
    onOpenChange(next)
  }
  const ready = password.length >= minLength

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (ready && !reset.isPending) reset.mutate()
          }}
        >
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
            <DialogDescription>
              {account?.display_name} is signed out everywhere and any lock is cleared.
              Share the new password privately.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="reset-password">New password</Label>
            <PasswordInput
              id="reset-password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              At least {minLength} characters.
            </p>
          </div>
          {reset.isError && <ErrorBox message={reset.error.message} />}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!ready || reset.isPending}>
              {reset.isPending && (
                <Loader2Icon data-icon="inline-start" className="animate-spin" />
              )}
              Set password
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
