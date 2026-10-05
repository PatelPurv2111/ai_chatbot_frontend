"use client"

import { CheckIcon, MinusIcon } from "lucide-react"

import { AccessBadge } from "@/components/access-badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { RoleCatalog } from "@/lib/api/types"
import { roleLabel } from "@/lib/roles"

function Yes({ value, label }: { value: boolean; label: string }) {
  return value ? (
    <CheckIcon aria-label={`${label}: yes`} className="size-4 text-emerald-600" />
  ) : (
    <MinusIcon aria-label={`${label}: no`} className="size-4 text-muted-foreground/60" />
  )
}

/** The backend's rule book, exactly as it enforces it. */
export function RoleMatrix({ catalog }: { catalog: RoleCatalog }) {
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-lg border">
        <Table aria-label="What each role may do" className="[&_td]:py-2.5">
          <TableHeader className="bg-muted/50 [&_th]:h-9 [&_th]:text-xs [&_th]:font-medium [&_th]:tracking-wide [&_th]:text-muted-foreground [&_th]:uppercase">
            <TableRow>
              <TableHead className="pl-4">Role</TableHead>
              {catalog.categories.map((category) => (
                <TableHead key={category}>{category} tickets</TableHead>
              ))}
              <TableHead>Restricted docs</TableHead>
              <TableHead className="pr-4">Creates accounts for</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {catalog.roles.map((role) => (
              <TableRow key={role.key}>
                <TableCell className="max-w-72 pl-4 whitespace-normal">
                  <p className="font-medium">{role.label}</p>
                  <p className="text-xs text-muted-foreground">{role.description}</p>
                </TableCell>
                {catalog.categories.map((category) => (
                  <TableCell key={category}>
                    <AccessBadge level={role.tickets[category] ?? "none"} />
                  </TableCell>
                ))}
                <TableCell>
                  <Yes
                    value={role.permissions.includes("knowledge.restricted")}
                    label="Restricted documents"
                  />
                </TableCell>
                <TableCell className="max-w-64 pr-4 whitespace-normal">
                  {role.can_create.length === 0 ? (
                    <Yes value={false} label="Creates accounts" />
                  ) : role.can_create.length === catalog.roles.length ? (
                    <span className="text-xs font-medium">Everyone</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {role.can_create.map(roleLabel).join(", ")}
                    </span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {catalog.levels.map((level) => (
          <div key={level.key} className="space-y-1 rounded-lg border bg-muted/30 p-3">
            <dt>
              <AccessBadge level={level.key} />
            </dt>
            <dd className="text-xs leading-relaxed text-muted-foreground">
              {level.description}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">
        Everyone sees only the customers and sites assigned to them. Nobody can approve
        their own change. To change this table, edit <code>ROLES</code> in the
        backend&apos;s <code>app/core/roles.py</code>.
      </p>
    </div>
  )
}
