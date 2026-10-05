/**
 * Sign-in session.
 *
 * Holds the bearer token the backend issued at sign-in (``POST /auth/login``),
 * plus the name to greet the user with before their profile loads. The API
 * client sends the token on every request; a 401 or an expired token ends the
 * session. The backend re-checks the account on every request, so this store
 * only decides whether to show the workspace or the login page.
 */

import { useSyncExternalStore } from "react"

const STORAGE_KEY = "alterego.sa.session"

export type StoredSession = {
  token: string
  /** Display name, for the greeting before /me has loaded. */
  name: string
  /** ISO timestamp; after it the token is refused anyway. */
  expiresAt: string
}

type Listener = () => void
const listeners = new Set<Listener>()

function read(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return null // storage blocked (private mode, policy)
  }
}

function write(value: string | null) {
  try {
    if (value) window.localStorage.setItem(STORAGE_KEY, value)
    else window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage blocked: the session lasts until reload.
  }
  raw = value
  listeners.forEach((listener) => listener())
}

// Mirrors storage, so a blocked localStorage still works for this page load.
let raw: string | null = null
let loaded = false

function parse(value: string | null): StoredSession | null {
  if (!value) return null
  try {
    const session = JSON.parse(value) as Partial<StoredSession>
    if (
      typeof session.token !== "string" ||
      typeof session.name !== "string" ||
      typeof session.expiresAt !== "string"
    ) {
      return null
    }
    if (Date.parse(session.expiresAt) <= Date.now()) return null
    return session as StoredSession
  } catch {
    return null // an old or damaged value: treat as signed out
  }
}

function snapshot(): string | null {
  if (typeof window === "undefined") return null
  if (!loaded) {
    raw = read()
    loaded = true
  }
  return raw
}

export function currentSession(): StoredSession | null {
  return parse(snapshot())
}

/** The bearer token to send, or ``null`` when signed out or expired. */
export function currentToken(): string | null {
  return currentSession()?.token ?? null
}

export function signIn(session: StoredSession) {
  write(JSON.stringify(session))
}

export function signOut() {
  write(null)
}

function subscribe(listener: Listener) {
  listeners.add(listener)
  // Signing in or out in another tab applies here too.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return
    raw = event.newValue
    listener()
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

export type SessionState =
  | { status: "loading" } // server render / before hydration
  | { status: "signed-out" }
  | { status: "signed-in"; user: string }

const LOADING = "\u0000loading"

export function useSession(): SessionState {
  const value = useSyncExternalStore(
    subscribe,
    () => snapshot() ?? "",
    () => LOADING,
  )
  if (value === LOADING) return { status: "loading" }
  const session = parse(value)
  return session ? { status: "signed-in", user: session.name } : { status: "signed-out" }
}

/** "jane doe" → "Jane doe", for greetings before the profile has loaded. */
export function displayName(name: string) {
  return name.charAt(0).toUpperCase() + name.slice(1)
}

/** Stores what ``POST /auth/login`` (or a password change) returned. */
export function startSession(result: {
  access_token: string
  expires_at: string
  user: { username: string | null; email: string | null }
}) {
  signIn({
    token: result.access_token,
    name: result.user.username ?? result.user.email ?? "",
    expiresAt: result.expires_at,
  })
}
