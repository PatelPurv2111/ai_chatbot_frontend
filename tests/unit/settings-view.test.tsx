import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ThemeProvider } from "next-themes"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { SettingsView } from "@/components/settings/settings-view"
import { apiClient } from "@/lib/api/client"

function renderSettings() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <QueryClientProvider client={client}>
        <SettingsView />
      </QueryClientProvider>
    </ThemeProvider>,
  )
}

beforeEach(() => {
  vi.spyOn(apiClient, "getMe").mockResolvedValue({
    subject: "dev-aastha",
    username: "Aastha",
    roles: ["support"],
    customer_ids: ["customer-alpha"],
    site_ids: ["alpha-north"],
    classifications: ["public", "internal"],
    auth_mode: "development",
  })
  vi.spyOn(apiClient, "getChatTools").mockResolvedValue({
    model: "qwen2.5:3b",
    local: true,
    items: [
      { name: "find_tickets", label: "Search tickets", description: "Find tickets." },
    ],
  })
  vi.spyOn(apiClient, "getReadiness").mockResolvedValue({
    status: "not_ready",
    services: {
      postgres: { status: "ok" },
      ollama: { status: "ok" },
      chat_model: { status: "missing" },
    },
  })
})

describe("SettingsView", () => {
  it("shows the user's access in plain words", async () => {
    renderSettings()

    expect(await screen.findByText("Aastha")).toBeInTheDocument()
    expect(screen.getByText("Support")).toBeInTheDocument()
    expect(screen.getByText("customer-alpha")).toBeInTheDocument()
    expect(screen.getByText(/restricted documents need/i)).toBeInTheDocument()
    expect(screen.getByText("Not for production")).toBeInTheDocument()
  })

  it("flags a chat model that is not installed", async () => {
    renderSettings()

    const row = (await screen.findByText("Chat model")).closest("li")!
    expect(within(row).getByText(/not installed/i)).toBeInTheDocument()
    expect(screen.getByText("Database").closest("li")).toHaveTextContent("Working")
  })

  it("switches the theme", async () => {
    const user = userEvent.setup()
    renderSettings()

    await user.click(screen.getByRole("radio", { name: "Dark" }))

    expect(screen.getByRole("radio", { name: "Dark" })).toHaveAttribute(
      "aria-checked",
      "true",
    )
    expect(document.documentElement).toHaveClass("dark")
  })
})
