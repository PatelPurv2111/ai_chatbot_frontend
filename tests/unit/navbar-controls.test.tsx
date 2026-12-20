import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ThemeProvider } from "next-themes"
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest"
import { AppShell } from "@/components/app-shell"
import { apiClient } from "@/lib/api/client"

vi.mock("next/navigation", () => ({
  usePathname: () => "/assistant",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}))

class FakeSocket {
  static instances: FakeSocket[] = []
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: (() => void) | null = null
  close = vi.fn()
  constructor() {
    FakeSocket.instances.push(this)
  }
}

function workspace() {
  return render(
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <AppShell>
          <h1>Workspace body</h1>
        </AppShell>
      </QueryClientProvider>
    </ThemeProvider>,
  )
}

beforeEach(() => {
  localStorage.removeItem("theme")
  FakeSocket.instances = []
  vi.stubGlobal("WebSocket", FakeSocket)
  vi.spyOn(apiClient, "getMe").mockResolvedValue({
    subject: "test",
    username: "Example",
    email: null,
    roles: ["support"],
    customer_ids: [],
    site_ids: [],
    classifications: ["public"],
    ticket_access: {},
    permissions: [],
    auth_mode: "development",
  })
  vi.spyOn(apiClient, "getChanges").mockResolvedValue({ items: [], total: 0 })
})
afterEach(() => vi.unstubAllGlobals())

describe("navbar controls", () => {
  it("retains Match system when the operating system appearance changes", async () => {
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    let notify: ((event: { matches: boolean }) => void) | undefined
    const systemMedia = {
      ...media,
      matches: false,
      addListener: (listener: (event: { matches: boolean }) => void) => {
        notify = listener
      },
    }
    vi.spyOn(window, "matchMedia").mockImplementation((query) =>
      query === "(prefers-color-scheme: dark)"
        ? systemMedia
        : { ...media, matches: false },
    )
    workspace()
    expect(document.documentElement).toHaveClass("light")
    act(() => {
      systemMedia.matches = true
      notify?.({ matches: true })
    })
    expect(document.documentElement).toHaveClass("dark")
    await userEvent.click(screen.getByRole("button", { name: "Theme" }))
    expect(
      await screen.findByRole("menuitemradio", { name: "Match system" }),
    ).toHaveAttribute("aria-checked", "true")
  })

  it("places one theme menu immediately beside Notifications and preserves all choices", async () => {
    const user = userEvent.setup()
    const view = workspace()
    const theme = screen.getByRole("button", { name: "Theme" })
    const bell = screen.getByRole("button", { name: "Notifications" })
    expect(theme.nextElementSibling).toBe(bell)
    await waitFor(() => expect(theme).toBeEnabled())
    await user.click(theme)
    await screen.findByRole("menu", { name: "Theme" })
    expect(screen.getAllByRole("menuitemradio")).toHaveLength(3)
    await user.click(screen.getByRole("menuitemradio", { name: "Dark" }))
    expect(document.documentElement).toHaveClass("dark")
    expect(localStorage.getItem("theme")).toBe("dark")
    view.unmount()
    workspace()
    const restoredTheme = screen.getByRole("button", { name: "Theme" })
    await waitFor(() => expect(restoredTheme).toBeEnabled())
    await user.click(restoredTheme)
    await screen.findByRole("menu", { name: "Theme" })
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute(
      "aria-checked",
      "true",
    )
    await user.click(screen.getByRole("menuitemradio", { name: "Light" }))
    expect(document.documentElement).toHaveClass("light")
    screen.getByRole("button", { name: "Theme" }).focus()
    await user.keyboard("{ArrowDown}")
    await user.click(await screen.findByRole("menuitemradio", { name: "Match system" }))
    expect(localStorage.getItem("theme")).toBe("system")
  })

  it("supports keyboard menu dismissal and notification focus return without overlapping menus", async () => {
    const user = userEvent.setup()
    workspace()
    const theme = screen.getByRole("button", { name: "Theme" })
    theme.focus()
    await user.keyboard("{Enter}")
    expect(screen.getByRole("menu", { name: "Theme" })).toBeInTheDocument()
    await user.keyboard("{ArrowDown}{Escape}")
    expect(theme).toHaveFocus()
    await user.click(theme)
    const bell = screen.getByRole("button", { name: "Notifications" })
    await user.click(bell)
    expect(bell).toHaveAttribute("aria-expanded", "true")
    expect(screen.queryByRole("menu", { name: "Theme" })).not.toBeInTheDocument()
    expect(screen.getByRole("dialog", { name: "Notifications" })).toBeInTheDocument()
    await user.keyboard("{Escape}")
    expect(bell).toHaveAttribute("aria-expanded", "false")
    expect(bell).toHaveFocus()
    expect(FakeSocket.instances).toHaveLength(1)
  })

  it("preserves incoming notifications, unread actions, links and one socket subscription", async () => {
    const user = userEvent.setup()
    const view = workspace()
    act(() =>
      FakeSocket.instances[0].onmessage?.(
        new MessageEvent("message", {
          data: JSON.stringify({
            type: "change.pending_approval",
            change_id: "change-1",
            ticket_id: "INC-9999",
            requested_by: "Example",
            action: "set_status",
            value: "Resolved",
          }),
        }),
      ),
    )
    const bell = screen.getByRole("button", { name: /Notifications \(1 unread\)/ })
    await user.click(bell)
    const panel = screen.getByRole("dialog", { name: "Notifications" })
    expect(within(panel).getByRole("link", { name: /INC-9999/ })).toHaveAttribute(
      "href",
      "/changes",
    )
    expect(panel).toHaveClass("max-w-[calc(100vw-1rem)]")
    expect(screen.getByRole("status")).toHaveClass("max-w-[calc(100vw-2rem)]")
    await user.click(within(panel).getByRole("button", { name: "Mark all read" }))
    expect(bell).toHaveAccessibleName("Notifications")
    await user.keyboard("{Escape}")
    await user.click(bell)
    expect(
      within(screen.getByRole("dialog", { name: "Notifications" })).getByText("INC-9999"),
    ).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Theme" }))
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Notifications" }),
      ).not.toBeInTheDocument(),
    )
    expect(FakeSocket.instances).toHaveLength(1)
    view.unmount()
    expect(FakeSocket.instances[0].close).toHaveBeenCalledOnce()
  })

  it("keeps a visible mobile navigation close without removing its other dismissal behavior", async () => {
    const base = window.matchMedia("(max-width: 767px)")
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      ...base,
      media: query,
      matches: query.includes("max-width"),
    }))
    const user = userEvent.setup()
    workspace()
    const trigger = screen.getByRole("button", { name: "Toggle Sidebar" })
    await user.click(trigger)
    const panel = screen.getByRole("dialog", { name: "Sidebar" })
    const close = within(panel).getByRole("button", { name: "Close" })
    expect(close).toBeVisible()
    await user.click(close)
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Sidebar" })).not.toBeInTheDocument(),
    )
    expect(trigger).toHaveFocus()
  })
})
