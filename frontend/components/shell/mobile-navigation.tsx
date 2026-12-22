"use client"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Search, Heart, HousePlus, UserRound, Building2 } from "lucide-react"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useT } from "@/components/shared/app-preferences"
import { UserAvatar } from "@/components/shared/user-avatar"
import { Button } from "@/components/ui/button"
export function MobileNavigation() {
  const path = usePathname(),
    router = useRouter(),
    { user } = useCurrentUser(),
    t = useT()
  if (path.startsWith("/admin")) return null
  const item =
    "grid min-h-12 min-w-14 justify-items-center gap-1 rounded-xl p-1 text-xs font-semibold text-primary"
  return (
    <>
      <div
        aria-hidden="true"
        className="h-[calc(5rem+env(safe-area-inset-bottom))] sm:hidden"
      />
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-50 flex items-center justify-around gap-1 border-t border-border bg-card px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:hidden"
      >
        <Link
          href={path === "/" ? "#top" : "/"}
          className={item}
          aria-current={path === "/" ? "page" : undefined}
        >
          <Search className="size-5" />
          {t("Explore")}
        </Link>
        <Button
          variant="ghost"
          className={item + " h-auto"}
          onClick={() => {
            if (!user) {
              router.push("/account")
              return
            }
            if (path === "/")
              window.dispatchEvent(new Event("kamrawala-show-saved"))
            else router.push("/#saved")
          }}
        >
          <Heart className="size-5" />
          {t("Saved")}
        </Button>
        <Link
          href="/list-room"
          className={
            item + " min-w-20 bg-primary px-3 text-primary-foreground shadow-sm"
          }
          aria-current={path === "/list-room" ? "page" : undefined}
        >
          <HousePlus className="size-5" />
          {t("List room")}
        </Link>
        <Link
          href="/hostel-dashboard"
          className={item}
          aria-current={path === "/hostel-dashboard" ? "page" : undefined}
        >
          <Building2 className="size-5" />
          Hostels
        </Link>
        {user ? (
          <UserAvatar user={user} navigation />
        ) : (
          <Link
            href="/account"
            className={item}
            aria-current={path === "/account" ? "page" : undefined}
          >
            <UserRound className="size-5" />
            {t("Log in")}
          </Link>
        )}
      </nav>
    </>
  )
}
