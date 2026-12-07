import type { Metadata } from "next"

import { ChangesWorkspace } from "@/components/changes/changes-workspace"

export const metadata: Metadata = { title: "Changes · ATLAS" }

export default function ChangesPage() {
  return <ChangesWorkspace />
}
