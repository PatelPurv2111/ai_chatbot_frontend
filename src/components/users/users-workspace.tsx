"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircleIcon,
  InfoIcon,
  KeyRoundIcon,
  LockIcon,
  LockOpenIcon,
  PencilIcon,
  SearchIcon,
  ShieldOffIcon,
  Trash2Icon,
  UserCheckIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react"
import { useMemo, useState } from "react"

import { PageHeader } from "@/components/page-header"
import { StatCard } from "@/components/stat-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { RoleMatrix } from "@/components/users/role-matrix"
import { ResetPasswordDialog, UserDialog } from "@/components/users/user-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { apiClient } from "@/lib/api/client"
import type { Account } from "@/lib/api/types"
import { formatDateTime } from "@/lib/format"
import { hasPermission, MANAGE_USERS, roleLabel } from "@/lib/roles"

const isLocked = (account: Account) =>
  account.locked_until !== null && Date.parse(account.locked_until) > Date.now()

function StatusBadge({ account }: { account: Account }) {
  if (!account.is_active) {
    return (
      <Badge variant="outline" className="text-muted-foreground">
        Disabled
      </Badge>
    )
  }
  if (isLocked(account)) {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-amber-500/40 text-amber-700 dark:text-amber-400"
      >
        <LockIcon aria-hidden data-icon="inline-start" />
        Locked
      </Badge>
    )
  }
  return (
    <Badge
      variant="outline"
      className="border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
    >
      Active
    </Badge>
  )
}

