/**
 * Development sign-in session.
 *
 * Stores which development identity the browser signed in as; the API client
 * sends it as ``X-Development-User``. The backend accepts that header only when
 * APP_ENV=development. Replaced by the OIDC session once company sign-in is
 * connected (Phase 4); nothing here is a real credential.
 */

import { useSyncExternalStore } from "react"

const STORAGE_KEY = "alterego.sa.development-user"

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
  memory = value
  listeners.forEach((listener) => listener())
}

// Mirrors storage, so a blocked localStorage still works for this page load.
let memory: string | null = null
let loaded = false

export function currentUser(): string | null {
  if (typeof window === "undefined") return null
  if (!loaded) {
    memory = read()
    loaded = true
  }
  return memory
}

export function signIn(key: string) {
  write(key)
}

export function signOut() {
  write(null)
}

function subscribe(listener: Listener) {
  listeners.add(listener)
  // Signing in or out in another tab applies here too.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return
    memory = event.newValue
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
    () => currentUser() ?? "",
    () => LOADING,
  )
  if (value === LOADING) return { status: "loading" }
  return value ? { status: "signed-in", user: value } : { status: "signed-out" }
}

/** "nikunj" → "Nikunj", for greetings before the profile has loaded. */
export function displayName(key: string) {
  return key.charAt(0).toUpperCase() + key.slice(1)
}
