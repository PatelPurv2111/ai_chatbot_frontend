"use client"

import {
  BookOpenIcon,
  EyeIcon,
  MessageSquareIcon,
  SparklesIcon,
  TicketIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import type { ReactNode } from "react"

import { PlatformStatus } from "@/components/platform-status"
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
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"

const workspaceLinks = [
  { href: "/", label: "Tickets", icon: TicketIcon },
  { href: "/knowledge", label: "Knowledge", icon: BookOpenIcon },
  { href: "/assistant", label: "Assistant", icon: MessageSquareIcon },
]

// Pages that manage their own full-height layout (no page padding).
const fullBleedPaths = ["/assistant"]

const developmentUser = process.env.NEXT_PUBLIC_DEV_USER

function AppSidebar() {
  const pathname = usePathname()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/" />}>
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-gradient-to-br from-sidebar-primary to-indigo-600 text-sidebar-primary-foreground shadow-sm">
                <SparklesIcon className="size-4" />
              </div>
              <div className="grid flex-1 text-left leading-tight">
                <span className="truncate font-semibold">Service Assistant</span>
                <span className="truncate text-xs text-muted-foreground">
                  Operations workspace
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {workspaceLinks.map((link) => (
                <SidebarMenuItem key={link.href}>
                  <SidebarMenuButton
                    isActive={
                      link.href === "/"
                        ? pathname === "/"
                        : pathname.startsWith(link.href)
                    }
                    tooltip={link.label}
                    render={<Link href={link.href} />}
                  >
                    <link.icon />
                    <span>{link.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      {developmentUser && (
        <SidebarFooter className="group-data-[collapsible=icon]:hidden">
          <div className="flex items-center gap-2.5 rounded-lg border bg-muted/40 p-2">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary uppercase">
              {developmentUser.slice(0, 1)}
            </div>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-medium capitalize">{developmentUser}</p>
              <p className="truncate text-xs text-muted-foreground">Development user</p>
            </div>
          </div>
        </SidebarFooter>
      )}
      <SidebarRail />
    </Sidebar>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const current =
    workspaceLinks.find((link) => link.href !== "/" && pathname.startsWith(link.href)) ??
    workspaceLinks[0]

  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-card/80 px-4 backdrop-blur">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mr-2 data-vertical:h-4 data-vertical:self-center"
            />
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbPage>{current.label}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <div className="ml-auto flex items-center gap-2">
              <Badge variant="outline" className="hidden gap-1 sm:inline-flex">
                <EyeIcon data-icon="inline-start" />
                Read-only
              </Badge>
              <PlatformStatus />
            </div>
          </header>
          <div
            className={
              fullBleedPaths.some((path) => pathname.startsWith(path))
                ? "min-h-0 flex-1"
                : "flex-1 p-4 md:p-8"
            }
          >
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
