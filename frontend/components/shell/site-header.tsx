"use client"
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
      <div className="mx-auto max-w-7xl space-y-4 px-3 py-4 sm:px-6 sm:py-5">
        <div
          data-testid="header-top-row"
          className="flex items-center justify-between gap-2"
        >
          <Brand compact />
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-4">
            <PreferenceControls compact />
            {user && <UserAvatar user={user} compact />}
          </div>
        </div>
        <nav
          aria-label="Main navigation"
          data-testid="header-action-row"
          className="flex items-center gap-3 rounded-2xl border border-border bg-muted/40 p-2 sm:gap-5 sm:p-3"
        >
          <Button
            asChild
            className="h-12 min-w-0 flex-1 gap-2 rounded-xl px-2 text-sm min-[375px]:text-base sm:h-14 sm:text-lg"
          >
            <Link href="/list-room">
              <Plus className="size-5 shrink-0" aria-hidden="true" />
              {t("List your room")}
            </Link>
          </Button>
          {user ? (
            <div className="flex min-w-0 flex-1 border-l border-border">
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
