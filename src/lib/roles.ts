import type { Me, TicketAccess } from "@/lib/api/types"

// Display names for roles; unknown roles fall back to the raw key.
const roleLabels: Record<string, string> = {
  managing_director: "Managing director",
  project_head: "Project head",
  project_coordinator: "Project coordinator",
  noc_team_lead: "NOC team lead",
  soc_team_lead: "SOC team lead",
  regional_delivery_manager: "Regional delivery manager",
  support: "Support",
  junior_network_engineer: "Junior network engineer",
  soc_analyst: "SOC analyst",
  it_ot_specialist: "IT/OT specialist",
}

export const roleLabel = (role: string) => roleLabels[role] ?? role

/** The backend's role keys, in the order its rule book lists them. */
export const roleKeys = Object.keys(roleLabels)

export const MANAGE_USERS = "users.manage"

export const hasPermission = (me: Me | undefined, permission: string) =>
  me?.permissions.includes(permission) ?? false

export const accessLabels: Record<TicketAccess, string> = {
  none: "No access",
  read: "Read only",
  comment: "Comment",
  work: "Work",
  manage: "Manage",
}

/** What the level adds, in a few words, for tooltips and legends. */
export const accessHints: Record<TicketAccess, string> = {
  none: "Cannot see these tickets",
  read: "Open tickets, comments and changes",
  comment: "Also add work notes",
  work: "Also request status and priority changes",
  manage: "Also approve other people's changes",
}
