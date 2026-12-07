import type { Metadata } from "next"

import { KnowledgeWorkspace } from "@/components/knowledge/knowledge-workspace"

export const metadata: Metadata = { title: "Knowledge · ATLAS" }

export default function KnowledgePage() {
  return <KnowledgeWorkspace />
}
