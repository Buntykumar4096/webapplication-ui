"use client"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Plus, UserRound } from "lucide-react"
import { Brand } from "./brand"
import { BackButton } from "./back-navigation"
import { Button } from "@/components/ui/button"
import { CommunicationLinks } from "@/components/shared/communication-links"
import { PreferenceControls, useT } from "@/components/shared/app-preferences"
import { UserAvatar } from "@/components/shared/user-avatar"
import type { User } from "@/types"

export function DesktopHeader({
  user,
  savedCount,
  savedView = false,
  showGuestLogin,
}: {
  user: User | null
  savedCount?: number
  savedView?: boolean
  showGuestLogin: boolean
}) {
  const t = useT(),
    path = usePathname(),
    router = useRouter()
  function saved() {
    if (!user) {
      router.push("/account")
      return
    }
    if (path === "/") window.dispatchEvent(new Event("kamrawala-show-saved"))
    else router.push("/#saved")
  }
  const link =
      "inline-flex min-h-11 items-center border-b-2 px-2 text-sm font-semibold whitespace-nowrap xl:px-3 xl:text-base ",
    active = "border-primary text-primary",
    inactive = "border-transparent text-foreground hover:text-primary"
  const list = (
    <Button
      asChild
      className="h-11 rounded-xl px-4 text-sm lg:px-3 lg:text-xs xl:px-5 xl:text-sm"
    >
      <Link href="/list-room">
        <Plus className="size-5" />
        {t("List your room")}
      </Link>
    </Button>
  )
  return (
    <div className="mx-auto hidden max-w-[1536px] grid-cols-[auto_1fr] items-center gap-x-5 gap-y-1 px-6 py-3 sm:grid lg:grid-cols-[auto_1fr_auto] xl:gap-x-8">
      <Brand compact className="sm:w-44 lg:w-40 xl:w-56" />
      <nav
        aria-label="Main navigation"
        className="col-span-2 row-start-2 flex items-center gap-4 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:justify-center lg:gap-2 xl:gap-5"
      >
        <Link
          href="/"
          onClick={(event) => {
            if (path === "/") {
              event.preventDefault()
              window.dispatchEvent(new Event("kamrawala-show-explore"))
            }
          }}
          aria-current={path === "/" && !savedView ? "page" : undefined}
          className={link + (path === "/" && !savedView ? active : inactive)}
        >
          {t("Explore")}
        </Link>
        <Button
          variant="ghost"
          className={
            link + " h-11 rounded-none " + (savedView ? active : inactive)
          }
          aria-pressed={savedView}
          onClick={saved}
        >
          {t("Saved")}
          {savedCount ? ` (${savedCount})` : ""}
        </Button>
        <Link
          href="/profile"
          aria-current={path === "/profile" ? "page" : undefined}
          className={link + (path === "/profile" ? active : inactive)}
        >
          {t("My Listings")}
        </Link>
        <Link
          href="/hostel-dashboard"
          aria-current={path === "/hostel-dashboard" ? "page" : undefined}
          className={link + (path === "/hostel-dashboard" ? active : inactive)}
        >
          Hostels
        </Link>
        <div className="ml-auto lg:hidden">{list}</div>
      </nav>
      <div className="col-start-2 row-start-1 flex items-center justify-end gap-3 lg:col-start-3 lg:gap-2 xl:gap-4">
        <div className="hidden lg:block">{list}</div>
        <CommunicationLinks />
        <PreferenceControls compact />
        {user ? (
          <UserAvatar user={user} compact />
        ) : showGuestLogin ? (
          <Link
            href="/account"
            className="grid size-11 place-items-center rounded-full border border-border text-primary"
            aria-label={t("Log in / Sign up")}
          >
            <UserRound className="size-5" />
          </Link>
        ) : null}
      </div>
      <div className="col-span-full">
        <BackButton />
      </div>
    </div>
  )
}
