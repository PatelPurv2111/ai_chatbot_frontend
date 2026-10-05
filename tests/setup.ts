import "@testing-library/jest-dom/vitest"

import { cleanup } from "@testing-library/react"
import { afterEach, beforeEach, vi } from "vitest"

import { signIn, signOut } from "@/lib/auth/session"

// Most tests run signed in; auth tests sign out first.
beforeEach(() =>
  signIn({
    token: "test-token",
    name: "Nikunj Mateida",
    expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
  }),
)

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  signOut()
})

// jsdom lacks these browser APIs used by Recharts and the sidebar.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList
// jsdom does not implement scrolling; the assistant thread scrolls to new answers.
Element.prototype.scrollTo ??= function scrollTo() {}
Element.prototype.scrollIntoView ??= function scrollIntoView() {}
