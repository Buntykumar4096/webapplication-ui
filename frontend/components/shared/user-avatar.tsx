"use client"
import Link from "next/link"
import { useEffect, useId, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { UserRound, MessageSquare, LogOut } from "lucide-react"
import type { User } from "@/types"
import { usePreferences, useT } from "@/components/shared/app-preferences"
import { useLoadingProgress } from "@/components/shared/loading-progress"
import { Button } from "@/components/ui/button"
import { logout } from "@/lib/auth/auth-api"
export function UserAvatar({
  user,
  compact = false,
  navigation = false,
}: {
  user: User
  compact?: boolean
  navigation?: boolean
}) {
  const t = useT(),
    { notify } = usePreferences(),
    router = useRouter(),
    id = useId()
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("")
  const root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null)
  useLoadingProgress(busy, "Logging out…")
  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", outside)
    root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    return () => document.removeEventListener("pointerdown", outside)
  }, [open])
  const close = () => {
    setOpen(false)
    trigger.current?.focus()
  }
  async function signOut() {
    setBusy(true)
    setError("")
    try {
      await logout()
      notify(t("Signed out successfully."))
      router.replace("/")
    } catch {
      setError(t("Unable to log out. Please try again."))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div
      ref={root}
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setOpen(false)
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault()
          close()
        }
        if (open && ["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
          e.preventDefault()
          const items = Array.from(
              root.current?.querySelectorAll<HTMLElement>(
                '[role="menuitem"]:not(:disabled)'
              ) || []
            ),
            index = items.indexOf(document.activeElement as HTMLElement)
          items[
            e.key === "Home"
              ? 0
              : e.key === "End"
                ? items.length - 1
                : (index + (e.key === "ArrowDown" ? 1 : -1) + items.length) %
                  items.length
          ]?.focus()
        }
      }}
    >
      <Button
        ref={trigger}
        aria-label={
          navigation ? t("Profile") : t("My profile") + ": " + user.name
        }
        title={user.name}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault()
            setOpen(true)
          }
        }}
        className={
          navigation
            ? "grid h-auto min-h-12 min-w-14 gap-1 rounded-xl bg-transparent p-1 text-xs font-semibold text-primary hover:bg-muted"
            : "grid shrink-0 place-items-center rounded-full bg-primary p-0 text-lg font-bold text-primary-foreground " +
              (compact
                ? "size-9 sm:size-11 lg:size-12 lg:text-xl"
                : "size-11 border-4 border-muted")
        }
      >
        {navigation ? (
          <>
            <UserRound className="mx-auto size-5" aria-hidden="true" />
            <span>{t("Profile")}</span>
          </>
        ) : (
          Array.from(user.name.trim())[0]?.toLocaleUpperCase() || "U"
        )}
      </Button>
      {open && (
        <div
          id={id}
          role="menu"
          aria-label={t("My profile")}
          className={
            "absolute right-0 z-50 w-60 max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-2 text-card-foreground shadow-xl " +
            (navigation ? "bottom-full mb-3" : "top-full mt-3")
          }
        >
          <div className="mb-2 border-b border-border px-3 py-3">
            <p className="truncate text-lg font-bold">{user.name}</p>
            <p className="text-sm text-muted-foreground">{t("Signed in")}</p>
          </div>
          <Button
            asChild
            variant="ghost"
            role="menuitem"
            className="h-12 w-full justify-start gap-3"
          >
            <Link href="/profile" onClick={() => setOpen(false)}>
              <UserRound className="size-5" />
              {t("My profile")}
            </Link>
          </Button>
          <Button
            asChild
            variant="ghost"
            role="menuitem"
            className="h-12 w-full justify-start gap-3"
          >
            <Link href="/feedback" onClick={() => setOpen(false)}>
              <MessageSquare className="size-5" />
              {t("Feedback")}
            </Link>
          </Button>
          <Button
            variant="ghost"
            role="menuitem"
            disabled={busy}
            className="h-12 w-full justify-start gap-3 text-destructive"
            onClick={() => void signOut()}
          >
            <LogOut className="size-5" />
            {busy ? t("Logging out…") : t("Log out")}
          </Button>
          {error && (
            <p role="alert" className="px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
