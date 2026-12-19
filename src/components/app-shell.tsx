"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  BarChart3Icon,
  BookOpenIcon,
  LifeBuoyIcon,
  LogOutIcon,
  MessageSquareIcon,
  PencilLineIcon,
  SettingsIcon,
  ShieldCheckIcon,
  TicketIcon,
  UsersIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { type ReactNode, useEffect, useState } from "react"

import { BrandMark, COMPANY_NAME, PRODUCT_NAME } from "@/components/brand"
import { NotificationBell } from "@/components/notifications/notification-bell"
import { ThemeMenu } from "@/components/theme-menu"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { apiClient } from "@/lib/api/client"
import { displayName, signOut, useSession } from "@/lib/auth/session"
import { hasPermission, MANAGE_USERS, roleLabel } from "@/lib/roles"

import { Badge } from "@/components/ui/badge"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"

const workspaceLinks = [
  { href: "/dashboard", label: "Analytics", icon: BarChart3Icon },
  { href: "/", label: "Tickets", icon: TicketIcon },
  { href: "/help", label: "Get help", icon: LifeBuoyIcon },
  { href: "/changes", label: "Changes", icon: PencilLineIcon },
  { href: "/knowledge", label: "Knowledge", icon: BookOpenIcon },
  { href: "/assistant", label: "Assistant", icon: MessageSquareIcon },
]

const accountLinks = [{ href: "/settings", label: "Settings", icon: SettingsIcon }]

// Shown to roles that may create accounts (director, project head, team leads);
// the backend enforces it regardless.
const adminLinks = [{ href: "/users", label: "Users", icon: UsersIcon }]

// Pages that manage their own full-height layout (no page padding).
const fullBleedPaths = ["/assistant"]

// Shown without the workspace chrome and without signing in first.
const publicPaths = ["/login"]

function UserCard() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const session = useSession()
  const me = useQuery({
    queryKey: ["me"],
    queryFn: ({ signal }) => apiClient.getMe(signal),
    staleTime: 5 * 60_000,
  })
  if (session.status !== "signed-in") return null
  const name = me.data?.username ?? displayName(session.user)
  const role = me.data?.roles.map(roleLabel).join(", ")

  async function onSignOut() {
    // Ends the session on the server too, so the token is useless if copied.
    // Leaving matters more than the reply: sign out locally whatever happens.
    await apiClient.logout().catch(() => {})
    signOut()
    queryClient.clear()
    router.replace("/login")
  }

  return (
    <div className="flex items-center gap-2.5 rounded-lg border bg-muted/40 p-2 group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-navy text-sm font-semibold text-white group-data-[collapsible=icon]:hidden">
        {name.charAt(0)}
      </div>
      <div className="min-w-0 flex-1 leading-tight group-data-[collapsible=icon]:hidden">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="truncate text-xs text-muted-foreground">{role ?? "Signed in"}</p>
      </div>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Sign out"
              onClick={onSignOut}
              className="text-muted-foreground hover:text-foreground"
            />
          }
        >
          <LogOutIcon />
        </TooltipTrigger>
        <TooltipContent side="right">Sign out</TooltipContent>
      </Tooltip>
    </div>
  )
}

/**
 * Says how ticket changes are handled here, and how many are waiting on this
 * person. Replaces the read-only badge now that approved changes can be applied.
 */
function ApprovalBadge() {
  const waiting = useQuery({
    queryKey: ["changes"],
    queryFn: ({ signal }) => apiClient.getChanges(false, signal),
    staleTime: 60_000,
  })
  const count = waiting.data?.items.filter((change) => change.can.approve).length ?? 0

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Link
            href="/changes"
            className="hidden sm:inline-flex"
            aria-label={
              count > 0
                ? `Changes: ${count} waiting for your approval`
                : "Changes: nothing waiting for your approval"
            }
          />
        }
      >
        <Badge variant="outline" className="gap-1">
          <ShieldCheckIcon aria-hidden data-icon="inline-start" />
          {count > 0 ? `${count} to approve` : "Approvals on"}
        </Badge>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        Ticket changes are confirmed, and status and priority also need a second
        person&apos;s approval.
      </TooltipContent>
    </Tooltip>
  )
}

/**
 * The first stop for a keyboard user: jumps past the sidebar and header straight
 * to the page. Hidden until focused, so it costs the visual design nothing.
 */
