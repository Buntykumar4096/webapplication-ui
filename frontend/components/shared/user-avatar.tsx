"use client"

import Link from "next/link"
import type { User } from "@/types"
import { useT } from "@/components/shared/app-preferences"

export function UserAvatar({
  user,
  compact = false,
}: {
  user: User
  compact?: boolean
}) {
  const t = useT()
  return (
    <Link
      href="/profile"
      aria-label={`${t("My profile")}: ${user.name}`}
      title={user.name}
      className={
        "grid shrink-0 place-items-center rounded-full bg-primary text-lg font-bold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring " +
        (compact ? "size-9 sm:size-11" : "size-11 border-4 border-muted")
      }
    >
      {Array.from(user.name.trim())[0]?.toLocaleUpperCase() || "U"}
    </Link>
  )
}
