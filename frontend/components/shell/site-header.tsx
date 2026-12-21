"use client"
import { DesktopHeader } from "./desktop-header"
import { MobileSettings } from "./mobile-settings"
import { BackButton } from "./back-navigation"
import { Brand } from "./brand"
import { CommunicationLinks } from "@/components/shared/communication-links"
import type { User } from "@/types"
export function SiteHeader({
  user,
  showGuestLogin = true,
  savedCount,
  savedView,
}: {
  user: User | null
  showGuestLogin?: boolean
  savedCount?: number
  savedView?: boolean
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card">
      <DesktopHeader
        user={user}
        savedCount={savedCount}
        savedView={savedView}
        showGuestLogin={showGuestLogin}
      />
      <div className="mx-auto max-w-7xl space-y-0 px-3 py-4 sm:hidden">
        <div
          data-testid="header-top-row"
          className="flex items-center justify-between gap-2 lg:contents"
        >
          <Brand compact />
          <div className="ml-auto flex items-center gap-1 sm:hidden">
            {user && <CommunicationLinks />}
            <MobileSettings />
          </div>
        </div>
        <BackButton />
      </div>
    </header>
  )
}
