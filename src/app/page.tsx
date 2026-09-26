import { PlatformStatus } from "@/components/platform-status"

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl items-center px-6 py-16">
      <section className="space-y-6">
        <p className="text-sm font-medium text-muted-foreground">
          AI Service Assistant
        </p>
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight">
          Service operations, with controlled AI assistance.
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground">
          The application foundation is ready. Ticket workflows, knowledge
          search, and authentication will be added in upcoming phases.
        </p>
        <PlatformStatus />
      </section>
    </main>
  )
}
