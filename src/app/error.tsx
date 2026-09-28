"use client"

import { AlertCircleIcon } from "lucide-react"
import { useEffect } from "react"

import { Button } from "@/components/ui/button"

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
    <div
      role="alert"
      className="mx-auto flex max-w-md flex-col items-center gap-4 py-24 text-center"
    >
      <AlertCircleIcon className="size-8 text-destructive" />
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Unable to load this page</h1>
        <p className="text-sm text-muted-foreground">
          Please try again. If the issue continues, contact your administrator.
        </p>
      </div>
      <Button onClick={retry}>Try again</Button>
    </div>
  )
}
