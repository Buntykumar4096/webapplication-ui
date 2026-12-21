"use client"
import { MobileSettings } from "./mobile-settings"
import { BackButton } from "./back-navigation"
import Link from "next/link"
import { Plus, UserRound } from "lucide-react"
import { Brand } from "./brand"
import { PreferenceControls, useT } from "@/components/shared/app-preferences"
import { CommunicationLinks } from "@/components/shared/communication-links"
import { UserAvatar } from "@/components/shared/user-avatar"
import { Button } from "@/components/ui/button"
import type { User } from "@/types"
export function SiteHeader({
  user,
  showGuestLogin = true,
}: {
  user: User | null
  showGuestLogin?: boolean
}) {
  const t = useT()
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card">
      <div className="mx-auto max-w-7xl space-y-0 px-3 py-4 sm:space-y-4 sm:px-6 sm:py-5 lg:grid lg:grid-cols-[auto_1fr_auto] lg:items-center lg:space-y-0 lg:gap-x-6 lg:gap-y-2 lg:py-4">
        <div
          data-testid="header-top-row"
          className="flex items-center justify-between gap-2 lg:contents"
        >
          <Brand compact />
          <div className="ml-auto hidden shrink-0 items-center gap-1.5 sm:flex sm:gap-4 lg:col-start-3 lg:row-start-1 lg:ml-0">
            <PreferenceControls compact />
            {user && <UserAvatar user={user} compact />}
          </div>
          <div className="ml-auto flex items-center gap-1 sm:hidden">
            {user && <CommunicationLinks />}
            <MobileSettings />
          </div>
        </div>
        <nav
          aria-label="Main navigation"
          data-testid="header-action-row"
          className="hidden items-center gap-3 rounded-2xl border border-border bg-muted/40 p-2 sm:flex sm:gap-5 sm:p-3 lg:col-start-2 lg:row-start-1 lg:gap-3 lg:justify-self-end lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
        >
          <Button
            asChild
            className="h-12 min-w-0 flex-1 gap-2 rounded-xl px-2 text-sm min-[375px]:text-base sm:h-14 sm:text-lg lg:h-11 lg:flex-none lg:rounded-lg lg:px-5 lg:text-base"
          >
            <Link href="/list-room">
              <Plus className="size-5 shrink-0" aria-hidden="true" />
              {t("List your room")}
            </Link>
          </Button>
          {user ? (
            <div className="flex min-w-0 flex-1 border-l border-border lg:flex-none lg:border-0">
              <CommunicationLinks segmented />
            </div>
          ) : showGuestLogin ? (
            <Link
              href="/account"
              className="inline-flex min-h-12 items-center justify-center gap-1 px-1 text-xs font-semibold text-primary sm:px-4 sm:text-sm"
            >
              <UserRound className="size-4" aria-hidden="true" />
              {t("Log in / Sign up")}
            </Link>
          ) : null}
        </nav>
        <BackButton />
      </div>
    </header>
  )
}
