"use client"
import { useT } from "@/components/shared/app-preferences"
import { CommunicationLinks } from "@/components/shared/communication-links"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { Brand } from "@/components/shell/brand"
import { PreferenceControls } from "@/components/shared/app-preferences"
import { UserAvatar } from "@/components/shared/user-avatar"
import { useCurrentUser } from "@/hooks/use-current-user"
export function WorkspaceHeader() {
  const t = useT(),
    { user } = useCurrentUser()
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
        <div className="flex w-full items-center justify-between gap-2 lg:w-auto lg:gap-5">
          <Brand />
          <PreferenceControls />
        </div>
        <div className="flex w-full items-center gap-1 lg:w-auto lg:gap-3">
          <Link
            href="/"
            className="mr-auto inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary"
          >
            <ArrowLeft className="size-4" />
            <span>{t("Back to home")}</span>
          </Link>
          {user && (
            <>
              <CommunicationLinks />
              <UserAvatar user={user} />
            </>
          )}
        </div>
      </div>
    </header>
  )
}
