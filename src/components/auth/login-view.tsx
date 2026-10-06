"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { AlertCircleIcon, ArrowRightIcon, KeyRoundIcon, Loader2Icon } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { type FormEvent, useState } from "react"

import { AuthLayout } from "@/components/auth/auth-layout"
import { PasswordInput } from "@/components/auth/password-input"
import { COMPANY_NAME, PRODUCT_NAME } from "@/components/brand"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiClient } from "@/lib/api/client"
import { startSession } from "@/lib/auth/session"

/** Only same-site paths, so ?next= cannot send people to another website. */
export function safeNext(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/"
}

export function LoginView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")

  const login = useMutation({
    mutationFn: () => apiClient.login(email.trim(), password),
    onSuccess: (result) => {
      // Nothing cached for a previous account may leak into this one.
      queryClient.clear()
      startSession(result)
      queryClient.setQueryData(["me"], result.user)
      router.replace(safeNext(searchParams.get("next")))
    },
  })

  const ready = email.trim().length > 0 && password.length > 0

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (ready && !login.isPending) login.mutate()
  }

  return (
    <AuthLayout>
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="text-sm text-muted-foreground">
          Use your {COMPANY_NAME} account to open the {PRODUCT_NAME}.
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoFocus
            placeholder="name@alterego-technology.com"
            className="h-10"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={login.isError || undefined}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={login.isError || undefined}
          />
        </div>

        {login.isError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
            <span>{login.error.message}</span>
          </div>
        )}

        <Button
          type="submit"
          className="h-10 w-full"
          disabled={!ready || login.isPending}
        >
          {login.isPending ? (
            <>
              <Loader2Icon data-icon="inline-start" className="animate-spin" />
              Signing in…
            </>
          ) : (
            <>
              Sign in
              <ArrowRightIcon data-icon="inline-end" />
            </>
          )}
        </Button>
      </form>

      <p className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
        <KeyRoundIcon className="mt-px size-3.5 shrink-0" />
        New here, or forgot your password? Ask your team lead or managing director: they
        create accounts and reset passwords. Five wrong passwords in a row lock the
        account for 15 minutes.
      </p>
    </AuthLayout>
  )
}
