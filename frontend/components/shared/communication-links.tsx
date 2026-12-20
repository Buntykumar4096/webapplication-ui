"use client"
import Link from "next/link"
import { Bell, MessageCircle } from "lucide-react"
import { useCommunication } from "./communication-provider"
import { useT } from "./app-preferences"
export function CommunicationLinks({
  segmented = false,
}: {
  segmented?: boolean
}) {
  const c = useCommunication(),
    t = useT()
  return (
    <nav
      aria-label="Messages and notifications"
      className={
        segmented
          ? "flex min-w-0 flex-1 items-center divide-x divide-border lg:flex-none lg:gap-2 lg:divide-x-0"
          : "flex shrink-0 items-center gap-1"
      }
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
          className={
            "relative grid shrink-0 place-items-center text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring " +
            (segmented
              ? "h-12 min-w-14 flex-1 rounded-none sm:h-14 sm:min-w-20 lg:size-11 lg:min-w-11 lg:flex-none lg:rounded-full"
              : "size-11 rounded-full")
          }
        >
          <span className="relative">
            <Icon
              className={segmented ? "size-6 sm:size-7 lg:size-5" : "size-5"}
              aria-hidden="true"
            />
            {count > 0 && (
              <span
                aria-label={
                  label === "Messages"
                    ? "Unread messages"
                    : "Unread notifications"
                }
                className="absolute -top-2 -right-2 grid min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] leading-4 font-bold text-white ring-2 ring-card"
              >
                {count > 99 ? "99+" : count}
              </span>
            )}
          </span>
        </Link>
      ))}
    </nav>
  )
}