function RowAction({
  label,
  icon: Icon,
  onClick,
  disabled,
}: {
  label: string
  icon: typeof PencilIcon
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={label}
            onClick={onClick}
            disabled={disabled}
            className="text-muted-foreground hover:text-foreground"
          />
        }
      >
        <Icon />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function Scope({ customers, sites }: { customers: string[]; sites: string[] }) {
  const plural = (count: number, noun: string) =>
    `${count} ${noun}${count === 1 ? "" : "s"}`
  return (
    <span
      className="text-muted-foreground tabular-nums"
      title={[...customers, ...sites].join(", ")}
    >
      {plural(customers.length, "customer")} · {plural(sites.length, "site")}
    </span>
  )
}

function Message({ icon: Icon, children }: { icon: typeof UsersIcon; children: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed py-10 text-center">
      <Icon className="size-6 text-muted-foreground" />
      <p className="max-w-sm text-sm text-muted-foreground">{children}</p>
    </div>
  )
}

export function UsersWorkspace() {
  const queryClient = useQueryClient()
  const me = useQuery({
    queryKey: ["me"],
    queryFn: ({ signal }) => apiClient.getMe(signal),
    staleTime: 5 * 60_000,
  })
  const manager = hasPermission(me.data, MANAGE_USERS)
  const isManagingDirector = me.data?.roles.includes("managing_director") ?? false
  const users = useQuery({
    queryKey: ["users"],
    queryFn: ({ signal }) => apiClient.getUsers(signal),
    enabled: manager,
  })
  const catalog = useQuery({
    queryKey: ["roles"],
    queryFn: ({ signal }) => apiClient.getRoles(signal),
    staleTime: 30 * 60_000,
  })

  const [filter, setFilter] = useState("")
  // ``undefined`` = closed, ``null`` = creating, an account = editing it.
  const [editing, setEditing] = useState<Account | null | undefined>(undefined)
  const [resetting, setResetting] = useState<Account | null>(null)
  const [deleting, setDeleting] = useState<Account | null>(null)
  const [reassignTo, setReassignTo] = useState("")
  const [reassignReason, setReassignReason] = useState("")

  const assignedTickets = useQuery({
    queryKey: ["user-assigned-tickets", deleting?.id],
    queryFn: ({ signal }) => apiClient.getUserAssignedTickets(deleting!.id, signal),
    enabled: deleting !== null,
  })

  const unlock = useMutation({
    mutationFn: (account: Account) => apiClient.unlockUser(account.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  })

  const removeUser = useMutation({
    mutationFn: (account: Account) =>
      apiClient.deleteUser(account.id, reassignTo || undefined, reassignReason || undefined),
    onSuccess: () => {
      setDeleting(null)
      setReassignTo("")
      setReassignReason("")
      queryClient.invalidateQueries({ queryKey: ["users"] })
    },
  })

  const items = useMemo(() => users.data?.items ?? [], [users.data])
  const needle = filter.trim().toLowerCase()
  const visible = items.filter(
    (account) =>
      !needle ||
      `${account.display_name} ${account.email} ${roleLabel(account.role)}`
        .toLowerCase()
        .includes(needle),
  )
  const counts = users.data && {
    total: items.length,
    active: items.filter((account) => account.is_active).length,
    locked: items.filter(isLocked).length,
    disabled: items.filter((account) => !account.is_active).length,
  }
  const grants = users.data
  const limited = grants !== undefined && grants.allowed_customer_ids !== null
  const canCreate = (grants?.assignable_roles ?? []).map(roleLabel)

  if (me.isSuccess && !manager) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <PageHeader
          icon={UsersIcon}
          title="Users"
          description="Accounts, roles and access."
        />
        <Message icon={ShieldOffIcon}>
          Accounts are created by the managing director, project heads and the NOC and SOC
          team leads. Ask one of them if your role, customers or sites need to change.
        </Message>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <PageHeader
        icon={UsersIcon}
        title="Users"
        description={
          limited
            ? "Create and look after your team's accounts."
            : "Who can sign in, what role they have, and which customers and sites they see."
        }
        actions={
          <Button
            onClick={() => setEditing(null)}
            disabled={!catalog.data || !grants || canCreate.length === 0}
          >
            <UserPlusIcon data-icon="inline-start" />
            Create user
          </Button>
        }
      />

      {limited && canCreate.length > 0 && (
        <div className="flex items-start gap-2 rounded-lg border bg-muted/40 px-4 py-3 text-sm">
          <InfoIcon className="mt-0.5 size-4 shrink-0 text-primary" />
          <p className="text-muted-foreground">
            You can create{" "}
            <span className="font-medium text-foreground">{canCreate.join(", ")}</span>{" "}
            accounts, with access to your own customers and sites only. You see only the
            accounts you can manage.
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Accounts" value={counts?.total} icon={UsersIcon} />
        <StatCard
          label="Active"
          value={counts?.active}
          icon={UserCheckIcon}
          tone="emerald"
        />
        <StatCard
          label="Locked now"
          value={counts?.locked}
          hint="Too many wrong passwords"
          icon={LockIcon}
          tone="amber"
        />
        <StatCard
          label="Disabled"
          value={counts?.disabled}
          icon={ShieldOffIcon}
          tone="rose"
        />
      </div>

      <Tabs defaultValue="people">
        <TabsList>
          <TabsTrigger value="people">People</TabsTrigger>
          <TabsTrigger value="roles">Roles &amp; access</TabsTrigger>
        </TabsList>

        <TabsContent value="people" className="mt-4">
          <Card>
            <CardHeader className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <CardTitle>People</CardTitle>
                <CardDescription>
                  Role changes and disabling take effect on their next request.
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  aria-label="Filter users"
                  placeholder="Filter by name, email or role"
                  className="h-9 pl-9"
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                />
              </div>
            </CardHeader>
            <CardContent>
              {users.isPending || me.isPending ? (
                <div className="space-y-2" aria-busy>
                  {Array.from({ length: 4 }, (_, index) => (
                    <Skeleton key={index} className="h-11 w-full" />
                  ))}
                </div>
              ) : users.isError ? (
                <div
                  role="alert"
                  className="flex flex-col items-center gap-3 rounded-lg border border-dashed py-10 text-center"
                >
                  <AlertCircleIcon className="size-6 text-destructive" />
                  <p className="text-sm text-muted-foreground">{users.error.message}</p>
                  <Button variant="outline" size="sm" onClick={() => users.refetch()}>
                    Try again
                  </Button>
                </div>
              ) : visible.length === 0 ? (
                <Message icon={UsersIcon}>
                  {items.length === 0
                    ? "No accounts yet. Use Create user to add the first one."
                    : `No user matches “${filter}”.`}
                </Message>
              ) : (
                <div className="overflow-x-auto rounded-lg border">
                  <Table aria-label="Users" className="[&_td]:py-2.5">
                    <TableHeader className="bg-muted/50 [&_th]:h-9 [&_th]:text-xs [&_th]:font-medium [&_th]:tracking-wide [&_th]:text-muted-foreground [&_th]:uppercase">
                      <TableRow>
                        <TableHead className="pl-4">Name</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Access</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Last sign-in</TableHead>
                        <TableHead className="pr-4 text-right">
                          <span className="sr-only">Actions</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visible.map((account) => (
                        <TableRow key={account.id}>
                          <TableCell className="pl-4">
                            <div className="flex items-center gap-2.5">
                              <span
                                aria-hidden
                                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-navy text-sm font-semibold text-white dark:bg-primary dark:text-primary-foreground"
                              >
                                {account.display_name.charAt(0)}
                              </span>
                              <div className="min-w-0 leading-tight">
                                <p className="truncate font-medium">
                                  {account.display_name}
                                  {account.is_me && (
                                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                      (you)
                                    </span>
                                  )}
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                  {account.email}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>{roleLabel(account.role)}</TableCell>
                          <TableCell>
                            <Scope
                              customers={account.customer_ids}
                              sites={account.site_ids}
                            />
                          </TableCell>
                          <TableCell>
                            <StatusBadge account={account} />
                          </TableCell>
                          <TableCell className="text-muted-foreground tabular-nums">
                            {account.last_login_at
                              ? formatDateTime(account.last_login_at)
                              : "Never"}
                          </TableCell>
                          <TableCell className="pr-4">
                            <div className="flex justify-end gap-0.5">
                              {isLocked(account) && (
                                <RowAction
                                  label={`Unlock ${account.display_name}`}
                                  icon={LockOpenIcon}
                                  disabled={unlock.isPending}
                                  onClick={() => unlock.mutate(account)}
                                />
                              )}
                              <RowAction
                                label={`Reset password for ${account.display_name}`}
                                icon={KeyRoundIcon}
                                onClick={() => setResetting(account)}
                              />
                              <RowAction
                                label={`Edit ${account.display_name}`}
                                icon={PencilIcon}
                                disabled={!catalog.data}
                                onClick={() => setEditing(account)}
                              />
                              {isManagingDirector && account.id !== me.data?.subject && (
                                <RowAction
                                  label={`Delete ${account.display_name}`}
                                  icon={Trash2Icon}
                                  disabled={removeUser.isPending}
                                  onClick={() => setDeleting(account)}
                                />
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="roles" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Roles &amp; access</CardTitle>
              <CardDescription>
                What each role may do with each kind of ticket, and whose accounts it may
                create. The backend checks this on every request, including the
                assistant&apos;s.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {catalog.isPending ? (
                <Skeleton className="h-64 w-full" />
              ) : catalog.isError ? (
                <p role="alert" className="text-sm text-destructive">
                  {catalog.error.message}
                </p>
              ) : (
                <RoleMatrix catalog={catalog.data} />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {catalog.data && grants && editing !== undefined && (
        <UserDialog
          // A fresh form per account: its state starts from that account.
          key={editing?.id ?? "new"}
          open
          onOpenChange={(open) => !open && setEditing(undefined)}
          account={editing ?? undefined}
          catalog={catalog.data}
          grants={grants}
        />
      )}
      <ResetPasswordDialog
        account={resetting}
        minLength={grants?.password_min_length ?? 8}
        onOpenChange={(open) => !open && setResetting(null)}
      />

      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null)
            removeUser.reset()
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete user</DialogTitle>
            <DialogDescription>
              Permanently delete{" "}
              <span className="font-medium text-foreground">{deleting?.display_name}</span> (
              {deleting?.email})? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {assignedTickets.data && assignedTickets.data.ticket_ids.length > 0 && (
            <div className="space-y-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
              <p className="font-medium text-amber-900 dark:text-amber-200">
                Assigned to {assignedTickets.data.ticket_ids.length} ticket(s):{" "}
                {assignedTickets.data.ticket_ids.join(", ")}. Reassign before deleting:
              </p>
              <select
                value={reassignTo}
                onChange={(e) => setReassignTo(e.target.value)}
                className="w-full rounded-md border bg-background px-2.5 py-1.5 text-sm outline-none"
              >
                <option value="">Select a team member</option>
                {assignedTickets.data.reassign_targets.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.display_name} ({roleLabel(u.role)})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={reassignReason}
                onChange={(e) => setReassignReason(e.target.value)}
                placeholder="Reason for reassignment"
                className="w-full rounded-md border bg-background px-2.5 py-1.5 text-sm outline-none"
              />
            </div>
          )}
          {removeUser.isError && (
            <p className="text-sm text-destructive">
              {removeUser.error instanceof Error
                ? removeUser.error.message
                : "Failed to delete user."}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={removeUser.isPending}
              onClick={() => {
                setDeleting(null)
                removeUser.reset()
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={
                removeUser.isPending ||
                !deleting ||
                ((assignedTickets.data?.ticket_ids.length ?? 0) > 0 && !reassignTo)
              }
              onClick={() => deleting && removeUser.mutate(deleting)}
            >
              {removeUser.isPending ? "Deleting..." : "Delete user"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
