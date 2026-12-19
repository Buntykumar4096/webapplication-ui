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
  const t = useT()
  const { user } = useCurrentUser()

  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex min-h-[72px] max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Brand />
        <PreferenceControls />
        {user && <CommunicationLinks />}
        {user && <UserAvatar user={user} />}
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="size-4" />
          <span>{t("Back to home")}</span>
        </Link>
      </div>
    </header>
  )
}