function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus-visible:not-sr-only focus-visible:absolute focus-visible:top-2 focus-visible:left-2 focus-visible:z-50"
    >
      Skip to content
    </a>
  )
}

/** Holds the workspace until a session exists; otherwise sends to /login. */
function RequireSession({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const queryClient = useQueryClient()
  const session = useSession()

  useEffect(() => {
    if (session.status !== "signed-out") return
    // Covers sign-out in another tab and a rejected identity (401).
    queryClient.clear()
    router.replace(
      pathname === "/" ? "/login" : `/login?next=${encodeURIComponent(pathname)}`,
    )
  }, [session.status, pathname, router, queryClient])

  if (session.status !== "signed-in") {
    return (
      <div className="flex min-h-svh items-center justify-center" aria-busy>
        <BrandMark className="size-10 animate-pulse motion-reduce:animate-none" />
      </div>
    )
  }
  return children
}

function NavGroup({
  label,
  links,
  badges = {},
}: {
  label: string
  links: { href: string; label: string; icon: typeof TicketIcon }[]
  /** A count shown next to a link, keyed by its href. */
  badges?: Record<string, number>
}) {
  const pathname = usePathname()
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {links.map((link) => (
            <SidebarMenuItem key={link.href}>
              <SidebarMenuButton
                isActive={
                  link.href === "/" ? pathname === "/" : pathname.startsWith(link.href)
                }
                tooltip={link.label}
                render={<Link href={link.href} />}
              >
                <link.icon />
                <span>{link.label}</span>
              </SidebarMenuButton>
              {badges[link.href] ? (
                <SidebarMenuBadge
                  className="bg-amber-500/15 text-amber-800 dark:text-amber-300"
                  aria-label={`${badges[link.href]} waiting`}
                >
                  {badges[link.href]}
                </SidebarMenuBadge>
              ) : null}
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

function AppSidebar() {
  const me = useQuery({
    queryKey: ["me"],
    queryFn: ({ signal }) => apiClient.getMe(signal),
    staleTime: 5 * 60_000,
  })
  const admin = hasPermission(me.data, MANAGE_USERS)

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/dashboard" />}>
              <BrandMark className="size-8" />
              <div className="grid flex-1 text-left leading-tight">
                <span className="truncate font-semibold">{PRODUCT_NAME}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {COMPANY_NAME}
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavGroup label="Workspace" links={workspaceLinks} />
        <NavGroup
          label="Account"
          links={admin ? [...adminLinks, ...accountLinks] : accountLinks}
        />
      </SidebarContent>
      <SidebarFooter>
        <UserCard />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  if (publicPaths.includes(pathname)) {
    return <TooltipProvider>{children}</TooltipProvider>
  }
  return (
    <RequireSession>
      <Workspace>{children}</Workspace>
    </RequireSession>
  )
}

function Workspace({ children }: { children: ReactNode }) {
  const [openAction, setOpenAction] = useState<"theme" | "notifications" | null>(null)
  function changeAction(action: "theme" | "notifications", open: boolean) {
    setOpenAction((current) => (open ? action : current === action ? null : current))
  }
  const pathname = usePathname()
  const current =
    [...workspaceLinks, ...adminLinks, ...accountLinks].find(
      (link) => link.href !== "/" && pathname.startsWith(link.href),
    ) ??
    workspaceLinks.find((link) => link.href === "/") ??
    workspaceLinks[0]

  return (
    <TooltipProvider>
      <SidebarProvider>
        <SkipLink />
        <AppSidebar />
        <SidebarInset>
          <header
            aria-label="Workspace"
            className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-card/80 px-4 backdrop-blur"
          >
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mr-2 data-vertical:h-4 data-vertical:self-center"
            />
            <Breadcrumb className="min-w-0">
              <BreadcrumbList className="flex-nowrap">
                <BreadcrumbItem>
                  <BreadcrumbPage className="truncate">{current.label}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <ThemeMenu
                open={openAction === "theme"}
                onOpenChange={(open) => changeAction("theme", open)}
              />
              <NotificationBell
                open={openAction === "notifications"}
                onOpenChange={(open) => changeAction("notifications", open)}
              />
              <ApprovalBadge />
            </div>
          </header>
          <div
            id="main-content"
            // -1: the skip link can move focus here, but Tab never stops on it.
            tabIndex={-1}
            className={
              fullBleedPaths.some((path) => pathname.startsWith(path))
                ? "min-h-0 flex-1 outline-none"
                : "flex-1 p-4 outline-none md:p-8"
            }
          >
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
