"use client"

import Link from "next/link"
import type { User } from "@/types"
import { useT } from "@/components/shared/app-preferences"

export function UserAvatar({ user }: { user: User }) {
  const t = useT()
  return (
    <Link
      href="/profile"
      aria-label={`${t("My profile")}: ${user.name}`}
      title={user.name}
      className="grid size-11 shrink-0 place-items-center rounded-full border-4 border-muted bg-primary text-lg font-bold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
    >
      {Array.from(user.name.trim())[0]?.toLocaleUpperCase() || "U"}
    </Link>
  )
}
