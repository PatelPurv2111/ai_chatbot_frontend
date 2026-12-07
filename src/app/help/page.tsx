import type { Metadata } from "next"

import { HelpWorkspace } from "@/components/help/help-workspace"

export const metadata: Metadata = { title: "Get help · ATLAS" }

export default function HelpPage() {
  return <HelpWorkspace />
}
