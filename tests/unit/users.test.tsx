import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { TooltipProvider } from "@/components/ui/tooltip"
import { UsersWorkspace } from "@/components/users/users-workspace"
import { apiClient } from "@/lib/api/client"
import type { Account, AccountList, Me, RoleCatalog } from "@/lib/api/types"

function renderUsers() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <UsersWorkspace />
      </TooltipProvider>
    </QueryClientProvider>,
  )
}

const director: Me = {
  subject: "md-1",
  username: "Nikunj Mateida",
  email: "nikunj@alterego-technology.com",
  roles: ["managing_director"],
  customer_ids: ["customer-alpha"],
  site_ids: ["alpha-north"],
  classifications: ["public", "internal", "restricted"],
  ticket_access: { Network: "manage", Security: "manage", Access: "manage" },
  permissions: ["users.manage", "users.manage_all", "knowledge.restricted"],
  auth_mode: "password",
}

const nocLead: Me = {
  ...director,
  subject: "noc-1",
  username: "Kuldeep",
  roles: ["noc_team_lead"],
  customer_ids: ["customer-alpha"],
  site_ids: ["alpha-north", "alpha-west"],
  permissions: ["users.manage", "knowledge.restricted"],
}

const catalog: RoleCatalog = {
  categories: ["Network", "Security", "Access"],
  levels: [
    { key: "none", label: "None", description: "Cannot see these tickets." },
    { key: "read", label: "Read", description: "Can open tickets." },
    { key: "comment", label: "Comment", description: "Can also add work notes." },
    { key: "work", label: "Work", description: "Can also request changes." },
    { key: "manage", label: "Manage", description: "Can also approve changes." },
  ],
  roles: [
    {
      key: "noc_team_lead",
      label: "NOC Team Lead",
      description: "Manages network and access tickets.",
      tickets: { Network: "manage", Security: "read", Access: "manage" },
      other_tickets: "read",
      permissions: ["users.manage", "knowledge.restricted"],
      can_create: ["junior_network_engineer"],
    },
    {
      key: "junior_network_engineer",
      label: "Junior Network Engineer",
      description: "Works network tickets.",
      tickets: { Network: "work", Security: "read", Access: "read" },
      other_tickets: "read",
      permissions: [],
      can_create: [],
    },
    {
      key: "soc_analyst",
      label: "SOC Analyst",
      description: "Works security tickets.",
      tickets: { Network: "read", Security: "work", Access: "read" },
      other_tickets: "read",
      permissions: [],
      can_create: [],
    },
  ],
}

function account(over: Partial<Account>): Account {
  return {
    id: "u-1",
    email: "milind@alterego-technology.com",
    display_name: "Milind",
    role: "junior_network_engineer",
    customer_ids: ["customer-alpha"],
    site_ids: ["alpha-west"],
    is_active: true,
    locked_until: null,
    last_login_at: null,
    created_at: "2026-10-01T09:00:00Z",
    updated_at: "2026-10-01T09:00:00Z",
    is_me: false,
    ...over,
  }
}

const milind = account({})
const locked = account({
  id: "u-2",
  email: "rohan@alterego-technology.com",
  display_name: "Rohan",
  role: "soc_analyst",
  locked_until: new Date(Date.now() + 600_000).toISOString(),
})

const directorList: AccountList = {
  items: [milind, locked],
  known_customer_ids: ["customer-alpha", "customer-bravo"],
  known_site_ids: ["alpha-north", "alpha-west", "bravo-central"],
  assignable_roles: ["noc_team_lead", "junior_network_engineer", "soc_analyst"],
  allowed_customer_ids: null,
  allowed_site_ids: null,
  password_min_length: 8,
}

const leadList: AccountList = {
  items: [milind],
  known_customer_ids: ["customer-alpha"],
  known_site_ids: ["alpha-north", "alpha-west"],
  assignable_roles: ["junior_network_engineer"],
  allowed_customer_ids: ["customer-alpha"],
  allowed_site_ids: ["alpha-north", "alpha-west"],
  password_min_length: 8,
}

beforeEach(() => {
  vi.spyOn(apiClient, "getMe").mockResolvedValue(director)
  vi.spyOn(apiClient, "getRoles").mockResolvedValue(catalog)
  vi.spyOn(apiClient, "getUsers").mockResolvedValue(directorList)
})

