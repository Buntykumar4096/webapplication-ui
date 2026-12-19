"use client"
import Link from "next/link"
import { useCommunication } from "./communication-provider"
export function CommunicationLinks() {
  const c = useCommunication()
  return (
    <nav
      aria-label="Messages and notifications"
      className="flex flex-wrap gap-3 text-sm font-semibold"
    >
      <Link href="/messages">
        Messages{" "}
        {c.messages > 0 && (
          <span aria-label="Unread messages">({c.messages})</span>
        )}
      </Link>
      <Link href="/notifications">
        Notifications{" "}
        {c.notifications > 0 && (
          <span aria-label="Unread notifications">({c.notifications})</span>
        )}
      </Link>
    </nav>
  )
}
