import type { Metadata } from "next"
import { Suspense } from "react"

import { AssistantWorkspace } from "@/components/assistant/assistant-workspace"

export const metadata: Metadata = { title: "Assistant · AI Service Assistant" }

export default function AssistantPage() {
  // useSearchParams (the open conversation) needs a Suspense boundary.
  return (
    <Suspense>
      <AssistantWorkspace />
    </Suspense>
  )
}
