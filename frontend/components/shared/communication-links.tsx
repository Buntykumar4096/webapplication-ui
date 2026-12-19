"use client"
import Link from "next/link"
import { Bell, MessageCircle } from "lucide-react"
import { useCommunication } from "./communication-provider"
import { useT } from "./app-preferences"
export function CommunicationLinks() {
  const c = useCommunication(),
    t = useT()
  return (
    <nav
      aria-label="Messages and notifications"
      className="flex shrink-0 items-center gap-1"
    >
      {[
        {
          href: "/messages",
          label: "Messages",
          count: c.messages,
          Icon: MessageCircle,
        },
        {
          href: "/notifications",
          label: "Notifications",
          count: c.notifications,
          Icon: Bell,
        },
      ].map(({ href, label, count, Icon }) => (
        <Link
          key={href}
          href={href}
          aria-label={t(label)}
          title={t(label)}
          className="relative grid size-11 shrink-0 place-items-center rounded-full text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Icon className="size-5" aria-hidden="true" />
          {count > 0 && (
            <span
              aria-label={
                label === "Messages"
                  ? "Unread messages"
                  : "Unread notifications"
              }
              className="absolute top-0 right-0 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] leading-4 font-bold text-primary-foreground"
            >
              {count > 99 ? "99+" : count}
            </span>
          )}
        </Link>
      ))}
    </nav>
  )
}
