import type { Metadata } from "next"

import { HelpWorkspace } from "@/components/help/help-workspace"

export const metadata: Metadata = { title: "Get help · AI Service Assistant" }

export default function HelpPage() {
  return <HelpWorkspace />
}
