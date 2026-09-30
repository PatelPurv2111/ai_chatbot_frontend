import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { LoginView, safeNext } from "@/components/auth/login-view"
import { AppShell } from "@/components/app-shell"
import { apiClient } from "@/lib/api/client"
import { currentUser, signOut } from "@/lib/auth/session"

const navigation = vi.hoisted(() => ({
  pathname: "/login",
  params: new URLSearchParams(),
  replace: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useSearchParams: () => navigation.params,
  useRouter: () => ({ replace: navigation.replace, push: vi.fn() }),
}))

function renderWithQuery(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

const identities = {
  items: [
    {
      key: "nikunj",
      username: "Nikunj Mateida",
      roles: ["managing_director"],
      customer_ids: ["customer-alpha", "customer-bravo"],
      site_ids: ["alpha-north", "alpha-west", "bravo-central"],
    },
    {
      key: "rohan",
      username: "Rohan",
      roles: ["soc_analyst"],
      customer_ids: ["customer-bravo"],
      site_ids: ["bravo-central"],
    },
  ],
}

beforeEach(() => {
  signOut()
  navigation.pathname = "/login"
  navigation.params = new URLSearchParams()
  navigation.replace.mockReset()
  vi.spyOn(apiClient, "getDevelopmentIdentities").mockResolvedValue(identities)
})

describe("LoginView", () => {
  it("signs in as the chosen identity and returns to the page asked for", async () => {
    const user = userEvent.setup()
    navigation.params = new URLSearchParams({ next: "/knowledge" })
    renderWithQuery(<LoginView />)

    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument()
    expect(screen.getAllByAltText("Alterego Technology Ltd").length).toBeGreaterThan(0)
    await user.click(await screen.findByText("Rohan"))
    await user.click(screen.getByRole("button", { name: "Continue as Rohan" }))

    expect(currentUser()).toBe("rohan")
    expect(navigation.replace).toHaveBeenCalledWith("/knowledge")
  })

  it("filters identities by role", async () => {
    const user = userEvent.setup()
    renderWithQuery(<LoginView />)

    await user.type(await screen.findByLabelText("Filter identities"), "soc")

    expect(screen.getByText("Rohan")).toBeInTheDocument()
    expect(screen.queryByText("Nikunj Mateida")).not.toBeInTheDocument()
  })

  it("keeps company sign-in visibly unavailable", async () => {
    renderWithQuery(<LoginView />)

    expect(
      screen.getByRole("button", { name: /continue with company sign-in/i }),
    ).toBeDisabled()
  })

  it("explains when the identities cannot be loaded", async () => {
    vi.mocked(apiClient.getDevelopmentIdentities).mockRejectedValue(new Error("down"))
    renderWithQuery(<LoginView />)

    expect(await screen.findByRole("alert")).toHaveTextContent(/APP_ENV=development/)
    expect(screen.getByRole("button", { name: "Choose an identity" })).toBeDisabled()
  })
})

describe("safeNext", () => {
  it("only allows same-site paths", () => {
    expect(safeNext("/assistant?c=1")).toBe("/assistant?c=1")
    expect(safeNext("//evil.example")).toBe("/")
    expect(safeNext("https://evil.example")).toBe("/")
    expect(safeNext(null)).toBe("/")
  })
})

describe("AppShell", () => {
  it("sends signed-out visitors to the login page", async () => {
    navigation.pathname = "/assistant"
    renderWithQuery(<AppShell>secret workspace</AppShell>)

    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith("/login?next=%2Fassistant"),
    )
    expect(screen.queryByText("secret workspace")).not.toBeInTheDocument()
  })
})