describe("UsersWorkspace", () => {
  it("lists people with their role, access and status", async () => {
    renderUsers()

    const table = await screen.findByRole("table", { name: "Users" })
    const row = within(table).getByText("Milind").closest("tr")!
    expect(within(row).getByText("Junior network engineer")).toBeInTheDocument()
    expect(within(row).getByText("1 customer · 1 site")).toBeInTheDocument()
    expect(within(row).getByText("Active")).toBeInTheDocument()
    const lockedRow = within(table).getByText("Rohan").closest("tr")!
    expect(within(lockedRow).getByText("Locked")).toBeInTheDocument()
  })

  it("unlocks a locked account", async () => {
    const user = userEvent.setup()
    const unlock = vi.spyOn(apiClient, "unlockUser").mockResolvedValue(locked)
    renderUsers()

    await user.click(await screen.findByRole("button", { name: "Unlock Rohan" }))

    expect(unlock).toHaveBeenCalledWith("u-2")
  })

  it("creates a user with the password the manager sets", async () => {
    const user = userEvent.setup({ delay: null })
    const create = vi.spyOn(apiClient, "createUser").mockResolvedValue(milind)
    renderUsers()

    // The button waits for the list, which says what this manager may give.
    await screen.findByRole("table", { name: "Users" })
    await user.click(screen.getByRole("button", { name: "Create user" }))
    const dialog = await screen.findByRole("dialog")
    await user.type(within(dialog).getByLabelText("Name"), "Priya")
    await user.type(
      within(dialog).getByLabelText("Email"),
      "priya@alterego-technology.com",
    )
    await user.click(within(dialog).getByLabelText("Role"))
    await user.click(await screen.findByRole("option", { name: "SOC Analyst" }))
    expect(within(dialog).getByText("Works security tickets.")).toBeInTheDocument()
    await user.click(within(dialog).getByRole("button", { name: "customer-bravo" }))
    await user.type(within(dialog).getByLabelText("Sites"), "bravo-central{Enter}")
    await user.type(within(dialog).getByLabelText("Password"), "Pass@123")
    await user.click(within(dialog).getByRole("button", { name: "Create user" }))

    expect(create).toHaveBeenCalledWith({
      email: "priya@alterego-technology.com",
      display_name: "Priya",
      role: "soc_analyst",
      customer_ids: ["customer-bravo"],
      site_ids: ["bravo-central"],
      password: "Pass@123",
    })
  })

  it("edits a user starting from their current details", async () => {
    const user = userEvent.setup()
    const update = vi.spyOn(apiClient, "updateUser").mockResolvedValue(milind)
    renderUsers()

    await user.click(await screen.findByRole("button", { name: "Edit Milind" }))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByLabelText("Email")).toHaveValue(
      "milind@alterego-technology.com",
    )
    await user.click(within(dialog).getByLabelText(/account active/i))
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }))

    expect(update).toHaveBeenCalledWith("u-1", {
      email: "milind@alterego-technology.com",
      display_name: "Milind",
      role: "junior_network_engineer",
      customer_ids: ["customer-alpha"],
      site_ids: ["alpha-west"],
      is_active: false,
    })
  })

  it("shows the role table, including whose accounts each role creates", async () => {
    const user = userEvent.setup()
    renderUsers()

    await user.click(await screen.findByRole("tab", { name: /roles/i }))

    const matrix = await screen.findByRole("table", { name: "What each role may do" })
    const noc = within(matrix).getByText("NOC Team Lead").closest("tr")!
    expect(within(noc).getAllByText("Manage")).toHaveLength(2)
    expect(within(noc).getByText("Read only")).toBeInTheDocument()
    expect(within(noc).getByText("Junior network engineer")).toBeInTheDocument()
  })

  it("tells roles without user management who creates accounts", async () => {
    vi.mocked(apiClient.getMe).mockResolvedValue({
      ...director,
      roles: ["support"],
      permissions: [],
    })
    renderUsers()

    expect(
      await screen.findByText(/accounts are created by the managing director/i),
    ).toBeInTheDocument()
    expect(apiClient.getUsers).not.toHaveBeenCalled()
  })
})

describe("A team lead on the Users page", () => {
  beforeEach(() => {
    vi.mocked(apiClient.getMe).mockResolvedValue(nocLead)
    vi.mocked(apiClient.getUsers).mockResolvedValue(leadList)
  })

  it("says which roles they can create, within their own scope", async () => {
    renderUsers()

    expect(await screen.findByText(/You can create/)).toHaveTextContent(
      "You can create Junior network engineer accounts",
    )
  })

  it("offers only the roles and sites they may give", async () => {
    const user = userEvent.setup({ delay: null })
    const create = vi.spyOn(apiClient, "createUser").mockResolvedValue(milind)
    renderUsers()

    // The button waits for the list, which says what this manager may give.
    await screen.findByRole("table", { name: "Users" })
    await user.click(screen.getByRole("button", { name: "Create user" }))
    const dialog = await screen.findByRole("dialog")
    // One role to give: it is chosen already. Their one customer is preset too.
    expect(within(dialog).getByText("Works network tickets.")).toBeInTheDocument()
    expect(within(dialog).getByText("customer-alpha")).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText("Sites"), "bravo-central{Enter}")
    expect(
      within(dialog).getByText(/bravo-central is not one of yours/),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole("button", { name: "alpha-west" }))
    await user.type(within(dialog).getByLabelText("Name"), "Hridaay")
    await user.type(
      within(dialog).getByLabelText("Email"),
      "hridaay@alterego-technology.com",
    )
    await user.type(within(dialog).getByLabelText("Password"), "Pass@123")
    await user.click(within(dialog).getByRole("button", { name: "Create user" }))

    expect(create).toHaveBeenCalledWith({
      email: "hridaay@alterego-technology.com",
      display_name: "Hridaay",
      role: "junior_network_engineer",
      customer_ids: ["customer-alpha"],
      site_ids: ["alpha-west"],
      password: "Pass@123",
    })
  })
})
