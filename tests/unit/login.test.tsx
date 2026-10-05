import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { AppShell } from "@/components/app-shell"
import { LoginView, safeNext } from "@/components/auth/login-view"
import { apiClient, ApiError } from "@/lib/api/client"
import type { Me } from "@/lib/api/types"
import { currentSession, signOut } from "@/lib/auth/session"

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

const rohan: Me = {
  subject: "4a2b",
  username: "Rohan",
  email: "rohan@company.test",
  roles: ["soc_analyst"],
  customer_ids: ["customer-bravo"],
  site_ids: ["bravo-central"],
  classifications: ["public", "internal", "restricted"],
  ticket_access: { Network: "read", Security: "work", Access: "read" },
  permissions: ["knowledge.restricted"],
  auth_mode: "password",
}

const identities = {
  items: [
    {
      key: "rohan",
      email: "rohan@alterego-technology.com",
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
  vi.spyOn(apiClient, "getDevelopmentIdentities").mockRejectedValue(
    new ApiError("Not Found", 404),
  )
})

describe("LoginView", () => {
  it("signs in with email and password and returns to the page asked for", async () => {
    const user = userEvent.setup()
    const login = vi.spyOn(apiClient, "login").mockResolvedValue({
      access_token: "token-123",
      token_type: "bearer",
      expires_at: new Date(Date.now() + 3_600_000).toISOString(),
      user: rohan,
    })
    navigation.params = new URLSearchParams({ next: "/knowledge" })
    renderWithQuery(<LoginView />)

    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument()
    expect(screen.getAllByAltText("Alterego Technology Ltd").length).toBeGreaterThan(0)
    await user.type(screen.getByLabelText("Email"), " rohan@company.test ")
    await user.type(screen.getByLabelText("Password"), "correct horse battery")
    await user.click(screen.getByRole("button", { name: /sign in/i }))

    expect(login).toHaveBeenCalledWith("rohan@company.test", "correct horse battery")
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/knowledge"))
    expect(currentSession()).toMatchObject({ token: "token-123", name: "Rohan" })
  })

  it("shows the backend's reason when sign-in is refused", async () => {
    const user = userEvent.setup()
    vi.spyOn(apiClient, "login").mockRejectedValue(
      new ApiError("Incorrect email or password", 401),
    )
    renderWithQuery(<LoginView />)

    await user.type(screen.getByLabelText("Email"), "rohan@company.test")
    await user.type(screen.getByLabelText("Password"), "wrong")
    await user.click(screen.getByRole("button", { name: /sign in/i }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Incorrect email or password",
    )
    expect(currentSession()).toBeNull()
    expect(navigation.replace).not.toHaveBeenCalled()
  })

  it("keeps the button disabled until both fields are filled", async () => {
    const user = userEvent.setup()
    renderWithQuery(<LoginView />)

    const button = screen.getByRole("button", { name: /sign in/i })
    expect(button).toBeDisabled()
    await user.type(screen.getByLabelText("Email"), "rohan@company.test")
    expect(button).toBeDisabled()
    await user.type(screen.getByLabelText("Password"), "x")
    expect(button).toBeEnabled()
  })

  it("can show the password while typing", async () => {
    const user = userEvent.setup()
    renderWithQuery(<LoginView />)

    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password")
    await user.click(screen.getByRole("button", { name: "Show password" }))
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text")
  })

  it("offers seeded development accounts when the API runs in development", async () => {
    const user = userEvent.setup()
    vi.mocked(apiClient.getDevelopmentIdentities).mockResolvedValue(identities)
    renderWithQuery(<LoginView />)

    await user.click(await screen.findByRole("button", { name: /Rohan/ }))

    expect(screen.getByLabelText("Email")).toHaveValue("rohan@alterego-technology.com")
    expect(screen.getByLabelText("Password")).toHaveFocus()
  })

  it("tells newcomers who creates accounts, with no self sign-up", async () => {
    renderWithQuery(<LoginView />)

    expect(
      screen.getByText(/ask your team lead or managing director/i),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("link", { name: /request access/i }),
    ).not.toBeInTheDocument()
  })

  it("shows no development accounts outside development", async () => {
    renderWithQuery(<LoginView />)

    await waitFor(() => expect(apiClient.getDevelopmentIdentities).toHaveBeenCalled())
    expect(screen.queryByText("Development accounts")).not.toBeInTheDocument()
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
