import type { Metadata } from "next"

import { SettingsView } from "@/components/settings/settings-view"

export const metadata: Metadata = { title: "Settings · ATLAS" }

export default function SettingsPage() {
  return <SettingsView />
}
