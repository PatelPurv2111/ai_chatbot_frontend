"use client"

import { useEffect } from "react"

export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl items-center px-6">
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Unable to load this page</h1>
        <p className="text-muted-foreground">
          Please try again. If the issue continues, contact your administrator.
        </p>
        <button
          className="rounded-md bg-primary px-4 py-2 text-primary-foreground"
          onClick={retry}
          type="button"
        >
          Try again
        </button>
      </div>
    </main>
  )
}
