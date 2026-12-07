import Image from "next/image"

import { cn } from "@/lib/utils"

export const COMPANY_NAME = "Alterego Technology Ltd"
export const PRODUCT_NAME = "ATLAS"
export const PRODUCT_FULL_NAME = "Alterego Technical Learning & Assistance System"

// Intrinsic sizes of the files in public/brand (2x for sharp high-DPI rendering).
const LOGO = { width: 1582, height: 504 }
const MARK = { width: 580, height: 580 }

/**
 * Full Alterego Technology logo. ``tone="auto"`` follows the theme (navy on
 * light, white on dark); ``"light"`` forces the white version for dark panels.
 * The hidden variant is display:none, so screen readers announce one logo.
 */
export function BrandLogo({
  className,
  tone = "auto",
  priority,
}: {
  className?: string
  tone?: "auto" | "light"
  priority?: boolean
}) {
  const size = { width: LOGO.width, height: LOGO.height, priority }
  const base = cn("h-auto select-none", className)
  if (tone === "light") {
    return (
      <Image
        src="/brand/alterego-logo-light.png"
        alt={COMPANY_NAME}
        {...size}
        className={base}
      />
    )
  }
  return (
    <>
      <Image
        src="/brand/alterego-logo.png"
        alt={COMPANY_NAME}
        {...size}
        className={cn(base, "dark:hidden")}
      />
      <Image
        src="/brand/alterego-logo-light.png"
        alt={COMPANY_NAME}
        {...size}
        className={cn(base, "hidden dark:block")}
      />
    </>
  )
}

/** The "A" and arrow on their own, for the sidebar and small spaces. Decorative. */
export function BrandMark({ className }: { className?: string }) {
  // Always above the fold (sidebar header), so skip lazy-loading — it is often the LCP.
  const size = { width: MARK.width, height: MARK.height, loading: "eager" as const }
  const base = cn("size-8 shrink-0 select-none", className)
  return (
    <>
      <Image
        src="/brand/alterego-mark.png"
        alt=""
        aria-hidden
        {...size}
        className={cn(base, "dark:hidden")}
      />
      <Image
        src="/brand/alterego-mark-light.png"
        alt=""
        aria-hidden
        {...size}
        className={cn(base, "hidden dark:block")}
      />
    </>
  )
}
