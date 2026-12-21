"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useT } from "@/components/shared/app-preferences"
import { comm } from "@/lib/communications"
export function ChatOwner({
  roomId,
  loggedIn,
  available = true,
  intent,
  iconOnly = false,
  desktopIconOnly = false,
}: {
  roomId: number
  loggedIn: boolean
  available?: boolean
  desktopIconOnly?: boolean
  iconOnly?: boolean
  intent?: string | null
}) {
  const router = useRouter(),
    t = useT(),
    resumed = useRef(false)
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false)
  const start = useCallback(
    async (replace = false) => {
      if (!loggedIn) {
        router.push(
          "/account?returnTo=" +
            encodeURIComponent("/rooms/" + roomId + "?intent=message")
        )
        return
      }
      setBusy(true)
      setError("")
      try {
        const conversation = await comm<{ id: number }>("/conversations", {
          roomId,
        })
        const href = "/messages?conversation=" + conversation.id
        if (replace) router.replace(href)
        else router.push(href)
      } catch (e) {
        setError(e instanceof Error ? e.message : "Unable to open chat")
      } finally {
        setBusy(false)
      }
    },
    [loggedIn, roomId, router]
  )
  useEffect(() => {
    if (
      !loggedIn ||
      !available ||
      resumed.current ||
      (intent !== "message" && intent !== "negotiate")
    )
      return
    resumed.current = true
    queueMicrotask(() => void start(true))
  }, [loggedIn, available, intent, start])
  return (
    <div className="grid gap-2">
      <Button
        className={
          iconOnly
            ? "size-11 p-0"
            : "h-11 min-w-0 gap-2 px-3 text-sm" +
              (desktopIconOnly ? " sm:size-11 sm:p-0" : "")
        }
        variant="outline"
        disabled={busy || !available}
        aria-label={t("Message owner")}
        title={t("Message owner")}
        onClick={() => void start()}
      >
        <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
        {!iconOnly && (
          <span className={desktopIconOnly ? "sm:hidden" : undefined}>
            {t("Message")}
          </span>
        )}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
