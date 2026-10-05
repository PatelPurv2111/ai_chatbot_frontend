import type { Metadata } from "next"

import { UsersWorkspace } from "@/components/users/users-workspace"

export const metadata: Metadata = { title: "Users · AI Service Assistant" }

export default function UsersPage() {
  return <UsersWorkspace />
}
