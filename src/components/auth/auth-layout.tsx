import type { ReactNode } from "react"

import { BrandLogo, COMPANY_NAME, PRODUCT_NAME } from "@/components/brand"

const promises = [
  [
    "Nothing changes without approval",
    "Every ticket update is confirmed by you, and status or priority changes by a lead.",
  ],
  [
    "Access follows your role",
    "You only see the tickets of your own customers and sites.",
  ],
  ["Fully audited", "Every sign-in, search and change is recorded for review."],
] as const

function BrandPanel() {
  return (
    <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand-navy p-12 text-white lg:flex">
      {/* Dot grid fading downwards: a quiet nod to network maps. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:radial-gradient(circle,rgb(255_255_255/0.14)_1px,transparent_1px)] [mask-image:linear-gradient(to_bottom,black_10%,transparent_75%)] [background-size:24px_24px]"
      />
      {/* The arrow's green, echoed once as a low glow behind the headline. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 bottom-24 size-[26rem] rounded-full bg-brand-green/20 blur-3xl"
      />

      <BrandLogo tone="light" priority className="relative w-56" />

      <div className="relative max-w-md space-y-8">
        <div className="space-y-4">
          <p className="text-sm font-medium tracking-wide text-white/60 uppercase">
            {PRODUCT_NAME}
          </p>
          <p className="text-[2.1rem] leading-[1.15] font-semibold tracking-tight text-balance">
            Resolve tickets faster. Every answer shows its source.
          </p>
        </div>
        <ul className="space-y-3">
          {promises.map(([title, text]) => (
            <li key={title} className="flex gap-3 text-sm leading-relaxed">
              <span className="mt-2 h-px w-4 shrink-0 bg-brand-green" />
              <span>
                <span className="font-medium text-white">{title}.</span>{" "}
                <span className="text-white/65">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-xs text-white/45">
        © {new Date().getFullYear()} {COMPANY_NAME}. Internal use only.
      </p>
    </aside>
  )
}

/** The navy brand panel on wide screens, and a centred column for the form. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <BrandPanel />

      <main className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[26rem] space-y-7">
          {/* Phones only: on wide screens the navy panel carries the logo. */}
          <div className="lg:hidden">
            <BrandLogo priority className="w-44" />
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}
