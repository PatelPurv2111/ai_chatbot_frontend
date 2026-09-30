// Display names for role claims; unknown roles fall back to the raw claim.
const roleLabels: Record<string, string> = {
  managing_director: "Managing director",
  noc_team_lead: "NOC team lead",
  soc_team_lead: "SOC team lead",
  regional_delivery_manager: "Regional delivery manager",
  support: "Support",
  junior_network_engineer: "Junior network engineer",
  soc_analyst: "SOC analyst",
  it_ot_specialist: "IT/OT specialist",
}

export const roleLabel = (role: string) => roleLabels[role] ?? role
