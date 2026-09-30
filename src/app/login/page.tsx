import type { Metadata } from "next"
import { Suspense } from "react"

import { LoginView } from "@/components/auth/login-view"

export const metadata: Metadata = { title: "Sign in · Alterego Technology Ltd" }

export default function LoginPage() {
  // useSearchParams (the ?next= return path) needs a Suspense boundary.
  return (
    <Suspense>
      <LoginView />
    </Suspense>
  )
}
