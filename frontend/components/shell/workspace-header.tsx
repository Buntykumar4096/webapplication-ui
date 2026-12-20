"use client"
import { SiteHeader } from "./site-header"
import { useCurrentUser } from "@/hooks/use-current-user"
export function WorkspaceHeader() {
  const { user } = useCurrentUser()
  return <SiteHeader user={user} showGuestLogin={false} />
}
